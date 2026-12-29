const { db } = require("../db");
const { isShareCode } = require("./shareRules");

const SHARE_GONE = "This link doesn't work anymore. Ask for a new one.";

// The share with this code, or null if the code is wrong, or the link expired or was turned off.
// The database deletes expired links about once a minute, so the date is checked here too.
const findLiveShare = async (code) => {
    if (!isShareCode(code)) return null;
    return db.collection("shares").findOne({ code, expiresAt: { $gt: new Date() } });
};

module.exports = { findLiveShare, SHARE_GONE };
