import { useSettings } from '../contexts/SettingsContext';
import { WEIGHT_UNITS } from '../utils/weight';
import { THEMES } from '../themes';

import pageStyles from '../styles/Ingredients.module.css'; // page width, heading
import formStyles from '../styles/IngredientForm.module.css'; // boxes, hints
import styles from '../styles/Settings.module.css';

// The macros the counter can also show, with their setting names
const MACRO_SWITCHES = [
    ['showProtein', 'Protein'],
    ['showCarbs', 'Carbs'],
    ['showFat', 'Fat'],
];

// The theme buttons, built from themes.js: a theme added there shows up here by itself.
// Each gets a few colour dots as a preview.
const THEME_CHOICES = Object.entries(THEMES).map(([key, theme]) => ({
    key,
    name: theme.name,
    dots: [theme.colors.background, theme.colors.accent, theme.colors.diary],
}));

// Settings: how the app and the diary look. Changes apply right away; there's no Save button.
// They're saved on this device only (see SettingsContext.js).
const Settings = () => {
    const { settings, updateSettings } = useSettings();

    return (
        <div className={pageStyles.page}>
            <h2 className={pageStyles.heading}>Settings</h2>
            <p className={formStyles.hint}>Saved on this device. Changes apply right away.</p>

            <fieldset className={formStyles.group}>
                <legend className={formStyles.legend}>Theme</legend>
                {/* One big button per theme; the chosen one is highlighted.
                    aria-pressed tells screen readers which one is on. */}
                <div className={styles.themeList}>
                    {THEME_CHOICES.map((choice) => (
                        <button
                            key={choice.key}
                            type="button"
                            className={`${styles.themeChoice} ${settings.theme === choice.key ? styles.themeChoiceOn : ''}`}
                            onClick={() => updateSettings({ theme: choice.key })}
                            aria-pressed={settings.theme === choice.key}
                        >
                            {/* Colour preview dots. These are the theme's own colours, so they
                                come from themes.js rather than colors.css. */}
                            <span className={styles.dots} aria-hidden="true">
                                {choice.dots.map((color, i) => (
                                    <span key={i} className={styles.dot} style={{ backgroundColor: color }} />
                                ))}
                            </span>
                            {choice.name}
                        </button>
                    ))}
                </div>
            </fieldset>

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

            {/* Fiber is more than a counter switch: it also adds the Fiber boxes to the forms,
                so it gets its own section */}
            <fieldset className={formStyles.group}>
                <legend className={formStyles.legend}>Fiber</legend>
                <p className={formStyles.hint}>
                    Adds a Fiber box to foods and quick foods, and shows fiber (part of carbs) in
                    every total. Foods without fiber count as 0.
                </p>
                <label className={styles.switchRow}>
                    <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={settings.showFiber}
                        onChange={(e) => updateSettings({ showFiber: e.target.checked })}
                    />
                    Track fiber
                </label>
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
