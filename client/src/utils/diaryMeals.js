// Meal math and text for the diary. Tested in diaryMeals.test.js.
//
// A diary meal saves a COPY of everything its numbers need (Story 5.5), so:
// - editing or deleting a recipe or ingredient later never changes a past day
// - a meal can be edited (amounts, how much was eaten) with no connection,
//   because its macros can be worked out again from the copy alone
//
// The three kinds of meal entries (see utils/diaryDb.js for the fields every entry has):
//
//   recipe:     { type: "recipe", recipeId, name,      // recipeId null = a meal built in the
//                                                      // diary from several foods (2026-12-17)
//                 lines: [{ ingredientId, amount: 200, unit: "g",
//                           ingredient: { name, serving, calories, protein, carbs, fat } | null }],
//                 portionsCount: 6 | null,   // as adjusted for today (null = no portions)
//                 portionName: "burrito",    // "portion" if it has no special name
//                 eaten: 2,                  // portions eaten, or "× the whole recipe" if no portions
//                 macros: { calories, protein, carbs, fat } }   // for what was eaten
//   ingredient: { type: "ingredient", ingredientId, name, amount: 118, unit: "g",
//                 ingredient: { ... same copy as above }, macros }
//   quick:      { type: "quick", name: "Pizza slice" | "", calories: 300,
//                 protein: 12 | null, carbs: null, fat: null, macros }
//
// Like the recipe form, the diary's forms hold TEXT while you type ("1,5", "abc"),
// and mealFormToFields() turns it into numbers when you press Add.

import { lineMacros, addMacros, perPortion, ZERO_MACROS, formatKcal, formatGrams } from './macros';
import { toNumber, isNumberText, numberOrNaN, lineAmountError } from './numberText';
import { formatNumber } from './ingredientText';

// Same limits as the rest of the app (decided in the diary grilling, 2026-11-23)
export const MAX_EATEN = 100;               // "I ate [100] portions" at most
export const MIN_PORTIONS = 2;              // same as recipes
export const MAX_PORTIONS = 50;
export const MAX_QUICK_NAME_LENGTH = 100;   // same as ingredient names

// ---------- Copies and math ----------

// A copy of the ingredient fields the math needs. Plain values only, so later
// changes to the real ingredient can't reach it.
export const copyIngredient = (ing) => ({
    name: ing.name,
    serving: ing.serving.map((row) => ({ amount: row.amount, unit: row.unit })),
    calories: ing.calories,
    protein: ing.protein ?? null,
    carbs: ing.carbs ?? null,
    fiber: ing.fiber ?? null, // null for foods saved before fiber existed
    fat: ing.fat ?? null,
});

// Multiply every macro: (macros, 2) -> double everything
export const scaleMacros = (m, factor) => ({
    calories: m.calories * factor,
    protein: m.protein * factor,
    carbs: m.carbs * factor,
    fiber: (m.fiber ?? 0) * factor, // old diary entries have no fiber
    fat: m.fat * factor,
});

// What a recipe meal adds to the day.
// lines: [{ ingredient (copy or null), amount (number or NaN), unit }]
// "I ate 2 portions" of a 6-portion recipe = whole recipe ÷ 6 × 2.
// With no portions, "I ate 0.5" = half the whole recipe.
// Returns { macros, skipped } (skipped = lines that couldn't be counted, like recipeTotals).
export const recipeMealMacros = (lines, portionsCount, eaten) => {
    let totals = ZERO_MACROS;
    let skipped = 0;
    for (const line of lines) {
        const m = lineMacros(line.ingredient, line.amount, line.unit);
        if (m) totals = addMacros(totals, m);
        else skipped++;
    }
    const base = portionsCount ? perPortion(totals, portionsCount) : totals;
    return { macros: scaleMacros(base, eaten), skipped };
};

// A quick food's macros: blank macros count as 0, like everywhere else
export const quickMacros = ({ calories, protein, carbs, fiber, fat }) => ({
    calories,
    protein: protein ?? 0,
    carbs: carbs ?? 0,
    fiber: fiber ?? 0,
    fat: fat ?? 0,
});

// ---------- Text for the blocks ----------

// "2 portions", "1 portion", "2 × burrito", "0.5 × whole recipe", "118 g", or "" (quick food)
export const mealAmountText = (entry) => {
    if (entry.type === 'ingredient') return `${formatNumber(entry.amount)} ${entry.unit}`;
    if (entry.type !== 'recipe') return '';
    // A meal built in the diary: "3 foods"
    if (entry.recipeId === null) return `${entry.lines.length} ${entry.lines.length === 1 ? 'food' : 'foods'}`;
    const n = formatNumber(entry.eaten);
    if (!entry.portionsCount) return `${n} × whole recipe`;
    if (entry.portionName === 'portion') return `${n} ${entry.eaten === 1 ? 'portion' : 'portions'}`;
    return `${n} × ${entry.portionName}`;
};

