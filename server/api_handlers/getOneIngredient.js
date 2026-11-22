const findOwnIngredient = require("../helpers/findOwnIngredient");
const { recipesUsingIngredient, summarizeUsage } = require("../helpers/recipesUsingIngredient");

// GET /api/ingredients/:id  -> one of the logged-in user's ingredients (for the edit page)
// (protected by requireAuth, so req.userId is the logged-in user)
//
// Also sends `usedIn`: the recipes that use it, so the edit page knows which
// delete question to ask before the user even presses Delete.
const getOneIngredient = async (req, res) => {
    try {
        const found = await findOwnIngredient(req.params.id, req.userId);
        if (!found.ingredient) {
            return res.status(found.status).json({ status: found.status, message: found.message });
        }

        const recipes = await recipesUsingIngredient(found.ingredient._id, req.userId);
        return res.status(200).json({
            status: 200,
            ingredient: found.ingredient,
            usedIn: summarizeUsage(recipes, found.ingredient._id),
        });
    } catch (err) {
        console.error("getOneIngredient error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = getOneIngredient;
