// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const { createToken } = require("../auth");
// The username / email / password rules, shared with the Account page routes
const {
    cleanUsername,
    usernameError,
    isUsernameTaken,
    cleanEmail,
    emailError,
    isEmailTaken,
    isEmailTakenError,
    passwordError,
    hashPassword,
    publicUser,
} = require("../helpers/accountRules");

const createUser = async (req, res) => {
    try {
        const { username, email, password, confirmPassword } = req.body;

        // Check the types BEFORE calling string methods like .trim() on them
        if (!username || typeof username !== "string") {
            return res.status(400).json({ status: 400, message: "Invalid username." });
        }
        if (!email || typeof email !== "string") {
            return res.status(400).json({ status: 400, message: "Invalid email." });
        }
        if (!password || typeof password !== "string") {
            return res.status(400).json({ status: 400, message: "Invalid password." });
        }
        if (!confirmPassword || typeof confirmPassword !== "string") {
            return res.status(400).json({ status: 400, message: "Invalid confirm password." });
        }
        if (password !== confirmPassword) {
            return res.status(400).json({ status: 400, message: "Passwords do not match." });
        }

        // Clean up text before checking (and save the cleaned version)
        const name = cleanUsername(username);
        const mail = cleanEmail(email);

        // Sizes and shapes (step 6b: the app is public, so the server can't trust the form).
        // Each check returns a message, or null when it's fine. See helpers/accountRules.js.
        const problem = usernameError(name) || emailError(mail) || passwordError(password);
        if (problem) {
            return res.status(400).json({ status: 400, message: problem });
        }

        // Already used? Usernames ignore capitals ("Bryan" = "bryan"); emails are saved in small letters.
        const users = db.collection("users");
        if (await isEmailTaken(users, mail)) {
            return res.status(400).json({ status: 400, message: "An account with this email already exists." });
        }
        if (await isUsernameTaken(users, name)) {
            return res.status(400).json({ status: 400, message: "Username already taken." });
        }

        const newUser = {
            username: name,
            email: mail,
            password: await hashPassword(password),
            // Login version: goes up by 1 when the password changes, which ends logins on
            // other devices (see auth.js). Accounts made before this field existed count as 0.
            tokenVersion: 0,
            // Nobody has confirmed their email yet: there's no "confirm your email" link so far.
            // Saved now so the future email check has a place to write "true".
            emailVerified: false,
        };
        const result = await users.insertOne(newUser);
        newUser._id = result.insertedId;

        // A new account is logged in right away, so it gets a login token too
        const token = createToken(newUser._id, newUser.tokenVersion);

        // Same shape as login: { user, token }. publicUser() removes the password.
        res.status(201).json({ status: 201, message: "User created successfully", user: publicUser(newUser), token });
    } catch (err) {
        if (isEmailTakenError(err)) {
            return res.status(400).json({ status: 400, message: "An account with this email already exists." });
        }
        console.error("Error during signup:", err);
        res.status(500).json({ status: 500, message: "Server error during signup." });
    }
};

module.exports = createUser;
