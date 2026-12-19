// Deleting photos from Cloudinary (where food and recipe photos are stored).
//
// How photos work in Tonic:
// - The website uploads a photo STRAIGHT to Cloudinary (see client ImageUploader.js).
//   Cloudinary answers with the photo's web address, and only that address is saved in our database.
// - Uploading needs no password (an "unsigned" upload). DELETING does: the server needs the
//   Cloudinary API key and secret, in the CLOUDINARY_URL setting (server/.env on my PC, Render online).
//   The cloudinary package reads CLOUDINARY_URL by itself when it loads.
//
// Used when a photo stops being needed: a food or recipe is deleted, a photo is changed or
// removed, or a whole account is deleted (decided 2026-12-18).
//
// Two safety checks before deleting (decided 2026-12-18), because the server accepts any
// https address as a photo:
// 1. The photo must be in TONIC's Cloudinary account (not someone else's website).
// 2. No food or recipe may still use the address, from ANY user. Otherwise someone could copy
//    your photo's address into their own food, delete it, and wipe YOUR photo.
//    So: always call this AFTER the database change (the deleted item no longer counts).
//
// "Best effort": these functions never throw. If Cloudinary is down or not set up, the server
// writes a note in its log and carries on. A leftover photo is a small problem; a failed
// account deletion (or a food that can't be deleted) would be a big one.

require("dotenv").config(); // CLOUDINARY_URL must be loaded before the package reads it
const { db } = require("../db");

// ---------- Loading Cloudinary's package, safely ----------
// The package reads CLOUDINARY_URL the moment it loads, and if the value doesn't start with
// "cloudinary://" it THROWS, which stopped the whole server from starting (found 2026-12-18:
// e.g. a value pasted as "CLOUDINARY_URL=cloudinary://..." or with a space in front).
// Deleting photos is optional, so a bad setting must only switch THAT off, never Tonic itself.
// So: check the setting first, and load the package inside try/catch.
// (The messages never print the value: it contains the secret.)
let settingProblem = null; // why photo deleting is off, for the log (null = no problem)

const rawUrl = process.env.CLOUDINARY_URL;
if (rawUrl && !rawUrl.startsWith("cloudinary://")) {
    settingProblem = "CLOUDINARY_URL looks wrong: it must start with cloudinary:// " +
        "(nothing in front, no space, no quotes). Photos won't be deleted until it's fixed.";
    // Remove it for this run only, so the package loads WITHOUT it instead of crashing.
    // (This changes nothing in .env or on Render.)
    delete process.env.CLOUDINARY_URL;
}

let cloudinary = null;
try {
    cloudinary = require("cloudinary").v2;
} catch (err) {
    settingProblem = `Cloudinary couldn't be loaded (${err.message}). Photos won't be deleted.`;
}

// Say it once when the server starts, so it shows up in Render's logs right away
if (settingProblem) console.error(settingProblem);

// Is deleting set up? (CLOUDINARY_URL gives the package a cloud name, key and secret)
const isSetUp = () => {
    if (!cloudinary || settingProblem) return false;
    const { cloud_name, api_key, api_secret } = cloudinary.config();
    return Boolean(cloud_name && api_key && api_secret);
};

// Find the photo's Cloudinary ID ("public ID") inside its web address.
// Our uploads look like:  https://res.cloudinary.com/<cloud>/image/upload/v1734567890/abc123.jpg
//                                                   cloud name ↑           version ↑  ↑ public ID + format
// Returns null for anything else (another website, another Cloudinary account, an unusual address),
// and null means "don't touch it". Only exact matches are deleted.
const photoIdFromUrl = (url, cloudName) => {
    if (typeof url !== "string" || !cloudName) return null;
    const start = `https://res.cloudinary.com/${cloudName}/image/upload/`;
    if (!url.startsWith(start)) return null;

    // What's left: "v1734567890/abc123.jpg" (a public ID can contain folders: "folder/abc123")
    const rest = url.slice(start.length);
    // ^v\d+\/  the version number, then the public ID (letters, numbers, _ - and / for folders),
    // then .format at the very end. Anything else (e.g. ?tricks or ..) doesn't match.
    const match = rest.match(/^v\d+\/([A-Za-z0-9_\-/]+)\.[A-Za-z0-9]+$/);
    return match ? match[1] : null;
};

// Does any food or recipe (from anyone) still use this photo address?
// Soft-deleted foods count too: they still exist, and recipes still show them.
const isPhotoStillUsed = async (url) => {
    const [ingredient, recipe] = await Promise.all([
        db.collection("ingredients").findOne({ imageUrl: url }, { projection: { _id: 1 } }),
        db.collection("recipes").findOne({ imageUrl: url }, { projection: { _id: 1 } }),
    ]);
    return Boolean(ingredient || recipe);
};

// Delete one photo, if it's Tonic's and nothing uses it anymore. Never throws.
const deletePhotoIfUnused = async (url) => {
    if (!url) return; // no photo: nothing to do
    try {
        if (!isSetUp()) {
            const why = settingProblem ? "CLOUDINARY_URL is wrong, see the message at start-up" : "CLOUDINARY_URL isn't set";
            console.warn(`Photo not deleted (${why}):`, url);
            return;
        }
        const photoId = photoIdFromUrl(url, cloudinary.config().cloud_name);
        if (!photoId) return; // not one of Tonic's photos: leave it alone
        if (await isPhotoStillUsed(url)) return;

        // invalidate: also clear Cloudinary's copies around the world (its "CDN" cache),
        // so the address stops working right away instead of hours later
        const result = await cloudinary.uploader.destroy(photoId, { invalidate: true });
        // "ok" = deleted, "not found" = already gone. Both are fine.
        if (result.result !== "ok" && result.result !== "not found") {
            console.warn("Photo not deleted:", url, result);
        }
    } catch (err) {
        console.error("Photo not deleted:", url, err.message || err);
    }
};

// Delete several photos, one after another (gentle on Cloudinary). Never throws.
// Duplicates are skipped: two foods with the same photo = one photo to delete.
const deletePhotosIfUnused = async (urls) => {
    for (const url of new Set(urls)) {
        await deletePhotoIfUnused(url);
    }
};

module.exports = { deletePhotoIfUnused, deletePhotosIfUnused, photoIdFromUrl };
