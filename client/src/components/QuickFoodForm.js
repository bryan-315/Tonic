import { useState } from 'react';

import DiarySheet from './DiarySheet';
import { useSettings } from '../contexts/SettingsContext';
import { quickFormToFields, MAX_QUICK_NAME_LENGTH } from '../utils/diaryMeals';

import formStyles from '../styles/IngredientForm.module.css';
import pickerStyles from '../styles/IngredientPicker.module.css';
import styles from '../styles/Diary.module.css';

// The macro boxes, in order: [field name, label, unit]
const MACRO_FIELDS = [
    ['calories', 'Calories', 'kcal'],
    ['protein', 'Protein', 'g · optional'],
    ['carbs', 'Carbs', 'g · optional'],
    ['fiber', 'Fiber', 'g · optional'], // only shown when fiber is on in Settings
    ['fat', 'Fat', 'g · optional'],
];

// Quick food: something you ate that isn't worth saving as an ingredient
// ("Slice of pizza at Mike's: 300 kcal"). It only lives in the diary.
// Used to add one AND to edit one.
//
// Props: like MealForm (initialForm from diaryMeals.js, submitLabel, onSubmit, onClose, onDelete)
const QuickFoodForm = ({ initialForm, submitLabel, onSubmit, onClose, onDelete }) => {
    const [form, setForm] = useState(initialForm);
    const [error, setError] = useState('');
    const { settings } = useSettings();

    // The boxes to show: Fiber only for people who track it
    const fields = MACRO_FIELDS.filter(([name]) => name !== 'fiber' || settings.showFiber);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const result = quickFormToFields(form);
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
            <button type="submit" form="quick-form" className={pickerStyles.addBtn}>
                {submitLabel}
            </button>
        </div>
    );

    return (
        <DiarySheet title="Quick food" onClose={onClose} footer={footer}>
            <form id="quick-form" onSubmit={handleSubmit} noValidate className={styles.sheetForm}>
                <p className={formStyles.hint}>
                    For something you don't want to save as a food. It's only kept in your diary.
                </p>
                <label className={formStyles.field}>
                    <span className={formStyles.label}>
                        Name <span className={formStyles.unit}>optional</span>
                    </span>
                    <input
                        className={formStyles.input}
                        type="text"
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                        maxLength={MAX_QUICK_NAME_LENGTH}
                        placeholder="Quick food"
                        autoComplete="off"
                    />
                </label>
                {fields.map(([name, label, unit]) => (
                    <label key={name} className={formStyles.field}>
                        <span className={formStyles.label}>
                            {label} <span className={formStyles.unit}>{unit}</span>
                        </span>
                        <input
                            className={formStyles.input}
                            type="text"
                            inputMode="decimal"
                            name={name}
                            value={form[name]}
                            onChange={handleChange}
                        />
                    </label>
                ))}
                {error && <p className={styles.sheetError} role="alert">{error}</p>}
            </form>
        </DiarySheet>
    );
};

export default QuickFoodForm;
