import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

import Loading from './Loading';
import ImageUploader from './ImageUploader';
import IngredientPicker from './IngredientPicker';
import MacroTotals from './MacroTotals';
import { toNumber, isNumberText } from '../utils/numberText';
import { lineMacros, recipeTotals, perPortion, indexById, formatKcal } from '../utils/macros';

// The general form look (inputs, boxes, buttons) is shared with the ingredient form.
// RecipeForm.module.css only adds what's special here (ingredient lines, portions...).
import formStyles from '../styles/IngredientForm.module.css';
import styles from '../styles/RecipeForm.module.css';

// Same limits as the server (server/helpers/validateRecipe.js)
const MAX_DESCRIPTION_LENGTH = 5000;
const MIN_PORTIONS = 2;
const MAX_PORTIONS = 50;

// Every line needs a unique "key" so React can tell lines apart.
// The ingredient ID isn't enough (the same ingredient can be in a recipe twice),
// and the position isn't either (removing line 1 would shift all the others).
// So each line gets a number from this counter when it's created.
let nextLineKey = 1;
const newLineKey = () => nextLineKey++;

// An empty form, used by the create page.
// Like the ingredient form, inputs hold TEXT; it's turned into numbers when saving.
export const blankRecipeForm = {
    name: '',
    lines: [],           // [{ key, ingredientId, amount: "30", unit: "g" }]
    description: '',
    imageUrl: '',
    portionsCount: '',   // blank = no portions (the recipe is one whole thing)
    portionsName: '',    // blank = "portion"
};

// Turn a recipe from the server into form values
export const recipeToForm = (recipe) => ({
    name: recipe.name,
    lines: recipe.lines.map((line) => ({
        key: newLineKey(),
        ingredientId: line.ingredientId,
        amount: String(line.amount),
        unit: line.unit,
    })),
    description: recipe.description || '',
    imageUrl: recipe.imageUrl || '',
    portionsCount: recipe.portions ? String(recipe.portions.count) : '',
    // "portion" is the default name, so show it as a blank box (with "portion" as the placeholder)
    portionsName: recipe.portions && recipe.portions.name !== 'portion' ? recipe.portions.name : '',
});

// The amount box's text -> a number for the math. Not a number (yet) -> NaN,
// which the macro functions treat as "can't calculate this line".
const amountOf = (line) => (isNumberText(line.amount) ? toNumber(line.amount) : NaN);

// true if the portions box holds a whole number from 2 to 50
const isValidPortions = (text) => {
    if (!isNumberText(text)) return false;
    const n = toNumber(text);
    return Number.isInteger(n) && n >= MIN_PORTIONS && n <= MAX_PORTIONS;
};

// Turn form values into what the server expects
const formToPayload = (form) => ({
    name: form.name,
    // `key` is only for React, so it's left out here
    lines: form.lines.map((line) => ({
        ingredientId: line.ingredientId,
        amount: toNumber(line.amount),
        unit: line.unit,
    })),
    description: form.description,
    imageUrl: form.imageUrl || null,
    portions: form.portionsCount.trim()
        ? { count: toNumber(form.portionsCount), name: form.portionsName }
        : null,
});

