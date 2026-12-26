import { Link } from 'react-router-dom';
import { useSettings } from '../contexts/SettingsContext';

import FavoriteStar from './FavoriteStar';
import Icon from './Icon';
import { servingText, macrosText } from '../utils/ingredientText';

import styles from '../styles/Ingredients.module.css';

// One food in the My Foods lists. Tapping it opens its edit page.
//
// Props:
//   food:            the food (an "ingredient" in the code)
//   onToggleFavorite: from useFavoriteToggle
//   from:            the address of the list it's shown in, so the edit page can come back to
//                    the same folder after saving
//   folderText:      optional, e.g. "Meat / Chicken": where it is (shown in folder searches)
const FoodCard = ({ food, onToggleFavorite, from, folderText }) => {
    const { settings } = useSettings();

    return (
        // position: relative (in the CSS) so the star can sit on top of the card
        <li className={styles.starredItem}>
            <Link
                to={`/foods/${food._id}/edit`}
                // `state` travels with the link without showing in the address
                state={{ from }}
                className={`${styles.card} ${styles.cardWithPhoto} ${styles.cardWithStar}`}
            >
                {food.imageUrl && (
                    // alt="" because the name right next to it already says what it is
                    <img src={food.imageUrl} alt="" className={styles.thumb} />
                )}
                <div className={styles.cardText}>
                    <p className={styles.name}>{food.name}</p>
                    <p className={styles.serving}>{servingText(food.serving)}</p>
                    <p className={styles.macros}>{macrosText(food, settings.showFiber)}</p>
                    {folderText && <p className={styles.serving}><Icon name="folder" /> {folderText}</p>}
                </div>
            </Link>
            {/* ☆ / ★, placed over the card's right side (see FavoriteStar.js) */}
            <FavoriteStar item={food} onToggle={onToggleFavorite} />
        </li>
    );
};

export default FoodCard;
