// Shared database connection, opened once when the server starts (see db.js)
const { db } = require('../db');
const bcrypt = require('bcrypt');
const { createToken } = require('../auth');
const { publicUser } = require('../helpers/accountRules');

const logIn = async (req, res) => {
    try {
        const { email, password } = req.body;
        // Validate input
        if (!email || typeof email !== 'string') {
            return res.status(400).json({ status: 400, message: 'Invalid email.' });
        }
        if (!password || typeof password !== 'string') {
            return res.status(400).json({ status: 400, message: 'Invalid password.' });
        }
        const users = db.collection('users');
        // Check if user exists
        // `const` matters: without it, cleanEmail becomes a global variable shared by every request
        const cleanEmail = email.trim().toLowerCase();
        const user = await users.findOne({ email: cleanEmail });
        // The SAME message whether the email or the password is wrong. Different messages
        // ("User not found" vs "Wrong password") would tell a bot which emails have accounts here.
        const wrongLogin = { status: 400, message: 'Wrong email or password.' };
        if (!user) {
            return res.status(400).json(wrongLogin);
        }
        // Check password
        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(400).json(wrongLogin);
        }
        // Remove password from user object before sending response
        const userWithoutPassword = publicUser(user);
        // Give the user their login token ("membership card"); the website sends it back on future requests
        const token = createToken(user._id, user.tokenVersion);
        // Send response (same shape as signup: { user, token })
        res.status(200).json({ status: 200, user: userWithoutPassword, token, message: 'Login successful' });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ status: 500, message: 'Server error during login.' });
    }
}

module.exports = logIn;