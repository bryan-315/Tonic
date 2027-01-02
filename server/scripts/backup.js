// Save a copy of the LIVE database on this computer.
// Run it from the server folder, about once a week and before big updates:
//
//     yarn backup          (in PowerShell: yarn.cmd backup)
//
// It only reads. Its settings are in server/.env.backup (never on GitHub), two lines:
//     BACKUP_MONGO_URI=the connection address of the READ-ONLY database user
//     BACKUP_DB_NAME=the live database's name (DB_NAME in Render's settings)
//
// Photos aren't in the backup: they live on Cloudinary, the database only has their links.

const path = require("path");
const dotenv = require("dotenv");
const { MongoClient } = require("mongodb");
const { BACKUPS_FOLDER, saveDatabase } = require("./backupFiles");

// Put the settings in their own object instead of process.env. That way this script can't
// mix them up with server/.env, which is about the testing database.
const settings = {};
dotenv.config({ path: path.join(__dirname, "..", ".env.backup"), processEnv: settings });

// "2026-12-31_14-05-09", by this computer's clock. No ":" because Windows doesn't allow it in names.
const folderName = (date) => {
    const two = (number) => String(number).padStart(2, "0");
    const day = [date.getFullYear(), two(date.getMonth() + 1), two(date.getDate())].join("-");
    const time = [two(date.getHours()), two(date.getMinutes()), two(date.getSeconds())].join("-");
    return `${day}_${time}`;
};

// Can this database user change things? It shouldn't be able to: then even a bug in this
// script couldn't harm the live data. We ask MongoDB for the user's list of allowed actions.
const canWrite = async (db) => {
    const status = await db.command({ connectionStatus: 1, showPrivileges: true });
    const privileges = status.authInfo.authenticatedUserPrivileges || [];
    return privileges.some(({ resource, actions }) =>
        // "" means "every database"
        (resource.db === db.databaseName || resource.db === "" || resource.anyResource) &&
        actions.some((action) => ["insert", "update", "remove"].includes(action))
    );
};

const main = async () => {
    const { BACKUP_MONGO_URI, BACKUP_DB_NAME } = settings;
    if (!BACKUP_MONGO_URI || !BACKUP_DB_NAME) {
        throw new Error("server/.env.backup needs two lines: BACKUP_MONGO_URI=... and BACKUP_DB_NAME=...");
    }

    const client = new MongoClient(BACKUP_MONGO_URI);
    try {
        const db = client.db(BACKUP_DB_NAME);
        if (await canWrite(db)) {
            throw new Error("This database user can CHANGE the live data. Use one that can only read it.");
        }

        const folder = path.join(BACKUPS_FOLDER, folderName(new Date()));
        const counts = await saveDatabase(db, folder);
        console.table(counts);
        console.log(`Backup saved in ${folder}`);
        console.log("It contains private data (emails, diaries): don't share it or put it online.");
    } finally {
        // Always hang up, even after an error, or the script would never end
        await client.close();
    }
};

main().catch((err) => {
    // Only the message: the full error could show the database's address
    console.error(`NO BACKUP WAS MADE. ${err.message}`);
    process.exitCode = 1; // tells the terminal it failed
});
