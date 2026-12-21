// Checks and cleans ONE diary entry sent by the phone for backup (POST /api/diary/push).
//
// The diary lives on the phone first (see BACKLOG.md, "Offline design decisions"),
// and the phone sends us copies. The server must still accept ANY request safely,
// so every field is checked, and only known fields are kept (anything extra is dropped).
//
// Returns { error: "message" } or { value: { ...cleaned entry } }.
//
// What an entry looks like (the same shape the phone stores, minus userId and synced):
// {
//   id: "3f1c9b2e-...",        made by the phone. A weight or day note uses "<userId>-<date>-weight"
//   date: "2026-11-23",
//   type: "weight" | "dayNote" | "note" | "recipe" | "ingredient" | "quick",
//   createdAt: 1763900000000,  updatedAt: 1763900000000,  (milliseconds, from the phone's clock)
//   deleted: 0 or 1,
//   ...the type's own fields (see below, and client/src/utils/diaryMeals.js)
// }

const TYPES = ["weight", "dayNote", "note", "recipe", "ingredient", "quick"];
const WEIGHT_UNITS = ["lbs", "kg"];

// Same limits as the rest of the app
const MAX_ID_LENGTH = 100;
const MAX_TEXT_LENGTH = 5000;   // notes, like the recipe description
const MAX_NAME_LENGTH = 100;    // like ingredient and recipe names
const MAX_UNIT_LENGTH = 20;
const MAX_UNITS = 10;
const MAX_LINES = 100;
const MAX_WEIGHT = 1500;
const MAX_EATEN = 100;
const MIN_PORTIONS = 2;
const MAX_PORTIONS = 50;

// true for a real, finite number (rejects strings like "12", NaN and Infinity)
const isNumber = (x) => typeof x === "number" && Number.isFinite(x);
const isPlainObject = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
// Letters, digits and dashes only: enough for the phone's IDs, and nothing surprising
const isSafeId = (x) => typeof x === "string" && x.length > 0 && x.length <= MAX_ID_LENGTH && /^[A-Za-z0-9-]+$/.test(x);
// Text up to a length (empty allowed)
const isText = (x, max) => typeof x === "string" && x.length <= max;

