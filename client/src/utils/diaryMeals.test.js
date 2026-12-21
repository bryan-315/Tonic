// Tests for the diary meal math (diaryMeals.js)
import {
    recipeToMealForm,
    ingredientToMealForm,
    foodsToMealForm,
    foodToMealLine,
    entryToMealForm,
    mealFormToFields,
    mealFormMacros,
    mealAmountText,
    macrosLine,
    quickFormToFields,
    quickEntryToForm,
} from './diaryMeals';
import { indexById } from './macros';

const chicken = {
    _id: 'chicken1',
    name: 'Chicken',
    serving: [{ amount: 100, unit: 'g' }],
    calories: 165, protein: 31, carbs: 0, fat: 3.6,
};
const tortilla = {
    _id: 'tort1',
    name: 'Tortilla',
    serving: [{ amount: 1, unit: 'tortilla' }],
    calories: 150, protein: 4, carbs: 25, fat: null, // fat left blank
};
// 600 g chicken (990 kcal) + 6 tortillas (900 kcal) = 1890 kcal, makes 6 burritos
const burritos = {
    _id: 'rec1',
    name: 'Chicken burritos',
    lines: [
        { ingredientId: 'chicken1', amount: 600, unit: 'g' },
        { ingredientId: 'tort1', amount: 6, unit: 'tortilla' },
    ],
    portions: { count: 6, name: 'burrito' },
};
const byId = indexById([chicken, tortilla]);

describe('recipe meals', () => {
    test('I ate 2 of 6 burritos = a third of the recipe', () => {
        const form = { ...recipeToMealForm(burritos, byId), eaten: '2' };
        const { fields } = mealFormToFields(form);
        expect(fields.macros.calories).toBeCloseTo(630); // 1890 / 6 * 2
        expect(fields.macros.fat).toBeCloseTo(7.2);       // blank tortilla fat counts as 0
        expect(fields.eaten).toBe(2);
        expect(fields.portionsCount).toBe(6);
        expect(fields.lines[0].ingredient.name).toBe('Chicken'); // a copy is saved
    });

    test('adjusted for today: made 5 burritos instead of 6', () => {
        const form = { ...recipeToMealForm(burritos, byId), portionsCount: '5' };
        expect(mealFormToFields(form).fields.macros.calories).toBeCloseTo(378); // 1890 / 5
    });

    test('no portions: "I ate 0.5" is half the whole recipe', () => {
        const form = { ...recipeToMealForm(burritos, byId), portionsCount: '', eaten: '0,5' };
        const { fields } = mealFormToFields(form);
        expect(fields.macros.calories).toBeCloseTo(945);
        expect(fields.portionsCount).toBe(null);
    });

    test('bad numbers give a clear message', () => {
        const base = recipeToMealForm(burritos, byId);
        expect(mealFormToFields({ ...base, eaten: '0' }).error).toMatch(/I ate/);
        expect(mealFormToFields({ ...base, eaten: '101' }).error).toMatch(/I ate/);
        expect(mealFormToFields({ ...base, portionsCount: '1' }).error).toMatch(/Portions/);
        const badLine = { ...base, lines: base.lines.map((l, i) => (i === 1 ? { ...l, amount: 'abc' } : l)) };
        expect(mealFormToFields(badLine).error).toMatch(/Line 2 \(Tortilla\)/);
    });

    test('live macros while typing skip a line that is not a number yet', () => {
        const base = recipeToMealForm(burritos, byId);
        const typing = { ...base, lines: base.lines.map((l, i) => (i === 1 ? { ...l, amount: '' } : l)) };
        const { macros, skipped } = mealFormMacros(typing);
        expect(skipped).toBe(1);
        expect(macros.calories).toBeCloseTo(990 / 6);
    });

    test('a saved meal can be opened again and gives the same numbers (no server needed)', () => {
        const { fields } = mealFormToFields({ ...recipeToMealForm(burritos, byId), eaten: '2' });
        const again = mealFormToFields(entryToMealForm(fields)).fields;
        expect(again.macros.calories).toBeCloseTo(630);
    });
});

