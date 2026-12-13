// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");
const validateDiaryEntry = require("../helpers/validateDiaryEntry");
const { diaryCapError } = require("../helpers/userLimits");

// The phone sends its diary changes in small batches (it splits bigger ones)
const MAX_ENTRIES = 50;

// POST /api/diary/push   body: { entries: [ ...diary entries ] }
// (protected by requireAuth, so req.userId is the logged-in user)
//
// The phone's diary changes, backed up here. Rule: THE NEWEST CHANGE WINS, per entry
// (decided 2026-11-22). An entry is only saved if it's newer (updatedAt) than what the
// server already has, so an old phone coming back online can't overwrite newer changes
// made on another device.
//
// Every saved entry gets the next "seq" (sequence) number for this user: 1, 2, 3...
// Other devices ask "what changed after number 41?" (GET /api/diary/changes).
// Numbers from a counter are safer than times for this: two saves in the same
// millisecond would share a time, but never a number.
//
// Answers: { synced: [{ id, updatedAt }], invalid: [{ id, message }] }
// - synced:  the server has this version or a newer one. The phone can mark it "backed up".
// - invalid: refused (bad data). Normally empty: the phone's own checks match these.
const pushDiary = async (req, res) => {
    try {
        // 1. A list of 1 to 50 entries
        const entries = req.body ? req.body.entries : undefined;
        if (!Array.isArray(entries) || entries.length === 0) {
            return res.status(400).json({ status: 400, message: "Send { entries: [...] } with at least one entry." });
        }
        if (entries.length > MAX_ENTRIES) {
            return res.status(400).json({ status: 400, message: `Send at most ${MAX_ENTRIES} entries at a time.` });
        }

        // 2. Check each one. One bad entry doesn't block the others.
        const invalid = [];
        const newestById = new Map(); // if the same id is sent twice, keep the newer one
        for (const entry of entries) {
            const checked = validateDiaryEntry(entry);
            if (checked.error) {
                const id = entry && typeof entry.id === "string" ? entry.id.slice(0, 100) : null;
                invalid.push({ id, message: checked.error });
                continue;
            }
            const value = checked.value;
            const seen = newestById.get(value.id);
            if (!seen || value.updatedAt > seen.updatedAt) newestById.set(value.id, value);
        }
        const valid = [...newestById.values()];
        if (valid.length === 0) {
            return res.status(200).json({ status: 200, synced: [], invalid });
        }

        // Would the new entries go over the cap? (see helpers/userLimits.js)
        const capError = await diaryCapError(req.userId, valid.map((entry) => entry.id));
        if (capError) {
            return res.status(403).json({ status: 403, message: capError });
        }

        // 3. Reserve one seq number per entry from this user's counter.
        //    $inc + upsert: the counter is created at 0 the first time.
        //    returnDocument "after" = give back the counter AFTER adding.
        const counter = await db.collection("diaryCounters").findOneAndUpdate(
            { _id: req.userId },
            { $inc: { seq: valid.length } },
            { upsert: true, returnDocument: "after" }
        );
        const firstSeq = counter.seq - valid.length + 1;

        // 4. Save each entry ONLY IF it's newer than the server's copy.
        //    The filter does the "is it newer?" check inside the database, in one step:
        //    "this user's entry with this id, whose updatedAt is older than mine".
        //    - newer, or new to the server -> replaced / inserted (upsert)
        //    - the server's copy is newer  -> the filter matches nothing, so upsert tries to
        //      INSERT, and the unique index on (ownerId, id) refuses it (error 11000).
        //      That just means "the server already has something newer": fine, skip it.
        const operations = valid.map((entry, i) => ({
            replaceOne: {
                filter: { ownerId: req.userId, id: entry.id, updatedAt: { $lt: entry.updatedAt } },
                replacement: { ...entry, ownerId: req.userId, seq: firstSeq + i },
                upsert: true,
            },
        }));
        try {
            // ordered: false = keep going after an error, so one stale entry doesn't stop the rest
            await db.collection("diaryEntries").bulkWrite(operations, { ordered: false });
        } catch (err) {
            // Only "already has something newer" (11000) errors are expected; anything else is real
            // [].concat(...) turns "one error or a list of errors" into a list either way
            const errors = [].concat(err.writeErrors || []);
            const onlyStale = errors.length > 0 && errors.every((e) => e.code === 11000);
            if (!onlyStale) throw err;
        }

        // 5. Either saved, or the server already had something newer: both mean "backed up"
        return res.status(200).json({
            status: 200,
            synced: valid.map((entry) => ({ id: entry.id, updatedAt: entry.updatedAt })),
            invalid,
        });
    } catch (err) {
        console.error("pushDiary error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = pushDiary;
