// Prove that the newest backup really works, without touching the live database:
//
//     yarn test-backup     (in PowerShell: yarn.cmd test-backup)
//
// 1. puts the backup into an empty practice database, on the TESTING connection (server/.env)
// 2. reads everything back and compares it with the files, document by document
// 3. deletes the practice database's contents again
//
// There's no "restore the live database" command, on purpose: that would replace everyone's
// data, so it should be done slowly and carefully, not by typing one word.

const path = require("path");
const dotenv = require("dotenv");
const { MongoClient } = require("mongodb");
const { readAll, loadDatabase, readInfo, readLines, toText, newestBackup } = require("./backupFiles");

const settings = {};
dotenv.config({ path: path.join(__dirname, "..", ".env"), processEnv: settings });

// Written here and not in a setting: this script deletes what's in this database, so it must
// be impossible to point it at a real one by accident.
const PRACTICE_DB = "tonic_backup_test";

const emptyDatabase = async (db) => {
    for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray()) {
        await db.collection(name).drop();
    }
};

// Returns the names of the collections that DON'T match the files (an empty list = all good)
const findDifferences = async (folder, db) => {
    const different = [];
    for (const [name, count] of Object.entries(readInfo(folder).counts)) {
        const expected = readLines(folder, name);
        // Same order as when the files were written, so line 1 should equal document 1
        const found = (await readAll(db.collection(name)).toArray()).map(toText);
        const same = expected.length === count && found.length === count &&
            expected.every((line, i) => line === found[i]);
        console.log(`${same ? "OK       " : "DIFFERENT"}  ${name} (${found.length} of ${count})`);
        if (!same) different.push(name);
    }
    return different;
};

const main = async () => {
    const folder = newestBackup();
    if (!folder) throw new Error("There's no backup yet. Run `yarn backup` first.");
    if (!settings.MONGO_URI) throw new Error("server/.env has no MONGO_URI.");
    console.log(`Testing ${folder}`);

    const client = new MongoClient(settings.MONGO_URI);
    try {
        const db = client.db(PRACTICE_DB);
        await emptyDatabase(db); // leftovers, if an earlier test was interrupted
        try {
            await loadDatabase(folder, db);
            const different = await findDifferences(folder, db);
            if (different.length > 0) throw new Error(`These don't match: ${different.join(", ")}`);
        } finally {
            // The practice copy holds people's real data, so it never stays behind
            await emptyDatabase(db);
        }
        console.log("This backup works: everything came back exactly the same.");
    } finally {
        await client.close();
    }
};

main().catch((err) => {
    console.error(`THE TEST FAILED. ${err.message}`);
    process.exitCode = 1;
});
