import { Link } from 'react-router-dom';

import useWidth from '../utils/useWidth';
import { RANGES, barValues, summary, makeScale } from '../utils/progress';
import { roundWeight } from '../utils/weight';

import styles from '../styles/Progress.module.css';

// The space around the drawing, in pixels
const TOP = 10;
const BOTTOM = 24;  // room for "Mon", "Tue"...
const RIGHT = 4;
const LETTER = 6.7; // how wide one small letter is (every letter is, in this font)

const WIDEST_BAR = 28;
const LINE_MS = 800; // how long the weight line takes to draw itself (same as in the CSS)

// 2162.4 -> "2,162"
const wholeNumber = (n) => Math.round(n).toLocaleString('en-US');
// The numbers on the left side. Huge ones are shortened, or they'd push the graph
// off the screen: 3000 -> "3,000", 2500000 -> "2.5M"
const axisNumber = (n) =>
    (n < 100000 ? wholeNumber(n) : n.toLocaleString('en-US', { notation: 'compact' }));

const days = (count) => `${count} day${count === 1 ? '' : 's'}`;

// How much room the numbers on the left need. The page asks this for every graph and gives them
// all the biggest answer, so in Mix the same days are exactly under each other.
export const leftSpace = (scale) =>
    (scale ? Math.max(...scale.ticks.map((n) => axisNumber(n).length)) * LETTER + 10 : 0);

// The scale of one graph (see makeScale in utils/progress.js)
export const graphScale = (bars, totals, what, today) =>
    makeScale(barValues(bars, totals, what, today), what);

// What's written above the graph: { label, value, unit, note }
const headline = ({ graph, bars, totals, values, selected, range, unit, today }) => {
    const { what, name } = graph;
    const isWeight = what === 'weight';
    const single = RANGES[range].each === 'day';
    const show = (n) => (isWeight ? String(roundWeight(n)) : wholeNumber(n));

    // A bar was tapped: its own number
    if (selected !== null) {
        const bar = bars[selected];
        const { value, count } = values[selected];
        const label = bar.isToday ? `${bar.label} (so far)` : bar.label;
        if (value === null) return { label, value: null, unit: 'Nothing logged', note: '' };
        if (single) return { label, value: show(value), unit, note: '' };
        return {
            label,
            value: show(value),
            unit: isWeight ? `${unit} on average` : `${unit} a day`,
            note: isWeight ? `${count} weigh-in${count === 1 ? '' : 's'}` : `${days(count)} tracked`,
        };
    }

    // Nothing tapped: the whole period
    if (values.every((bar) => bar.value === null)) {
        return { label: name, value: null, unit: 'Nothing logged', note: '' };
    }
    const total = summary(bars, totals, what, today);
    if (isWeight) {
        const change = total.change === null ? null : roundWeight(total.change);
        let note = '1 weigh-in';
        if (change === 0) note = 'No change over this time';
        else if (change !== null) {
            note = `${change < 0 ? 'Down' : 'Up'} ${Math.abs(change)} ${unit} over this time`;
        }
        // An earlier period: its last weight isn't your latest one
        const reachesToday = bars[bars.length - 1].days.includes(today);
        return { label: reachesToday ? 'Weight, latest' : 'Weight, at the end', value: show(total.latest), unit, note };
    }
    // Only today has food so far, and an unfinished day isn't averaged
    if (total.average === null) {
        return { label: `${name}, average`, value: null, unit: 'Only today so far', note: '' };
    }
    return {
        label: `${name}, average`,
        value: show(total.average),
        unit: `${unit} a day`,
        note: `${days(total.count)} tracked`,
    };
};

