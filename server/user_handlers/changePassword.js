// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const { createToken } = require("../auth");
const { passwordError, hashPassword, isRightPassword, publicUser } = require("../helpers/accountRules");

// PATCH /api/me/password   body: { currentPassword, newPassword, confirmPassword }
// Change my password (Account page).
//
// Afterwards, every OTHER device is logged out: the login version goes up by 1, so their
// login tokens stop matching (see auth.js). This device gets a new token, so it stays logged in.
//
// LATER ("Forgot password?" by email): the reset link's route will do the same last step
// (save the new scrambled password, add 1 to the login version) without asking for the
// current password, so the rules below are the ones to reuse.
const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword, confirmPassword } = req.body;
        if (typeof currentPassword !== "string" || !currentPassword) {
            return res.status(400).json({ status: 400, message: "Please enter your current password." });
        }
        if (typeof newPassword !== "string" || typeof confirmPassword !== "string") {
            return res.status(400).json({ status: 400, message: "Please enter the new password twice." });
        }
        if (newPassword !== confirmPassword) {
            return res.status(400).json({ status: 400, message: "The new passwords don't match." });
        }
        const problem = passwordError(newPassword);
        if (problem) {
            return res.status(400).json({ status: 400, message: problem });
        }

        const users = db.collection("users");
        const user = await users.findOne({ _id: req.userId });
        if (!user) {
            return res.status(404).json({ status: 404, message: "Account not found." });
        }

        // 400, NOT 401: a 401 would log this device out (see changeEmail.js)
        if (!(await isRightPassword(currentPassword, user))) {
            res.locals.wrongPassword = true; // counts toward the 10-tries limit (security.js)
            return res.status(400).json({ status: 400, message: "That's not your current password." });
        }
        if (newPassword === currentPassword) {
            return res.status(400).json({ status: 400, message: "The new password is the same as the current one." });
        }

        const updated = await users.findOneAndUpdate(
            { _id: req.userId },
            {
                $set: { password: await hashPassword(newPassword) },
                // $inc = "add to the number". A missing field counts as 0, so it becomes 1.
                $inc: { tokenVersion: 1 },
            },
            { returnDocument: "after" }
        );

        // A new login token with the new version, so THIS device stays logged in
        const token = createToken(updated._id, updated.tokenVersion);

        return res.status(200).json({
            status: 200,
            message: "Password changed. Other devices are logged out.",
            user: publicUser(updated),
            token,
        });
    } catch (err) {
        console.error("changePassword error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = changePassword;
