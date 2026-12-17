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

// Checks the amount boxes of a recipe's lines (the recipe form, and a recipe logged in the diary).
// Returns a message about the FIRST line that's wrong, or '' if they're all fine.
//
// 0 is allowed (decided 2026-12-17): it means "not this time", e.g. a yogurt snack recipe
// with a rice cake AND a Biscoff, where you set whichever you didn't have to 0.
// An EMPTY box is still refused (it's usually a mistake), but the message says 0 is an option.
//
//   lines:  the form's lines ({ amount: "30", ... })
//   nameOf: (line) => the food's name, for the message
//   zeroTip: what 0 does on this form, e.g. "If you didn't have it this time, put 0."
export const lineAmountError = (lines, nameOf, zeroTip) => {
    // >= 0 is false for NaN (blank or not a number) and for negative numbers
    const index = lines.findIndex((line) => !(numberOrNaN(line.amount) >= 0));
    if (index === -1) return '';
    const line = lines[index];
    const label = `Line ${index + 1} (${nameOf(line)})`;
    if (line.amount.trim() === '') {
        return `${label}: the amount is empty. ${zeroTip}`;
    }
    return `${label}: the amount must be a number of 0 or more, like 30 or 1.5.`;
};