// One graph in its card: bars for calories and protein, a line for weight.
// It's an SVG: a drawing made of shapes, where we work out each shape's place from the numbers.
//
// Props:
//   graph:    { what: 'calories' | 'protein' | 'weight', name: 'Calories' }
//   bars:     from makeBars()
//   totals:   from dayTotals()
//   range:    a key of RANGES
//   unit:     'kcal', 'g', 'lbs' or 'kg'
//   today:    today's date key
//   left:     room for the numbers on the left (see leftSpace)
//   height:   the drawing's height
//   selected: which bar is tapped (its place in the list), or null
//   onSelect(place or null)
const ProgressGraph = ({ graph, bars, totals, range, unit, today, left, height, selected, onSelect }) => {
    const [boxRef, width] = useWidth();

    const { what } = graph;
    const isWeight = what === 'weight';
    const values = barValues(bars, totals, what, today);
    const scale = makeScale(values, what);
    const text = headline({ graph, bars, totals, values, selected, range, unit, today });
    const canOpenDay = selected !== null && RANGES[range].each === 'day';

    // ---------- From numbers to places ----------
    const bottom = height - BOTTOM;                     // where the bars stand
    const slot = Math.max(0, width - left - RIGHT) / bars.length; // the width each bar gets
    const xOf = (i) => left + slot * (i + 0.5);         // the middle of bar i
    // In an SVG, y counts DOWN from the top. So the biggest number gets the smallest y.
    const yOf = (value) => TOP + (bottom - TOP) * (1 - (value - scale.min) / (scale.max - scale.min));

    // ---------- Choosing a bar ----------
    // The whole graph listens, not each bar: thin bars are hard to hit, and gaps have no bar at all
    const handleClick = (e) => {
        const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
        const i = Math.min(bars.length - 1, Math.max(0, Math.floor((x - left) / slot)));
        onSelect(i === selected ? null : i); // the same one again: back to the average
    };
    const handleKeyDown = (e) => {
        const last = bars.length - 1;
        if (e.key === 'ArrowLeft') onSelect(selected === null ? last : Math.max(0, selected - 1));
        else if (e.key === 'ArrowRight') onSelect(selected === null ? 0 : Math.min(last, selected + 1));
        else if (e.key === 'Escape') onSelect(null);
        else return;
        e.preventDefault(); // the arrows shouldn't also scroll the page
    };

    // ---------- The shapes ----------
    const fade = (i) => (selected !== null && selected !== i ? styles.faded : '');

    const drawBars = () => {
        const barWidth = Math.max(1, Math.min(WIDEST_BAR, slot - 2)); // 2px between bars
        return values.map(({ value }, i) => {
            const x = xOf(i) - barWidth / 2;
            if (value === null) {
                // Nothing logged: a small dash on the floor
                const dash = Math.min(8, barWidth);
                return <rect key={i} className={styles.gap} x={xOf(i) - dash / 2} y={bottom - 2} width={dash} height={2} />;
            }
            const barHeight = bottom - yOf(value);
            // Rounded at the top only. Never rounder than the bar is tall or wide.
            const r = Math.min(4, barWidth / 2, barHeight);
            return (
                <path
                    key={i}
                    className={`${styles.bar} ${bars[i].isToday ? styles.today : ''} ${fade(i)}`}
                    // Each bar starts a moment after the one before it. The more bars, the
                    // shorter the wait, so 30 bars take as long as 7.
                    style={{ animationDelay: `${i * Math.min(60, 420 / bars.length)}ms` }}
                    // M = go to, V = line up/down to, a = a round corner, h = line sideways, z = close
                    d={`M${x} ${bottom}V${bottom - barHeight + r}a${r} ${r} 0 0 1 ${r} ${-r}`
                        + `h${barWidth - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}V${bottom}z`}
                />
            );
        });
    };

    const drawLine = () => {
        // The line skips the gaps: it goes straight from one weigh-in to the next
        const points = values
            .map(({ value }, i) => ({ value, i }))
            .filter((point) => point.value !== null);
        const radius = bars.length > 20 ? 3 : 4.5;
        return (
            <>
                {points.length > 1 && (
                    <path
                        className={styles.line}
                        // "Pretend the line is 1 long": the CSS animation can then draw it from
                        // 0 to 1 without knowing its real length
                        pathLength="1"
                        d={`M${points.map(({ value, i }) => `${xOf(i)} ${yOf(value)}`).join('L')}`}
                    />
                )}
                {points.map(({ value, i }) => (
                    <circle
                        key={i}
                        className={`${styles.dot} ${fade(i)}`}
                        // Each dot appears when the line reaches it
                        style={{ animationDelay: `${(i / bars.length) * LINE_MS}ms` }}
                        cx={xOf(i)}
                        cy={yOf(value)}
                        r={i === selected ? radius + 1.5 : radius}
                    />
                ))}
            </>
        );
    };

    const average = isWeight ? null : summary(bars, totals, what, today).average;

    return (
        <section className={`${styles.card} ${styles[what]}`} aria-label={graph.name}>
            <div className={styles.headline}>
                <p className={styles.small}>{text.label}</p>
                <p className={styles.big}>
                    {text.value !== null && <strong>{text.value} </strong>}
                    {text.unit}
                </p>
                <p className={styles.small}>
                    {canOpenDay
                        ? <Link to={`/diary/${bars[selected].days[0]}`} className={styles.openDay}>Open day</Link>
                        : text.note}
                </p>
            </div>

            <div ref={boxRef}>
                <svg
                    className={styles.drawing}
                    width={width}
                    height={height}
                    onClick={handleClick}
                    onKeyDown={handleKeyDown}
                    tabIndex={0}
                    // For screen readers it's a slider: the arrows move along the bars, and
                    // aria-valuetext is what's read out for each one
                    role="slider"
                    aria-label={`${graph.name} graph`}
                    aria-valuemin={1}
                    aria-valuemax={bars.length}
                    aria-valuenow={selected === null ? bars.length : selected + 1}
                    aria-valuetext={[text.label, text.value, text.unit, text.note].filter(Boolean).join(' ')}
                >
                    {/* width is 0 until the box is measured; nothing to draw yet */}
                    {width > 0 && (
                        <>
                            {/* The lines across, with their numbers */}
                            {scale && scale.ticks.map((n) => (
                                <g key={n}>
                                    <line className={styles.gridLine} x1={left} x2={width - RIGHT} y1={yOf(n)} y2={yOf(n)} />
                                    <text x={left - 6} y={yOf(n) + 4} textAnchor="end">{axisNumber(n)}</text>
                                </g>
                            ))}
                            {/* The words under the bars. Math.min: the last one mustn't stick out */}
                            {bars.map((bar, i) => bar.tick && (
                                <text
                                    key={i}
                                    x={Math.min(xOf(i), width - (bar.tick.length * LETTER) / 2)}
                                    y={height - 6}
                                    textAnchor="middle"
                                >
                                    {bar.tick}
                                </text>
                            ))}
                            {/* The tapped day, from top to bottom. In Mix it's in both graphs. */}
                            {selected !== null && (
                                <line className={styles.guide} x1={xOf(selected)} x2={xOf(selected)} y1={TOP} y2={bottom} />
                            )}
                            {scale && (isWeight ? drawLine() : drawBars())}
                            {average !== null && (
                                <line className={styles.average} x1={left} x2={width - RIGHT} y1={yOf(average)} y2={yOf(average)} />
                            )}
                        </>
                    )}
                </svg>
            </div>
        </section>
    );
};

export default ProgressGraph;
