// Sharing foods and recipes with a link. Plain functions (no React), so they're easy to test
// (see share.test.js). The server side is in server/helpers/shareRules.js.
import { folderPath, foodsAnywhereIn } from './folders';

// The full address of a link. window.location.origin is the website you're on now:
// http://localhost:3000 on my PC, the real address online. So no address is written in the code.
export const shareUrl = (code) => `${window.location.origin}/share/${code}`;

// "1 recipe", "3 recipes"
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// "1 recipe and 3 foods", "3 foods", "2 recipes"
export const contentsText = (recipeCount, foodCount) =>
    [recipeCount > 0 && count(recipeCount, 'recipe'), foodCount > 0 && count(foodCount, 'food')]
        .filter(Boolean)
        .join(' and ');

/*
  What's ticked in the share window ("picks"):
    { foodIds: [], recipeIds: [], folderIds: [] }
  Ticking a folder stores only the FOLDER, and its foods count as ticked because of it.
  That way the link knows it was a whole folder, and the other person gets the folder too.
*/
export const NO_PICKS = { foodIds: [], recipeIds: [], folderIds: [] };

// The ticked folders on the way to this one (itself included)
const tickedOnTheWay = (picks, folders, folderId) =>
    folderPath(folders, folderId).map((folder) => folder._id).filter((id) => picks.folderIds.includes(id));

export const isFolderPicked = (picks, folders, folderId) =>
    tickedOnTheWay(picks, folders, folderId).length > 0;

export const isFoodPicked = (picks, folders, food) =>
    picks.foodIds.includes(food._id) || isFolderPicked(picks, folders, food.folderId);

// Take some foods out. A ticked folder missing a food isn't a whole folder anymore, so it gets
// unticked, and its other foods stay ticked one by one.
const untick = (picks, folders, foods, folderId, leaving) => {
    const broken = tickedOnTheWay(picks, folders, folderId);
    const staying = broken
        .flatMap((id) => foodsAnywhereIn(foods, folders, id))
        .map((food) => food._id);
    return {
        ...picks,
        folderIds: picks.folderIds.filter((id) => !broken.includes(id)),
        // new Set = each food only once
        foodIds: [...new Set([...picks.foodIds, ...staying])].filter((id) => !leaving.includes(id)),
    };
};

export const toggleFood = (picks, folders, foods, food) =>
    (isFoodPicked(picks, folders, food)
        ? untick(picks, folders, foods, food.folderId, [food._id])
        : { ...picks, foodIds: [...picks.foodIds, food._id] });

export const toggleFolder = (picks, folders, foods, folderId) => {
    const inside = foodsAnywhereIn(foods, folders, folderId).map((food) => food._id);
    if (isFolderPicked(picks, folders, folderId)) {
        return untick(picks, folders, foods, folderId, inside);
    }
    return {
        ...picks,
        // The folder now covers everything in it, so those don't need their own tick
        folderIds: [
            ...picks.folderIds.filter((id) => !folderPath(folders, id).some((one) => one._id === folderId)),
            folderId,
        ],
        foodIds: picks.foodIds.filter((id) => !inside.includes(id)),
    };
};

export const toggleRecipe = (picks, recipeId) => ({
    ...picks,
    recipeIds: picks.recipeIds.includes(recipeId)
        ? picks.recipeIds.filter((id) => id !== recipeId)
        : [...picks.recipeIds, recipeId],
});

// How much the link will hold. `extra` = foods that weren't ticked, but come along with a recipe.
export const countPicks = (picks, folders, foods, recipes) => {
    const ticked = new Set(foods.filter((food) => isFoodPicked(picks, folders, food)).map((food) => food._id));
    const inRecipes = new Set(
        recipes
            .filter((recipe) => picks.recipeIds.includes(recipe._id))
            .flatMap((recipe) => recipe.lines.map((line) => line.ingredientId))
    );
    const extra = [...inRecipes].filter((id) => !ticked.has(id)).length;
    return { recipes: picks.recipeIds.length, foods: ticked.size + extra, extra };
};
