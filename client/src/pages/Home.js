import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../contexts/AuthContext';
import { getDayEntries } from '../utils/diaryDb';
import { todayKey, formatShortDay } from '../utils/dates';
import { ZERO_MACROS, addMacros, formatKcal } from '../utils/macros';
import { greetingFor } from '../utils/greeting';

import HomeWheel from '../components/HomeWheel';

import styles from '../styles/Home.module.css';

// Home page.
// - Logged out: what Tonic is, plus Log in / Sign up
// - Logged in: a greeting that follows the time of day, then the round menu
//   (HomeWheel.js): Recipes, Foods, and the Diary with today's date and calories.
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

    // The last line on the book:
    // - still reading the diary: nothing (no "0 kcal" flash for a split second)
    // - nothing at all logged today: "Empty" (short: it has to fit on the book)
    // - otherwise: the calories so far, added up like the Diary page's counter
    //   (only entries with macros count: meals and quick foods, not weight or notes)
    let todayText = '';
    if (entries && entries.length === 0) {
        todayText = 'Empty';
    } else if (entries) {
        const totals = entries
            .filter((entry) => entry.macros)
            .reduce((sum, entry) => addMacros(sum, entry.macros), ZERO_MACROS);
        todayText = formatKcal(totals.calories);
    }

    return (
        <div className={`${styles.page} ${styles.wide}`}>
            {/* "Good morning", "Good evening" or "Hello", by the phone's clock */}
            <h2 className={styles.title}>{greetingFor()}, {user.username}</h2>
            <HomeWheel date={formatShortDay(today)} today={todayText} />
        </div>
    );
};

export default Home;
