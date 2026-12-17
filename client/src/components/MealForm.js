import { useState, useCallback } from 'react';
import toast from 'react-hot-toast';

import DiarySheet from './DiarySheet';
import RecipeLines from './RecipeLines';
import MacroTotals from './MacroTotals';
import IngredientPicker from './IngredientPicker';
import useCachedFetch from '../utils/useCachedFetch';
import {
    mealFormMacros,
    mealFormToFields,
    linesIngredientsById,
    isValidPortionsText,
    foodToMealLine,
    MAX_QUICK_NAME_LENGTH,
} from '../utils/diaryMeals';

import formStyles from '../styles/IngredientForm.module.css';
import recipeFormStyles from '../styles/RecipeForm.module.css';
import pickerStyles from '../styles/IngredientPicker.module.css';
import styles from '../styles/Diary.module.css';

// "How much did you eat?" for a recipe, a meal built from several foods, or one food.
// Used to add a meal AND to edit one.
//
// Recipe: the recipe's lines and portions can be adjusted for today (like the recipe page),
// then "I ate [1] portion". Lines can be removed (✕) and foods added ("+ Add food"), e.g. a
// different bun in a burger. Built meal (recipeId null): the same lines, an optional name, and
// no portions. One food: an amount and a unit.
// Nothing here changes the saved recipe or ingredient: the diary keeps its own copy.
//
// Props:
//   initialForm:    from diaryMeals.js (recipeToMealForm, foodsToMealForm, ingredientToMealForm
//                   or entryToMealForm)
//   submitLabel:    "Add to diary" or "Save changes"
//   onSubmit(fields): save it (fields from mealFormToFields)
//   onClose():      ✕ / Escape
//   onDelete():     optional (editing only): shows a Delete button
const MealForm = ({ initialForm, submitLabel, onSubmit, onClose, onDelete }) => {
    const [form, setForm] = useState(initialForm);
    const [error, setError] = useState('');
    const [pickerOpen, setPickerOpen] = useState(false); // the "+ Add food" list
    // Your foods, for "+ Add food": the copy saved on the phone first, so this works offline too
    const foodsRes = useCachedFetch('/api/ingredients');
    const foods = foodsRes.data ? foodsRes.data.ingredients : null;
    const { updateData: updateFoods } = foodsRes;

    // Live numbers, recalculated on every keystroke
    const { macros, skipped } = mealFormMacros(form);
    const byId = linesIngredientsById(form.lines);

    const isRecipe = form.kind === 'recipe';   // a recipe OR a meal built from several foods
    const isBuilt = isRecipe && form.recipeId === null; // built in the diary: name box, no portions
    const portionsOk = isRecipe && isValidPortionsText(form.portionsCount);
    // "Makes [6] portions" or "Makes [6] × burrito" (see RecipePage.js for why ×)
    const makesWord = isRecipe && form.portionName !== 'portion' ? `× ${form.portionName}` : 'portions';
    // "I ate [2] portions", "I ate [2] × burrito", or "I ate [1] × whole recipe" with no portions
    const eatenWord = !portionsOk
        ? '× whole recipe'
        : form.portionName === 'portion' ? (form.eaten.trim() === '1' ? 'portion' : 'portions') : `× ${form.portionName}`;

    const handleLineChange = (key, field, value) => {
        setForm((prev) => ({
            ...prev,
            lines: prev.lines.map((line) => (line.key === key ? { ...line, [field]: value } : line)),
        }));
    };

    // ✕ on a line
    const removeLine = (key) => {
        setForm((prev) => ({ ...prev, lines: prev.lines.filter((line) => line.key !== key) }));
    };

    // "+ Add food": the picked foods become new lines at the end, one serving each
    const addFoods = (ids) => {
        const picked = ids.map((id) => foods.find((food) => food._id === id)).filter(Boolean);
        setForm((prev) => ({ ...prev, lines: [...prev.lines, ...picked.map(foodToMealLine)] }));
        setPickerOpen(false);
    };
    const openPicker = () => {
        if (!foods) {
            toast(foodsRes.error || 'Your foods are still loading.', { id: 'foods-loading' });
            return;
        }
        setPickerOpen(true);
    };
    // useCallback: the picker uses these inside its own hooks (see RecipeForm.js)
    const closePicker = useCallback(() => setPickerOpen(false), []);
    // A food made with "+ New food" inside the picker: add it to the list on screen
    const handleFoodCreated = useCallback((created) => {
        updateFoods((data) => ({ ...data, ingredients: [...data.ingredients, created] }));
    }, [updateFoods]);

    // For the simple boxes (name, portionsCount, eaten)
    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const result = mealFormToFields(form);
        if (result.error) {
            setError(result.error);
            return;
        }
        onSubmit(result.fields);
    };

    const footer = (
        <div className={styles.sheetButtons}>
            {onDelete && (
                <button type="button" className={styles.sheetDeleteBtn} onClick={onDelete}>
                    Delete
                </button>
            )}
            {/* form="meal-form": this button sits outside the <form> (in the bottom bar)
                but still submits it, so pressing Enter in a box works too */}
            <button type="submit" form="meal-form" className={pickerStyles.addBtn}>
                {submitLabel}
            </button>
        </div>
    );

    return (
        <>
            {/* While the "+ Add food" list is open, Escape should close only that list, so the
                sheet underneath gets an onClose that does nothing until the list is closed */}
            <DiarySheet
                title={isBuilt ? form.name.trim() || 'New meal' : form.name}
                onClose={pickerOpen ? doNothing : onClose}
                footer={footer}
            >
                <form id="meal-form" onSubmit={handleSubmit} noValidate className={styles.sheetForm}>
                    {isRecipe && !isBuilt && (
                        <p className={formStyles.hint}>
                            Change anything that's different today. Your saved recipe isn't changed.
                        </p>
                    )}

                    {/* A meal built from several foods: an optional name for its block */}
                    {isBuilt && (
                        <label className={formStyles.field}>
                            <span className={formStyles.label}>Name (optional)</span>
                            <input
                                className={formStyles.input}
                                type="text"
                                name="name"
                                value={form.name}
                                onChange={handleChange}
                                placeholder="Meal"
                                maxLength={MAX_QUICK_NAME_LENGTH}
                                autoComplete="off"
                            />
                        </label>
                    )}

                    <RecipeLines
                        lines={form.lines}
                        ingredientsById={byId}
                        onLineChange={handleLineChange}
                        // ✕ on each line, except for a single food (removing it would leave nothing)
                        onRemoveLine={isRecipe ? removeLine : undefined}
                    />

                    {isRecipe && (
                        <>
                            <button type="button" className={formStyles.addBtn} onClick={openPicker}>
                                + Add food
                            </button>
                            {/* With portions, an added food is part of the whole pot, then split */}
                            {portionsOk && (
                                <p className={formStyles.hint}>
                                    Foods you add count as part of the whole recipe, before it's split into portions.
                                </p>
                            )}
                        </>
                    )}

                    {isRecipe && !isBuilt && (
                        <>
                            <label className={styles.inlineField}>
                                <span className={formStyles.label}>Makes</span>
                                <input
                                    className={`${formStyles.input} ${styles.smallNumber}`}
                                    type="text"
                                    inputMode="numeric"
                                    name="portionsCount"
                                    aria-label="How many portions it makes"
                                    value={form.portionsCount}
                                    onChange={handleChange}
                                    placeholder="1"
                                />
                                <span className={formStyles.label}>{makesWord}</span>
                            </label>
                            <label className={`${styles.inlineField} ${styles.eatenField}`}>
                                <span className={formStyles.label}>I ate</span>
                                <input
                                    className={`${formStyles.input} ${styles.smallNumber}`}
                                    type="text"
                                    inputMode="decimal"
                                    name="eaten"
                                    aria-label="How much you ate"
                                    value={form.eaten}
                                    onChange={handleChange}
                                />
                                <span className={formStyles.label}>{eatenWord}</span>
                            </label>
                        </>
                    )}

                    <div className={styles.mealTotals}>
                        <MacroTotals title="What you ate" macros={macros} />
                    </div>
                    {skipped > 0 && (
                        <p className={recipeFormStyles.skipped}>
                            {skipped === 1 ? '1 line isn\'t' : `${skipped} lines aren't`} counted: check the amount.
                        </p>
                    )}

                    {error && <p className={styles.sheetError} role="alert">{error}</p>}
                </form>
            </DiarySheet>

            {/* "+ Add food": the same tick-to-pick list as the recipe form, on top of this sheet */}
            {pickerOpen && (
                <IngredientPicker
                    ingredients={foods}
                    usedIds={new Set(form.lines.map((line) => line.ingredientId))}
                    onAdd={addFoods}
                    onClose={closePicker}
                    onIngredientCreated={handleFoodCreated}
                    title="Add foods"
                    usedLabel="in meal"
                    itemWord="food"
                />
            )}
        </>
    );
};

// For the sheet's onClose while the "+ Add food" list is open (see above)
const doNothing = () => {};

export default MealForm;
