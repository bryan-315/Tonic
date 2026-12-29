// Every place in the database where an account keeps its things, in ONE list.
//
// Why one list? So nothing is forgotten. "Delete my account" uses it today, and "Download my
// data" (an idea for later, see BACKLOG.md) will use the same list. If a new kind of data is
// added one day (e.g. weight logs for the Progress tab), add it HERE, and both features cover it.
//
// The `users` document itself isn't in the list: it's deleted on its own, LAST (see deleteAccount.js).
//
// filter(userId): the MongoDB filter that finds that user's documents in that collection.
const USER_DATA = [
    { collection: "ingredients", filter: (userId) => ({ ownerId: userId }) },
    { collection: "folders", filter: (userId) => ({ ownerId: userId }) },
    { collection: "recipes", filter: (userId) => ({ ownerId: userId }) },
    // Links they made (see shareRules.js). They stop working when the account is deleted.
    { collection: "shares", filter: (userId) => ({ ownerId: userId }) },
    { collection: "diaryEntries", filter: (userId) => ({ ownerId: userId }) },
    // The diary's change counter (see pushDiary.js) uses the user's ID as its own _id
    { collection: "diaryCounters", filter: (userId) => ({ _id: userId }) },
];

module.exports = { USER_DATA };
