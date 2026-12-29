import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

import Icon from '../components/Icon';
import Loading from '../components/Loading';
import OnlineLink from '../components/OnlineLink';
import ShareButton from '../components/ShareButton';
import useCachedFetch from '../utils/useCachedFetch';
import MacroTotals from '../components/MacroTotals';
import RecipeLines from '../components/RecipeLines';
import {
    recipeToForm,
    textLinesTotals,
    isValidPortions,
    MIN_PORTIONS,
    MAX_PORTIONS,
} from '../components/RecipeForm';
import { numberOrNaN } from '../utils/numberText';
import { perPortion, indexById } from '../utils/macros';

import pageStyles from '../styles/Ingredients.module.css';   // page width, header, error box
import formStyles from '../styles/IngredientForm.module.css'; // inputs, labels, hints
import recipeFormStyles from '../styles/RecipeForm.module.css'; // the totals boxes
import shareStyles from '../styles/Share.module.css';
import styles from '../styles/RecipePage.module.css';

// The part of a recipe you can play with on this page: the lines (amount + unit)
// and the portion count, as TEXT (like a form). Built from the saved recipe,
// and built again from it when you press Reset.
const toAdjustable = (recipe) => {
    const form = recipeToForm(recipe);
    return { lines: form.lines, portionsCount: form.portionsCount };
};

