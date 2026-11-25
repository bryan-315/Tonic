import { useState } from 'react';

import DiarySheet from './DiarySheet';
import RecipeLines from './RecipeLines';
import MacroTotals from './MacroTotals';
import {
    mealFormMacros,
    mealFormToFields,
    linesIngredientsById,
    isValidPortionsText,
} from '../utils/diaryMeals';

import formStyles from '../styles/IngredientForm.module.css';
import recipeFormStyles from '../styles/RecipeForm.module.css';
import pickerStyles from '../styles/IngredientPicker.module.css';
import styles from '../styles/Diary.module.css';

// "How much did you eat?" for a recipe or an ingredient. Used to add a meal AND to edit one.
//
// Recipe: the recipe's lines and portions can be adjusted for today (like the recipe page),
// then "I ate [1] portion". Ingredient: an amount and a unit.
// Nothing here changes the saved recipe or ingredient: the diary keeps its own copy.
//
// Props:
//   initialForm:    from diaryMeals.js (recipeToMealForm, ingredientToMealForm or entryToMealForm)
//   submitLabel:    "Add to diary" or "Save changes"
//   onSubmit(fields): save it (fields from mealFormToFields)
//   onClose():      ✕ / Escape
//   onDelete():     optional (editing only): shows a Delete button
const MealForm = ({ initialForm, submitLabel, onSubmit, onClose, onDelete }) => {
    const [form, setForm] = useState(initialForm);
    const [error, setError] = useState('');

    // Live numbers, recalculated on every keystroke
    const { macros, skipped } = mealFormMacros(form);
    const byId = linesIngredientsById(form.lines);

    const isRecipe = form.kind === 'recipe';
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

    // For the simple boxes (portionsCount, eaten)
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
        <DiarySheet title={form.name} onClose={onClose} footer={footer}>
            <form id="meal-form" onSubmit={handleSubmit} noValidate className={styles.sheetForm}>
                {isRecipe && (
                    <p className={formStyles.hint}>
                        Change anything that's different today. Your saved recipe isn't changed.
                    </p>
                )}

                <RecipeLines lines={form.lines} ingredientsById={byId} onLineChange={handleLineChange} />

                {isRecipe && (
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
    );
};

export default MealForm;
