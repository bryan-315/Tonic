import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';

import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import Loading from '../components/Loading';
import ShareChoices from '../components/ShareChoices';
import { fetchTracked } from '../utils/connection';
import { formatNumber, macrosText, servingText } from '../utils/ingredientText';
import { formatGrams, formatKcal, perPortion, recipeTotals } from '../utils/macros';
import { contentsText } from '../utils/share';

import pageStyles from '../styles/Ingredients.module.css';
import styles from '../styles/Share.module.css';

// /share/:code: what someone sees when they open a shared link.
// Looking needs no account. "Add to my Tonic" copies everything into theirs.
//
// Three steps on one page:
//   1. look:    what's in the link
//   2. choose:  only if they have different foods or recipes with the same names (ShareChoices.js)
//   3. done:    what was added
const SharedPage = () => {
    // Hooks first, before any early return
    const { code } = useParams();
    const { pathname } = useLocation();
    const { user, authFetch } = useAuth();
    const [share, setShare] = useState(null);         // null = still loading
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);        // "Try again" adds 1, which loads again
    const [conflicts, setConflicts] = useState(null); // what they must choose about (step 2)
    const [result, setResult] = useState(null);       // what was added (step 3)
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        // If the page closes before the answer arrives, ignore the answer
        let cancelled = false;
        setShare(null);
        setError('');
        const load = async () => {
            try {
                // fetchTracked, not authFetch: this works without an account
                const res = await fetchTracked(`/api/shares/${encodeURIComponent(code)}`);
                const data = await res.json();
                if (!res.ok) throw new Error(data.message || 'Something went wrong.');
                if (!cancelled) setShare(data.share);
            } catch (err) {
                if (!cancelled) setError(err.message);
            }
        };
        load();
        return () => {
            cancelled = true;
        };
    }, [code, attempt]);

    // choices: nothing the first time. If the server finds things to choose about, it answers
    // 409 without saving, and this runs again with the choices.
    const handleAdd = async (choices) => {
        setBusy(true);
        try {
            const res = await authFetch(`/api/shares/${encodeURIComponent(code)}/add`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ choices }),
            });
            const data = await res.json();
            if (res.status === 409) setConflicts(data.conflicts);
            else if (res.ok) setResult(data);
            // 401 = the login ran out: authFetch already said so
            else if (res.status !== 401) toast.error(data.message || 'Something went wrong.');
            if (res.status === 409 || res.ok) window.scrollTo(0, 0); // a new step starts at the top
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBusy(false);
        }
    };

    if (error) {
        return (
            <div className={pageStyles.page}>
                <p className={pageStyles.errorBox} role="alert">{error}</p>
                <button type="button" className={styles.outlineBtn} onClick={() => setAttempt((n) => n + 1)}>
                    Try again
                </button>
            </div>
        );
    }
    if (!share) return <Loading message="Opening the link..." />;

    // ---------- Step 3: done ----------
    if (result) {
        const { added, recipe } = result;
        const nothingNew = added.recipes === 0 && added.foods === 0;
        return (
            <div className={pageStyles.page}>
                <h2 className={pageStyles.heading}>{nothingNew ? 'Nothing new to add' : 'Added!'}</h2>
                <p>
                    {nothingNew
                        ? 'You already have everything you chose from this link.'
                        : `New in your Tonic: ${contentsText(added.recipes, added.foods)}.`}
                </p>
                <div className={styles.nextLinks}>
                    {recipe && <Link className={styles.outlineLink} to={`/recipes/${recipe._id}`}>Open {recipe.name}</Link>}
                    {!recipe && share.recipes.length > 0 && <Link className={styles.outlineLink} to="/recipes">My Recipes</Link>}
                    <Link className={styles.outlineLink} to="/foods">My Foods</Link>
                </div>
            </div>
        );
    }

    // ---------- Step 2: choose ----------
    if (conflicts && user) {
        return (
            <ShareChoices
                // A new list of questions = start over with fresh answers
                key={JSON.stringify(conflicts)}
                conflicts={conflicts}
                sharedBy={share.sharedBy}
                busy={busy}
                onAdd={handleAdd}
                onBack={() => setConflicts(null)}
            />
        );
    }

    // ---------- Step 1: look ----------
    const { recipes, foods, sharedBy } = share;
    const isMine = Boolean(user) && user.username === sharedBy;
    // After logging in or signing up, come back here (see Login.js and Signup.js)
    const comeBack = { from: pathname };

    return (
        <div className={pageStyles.page}>
            <h2 className={`${pageStyles.heading} ${styles.wrap}`}>
                {isMine ? 'Your shared link' : `${sharedBy} shared this with you`}
            </h2>
            <p className={styles.small}>
                {isMine
                    ? 'This is what people see when they open it.'
                    : 'You get your own copy, so you can change it as you like.'}
            </p>

            {recipes.length > 0 && (
                <section className="recipe-colors">
                    <h3 className={styles.listTitle}>{contentsText(recipes.length, 0)}</h3>
                    <ul className={pageStyles.list}>
                        {/* The key is the position: shared recipes have no ID, and the list never changes */}
                        {recipes.map((recipe, index) => (
                            <SharedRecipe key={index} recipe={recipe} foods={foods} />
                        ))}
                    </ul>
                </section>
            )}
            {foods.length > 0 && (
                <section>
                    <h3 className={styles.listTitle}>{contentsText(0, foods.length)}</h3>
                    <ul className={pageStyles.list}>
                        {foods.map((food, index) => <SharedFood key={index} food={food} />)}
                    </ul>
                </section>
            )}

            {/* Stays at the bottom of the screen, so a long list doesn't hide it */}
            {!isMine && (
                <div className={styles.addBar}>
                    {user ? (
                        <button type="button" className={styles.mainBtn} onClick={() => handleAdd()} disabled={busy}>
                            {busy ? 'Adding…' : 'Add to my Tonic'}
                        </button>
                    ) : (
                        <>
                            <Link className={styles.mainBtn} to="/signup" state={comeBack}>Create an account to add</Link>
                            <Link className={styles.outlineLink} to="/login" state={comeBack}>Log in</Link>
                        </>
                    )}
                </div>
            )}
        </div>
    );
};

