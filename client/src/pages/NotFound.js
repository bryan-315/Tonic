import { Link } from 'react-router-dom';

import styles from '../styles/Ingredients.module.css';

// Shown for any address the app doesn't know, e.g. an old bookmark to a cocktail page
const NotFound = () => (
    <p className={styles.prompt}>
        This page doesn't exist. <Link to="/">Go home</Link>
    </p>
);

export default NotFound;
