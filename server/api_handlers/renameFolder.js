// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const findOwn = require("../helpers/findOwn");
const { cleanFolderName, findSameName } = require("../helpers/folderRules");

// PATCH /api/folders/:id   body: { "name": "Poultry" }
// (protected by requireAuth, so req.userId is the logged-in user)
//
// Only the folder's own document changes. Its foods point at its ID, not its name,
// so they don't need any update.
const renameFolder = async (req, res) => {
    try {
        // 1. Does it exist, and is it yours?
        const found = await findOwn("folders", req.params.id, req.userId, "Folder");
        if (!found.doc) {
            return res.status(found.status).json({ status: found.status, message: found.message });
        }
        const folder = found.doc;

        // 2. Is the new name OK?
        const { name } = req.body || {};
        const cleanName = cleanFolderName(name);
        if (cleanName.error) {
            return res.status(400).json({ status: 400, message: cleanName.error });
        }

        // 3. Does another folder in the same place already have it?
        const duplicate = await findSameName(cleanName.value, folder.parentId, req.userId, folder._id);
        if (duplicate) {
            return res.status(409).json({
                status: 409,
                message: `There's already a folder called "${duplicate.name}" here.`,
            });
        }

        // 4. Save
        const updated = { name: cleanName.value, updatedAt: new Date() };
        await db.collection("folders").updateOne({ _id: folder._id }, { $set: updated });
        return res.status(200).json({
            status: 200,
            message: "Folder renamed",
            folder: { ...folder, ...updated },
        });
    } catch (err) {
        console.error("renameFolder error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = renameFolder;