// A recipe card. Tap it to see the ingredients and notes.
// <details> is built into the browser: it opens and closes by itself, no useState needed.
const SharedRecipe = ({ recipe, foods }) => {
    // In a share, a line points to a food by its POSITION in the list, and foods[0] is the first
    // food. So the list itself works as the "find a food by ID" lookup the macro math asks for.
    const lines = recipe.lines.map((line) => ({ ...line, ingredientId: line.food }));
    const { totals } = recipeTotals(lines, foods);
    const portion = recipe.portions ? perPortion(totals, recipe.portions.count) : null;
    const shown = portion || totals;

    return (
        <li>
            <details className={`${pageStyles.card} ${styles.recipeCard}`}>
                <summary className={styles.recipeSummary}>
                    <span className={`${pageStyles.name} ${pageStyles.recipeName}`}>{recipe.name}</span>
                    <span className={pageStyles.macros}>
                        {formatKcal(shown.calories)} · {formatGrams(shown.protein)} protein
                        {portion && ` per ${recipe.portions.name}`}
                    </span>
                    <span className={pageStyles.serving}>Tap to see the ingredients</span>
                </summary>
                <ul className={styles.lines}>
                    {recipe.lines.map((line, index) => (
                        <li key={index}>{formatNumber(line.amount)} {line.unit} {foods[line.food].name}</li>
                    ))}
                </ul>
                {recipe.description && <p className={styles.notes}>{recipe.description}</p>}
            </details>
        </li>
    );
};

const SharedFood = ({ food }) => {
    const { settings } = useSettings();
    return (
        <li className={pageStyles.card}>
            <p className={pageStyles.name}>{food.name}</p>
            <p className={pageStyles.serving}>{servingText(food.serving)}</p>
            <p className={pageStyles.macros}>{macrosText(food, settings.showFiber)}</p>
        </li>
    );
};

export default SharedPage;
