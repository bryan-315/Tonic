// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const {
    SHARE_DAYS,
    MAX_SHARED_FOODS,
    MAX_SHARED_RECIPES,
    makeShareCode,
    daysFromNow,
    validatePicks,
    withSubfolders,
    buildSnapshot,
    makeTitle,
} = require("../helpers/shareRules");
const { shareCapError } = require("../helpers/userLimits");

// POST /api/shares   body: { "foodIds": [...], "recipeIds": [...], "folderIds": [...] }
// (protected by requireAuth, so req.userId is the logged-in user)
//
// Makes a link to a copy of these foods and recipes (see helpers/shareRules.js).
// Each list is optional. A recipe brings the foods it uses, a folder brings everything in it.
const createShare = async (req, res) => {
    try {
        // 1. Is the request the right shape?
        const { error, value } = validatePicks(req.body);
        if (error) {
            return res.status(400).json({ status: 400, message: error });
        }
        const { foodIds, recipeIds, folderIds } = value;

        // 2. At the cap? (see helpers/userLimits.js)
        const capError = await shareCapError(req.userId);
        if (capError) {
            return res.status(403).json({ status: 403, message: capError });
        }

        // 3. Load what was picked. The ownerId filter means someone else's things simply aren't
        //    found, so nobody can put another person's private food in a link.
        const mine = { ownerId: req.userId };
        const [pickedFoods, recipes, allFolders] = await Promise.all([
            db.collection("ingredients").find({ ...mine, _id: { $in: foodIds }, deleted: { $ne: true } }).toArray(),
            db.collection("recipes").find({ ...mine, _id: { $in: recipeIds } }).toArray(),
            folderIds.length > 0 ? db.collection("folders").find(mine).toArray() : [],
        ]);
        const pickedFolders = allFolders.filter((folder) => folderIds.some((id) => id.equals(folder._id)));

        // Something missing (deleted on another device, or not yours)? Say so, instead of
        // quietly making a link without it.
        if (
            pickedFoods.length < foodIds.length ||
            recipes.length < recipeIds.length ||
            pickedFolders.length < folderIds.length
        ) {
            return res.status(404).json({
                status: 404,
                message: "Some of those weren't found. Reload the page and try again.",
            });
        }

        // 4. Every food that goes in the link: picked, used by a recipe, or in a shared folder.
        //    $or finds each food only once, even if several of these are true.
        const folders = withSubfolders(allFolders, folderIds);
        const lineFoodIds = recipes.flatMap((recipe) => recipe.lines.map((line) => line.ingredientId));
        const foods = await db.collection("ingredients").find({
            ...mine,
            $or: [
                { _id: { $in: foodIds } },
                // Also foods deleted with "keep": the recipe still needs them for its totals
                { _id: { $in: lineFoodIds } },
                { folderId: { $in: folders.map((folder) => folder._id) }, deleted: { $ne: true } },
            ],
        }).toArray();

        // 5. Not empty, and not too much for one link
        if (foods.length === 0 && recipes.length === 0) {
            return res.status(400).json({ status: 400, message: "There are no foods in there to share." });
        }
        if (foods.length > MAX_SHARED_FOODS || recipes.length > MAX_SHARED_RECIPES) {
            return res.status(400).json({
                status: 400,
                message: `One link can hold up to ${MAX_SHARED_RECIPES} recipes and ${MAX_SHARED_FOODS} foods. Try sharing less at once.`,
            });
        }

        // 6. Save the copy
        const share = {
            // Owner comes from the login token, never from req.body
            ownerId: req.userId,
            code: makeShareCode(),
            title: makeTitle([...recipes, ...pickedFolders, ...pickedFoods].map((item) => item.name)),
            ...buildSnapshot({ foods, recipes, folders }),
            createdAt: new Date(),
            expiresAt: daysFromNow(SHARE_DAYS), // the database deletes it after this (see db.js)
        };
        const result = await db.collection("shares").insertOne(share);

        // The website builds the full address from the code
        return res.status(201).json({
            status: 201,
            message: "Link created",
            share: {
                _id: result.insertedId,
                code: share.code,
                title: share.title,
                recipeCount: recipes.length,
                foodCount: foods.length,
                createdAt: share.createdAt,
                expiresAt: share.expiresAt,
            },
        });
    } catch (err) {
        console.error("createShare error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = createShare;
