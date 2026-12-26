// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const { findTargetFolder, toObjectIds } = require("../helpers/folderRules");
const { MAX_INGREDIENTS } = require("../helpers/userLimits");

// POST /api/folders/move-foods
//   body: { "ingredientIds": ["...", "..."], "folderId": "<folder ID>" or null }
// (protected by requireAuth, so req.userId is the logged-in user)
//
// Puts many foods in a folder at once, or takes them out of their folder (folderId: null).
// A food is only ever in one folder, so a food that was in another one moves.
const moveFoods = async (req, res) => {
    try {
        const { ingredientIds, folderId } = req.body || {};

        // 1. Is the list OK? At least one food, and never more than a user can have.
        if (!Array.isArray(ingredientIds) || ingredientIds.length === 0) {
            return res.status(400).json({ status: 400, message: "Choose at least one food." });
        }
        if (ingredientIds.length > MAX_INGREDIENTS) {
            return res.status(400).json({ status: 400, message: "That's too many foods at once." });
        }
        const ids = toObjectIds(ingredientIds);
        if (!ids) {
            return res.status(400).json({ status: 400, message: "Invalid food ID." });
        }

        // 2. The folder: does it exist, and is it yours? (not sent = refused, null = no folder)
        const target = await findTargetFolder(folderId, req.userId);
        if (target.status) {
            return res.status(target.status).json({ status: target.status, message: target.message });
        }

        // 3. Is every food yours? One that isn't = the whole request is refused.
        const ingredients = db.collection("ingredients");
        const notMine = await ingredients.findOne({ _id: { $in: ids }, ownerId: { $ne: req.userId } });
        if (notMine) {
            return res.status(403).json({ status: 403, message: "Some of those foods aren't yours." });
        }

        // 4. Move them, all in one go. Foods deleted in the meantime (e.g. on another device)
        //    simply don't match, so the others still move.
        //    No `updatedAt` change: sorting into folders isn't editing the food itself.
        const result = await ingredients.updateMany(
            { _id: { $in: ids }, ownerId: req.userId, deleted: { $ne: true } },
            { $set: { folderId: target.folder ? target.folder._id : null } }
        );
        const count = result.matchedCount;
        if (count === 0) {
            return res.status(404).json({ status: 404, message: "Those foods weren't found." });
        }

        const foods = `${count} food${count === 1 ? "" : "s"}`;
        return res.status(200).json({
            status: 200,
            message: target.folder ? `${foods} moved to ${target.folder.name}` : `${foods} taken out of folders`,
            count,
        });
    } catch (err) {
        console.error("moveFoods error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = moveFoods;
