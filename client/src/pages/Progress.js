import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';

import Icon from '../components/Icon';
import Loading from '../components/Loading';
import ProgressGraph, { graphScale, leftSpace } from '../components/ProgressGraph';
import { getEntriesBetween, getFirstDay } from '../utils/diaryDb';
import { RANGES, makeBars, barsSpan, periodText, dayTotals } from '../utils/progress';
import { todayKey } from '../utils/dates';

import pageStyles from '../styles/Ingredients.module.css'; // page width, title, prompt, empty
import diaryStyles from '../styles/Diary.module.css';      // the ‹ › arrows
import styles from '../styles/Progress.module.css';

const GRAPHS = {
    calories: { what: 'calories', name: 'Calories' },
    protein: { what: 'protein', name: 'Protein' },
    weight: { what: 'weight', name: 'Weight' },
};

// The tabs, and which graphs each one shows
const TABS = {
    calories: { name: 'Calories', graphs: [GRAPHS.calories] },
    protein: { name: 'Protein', graphs: [GRAPHS.protein] },
    weight: { name: 'Weight', graphs: [GRAPHS.weight] },
    mix: { name: 'Mix', graphs: [GRAPHS.calories, GRAPHS.weight] },
};

const HEIGHT = 200;
const MIX_HEIGHT = 140; // two graphs, so both fit on a phone screen
const MAX_BACK = 500;   // a safety limit for the number in the address

// Addresses can be typed by hand, so an unknown word becomes the default.
// Object.hasOwn: is it really one of OUR keys? (every object also has hidden ones, like "constructor")
const oneOf = (choices, value, fallback) => (Object.hasOwn(choices, value ?? '') ? value : fallback);

// The graphs of one tab and one period.
// The page gives it a new `key` for each tab / time / step back, so React throws the old one away
// and makes a fresh one. That's what plays the animation again and forgets the tapped bar.
const Graphs = ({ userId, tab, range, bars, today }) => {
    const { settings } = useSettings();
    const [selected, setSelected] = useState(null); // the tapped bar, shared by both graphs of Mix
    const { first, last } = barsSpan(bars);

    // Read from the diary ON THE PHONE: instant, and works offline.
    // undefined = still reading (a split second)
    const entries = useLiveQuery(() => getEntriesBetween(userId, first, last), [userId, first, last]);
    const { graphs } = TABS[tab];
    const className = `${styles.graphs} ${graphs.length > 1 ? styles.sideBySide : ''}`;

    // An empty box, as tall as the graphs, so the page doesn't jump for that split second
    if (entries === undefined) return <div className={className} aria-busy="true" />;

    const totals = dayTotals(entries, settings.weightUnit);
    const units = { calories: 'kcal', protein: 'g', weight: settings.weightUnit };
    const left = Math.max(...graphs.map(({ what }) => leftSpace(graphScale(bars, totals, what, today))));

    return (
        <div className={className}>
            {graphs.map((graph) => (
                <ProgressGraph
                    key={graph.what}
                    graph={graph}
                    bars={bars}
                    totals={totals}
                    range={range}
                    unit={units[graph.what]}
                    today={today}
                    left={left}
                    height={graphs.length > 1 ? MIX_HEIGHT : HEIGHT}
                    selected={selected}
                    onSelect={setSelected}
                />
            ))}
        </div>
    );
};

// The Progress page: graphs of the diary. See BACKLOG.md, "Progress tab with graphs".
// What's shown is kept in the address (/progress?show=weight&range=year&back=1), so after
// "Open day", the Back button returns to the same graph.
const Progress = () => {
    // Hooks first, before any early return
    const { diaryUserId: userId } = useAuth(); // same user as the Diary page
    const [params, setParams] = useSearchParams();
    // The first day of the diary: undefined = still reading, null = the diary is empty
    const firstDay = useLiveQuery(() => (userId ? getFirstDay(userId) : null), [userId]);

    if (!userId) {
        return (
            <p className={pageStyles.prompt}>
                <Link to="/login">Log in</Link> to see your progress.
            </p>
        );
    }
    if (firstDay === undefined) return <Loading message="Opening your diary..." />;

    const tab = oneOf(TABS, params.get('show'), 'calories');
    const range = oneOf(RANGES, params.get('range'), 'week');
    // "abc" becomes NaN, and NaN || 0 is 0
    const back = Math.min(MAX_BACK, Math.max(0, Math.floor(Number(params.get('back'))) || 0));

    const today = todayKey();
    const bars = makeBars(range, back, today);
    const canGoBack = firstDay !== null && firstDay < barsSpan(bars).first && back < MAX_BACK;

    // Change part of the address.
    // replace: don't add a step to the history, or Back would walk through every graph you looked at
    const show = (changes) =>
        setParams({ show: tab, range, back: String(back), ...changes }, { replace: true });

    return (
        <div className={pageStyles.page}>
            <div className={pageStyles.header}>
                <h2 className={pageStyles.heading}>Progress</h2>
            </div>

            {firstDay === null ? (
                <p className={pageStyles.empty}>
                    Nothing to show yet.<br />
                    Log some food or your weight in <Link to="/diary">your diary</Link>, and your graphs start here.
                </p>
            ) : (
                <>
                    {/* aria-pressed tells screen readers which one is on */}
                    <div className={styles.tabs} role="group" aria-label="Which graph">
                        {Object.entries(TABS).map(([key, { name }]) => (
                            <button
                                key={key}
                                type="button"
                                className={`${styles.tab} ${key === tab ? styles.tabOn : ''}`}
                                aria-pressed={key === tab}
                                onClick={() => show({ show: key })}
                            >
                                {name}
                            </button>
                        ))}
                    </div>
                    <div className={styles.tabs} role="group" aria-label="How much time">
                        {Object.entries(RANGES).map(([key, { name }]) => (
                            <button
                                key={key}
                                type="button"
                                className={`${styles.tab} ${key === range ? styles.rangeOn : ''}`}
                                aria-pressed={key === range}
                                // Back to now: "2 weeks ago" would become "2 years ago"
                                onClick={() => show({ range: key, back: '0' })}
                            >
                                {name}
                            </button>
                        ))}
                    </div>

                    <div className={diaryStyles.dayNav}>
                        <button
                            type="button"
                            className={`${diaryStyles.arrow} ${styles.arrow}`}
                            onClick={() => show({ back: String(back + 1) })}
                            disabled={!canGoBack}
                            aria-label="Earlier"
                        >
                            <Icon name="left" />
                        </button>
                        {/* aria-live: read out when it changes */}
                        <p className={styles.period} aria-live="polite">{periodText(range, bars)}</p>
                        <button
                            type="button"
                            className={`${diaryStyles.arrow} ${styles.arrow}`}
                            onClick={() => show({ back: String(back - 1) })}
                            disabled={back === 0}
                            aria-label="Later"
                        >
                            <Icon name="right" />
                        </button>
                    </div>

                    <Graphs
                        key={`${tab} ${range} ${back}`}
                        userId={userId}
                        tab={tab}
                        range={range}
                        bars={bars}
                        today={today}
                    />
                </>
            )}
        </div>
    );
};

export default Progress;
