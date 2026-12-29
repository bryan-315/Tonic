// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const findOwn = require("../helpers/findOwn");

// DELETE /api/shares/:id  (protected by requireAuth, so req.userId is the logged-in user)
// Turns a link off. What people already added is their own copy, so it stays with them.
const deleteShare = async (req, res) => {
    try {
        const found = await findOwn("shares", req.params.id, req.userId, "Link");
        if (!found.doc) {
            return res.status(found.status).json({ status: found.status, message: found.message });
        }

        await db.collection("shares").deleteOne({ _id: found.doc._id });
        return res.status(200).json({ status: 200, message: "Link turned off" });
    } catch (err) {
        console.error("deleteShare error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = deleteShare;
