// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");

// GET /api/shares  (protected by requireAuth, so req.userId is the logged-in user)
// My links that still work, newest first. No links = an empty list, not an error.
const getShares = async (req, res) => {
    try {
        const shares = await db.collection("shares").aggregate([
            { $match: { ownerId: req.userId, expiresAt: { $gt: new Date() } } },
            { $sort: { createdAt: -1 } },
            // The list only needs how MANY foods and recipes, so count them in the database
            // ($size) instead of sending every copy to the phone.
            {
                $project: {
                    code: 1, title: 1, createdAt: 1, expiresAt: 1,
                    recipeCount: { $size: "$recipes" },
                    foodCount: { $size: "$foods" },
                },
            },
        ]).toArray();

        return res.status(200).json({ status: 200, shares });
    } catch (err) {
        console.error("getShares error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = getShares;