// "840 kcal · 62 g protein": calories, plus the macros switched on in Settings
export const macrosLine = (macros, settings) => {
    const parts = [formatKcal(macros.calories)];
    if (settings.showProtein) parts.push(`${formatGrams(macros.protein)} protein`);
    if (settings.showCarbs) parts.push(`${formatGrams(macros.carbs)} carbs`);
    // ?? 0: meals logged before fiber existed have no fiber
    if (settings.showFiber) parts.push(`${formatGrams(macros.fiber ?? 0)} fiber`);
    if (settings.showFat) parts.push(`${formatGrams(macros.fat)} fat`);
    return parts.join(' · ');
};

// ---------- Forms (text while typing) ----------

// Every line needs a unique key for React (see RecipeForm.js for why)
let nextKey = 1;
const newKey = () => nextKey++;

// A recipe picked from the list -> the "log a recipe" form, starting from the saved recipe.
// ingredientsById: the ingredients the server sent with the recipes.
export const recipeToMealForm = (recipe, ingredientsById) => ({
    kind: 'recipe',
    recipeId: recipe._id,
    name: recipe.name,
    lines: recipe.lines.map((line) => {
        const ing = ingredientsById[line.ingredientId];
        return {
            key: newKey(),
            ingredientId: line.ingredientId,
            amount: String(line.amount),
            unit: line.unit,
            // null = deleted before "keep" existed: no data left, so it counts as nothing
            ingredient: ing ? copyIngredient(ing) : null,
        };
    }),
    portionsCount: recipe.portions ? String(recipe.portions.count) : '',
    portionName: recipe.portions ? recipe.portions.name : 'portion',
    eaten: '1',
});

// A food from the list -> one line of a meal form, starting with one serving in its first unit
// (e.g. "1 slice"). Used for single foods, meals built from several foods, and "+ Add food".
export const foodToMealLine = (ing) => ({
    key: newKey(),
    ingredientId: ing._id,
    amount: String(ing.serving[0].amount),
    unit: ing.serving[0].unit,
    ingredient: copyIngredient(ing),
});

// An ingredient picked from the list -> the "log an ingredient" form, starting with its first unit
export const ingredientToMealForm = (ing) => ({
    kind: 'ingredient',
    ingredientId: ing._id,
    name: ing.name,
    ingredient: copyIngredient(ing),
    // A single "line", so the form can reuse the recipe-line look (name, kcal, amount, unit)
    lines: [foodToMealLine(ing)],
});

// Several foods ticked in the diary -> one meal form (2026-12-17).
// It's a recipe meal with no saved recipe behind it (recipeId: null): one block in the day,
// with an optional name, and no portions ("I ate" stays 1: you set each amount directly).
export const foodsToMealForm = (foods) => ({
    kind: 'recipe',
    recipeId: null,
    name: '',
    lines: foods.map(foodToMealLine),
    portionsCount: '',
    portionName: 'portion',
    eaten: '1',
});

// A saved meal entry -> the same forms, for editing it (uses only the entry's own copy)
export const entryToMealForm = (entry) => {
    if (entry.type === 'recipe') {
        return {
            kind: 'recipe',
            recipeId: entry.recipeId,
            name: entry.name,
            lines: entry.lines.map((line) => ({ ...line, key: newKey(), amount: String(line.amount) })),
            portionsCount: entry.portionsCount ? String(entry.portionsCount) : '',
            portionName: entry.portionName,
            eaten: String(entry.eaten),
        };
    }
    return {
        kind: 'ingredient',
        ingredientId: entry.ingredientId,
        name: entry.name,
        ingredient: entry.ingredient,
        lines: [{
            key: newKey(),
            ingredientId: entry.ingredientId,
            amount: String(entry.amount),
            unit: entry.unit,
            ingredient: entry.ingredient,
        }],
    };
};

// { id: ingredient copy } for RecipeLines, which looks ingredients up by ID
export const linesIngredientsById = (lines) =>
    Object.fromEntries(
        lines.filter((line) => line.ingredient).map((line) => [line.ingredientId, line.ingredient])
    );

// true if the portions box holds a whole number from 2 to 50
export const isValidPortionsText = (text) => {
    if (!isNumberText(text)) return false;
    const n = toNumber(text);
    return Number.isInteger(n) && n >= MIN_PORTIONS && n <= MAX_PORTIONS;
};

// Live macros while typing (lines that aren't numbers yet are skipped and counted)
export const mealFormMacros = (form) => {
    const lines = form.lines.map((line) => ({ ...line, amount: numberOrNaN(line.amount) }));
    if (form.kind === 'ingredient') {
        return recipeMealMacros(lines, null, 1);
    }
    const portions = isValidPortionsText(form.portionsCount) ? toNumber(form.portionsCount) : null;
    const eaten = numberOrNaN(form.eaten);
    return recipeMealMacros(lines, portions, Number.isFinite(eaten) ? eaten : 0);
};

