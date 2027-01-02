// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const { cleanEmail, emailError, isEmailTaken, isEmailTakenError, isRightPassword, publicUser } = require("../helpers/accountRules");

// PATCH /api/me/email   body: { email, currentPassword }
// Change my email (Account page). The email is what you log in with, so the current
// password is needed too: someone holding your unlocked phone can't take over the account.
//
// For now the new email is saved right away, because Tonic can't send emails yet.
// LATER (email confirmation, see BACKLOG.md): this route will save it as `pendingEmail` and
// send a "confirm your email" link instead; the link's route moves it into `email` and sets
// `emailVerified: true`. Every email change goes through this one file, so only it changes then.
const changeEmail = async (req, res) => {
    try {
        const { email, currentPassword } = req.body;
        if (typeof email !== "string" || !email.trim()) {
            return res.status(400).json({ status: 400, message: "Please enter an email." });
        }
        if (typeof currentPassword !== "string" || !currentPassword) {
            return res.status(400).json({ status: 400, message: "Please enter your current password." });
        }

        const mail = cleanEmail(email);
        const problem = emailError(mail);
        if (problem) {
            return res.status(400).json({ status: 400, message: problem });
        }

        const users = db.collection("users");
        const user = await users.findOne({ _id: req.userId });
        if (!user) {
            return res.status(404).json({ status: 404, message: "Account not found." });
        }

        // 400, NOT 401: 401 means "your login is over" and would log the person out
        // (see authFetch in AuthContext.js). A typo in the password shouldn't do that.
        if (!(await isRightPassword(currentPassword, user))) {
            res.locals.wrongPassword = true; // counts toward the 10-tries limit (security.js)
            return res.status(400).json({ status: 400, message: "That's not your current password." });
        }

        if (mail === user.email) {
            return res.status(400).json({ status: 400, message: "That's already your email." });
        }
        if (await isEmailTaken(users, mail, req.userId)) {
            return res.status(400).json({ status: 400, message: "Another account already uses this email." });
        }

        const updated = await users.findOneAndUpdate(
            { _id: req.userId },
            // A new email hasn't been confirmed by anyone, so emailVerified goes back to false
            { $set: { email: mail, emailVerified: false } },
            { returnDocument: "after" }
        );

        return res.status(200).json({ status: 200, message: "Email changed.", user: publicUser(updated) });
    } catch (err) {
        if (isEmailTakenError(err)) {
            return res.status(400).json({ status: 400, message: "Another account already uses this email." });
        }
        console.error("changeEmail error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = changeEmail;
