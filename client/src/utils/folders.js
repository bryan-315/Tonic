// Working with food folders. Plain functions (no React), so they're easy to test
// (see folders.test.js).
//
// The server sends a FLAT list of folders. Each one only knows the folder it's inside:
//   { _id: '2', name: 'Chicken', parentId: '1' }     parentId null = a top folder
// And each food knows its folder: food.folderId (null or missing = not in a folder).

// Same limit as the server (server/helpers/folderRules.js), which is the one that really checks.
// Here it only decides whether to show the "+ New folder" button.
export const MAX_FOLDER_DEPTH = 3;
export const MAX_FOLDER_NAME_LENGTH = 40;

// Used in the web address for the "Not in a folder" list: /foods?view=folders&folder=none
export const NO_FOLDER = 'none';

// The web address of a folder. No ID = the top, where all the main folders are.
// The open folder lives in the address (not in useState) so the phone's Back button goes
// back to the previous folder instead of leaving the page.
export const folderUrl = (id) =>
    (id ? `/foods?view=folders&folder=${encodeURIComponent(id)}` : '/foods?view=folders');

// The folders directly inside a folder, A to Z. parentId null = the top folders.
export const foldersInside = (folders, parentId) =>
    folders
        .filter((folder) => folder.parentId === parentId)
        .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'accent' }));

// The way to a folder, from the top: [Meat, Chicken, Frozen]. [] if it doesn't exist.
// Its length is also how deep the folder is.
export const folderPath = (folders, id) => {
    const path = [];
    let current = folders.find((folder) => folder._id === id);
    // The "already in the path" check means broken data can never make this loop forever
    while (current && !path.includes(current)) {
        path.unshift(current); // add at the START: we're climbing from the bottom up
        const { parentId } = current;
        current = folders.find((folder) => folder._id === parentId);
    }
    return path;
};

// "Meat / Chicken", or '' for a food that isn't in a folder
export const folderPathText = (folders, id) =>
    folderPath(folders, id).map((folder) => folder.name).join(' / ');

// Every folder with its full path, in the order for a dropdown: each folder is followed by
// the ones inside it. [{ id, label: 'Meat' }, { id, label: 'Meat / Chicken' }, ...]
export const folderOptions = (folders, parentId = null) =>
    foldersInside(folders, parentId).flatMap((folder) => [
        { id: folder._id, label: folderPathText(folders, folder._id) },
        // The function calls itself for the folders inside this one ("recursion").
        // It stops by itself when a folder has none.
        ...folderOptions(folders, folder._id),
    ]);

// The foods directly in a folder (not the ones in its subfolders).
// NO_FOLDER gives the foods without one. A food whose folder no longer exists counts as
// "Not in a folder" too, so a food can never get lost.
export const foodsDirectlyIn = (foods, folders, id) => {
    if (id !== NO_FOLDER) return foods.filter((food) => food.folderId === id);
    const known = new Set(folders.map((folder) => folder._id));
    return foods.filter((food) => !known.has(food.folderId));
};

// The foods in a folder AND everywhere below it. Used for the search and the count on each folder.
export const foodsAnywhereIn = (foods, folders, id) => {
    if (id === NO_FOLDER) return foodsDirectlyIn(foods, folders, id);
    // A food is below this folder if this folder is somewhere on the way to the food's folder
    return foods.filter((food) => folderPath(folders, food.folderId).some((folder) => folder._id === id));
};
