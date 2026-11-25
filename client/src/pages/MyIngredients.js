import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

import Loading from '../components/Loading';
import OnlineLink from '../components/OnlineLink';
import useCachedFetch from '../utils/useCachedFetch';
import { servingText, macrosText } from '../utils/ingredientText';

import styles from '../styles/Ingredients.module.css';

// "My Ingredients": the logged-in user's saved ingredients, A to Z.
// Handles the four list states: loading, error, empty, results.
const MyIngredients = () => {
    // Hooks first, before any early return
    const { user } = useAuth();
    // Shows the copy saved on the phone first (works offline), then the latest from the server.
    // See utils/useCachedFetch.js. (Logged out, it loads nothing.)
    const { data, error } = useCachedFetch('/api/ingredients');
    const ingredients = data ? data.ingredients : null; // null = still loading

    if (!user) {
        return (
            <p className={styles.prompt}>
                <Link to="/login">Log in</Link> to see your ingredients.
            </p>
        );
    }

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

            {/* 4. Results: each card opens the edit page */}
            {!error && ingredients && ingredients.length > 0 && (
                <ul className={styles.list}>
                    {ingredients.map((ingredient) => (
                        <li key={ingredient._id}>
                            <Link
                                to={`/ingredients/${ingredient._id}/edit`}
                                className={`${styles.card} ${styles.cardWithPhoto}`}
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
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export default MyIngredients;
