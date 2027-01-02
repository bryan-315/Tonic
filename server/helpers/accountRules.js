// The rules for usernames, emails and passwords, in ONE place.
// Sign-up (createUser.js) and the Account page routes (changeUsername.js, changeEmail.js,
// changePassword.js) all use these, so the rules can't drift apart.
// Later, "forgot password" and "confirm your email" will use them too.
//
// Each check function returns an error message (a string), or null when the value is fine.

const bcrypt = require("bcrypt");

// How many times bcrypt scrambles a password. Higher = slower to guess, but slower to log in too.
// 10 is the common default.
const BCRYPT_ROUNDS = 10;

// Compare names ignoring capitals: "Bryan" and "bryan" count as the same username.
// A "collation" is MongoDB's word for "the rules for comparing text"; strength 2 = ignore
// capitals but not accents. (Same idea as the A to Z sort of foods and recipes.)
const IGNORE_CAPITALS = { locale: "en", strength: 2 };

// ---------- Username ----------

// Spaces around it are removed; capitals are kept exactly as typed
const cleanUsername = (username) => username.trim();

// `username` must already be a string (check the type first, then clean, then check this)
const usernameError = (cleanName) => {
    if (cleanName.length < 3 || cleanName.length > 30) return "Username must be 3 to 30 characters.";
    if (cleanName.toLowerCase().includes("tonic")) return "Usernames can't contain \"tonic\".";
    return null;
};

// Is this username used by someone ELSE? (exceptUserId: the person changing their own name,
// so they can change "bryan" to "Bryan" without being told it's taken by themself)
const isUsernameTaken = async (users, cleanName, exceptUserId = null) => {
    const filter = { username: cleanName };
    if (exceptUserId) filter._id = { $ne: exceptUserId };
    const found = await users.findOne(filter, { collation: IGNORE_CAPITALS, projection: { _id: 1 } });
    return Boolean(found);
};

// ---------- Email ----------

// Emails are saved in small letters, so "Me@Mail.com" and "me@mail.com" are the same login
const cleanEmail = (email) => email.trim().toLowerCase();

// A light check: something@something, no spaces, at most 254 characters (the longest a
// real email address can be). Fully checking emails is famously hard; this catches typos.
// (The real check comes later: sending a "confirm your email" link to it.)
const emailError = (clean) => {
    if (clean.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(clean)) return "Please enter a valid email.";
    return null;
};

const isEmailTaken = async (users, clean, exceptUserId = null) => {
    const filter = { email: clean };
    if (exceptUserId) filter._id = { $ne: exceptUserId };
    const found = await users.findOne(filter, { projection: { _id: 1 } });
    return Boolean(found);
};

// Did saving fail because the DATABASE refused a second account with this email?
// (See the unique index in db.js. 11000 is MongoDB's number for "this already exists".)
// Only happens when two requests with the same email arrive at the same moment.
const isEmailTakenError = (err) => err.code === 11000 && Boolean(err.keyPattern?.email);

// ---------- Password ----------

// At least 8 characters, so passwords like "1" aren't allowed.
// At most 72 BYTES: bcrypt (which scrambles passwords) quietly ignores everything after
// that, so a longer password would only look stronger. Bytes, not letters: an emoji
// takes 4 bytes. (Accounts made before this rule can still log in.)
const passwordError = (password) => {
    if (password.length < 8) return "Password must be at least 8 characters.";
    if (Buffer.byteLength(password, "utf8") > 72) return "Password is too long (72 characters at most).";
    return null;
};

// Scramble a password before saving it. The real password is never stored.
const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);

// Does the typed password match the saved, scrambled one?
// bcrypt scrambles the typed one the same way and compares the results.
const isRightPassword = (typed, user) => bcrypt.compare(typed, user.password);

// ---------- Sending a user to the website ----------

// Passwords never leave the server, and neither does the login version (see auth.js):
// the website has no use for it.
const publicUser = (user) => {
    const { password: _password, tokenVersion: _version, ...rest } = user;
    return rest;
};

module.exports = {
    cleanUsername,
    usernameError,
    isUsernameTaken,
    cleanEmail,
    emailError,
    isEmailTaken,
    isEmailTakenError,
    passwordError,
    hashPassword,
    isRightPassword,
    publicUser,
};
