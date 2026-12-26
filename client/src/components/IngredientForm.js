import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import FolderDialog from './FolderDialog';
import Icon from './Icon';
import ImageUploader from './ImageUploader';
import { useSettings } from '../contexts/SettingsContext';

// toNumber ("1,5" -> 1.5) and isNumberText are shared with the recipe form
import { toNumber, isNumberText } from '../utils/numberText';
import { folderOptions } from '../utils/folders';
import useCachedFetch from '../utils/useCachedFetch';
import useSendJson from '../utils/useSendJson';

import styles from '../styles/IngredientForm.module.css';

// Units suggested in the unit box. The user can still type anything (e.g. "slice of bread").
const UNIT_SUGGESTIONS = ['g', 'ml', 'scoop', 'piece', 'cup', 'tbsp', 'tsp', 'slice', 'oz', 'serving'];

// The dropdown's last choice, "+ New folder…". Not a real folder ID: it opens the pop-up.
const NEW_FOLDER = 'new';

// An empty form, used by the create page
export const blankIngredientForm = {
    name: '',
    serving: [{ amount: '', unit: '' }],
    calories: '',
    protein: '',
    carbs: '',
    fiber: '',
    fat: '',
    imageUrl: '', // '' = no photo
    folderId: '', // '' = no folder
};

// Turn an ingredient from the server into form values.
// Inputs always hold TEXT, so numbers become strings and null (blank) becomes ''.
export const ingredientToForm = (ingredient) => ({
    name: ingredient.name,
    serving: ingredient.serving.map((row) => ({ amount: String(row.amount), unit: row.unit })),
    calories: String(ingredient.calories),
    protein: ingredient.protein === null ? '' : String(ingredient.protein),
    carbs: ingredient.carbs === null ? '' : String(ingredient.carbs),
    // Foods saved before fiber existed have no fiber at all (undefined): blank box
    fiber: ingredient.fiber === null || ingredient.fiber === undefined ? '' : String(ingredient.fiber),
    fat: ingredient.fat === null ? '' : String(ingredient.fat),
    // Ingredients saved before photos existed don't have this field at all
    imageUrl: ingredient.imageUrl || '',
    // Same for folders
    folderId: ingredient.folderId || '',
});

// The number boxes, with the names used in error messages
const MACRO_FIELDS = [
    ['calories', 'Calories'],
    ['protein', 'Protein'],
    ['carbs', 'Carbs'],
    ['fiber', 'Fiber'],
    ['fat', 'Fat'],
];

// Turn form values into what the server expects.
// folders: the user's folders, or null if they couldn't be loaded
const formToPayload = (form, folders) => ({
    name: form.name,
    serving: form.serving
        // Skip rows the user left completely empty (e.g. pressed "+ add unit" by accident)
        .filter((row) => row.amount.trim() || row.unit.trim())
        .map((row) => ({ amount: toNumber(row.amount), unit: row.unit })),
    calories: form.calories.trim() === '' ? undefined : toNumber(form.calories),
    // Optional macros: empty box -> null ("not tracked")
    protein: form.protein.trim() === '' ? null : toNumber(form.protein),
    carbs: form.carbs.trim() === '' ? null : toNumber(form.carbs),
    // Sent even when the Fiber box is hidden (setting off), so a food's fiber is kept as it was
    fiber: form.fiber.trim() === '' ? null : toNumber(form.fiber),
    fat: form.fat.trim() === '' ? null : toNumber(form.fat),
    imageUrl: form.imageUrl || null,
    // Folders not loaded: send nothing (undefined), so the server leaves the food where it is.
    // Loaded: the chosen folder, or null for "No folder" (also if that folder is gone by now).
    folderId: folders
        ? (folders.some((folder) => folder._id === form.folderId) ? form.folderId : null)
        : undefined,
});

