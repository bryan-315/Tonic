"use strict";

// Load the settings from server/.env into process.env FIRST, before anything reads them.
// (db.js and auth.js load it too; loading it twice is harmless.)
// Online there is no .env file: the host (Render) fills in process.env from its settings page.
require("dotenv").config();

// ---------- Settings (environment variables) ----------
// The same code runs on my PC and online; only these settings change.
// Each one has a default that matches my PC, so on my PC nothing needs to be set.
//
// PORT: which "door number" the server listens on. Render chooses it and passes it in.
const PORT = process.env.PORT || 8000;
// CLIENT_URL: the website address(es) allowed to talk to this server (see CORS below).
// Several can be given, separated by commas: "https://tonic-supercharged.bryancruz420420.workers.dev,http://localhost:3000"
const CLIENT_URLS = (process.env.CLIENT_URL || "http://localhost:3000")
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean);

// import the needed node_modules.
const express = require("express");
const morgan = require("morgan");
const cors = require("cors");
const { connectToDb, closeDb } = require("./db");
const { requireAuth } = require("./auth");
const {
    setUpProxy,
    safetyHeaders,
    generalLimiter,
    loginLimiter,
    signupLimiter,
    accountLimiter,
    readJsonBody,
    errorHandler,
} = require("./security");
// import the handlers

// Api
const { 
    createIngredient,
    getIngredients,
    getOneIngredient,
    editIngredient,
    deleteIngredient,
    favoriteIngredient,
    getFolders,
    createFolder,
    renameFolder,
    deleteFolder,
    moveFoods,
    createRecipe,
    getRecipes,
    getOneRecipe,
    editRecipe,
    deleteRecipe,
    favoriteRecipe,
    pushDiary,
    getDiaryChanges,
    createShare,
    getShares,
    openShare,
    addShare,
    deleteShare,
} = require("./api_handlers/api_handlers.js");

// Other handlers

const {
    createUser,
    logIn,
    getMe,
    changeUsername,
    changeEmail,
    changePassword,
    deleteAccount,
} = require("./user_handlers/user_handlers.js");

const App = express();

// Read the real visitor's address from the host's proxy, if there is one (see security.js)
setUpProxy(App);

// Middleware. ORDER MATTERS: each request goes through these top to bottom.

// 1. Log every request first, so refused ones (e.g. 429 "too many") show in the log too.
// Like morgan's "tiny" format, plus the visitor's address (:remote-addr, which is req.ip) at the
// start. Online, that shows whether TRUST_PROXY is right: it should be the visitor's real address,
// not the address of Render's or Cloudflare's "front desk". It also helps spot bots in the logs.
App.use(morgan(":remote-addr :method :url :status :res[content-length] - :response-time ms"));

// 2. Safety headers on every answer (see security.js)
App.use(safetyHeaders);

// 3. CORS ("Cross-Origin Resource Sharing"):
// A browser only lets a website read answers from a server at ANOTHER address if that server
// says "I allow requests from that website". Online, the website (Cloudflare) and this server
// (Render) have different addresses, so this list must include the website's address.
// It's a browser rule: it stops OTHER websites from using a visitor's login on our API.
// (It doesn't stop scripts or apps; that's what requireAuth and the other checks are for.)
// CORS comes BEFORE the rate limit on purpose: a "too many requests" answer also needs the CORS
// "allowed" stamp, or the browser hides it and the website thinks the server is unreachable.
App.use(cors({
    origin: CLIENT_URLS,
}));

// 4. Rate limit for every request (login and signup have stricter ones on their routes below)
App.use(generalLimiter);

// 5. Read JSON bodies, with a size limit (bigger for diary backups, see security.js)
App.use(readJsonBody);



App.get("/", (req, res) => {
    res.status(200).json({
        status: 200,
        message: "Welcome to the Tonic API",
    });
});

// API endpoints

// Ingredients: private to each user, so every route needs a login (requireAuth).
// The handlers know who you are from req.userId (from the token), never from the URL or body.
App.post("/api/ingredients", requireAuth, createIngredient);
App.get("/api/ingredients", requireAuth, getIngredients);        // my ingredients
App.get("/api/ingredients/:id", requireAuth, getOneIngredient);
App.patch("/api/ingredients/:id", requireAuth, editIngredient);
App.delete("/api/ingredients/:id", requireAuth, deleteIngredient);
App.patch("/api/ingredients/:id/favorite", requireAuth, favoriteIngredient); // pin / unpin (★)