// The recipe form, shared by the create and edit pages.
// The page decides what "save" does: onSubmit(payload) should throw an Error with a message if it fails.
const RecipeForm = ({ initialData, onSubmit, submitLabel = 'Save' }) => {
    // Hooks first, before any early return
    const { authFetch } = useAuth();
    const navigate = useNavigate();

    const [form, setForm] = useState(initialData);
    const [ingredients, setIngredients] = useState(null); // the user's ingredients (null = loading)
    const [loadError, setLoadError] = useState('');
    const [pickerOpen, setPickerOpen] = useState(false);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    // If the page passes new data (edit page after its fetch), show it
    useEffect(() => {
        setForm(initialData);
    }, [initialData]);

    // Load the user's ingredients: needed for the picker, the line names and the math
    useEffect(() => {
        const loadIngredients = async () => {
            setLoadError('');
            try {
                const res = await authFetch('/api/ingredients');
                const data = await res.json();
                if (!res.ok) throw new Error(data.message || 'Could not load your ingredients.');
                setIngredients(data.ingredients);
            } catch (err) {
                setLoadError(err.message === 'Failed to fetch'
                    ? 'Network error - is the server running?'
                    : err.message);
            }
        };
        loadIngredients();
    }, [authFetch]);

    // useCallback keeps these the SAME function between renders.
    // The picker and the image uploader use them inside their own hooks, and a "new"
    // function on every render would make those hooks re-run for no reason.
    const closePicker = useCallback(() => setPickerOpen(false), []);
    const handleImageUpload = useCallback((url) => {
        setForm((prev) => ({ ...prev, imageUrl: url }));
    }, []);

    // { id: ingredient } for quick lookups (see macros.js)
    const byId = indexById(ingredients || []);

    // Live totals, recalculated on every keystroke.
    // Lines whose amount isn't a number yet are skipped (and counted in `skipped`).
    const { totals, skipped } = recipeTotals(
        form.lines.map((line) => ({ ...line, amount: amountOf(line) })),
        byId
    );
    const portionsOk = isValidPortions(form.portionsCount);
    const portion = portionsOk ? perPortion(totals, toNumber(form.portionsCount)) : null;
    const portionName = form.portionsName.trim() || 'portion';

    // For the simple text boxes (name, description, portions)
    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    // Change the amount or unit of one line.
    // Changing the unit does NOT convert the amount (decided 2026-11-21):
    // "1 scoop" switched to g becomes "1 g", and the totals jump so you notice.
    const handleLineChange = (key, field, value) => {
        setForm((prev) => ({
            ...prev,
            lines: prev.lines.map((line) => (line.key === key ? { ...line, [field]: value } : line)),
        }));
    };

    const removeLine = (key) => {
        setForm((prev) => ({ ...prev, lines: prev.lines.filter((line) => line.key !== key) }));
    };

    // The picker sends back the picked IDs. Each becomes a new line at the bottom,
    // pre-filled with the ingredient's FIRST unit and its amount (Whey -> 1 scoop).
    const handleAddIngredients = (ids) => {
        const newLines = ids.map((id) => {
            const firstRow = byId[id].serving[0];
            return { key: newLineKey(), ingredientId: id, amount: String(firstRow.amount), unit: firstRow.unit };
        });
        setForm((prev) => ({ ...prev, lines: [...prev.lines, ...newLines] }));
        setPickerOpen(false);
    };

    // An ingredient was created from inside the picker: add it to the list,
    // keeping A to Z order (localeCompare sorts text properly; "base" ignores capitals)
    const handleIngredientCreated = (ingredient) => {
        setIngredients((prev) =>
            [...prev, ingredient].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
        );
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        // Quick checks for clear messages. The server still checks everything.
        if (!form.name.trim()) {
            setError('Please give the recipe a name.');
            return;
        }
        if (form.lines.length === 0) {
            setError('Add at least one ingredient.');
            return;
        }
        // findIndex (not .some) so the message can say WHICH line is wrong
        const badIndex = form.lines.findIndex((line) => !(amountOf(line) > 0));
        if (badIndex !== -1) {
            const ing = byId[form.lines[badIndex].ingredientId];
            const name = ing ? ing.name : 'deleted ingredient';
            setError(`Line ${badIndex + 1} (${name}): the amount must be a number above 0, like 30 or 1.5.`);
            return;
        }
        if (form.portionsCount.trim() && !portionsOk) {
            setError(`Portions must be a whole number from ${MIN_PORTIONS} to ${MAX_PORTIONS}, or leave it blank.`);
            return;
        }
        // setSaving after the checks, so the button never gets stuck on "Saving..."
        setSaving(true);
        try {
            await onSubmit(formToPayload(form));
        } catch (err) {
            setError(err.message || 'Something went wrong.');
        } finally {
            setSaving(false);
        }
    };

    // Can't build a recipe without knowing the ingredients
    if (loadError) {
        return <p className={formStyles.error} role="alert">{loadError}</p>;
    }
    if (!ingredients) {
        return <Loading message="Loading your ingredients..." />;
    }

    // IDs already in the recipe, for the picker's "in recipe" tag.
    // A Set is a list without repeats that can answer "is X in here?" quickly.
    const usedIds = new Set(form.lines.map((line) => line.ingredientId));

    return (
        <>
            <form onSubmit={handleSubmit} className={formStyles.form} noValidate>
                {/* Name */}
                <label className={formStyles.field}>
                    <span className={formStyles.label}>Name</span>
                    <input
                        className={formStyles.input}
                        type="text"
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                        placeholder="e.g. Chicken burritos"
                        maxLength={100}
                        autoComplete="off"
                    />
                </label>

                {/* Ingredient lines */}
                <fieldset className={formStyles.group}>
                    <legend className={formStyles.legend}>Ingredients</legend>

                    {form.lines.length === 0 && (
                        <p className={formStyles.hint}>No ingredients yet. Add the first one below.</p>
                    )}

                    <ul className={styles.lines}>
                        {form.lines.map((line, index) => {
                            const ing = byId[line.ingredientId];
                            // undefined = the ingredient was deleted (4d will keep these properly)
                            const name = ing ? ing.name : '(deleted ingredient)';
                            const macros = lineMacros(ing, amountOf(line), line.unit);
                            const units = ing ? ing.serving.map((row) => row.unit) : [];
                            // A unit removed from the ingredient after it was used: keep it visible
                            // in the dropdown so the line doesn't silently change. Saving will
                            // show the server's "doesn't have the unit" message.
                            const unitMissing = !units.includes(line.unit);

                            return (
                                <li key={line.key} className={styles.line}>
                                    <div className={styles.lineTop}>
                                        <span className={ing ? styles.lineName : styles.lineNameDeleted}>
                                            {name}
                                        </span>
                                        {/* kcal for this line, or a dash while the amount isn't a number */}
                                        <span className={styles.lineKcal}>
                                            {macros ? formatKcal(macros.calories) : '–'}
                                        </span>
                                        <button
                                            type="button"
                                            className={formStyles.removeBtn}
                                            onClick={() => removeLine(line.key)}
                                            aria-label={`Remove line ${index + 1} (${name})`}
                                        >
                                            ✕
                                        </button>
                                    </div>
                                    <div className={styles.lineInputs}>
                                        <input
                                            className={`${formStyles.input} ${styles.amountInput}`}
                                            type="text"
                                            inputMode="decimal"
                                            value={line.amount}
                                            onChange={(e) => handleLineChange(line.key, 'amount', e.target.value)}
                                            aria-label={`Amount of ${name}`}
                                        />
                                        {/* Only this ingredient's own units can be picked */}
                                        <select
                                            className={`${formStyles.input} ${styles.unitSelect}`}
                                            value={line.unit}
                                            onChange={(e) => handleLineChange(line.key, 'unit', e.target.value)}
                                            aria-label={`Unit for ${name}`}
                                        >
                                            {units.map((unit) => (
                                                <option key={unit} value={unit}>{unit}</option>
                                            ))}
                                            {unitMissing && (
                                                <option value={line.unit}>
                                                    {ing ? `${line.unit} (removed)` : line.unit}
                                                </option>
                                            )}
                                        </select>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>

                    <button type="button" className={formStyles.addBtn} onClick={() => setPickerOpen(true)}>
                        + Add ingredient
                    </button>
                </fieldset>

                {/* Live totals */}
                {form.lines.length > 0 && (
                    <section className={styles.totals} aria-label="Totals">
                        <div className={styles.totalsRow}>
                            <MacroTotals title="Whole recipe" macros={totals} />
                            {portion && <MacroTotals title={`Per ${portionName}`} macros={portion} />}
                        </div>
                        {skipped > 0 && (
                            <p className={styles.skipped}>
                                {skipped === 1 ? '1 line isn\'t' : `${skipped} lines aren't`} counted yet: check the amount.
                            </p>
                        )}
                    </section>
                )}

                {/* Portions (optional) */}
                <fieldset className={formStyles.group}>
                    <legend className={formStyles.legend}>Portions <span className={formStyles.unit}>optional</span></legend>
                    <p className={formStyles.hint}>
                        Meal prepping? Say how many portions this makes to see the macros for one.
                    </p>
                    <div className={styles.portionsRow}>
                        <label className={`${formStyles.field} ${styles.portionsCount}`}>
                            <span className={formStyles.label}>Makes</span>
                            <input
                                className={formStyles.input}
                                type="text"
                                inputMode="numeric"
                                name="portionsCount"
                                value={form.portionsCount}
                                onChange={handleChange}
                                placeholder="6"
                            />
                        </label>
                        <label className={`${formStyles.field} ${styles.portionsName}`}>
                            <span className={formStyles.label}>Called</span>
                            <input
                                className={formStyles.input}
                                type="text"
                                name="portionsName"
                                value={form.portionsName}
                                onChange={handleChange}
                                placeholder="portion"
                                maxLength={20}
                                autoComplete="off"
                            />
                        </label>
                    </div>
                </fieldset>

                {/* Description: one free-text box, like a notebook page */}
                <label className={formStyles.field}>
                    <span className={formStyles.label}>
                        Description <span className={formStyles.unit}>optional</span>
                    </span>
                    <textarea
                        className={`${formStyles.input} ${styles.description}`}
                        name="description"
                        value={form.description}
                        onChange={handleChange}
                        placeholder="Notes, steps, anything you like."
                        maxLength={MAX_DESCRIPTION_LENGTH}
                        rows={6}
                    />
                    {/* Only show the counter when getting close to the limit */}
                    {form.description.length > MAX_DESCRIPTION_LENGTH - 500 && (
                        <span className={styles.counter}>
                            {form.description.length} / {MAX_DESCRIPTION_LENGTH}
                        </span>
                    )}
                </label>

                {/* Photo (optional): the existing Cloudinary uploader */}
                <div className={formStyles.photo}>
                    <ImageUploader imageUrl={form.imageUrl} onUpload={handleImageUpload} />
                    {form.imageUrl && (
                        <button
                            type="button"
                            className={formStyles.cancelBtn}
                            onClick={() => setForm((prev) => ({ ...prev, imageUrl: '' }))}
                        >
                            Remove photo
                        </button>
                    )}
                </div>

                {error && <p className={formStyles.error} role="alert">{error}</p>}

                <div className={formStyles.actions}>
                    <button type="submit" className={formStyles.submitBtn} disabled={saving}>
                        {saving ? 'Saving…' : submitLabel}
                    </button>
                    <button type="button" className={formStyles.cancelBtn} onClick={() => navigate(-1)}>
                        Cancel
                    </button>
                </div>
            </form>

            {/* The picker sits on top of everything while it's open */}
            {pickerOpen && (
                <IngredientPicker
                    ingredients={ingredients}
                    usedIds={usedIds}
                    onAdd={handleAddIngredients}
                    onClose={closePicker}
                    onIngredientCreated={handleIngredientCreated}
                />
            )}
        </>
    );
};

export default RecipeForm;
