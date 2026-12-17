// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const findOwn = require("../helpers/findOwn");

// PATCH /api/recipes/:id/favorite   body: { "favorite": true }  or  { "favorite": false }
// (protected by requireAuth, so req.userId is the logged-in user)
//
// Pins a recipe to the top of the lists (★), or unpins it. Same idea as favoriteIngredient.js:
// its own small route, because the normal edit expects the WHOLE recipe.
const favoriteRecipe = async (req, res) => {
    try {
        // 1. Only a real true/false (not "true" or 1)
        const { favorite } = req.body || {};
        if (typeof favorite !== "boolean") {
            return res.status(400).json({ status: 400, message: "favorite must be true or false." });
        }

        // 2. Does it exist, and is it yours? (400 bad ID, 403 someone else's, 404 not found)
        const found = await findOwn("recipes", req.params.id, req.userId, "Recipe");
        if (!found.doc) {
            return res.status(found.status).json({ status: found.status, message: found.message });
        }

        // 3. Save just this one field ($set leaves the rest as it was)
        await db.collection("recipes").updateOne({ _id: found.doc._id }, { $set: { favorite } });

        return res.status(200).json({
            status: 200,
            message: favorite ? "Pinned to the top" : "Unpinned",
            recipe: { ...found.doc, favorite },
        });
    } catch (err) {
        console.error("favoriteRecipe error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = favoriteRecipe;
