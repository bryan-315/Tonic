// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const { ObjectId } = require("mongodb");
const bcrypt = require("bcrypt");
const { createToken } = require("../auth");

const createUser = async (req, res) => {
    
    try {
        const { username, email, password, confirmPassword } = req.body;

        // Validate input
        if (!username || typeof username !== "string") {
            return res.status(400).json({ status: 400, message: "Invalid username." });
        }
        if (username.toLowerCase().includes('tonic')) {
            return res.status(400).json({ status: 400, message: "Invalid username" });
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

        // Clean up text before checking
        const cleanEmail = email.trim().toLowerCase();
        const cleanUsername = username.trim();

        // Sizes and shapes (step 6b: the app is public, so the server can't trust the form).
        // Without limits, someone could sign up with a 100,000-letter username.
        if (cleanUsername.length < 3 || cleanUsername.length > 30) {
            return res.status(400).json({ status: 400, message: "Username must be 3 to 30 characters." });
        }
        // A light check: something@something, no spaces, at most 254 characters (the longest a
        // real email address can be). Fully checking emails is famously hard; this catches typos.
        if (cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(cleanEmail)) {
            return res.status(400).json({ status: 400, message: "Please enter a valid email." });
        }
        // At least 8 characters, so passwords like "1" aren't allowed.
        // At most 72 BYTES: bcrypt (which scrambles passwords) quietly ignores everything after
        // that, so a longer password would only look stronger. Bytes, not letters: an emoji
        // takes 4 bytes. (Accounts made before this rule can still log in.)
        if (password.length < 8) {
            return res.status(400).json({ status: 400, message: "Password must be at least 8 characters." });
        }
        if (Buffer.byteLength(password, "utf8") > 72) {
            return res.status(400).json({ status: 400, message: "Password is too long (72 characters at most)." });
        }

        // Check if user already exists
        const users = db.collection("users");

        //check email then check username
        const existingUser = await users.findOne({ email: cleanEmail });
        if (existingUser) {
            return res.status(400).json({ status: 400, message: "User already exists" });
        }
        const existingUserName = await users.findOne({ username: cleanUsername });
        if (existingUserName) {
            return res.status(400).json({ status: 400, message: "Username already taken" });
        }

        //check is done now create pass
        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = {
            username: cleanUsername,
            email: cleanEmail,
            password: hashedPassword,
        };

        //remove password before sending back to client
        const { password: _, ...newUserWithoutPassword } = newUser;
        //add new user to db
        const result = await users.insertOne(newUser);
        // A new account is logged in right away, so it gets a login token too
        const token = createToken(result.insertedId);
        //send the info back to client (same shape as login: { user, token })
        res.status(201).json({ status: 201, message: "User created successfully", user: { ...newUserWithoutPassword, _id: result.insertedId }, token });
    } catch (err) {
        console.error("Error during signup:", err);
        res.status(500).json({ status: 500, message: "Server error during signup." });
    }
}

module.exports = createUser;