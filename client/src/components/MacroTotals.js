import { formatKcal, formatGrams } from '../utils/macros';
import { useSettings } from '../contexts/SettingsContext';

import styles from '../styles/MacroTotals.module.css';

// A box showing one set of macros: calories big, then protein / carbs / fat.
// Used by the recipe form, the recipe page and the diary's meal form.
//   <MacroTotals title="Whole recipe" macros={{ calories: 412, protein: 31.5, carbs: 40, fiber: 6, fat: 9 }} />
// Numbers are rounded only here, for display (see macros.js).
// Fiber shows small under Carbs (it's part of them), only when it's switched on in Settings.
const MacroTotals = ({ title, macros }) => {
    const { settings } = useSettings();

    return (
        <div className={styles.box}>
            {title && <p className={styles.title}>{title}</p>}
            <p className={styles.kcal}>{formatKcal(macros.calories)}</p>
            {/* <dl> = "description list": pairs of a name (dt) and its value (dd) */}
            <dl className={styles.grid}>
                <div>
                    <dt>Protein</dt>
                    <dd>{formatGrams(macros.protein)}</dd>
                </div>
                <div>
                    <dt>Carbs</dt>
                    <dd>{formatGrams(macros.carbs)}</dd>
                    {settings.showFiber && (
                        // ?? 0: totals made from old data may have no fiber
                        <dd className={styles.fiber}>{formatGrams(macros.fiber ?? 0)} fiber</dd>
                    )}
                </div>
                <div>
                    <dt>Fat</dt>
                    <dd>{formatGrams(macros.fat)}</dd>
                </div>
            </dl>
        </div>
    );
};

export default MacroTotals;