describe('ingredient meals', () => {
    test('starts with the first unit and its amount', () => {
        const form = ingredientToMealForm(chicken);
        expect(form.lines[0].amount).toBe('100');
        expect(form.lines[0].unit).toBe('g');
    });

    test('150 g chicken', () => {
        const base = ingredientToMealForm(chicken);
        const form = { ...base, lines: [{ ...base.lines[0], amount: '150' }] };
        const { fields } = mealFormToFields(form);
        expect(fields.macros.calories).toBeCloseTo(247.5);
        expect(fields.amount).toBe(150);
        expect(mealAmountText({ ...fields, type: 'ingredient' })).toBe('150 g');
    });
});

describe('quick food', () => {
    test('calories required, blank macros saved as null', () => {
        const { fields } = quickFormToFields({ name: ' Pizza ', calories: '300', protein: '12', carbs: '', fat: '' });
        expect(fields.name).toBe('Pizza');
        expect(fields.protein).toBe(12);
        expect(fields.carbs).toBe(null);
        expect(fields.macros).toEqual({ calories: 300, protein: 12, carbs: 0, fiber: 0, fat: 0 });
        expect(quickEntryToForm(fields).carbs).toBe('');
    });

    test('fiber is optional, like carbs (2026-12-20)', () => {
        const { fields } = quickFormToFields({ name: 'Bar', calories: '200', protein: '', carbs: '25', fiber: '6', fat: '' });
        expect(fields.fiber).toBe(6);
        expect(fields.macros.fiber).toBe(6);
        expect(quickEntryToForm(fields).fiber).toBe('6');
    });

    test('a quick food saved before fiber existed opens with a blank fiber box', () => {
        const oldEntry = { name: 'Pizza', calories: 300, protein: 12, carbs: null, fat: null };
        expect(quickEntryToForm(oldEntry).fiber).toBe('');
        // and the form can still be saved, even if it has no fiber box at all
        const { fields } = quickFormToFields({ name: 'Pizza', calories: '300', protein: '', carbs: '', fat: '' });
        expect(fields.fiber).toBe(null);
        expect(fields.macros.fiber).toBe(0);
    });

    test('rejects missing calories and bad numbers', () => {
        expect(quickFormToFields({ name: '', calories: '', protein: '', carbs: '', fat: '' }).error).toMatch(/Calories/);
        expect(quickFormToFields({ name: '', calories: '-5', protein: '', carbs: '', fat: '' }).error).toMatch(/Calories/);
        expect(quickFormToFields({ name: '', calories: '100', protein: 'lots', carbs: '', fat: '' }).error).toMatch(/Protein/);
    });
});

describe('text', () => {
    test('mealAmountText', () => {
        expect(mealAmountText({ type: 'recipe', eaten: 1, portionsCount: 6, portionName: 'portion' })).toBe('1 portion');
        expect(mealAmountText({ type: 'recipe', eaten: 2, portionsCount: 6, portionName: 'portion' })).toBe('2 portions');
        expect(mealAmountText({ type: 'recipe', eaten: 2, portionsCount: 6, portionName: 'burrito' })).toBe('2 × burrito');
        expect(mealAmountText({ type: 'recipe', eaten: 0.5, portionsCount: null, portionName: 'portion' })).toBe('0.5 × whole recipe');
        expect(mealAmountText({ type: 'quick' })).toBe('');
    });

    test('macrosLine follows the settings', () => {
        const m = { calories: 840.4, protein: 62.04, carbs: 10, fat: 5 };
        expect(macrosLine(m, { showProtein: false, showCarbs: false, showFat: false })).toBe('840 kcal');
        expect(macrosLine(m, { showProtein: true, showCarbs: false, showFat: true })).toBe('840 kcal · 62 g protein · 5 g fat');
    });
});

