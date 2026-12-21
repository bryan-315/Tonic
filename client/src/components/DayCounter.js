import { formatKcal, formatGrams } from '../utils/macros';
import { useSettings } from '../contexts/SettingsContext';

import styles from '../styles/Diary.module.css';

// The counter at the top of a diary day: calories always, plus protein / carbs / fiber / fat
// if they're switched on in Settings.
//   <DayCounter totals={{ calories: 1840, protein: 152, carbs: 180, fat: 60 }} />
const DayCounter = ({ totals }) => {
    const { settings } = useSettings();

    // Only the macros switched on in Settings, e.g. [["Protein", 152]]
    const shown = [
        settings.showProtein && ['protein', totals.protein],
        settings.showCarbs && ['carbs', totals.carbs],
        settings.showFiber && ['fiber', totals.fiber ?? 0],
        settings.showFat && ['fat', totals.fat],
    ].filter(Boolean); // drops the `false` ones

    return (
        <section className={styles.counter} aria-label="Today's totals">
            <p className={styles.counterKcal}>{formatKcal(totals.calories)}</p>
            {shown.length > 0 && (
                <p className={styles.counterMacros}>
                    {shown.map(([label, grams]) => `${formatGrams(grams)} ${label}`).join(' · ')}
                </p>
            )}
        </section>
    );
};

export default DayCounter;
