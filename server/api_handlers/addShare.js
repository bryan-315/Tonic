// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const { findLiveShare, SHARE_GONE } = require("../helpers/findLiveShare");
const { planShareAdd } = require("../helpers/planShareAdd");
const { ingredientCapError, recipeCapError, folderCapError } = require("../helpers/userLimits");

// POST /api/shares/:code/add
//   body: { "choices": { "foods": { "0": "keep" }, "recipes": { "1": "new" } } }   (optional)
// (protected by requireAuth, so req.userId is the logged-in user)
//
// "Add to my Tonic": copies everything in a share into my account.
// If I have DIFFERENT foods or recipes with the same names, nothing is saved yet: it answers
// 409 with the list, the website asks, and sends the request again with my choices.
// The foods come from the share saved on the server, never from the request.
const addShare = async (req, res) => {
    try {
        const share = await findLiveShare(req.params.code);
        if (!share) {
            return res.status(404).json({ status: 404, message: SHARE_GONE });
        }

        // 1. What do I have already? (without the photos: they're not needed to compare)
        const mine = { ownerId: req.userId };
        const noPhotos = { projection: { imageUrl: 0 } };
        const [myFoods, myRecipes, myFolders] = await Promise.all([
            db.collection("ingredients").find({ ...mine, deleted: { $ne: true } }, noPhotos).toArray(),
            db.collection("recipes").find(mine, noPhotos).toArray(),
            db.collection("folders").find(mine).toArray(),
        ]);

        // 2. Make the plan (nothing is saved yet)
        const { choices } = req.body || {};
        const plan = planShareAdd({ share, myFoods, myRecipes, myFolders, choices });
        const { conflicts, newFolders, newFoods, newRecipes } = plan;
        if (conflicts.foods.length > 0 || conflicts.recipes.length > 0) {
            return res.status(409).json({
                status: 409,
                message: "You already have some of these. Choose which ones to use.",
                conflicts,
            });
        }

        // 3. Is there room for all of it? (see helpers/userLimits.js)
        const capError =
            (await folderCapError(req.userId, newFolders.length)) ||
            (await ingredientCapError(req.userId, newFoods.length)) ||
            (await recipeCapError(req.userId, newRecipes.length));
        if (capError) {
            return res.status(403).json({ status: 403, message: capError });
        }

        // 4. Save. Order matters: folders, then the foods in them, then the recipes using those
        //    foods. If it stops halfway, nothing points at something that doesn't exist, and
        //    trying again adds only the rest (see planShareAdd.js).
        const save = async (collection, items) => {
            if (items.length === 0) return; // insertMany refuses an empty list
            const now = new Date();
            await db.collection(collection).insertMany(items.map((item) => ({
                ...item,
                // Owner comes from the login token, never from req.body
                ownerId: req.userId,
                createdAt: now,
                updatedAt: now,
            })));
        };
        await save("folders", newFolders);
        await save("ingredients", newFoods);
        await save("recipes", newRecipes);

        return res.status(201).json({
            status: 201,
            message: "Added to your Tonic",
            added: { recipes: newRecipes.length, foods: newFoods.length },
            // To offer "Open Chicken chili" when it's just one
            recipe: newRecipes.length === 1 ? { _id: newRecipes[0]._id, name: newRecipes[0].name } : null,
        });
    } catch (err) {
        console.error("addShare error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = addShare;
