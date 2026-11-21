import { formatKcal, formatGrams } from '../utils/macros';

import styles from '../styles/MacroTotals.module.css';

// A box showing one set of macros: calories big, then protein / carbs / fat.
// Used by the recipe form now, and the recipe page + diary later.
//   <MacroTotals title="Whole recipe" macros={{ calories: 412, protein: 31.5, carbs: 40, fat: 9 }} />
// Numbers are rounded only here, for display (see macros.js).
const MacroTotals = ({ title, macros }) => (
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
            </div>
            <div>
                <dt>Fat</dt>
                <dd>{formatGrams(macros.fat)}</dd>
            </div>
        </dl>
    </div>
);

export default MacroTotals;
