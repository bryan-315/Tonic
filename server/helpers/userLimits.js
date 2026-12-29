// Per-user caps (Feature 6, step 6b).
// The free database holds 512 MB for EVERYONE. Without caps, one account (say, a bot) could
// keep saving until it's full, and then saving breaks for every user.
// The numbers are far above what a real person needs, so nobody normal ever sees them.
const { db } = require("../db");

const MAX_INGREDIENTS = 2000;
const MAX_RECIPES = 1000;
const MAX_FOLDERS = 200;
// Links that still work. Each one holds a copy of its foods and recipes, so they take real space.
const MAX_SHARES = 50;
// About 10 diary entries a day for 13 years. Deleted entries count too: they're kept as
// "tombstones" so other devices learn about the delete (see pushDiary.js).
const MAX_DIARY_ENTRIES = 50000;

// "2000" -> "2,000", for friendlier messages
const nice = (n) => n.toLocaleString("en-US");

// Each returns an error message if there's no room for more, or null if there is.
// adding: how many you want to save. Usually 1; adding a shared link can be many (addShare.js).

// Ingredients removed with "keep" (soft delete) don't count: they're gone from your list.
const ingredientCapError = async (userId, adding = 1) => {
    const count = await db.collection("ingredients").countDocuments({ ownerId: userId, deleted: { $ne: true } });
    return count + adding > MAX_INGREDIENTS
        ? `You've reached the limit of ${nice(MAX_INGREDIENTS)} foods. Delete some to add new ones.`
        : null;
};

const folderCapError = async (userId, adding = 1) => {
    const count = await db.collection("folders").countDocuments({ ownerId: userId });
    return count + adding > MAX_FOLDERS
        ? `You've reached the limit of ${nice(MAX_FOLDERS)} folders. Delete some to add new ones.`
        : null;
};

const recipeCapError = async (userId, adding = 1) => {
    const count = await db.collection("recipes").countDocuments({ ownerId: userId });
    return count + adding > MAX_RECIPES
        ? `You've reached the limit of ${nice(MAX_RECIPES)} recipes. Delete some to add new ones.`
        : null;
};

const shareCapError = async (userId) => {
    const count = await db.collection("shares").countDocuments({ ownerId: userId, expiresAt: { $gt: new Date() } });
    return count >= MAX_SHARES
        ? `You've reached the limit of ${nice(MAX_SHARES)} links. Turn some off to make new ones.`
        : null;
};

// For a diary backup: only entries the server doesn't have yet make the diary grow
// (changes to existing entries replace them). `ids` are the ids being backed up.
const diaryCapError = async (userId, ids) => {
    const entries = db.collection("diaryEntries");
    const alreadySaved = await entries.countDocuments({ ownerId: userId, id: { $in: ids } });
    const newOnes = ids.length - alreadySaved;
    if (newOnes === 0) return null;
    const count = await entries.countDocuments({ ownerId: userId });
    return count + newOnes > MAX_DIARY_ENTRIES
        ? `Your diary has reached the limit of ${nice(MAX_DIARY_ENTRIES)} entries.`
        : null;
};

module.exports = {
    MAX_INGREDIENTS,
    MAX_RECIPES,
    MAX_FOLDERS,
    MAX_SHARES,
    MAX_DIARY_ENTRIES,
    ingredientCapError,
    folderCapError,
    recipeCapError,
    shareCapError,
    diaryCapError,
};
