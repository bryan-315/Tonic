// The math behind the Progress page's graphs. Tested in progress.test.js.
// Plain JavaScript, with no drawing in it, so the phone app (React Native) can reuse it.
//
// The path from the diary to a graph:
//   1. makeBars()   which bars are on the graph, and which days each one covers
//   2. dayTotals()  the diary's entries, added up per day
//   3. barValues()  one number per bar (or null = nothing logged, drawn as a gap)
//   4. summary()    the number above the graph
//   5. makeScale()  the numbers on the left side
import { addDays, fromDateKey, toDateKey, monthOf, addMonths, monthRange } from './dates';
import { convertWeight } from './weight';

// The four time buttons. Longer times group the days, so there are never more than 30 bars.
export const RANGES = {
    week:  { name: 'Week',     bars: 7,  each: 'day' },
    month: { name: 'Month',    bars: 30, each: 'day' },
    half:  { name: '6 months', bars: 26, each: 'week' },
    year:  { name: 'Year',     bars: 12, each: 'month' },
};

// ---------- 1. The bars ----------

const format = (key, options) => fromDateKey(key).toLocaleDateString('en-US', options);
const shortDay = (key) => format(key, { month: 'short', day: 'numeric' }); // "Dec 8"

// Every day from first to last, both included. Date keys compare like normal text.
const daysBetween = (first, last) => {
    const days = [];
    for (let day = first; day <= last; day = addDays(day, 1)) days.push(day);
    return days;
};

// The bars of a graph, oldest first.
//   range: a key of RANGES
//   back:  how many times "earlier" was tapped (0 = up to today, 1 = the period before that...)
//   today: today's date key
// Each bar: {
//   days:    the date keys it covers (never days after today)
//   label:   said when it's tapped: "Tue, Dec 8", "Dec 6 – Dec 12", "December 2026"
//   tick:    the short text under it, '' for most bars when there are many
//   isToday: true for today's own bar (the day isn't finished, so it's drawn faded)
// }
export const makeBars = (range, back, today) => {
    const { bars: count, each } = RANGES[range];
    // 0, 1, 2... for each bar, from the oldest to the newest
    const positions = Array.from({ length: count }, (_, i) => i);
    // How many bars before the newest possible one: the last bar of the first page is 0
    const stepsBack = (i) => back * count + (count - 1 - i);

    if (each === 'day') {
        return positions.map((i) => {
            const day = addDays(today, -stepsBack(i));
            // 7 bars: a name under each. 30 bars: a date every 7 days. The last one is 3 days before
            // the end: right at the edge there's no room to centre a date under its bar.
            const tick = count <= 7
                ? format(day, { weekday: 'short' })
                : ((count - 1 - i) % 7 === 3 ? shortDay(day) : '');
            return {
                days: [day],
                label: format(day, { weekday: 'short', month: 'short', day: 'numeric' }),
                tick,
                isToday: day === today,
            };
        });
    }

    if (each === 'week') {
        // Weeks start on Sunday, like the diary's calendar. getDay(): 0 = Sunday
        const thisSunday = addDays(today, -fromDateKey(today).getDay());
        return positions.map((i) => {
            const first = addDays(thisSunday, -7 * stepsBack(i));
            const last = addDays(first, 6);
            // The month's name under the first week that starts in it. Not under the very first
            // bar: that month is usually cut off, and its name would touch the next one.
            const newMonth = i > 0 && monthOf(first).month !== monthOf(addDays(first, -7)).month;
            return {
                days: daysBetween(first, last < today ? last : today),
                label: `${shortDay(first)} – ${shortDay(last)}`,
                tick: newMonth ? format(first, { month: 'short' }) : '',
                isToday: false,
            };
        });
    }

    return positions.map((i) => {
        const { first, last } = monthRange(addMonths(monthOf(today), -stepsBack(i)));
        return {
            days: daysBetween(first, last < today ? last : today),
            label: format(first, { month: 'long', year: 'numeric' }),
            tick: format(first, { month: 'narrow' }), // "D"
            isToday: false,
        };
    });
};

// The first and last day of a graph, for reading the diary
export const barsSpan = (bars) => ({
    first: bars[0].days[0],
    last: bars[bars.length - 1].days.slice(-1)[0],
});

// The text between the arrows: "Dec 20 – Dec 26", "Jan – Dec 2026" or "Jul 2025 – Jan 2026"
export const periodText = (range, bars) => {
    const { first, last } = barsSpan(bars);
    if (RANGES[range].each === 'day') {
        // Another year? Then say which one
        const year = last.slice(0, 4) === toDateKey(new Date()).slice(0, 4) ? '' : `, ${last.slice(0, 4)}`;
        return `${shortDay(first)} – ${shortDay(last)}${year}`;
    }
    const monthYear = { month: 'short', year: 'numeric' };
    // The same year isn't said twice (it's also too long for a phone)
    const sameYear = first.slice(0, 4) === last.slice(0, 4);
    return `${format(first, sameYear ? { month: 'short' } : monthYear)} – ${format(last, monthYear)}`;
};

