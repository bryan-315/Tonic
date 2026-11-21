import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

import Loading from '../components/Loading';
import { recipeTotals, perPortion, indexById, formatKcal, formatGrams } from '../utils/macros';

// Page layout (heading, "+ New", cards, empty/error messages) is shared with My Ingredients
import pageStyles from '../styles/Ingredients.module.css';

// The macro text on a card, e.g. "412 kcal · 31.5 g protein".
// With portions set, it shows ONE portion instead: "206 kcal · 15.8 g protein per burrito".
const cardMacros = (recipe, ingredientsById) => {
    const { totals } = recipeTotals(recipe.lines, ingredientsById);
    const onePortion = recipe.portions ? perPortion(totals, recipe.portions.count) : null;
    const shown = onePortion || totals;
    const text = `${formatKcal(shown.calories)} · ${formatGrams(shown.protein)} protein`;
    return onePortion ? `${text} per ${recipe.portions.name}` : text;
};

// "My Recipes": the logged-in user's recipes, A to Z.
// Handles the four list states: loading, error, empty, results.
const MyRecipes = () => {
    // Hooks first, before any early return
    const { user, authFetch } = useAuth();
    const [recipes, setRecipes] = useState(null); // null = still loading
    const [ingredientsById, setIngredientsById] = useState({});
    const [error, setError] = useState('');
    // Depend on the ID, not the whole user object (see MyIngredients.js for why)
    const userId = user?._id;

    useEffect(() => {
        if (!userId) return;

        const loadRecipes = async () => {
            setError('');
            try {
                const res = await authFetch('/api/recipes');
                const data = await res.json();
                if (!res.ok) throw new Error(data.message || 'Could not load your recipes.');
                // The server sends the recipes AND the ingredients they use,
                // so the totals can be calculated here
                setIngredientsById(indexById(data.ingredients));
                setRecipes(data.recipes);
            } catch (err) {
                setError(err.message === 'Failed to fetch'
                    ? 'Network error - is the server running?'
                    : err.message);
            }
        };
        loadRecipes();
    }, [userId, authFetch]);

    if (!user) {
        return (
            <p className={pageStyles.prompt}>
                <Link to="/login">Log in</Link> to see your recipes.
            </p>
        );
    }

    return (
        <div className={pageStyles.page}>
            <div className={pageStyles.header}>
                <h2 className={pageStyles.heading}>My Recipes</h2>
                <Link to="/recipes/new" className={pageStyles.newBtn}>+ New</Link>
            </div>

            {/* 1. Error */}
            {error && <p className={pageStyles.errorBox} role="alert">{error}</p>}

            {/* 2. Loading */}
            {!error && recipes === null && <Loading message="Loading your recipes..." />}

            {/* 3. Empty */}
            {!error && recipes && recipes.length === 0 && (
                <p className={pageStyles.empty}>
                    No recipes yet.<br />
                    Build one from your ingredients and the totals are worked out for you.
                </p>
            )}

            {/* 4. Results. For now a card opens the edit page; the recipe page comes in step 4c. */}
            {!error && recipes && recipes.length > 0 && (
                <ul className={pageStyles.list}>
                    {recipes.map((recipe) => (
                        <li key={recipe._id}>
                            <Link to={`/recipes/${recipe._id}/edit`} className={`${pageStyles.card} ${pageStyles.cardWithPhoto}`}>
                                {recipe.imageUrl && (
                                    // alt="" because the recipe name right next to it already says what it is
                                    <img src={recipe.imageUrl} alt="" className={pageStyles.thumb} />
                                )}
                                <div className={pageStyles.cardText}>
                                    <p className={pageStyles.name}>{recipe.name}</p>
                                    <p className={pageStyles.macros}>{cardMacros(recipe, ingredientsById)}</p>
                                    <p className={pageStyles.serving}>
                                        {recipe.lines.length} ingredient{recipe.lines.length === 1 ? '' : 's'}
                                        {recipe.portions && ` · makes ${recipe.portions.count}`}
                                    </p>
                                </div>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export default MyRecipes;
