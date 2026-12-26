import Icon from './Icon';

import styles from '../styles/Ingredients.module.css';

// The ☆ / ★ button on a card in My Foods and My Recipes.
// It's NOT inside the card's link (a button inside a link is invalid HTML, and tapping it
// would also open the card). The <li> around both has position: relative (.starredItem)
// and the CSS places the star over the card's right side.
//
//   <FavoriteStar item={food} onToggle={toggleFavorite} />   (see utils/useFavoriteToggle.js)
const FavoriteStar = ({ item, onToggle }) => (
    <button
        type="button"
        className={`${styles.starBtn} ${item.favorite ? styles.starOn : ''}`}
        onClick={() => onToggle(item)}
        aria-pressed={item.favorite === true}
        aria-label={item.favorite ? `Unpin ${item.name} from the top` : `Pin ${item.name} to the top`}
    >
        <Icon name="star" filled={item.favorite === true} />
    </button>
);

export default FavoriteStar;