// ---------- 2. The diary, per day ----------

// Diary entries -> { '2026-12-08': { calories: 2100, protein: 160, weight: 181.4 }, ... }
// - A day with no food has NO calories or protein key. That's different from 0: a forgotten
//   day must become a gap, not "0 kcal".
// - Weights are converted to the unit chosen in Settings (weightUnit: 'lbs' or 'kg')
export const dayTotals = (entries, weightUnit) => {
    const days = {};
    for (const entry of entries) {
        const day = days[entry.date] || {};
        if (entry.type === 'weight') {
            day.weight = convertWeight(entry.value, entry.unit, weightUnit);
        } else if (entry.macros) { // meals and quick foods; notes have no macros
            day.calories = (day.calories ?? 0) + entry.macros.calories;
            day.protein = (day.protein ?? 0) + (entry.macros.protein ?? 0);
        }
        days[entry.date] = day;
    }
    return days;
};

// ---------- 3. One number per bar ----------

const average = (numbers) =>
    (numbers.length === 0 ? null : numbers.reduce((sum, n) => sum + n, 0) / numbers.length);

// The numbers logged on some days, oldest first. Days with nothing logged are skipped.
const loggedNumbers = (days, totals, what) =>
    days.map((day) => totals[day]?.[what]).filter((number) => number !== undefined);

// Today's food isn't finished (at noon it's half a day), so it would pull an average down.
// Today's weight is complete: you weigh yourself once.
const countedDays = (days, what, today) =>
    (what === 'weight' ? days : days.filter((day) => day !== today));

// For each bar: { value, count }
//   value: the day's number, or the average per logged day of a week / month. null = a gap.
//   count: how many logged days are in it ("5 days tracked")
// what: 'calories', 'protein' or 'weight'
export const barValues = (bars, totals, what, today) =>
    bars.map((bar) => {
        // Today's own bar does show what's logged so far
        const days = bar.isToday ? bar.days : countedDays(bar.days, what, today);
        const numbers = loggedNumbers(days, totals, what);
        return { value: average(numbers), count: numbers.length };
    });

// ---------- 4. The number above the graph ----------

// Food:   { average, count }           average per logged day, without today
// Weight: { latest, change, count }    the last weight, and how far it moved since the first one
// All are null when nothing is logged. count = how many days were used.
export const summary = (bars, totals, what, today) => {
    const days = countedDays(bars.flatMap((bar) => bar.days), what, today);
    const numbers = loggedNumbers(days, totals, what);
    if (what !== 'weight') return { average: average(numbers), count: numbers.length };
    if (numbers.length === 0) return { latest: null, change: null, count: 0 };
    const latest = numbers[numbers.length - 1];
    return {
        latest,
        change: numbers.length > 1 ? latest - numbers[0] : null, // one weight: nothing to compare
        count: numbers.length,
    };
};

// ---------- 5. The numbers on the left side ----------

const MAX_STEPS = 4; // at most 4 steps = 5 lines across the graph

// The smallest "round" step that is at least `size`: 1, 2, 5, 10, 20, 50, 100...
const roundStep = (size) => {
    const power = 10 ** Math.floor(Math.log10(size)); // 640 -> 100, 7 -> 1
    // The last one always fits; the tiny extra forgives rounding errors like 0.30000000000000004
    return [1, 2, 5, 10].map((n) => n * power).find((step) => step >= size - 1e-9);
};

// The scale for some bar values: { min, max, ticks: [0, 1000, 2000, 3000] }
// - Food starts at 0. A bar's HEIGHT is what you compare, so cutting off its bottom would lie.
// - Weight zooms in on the weights, or every line would look flat. But it always covers at
//   least 3 (lbs or kg), so a normal small change doesn't look like a big jump.
export const makeScale = (values, what) => {
    const numbers = values.map((bar) => bar.value).filter((value) => value !== null);
    if (numbers.length === 0) return null; // nothing to draw

    let low = 0;
    let high = Math.max(...numbers, 1); // at least 1, so a day of 0 kcal still has a scale
    if (what === 'weight') {
        low = Math.min(...numbers);
        high = Math.max(...numbers);
        const missing = Math.max(0, 3 - (high - low));
        low = Math.max(0, low - missing / 2);
        high += missing / 2;
    }

    // Rounding both ends to whole steps can add one step too many; then try the next size up
    let step = roundStep((high - low) / MAX_STEPS);
    let min = Math.floor(low / step) * step;
    let max = Math.ceil(high / step) * step;
    while ((max - min) / step > MAX_STEPS + 1e-9) {
        step = roundStep(step * 1.01);
        min = Math.floor(low / step) * step;
        max = Math.ceil(high / step) * step;
    }

    const count = Math.round((max - min) / step);
    const ticks = Array.from({ length: count + 1 }, (_, i) => min + i * step);
    return { min, max, ticks };
};
