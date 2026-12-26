import Icon from './Icon';
import { useSettings } from '../contexts/SettingsContext';
import { mealAmountText, macrosLine } from '../utils/diaryMeals';

import styles from '../styles/Diary.module.css';

// The icon for each kind of block (names from src/icons.js)
const BLOCK_ICONS = { recipe: 'meal', ingredient: 'food', quick: 'quick', note: 'note' };

// The blocks on a day (meals, quick foods, extra notes), in the order they were added.
// Each block is a button: tapping it opens it for editing.
//
// Props:
//   entries:     the day's blocks (not the weight or the day's note)
//   onOpen(entry): a block was tapped
const DiaryBlocks = ({ entries, onOpen }) => {
    const { settings } = useSettings();

    if (entries.length === 0) {
        return <p className={styles.noBlocks}>Nothing logged yet. Tap + Add below.</p>;
    }

    return (
        <ul className={styles.blocks}>
            {entries.map((entry) => (
                <li key={entry.id}>
                    <button type="button" className={styles.block} onClick={() => onOpen(entry)}>
                        <span className={styles.blockIcon}><Icon name={BLOCK_ICONS[entry.type]} /></span>
                        {entry.type === 'note' ? (
                            // A note: its text, line breaks kept
                            <span className={styles.blockNote}>{entry.text}</span>
                        ) : (
                            <span className={styles.blockText}>
                                <span className={styles.blockName}>{entry.name || 'Quick food'}</span>
                                <span className={styles.blockDetails}>
                                    {/* "2 × burrito · 630 kcal · 47 g protein" */}
                                    {[mealAmountText(entry), macrosLine(entry.macros, settings)]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </span>
                            </span>
                        )}
                    </button>
                </li>
            ))}
        </ul>
    );
};

export default DiaryBlocks;
