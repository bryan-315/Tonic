import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';

import DiarySheet from './DiarySheet';
import Icon from './Icon';
import { getFilledDays } from '../utils/diaryDb';
import { monthOf, addMonths, formatMonth, monthRange, monthGrid, formatDay } from '../utils/dates';

import styles from '../styles/Diary.module.css';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

// The diary calendar: one month at a time. Days with anything filled in (a meal, a note,
// a weight) are colored, so you can see how consistent you've been. Today has an outline.
// Tapping a day opens it.
//
// Props:
//   userId
//   selected:   the day currently open ("2026-11-23"); the calendar starts on its month
//   today:      today's date key
//   onPick(key): a day was tapped
//   onClose():  ✕ / Escape
const DiaryCalendar = ({ userId, selected, today, onPick, onClose }) => {
    const [shown, setShown] = useState(() => monthOf(selected)); // the month on screen
    const { first, last } = monthRange(shown);

    // The filled-in days of this month. Live: it updates if the diary changes.
    const filled = useLiveQuery(() => getFilledDays(userId, first, last), [userId, first, last]);

    return (
        <DiarySheet title="Calendar" onClose={onClose}>
            <div className={styles.calendar}>
                <div className={styles.monthNav}>
                    <button
                        type="button"
                        className={styles.arrow}
                        onClick={() => setShown((m) => addMonths(m, -1))}
                        aria-label="Previous month"
                    >
                        <Icon name="left" />
                    </button>
                    <h4 className={styles.monthTitle}>{formatMonth(shown)}</h4>
                    <button
                        type="button"
                        className={styles.arrow}
                        onClick={() => setShown((m) => addMonths(m, 1))}
                        aria-label="Next month"
                    >
                        <Icon name="right" />
                    </button>
                </div>

                {/* A real table: screen readers can read it row by row, like a calendar */}
                <table className={styles.monthGrid}>
                    <thead>
                        <tr>
                            {WEEKDAYS.map((day, i) => <th key={i} scope="col">{day}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {monthGrid(shown).map((week, w) => (
                            <tr key={w}>
                                {week.map((key, d) => {
                                    if (!key) return <td key={d} />;
                                    const isFilled = filled ? filled.has(key) : false;
                                    const classes = [
                                        styles.dayCell,
                                        isFilled ? styles.dayFilled : '',
                                        key === today ? styles.dayToday : '',
                                        key === selected ? styles.daySelected : '',
                                    ].join(' ');
                                    return (
                                        <td key={d}>
                                            <button
                                                type="button"
                                                className={classes}
                                                onClick={() => onPick(key)}
                                                // e.g. "Mon, Nov 23, has entries"
                                                aria-label={`${formatDay(key)}${isFilled ? ', has entries' : ''}`}
                                                aria-current={key === selected ? 'date' : undefined}
                                            >
                                                {Number(key.slice(8))}
                                            </button>
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>

                <p className={styles.calendarKey}>
                    <span className={`${styles.keySwatch} ${styles.dayFilled}`} aria-hidden="true" /> Something logged
                    <span className={`${styles.keySwatch} ${styles.dayToday}`} aria-hidden="true" /> Today
                </p>
            </div>
        </DiarySheet>
    );
};

export default DiaryCalendar;
