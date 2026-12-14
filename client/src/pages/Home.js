import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

import styles from '../styles/Home.module.css';

// Home page.
// - Logged out: what Tonic is, plus Log in / Sign up
// - Logged in: big buttons to the main sections
// Later (Feature 5) this could become "Today": the diary page you open every day.
const Home = () => {
    const { user } = useAuth();

    if (!user) {
        return (
            <div className={styles.page}>
                <section className={styles.hero}>
                    <h2 className={styles.title}>Know what's in what you cook.</h2>
                    <p className={styles.text}>
                        Save your ingredients with their macros once. Build recipes from them and
                        Tonic adds up the calories, protein, carbs and fat for you, for the whole
                        pot or per portion.
                    </p>
                </section>
                <div className={styles.buttons}>
                    <Link to="/signup" className={styles.primaryBtn}>Sign up</Link>
                    <Link to="/login" className={styles.secondaryBtn}>Log in</Link>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.page}>
            <h2 className={styles.title}>Welcome, {user.username}</h2>
            {/* Big tappable cards to the main sections */}
            <nav className={styles.sections} aria-label="Main sections">
                {/* Diary first, full width and in its own color: it's what you open every day.
                    "/diary" with no date opens today. */}
                <Link to="/diary" className={`${styles.sectionCard} ${styles.diaryCard}`}>
                    <span className={`${styles.sectionName} ${styles.diaryName}`}>Diary</span>
                    <span className={styles.sectionText}>Today's meals, weight and notes</span>
                </Link>
                <Link to="/recipes" className={styles.sectionCard}>
                    <span className={styles.sectionName}>My Recipes</span>
                    <span className={styles.sectionText}>Build meals and see their totals</span>
                </Link>
                <Link to="/ingredients" className={styles.sectionCard}>
                    <span className={styles.sectionName}>My Ingredients</span>
                    <span className={styles.sectionText}>The foods you use, with their macros</span>
                </Link>
            </nav>
        </div>
    );
};

export default Home;
