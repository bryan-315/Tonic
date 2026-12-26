// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const {
    MAX_FOLDER_DEPTH,
    cleanFolderName,
    findTargetFolder,
    folderDepth,
    findSameName,
} = require("../helpers/folderRules");
const { folderCapError } = require("../helpers/userLimits");

// POST /api/folders   body: { "name": "Chicken", "parentId": "<folder ID>" or null }
// (protected by requireAuth, so req.userId is the logged-in user)
const createFolder = async (req, res) => {
    try {
        const { name, parentId = null } = req.body || {}; // not sent = a top folder

        // 1. Is the name OK?
        const cleanName = cleanFolderName(name);
        if (cleanName.error) {
            return res.status(400).json({ status: 400, message: cleanName.error });
        }

        // 2. The folder it goes in: does it exist, and is it yours?
        const target = await findTargetFolder(parentId, req.userId);
        if (target.status) {
            return res.status(target.status).json({ status: target.status, message: target.message });
        }
        const parent = target.folder;

        // 3. Not too deep? The new folder is one level below its parent.
        if (parent && (await folderDepth(parent)) >= MAX_FOLDER_DEPTH) {
            return res.status(400).json({
                status: 400,
                message: `Folders can only go ${MAX_FOLDER_DEPTH} levels deep.`,
            });
        }

        // 4. At the cap? (see helpers/userLimits.js)
        const capError = await folderCapError(req.userId);
        if (capError) {
            return res.status(403).json({ status: 403, message: capError });
        }

        // 5. Same name already in this place?
        const savedParentId = parent ? parent._id : null;
        const duplicate = await findSameName(cleanName.value, savedParentId, req.userId);
        if (duplicate) {
            return res.status(409).json({
                status: 409,
                message: `There's already a folder called "${duplicate.name}" here.`,
            });
        }

        const newFolder = {
            name: cleanName.value,
            parentId: savedParentId,
            // Owner comes from the login token, never from req.body
            ownerId: req.userId,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        const result = await db.collection("folders").insertOne(newFolder);
        return res.status(201).json({
            status: 201,
            message: "Folder created",
            folder: { ...newFolder, _id: result.insertedId },
        });
    } catch (err) {
        console.error("createFolder error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = createFolder;
