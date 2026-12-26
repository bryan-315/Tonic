import Icon from './Icon';
import { lineMacros, formatKcal } from '../utils/macros';
import { numberOrNaN } from '../utils/numberText';

// Inputs and the ✕ button share the form look
import formStyles from '../styles/IngredientForm.module.css';
import styles from '../styles/RecipeLines.module.css';

// The list of ingredient lines in a recipe. Each line shows:
//   name + its kcal (+ a ✕ button if lines can be removed)
//   amount box + unit dropdown
//
// Shared by the recipe FORM (lines can be removed) and the recipe PAGE (they can't,
// but they're highlighted when changed). Sharing it means both behave exactly the same.
//
// Props:
//   lines:           [{ key, ingredientId, amount: "30" (text), unit: "g" }]
//   ingredientsById: { id: ingredient } (see indexById in macros.js)
//   onLineChange(key, field, value): field is "amount" or "unit"
//   onRemoveLine(key): optional. Only when given is the ✕ button shown
//   isChanged(line, index): optional. true = highlight the line (recipe page)
const RecipeLines = ({ lines, ingredientsById, onLineChange, onRemoveLine, isChanged }) => (
    <ul className={styles.lines}>
        {lines.map((line, index) => {
            const ing = ingredientsById[line.ingredientId];
            // Three cases:
            // - normal ingredient
            // - "kept" ingredient (deleted: true): its macros still count, shown greyed with its name
            // - undefined: really deleted before "keep" existed, so its macros are gone
            const name = !ing ? '(deleted ingredient)' : ing.deleted ? `${ing.name} (deleted)` : ing.name;
            const greyed = !ing || ing.deleted;
            const macros = lineMacros(ing, numberOrNaN(line.amount), line.unit);
            const units = ing ? ing.serving.map((row) => row.unit) : [];
            // A unit removed from the ingredient after it was used: keep it visible
            // in the dropdown so the line doesn't silently change. Saving the form will
            // show the server's "doesn't have the unit" message.
            const unitMissing = !units.includes(line.unit);
            const changed = isChanged ? isChanged(line, index) : false;

            return (
                <li key={line.key} className={changed ? `${styles.line} ${styles.changed}` : styles.line}>
                    <div className={styles.lineTop}>
                        <span className={greyed ? styles.lineNameDeleted : styles.lineName}>
                            {name}
                        </span>
                        {/* kcal for this line, or a dash while the amount isn't a number */}
                        <span className={styles.lineKcal}>
                            {macros ? formatKcal(macros.calories) : '–'}
                        </span>
                        {onRemoveLine && (
                            <button
                                type="button"
                                className={formStyles.removeBtn}
                                onClick={() => onRemoveLine(line.key)}
                                aria-label={`Remove line ${index + 1} (${name})`}
                            >
                                <Icon name="close" />
                            </button>
                        )}
                    </div>
                    <div className={styles.lineInputs}>
                        <input
                            className={`${formStyles.input} ${styles.amountInput}`}
                            type="text"
                            inputMode="decimal"
                            value={line.amount}
                            onChange={(e) => onLineChange(line.key, 'amount', e.target.value)}
                            aria-label={`Amount of ${name}`}
                        />
                        {/* Only this ingredient's own units can be picked.
                            Changing the unit does NOT convert the amount (decided 2026-11-21):
                            "1 scoop" switched to g becomes "1 g", and the totals jump so you notice. */}
                        <select
                            className={`${formStyles.input} ${styles.unitSelect}`}
                            value={line.unit}
                            onChange={(e) => onLineChange(line.key, 'unit', e.target.value)}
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
);

export default RecipeLines;
