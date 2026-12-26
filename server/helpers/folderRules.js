// The rules for food folders, shared by every folder route so they can't drift apart.
//
// How folders are saved (decided 2026-12-25):
// - A folder is one document in the `folders` collection:
//     { _id, ownerId, name: "Chicken", parentId: <the folder it's inside, or null> }
//   parentId null = a top folder. This is how folders inside folders work: each folder only
//   knows the one folder it's in, and following the parents leads back to the top.
// - A food remembers its folder: `folderId` (null or missing = "Not in a folder").
//   One field on the food = a food can only ever be in ONE folder.
const { db } = require("../db");
const { ObjectId } = require("mongodb");
const { NAME_COLLATION } = require("./validateIngredient");
const findOwn = require("./findOwn");

const MAX_FOLDER_NAME_LENGTH = 40;
// Meat / Chicken / Frozen = 3 levels
const MAX_FOLDER_DEPTH = 3;

// Checks and cleans a folder name. Returns { error } or { value }.
const cleanFolderName = (name) => {
    // Type check BEFORE .trim(), otherwise a number or undefined would crash
    if (typeof name !== "string" || !name.trim()) {
        return { error: "Please give the folder a name." };
    }
    const value = name.trim();
    if (value.length > MAX_FOLDER_NAME_LENGTH) {
        return { error: `Folder names must be ${MAX_FOLDER_NAME_LENGTH} characters or less.` };
    }
    return { value };
};

// Checks a folder ID sent in a request BODY, where null means "no folder".
// Returns one of:
//   { status, message }  -> send this as the error response
//   { folder: null }      -> no folder
//   { folder: {...} }     -> found, and it's yours
const findTargetFolder = async (id, userId) => {
    if (id === null) return { folder: null };
    // A body can hold any type (a number, an object...), so make sure it's text first
    if (typeof id !== "string") {
        return { status: 400, message: "Invalid folder ID." };
    }
    const found = await findOwn("folders", id, userId, "Folder");
    return found.doc ? { folder: found.doc } : found;
};

// How deep is this folder? A top folder is 1, a folder inside it is 2...
// Climbs from parent to parent until it reaches the top.
const folderDepth = async (folder) => {
    let depth = 1;
    let current = folder;
    // Stopping at the max also means this can never loop forever, even with broken data
    while (current.parentId && depth < MAX_FOLDER_DEPTH) {
        current = await db.collection("folders").findOne({ _id: current.parentId, ownerId: folder.ownerId });
        if (!current) break;
        depth += 1;
    }
    return depth;
};

// Another folder with this name in the same place? ("meat" = "Meat")
// The same name in two DIFFERENT places is fine: Meat / Frozen and Veggies / Frozen.
// exceptId: skip this folder itself, so renaming "meat" to "Meat" isn't a duplicate.
const findSameName = (name, parentId, userId, exceptId = null) =>
    db.collection("folders").findOne(
        { ownerId: userId, parentId, name, _id: { $ne: exceptId } },
        { collation: NAME_COLLATION }
    );

// For creating or editing a food: the optional `folderId` in the body.
// Returns one of:
//   { status, message }           -> send this as the error response
//   { fields: {} }                 -> not sent: leave the food's folder as it is
//   { fields: { folderId } }       -> save this with the food
const folderFieldForFood = async (body, userId) => {
    if (body.folderId === undefined) return { fields: {} };
    const target = await findTargetFolder(body.folderId, userId);
    if (target.status) return target;
    return { fields: { folderId: target.folder ? target.folder._id : null } };
};

// Turns a list of text IDs into ObjectIds, each only once. Returns null if any is invalid.
const toObjectIds = (ids) => {
    if (ids.some((id) => typeof id !== "string" || !ObjectId.isValid(id))) return null;
    return [...new Set(ids)].map((id) => new ObjectId(id));
};

module.exports = {
    MAX_FOLDER_NAME_LENGTH,
    MAX_FOLDER_DEPTH,
    cleanFolderName,
    findTargetFolder,
    folderDepth,
    findSameName,
    folderFieldForFood,
    toObjectIds,
};
