// Everything about login tokens (JWT) lives here.
//
// Analogy: a JWT is a membership card.
// - createToken() prints a card that says "this is user 123", signed with our secret.
// - requireAuth checks the card on every protected request. If someone edits or fakes
//   the card, the signature no longer matches and the request is refused.
// The server keeps no list of logged-in users; the signed card is the proof.
//
// Login version ("v" on the card, "tokenVersion" on the user):
// a card can't be taken back once printed, so to end logins on OTHER devices (after a password
// change), each user has a version number. Every card carries the number it was printed with.
// Changing the password adds 1 to the user's number, so every older card stops matching.
// The device that changed the password gets a new card with the new number.

require("dotenv").config();
const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");
const { db } = require("./db");

const { JWT_SECRET } = process.env;

// How long a login lasts before the user has to log in again
const TOKEN_LIFETIME = "30d";

// Make a token for a user. Called after a successful login or signup, and after a password change.
// tokenVersion: the user's login version (0 for accounts made before it existed).
const createToken = (userId, tokenVersion = 0) => {
    // The "payload" is what's written on the card. Keep it small, and NEVER put
    // secrets in it: anyone holding the token can read the payload (it's only signed, not hidden).
    return jwt.sign({ userId: userId.toString(), v: tokenVersion }, JWT_SECRET, { expiresIn: TOKEN_LIFETIME });
};

// Middleware: runs BEFORE a protected route's handler.
// Use it in server.js like: App.post("/api/something", requireAuth, handler)
// If the token is good, it sets req.userId (an ObjectId) and lets the request continue.
// If not, it answers 401 ("you need to log in") and the handler never runs.
// async: it now looks the user up in the database (to compare login versions).
const requireAuth = async (req, res, next) => {
    // The browser sends the token in a header like:  Authorization: Bearer eyJhbGciOi...
    const header = req.headers.authorization;

    // Check the type before calling string methods on it (same rule as req.body)
    if (typeof header !== "string" || !header.startsWith("Bearer ")) {
        return res.status(401).json({ status: 401, message: "Please log in." });
    }

    // Cut off the word "Bearer " to keep just the token
    const token = header.slice("Bearer ".length);

    let payload;
    try {
        // verify() checks the signature AND the expiry date.
        // It throws an error if either is wrong, which lands in the catch below.
        payload = jwt.verify(token, JWT_SECRET);

        // Extra safety: make sure the ID on the card is a real ObjectId
        if (!ObjectId.isValid(payload.userId)) {
            return res.status(401).json({ status: 401, message: "Please log in again." });
        }

    } catch (err) {
        // Expired, fake or edited token: same answer for all, so we don't help attackers
        return res.status(401).json({ status: 401, message: "Your login expired. Please log in again." });
    }

    try {
        const userId = new ObjectId(payload.userId);

        // Is the card still current? Look up only the login version (projection = "just this field").
        const user = await db.collection("users").findOne({ _id: userId }, { projection: { tokenVersion: 1 } });

        // The card is real (our signature, not expired) but the account is gone: it was deleted,
        // maybe on another device. A different answer from "log in again", with a code the website
        // checks: there's nothing to log back into, so the device also removes the diary it kept
        // (see authFetch in the client's AuthContext.js). A fake card never gets here: verify() above
        // refuses it, so this answer only tells a real (former) owner what they already know.
        if (!user) {
            return res.status(401).json({ status: 401, code: "accountDeleted", message: "This account was deleted." });
        }

        // ?? 0: cards and accounts from before login versions existed count as version 0
        if ((payload.v ?? 0) !== (user.tokenVersion ?? 0)) {
            return res.status(401).json({ status: 401, message: "Please log in again." });
        }

        // Handlers use this instead of trusting a user ID from req.body
        req.userId = userId;
        next(); // hand the request over to the actual route handler
    } catch (err) {
        // The database couldn't be reached: that's our problem, not a bad login (so not 401)
        console.error("requireAuth error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = { createToken, requireAuth };
