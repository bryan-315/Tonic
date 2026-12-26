import { ICONS, ICON_GRID, ICON_LINE } from '../icons';

import styles from '../styles/Icon.module.css';

// One of Tonic's own icons (the drawings are in src/icons.js).
//
//   <Icon name="folder" /> Meat
//   <Icon name="star" filled />
//
// It works like a letter: it takes the COLOUR and the SIZE of the text around it, so it follows
// the theme by itself. To change either, set `color` or `font-size` in the CSS.
//
// aria-hidden: screen readers skip it. So a button with only an icon needs an aria-label.
const Icon = ({ name, filled = false }) => (
    <svg
        className={`${styles.icon} ${filled ? styles.filled : ''}`}
        viewBox={`0 0 ${ICON_GRID} ${ICON_GRID}`}
        strokeWidth={ICON_LINE}
        aria-hidden="true"
        focusable="false"
    >
        <path d={ICONS[name]} />
    </svg>
);

export default Icon;
