// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const { cleanUsername, usernameError, isUsernameTaken, publicUser } = require("../helpers/accountRules");

// PATCH /api/me/username   body: { username }
// Change my username (Account page). No password needed: a username isn't used to log in.
// Logged-in only (requireAuth), and it can only change the account in the login token.
const changeUsername = async (req, res) => {
    try {
        const { username } = req.body;
        if (typeof username !== "string" || !username.trim()) {
            return res.status(400).json({ status: 400, message: "Please enter a username." });
        }

        const name = cleanUsername(username);
        const problem = usernameError(name);
        if (problem) {
            return res.status(400).json({ status: 400, message: problem });
        }

        // Taken by someone else? (Capitals don't count, and my own account is skipped,
        // so I can change "bryan" to "Bryan".)
        const users = db.collection("users");
        if (await isUsernameTaken(users, name, req.userId)) {
            return res.status(400).json({ status: 400, message: "Username already taken." });
        }

        // returnDocument "after": give back the user as it is AFTER the change
        const user = await users.findOneAndUpdate(
            { _id: req.userId },
            { $set: { username: name } },
            { returnDocument: "after" }
        );
        if (!user) {
            return res.status(404).json({ status: 404, message: "Account not found." });
        }

        return res.status(200).json({ status: 200, message: "Username changed.", user: publicUser(user) });
    } catch (err) {
        console.error("changeUsername error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = changeUsername;
