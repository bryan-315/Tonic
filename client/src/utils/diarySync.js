import { db } from './diaryDb';

// Backing up the diary (Story 5.7). Two directions:
//   1. push: send this phone's changes the server doesn't have yet (entries with synced: 0)
//   2. pull: download changes made on other devices since the last download
// Rule both ways: THE NEWEST CHANGE WINS, per entry (compared by updatedAt).
//
// The server side is server/api_handlers/pushDiary.js and getDiaryChanges.js.
// WHEN this runs (after changes, on app open, back online...) is decided by DiarySyncContext.js.

// The server takes at most 50 entries per request, so bigger backups go in batches
const BATCH_SIZE = 50;

// Where the last download stopped, in the "meta" table (see diaryDb.js)
const seqKey = (userId) => `${userId} diarySeq`;

// An answer from the server that isn't OK (other than "can't reach it")
const readAnswer = async (res, fallback) => {
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || fallback);
    return data;
};

// 1. Send this phone's waiting changes. Returns the refused ones: [{ id, message }].
const pushChanges = async (userId, authFetch) => {
    const waiting = await db.entries.where('[userId+synced]').equals([userId, 0]).toArray();
    const refused = [];

    for (let i = 0; i < waiting.length; i += BATCH_SIZE) {
        // userId and synced are only for this phone's bookkeeping, so they're not sent
        // (the server knows who you are from the login token, never from the data)
        const entries = waiting.slice(i, i + BATCH_SIZE).map(({ userId: _u, synced: _s, ...entry }) => entry);

        const res = await authFetch('/api/diary/push', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ entries }),
        });
        const data = await readAnswer(res, 'Could not back up your diary.');

        // Mark what the server confirmed as backed up, but ONLY if it hasn't changed again
        // on the phone while it was being sent (then it still needs another backup)
        await db.transaction('rw', db.entries, async () => {
            for (const { id, updatedAt } of data.synced) {
                const entry = await db.entries.get(id);
                if (entry && entry.updatedAt === updatedAt) await db.entries.update(id, { synced: 1 });
            }
        });
        refused.push(...data.invalid);
    }
    return refused;
};

// 2. Download what changed elsewhere since the last download (the whole diary the first time)
const pullChanges = async (userId, authFetch) => {
    const saved = await db.meta.get(seqKey(userId));
    let since = saved ? saved.value : 0;
    let hasMore = true;

    while (hasMore) {
        const res = await authFetch(`/api/diary/changes?since=${since}`);
        const data = await readAnswer(res, 'Could not download your diary.');

        await db.transaction('rw', db.entries, db.meta, async () => {
            for (const remote of data.entries) {
                const local = await db.entries.get(remote.id);
                // The newest change wins. If the phone's copy is newer (changed offline),
                // it stays, and the next push sends it to the server.
                if (!local || remote.updatedAt > local.updatedAt) {
                    await db.entries.put({ ...remote, userId, synced: 1 });
                }
            }
            // Remember how far we got, in the same transaction: all or nothing
            await db.meta.put({ key: seqKey(userId), userId, value: data.lastSeq });
        });

        since = data.lastSeq;
        hasMore = data.hasMore;
    }
};

// Only one backup at a time. If one is already running, callers get that same one.
// (A "Promise" is a value for something that finishes later; awaiting it waits for the end.)
let running = null;

// Push, then pull. Returns { refused } (entries the server didn't accept, normally none).
// Throws if the server can't be reached (OfflineError) or answers with an error.
export const syncDiary = (userId, authFetch) => {
    if (!running) {
        running = (async () => {
            const refused = await pushChanges(userId, authFetch);
            await pullChanges(userId, authFetch);
            return { refused };
        })().finally(() => {
            running = null;
        });
    }
    return running;
};
