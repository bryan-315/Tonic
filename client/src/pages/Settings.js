import { useSettings } from '../contexts/SettingsContext';
import { WEIGHT_UNITS } from '../utils/weight';

import pageStyles from '../styles/Ingredients.module.css'; // page width, heading
import formStyles from '../styles/IngredientForm.module.css'; // boxes, hints
import styles from '../styles/Settings.module.css';

// The macros the counter can also show, with their setting names
const MACRO_SWITCHES = [
    ['showProtein', 'Protein'],
    ['showCarbs', 'Carbs'],
    ['showFat', 'Fat'],
];

// Settings: how the diary looks. Changes apply right away; there's no Save button.
// They're saved on this device only (see SettingsContext.js).
const Settings = () => {
    const { settings, updateSettings } = useSettings();

    return (
        <div className={pageStyles.page}>
            <h2 className={pageStyles.heading}>Settings</h2>
            <p className={formStyles.hint}>Saved on this device. Changes apply right away.</p>

            <fieldset className={formStyles.group}>
                <legend className={formStyles.legend}>Diary counter</legend>
                <p className={formStyles.hint}>Calories always show. Also show:</p>
                {MACRO_SWITCHES.map(([key, label]) => (
                    // The whole row is the label, so tapping anywhere on it ticks the box
                    <label key={key} className={styles.switchRow}>
                        <input
                            type="checkbox"
                            className={styles.checkbox}
                            checked={settings[key]}
                            onChange={(e) => updateSettings({ [key]: e.target.checked })}
                        />
                        {label}
                    </label>
                ))}
            </fieldset>

            <fieldset className={formStyles.group}>
                <legend className={formStyles.legend}>Weight unit</legend>
                <p className={formStyles.hint}>
                    Switch any time. Old weights are converted for display; what you typed is never changed.
                </p>
                {/* Two buttons side by side; the chosen one is highlighted.
                    aria-pressed tells screen readers which one is on. */}
                <div className={styles.segmented}>
                    {WEIGHT_UNITS.map((unit) => (
                        <button
                            key={unit}
                            type="button"
                            className={`${styles.segment} ${settings.weightUnit === unit ? styles.segmentOn : ''}`}
                            onClick={() => updateSettings({ weightUnit: unit })}
                            aria-pressed={settings.weightUnit === unit}
                        >
                            {unit}
                        </button>
                    ))}
                </div>
            </fieldset>
        </div>
    );
};

export default Settings;
