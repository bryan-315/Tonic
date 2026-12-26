// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const { validateIngredient, NAME_COLLATION } = require("../helpers/validateIngredient");
const { folderFieldForFood } = require("../helpers/folderRules");
const { ingredientCapError } = require("../helpers/userLimits");

// POST /api/ingredients  (protected by requireAuth, so req.userId is the logged-in user)
const createIngredient = async (req, res) => {
    try {
        // Check and clean everything the browser sent
        const { error, value } = validateIngredient(req.body);
        if (error) {
            return res.status(400).json({ status: 400, message: error });
        }

        // The folder, if one was sent: does it exist, and is it yours?
        const folderField = await folderFieldForFood(req.body, req.userId);
        if (folderField.status) {
            return res.status(folderField.status).json({ status: folderField.status, message: folderField.message });
        }

        // At the cap? (see helpers/userLimits.js)
        const capError = await ingredientCapError(req.userId);
        if (capError) {
            return res.status(403).json({ status: 403, message: capError });
        }

        const ingredients = db.collection("ingredients");

        // Block duplicate names for the SAME user, ignoring upper/lowercase.
        // Two different users can both have a "Whey".
        // A "kept" (soft deleted) Whey doesn't count: it's gone from your list, so you can make a new one.
        const duplicate = await ingredients.findOne(
            { ownerId: req.userId, name: value.name, deleted: { $ne: true } },
            { collation: NAME_COLLATION }
        );
        if (duplicate) {
            return res.status(409).json({ status: 409, message: `You already have a food called "${duplicate.name}".` });
        }

        const newIngredient = {
            ...value,
            ...folderField.fields,
            // Owner comes from the login token, never from req.body
            ownerId: req.userId,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        const result = await ingredients.insertOne(newIngredient);
        return res.status(201).json({
            status: 201,
            message: "Food created",
            ingredient: { ...newIngredient, _id: result.insertedId },
        });
    } catch (err) {
        console.error("createIngredient error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = createIngredient;
