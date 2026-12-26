import Dexie from 'dexie';

// The database ON THE PHONE (in the browser), for the diary.
// See BACKLOG.md, "Offline design decisions": the diary saves here first, so it works
// with no connection. (Backing it up to the server comes in step 5f.)
//
// It uses IndexedDB, the browser's built-in database, through Dexie, a small helper
// that makes IndexedDB easy to use. The data stays in this browser, on this device,
// even after closing the tab or restarting the phone.
//
// One table, "entries": every block on every day is one row (an "entry"):
//   {
//     id:        "3f1c...",       a unique ID, made on the phone (so it works offline)
//     userId:    "6a1b...",       whose diary it is (the logged-in user's _id)
//     date:      "2026-11-23",    which day (text, see utils/dates.js for why)
//     type:      "weight" | "dayNote" | "note" | "recipe" | "ingredient" | "quick",
//     ...        the type's own fields, e.g. { value: 182.4, unit: "lbs" } for a weight
//     createdAt: 1763900000000,   when it was added (milliseconds), used for the block order
//     updatedAt: 1763900000000,   when it last changed: "the newest change wins" when syncing
//     deleted:   0 or 1,          1 = deleted (see "Why deleted rows stay" below)
//     synced:    0 or 1,          1 = the server has the latest version (used from step 5f)
//   }
//
// Why deleted rows stay (for now): when backups come (5f), the server must also hear
// "this block was deleted". A row marked deleted: 1 carries that message. Every list
// in the app skips deleted rows. (0 and 1 instead of true/false: IndexedDB can't
// search on true/false values, only on numbers and text.)

export const db = new Dexie('tonic');

// The "schema": which fields Dexie should be able to search by quickly (an "index").
// - id:               the main key (every row has a different one)
// - [userId+date]:    "this user's entries on this day" (the day page, the calendar)
// - [userId+synced]:  "this user's entries the server doesn't have yet" (backups, step 5f)
// Other fields are stored too; they just can't be searched by directly.
//
// version(1): if we change the schema later, we add version(2) below it, and
// Dexie upgrades the database on every phone automatically.
db.version(1).stores({
    entries: 'id, [userId+date], [userId+synced]',
});

// version(2) adds two tables. Phones that already have version 1 are upgraded
// automatically; their diary isn't touched.
// - cache: the offline copy of recipes and ingredients (step 5e). One row per server answer:
//     { key: "<userId> /api/recipes", userId, data: { ...what the server sent }, savedAt: 1763900000000 }
// - meta: small notes the app keeps for itself (step 5f), e.g. how far the diary download got:
//     { key: "<userId> diarySeq", userId, value: 57 }
db.version(2).stores({
    entries: 'id, [userId+date], [userId+synced]',
    cache: 'key, userId',
    meta: 'key, userId',
});

// ---------- The offline copy of server answers (recipes, ingredients) ----------

const cacheKey = (userId, path) => `${userId} ${path}`;

// The saved copy of an answer, or undefined if there isn't one: { data, savedAt }
export const readCache = (userId, path) => db.cache.get(cacheKey(userId, path));

// Save a fresh answer from the server, replacing the old copy
export const writeCache = async (userId, path, data) => {
    const savedAt = Date.now();
    const rows = [{ key: cacheKey(userId, path), userId, data, savedAt }];

    // The recipe list holds every recipe AND the ingredients they use. Saving each recipe
    // on its own too means every recipe page works offline, even ones never opened before.
    if (path === '/api/recipes') {
        for (const recipe of data.recipes) {
            const usedIds = new Set(recipe.lines.map((line) => line.ingredientId));
            rows.push({
                key: cacheKey(userId, `/api/recipes/${recipe._id}`),
                userId,
                data: { recipe, ingredients: data.ingredients.filter((ing) => usedIds.has(ing._id)) },
                savedAt,
            });
        }
    }
    // bulkPut: save many rows in one go
    await db.cache.bulkPut(rows);
};

// A new random ID like "3f1c9b2e-8c4d-4e7a-9b1f-2d6c8a0e5f31".
// crypto.randomUUID() is built into browsers, but only on secure pages (https, or localhost).
// Opening the dev site from a phone on the home Wi-Fi (http://192.168...) isn't "secure",
// so there's a fallback that builds the same kind of ID from random bytes.
export const newId = () => {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID();
    }
    const bytes = window.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // marks it as a "version 4" (random) ID
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

// ---------- Reading ----------

// All of a user's (not deleted) entries on one day, oldest first (the order they were added)
export const getDayEntries = (userId, date) =>
    db.entries
        .where('[userId+date]')
        .equals([userId, date])
        .filter((entry) => entry.deleted === 0)
        .sortBy('createdAt');

