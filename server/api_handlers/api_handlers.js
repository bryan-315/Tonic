// This file collects all the API handlers so server.js can import them in one line.

// Ingredients
const createIngredient = require("./createIngredient.js");
const getIngredients = require("./getIngredients.js");
const getOneIngredient = require("./getOneIngredient.js");
const editIngredient = require("./editIngredient.js");
const deleteIngredient = require("./deleteIngredient.js");
const favoriteIngredient = require("./favoriteIngredient.js");
// Food folders
const getFolders = require("./getFolders.js");
const createFolder = require("./createFolder.js");
const renameFolder = require("./renameFolder.js");
const deleteFolder = require("./deleteFolder.js");
const moveFoods = require("./moveFoods.js");
// Recipes
const createRecipe = require("./createRecipe.js");
const getRecipes = require("./getRecipes.js");
const getOneRecipe = require("./getOneRecipe.js");
const editRecipe = require("./editRecipe.js");
const deleteRecipe = require("./deleteRecipe.js");
const favoriteRecipe = require("./favoriteRecipe.js");
// Diary backup
const pushDiary = require("./pushDiary.js");
const getDiaryChanges = require("./getDiaryChanges.js");
// Sharing with a link
const createShare = require("./createShare.js");
const getShares = require("./getShares.js");
const openShare = require("./openShare.js");
const addShare = require("./addShare.js");
const deleteShare = require("./deleteShare.js");

module.exports = {
    createShare,
    getShares,
    openShare,
    addShare,
    deleteShare,
    pushDiary,
    getDiaryChanges,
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
};
