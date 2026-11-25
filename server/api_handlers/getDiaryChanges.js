// Shared database connection, opened once when the server starts (see db.js)
const { db } = require("../db");

// How many entries to send in one answer. A phone with more to download asks again.
const PAGE_SIZE = 500;

// GET /api/diary/changes?since=41
// (protected by requireAuth, so req.userId is the logged-in user)
//
// The diary entries that changed after the phone's last download: every entry whose
// seq number is bigger than `since` (see pushDiary.js for what seq is).
// - since=0 (or no since) -> the whole diary (a new phone, or after logging in)
// - deleted entries are sent too (deleted: 1), so other devices hear about the delete
//
// Answers: { entries: [...], lastSeq: 57, hasMore: false }
// The phone saves lastSeq and sends it as `since` next time.
// hasMore = true means "there's more, ask again with since=lastSeq".
const getDiaryChanges = async (req, res) => {
    try {
        // `since` comes from the URL, so it's text ("41"), and could even be a list
        // (?since=1&since=2). Only plain digits are accepted.
        const { since } = req.query;
        if (since !== undefined && (typeof since !== "string" || !/^\d{1,15}$/.test(since))) {
            return res.status(400).json({ status: 400, message: "since must be a whole number of 0 or more." });
        }
        const sinceSeq = since === undefined ? 0 : Number(since);

        // Ask for one more than a page, to know whether there's more after this page
        const docs = await db
            .collection("diaryEntries")
            .find({ ownerId: req.userId, seq: { $gt: sinceSeq } })
            .sort({ seq: 1 })
            .limit(PAGE_SIZE + 1)
            .toArray();

        const hasMore = docs.length > PAGE_SIZE;
        const page = hasMore ? docs.slice(0, PAGE_SIZE) : docs;
        // No changes: lastSeq stays where the phone already was
        const lastSeq = page.length > 0 ? page[page.length - 1].seq : sinceSeq;

        // The phone doesn't need the server's own bookkeeping fields
        const entries = page.map(({ _id, ownerId, seq, ...entry }) => entry);

        // Nothing new is not an error: 200 with an empty list
        return res.status(200).json({ status: 200, entries, lastSeq, hasMore });
    } catch (err) {
        console.error("getDiaryChanges error:", err);
        return res.status(500).json({ status: 500, message: "Internal server error" });
    }
};

module.exports = getDiaryChanges;