// The form -> the fields to save, or { error } with a message naming what's wrong
export const mealFormToFields = (form) => {
    // Every line removed with ✕
    if (form.lines.length === 0) {
        return { error: 'Add at least one food.' };
    }
    // A meal built in the diary: its name box is optional ("Meal" if left empty)
    const name = form.recipeId === null ? form.name.trim() || 'Meal' : form.name;
    if (name.length > MAX_QUICK_NAME_LENGTH) {
        return { error: `The name can be at most ${MAX_QUICK_NAME_LENGTH} characters.` };
    }
    // A single food: the amount must be above 0 (logging 0 of it would log nothing)
    if (form.kind === 'ingredient' && !(numberOrNaN(form.lines[0].amount) > 0)) {
        return { error: 'The amount must be a number above 0, like 118 or 1.5.' };
    }
    // A recipe: every line must be 0 or more. 0 = "didn't have it this time" (2026-12-17).
    const amountError = lineAmountError(
        form.lines,
        (line) => (line.ingredient ? line.ingredient.name : 'deleted ingredient'),
        "If you didn't have it this time, put 0 and it's left out."
    );
    if (amountError) return { error: amountError };

    const lines = form.lines
        .map((line) => ({
            ingredientId: line.ingredientId,
            amount: toNumber(line.amount),
            unit: line.unit,
            ingredient: line.ingredient,
        }))
        // Lines at 0 weren't eaten, so they're left out of the diary's copy
        .filter((line) => line.amount > 0);
    if (lines.length === 0) {
        return { error: 'Every line is at 0. Put an amount on what you ate.' };
    }

    if (form.kind === 'ingredient') {
        const [line] = lines;
        const { macros } = recipeMealMacros(lines, null, 1);
        return {
            fields: {
                type: 'ingredient',
                ingredientId: form.ingredientId,
                name: form.name,
                amount: line.amount,
                unit: line.unit,
                ingredient: form.ingredient,
                macros,
            },
        };
    }

    if (form.portionsCount.trim() && !isValidPortionsText(form.portionsCount)) {
        return { error: `Portions must be a whole number from ${MIN_PORTIONS} to ${MAX_PORTIONS}, or leave it blank.` };
    }
    const eaten = numberOrNaN(form.eaten);
    if (!(eaten > 0 && eaten <= MAX_EATEN)) {
        return { error: `"I ate" must be a number above 0 and at most ${MAX_EATEN}, like 1 or 0.5.` };
    }
    const portionsCount = form.portionsCount.trim() ? toNumber(form.portionsCount) : null;
    const { macros } = recipeMealMacros(lines, portionsCount, eaten);
    return {
        fields: {
            type: 'recipe',
            recipeId: form.recipeId,
            name,
            lines,
            portionsCount,
            portionName: form.portionName,
            eaten,
            macros,
        },
    };
};

// ---------- Quick food form ----------

export const blankQuickForm = { name: '', calories: '', protein: '', carbs: '', fiber: '', fat: '' };

// A saved quick food -> its form, for editing
export const quickEntryToForm = (entry) => ({
    name: entry.name,
    calories: String(entry.calories),
    protein: entry.protein === null ? '' : String(entry.protein),
    carbs: entry.carbs === null ? '' : String(entry.carbs),
    // Quick foods saved before fiber existed have no fiber at all (undefined): blank box
    fiber: entry.fiber === null || entry.fiber === undefined ? '' : String(entry.fiber),
    fat: entry.fat === null ? '' : String(entry.fat),
});

// The quick food form -> fields to save, or { error }. Same rules as ingredients:
// calories required, protein/carbs/fiber/fat optional (blank = null), all numbers 0 or more.
export const quickFormToFields = (form) => {
    const name = form.name.trim();
    if (name.length > MAX_QUICK_NAME_LENGTH) {
        return { error: `Name must be ${MAX_QUICK_NAME_LENGTH} characters or less.` };
    }
    if (!form.calories.trim()) return { error: 'Calories are required.' };

    const values = {};
    for (const [key, label] of [['calories', 'Calories'], ['protein', 'Protein'], ['carbs', 'Carbs'], ['fiber', 'Fiber'], ['fat', 'Fat']]) {
        const text = form[key] ?? ''; // ?? '': in case a form was made before fiber existed
        if (key !== 'calories' && !text.trim()) {
            values[key] = null; // left blank
            continue;
        }
        if (!isNumberText(text) || toNumber(text) < 0) {
            return { error: `${label} must be a number of 0 or more${key === 'calories' ? '' : ', or left blank'}.` };
        }
        values[key] = toNumber(text);
    }
    return { fields: { type: 'quick', name, ...values, macros: quickMacros(values) } };
};