// The days between two date keys (included) that have anything in them, as a Set of keys.
// For the calendar: a filled-in day gets colored.
// Date keys sort like normal text ("2026-11-02" < "2026-11-10"), so "between" works on them.
export const getFilledDays = async (userId, first, last) => {
    const entries = await db.entries
        .where('[userId+date]')
        .between([userId, first], [userId, last], true, true) // true, true = include both ends
        .filter((entry) => entry.deleted === 0)
        .toArray();
    return new Set(entries.map((entry) => entry.date));
};

// Everything between two date keys (included), for the Progress graphs
export const getEntriesBetween = (userId, first, last) =>
    db.entries
        .where('[userId+date]')
        .between([userId, first], [userId, last], true, true)
        .filter((entry) => entry.deleted === 0)
        .toArray();

// The date key of the oldest entry, or null for an empty diary. The Progress page uses it
// to know when there's nothing earlier to go back to.
// Searching by [userId+date] goes through the days in order, so the first match is the oldest.
export const getFirstDay = async (userId) => {
    const oldest = await db.entries
        .where('[userId+date]')
        .between([userId, Dexie.minKey], [userId, Dexie.maxKey])
        .filter((entry) => entry.deleted === 0)
        .first();
    return oldest ? oldest.date : null;
};

// ---------- The weight and the day's note (one of each per day) ----------
//
// These two always sit at the top of the day, so their ID is built from the day
// instead of being random: "<userId>-2026-11-23-weight". That way there can only
// ever be one per day, even if two devices both type a weight while offline:
// they write to the SAME entry, and the newest change wins.
const dayValueId = (userId, date, type) => `${userId}-${date}-${type}`;

// Save the day's weight or note. `fields` is { value, unit } or { text }.
export const saveDayValue = (userId, date, type, fields) => {
    const id = dayValueId(userId, date, type);
    const now = Date.now();
    // A transaction: the read and the write happen as one step, so nothing can sneak in between
    return db.transaction('rw', db.entries, async () => {
        const existing = await db.entries.get(id);
        await db.entries.put({
            id,
            userId,
            date,
            type,
            ...fields,
            createdAt: existing ? existing.createdAt : now,
            updatedAt: now,
            deleted: 0,
            synced: 0,
        });
    });
};

// Empty the day's weight or note (the box was cleared)
export const clearDayValue = async (userId, date, type) => {
    const id = dayValueId(userId, date, type);
    // update() changes only the listed fields, and does nothing if the entry doesn't exist
    await db.entries.update(id, { deleted: 1, updatedAt: Date.now(), synced: 0 });
};

// ---------- Blocks (meals, quick foods, extra notes) ----------

// Add a block to a day. `fields` holds the type and the type's own fields,
// e.g. { type: "note", text: "Lunch" } (see utils/diaryMeals.js for meals).
// Returns the new entry's ID.
export const addEntry = async (userId, date, fields) => {
    const now = Date.now();
    const id = newId();
    await db.entries.add({
        ...fields,
        id,
        userId,
        date,
        createdAt: now,
        updatedAt: now,
        deleted: 0,
        synced: 0,
    });
    return id;
};

// Change a block. Only the fields given are replaced; the rest stay.
export const updateEntry = (id, fields) =>
    db.entries.update(id, { ...fields, updatedAt: Date.now(), synced: 0 });

// Delete a block. It's only MARKED deleted, so Undo can bring it back
// (and, from step 5f, so the server hears about the delete).
export const deleteEntry = (id) =>
    db.entries.update(id, { deleted: 1, updatedAt: Date.now(), synced: 0 });

// Undo a delete
export const restoreEntry = (id) =>
    db.entries.update(id, { deleted: 0, updatedAt: Date.now(), synced: 0 });

// ---------- Backup bookkeeping (step 5f) ----------

// How many of a user's diary changes the server doesn't have yet
export const countUnsynced = (userId) =>
    db.entries.where('[userId+synced]').equals([userId, 0]).count();

// Remove everything a user has on this device: diary, offline copies, bookkeeping.
// Used when that user presses Log out, or when a different account logs in on this device
// (decided 2026-11-22). Anything already backed up is still safe on the server.
export const wipeUserData = (userId) =>
    db.transaction('rw', db.entries, db.cache, db.meta, async () => {
        // Dexie.minKey / maxKey: "from the very smallest date to the very biggest",
        // so this matches every date for this user
        await db.entries
            .where('[userId+date]')
            .between([userId, Dexie.minKey], [userId, Dexie.maxKey])
            .delete();
        await db.cache.where('userId').equals(userId).delete();
        await db.meta.where('userId').equals(userId).delete();
    });
