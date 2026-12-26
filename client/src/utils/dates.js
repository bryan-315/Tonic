// Date helpers for the diary. Tested in dates.test.js.
//
// The diary stores a day as TEXT: "2026-11-23" (a "date key").
// Why not a JavaScript Date? A Date is really "a moment in time", and it carries a
// time zone. new Date("2026-11-23") means "midnight in London", which is still
// Nov 22 in Montreal, so your dinner could land on the wrong day. Plain text has
// no time and no time zone: "2026-11-23" is simply that day, everywhere.
//
// We only turn a key into a Date for a moment (to add a day, or to print "Sun, Nov 23"),
// and always with the LOCAL calendar (new Date(year, month, day)), never by parsing text.

// Pads a number to 2 digits: 3 -> "03"
const pad = (n) => String(n).padStart(2, '0');

// A Date -> its date key, using the phone's own calendar: "2026-11-23"
export const toDateKey = (date) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// Today's date key, by the phone's clock
export const todayKey = () => toDateKey(new Date());

// true for real dates written as "YYYY-MM-DD" ("2026-02-30" and "hello" are false).
// Used to check the date in the address bar (/diary/2026-11-23).
export const isDateKey = (text) => {
    if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
    const [year, month, day] = text.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    // new Date(2026, 1, 30) quietly rolls over to March 2, so check nothing rolled over
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
};

// A date key -> a Date at midnight, local time (months count from 0 in JavaScript)
export const fromDateKey = (key) => {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
};

// Move a date key by some days: ("2026-11-30", 1) -> "2026-12-01"
// Adding to the DAY number (instead of adding 24 hours) is safe on clock-change days,
// which are 23 or 25 hours long.
export const addDays = (key, days) => {
    const date = fromDateKey(key);
    return toDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
};

// "2026-11-23" -> "Sun, Nov 23" (in English, to match the rest of the app)
export const formatDay = (key) =>
    fromDateKey(key).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

// "2026-11-23" -> "Nov 23"
export const formatShortDay = (key) =>
    fromDateKey(key).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// ---------- Months, for the calendar ----------
// A month is { year: 2026, month: 11 } (month counted from 1, like people do)

// The month a date key is in: "2026-11-23" -> { year: 2026, month: 11 }
export const monthOf = (key) => ({ year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)) });

// The month before or after: ({ year: 2026, month: 12 }, 1) -> { year: 2027, month: 1 }
export const addMonths = ({ year, month }, n) => {
    const date = new Date(year, month - 1 + n, 1);
    return { year: date.getFullYear(), month: date.getMonth() + 1 };
};

// "November 2026"
export const formatMonth = ({ year, month }) =>
    new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

// The first and last date keys of a month: { first: "2026-11-01", last: "2026-11-30" }
export const monthRange = ({ year, month }) => {
    const daysInMonth = new Date(year, month, 0).getDate(); // day 0 of next month = last day of this one
    return {
        first: `${year}-${pad(month)}-01`,
        last: `${year}-${pad(month)}-${pad(daysInMonth)}`,
    };
};

// The calendar grid for a month, as weeks of 7 cells (Sunday first).
// Each cell is a date key, or null for the empty cells before the 1st and after the last day.
// November 2026 starts on a Sunday, so its first week is ["2026-11-01", ..., "2026-11-07"].
export const monthGrid = ({ year, month }) => {
    const daysInMonth = new Date(year, month, 0).getDate();
    const firstWeekday = new Date(year, month - 1, 1).getDay(); // 0 = Sunday
    const cells = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) cells.push(`${year}-${pad(month)}-${pad(day)}`);
    while (cells.length % 7 !== 0) cells.push(null);
    // Cut the list into rows of 7
    const weeks = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
};

// A friendlier title for the day page: "Today", "Yesterday", "Tomorrow", or "Sun, Nov 23".
// The year is added for days in another year: "Wed, Dec 31, 2025".
export const dayTitle = (key, today = todayKey()) => {
    if (key === today) return 'Today';
    if (key === addDays(today, -1)) return 'Yesterday';
    if (key === addDays(today, 1)) return 'Tomorrow';
    if (key.slice(0, 4) !== today.slice(0, 4)) {
        return fromDateKey(key).toLocaleDateString('en-US', {
            weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
        });
    }
    return formatDay(key);
};
