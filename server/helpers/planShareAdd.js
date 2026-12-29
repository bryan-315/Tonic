// Works out what adding a share would do, WITHOUT saving anything. No database in here: it gets
// everything it needs, and returns a plan (see addShare.js, which carries it out).
//
// For each food in the share:
//   1. You already have the same one (same name and numbers)  -> use yours
//   2. You have another one with that name                    -> you choose:
//        "keep" = use yours, "new" = add theirs as "Oats (2)"
//   3. You don't have it                                      -> add it
// The same goes for recipes. (Decided 2026-12-29, see BACKLOG.md)
//
// Because of rule 1, adding the same link twice doesn't make doubles. It also means that if
// saving stops halfway (say, the server restarts), trying again just adds what's missing.
const { ObjectId } = require("mongodb");

const MAX_NAME_LENGTH = 100; // same as validateIngredient.js and validateRecipe.js
const MACROS = ["calories", "protein", "carbs", "fiber", "fat"];

const lower = (text) => text.toLowerCase();

// "Oats (2)" -> "oats": to find the copies that were added as "(2)" before
const baseName = (name) => name.replace(/ \(\d+\)$/, "");
const sameBase = (a, b) => lower(baseName(a)) === lower(baseName(b));

// The name itself if it's free, or "Oats (2)", "Oats (3)"...  `taken`: a Set of lowercase names
const freeName = (name, taken) => {
    let result = name;
    for (let n = 2; taken.has(lower(result)); n++) {
        const ending = ` (${n})`;
        // Cut a very long name, so it still fits with the ending
        result = baseName(name).slice(0, MAX_NAME_LENGTH - ending.length) + ending;
    }
    return result;
};

// Same servings (in any order) and same macros? A blank macro counts as 0, like in the totals.
const sameFood = (a, b) =>
    a.serving.length === b.serving.length &&
    a.serving.every((row) => b.serving.some((other) => other.unit === row.unit && other.amount === row.amount)) &&
    MACROS.every((macro) => (a[macro] ?? 0) === (b[macro] ?? 0));

// `lines` here are the share's lines, already pointing at this user's foods
const sameRecipe = (mine, recipe, lines) =>
    (mine.description || "") === recipe.description &&
    (mine.portions?.count ?? null) === (recipe.portions?.count ?? null) &&
    (mine.portions?.name ?? null) === (recipe.portions?.name ?? null) &&
    mine.lines.length === lines.length &&
    mine.lines.every((line, i) =>
        String(line.ingredientId) === String(lines[i].ingredientId) &&
        line.amount === lines[i].amount &&
        line.unit === lines[i].unit
    );

// Only what's needed to compare two foods on screen
const forScreen = ({ serving, calories, protein, carbs, fiber, fat }) =>
    ({ serving, calories, protein: protein ?? null, carbs: carbs ?? null, fiber: fiber ?? null, fat: fat ?? null });

// choices: { foods: { "0": "keep" }, recipes: { "2": "new" } }, by position in the share.
// It comes from a request, so anything that isn't exactly "keep" or "new" counts as "not chosen".
const readChoice = (choices, kind, index) => {
    const choice = choices?.[kind]?.[index];
    return choice === "keep" || choice === "new" ? choice : null;
};

// Returns { conflicts: { foods, recipes }, newFolders, newFoods, newRecipes }.
// Anything in `conflicts` still needs a choice: don't save the plan then.
const planShareAdd = ({ share, myFoods, myRecipes, myFolders, choices }) => {
    const conflicts = { foods: [], recipes: [] };
    const newFolders = [];
    const newFoods = [];
    const newRecipes = [];

    // --- Folders: made only when a new food needs one ---
    const folderIds = new Map(); // position in the share -> the folder's ID in this account
    const folderIdFor = (position) => {
        if (position === null) return null;
        if (folderIds.has(position)) return folderIds.get(position);
        const { name, parent } = share.folders[position];
        const parentId = folderIdFor(parent); // the folder around it first (calls itself)
        const existing = myFolders.find((folder) =>
            lower(folder.name) === lower(name) && String(folder.parentId) === String(parentId));
        const id = existing ? existing._id : new ObjectId();
        if (!existing) newFolders.push({ _id: id, name, parentId });
        folderIds.set(position, id);
        return id;
    };

    // --- Foods: find or make each one, and remember its ID for the recipes ---
    const foodNames = new Set(myFoods.map((food) => lower(food.name)));
    const foodIds = share.foods.map((food, index) => {
        const same = myFoods.find((mine) => sameBase(mine.name, food.name) && sameFood(mine, food));
        if (same) return same._id;

        const mine = myFoods.find((one) => lower(one.name) === lower(food.name));
        const choice = readChoice(choices, "foods", index);
        // Yours can only be used if it has every unit the recipes need. A recipe with
        // "1 scoop" can't be calculated with a food that only knows grams.
        const canKeep = Boolean(mine) && share.recipes.every((recipe) => recipe.lines.every((line) =>
            line.food !== index || mine.serving.some((row) => row.unit === line.unit)));
        if (mine && choice === "keep" && canKeep) return mine._id;

        const name = freeName(food.name, foodNames);
        foodNames.add(lower(name));
        if (mine && choice !== "new") {
            conflicts.foods.push({
                index, name: food.name, newName: name, canKeep, mine: forScreen(mine), theirs: forScreen(food),
            });
        }
        // The ID is made here instead of by the database, so the recipes below can use it already
        const _id = new ObjectId();
        newFoods.push({ _id, ...forScreen(food), name, imageUrl: null, folderId: folderIdFor(food.folder) });
        return _id;
    });

    // --- Recipes ---
    const recipeNames = new Set(myRecipes.map((recipe) => lower(recipe.name)));
    share.recipes.forEach((recipe, index) => {
        const lines = recipe.lines.map((line) => ({
            ingredientId: foodIds[line.food], amount: line.amount, unit: line.unit,
        }));
        if (myRecipes.some((mine) => sameBase(mine.name, recipe.name) && sameRecipe(mine, recipe, lines))) return;

        const mine = myRecipes.find((one) => lower(one.name) === lower(recipe.name));
        const choice = readChoice(choices, "recipes", index);
        if (mine && choice === "keep") return;

        const name = freeName(recipe.name, recipeNames);
        recipeNames.add(lower(name));
        if (mine && choice !== "new") conflicts.recipes.push({ index, name: recipe.name, newName: name });
        newRecipes.push({
            _id: new ObjectId(), name, lines, description: recipe.description, imageUrl: null, portions: recipe.portions,
        });
    });

    return { conflicts, newFolders, newFoods, newRecipes };
};

module.exports = { planShareAdd, freeName };
