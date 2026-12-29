import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';

import Loading from '../components/Loading';
import OnlineLink from '../components/OnlineLink';
import ShareButton from '../components/ShareButton';
import ListTools from '../components/ListTools';
import FavoriteStar from '../components/FavoriteStar';
import useCachedFetch from '../utils/useCachedFetch';
import { recipeTotals, perPortion, indexById, formatKcal, formatGrams } from '../utils/macros';
import { matchesSearch, sortItems, favoritesFirst } from '../utils/sortList';
import useFavoriteToggle from '../utils/useFavoriteToggle';

// Page layout (heading, "+ New", cards, empty/error messages) is shared with My Ingredients
import pageStyles from '../styles/Ingredients.module.css';
import shareStyles from '../styles/Share.module.css';

// The macro text on a card, e.g. "412 kcal · 31.5 g protein".
// With portions set, it shows ONE portion instead: "206 kcal · 15.8 g protein per burrito".
const cardMacros = (recipe, ingredientsById) => {
    const { totals } = recipeTotals(recipe.lines, ingredientsById);
    const onePortion = recipe.portions ? perPortion(totals, recipe.portions.count) : null;
    const shown = onePortion || totals;
    const text = `${formatKcal(shown.calories)} · ${formatGrams(shown.protein)} protein`;
    return onePortion ? `${text} per ${recipe.portions.name}` : text;
};

// "My Recipes": the logged-in user's recipes. Favourites (★) are pinned to the top;
// the rest follow the sort chosen in the dropdown.
// Handles the four list states: loading, error, empty, results (plus "nothing matches the search").
const MyRecipes = () => {
    // Hooks first, before any early return
    const { user } = useAuth();
    const { settings, updateSettings } = useSettings();
    const [search, setSearch] = useState('');
    // Saved copy first (works offline), then the latest (see utils/useCachedFetch.js).
    // The server sends the recipes AND the ingredients they use, so the totals can be calculated here.
    const { data, error, updateData } = useCachedFetch('/api/recipes');
    const recipes = data ? data.recipes : null; // null = still loading
    const ingredientsById = data ? indexById(data.ingredients) : {};
    // Tap ☆ / ★ (see utils/useFavoriteToggle.js)
    const toggleFavorite = useFavoriteToggle({ apiPath: '/api/recipes', listKey: 'recipes', updateData });

    if (!user) {
        return (
            <p className={pageStyles.prompt}>
                <Link to="/login">Log in</Link> to see your recipes.
            </p>
        );
    }

    // What's shown: only the ones matching the search, in the chosen order, favourites on top
    const shown = recipes
        ? favoritesFirst(sortItems(recipes.filter((recipe) => matchesSearch(recipe.name, search)), settings.recipeSort))
        : [];

    return (
        <div className={pageStyles.page}>
            <div className={pageStyles.header}>
                <h2 className={pageStyles.heading}>My Recipes</h2>
                <div className={shareStyles.headerButtons}>
                    {recipes && recipes.length > 0 && <ShareButton startTab="recipes" />}
                    <OnlineLink
                        to="/recipes/new"
                        className={pageStyles.newBtn}
                        offlineMessage="Making a recipe needs a connection."
                    >
                        + New
                    </OnlineLink>
                </div>
            </div>

            {/* 1. Error */}
            {error && <p className={pageStyles.errorBox} role="alert">{error}</p>}

            {/* 2. Loading */}
            {!error && recipes === null && <Loading message="Loading your recipes..." />}

            {/* 3. Empty */}
            {!error && recipes && recipes.length === 0 && (
                <p className={pageStyles.empty}>
                    No recipes yet.<br />
                    Build one from your foods and the totals are worked out for you.
                </p>
            )}

            {/* 4. Results: search + sort, then the cards.
                   A card opens the recipe page (view + adjust); editing is a button there. */}
            {!error && recipes && recipes.length > 0 && (
                <>
                    <ListTools
                        what="recipes"
                        search={search}
                        onSearch={setSearch}
                        sortBy={settings.recipeSort}
                        onSort={(value) => updateSettings({ recipeSort: value })}
                    />

                    {/* Recipes exist, but none match the search */}
                    {shown.length === 0 && (
                        <p className={pageStyles.empty}>No recipes match "{search.trim()}".</p>
                    )}

                    <ul className={pageStyles.list}>
                        {shown.map((recipe) => (
                            // position: relative (.starredItem) so the star can sit on top of the card
                            <li key={recipe._id} className={pageStyles.starredItem}>
                                <Link
                                    to={`/recipes/${recipe._id}`}
                                    className={`${pageStyles.card} ${pageStyles.cardWithPhoto} ${pageStyles.cardWithStar}`}
                                >
                                    {recipe.imageUrl && (
                                        // alt="" because the recipe name right next to it already says what it is
                                        <img src={recipe.imageUrl} alt="" className={pageStyles.thumb} />
                                    )}
                                    <div className={pageStyles.cardText}>
                                        <p className={`${pageStyles.name} ${pageStyles.recipeName}`}>{recipe.name}</p>
                                        <p className={pageStyles.macros}>{cardMacros(recipe, ingredientsById)}</p>
                                        <p className={pageStyles.serving}>
                                            {recipe.lines.length} ingredient{recipe.lines.length === 1 ? '' : 's'}
                                            {recipe.portions && ` · makes ${recipe.portions.count}`}
                                        </p>
                                    </div>
                                </Link>
                                {/* ☆ / ★, placed over the card's right side (see FavoriteStar.js) */}
                                <FavoriteStar item={recipe} onToggle={toggleFavorite} />
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
};

export default MyRecipes;
