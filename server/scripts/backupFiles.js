// The two halves of a backup, used by backup.js and testBackup.js:
// - saveDatabase: database -> files
// - loadDatabase: files -> database
// They don't know WHICH database they work on. The scripts that call them decide that.

const fs = require("fs");
const os = require("os");
const path = require("path");
const { BSON } = require("mongodb");

// EJSON = "Extended JSON". Normal JSON only knows text, numbers, true/false and lists, so an
// ObjectId or a Date would come back as plain text and nothing would match anymore.
// EJSON writes the type down too: {"$oid":"65f..."} comes back as a real ObjectId.
// relaxed: false = always write the exact type, even for numbers.
const toText = (doc) => BSON.EJSON.stringify(doc, { relaxed: false });
const toDoc = (text) => BSON.EJSON.parse(text, { relaxed: false });

// Backups go in your user folder, OUTSIDE the project: they contain people's emails and
// diaries, so they must never end up on GitHub.
const BACKUPS_FOLDER = path.join(os.homedir(), "TonicBackups");

// Every backup has this small file: when it was made, and how many documents to expect
const INFO_FILE = "info.json";

// Added to the folder's name until the backup is complete (see saveDatabase)
const UNFINISHED = "-unfinished";

// Read a whole collection, always in the same order.
// promoteValues: false = keep MongoDB's exact number types (whole or decimal) instead of
// turning them all into plain JavaScript numbers, so what we put back is a true copy.
const readAll = (collection) => collection.find({}, { promoteValues: false }).sort({ _id: 1 });

// Copy a whole database into `folder`, one file per collection, one document per line.
// Returns the counts: { ingredients: 120, recipes: 14, ... }
const saveDatabase = async (db, folder) => {
    // MongoDB's own hidden collections start with "system.", they aren't our data
    const collections = (await db.listCollections({}, { nameOnly: true }).toArray())
        .map((collection) => collection.name)
        .filter((name) => !name.startsWith("system."))
        .sort();

    // A wrong database name is NOT an error for MongoDB: it just looks empty. Without this
    // check we would happily save an empty backup and only find out on the day we need it.
    if (!collections.includes("users")) {
        throw new Error(`The database "${db.databaseName}" has no users in it. Is BACKUP_DB_NAME right? (capitals count)`);
    }

    // Write into a "-unfinished" folder first and rename it at the very end. If the internet
    // drops halfway, half a backup can never be mistaken for a good one.
    const unfinished = folder + UNFINISHED;
    fs.mkdirSync(unfinished, { recursive: true });

    const counts = {};
    for (const name of collections) {
        const file = fs.openSync(path.join(unfinished, `${name}.jsonl`), "w");
        counts[name] = 0;
        try {
            // One document at a time, so a big collection never has to fit in memory
            for await (const doc of readAll(db.collection(name))) {
                fs.writeSync(file, toText(doc) + "\n");
                counts[name] += 1;
            }
        } finally {
            fs.closeSync(file);
        }
    }

    const info = { database: db.databaseName, madeAt: new Date().toISOString(), counts };
    fs.writeFileSync(path.join(unfinished, INFO_FILE), JSON.stringify(info, null, 2));
    fs.renameSync(unfinished, folder);
    return counts;
};

const readInfo = (folder) => JSON.parse(fs.readFileSync(path.join(folder, INFO_FILE), "utf8"));

// The lines of one collection's file (the last "\n" leaves an empty line, dropped here)
const readLines = (folder, name) =>
    fs.readFileSync(path.join(folder, `${name}.jsonl`), "utf8").split("\n").filter(Boolean);

// Put a backup's documents into `db`. The database must be empty: this never deletes or
// replaces anything, so pointing it at a database in use stops with an error instead.
const loadDatabase = async (folder, db) => {
    const existing = await db.listCollections({}, { nameOnly: true }).toArray();
    if (existing.length > 0) {
        throw new Error(`The database "${db.databaseName}" isn't empty, so nothing was put in it.`);
    }
    for (const name of Object.keys(readInfo(folder).counts)) {
        const docs = readLines(folder, name).map(toDoc);
        if (docs.length > 0) await db.collection(name).insertMany(docs);
    }
};

// The newest complete backup's folder, or null. The names start with the date
// (2026-12-31_14-05-09), so the last one in alphabetical order is the newest.
const newestBackup = (backupsFolder = BACKUPS_FOLDER) => {
    if (!fs.existsSync(backupsFolder)) return null;
    const names = fs.readdirSync(backupsFolder)
        .filter((name) => !name.endsWith(UNFINISHED) && fs.existsSync(path.join(backupsFolder, name, INFO_FILE)))
        .sort();
    return names.length > 0 ? path.join(backupsFolder, names[names.length - 1]) : null;
};

module.exports = { BACKUPS_FOLDER, readAll, saveDatabase, loadDatabase, readInfo, readLines, toText, newestBackup };
