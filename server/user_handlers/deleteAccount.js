// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const { isRightPassword } = require("../helpers/accountRules");
const { USER_DATA } = require("../helpers/userData");
const { deletePhotosIfUnused } = require("../helpers/photos");

// The word typed on the Account page to confirm. Capitals are ignored ("delete" works too),
// because phone keyboards often start a word with a capital letter.
const CONFIRM_WORD = "DELETE";

// DELETE /api/me   body: { currentPassword, confirmText }
// Delete my account and everything in it, right away and for good (decided 2026-12-18).
//
// Checked here, not just on the page (a request can skip the page):
// - the current password: someone holding your unlocked phone can't delete your account
// - the word DELETE: a bug or a stray request can't delete an account by accident
// (The "I understand" tick box is only on the page: it's there to make you read.)
const deleteAccount = async (req, res) => {
    try {
        const { currentPassword, confirmText } = req.body;
        if (typeof currentPassword !== "string" || !currentPassword) {
            return res.status(400).json({ status: 400, message: "Please enter your current password." });
        }
        if (typeof confirmText !== "string" || confirmText.trim().toUpperCase() !== CONFIRM_WORD) {
            return res.status(400).json({ status: 400, message: `Please type ${CONFIRM_WORD} to confirm.` });
        }

        const users = db.collection("users");
        const user = await users.findOne({ _id: req.userId });
        if (!user) {
            return res.status(404).json({ status: 404, message: "Account not found." });
        }

        // 400, not 401: a typo shouldn't log you out (same as changeEmail.js)
        if (!(await isRightPassword(currentPassword, user))) {
            res.locals.wrongPassword = true; // counts toward the 10-tries limit (security.js)
            return res.status(400).json({ status: 400, message: "That's not your current password." });
        }

        // 1. Note the photo addresses BEFORE the foods and recipes are gone (step 5 needs them)
        const photoUrls = [
            ...(await db.collection("ingredients").distinct("imageUrl", { ownerId: req.userId })),
            ...(await db.collection("recipes").distinct("imageUrl", { ownerId: req.userId })),
        ].filter(Boolean); // distinct() includes null for items without a photo

        // 2. Delete everything the account owns, THEN the account itself (step 3).
        //    Order matters: if something fails halfway, the account still exists, so you can
        //    log in and try again. The other way round, leftovers would belong to nobody, forever.
        await deleteOwnedData(req.userId);

        // 3. The account itself
        await users.deleteOne({ _id: req.userId });

        // 4. Sweep once more: a request from another device (e.g. a diary backup) that started
        //    before step 3 could have saved something in between. From now on, requireAuth
        //    refuses this account's requests, so nothing new can arrive after this.
        await deleteOwnedData(req.userId);

        res.status(200).json({ status: 200, message: "Your account was deleted." });

        // 5. Photos, AFTER answering: Cloudinary can be slow, and the answer shouldn't wait for it.
        //    deletePhotosIfUnused never throws (problems only go in the server's log), and it
        //    skips any photo another user's food or recipe still uses (see helpers/photos.js).
        deletePhotosIfUnused(photoUrls);
    } catch (err) {
        console.error("deleteAccount error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

// Delete the user's documents from every place in the list (helpers/userData.js)
const deleteOwnedData = async (userId) => {
    for (const place of USER_DATA) {
        await db.collection(place.collection).deleteMany(place.filter(userId));
    }
};

module.exports = deleteAccount;