// The ingredient form. Whoever uses it decides what "save" does (create or edit):
// onSubmit(payload) should throw an Error with a message if saving fails.
//
// onCancel is optional. By default Cancel goes back a page, which is right on the
// ingredient pages. Inside the recipe form's picker, going back would LEAVE the recipe,
// so the picker passes its own onCancel that just closes the panel.
const IngredientForm = ({ initialData, onSubmit, submitLabel = 'Save', onCancel }) => {
    const [form, setForm] = useState(initialData);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const navigate = useNavigate();
    const { settings } = useSettings(); // settings.showFiber: show the Fiber box?

    // For the Folder dropdown (saved copy first, then the latest; see useCachedFetch.js)
    const { data: folderData, updateData: updateFolders } = useCachedFetch('/api/folders');
    const folders = folderData ? folderData.folders : null;
    const [folderDialog, setFolderDialog] = useState(false); // is the "New folder" pop-up open?
    const send = useSendJson();
    // useCallback: the pop-up uses this in its own useEffect (for the Escape key)
    const closeFolderDialog = useCallback(() => setFolderDialog(false), []);

    // If the page loads new data (edit page after its fetch), show it
    useEffect(() => {
        setForm(initialData);
    }, [initialData]);

    // useCallback: the uploader uses this inside its own hook, so keep it the same function
    // between renders (see RecipeForm.js for the longer explanation)
    const handleImageUpload = useCallback((url) => {
        setForm((prev) => ({ ...prev, imageUrl: url }));
    }, []);

    const handleCancel = onCancel || (() => navigate(-1));

    // For the simple text boxes (name, calories, protein, carbs, fiber, fat)
    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleFolderChange = (e) => {
        // "+ New folder…" isn't a choice to keep: open the pop-up, and leave the folder as it was
        if (e.target.value === NEW_FOLDER) setFolderDialog(true);
        else handleChange(e);
    };

    // Make a new main folder without leaving the form, and choose it for this food
    const createFolder = async (name) => {
        const data = await send('/api/folders', 'POST', { name, parentId: null });
        updateFolders((current) => ({ ...current, folders: [...current.folders, data.folder] }));
        setForm((prev) => ({ ...prev, folderId: data.folder._id }));
        closeFolderDialog();
        toast.success(`${data.folder.name} created!`);
    };

    // Change one box in one serving row, e.g. row 1's unit
    const handleServingChange = (index, field, value) => {
        setForm((prev) => ({
            ...prev,
            // Copy the array and replace only the row that changed (never edit state directly)
            serving: prev.serving.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
        }));
    };

    const addServingRow = () => {
        setForm((prev) => ({ ...prev, serving: [...prev.serving, { amount: '', unit: '' }] }));
    };

    const removeServingRow = (index) => {
        setForm((prev) => ({ ...prev, serving: prev.serving.filter((_, i) => i !== index) }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        // Quick checks so the user doesn't wait for the server for obvious mistakes.
        // The server still checks everything; these are just faster messages.
        if (!form.name.trim()) {
            setError('Please give the food a name.');
            return;
        }
        if (!form.calories.trim()) {
            setError('Calories are required.');
            return;
        }
        // Every filled-in number box must hold a real number (blank optional boxes are fine)
        const badMacro = MACRO_FIELDS.find(([field]) => form[field].trim() && !isNumberText(form[field]));
        if (badMacro) {
            setError(`${badMacro[1]} must be a number, like 24 or 2.5.`);
            return;
        }
        const badAmount = form.serving.some((row) => row.amount.trim() && !isNumberText(row.amount));
        if (badAmount) {
            setError('Each serving amount must be a number, like 30 or 1.5.');
            return;
        }
        // setSaving goes after the checks, so the button never gets stuck on "Saving..."
        setSaving(true);
        try {
            await onSubmit(formToPayload(form, folders));
        } catch (err) {
            setError(err.message || 'Something went wrong.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <form onSubmit={handleSubmit} className={styles.form} noValidate>
                {/* Name */}
                <label className={styles.field}>
                    <span className={styles.label}>Name</span>
                    <input
                        className={styles.input}
                        type="text"
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                        maxLength={100}
                        autoComplete="off"
                    />
                </label>

                {/* Folder (optional). Hidden if the folders couldn't be loaded. */}
                {folders && (
                    <label className={styles.field}>
                        <span className={styles.label}>Folder <span className={styles.unit}>optional</span></span>
                        <select
                            className={styles.input}
                            name="folderId"
                            value={form.folderId}
                            onChange={handleFolderChange}
                        >
                            <option value="">No folder</option>
                            {folderOptions(folders).map((option) => (
                                <option key={option.id} value={option.id}>{option.label}</option>
                            ))}
                            <option value={NEW_FOLDER}>+ New folder…</option>
                        </select>
                    </label>
                )}

                {/* Serving: one amount described in one or more units */}
                <fieldset className={styles.group}>
                    <legend className={styles.legend}>Serving</legend>
                    <p className={styles.hint}>
                        One serving, in as many units as you like. They all mean the same amount,
                        e.g. <strong>1 scoop</strong> = <strong>30 g</strong>.
                    </p>

                    {form.serving.map((row, index) => (
                        <div key={index} className={styles.servingRow}>
                            {/* "=" between rows shows they're the same amount */}
                            {index > 0 && <span className={styles.equals} aria-hidden="true">=</span>}
                            <input
                                className={`${styles.input} ${styles.amountInput}`}
                                type="text"
                                // inputMode="decimal" opens the number keyboard on phones.
                                // (type="number" has quirks, like scrolling changing the value.)
                                inputMode="decimal"
                                value={row.amount}
                                onChange={(e) => handleServingChange(index, 'amount', e.target.value)}
                                placeholder="Amount"
                                aria-label={`Amount ${index + 1}`}
                            />
                            <input
                                className={`${styles.input} ${styles.unitInput}`}
                                type="text"
                                // list= connects this box to the <datalist> of suggestions below
                                list="unit-suggestions"
                                value={row.unit}
                                onChange={(e) => handleServingChange(index, 'unit', e.target.value)}
                                placeholder={index === 0 ? 'Unit' : 'g'}
                                maxLength={20}
                                autoCapitalize="none"
                                aria-label={`Unit ${index + 1}`}
                            />
                            {/* You can't remove the last row: a serving needs at least one unit */}
                            {form.serving.length > 1 && (
                                <button
                                    type="button"
                                    className={styles.removeBtn}
                                    onClick={() => removeServingRow(index)}
                                    aria-label={`Remove unit ${index + 1}`}
                                >
                                    <Icon name="close" />
                                </button>
                            )}
                        </div>
                    ))}

                    <datalist id="unit-suggestions">
                        {UNIT_SUGGESTIONS.map((unit) => <option key={unit} value={unit} />)}
                    </datalist>

                    {/* Max 10 units (same limit as the server) */}
                    {form.serving.length < 10 && (
                        <button type="button" className={styles.addBtn} onClick={addServingRow}>
                            + Add unit
                        </button>
                    )}
                </fieldset>

                {/* Macros for that serving */}
                <fieldset className={styles.group}>
                    <legend className={styles.legend}>Per serving</legend>
                    <div className={styles.macroGrid}>
                        <label className={styles.field}>
                            <span className={styles.label}>Calories <span className={styles.unit}>kcal</span></span>
                            <input className={styles.input} type="text" inputMode="decimal"
                                name="calories" value={form.calories} onChange={handleChange} />
                        </label>
                        <label className={styles.field}>
                            <span className={styles.label}>Protein <span className={styles.unit}>g · optional</span></span>
                            <input className={styles.input} type="text" inputMode="decimal"
                                name="protein" value={form.protein} onChange={handleChange} />
                        </label>
                        <label className={styles.field}>
                            <span className={styles.label}>Carbs <span className={styles.unit}>g · optional</span></span>
                            <input className={styles.input} type="text" inputMode="decimal"
                                name="carbs" value={form.carbs} onChange={handleChange} />
                        </label>
                        {/* Only for people who track fiber (Settings) */}
                        {settings.showFiber && (
                            <label className={styles.field}>
                                <span className={styles.label}>Fiber <span className={styles.unit}>g · optional</span></span>
                                <input className={styles.input} type="text" inputMode="decimal"
                                    name="fiber" value={form.fiber} onChange={handleChange} />
                            </label>
                        )}
                        <label className={styles.field}>
                            <span className={styles.label}>Fat <span className={styles.unit}>g · optional</span></span>
                            <input className={styles.input} type="text" inputMode="decimal"
                                name="fat" value={form.fat} onChange={handleChange} />
                        </label>
                    </div>
                </fieldset>

                {/* Photo (optional): the same Cloudinary uploader as recipes */}
                <div className={styles.photo}>
                    <ImageUploader imageUrl={form.imageUrl} onUpload={handleImageUpload} />
                    {form.imageUrl && (
                        <button
                            type="button"
                            className={styles.cancelBtn}
                            onClick={() => setForm((prev) => ({ ...prev, imageUrl: '' }))}
                        >
                            Remove photo
                        </button>
                    )}
                </div>

                {/* role="alert" makes screen readers announce the error */}
                {error && <p className={styles.error} role="alert">{error}</p>}

                <div className={styles.actions}>
                    <button type="submit" className={styles.submitBtn} disabled={saving}>
                        {saving ? 'Saving…' : submitLabel}
                    </button>
                    <button type="button" className={styles.cancelBtn} onClick={handleCancel}>
                        Cancel
                    </button>
                </div>
            </form>

            {/* Outside the <form> on purpose: the pop-up has its own form, and HTML doesn't
                allow a form inside a form (its Save would also submit the food) */}
            {folderDialog && (
                <FolderDialog insideName="" onSave={createFolder} onClose={closeFolderDialog} />
            )}
        </>
    );
};

export default IngredientForm;
