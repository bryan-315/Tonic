// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const findOwnIngredient = require("../helpers/findOwnIngredient");
const { recipesUsingIngredient, summarizeUsage } = require("../helpers/recipesUsingIngredient");
const { deletePhotoIfUnused } = require("../helpers/photos");

// What the website can ask for when the ingredient is used in recipes
const CHOICES = ["remove", "keep"];

// DELETE /api/ingredients/:id                   -> delete it (only if no recipe uses it)
// DELETE /api/ingredients/:id?recipes=remove    -> also take it out of every recipe
// DELETE /api/ingredients/:id?recipes=keep      -> hide it, recipes keep it (soft delete)
// (protected by requireAuth, so req.userId is the logged-in user)
//
// The choice is checked HERE, not just in the pop-up: a request sent without the
// pop-up (or from an old tab) must never quietly break someone's recipes.
const deleteIngredient = async (req, res) => {
    try {
        // 1. Is the choice valid? It's optional, so only check it if it was sent.
        //    The "?recipes=..." part of the URL arrives in req.query. It's normally a
        //    string, but "?recipes=a&recipes=b" would make it an array, so check the type.
        const choice = req.query.recipes;
        if (choice !== undefined && (typeof choice !== "string" || !CHOICES.includes(choice))) {
            return res.status(400).json({ status: 400, message: 'recipes must be "remove" or "keep".' });
        }

        // 2. Does it exist, and is it yours?
        const found = await findOwnIngredient(req.params.id, req.userId);
        if (!found.ingredient) {
            return res.status(found.status).json({ status: found.status, message: found.message });
        }
        const ingredient = found.ingredient;
        const ingredients = db.collection("ingredients");

        // 3. Not used in any recipe: a real delete, whatever the choice says
        const recipes = await recipesUsingIngredient(ingredient._id, req.userId);
        if (recipes.length === 0) {
            await ingredients.deleteOne({ _id: ingredient._id });
            res.status(200).json({ status: 200, message: `${ingredient.name} deleted.` });
            // Its photo isn't needed anymore. The answer doesn't wait for Cloudinary, and deletePhotoIfUnused never throws (see helpers/photos.js)
            deletePhotoIfUnused(ingredient.imageUrl);
            return;
        }

        // 4. Used in recipes, but no choice made: refuse, and say which recipes.
        //    409 = "conflict": the request clashes with the data as it is now.
        if (choice === undefined) {
            const count = recipes.length;
            return res.status(409).json({
                status: 409,
                message: `${ingredient.name} is used in ${count} recipe${count === 1 ? "" : "s"}. Choose what happens to ${count === 1 ? "it" : "them"}.`,
                usedIn: summarizeUsage(recipes, ingredient._id),
            });
        }

        // 5a. "Delete from recipes too": take its lines out of every recipe, then really delete it.
        //     $pull removes every array item that matches, so a recipe using it twice loses both lines.
        //     A recipe that only had this ingredient is kept, with no lines (decided 2026-11-22),
        //     so its name, notes and photo aren't lost.
        if (choice === "remove") {
            await db.collection("recipes").updateMany(
                { ownerId: req.userId, "lines.ingredientId": ingredient._id },
                { $pull: { lines: { ingredientId: ingredient._id } }, $set: { updatedAt: new Date() } }
            );
            await ingredients.deleteOne({ _id: ingredient._id });
            res.status(200).json({
                status: 200,
                message: `${ingredient.name} deleted and removed from ${recipes.length} recipe${recipes.length === 1 ? "" : "s"}.`,
            });
            deletePhotoIfUnused(ingredient.imageUrl); // same as step 3
            return;
        }

        // 5b. "Keep it in recipes": a soft delete. The document stays so the recipes still
        //     have its macros, but `deleted: true` hides it everywhere else
        //     (the ingredient list, the picker, get-one/edit/delete, the duplicate-name check).
        //     Its photo stays too: the food still exists (deleting the account removes it).
        await ingredients.updateOne(
            { _id: ingredient._id },
            { $set: { deleted: true, deletedAt: new Date() } }
        );
        return res.status(200).json({
            status: 200,
            message: `${ingredient.name} deleted. Your recipes still use it.`,
        });
    } catch (err) {
        console.error("deleteIngredient error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = deleteIngredient;
