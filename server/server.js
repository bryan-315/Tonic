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
// Several can be given, separated by commas: "https://a.netlify.app,http://localhost:3000"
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
// import the handlers

// Api
const { 
    createIngredient,
    getIngredients,
    getOneIngredient,
    editIngredient,
    deleteIngredient,
    createRecipe,
    getRecipes,
    getOneRecipe,
    editRecipe,
    deleteRecipe,
    pushDiary,
    getDiaryChanges,
} = require("./api_handlers/api_handlers.js");

// Other handlers

const {
    createUser,
    logIn,
    getMe,
} = require("./user_handlers/user_handlers.js");

const App = express();

// Middleware
// CORS ("Cross-Origin Resource Sharing"):
// A browser only lets a website read answers from a server at ANOTHER address if that server
// says "I allow requests from that website". Online, the website (Netlify) and this server
// (Render) have different addresses, so this list must include the website's address.
// It's a browser rule: it stops OTHER websites from using a visitor's login on our API.
// (It doesn't stop scripts or apps; that's what requireAuth and the other checks are for.)
App.use(cors({
    origin: CLIENT_URLS,
}));

//Log info to the console
App.use(morgan("tiny"));
App.use(express.json());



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

// Recipes: also private to each user. Responses include the ingredients the recipes use,
// so the website can calculate totals.
App.post("/api/recipes", requireAuth, createRecipe);
App.get("/api/recipes", requireAuth, getRecipes);                // my recipes
App.get("/api/recipes/:id", requireAuth, getOneRecipe);
App.patch("/api/recipes/:id", requireAuth, editRecipe);
App.delete("/api/recipes/:id", requireAuth, deleteRecipe);

// Diary backup. The diary lives on the phone first (it works offline); these routes
// keep a backup copy here so it's safe, and other devices can download it.
// The newest change wins, per entry (see pushDiary.js).
App.post("/api/diary/push", requireAuth, pushDiary);           // send my changes
App.get("/api/diary/changes", requireAuth, getDiaryChanges);   // get changes made elsewhere

// Users endpoints
App.post("/user/signup", createUser);
App.post("/user/login", logIn);

// Protected routes: requireAuth runs first and checks the login token.
// Only if it's valid does the handler run, with req.userId set from the token.
App.get("/api/me", requireAuth, getMe);

// Catch all endpoint
App.use((req, res) => {
    res.status(404).json({
        status: 404,
        message: "You have reached a 404 error. This is not the page you are looking for.",
    });
});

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