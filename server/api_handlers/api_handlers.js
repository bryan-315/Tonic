// This file collects all the API handlers so server.js can import them in one line.

// Ingredients
const createIngredient = require("./createIngredient.js");
const getIngredients = require("./getIngredients.js");
const getOneIngredient = require("./getOneIngredient.js");
const editIngredient = require("./editIngredient.js");
const deleteIngredient = require("./deleteIngredient.js");
const favoriteIngredient = require("./favoriteIngredient.js");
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

module.exports = {
    pushDiary,
    getDiaryChanges,
    createIngredient,
    getIngredients,
    getOneIngredient,
    editIngredient,
    deleteIngredient,
    favoriteIngredient,
    createRecipe,
    getRecipes,
    getOneRecipe,
    editRecipe,
    deleteRecipe,
    favoriteRecipe,
};