// The recipe page: view a recipe, and adjust it for today without saving.
// "Made 5 burritos instead of 6, with 400 g chicken instead of 500" -> new totals instantly.
// Nothing here is ever sent to the server. The Edit button is for permanent changes.
const RecipePage = () => {
    // Hooks first, before any early return
    const { id } = useParams();
    const { user } = useAuth();

    // Saved copy first (works offline), then the latest (see utils/useCachedFetch.js).
    // The server sends the recipe AND the ingredients it uses, for the math.
    const { data, error } = useCachedFetch(`/api/recipes/${id}`);
    const recipe = data ? data.recipe : null;              // the SAVED recipe (null = loading)
    const ingredientsById = data ? indexById(data.ingredients) : {};

    // What's in the boxes right now, plus which version of the recipe they started from:
    // { version: "<id> <updatedAt>", lines, portionsCount }
    const [adjusted, setAdjusted] = useState(null);

    // Fill the boxes when the recipe arrives, and again if a NEWER version arrives
    // (the saved copy shows first, then the server's answer, which may be newer).
    // This sets state while rendering, which React allows for exactly this case
    // ("adjust state when a prop changes"): React re-renders straight away with the new value.
    // Comparing versions means the fresh-but-identical answer doesn't wipe what you typed.
    const version = recipe ? `${recipe._id} ${recipe.updatedAt}` : null;
    if (recipe && (!adjusted || adjusted.version !== version)) {
        setAdjusted({ version, ...toAdjustable(recipe) });
    }

    if (!user) {
        return (
            <p className={pageStyles.prompt}>
                <Link to="/login">Log in</Link> to see your recipes.
            </p>
        );
    }

    if (error) {
        return (
            <div className={pageStyles.page}>
                <p className={pageStyles.errorBox} role="alert">{error}</p>
                <p className={pageStyles.prompt}><Link to="/recipes">Back to my recipes</Link></p>
            </div>
        );
    }

    if (!recipe || !adjusted) {
        return <Loading message="Loading recipe..." />;
    }

    // --- Has anything been changed? (compare the boxes with the saved recipe) ---

    // Compare NUMBERS, not text, so typing "500.0" over "500" doesn't count as a change.
    // A box that isn't a number (NaN) never equals anything, so it counts as changed.
    const isLineChanged = (line, index) => {
        const saved = recipe.lines[index];
        return numberOrNaN(line.amount) !== saved.amount || line.unit !== saved.unit;
    };

    // Blank box = no portions (null), like a recipe saved without portions
    const savedCount = recipe.portions ? recipe.portions.count : null;
    const typedCount = adjusted.portionsCount.trim() === '' ? null : numberOrNaN(adjusted.portionsCount);
    const portionsChanged = typedCount !== savedCount;

    const anyChanged = portionsChanged || adjusted.lines.some(isLineChanged);

    // --- Totals, recalculated on every keystroke ---

    const { totals, skipped } = textLinesTotals(adjusted.lines, ingredientsById);
    const portionsOk = isValidPortions(adjusted.portionsCount);
    const portion = portionsOk ? perPortion(totals, typedCount) : null;
    const portionName = recipe.portions ? recipe.portions.name : 'portion';
    // "Makes [6] portions" or, with a custom name, "Makes [6] × burrito"
    // (× avoids guessing plurals: "burrito" -> "burritos" is easy, "glass" or "slice of pie" aren't)
    const portionWord = portionName === 'portion' ? 'portions' : `× ${portionName}`;

    // --- Changing the boxes (only this page's state, never saved) ---

    const handleLineChange = (key, field, value) => {
        setAdjusted((prev) => ({
            ...prev,
            lines: prev.lines.map((line) => (line.key === key ? { ...line, [field]: value } : line)),
        }));
    };

    const handlePortionsChange = (e) => {
        const { value } = e.target;
        setAdjusted((prev) => ({ ...prev, portionsCount: value }));
    };

    // Back to the saved recipe
    const handleReset = () => setAdjusted({ version, ...toAdjustable(recipe) });

    return (
        <div className={pageStyles.page}>
            <Link to="/recipes" className={styles.back}><Icon name="back" /> My Recipes</Link>

            {recipe.imageUrl && (
                <img src={recipe.imageUrl} alt={recipe.name} className={styles.photo} />
            )}

            <div className={pageStyles.header}>
                <h2 className={pageStyles.heading}>{recipe.name}</h2>
                <div className={shareStyles.headerButtons}>
                    <ShareButton
                        recipe={recipe}
                        note={anyChanged ? 'This shares your saved recipe, without today\'s changes.' : ''}
                    />
                    {/* Permanent changes happen on the edit page, which starts from the SAVED recipe */}
                    <OnlineLink
                        to={`/recipes/${id}/edit`}
                        className={pageStyles.newBtn}
                        offlineMessage="Editing a recipe needs a connection. Adjusting it below still works."
                    >
                        Edit
                    </OnlineLink>
                </div>
            </div>

            {/* Totals: whole recipe, plus one portion when the portion count is valid */}
            <section className={recipeFormStyles.totals} aria-label="Totals">
                <div className={recipeFormStyles.totalsRow}>
                    <MacroTotals title="Whole recipe" macros={totals} />
                    {portion && <MacroTotals title={`Per ${portionName}`} macros={portion} />}
                </div>
                {skipped > 0 && (
                    <p className={recipeFormStyles.skipped}>
                        {skipped === 1 ? '1 line isn\'t' : `${skipped} lines aren't`} counted: check the amount.
                    </p>
                )}
            </section>

            {/* Adjust for today */}
            <section className={styles.section}>
                <div className={styles.sectionHeader}>
                    <h3 className={styles.sectionTitle}>Adjust for today</h3>
                    {/* Reset only appears when there's something to undo */}
                    {anyChanged && (
                        <button type="button" className={styles.resetBtn} onClick={handleReset}>
                            Reset
                        </button>
                    )}
                </div>
                <p className={formStyles.hint}>
                    {anyChanged
                        ? 'These changes aren\'t saved. Reset goes back to your recipe.'
                        : 'Change amounts or portions to see new totals. Nothing here is saved.'}
                </p>

                <label className={styles.portions}>
                    <span className={formStyles.label}>Makes</span>
                    <input
                        className={portionsChanged
                            ? `${formStyles.input} ${styles.portionsInput} ${styles.inputChanged}`
                            : `${formStyles.input} ${styles.portionsInput}`}
                        type="text"
                        inputMode="numeric"
                        value={adjusted.portionsCount}
                        onChange={handlePortionsChange}
                        placeholder="1"
                    />
                    <span className={formStyles.label}>{portionWord}</span>
                </label>
                {adjusted.portionsCount.trim() !== '' && !portionsOk && (
                    <p className={recipeFormStyles.skipped}>
                        Portions: a whole number from {MIN_PORTIONS} to {MAX_PORTIONS}.
                    </p>
                )}

                {/* h4: it's a heading INSIDE the "Adjust for today" section (an h3) */}
                <h4 className={styles.linesTitle}>Ingredients</h4>
                {/* A recipe can be left empty when its last ingredient is deleted (step 4d) */}
                {adjusted.lines.length === 0 && (
                    <p className={formStyles.hint}>No ingredients yet. Add some with Edit.</p>
                )}
                <RecipeLines
                    lines={adjusted.lines}
                    ingredientsById={ingredientsById}
                    onLineChange={handleLineChange}
                    isChanged={isLineChanged}
                />
            </section>

            {/* Notes: shown as typed, line breaks kept (see .description in the CSS) */}
            {recipe.description && (
                <section className={styles.section}>
                    <h3 className={styles.sectionTitle}>Notes</h3>
                    <p className={styles.description}>{recipe.description}</p>
                </section>
            )}
        </div>
    );
};

export default RecipePage;