// "2026-11-23", and a real date (not "2026-02-30")
const isDateKey = (x) => {
    if (typeof x !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
    const [year, month, day] = x.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

// An optional macro: null, or a number of 0 or more. Returns undefined if it's wrong.
const cleanOptional = (x) => (x === null ? null : isNumber(x) && x >= 0 ? x : undefined);

// Fiber was added later (2026-12-20). Entries saved before that, or sent by a phone still
// running the old version, have no fiber at all: that's allowed, and saved as null.
const cleanFiber = (x) => (x === undefined ? null : cleanOptional(x));

// { calories, protein, carbs, fiber, fat }: all numbers of 0 or more.
// fiber may be missing (older entries): it's then saved as 0.
const cleanMacros = (m) => {
    if (!isPlainObject(m)) return null;
    const keys = ["calories", "protein", "carbs", "fat"];
    if (keys.some((key) => !isNumber(m[key]) || m[key] < 0)) return null;
    const fiber = m.fiber === undefined ? 0 : m.fiber;
    if (!isNumber(fiber) || fiber < 0) return null;
    return { calories: m.calories, protein: m.protein, carbs: m.carbs, fiber, fat: m.fat };
};

// The copy of an ingredient saved inside a meal: { name, serving, calories, protein, carbs, fiber, fat }
const cleanIngredientCopy = (ing) => {
    if (!isPlainObject(ing)) return null;
    if (typeof ing.name !== "string" || ing.name.length > MAX_NAME_LENGTH) return null;
    if (!Array.isArray(ing.serving) || ing.serving.length === 0 || ing.serving.length > MAX_UNITS) return null;
    if (ing.serving.some((row) =>
        !isPlainObject(row) || !isNumber(row.amount) || row.amount <= 0 ||
        typeof row.unit !== "string" || !row.unit || row.unit.length > MAX_UNIT_LENGTH)) {
        return null;
    }
    if (!isNumber(ing.calories) || ing.calories < 0) return null;
    const protein = cleanOptional(ing.protein);
    const carbs = cleanOptional(ing.carbs);
    const fiber = cleanFiber(ing.fiber);
    const fat = cleanOptional(ing.fat);
    if (protein === undefined || carbs === undefined || fiber === undefined || fat === undefined) return null;
    return {
        name: ing.name,
        serving: ing.serving.map((row) => ({ amount: row.amount, unit: row.unit })),
        calories: ing.calories,
        protein,
        carbs,
        fiber,
        fat,
    };
};

// A meal line: { ingredientId, amount, unit, ingredient (copy, or null if it was already gone) }
const cleanLine = (line) => {
    if (!isPlainObject(line)) return null;
    if (!isSafeId(line.ingredientId)) return null;
    // Above 0 here, even though RECIPES allow 0 (2026-12-17): the diary saves what was eaten,
    // and the website leaves lines at 0 out before saving (see mealFormToFields in diaryMeals.js)
    if (!isNumber(line.amount) || line.amount <= 0) return null;
    if (typeof line.unit !== "string" || !line.unit || line.unit.length > MAX_UNIT_LENGTH) return null;
    let ingredient = null;
    if (line.ingredient !== null) {
        ingredient = cleanIngredientCopy(line.ingredient);
        if (!ingredient) return null;
    }
    return { ingredientId: line.ingredientId, amount: line.amount, unit: line.unit, ingredient };
};

// The fields each type has, checked. Returns { error } or { fields }.
const cleanTypeFields = (e) => {
    switch (e.type) {
        case "weight":
            if (!isNumber(e.value) || e.value <= 0 || e.value > MAX_WEIGHT) {
                return { error: `Weight must be above 0 and at most ${MAX_WEIGHT}.` };
            }
            if (!WEIGHT_UNITS.includes(e.unit)) return { error: 'Weight unit must be "lbs" or "kg".' };
            return { fields: { value: e.value, unit: e.unit } };

        case "dayNote":
        case "note":
            if (!isText(e.text, MAX_TEXT_LENGTH)) {
                return { error: `A note must be text of ${MAX_TEXT_LENGTH} characters or less.` };
            }
            return { fields: { text: e.text } };

        case "quick": {
            if (!isText(e.name, MAX_NAME_LENGTH)) return { error: "Quick food name is too long." };
            if (!isNumber(e.calories) || e.calories < 0) return { error: "Quick food calories must be 0 or more." };
            const protein = cleanOptional(e.protein);
            const carbs = cleanOptional(e.carbs);
            const fiber = cleanFiber(e.fiber);
            const fat = cleanOptional(e.fat);
            if (protein === undefined || carbs === undefined || fiber === undefined || fat === undefined) {
                return { error: "Quick food protein, carbs, fiber and fat must be 0 or more, or blank." };
            }
            const macros = cleanMacros(e.macros);
            if (!macros) return { error: "Bad macros." };
            return { fields: { name: e.name, calories: e.calories, protein, carbs, fiber, fat, macros } };
        }

        case "ingredient": {
            if (!isSafeId(e.ingredientId)) return { error: "Bad ingredientId." };
            if (!isText(e.name, MAX_NAME_LENGTH)) return { error: "Bad name." };
            const line = cleanLine({ ingredientId: e.ingredientId, amount: e.amount, unit: e.unit, ingredient: e.ingredient });
            if (!line || !line.ingredient) return { error: "Bad amount, unit or ingredient copy." };
            const macros = cleanMacros(e.macros);
            if (!macros) return { error: "Bad macros." };
            return {
                fields: {
                    ingredientId: e.ingredientId, name: e.name, amount: line.amount, unit: line.unit,
                    ingredient: line.ingredient, macros,
                },
            };
        }

        case "recipe": {
            // recipeId: null = a meal built in the diary from several foods (2026-12-17),
            // with no saved recipe behind it. Otherwise the recipe it was logged from.
            if (e.recipeId !== null && !isSafeId(e.recipeId)) return { error: "Bad recipeId." };
            if (!isText(e.name, MAX_NAME_LENGTH)) return { error: "Bad name." };
            if (!Array.isArray(e.lines) || e.lines.length > MAX_LINES) return { error: "Bad lines." };
            const lines = e.lines.map(cleanLine);
            // .some() in a normal if (never return from inside a forEach)
            if (lines.some((line) => line === null)) return { error: "A line has a bad amount, unit or ingredient copy." };
            const count = e.portionsCount;
            if (count !== null && (!Number.isInteger(count) || count < MIN_PORTIONS || count > MAX_PORTIONS)) {
                return { error: `Portions must be ${MIN_PORTIONS} to ${MAX_PORTIONS}, or null.` };
            }
            if (typeof e.portionName !== "string" || !e.portionName || e.portionName.length > MAX_UNIT_LENGTH) {
                return { error: "Bad portion name." };
            }
            if (!isNumber(e.eaten) || e.eaten <= 0 || e.eaten > MAX_EATEN) {
                return { error: `"I ate" must be above 0 and at most ${MAX_EATEN}.` };
            }
            const macros = cleanMacros(e.macros);
            if (!macros) return { error: "Bad macros." };
            return {
                fields: {
                    recipeId: e.recipeId, name: e.name, lines, portionsCount: count,
                    portionName: e.portionName, eaten: e.eaten, macros,
                },
            };
        }

        default:
            return { error: "Unknown type." };
    }
};

const validateDiaryEntry = (e) => {
    if (!isPlainObject(e)) return { error: "An entry must be an object." };
    if (!isSafeId(e.id)) return { error: "Bad id." };
    if (!isDateKey(e.date)) return { error: 'date must look like "2026-11-23".' };
    if (!TYPES.includes(e.type)) return { error: "Unknown type." };
    if (!isNumber(e.createdAt) || !isNumber(e.updatedAt) || e.createdAt < 0 || e.updatedAt < 0) {
        return { error: "createdAt and updatedAt must be numbers." };
    }
    if (e.deleted !== 0 && e.deleted !== 1) return { error: "deleted must be 0 or 1." };

    const typed = cleanTypeFields(e);
    if (typed.error) return { error: typed.error };

    return {
        value: {
            id: e.id,
            date: e.date,
            type: e.type,
            ...typed.fields,
            createdAt: e.createdAt,
            updatedAt: e.updatedAt,
            deleted: e.deleted,
        },
    };
};

module.exports = validateDiaryEntry;
