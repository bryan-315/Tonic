// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const findOwn = require("../helpers/findOwn");
const { MAX_FOLDER_NAME_LENGTH, findSameName } = require("../helpers/folderRules");

// A free name for a subfolder moving up, in case that place already has a folder with its name:
// "Frozen" -> "Frozen (2)" -> "Frozen (3)"..., like Windows does.
const freeName = async (subfolder, parentId, userId) => {
    let name = subfolder.name;
    let number = 2;
    while (await findSameName(name, parentId, userId, subfolder._id)) {
        const ending = ` (${number})`;
        // Shorten a very long name so it still fits the limit with the ending
        name = subfolder.name.slice(0, MAX_FOLDER_NAME_LENGTH - ending.length) + ending;
        number += 1;
    }
    return name;
};

// DELETE /api/folders/:id
// (protected by requireAuth, so req.userId is the logged-in user)
//
// Never deletes a food (decided 2026-12-25): the foods and subfolders inside move up one level,
// into the folder this one was in. For a top folder, its foods become "Not in a folder".
const deleteFolder = async (req, res) => {
    try {
        // 1. Does it exist, and is it yours?
        const found = await findOwn("folders", req.params.id, req.userId, "Folder");
        if (!found.doc) {
            return res.status(found.status).json({ status: found.status, message: found.message });
        }
        const folder = found.doc;
        const folders = db.collection("folders");

        // 2. Move everything out FIRST, and delete the folder last. If something fails halfway,
        //    the folder is still there and you can simply try again. The other way round,
        //    foods could be left pointing at a folder that no longer exists.
        await db.collection("ingredients").updateMany(
            { ownerId: req.userId, folderId: folder._id },
            { $set: { folderId: folder.parentId } }
        );
        // One by one, because each might need a different name
        const subfolders = await folders.find({ ownerId: req.userId, parentId: folder._id }).toArray();
        for (const subfolder of subfolders) {
            // The folder being deleted still holds its own name at this point, so
            // Meat / Meat would become "Meat (2)" without this check
            const sameAsDeleted = subfolder.name.toLowerCase() === folder.name.toLowerCase();
            const name = sameAsDeleted
                ? subfolder.name
                : await freeName(subfolder, folder.parentId, req.userId);
            await folders.updateOne(
                { _id: subfolder._id },
                { $set: { parentId: folder.parentId, name, updatedAt: new Date() } }
            );
        }

        // 3. Now it's empty
        await folders.deleteOne({ _id: folder._id });
        return res.status(200).json({ status: 200, message: `${folder.name} deleted. Your foods are still here.` });
    } catch (err) {
        console.error("deleteFolder error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = deleteFolder;
