import {
    toDateKey, isDateKey, addDays, formatDay, dayTitle,
    monthOf, addMonths, formatMonth, monthRange, monthGrid,
} from './dates';

test('months: which month, next/previous, name and range', () => {
    expect(monthOf('2026-11-23')).toEqual({ year: 2026, month: 11 });
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(formatMonth({ year: 2026, month: 11 })).toBe('November 2026');
    expect(monthRange({ year: 2026, month: 2 })).toEqual({ first: '2026-02-01', last: '2026-02-28' });
    expect(monthRange({ year: 2028, month: 2 }).last).toBe('2028-02-29');
});

test('monthGrid: weeks of 7, Sunday first, blanks around the month', () => {
    // November 2026 starts on a Sunday and has 30 days -> 5 weeks
    const nov = monthGrid({ year: 2026, month: 11 });
    expect(nov[0][0]).toBe('2026-11-01');
    expect(nov.length).toBe(5);
    expect(nov[4]).toEqual(['2026-11-29', '2026-11-30', null, null, null, null, null]);
    // December 2026 starts on a Tuesday -> 2 blanks first
    const dec = monthGrid({ year: 2026, month: 12 });
    expect(dec[0].slice(0, 3)).toEqual([null, null, '2026-12-01']);
    expect(dec.every((week) => week.length === 7)).toBe(true);
});

test('toDateKey uses the local calendar and pads numbers', () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toDateKey(new Date(2026, 10, 23, 23, 59))).toBe('2026-11-23'); // late evening stays on the same day
});

test('isDateKey accepts real dates only', () => {
    expect(isDateKey('2026-11-23')).toBe(true);
    expect(isDateKey('2028-02-29')).toBe(true);  // leap year
    expect(isDateKey('2026-02-29')).toBe(false); // not a leap year
    expect(isDateKey('2026-13-01')).toBe(false);
    expect(isDateKey('2026-1-5')).toBe(false);
    expect(isDateKey('hello')).toBe(false);
    expect(isDateKey(undefined)).toBe(false);
});

test('addDays crosses months and years', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-11-23', 0)).toBe('2026-11-23');
});

test('addDays is right across clock-change days', () => {
    // Clocks change on Mar 8 and Nov 1, 2026 in North America
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02');
    expect(addDays('2026-11-02', -1)).toBe('2026-11-01');
});

test('formatDay and dayTitle', () => {
    expect(formatDay('2026-11-23')).toBe('Mon, Nov 23');
    expect(dayTitle('2026-11-23', '2026-11-23')).toBe('Today');
    expect(dayTitle('2026-11-22', '2026-11-23')).toBe('Yesterday');
    expect(dayTitle('2026-11-24', '2026-11-23')).toBe('Tomorrow');
    expect(dayTitle('2026-11-20', '2026-11-23')).toBe('Fri, Nov 20');
    expect(dayTitle('2025-12-31', '2026-11-23')).toBe('Wed, Dec 31, 2025');
});
