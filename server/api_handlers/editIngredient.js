// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const { validateIngredient, NAME_COLLATION } = require("../helpers/validateIngredient");
const { folderFieldForFood } = require("../helpers/folderRules");
const findOwnIngredient = require("../helpers/findOwnIngredient");
const { recipesUsingIngredient } = require("../helpers/recipesUsingIngredient");
const { deletePhotoIfUnused } = require("../helpers/photos");

// PATCH /api/ingredients/:id  (protected by requireAuth, so req.userId is the logged-in user)
// The edit form always sends the WHOLE ingredient, so it goes through the exact same
// validation as create. Simpler than checking which fields happened to be sent.
const editIngredient = async (req, res) => {
    try {
        // 1. Does it exist, and is it yours?
        const found = await findOwnIngredient(req.params.id, req.userId);
        if (!found.ingredient) {
            return res.status(found.status).json({ status: found.status, message: found.message });
        }

        // 2. Is the new data valid?
        const { error, value } = validateIngredient(req.body);
        if (error) {
            return res.status(400).json({ status: 400, message: error });
        }

        // The folder, if one was sent: does it exist, and is it yours?
        const folderField = await folderFieldForFood(req.body, req.userId);
        if (folderField.status) {
            return res.status(folderField.status).json({ status: folderField.status, message: folderField.message });
        }

        const ingredients = db.collection("ingredients");

        // 3. Renaming to a name you already use? (ignore THIS ingredient itself,
        //    so saving "Whey" without renaming it isn't flagged as a duplicate,
        //    and ignore "kept" (soft deleted) ingredients, which are gone from your list)
        const duplicate = await ingredients.findOne(
            {
                ownerId: req.userId,
                name: value.name,
                _id: { $ne: found.ingredient._id },
                deleted: { $ne: true },
            },
            { collation: NAME_COLLATION }
        );
        if (duplicate) {
            return res.status(409).json({ status: 409, message: `You already have a food called "${duplicate.name}".` });
        }

        // 4. Removing a unit a recipe still uses? Block it: the recipe's "1 scoop" line
        //    would have no way to be calculated. (Renaming a unit counts as removing it.)
        const newUnits = value.serving.map((row) => row.unit);
        const removedUnits = found.ingredient.serving
            .map((row) => row.unit)
            .filter((unit) => !newUnits.includes(unit));

        if (removedUnits.length > 0) {
            const recipes = await recipesUsingIngredient(found.ingredient._id, req.userId);
            // Find the first removed unit that some recipe uses, and which recipes use it.
            // .equals() compares ObjectIds by value (=== would compare the objects themselves).
            for (const unit of removedUnits) {
                const usingIt = recipes.filter((recipe) =>
                    recipe.lines.some((line) => line.ingredientId.equals(found.ingredient._id) && line.unit === unit)
                );
                if (usingIt.length > 0) {
                    const names = usingIt.map((recipe) => recipe.name).join(", ");
                    const which = usingIt.length === 1 ? "that recipe" : "those recipes";
                    return res.status(409).json({
                        status: 409,
                        message: `Can't remove "${unit}": ${names} ${usingIt.length === 1 ? "uses" : "use"} it. Change ${which} first.`,
                    });
                }
            }
        }

        // 5. Save
        const updated = { ...value, ...folderField.fields, updatedAt: new Date() };
        await ingredients.updateOne({ _id: found.ingredient._id }, { $set: updated });

        res.status(200).json({
            status: 200,
            message: "Food updated",
            ingredient: { ...found.ingredient, ...updated },
        });

        // 6. Photo changed or removed? The old one isn't needed anymore.
        //    The answer doesn't wait for Cloudinary, and deletePhotoIfUnused never throws (see helpers/photos.js)
        if (found.ingredient.imageUrl && found.ingredient.imageUrl !== updated.imageUrl) {
            deletePhotoIfUnused(found.ingredient.imageUrl);
        }
    } catch (err) {
        console.error("editIngredient error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = editIngredient;
