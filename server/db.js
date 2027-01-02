const { MongoClient } = require("mongodb");
require("dotenv").config();
const { MONGO_URI } = process.env;

// ONE client for the whole server.
// Think of it as one phone line to the database that stays open while the server runs.
// Inside, the MongoDB driver keeps a small "pool" of connections and hands them out
// to requests automatically, so many requests can use it at the same time.
const client = new MongoClient(MONGO_URI);

// Which database to use, from the DB_NAME setting. On my PC it isn't set, so it's "tonic"
// (the testing database). Online, Render's settings point it at the real, separate database.
const DB_NAME = process.env.DB_NAME || "tonic";

// The database every handler uses.
// client.db() doesn't talk to the database yet, it just says "when you do, use DB_NAME".
const db = client.db(DB_NAME);

// Called ONCE from server.js, before the server starts accepting requests.
// Handlers must NOT call client.connect() or client.close() themselves:
// closing the shared client in one handler would cut off every other request using it.
const connectToDb = async () => {
    await client.connect();
    // connect() can succeed lazily, so ping to be sure the database really answers
    await db.command({ ping: 1 });
    // Say WHICH database, so it's easy to spot if the online server points at the wrong one
    console.log(`Connected to MongoDB (database: ${DB_NAME})`);

    // Diary backup indexes (an index is like a book's index: it makes finding things fast).
    // createIndex does nothing if the index already exists, so running it at every start is fine.
    // - unique (ownerId, id): a user can't have two entries with the same id. pushDiary.js
    //   RELIES on this for "the newest change wins", so it must exist before any request.
    // - (ownerId, seq): "this user's changes after number 41", sorted, for GET /api/diary/changes
    const diaryEntries = db.collection("diaryEntries");
    await diaryEntries.createIndex({ ownerId: 1, id: 1 }, { unique: true });
    await diaryEntries.createIndex({ ownerId: 1, seq: 1 });

    // Shared links (see helpers/shareRules.js)
    // - code: find a link fast, and never two links with the same code
    // - ownerId: my list of links
    // - expiresAt: a "TTL" (time to live) index. MongoDB itself deletes each link once its
    //   expiresAt date has passed, so old ones don't pile up and we need no cleanup code.
    const shares = db.collection("shares");
    await shares.createIndex({ code: 1 }, { unique: true });
    await shares.createIndex({ ownerId: 1 });
    await shares.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

    // One account per email, enforced by the database itself. The handlers check first, but two
    // signups at the exact same moment could both be told "free". The database can't be fooled.
    // partialFilterExpression: only look at users that have an email (very old ones may not).
    try {
        await db.collection("users").createIndex(
            { email: 1 },
            { unique: true, partialFilterExpression: { email: { $type: "string" } } }
        );
    } catch (err) {
        // This fails if two accounts ALREADY share an email. Tonic still works without the rule
        // (the handlers keep checking), so warn loudly instead of taking the whole app down.
        console.error("WARNING: couldn't add the one-account-per-email rule:", err.codeName || err.name);
    }
};

// Called when the server shuts down (Ctrl+C), to hang up politely.
const closeDb = async () => {
    await client.close();
    console.log("MongoDB connection closed");
};

module.exports = { db, connectToDb, closeDb };
