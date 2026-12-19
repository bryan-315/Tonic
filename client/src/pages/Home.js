import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../contexts/AuthContext';
import { getDayEntries } from '../utils/diaryDb';
import { todayKey, formatDay } from '../utils/dates';
import { ZERO_MACROS, addMacros, formatKcal } from '../utils/macros';
import { greetingFor } from '../utils/greeting';

import styles from '../styles/Home.module.css';

// Home page.
// - Logged out: what Tonic is, plus Log in / Sign up
// - Logged in: a greeting that follows the time of day, then big buttons to the main
//   sections. The Diary button shows today's date and the calories eaten so far.
// Later: the round "two halves" design (BACKLOG.md, waiting for a Figma drawing).
const Home = () => {
    // Hooks first, before the early return below
    const { user } = useAuth();
    const userId = user ? user._id : null; // guard: user is null when logged out
    const today = todayKey();

    // Today's diary entries, read from the database ON THE PHONE (same as the Diary page),
    // so this is instant and works offline. useLiveQuery re-reads by itself whenever
    // the diary changes. It gives `undefined` while the first read is still running.
    const entries = useLiveQuery(
        () => (userId ? getDayEntries(userId, today) : []),
        [userId, today]
    );

    if (!user) {
        return (
            <div className={styles.page}>
                <section className={styles.hero}>
                    <h2 className={styles.title}>Know what's in what you cook.</h2>
                    <p className={styles.text}>
                        Save the foods you eat with their macros once. Build recipes from them and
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

    // The Diary button's small line: "Fri, Dec 19 · 1240 kcal".
    // - still reading the diary: just the date (no "0 kcal" flash for a split second)
    // - nothing at all logged today: "Nothing logged yet"
    // - otherwise: the calories so far, added up like the Diary page's counter
    //   (only entries with macros count: meals and quick foods, not weight or notes)
    let todayText = null;
    if (entries && entries.length === 0) {
        todayText = 'Nothing logged yet';
    } else if (entries) {
        const totals = entries
            .filter((entry) => entry.macros)
            .reduce((sum, entry) => addMacros(sum, entry.macros), ZERO_MACROS);
        todayText = formatKcal(totals.calories);
    }

    return (
        <div className={styles.page}>
            {/* "Good morning", "Good evening" or "Hello", by the phone's clock */}
            <h2 className={styles.title}>{greetingFor()}, {user.username}</h2>
            {/* Big tappable cards to the main sections */}
            <nav className={styles.sections} aria-label="Main sections">
                {/* Diary first, full width and in its own color: it's what you open every day.
                    "/diary" with no date opens today. */}
                <Link to="/diary" className={`${styles.sectionCard} ${styles.diaryCard}`}>
                    <span className={`${styles.sectionName} ${styles.diaryName}`}>Diary</span>
                    <span className={styles.sectionText}>
                        {formatDay(today)}
                        {todayText && ` · ${todayText}`}
                    </span>
                </Link>
                <Link to="/recipes" className={styles.sectionCard}>
                    <span className={styles.sectionName}>My Recipes</span>
                    <span className={styles.sectionText}>Build meals and see their totals</span>
                </Link>
                <Link to="/foods" className={styles.sectionCard}>
                    <span className={styles.sectionName}>My Foods</span>
                    <span className={styles.sectionText}>The foods you use, with their macros</span>
                </Link>
            </nav>
        </div>
    );
};

export default Home;
