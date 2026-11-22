const findOwn = require("./findOwn");

// Get one ingredient by the ID in the URL, and make sure it belongs to the logged-in user.
// Used by get-one, edit and delete. The actual checks live in findOwn.js (shared with recipes).
//
// A "kept" ingredient (soft deleted: `deleted: true`) counts as not found.
// It only still exists so the recipes using it keep their macros; it can't be
// opened, edited or deleted again.
//
// Returns one of:
//   { status: 400 | 403 | 404, message }  -> send this as the error response
//   { ingredient }                         -> found, and it's yours
const findOwnIngredient = async (id, userId) => {
    const found = await findOwn("ingredients", id, userId, "Ingredient");
    if (!found.doc) return found;
    if (found.doc.deleted) {
        return { status: 404, message: "Ingredient not found." };
    }
    return { ingredient: found.doc };
};

module.exports = findOwnIngredient;
