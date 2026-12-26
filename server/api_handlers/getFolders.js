// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const { NAME_COLLATION } = require("../helpers/validateIngredient");

// GET /api/folders  -> all the logged-in user's food folders, A to Z
// (protected by requireAuth, so req.userId is the logged-in user)
//
// A flat list: the website uses each folder's parentId to work out what's inside what.
const getFolders = async (req, res) => {
    try {
        const folders = await db
            .collection("folders")
            .find({ ownerId: req.userId })
            .collation(NAME_COLLATION) // "beef" and "Chicken" sort together, not capitals first
            .sort({ name: 1 })
            .toArray();

        // An empty list is not an error: 200 with []
        return res.status(200).json({ status: 200, folders });
    } catch (err) {
        console.error("getFolders error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = getFolders;
