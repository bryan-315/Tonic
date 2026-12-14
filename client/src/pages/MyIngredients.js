import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';

import Loading from '../components/Loading';
import OnlineLink from '../components/OnlineLink';
import ListTools from '../components/ListTools';
import useCachedFetch from '../utils/useCachedFetch';
import { useServerReachable } from '../utils/connection';
import { servingText, macrosText } from '../utils/ingredientText';
import { matchesSearch, sortItems, favoritesFirst } from '../utils/sortList';

import styles from '../styles/Ingredients.module.css';

// "My Ingredients": the logged-in user's saved ingredients.
// Favourites (★) are pinned to the top; the rest follow the sort chosen in the dropdown.
// Handles the four list states: loading, error, empty, results (plus "nothing matches the search").
const MyIngredients = () => {
    // Hooks first, before any early return
    const { user, authFetch } = useAuth();
    const { settings, updateSettings } = useSettings();
    const online = useServerReachable();
    const [search, setSearch] = useState('');
    // Shows the copy saved on the phone first (works offline), then the latest from the server.
    // See utils/useCachedFetch.js. (Logged out, it loads nothing.)
    const { data, error, updateData } = useCachedFetch('/api/ingredients');
    const ingredients = data ? data.ingredients : null; // null = still loading

    // Change one ingredient's star in the list on screen (and in the copy saved on the phone)
    const setStar = (id, favorite) => {
        updateData((current) => ({
            ...current,
            ingredients: current.ingredients.map((ing) => (ing._id === id ? { ...ing, favorite } : ing)),
        }));
    };

    // Tap ☆ / ★. The star changes right away ("optimistic"), THEN the server is told.
    // If the server says no, the star goes back and a message says why.
    // Needs a connection, like creating and editing (the favourite is saved on the server,
    // so every device sees it).
    const toggleFavorite = async (ingredient) => {
        if (!online) {
            toast('Pinning a favourite needs a connection.', { id: 'needs-connection', icon: '📴' });
            return;
        }
        const favorite = !ingredient.favorite;
        setStar(ingredient._id, favorite);
        try {
            const res = await authFetch(`/api/ingredients/${ingredient._id}/favorite`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ favorite }),
            });
            const answer = await res.json();
            if (!res.ok) throw new Error(answer.message || 'Could not save the favourite.');
        } catch (err) {
            setStar(ingredient._id, !favorite); // put it back
            toast.error(err.message);
        }
    };

    if (!user) {
        return (
            <p className={styles.prompt}>
                <Link to="/login">Log in</Link> to see your ingredients.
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
                <h2 className={styles.heading}>My Ingredients</h2>
                <OnlineLink
                    to="/ingredients/new"
                    className={styles.newBtn}
                    offlineMessage="Adding an ingredient needs a connection."
                >
                    + New
                </OnlineLink>
            </div>

            {/* 1. Error */}
            {error && <p className={styles.errorBox} role="alert">{error}</p>}

            {/* 2. Loading */}
            {!error && ingredients === null && <Loading message="Loading your ingredients..." />}

            {/* 3. Empty */}
            {!error && ingredients && ingredients.length === 0 && (
                <p className={styles.empty}>
                    No ingredients yet.<br />
                    Add the things you eat often, like oats, eggs or your protein powder.
                </p>
            )}

            {/* 4. Results: search + sort, then the cards. Each card opens the edit page. */}
            {!error && ingredients && ingredients.length > 0 && (
                <>
                    <ListTools
                        what="ingredients"
                        search={search}
                        onSearch={setSearch}
                        sortBy={settings.ingredientSort}
                        onSort={(value) => updateSettings({ ingredientSort: value })}
                    />

                    {/* Ingredients exist, but none match the search */}
                    {shown.length === 0 && (
                        <p className={styles.empty}>No ingredients match "{search.trim()}".</p>
                    )}

                    <ul className={styles.list}>
                        {shown.map((ingredient) => (
                            // position: relative (in the CSS) so the star can sit on top of the card
                            <li key={ingredient._id} className={styles.starredItem}>
                                <Link
                                    to={`/ingredients/${ingredient._id}/edit`}
                                    className={`${styles.card} ${styles.cardWithPhoto} ${styles.cardWithStar}`}
                                >
                                    {ingredient.imageUrl && (
                                        // alt="" because the name right next to it already says what it is
                                        <img src={ingredient.imageUrl} alt="" className={styles.thumb} />
                                    )}
                                    <div className={styles.cardText}>
                                        <p className={styles.name}>{ingredient.name}</p>
                                        <p className={styles.serving}>{servingText(ingredient.serving)}</p>
                                        <p className={styles.macros}>{macrosText(ingredient)}</p>
                                    </div>
                                </Link>
                                {/* The star is NOT inside the link (a button inside a link is invalid
                                    HTML, and tapping it would also open the edit page). It's placed
                                    over the card's right side with CSS instead. */}
                                <button
                                    type="button"
                                    className={`${styles.starBtn} ${ingredient.favorite ? styles.starOn : ''}`}
                                    onClick={() => toggleFavorite(ingredient)}
                                    aria-pressed={ingredient.favorite === true}
                                    aria-label={ingredient.favorite
                                        ? `Unpin ${ingredient.name} from the top`
                                        : `Pin ${ingredient.name} to the top`}
                                >
                                    {ingredient.favorite ? '★' : '☆'}
                                </button>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
};

export default MyIngredients;
