// Checks an optional photo link (from the Cloudinary uploader).
// Shared by recipes and ingredients, so both follow the same rule.
//
//   not sent / null / ""  -> { value: null }  (no photo)
//   a normal https link   -> { value: link }
//   anything else         -> { error }
//
// Why only https? The link ends up in an <img src="...">. Allowing anything
// (e.g. "javascript:...") would let someone save a link that does something nasty.

const MAX_URL_LENGTH = 500;

const validateImageUrl = (imageUrl) => {
    if (imageUrl === undefined || imageUrl === null || imageUrl === "") {
        return { value: null };
    }
    if (typeof imageUrl !== "string" || !imageUrl.startsWith("https://") || imageUrl.length > MAX_URL_LENGTH) {
        return { error: "Invalid photo link." };
    }
    return { value: imageUrl };
};

module.exports = validateImageUrl;
