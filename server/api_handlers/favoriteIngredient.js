// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const findOwnIngredient = require("../helpers/findOwnIngredient");

// PATCH /api/ingredients/:id/favorite   body: { "favorite": true }  or  { "favorite": false }
// (protected by requireAuth, so req.userId is the logged-in user)
//
// Pins an ingredient to the top of the lists (★), or unpins it.
// Its own small route instead of going through the normal edit: the edit route expects the
// WHOLE ingredient (name, serving, macros...), and tapping a star shouldn't have to send all that.
//
// Ingredients that were never starred have no `favorite` field at all; the website treats
// "missing" the same as false.
const favoriteIngredient = async (req, res) => {
    try {
        // 1. Is the body valid? Check the TYPE: the string "true" or the number 1 are refused,
        //    so only a real true/false is ever saved.
        const { favorite } = req.body || {};
        if (typeof favorite !== "boolean") {
            return res.status(400).json({ status: 400, message: "favorite must be true or false." });
        }

        // 2. Does it exist, and is it yours? (403 if it's someone else's, 404 if it's gone)
        const found = await findOwnIngredient(req.params.id, req.userId);
        if (!found.ingredient) {
            return res.status(found.status).json({ status: found.status, message: found.message });
        }

        // 3. Save just this one field. $set leaves everything else as it was.
        //    No `updatedAt` change: starring isn't editing the food itself.
        await db
            .collection("ingredients")
            .updateOne({ _id: found.ingredient._id }, { $set: { favorite } });

        return res.status(200).json({
            status: 200,
            message: favorite ? "Pinned to the top" : "Unpinned",
            ingredient: { ...found.ingredient, favorite },
        });
    } catch (err) {
        console.error("favoriteIngredient error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = favoriteIngredient;
