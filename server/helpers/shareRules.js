// The rules for sharing foods and recipes with a link (planned 2026-12-29, see BACKLOG.md).
//
// A share is a SNAPSHOT: a copy of the foods and recipes, taken when the link is made. So:
// - editing or deleting a recipe later doesn't change what the link shows
// - the person who opens it never touches the original
//
// One share is one document in the `shares` collection:
// {
//   ownerId, code: "k7Qm2x...",          the secret part of the link
//   title: "Chicken chili",              for the list of my links
//   foods:   [{ name, serving, calories, protein, carbs, fiber, fat, folder: 0 or null }],
//   recipes: [{ name, description, portions, lines: [{ food: 0, amount, unit }] }],
//   folders: [{ name, parent: null }],
//   createdAt, expiresAt
// }
// The numbers in `food`, `folder` and `parent` are POSITIONS in the lists above: `food: 0` is the
// first food. The real database IDs mean nothing in someone else's account, so they stay private.
const crypto = require("crypto");
const { toObjectIds } = require("./folderRules");

const SHARE_DAYS = 30;
// Per link. Together with MAX_SHARES (userLimits.js) this keeps one account from filling the
// free database with copies.
const MAX_SHARED_FOODS = 200;
const MAX_SHARED_RECIPES = 20;

// The secret part of the link. randomBytes is made for secrets (Math.random isn't: its numbers
// can be predicted). 16 bytes = more possibilities than anyone could ever try.
// "base64url" writes them with only letters, digits, "-" and "_", which are safe in an address.
const makeShareCode = () => crypto.randomBytes(16).toString("base64url");

// Does it look like one of our codes? (always 22 characters)
const isShareCode = (code) => typeof code === "string" && /^[A-Za-z0-9_-]{22}$/.test(code);

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

// Checks what the user picked: { foodIds, recipeIds, folderIds }, each one optional.
// Returns { error } or { value } with the same three lists as ObjectIds.
const validatePicks = (body) => {
    if (!body || typeof body !== "object") {
        return { error: "Choose something to share." };
    }
    const { foodIds = [], recipeIds = [], folderIds = [] } = body;
    const lists = [foodIds, recipeIds, folderIds];

    if (lists.some((list) => !Array.isArray(list))) {
        return { error: "Invalid list of things to share." };
    }
    if (lists.every((list) => list.length === 0)) {
        return { error: "Choose something to share." };
    }
    const [foods, recipes, folders] = lists.map(toObjectIds); // null = an invalid ID in that list
    if (!foods || !recipes || !folders) {
        return { error: "Invalid ID in the list of things to share." };
    }
    return { value: { foodIds: foods, recipeIds: recipes, folderIds: folders } };
};

// The picked folders plus every folder inside them.
// Goes around until a round finds nothing new, so the order of the folders doesn't matter.
const withSubfolders = (allFolders, pickedIds) => {
    const wanted = new Set(pickedIds.map(String));
    let sizeBefore;
    do {
        sizeBefore = wanted.size;
        allFolders.forEach((folder) => {
            if (folder.parentId && wanted.has(String(folder.parentId))) wanted.add(String(folder._id));
        });
    } while (wanted.size > sizeBefore);
    return allFolders.filter((folder) => wanted.has(String(folder._id)));
};

// Makes the snapshot from the user's own documents.
// Every field is copied BY NAME, on purpose: a new private field added to foods one day
// can't end up in a public link by accident. Photos are left out for now (decided 2026-12-29).
const buildSnapshot = ({ foods, recipes, folders }) => {
    // From a document's ID to its position in the list
    const positions = (docs) => new Map(docs.map((doc, index) => [String(doc._id), index]));
    const foodAt = positions(foods);
    const folderAt = positions(folders);
    // ?? null: `undefined` (not in this share) becomes null, a clear "none"
    const folderPosition = (id) => (id ? folderAt.get(String(id)) ?? null : null);

    return {
        folders: folders.map((folder) => ({
            name: folder.name,
            parent: folderPosition(folder.parentId), // null = a top folder in this share
        })),
        foods: foods.map((food) => ({
            name: food.name,
            serving: food.serving.map(({ amount, unit }) => ({ amount, unit })),
            calories: food.calories,
            protein: food.protein ?? null,
            carbs: food.carbs ?? null,
            fiber: food.fiber ?? null, // foods from before fiber existed don't have it
            fat: food.fat ?? null,
            folder: folderPosition(food.folderId),
        })),
        recipes: recipes.map((recipe) => ({
            name: recipe.name,
            description: recipe.description || "",
            portions: recipe.portions ? { count: recipe.portions.count, name: recipe.portions.name } : null,
            lines: recipe.lines
                .filter((line) => foodAt.has(String(line.ingredientId))) // just in case one is gone
                .map((line) => ({
                    food: foodAt.get(String(line.ingredientId)),
                    amount: line.amount,
                    unit: line.unit,
                })),
        })),
    };
};

// A name for the list of links: "Chicken chili", or "Chicken chili and 3 more"
const makeTitle = (names) =>
    (names.length === 1 ? names[0] : `${names[0]} and ${names.length - 1} more`);

module.exports = {
    SHARE_DAYS,
    MAX_SHARED_FOODS,
    MAX_SHARED_RECIPES,
    makeShareCode,
    isShareCode,
    daysFromNow,
    validatePicks,
    withSubfolders,
    buildSnapshot,
    makeTitle,
};
