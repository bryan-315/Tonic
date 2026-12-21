import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';

import Loading from '../components/Loading';
import OnlineLink from '../components/OnlineLink';
import ListTools from '../components/ListTools';
import FavoriteStar from '../components/FavoriteStar';
import useCachedFetch from '../utils/useCachedFetch';
import useFavoriteToggle from '../utils/useFavoriteToggle';
import { servingText, macrosText } from '../utils/ingredientText';
import { matchesSearch, sortItems, favoritesFirst } from '../utils/sortList';

import styles from '../styles/Ingredients.module.css';

// "My Foods" (called ingredients in the code): the logged-in user's saved foods.
// Favourites (★) are pinned to the top; the rest follow the sort chosen in the dropdown.
// Handles the four list states: loading, error, empty, results (plus "nothing matches the search").
const MyIngredients = () => {
    // Hooks first, before any early return
    const { user } = useAuth();
    const { settings, updateSettings } = useSettings();
    const [search, setSearch] = useState('');
    // Shows the copy saved on the phone first (works offline), then the latest from the server.
    // See utils/useCachedFetch.js. (Logged out, it loads nothing.)
    const { data, error, updateData } = useCachedFetch('/api/ingredients');
    const ingredients = data ? data.ingredients : null; // null = still loading
    // Tap ☆ / ★ (see utils/useFavoriteToggle.js)
    const toggleFavorite = useFavoriteToggle({ apiPath: '/api/ingredients', listKey: 'ingredients', updateData });

    if (!user) {
        return (
            <p className={styles.prompt}>
                <Link to="/login">Log in</Link> to see your foods.
            </p>
        );
    }

    // What's shown: only the ones matching the search, sorted, favourites on top
    const shown = ingredients
        ? favoritesFirst(sortItems(ingredients.filter((ing) => matchesSearch(ing.name, search)), settings.ingredientSort))
        : [];

    return (
        <div className={styles.page}>
            <div className={styles.header}>
                <h2 className={styles.heading}>My Foods</h2>
                <OnlineLink
                    to="/foods/new"
                    className={styles.newBtn}
                    offlineMessage="Adding a food needs a connection."
                >
                    + New
                </OnlineLink>
            </div>

            {/* 1. Error */}
            {error && <p className={styles.errorBox} role="alert">{error}</p>}

            {/* 2. Loading */}
            {!error && ingredients === null && <Loading message="Loading your foods..." />}

            {/* 3. Empty */}
            {!error && ingredients && ingredients.length === 0 && (
                <p className={styles.empty}>
                    No foods yet.<br />
                    Add the things you eat often, like oats, eggs, your protein powder or a pizza slice.
                </p>
            )}

            {/* 4. Results: search + sort, then the cards. Each card opens the edit page. */}
            {!error && ingredients && ingredients.length > 0 && (
                <>
                    <ListTools
                        what="foods"
                        search={search}
                        onSearch={setSearch}
                        sortBy={settings.ingredientSort}
                        onSort={(value) => updateSettings({ ingredientSort: value })}
                    />

                    {/* Ingredients exist, but none match the search */}
                    {shown.length === 0 && (
                        <p className={styles.empty}>No foods match "{search.trim()}".</p>
                    )}

                    <ul className={styles.list}>
                        {shown.map((ingredient) => (
                            // position: relative (in the CSS) so the star can sit on top of the card
                            <li key={ingredient._id} className={styles.starredItem}>
                                <Link
                                    to={`/foods/${ingredient._id}/edit`}
                                    className={`${styles.card} ${styles.cardWithPhoto} ${styles.cardWithStar}`}
                                >
                                    {ingredient.imageUrl && (
                                        // alt="" because the name right next to it already says what it is
                                        <img src={ingredient.imageUrl} alt="" className={styles.thumb} />
                                    )}
                                    <div className={styles.cardText}>
                                        <p className={styles.name}>{ingredient.name}</p>
                                        <p className={styles.serving}>{servingText(ingredient.serving)}</p>
                                        <p className={styles.macros}>{macrosText(ingredient, settings.showFiber)}</p>
                                    </div>
                                </Link>
                                {/* ☆ / ★, placed over the card's right side (see FavoriteStar.js) */}
                                <FavoriteStar item={ingredient} onToggle={toggleFavorite} />
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
};

export default MyIngredients;
