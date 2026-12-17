// Security settings for a server that anyone on the internet can reach (Feature 6, step 6b).
// Decided in the hosting grilling session (2026-12-12), see BACKLOG.md.
//
// Bots visit every public website, so the server must protect itself:
// - helmet:        standard safety headers on every answer
// - rate limits:   how many requests one visitor can make in a while (stops password guessing,
//                  spam accounts and floods)
// - size limits:   how big one request can be
// - errorHandler:  bad or too-big requests get a JSON answer the website can read
const express = require("express");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");

// ---------- "Trust the proxy" ----------
// Online, Render puts a "front desk" (a reverse proxy) in front of this server. Every request
// then seems to come from the front desk, so all visitors would share ONE rate limit.
// The front desk writes the real visitor's address on a note (the X-Forwarded-For header),
// and `trust proxy` tells Express to read it (req.ip becomes the real visitor).
//
// Only turn it on where there really is a proxy (TRUST_PROXY=1 in Render's settings).
// Without a proxy, ANYONE could write that note themselves and pretend to be someone new on
// every request, dodging the limits. So on my PC it stays off.
const setUpProxy = (App) => {
    const hops = Number(process.env.TRUST_PROXY);
    if (Number.isInteger(hops) && hops > 0) {
        App.set("trust proxy", hops);
        console.log(`Trusting ${hops} proxy hop(s) for visitor addresses`);
    }
};

// ---------- Safety headers ----------
// helmet() adds headers that tell browsers to be stricter (e.g. don't guess file types, don't
// let other sites put us in a frame) and removes "X-Powered-By: Express" (no need to tell bots
// what we run).
const safetyHeaders = helmet();

// ---------- Rate limits ----------
// Each limiter counts requests per visitor (by address) in a time "window".
// When the count is reached, the visitor gets 429 "Too Many Requests" until the window ends.
// The counts live in the server's memory: they reset if the server restarts. That's fine for
// one small server (a big app would keep them in a shared database like Redis).

// RATE_LIMITS=off turns them all off. ONLY for my automatic test scripts, which create lots of
// accounts quickly. Never set it online.
const limitsOff = process.env.RATE_LIMITS === "off";
if (limitsOff) console.warn("WARNING: rate limits are OFF (RATE_LIMITS=off). Never use this online.");

// The answer sent when a limit is reached. JSON with `message`, like every other error,
// so the website shows it as-is.
const tooMany = (message) => ({ status: 429, message });

// Builds a limiter, or a "do nothing" middleware when the limits are off
const makeLimiter = (options) => {
    if (limitsOff) return (req, res, next) => next();
    return rateLimit({
        // Send the modern "RateLimit" header (how many tries are left), not the old X-RateLimit ones
        standardHeaders: "draft-8",
        legacyHeaders: false,
        ...options,
    });
};

const MINUTE = 60 * 1000;

// Every request: 300 per 5 minutes per visitor (1 per second on average).
// No real person gets near it (a backup is one request every few seconds at most), but it stops
// floods and someone spamming saves.
const generalLimiter = makeLimiter({
    windowMs: 5 * MINUTE,
    limit: 300,
    message: tooMany("Too many requests. Please wait a few minutes and try again."),
});

// Login: 10 FAILED tries per 15 minutes per visitor. Stops bots guessing passwords.
// skipSuccessfulRequests: a login that works doesn't count, so normal use never locks you out.
const loginLimiter = makeLimiter({
    windowMs: 15 * MINUTE,
    limit: 10,
    skipSuccessfulRequests: true,
    message: tooMany("Too many failed logins. Please wait 15 minutes and try again."),
});

// Signup: 5 new accounts per hour per visitor. Stops bots making piles of junk accounts.
// skipFailedRequests: a refused signup (e.g. "username taken") doesn't use up a try.
const signupLimiter = makeLimiter({
    windowMs: 60 * MINUTE,
    limit: 5,
    skipFailedRequests: true,
    message: tooMany("Too many new accounts from here. Please try again in an hour."),
});

// Account changes that check the current password (email, password): 10 WRONG passwords per
// 15 minutes per visitor. Without it, someone holding a logged-in phone could guess the
// password over and over.
// Only wrong passwords count: the handler marks them with res.locals.wrongPassword. Other
// refusals ("the new passwords don't match") are typos, not guessing, so they don't use up tries.
const accountLimiter = makeLimiter({
    windowMs: 15 * MINUTE,
    limit: 10,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (req, res) => !res.locals.wrongPassword,
    message: tooMany("Too many tries. Please wait 15 minutes and try again."),
});

// ---------- Request size limits ----------
// express.json() reads the request's body. `limit` refuses bodies bigger than that, so nobody
// can choke the server with a giant request.
// - Most requests are small (an ingredient, a recipe's list of ingredient IDs): 100 KB.
// - A diary backup sends up to 50 entries, and a recipe meal carries a copy of every ingredient
//   it uses (up to 100 lines). Real backups can pass 100 KB, so this one route gets 4 MB.
const DIARY_PUSH_PATH = "/api/diary/push";
const smallJson = express.json({ limit: "100kb" });
const bigJson = express.json({ limit: "4mb" });
const readJsonBody = (req, res, next) => {
    const parser = req.path === DIARY_PUSH_PATH ? bigJson : smallJson;
    parser(req, res, next);
};

// ---------- Errors ----------
// Express calls a middleware with FOUR arguments (err, req, res, next) when something throws.
// Without this, a too-big or broken request gets an HTML error page, which the website can't
// read (it expects JSON). Must be added AFTER all the routes.
const errorHandler = (err, req, res, next) => {
    if (err.type === "entity.too.large") {
        return res.status(413).json({ status: 413, message: "That request is too big." });
    }
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ status: 400, message: "The request isn't valid JSON." });
    }
    console.error("Unexpected error:", err);
    return res.status(500).json({ status: 500, message: "Internal server error" });
};

module.exports = {
    setUpProxy,
    safetyHeaders,
    generalLimiter,
    loginLimiter,
    signupLimiter,
    accountLimiter,
    readJsonBody,
    errorHandler,
};