// Food folders: folders can hold foods and other folders, up to 3 levels (see helpers/folderRules.js)
App.get("/api/folders", requireAuth, getFolders);                // my folders
App.post("/api/folders", requireAuth, createFolder);
App.patch("/api/folders/:id", requireAuth, renameFolder);
App.delete("/api/folders/:id", requireAuth, deleteFolder);       // its foods move up, never deleted
App.post("/api/folders/move-foods", requireAuth, moveFoods);     // put many foods in a folder at once

// Recipes: also private to each user. Responses include the ingredients the recipes use,
// so the website can calculate totals.
App.post("/api/recipes", requireAuth, createRecipe);
App.get("/api/recipes", requireAuth, getRecipes);                // my recipes
App.get("/api/recipes/:id", requireAuth, getOneRecipe);
App.patch("/api/recipes/:id", requireAuth, editRecipe);
App.delete("/api/recipes/:id", requireAuth, deleteRecipe);
App.patch("/api/recipes/:id/favorite", requireAuth, favoriteRecipe); // pin / unpin (★)

// Diary backup. The diary lives on the phone first (it works offline); these routes
// keep a backup copy here so it's safe, and other devices can download it.
// The newest change wins, per entry (see pushDiary.js).
App.post("/api/diary/push", requireAuth, pushDiary);           // send my changes
App.get("/api/diary/changes", requireAuth, getDiaryChanges);   // get changes made elsewhere

// Sharing foods and recipes with a link. A link holds a copy, and stops working after 30 days
// (see helpers/shareRules.js).
App.post("/api/shares", requireAuth, createShare);
App.get("/api/shares", requireAuth, getShares);                // my links
App.get("/api/shares/:code", openShare);                       // NO login: anyone with the link can look
App.post("/api/shares/:code/add", requireAuth, addShare);      // copy it all into my account
App.delete("/api/shares/:id", requireAuth, deleteShare);       // turn a link off

// Users endpoints
// Each has its own stricter limit, which runs before the handler (see security.js)
App.post("/user/signup", signupLimiter, createUser);
App.post("/user/login", loginLimiter, logIn);

// Protected routes: requireAuth runs first and checks the login token.
// Only if it's valid does the handler run, with req.userId set from the token.
App.get("/api/me", requireAuth, getMe);

// Account page: change my username, email or password (only my own account: req.userId).
// Email and password ask for the current password, so they also get the account limiter.
App.patch("/api/me/username", requireAuth, changeUsername);
App.patch("/api/me/email", requireAuth, accountLimiter, changeEmail);
App.patch("/api/me/password", requireAuth, accountLimiter, changePassword);
// Delete my account and everything in it (needs the current password and the word DELETE)
App.delete("/api/me", requireAuth, accountLimiter, deleteAccount);

// Catch all endpoint
App.use((req, res) => {
    res.status(404).json({
        status: 404,
        message: "You have reached a 404 error. This is not the page you are looking for.",
    });
});

// Errors (too-big or broken requests, anything unexpected) answered in JSON. Must be LAST.
App.use(errorHandler);

// Start-up order matters:
// 1. connect to the database once
// 2. only then start accepting requests
// That way no request ever arrives before the database is ready.
const startServer = async () => {
    // Without a secret, login tokens can't be signed or checked, so stop right away
    if (!process.env.JWT_SECRET) {
        console.error("Missing JWT_SECRET in server/.env. Add a line like: JWT_SECRET=<long random text>");
        process.exit(1);
    }

    try {
        await connectToDb();
    } catch (err) {
        // No database = the API can't do anything useful, so stop with a clear message
        // instead of starting a server where every request fails.
        console.error("Could not connect to MongoDB:", err.message);
        process.exit(1);
    }

    App.listen(PORT, () => console.log(`Listening on port ${PORT}`));
};

startServer();

// Close the database connection politely before exiting.
// - Ctrl+C (on my PC) sends a "SIGINT" signal
// - Hosts like Render send "SIGTERM" when they stop the old server (e.g. during a new deploy)
const shutDown = async () => {
    await closeDb();
    process.exit(0);
};
process.on("SIGINT", shutDown);
process.on("SIGTERM", shutDown);