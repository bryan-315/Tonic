// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const { isShareCode } = require("../helpers/shareRules");

// GET /api/shares/:code
// What someone sees when they open a link. The ONLY route with user data that needs no login:
// knowing the secret code is the permission. So it sends exactly what's meant to be seen,
// and never the owner's ID or email.
const openShare = async (req, res) => {
    // The same answer whether the link is wrong, expired or turned off
    const notFound = () => res.status(404).json({
        status: 404,
        message: "This link doesn't work anymore. Ask for a new one.",
    });

    try {
        const { code } = req.params;
        if (!isShareCode(code)) return notFound();

        // The database deletes expired links about once a minute, so check the date here too
        const share = await db.collection("shares").findOne({ code, expiresAt: { $gt: new Date() } });
        if (!share) return notFound();

        // The username is looked up now, not copied, so it's right even after a name change.
        // projection = only this field: the password never even leaves the database.
        const owner = await db.collection("users").findOne(
            { _id: share.ownerId },
            { projection: { username: 1 } }
        );
        if (!owner) return notFound(); // the account is being deleted

        // "Don't keep a copy": a link that's turned off must stop working right away
        res.set("Cache-Control", "no-store");
        return res.status(200).json({
            status: 200,
            share: {
                sharedBy: owner.username,
                title: share.title,
                recipes: share.recipes,
                foods: share.foods,
                folders: share.folders,
                expiresAt: share.expiresAt,
            },
        });
    } catch (err) {
        console.error("openShare error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = openShare;
