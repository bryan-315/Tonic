// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const { NAME_COLLATION } = require("./validateIngredient");

// The logged-in user's recipes that use an ingredient, A to Z.
// Used before deleting an ingredient ("Whey is used in 2 recipes") and before
// removing one of its units ("Shake uses scoop").
//
// - ingredientId: an ObjectId (read from the database, so already the right type)
// - userId:       req.userId
//
// "lines.ingredientId" looks INSIDE the lines array: it matches a recipe if ANY of
// its lines has that ingredientId. MongoDB does this for us, no loop needed.
// The whole recipe is returned (not just the name) because the callers need its lines.
const recipesUsingIngredient = (ingredientId, userId) =>
    db
        .collection("recipes")
        .find({ ownerId: userId, "lines.ingredientId": ingredientId })
        .collation(NAME_COLLATION)
        .sort({ name: 1 })
        .toArray();

// The short version sent to the website for the delete pop-up:
//   [{ _id, name, onlyThisIngredient }]
// onlyThisIngredient = every line is this ingredient, so "Delete from recipes too"
// would leave the recipe empty (the pop-up warns about it).
const summarizeUsage = (recipes, ingredientId) =>
    recipes.map((recipe) => ({
        _id: recipe._id,
        name: recipe.name,
        onlyThisIngredient: recipe.lines.every((line) => line.ingredientId.equals(ingredientId)),
    }));

module.exports = { recipesUsingIngredient, summarizeUsage };