describe('0 on a recipe line (2026-12-17)', () => {
    const base = recipeToMealForm(burritos, byId);
    const withTortillas = (amount) => ({
        ...base,
        portionsCount: '',
        eaten: '1',
        lines: base.lines.map((l, i) => (i === 1 ? { ...l, amount } : l)),
    });

    test('a line at 0 is left out of what is saved, and counts nothing', () => {
        const { fields } = mealFormToFields(withTortillas('0'));
        expect(fields.lines).toHaveLength(1);
        expect(fields.lines[0].ingredientId).toBe('chicken1');
        expect(fields.macros.calories).toBeCloseTo(990); // just the 600 g chicken
    });

    test('an empty line suggests 0', () => {
        expect(mealFormToFields(withTortillas('')).error).toMatch(/Line 2 \(Tortilla\): the amount is empty\. .*put 0/);
    });

    test('every line at 0 is refused', () => {
        const allZero = { ...base, lines: base.lines.map((l) => ({ ...l, amount: '0' })) };
        expect(mealFormToFields(allZero).error).toMatch(/Every line is at 0/);
    });

    test('a single food still needs more than 0', () => {
        const form = ingredientToMealForm(chicken);
        const zero = { ...form, lines: form.lines.map((l) => ({ ...l, amount: '0' })) };
        expect(mealFormToFields(zero).error).toMatch(/above 0/);
    });
});

describe('a meal built from several foods (2026-12-17)', () => {
    test('becomes one recipe block with no recipe behind it, named "Meal" if left empty', () => {
        const form = foodsToMealForm([chicken, tortilla]);
        // One serving of each to start: 100 g chicken (165) + 1 tortilla (150)
        const { fields } = mealFormToFields(form);
        expect(fields.type).toBe('recipe');
        expect(fields.recipeId).toBe(null);
        expect(fields.name).toBe('Meal');
        expect(fields.lines).toHaveLength(2);
        expect(fields.macros.calories).toBeCloseTo(315);
        expect(mealAmountText(fields)).toBe('2 foods');
    });

    test('keeps the name typed, trimmed', () => {
        const form = { ...foodsToMealForm([chicken, tortilla]), name: '  Taco place ' };
        expect(mealFormToFields(form).fields.name).toBe('Taco place');
    });

    test('a meal with every line removed is refused', () => {
        const form = { ...foodsToMealForm([chicken]), lines: [] };
        expect(mealFormToFields(form).error).toMatch(/at least one food/);
    });

    test('foods added to a logged recipe count with it', () => {
        const base = { ...recipeToMealForm(burritos, byId), portionsCount: '', eaten: '1' };
        const withMore = { ...base, lines: [...base.lines, foodToMealLine(chicken)] };
        // 1890 kcal recipe + 100 g chicken (165)
        expect(mealFormToFields(withMore).fields.macros.calories).toBeCloseTo(2055);
    });
});

describe('fiber in the text (2026-12-20)', () => {
    const settings = { showProtein: false, showCarbs: true, showFiber: true, showFat: false };

    test('shows fiber after carbs when it is switched on', () => {
        const macros = { calories: 400, protein: 20, carbs: 50, fiber: 7, fat: 10 };
        expect(macrosLine(macros, settings)).toBe('400 kcal · 50 g carbs · 7 g fiber');
    });

    test('a meal logged before fiber existed shows 0 g fiber, not NaN', () => {
        const oldMacros = { calories: 400, protein: 20, carbs: 50, fat: 10 };
        expect(macrosLine(oldMacros, settings)).toBe('400 kcal · 50 g carbs · 0 g fiber');
    });

    test('nothing about fiber when it is switched off', () => {
        const macros = { calories: 400, protein: 20, carbs: 50, fiber: 7, fat: 10 };
        expect(macrosLine(macros, { ...settings, showFiber: false })).toBe('400 kcal · 50 g carbs');
    });
});
