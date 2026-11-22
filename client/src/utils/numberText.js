// Helpers for number boxes. Form inputs always hold TEXT ("1,5", "30", "abc"),
// so every form turns that text into a number the same way before sending it.
// Used by IngredientForm and RecipeForm. Tested in numberText.test.js.

// Text from an input -> number. Accepts "1,5" too (phone keyboards in some languages use commas).
// Returns NaN for text that isn't a number ("abc", "12g").
// Note: Number("") is 0, so check for blank boxes separately before calling this.
export const toNumber = (text) => Number(text.trim().replace(',', '.'));

// true if the text is a real number. Must be checked BEFORE sending:
// JSON can't hold NaN, so JSON.stringify quietly turns it into null,
// and the server would save "abc" as a blank instead of complaining.
export const isNumberText = (text) => text.trim() !== '' && Number.isFinite(toNumber(text));

// Text from an input -> a number for live math, or NaN if it isn't one (yet).
// Blank also gives NaN (not 0), so a line the user is still typing isn't counted as "0 g".
// The macro functions treat NaN as "can't calculate this line" (see macros.js).
// Used for the live totals on the recipe form and the recipe page.
export const numberOrNaN = (text) => (isNumberText(text) ? toNumber(text) : NaN);
