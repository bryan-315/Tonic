import {
    RANGES, makeBars, barsSpan, periodText, dayTotals, barValues, summary, makeScale,
} from './progress';

const TODAY = '2026-12-26'; // a Saturday
const food = (date, calories, protein) => ({ date, type: 'recipe', macros: { calories, protein } });
const weight = (date, value, unit = 'lbs') => ({ date, type: 'weight', value, unit });

describe('makeBars', () => {
    test('week: the last 7 days, ending today', () => {
        const bars = makeBars('week', 0, TODAY);
        expect(bars.map((bar) => bar.days)).toEqual([
            ['2026-12-20'], ['2026-12-21'], ['2026-12-22'], ['2026-12-23'],
            ['2026-12-24'], ['2026-12-25'], ['2026-12-26'],
        ]);
        expect(bars.map((bar) => bar.tick)).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
        expect(bars.map((bar) => bar.isToday)).toEqual([false, false, false, false, false, false, true]);
        expect(bars[0].label).toBe('Sun, Dec 20');
    });

    test('going back shows the 7 days before, with no overlap', () => {
        expect(barsSpan(makeBars('week', 1, TODAY))).toEqual({ first: '2026-12-13', last: '2026-12-19' });
    });

    test('month: 30 days, with a date under every 7th', () => {
        const bars = makeBars('month', 0, TODAY);
        expect(barsSpan(bars)).toEqual({ first: '2026-11-27', last: TODAY });
        expect(bars.map((bar) => bar.tick).filter(Boolean))
            .toEqual(['Dec 2', 'Dec 9', 'Dec 16', 'Dec 23']);
    });

    test('6 months: whole weeks from Sunday, the current one stops at today', () => {
        const wednesday = '2026-12-23';
        const last = makeBars('half', 0, wednesday)[25];
        expect(last.days).toEqual(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23']);
        expect(last.label).toBe('Dec 20 – Dec 26');
        expect(makeBars('half', 0, TODAY)[0].days).toHaveLength(7);
    });

    test('year: 12 months, the current one stops at today', () => {
        const bars = makeBars('year', 0, '2026-02-10');
        expect(bars[0].label).toBe('March 2025');
        expect(bars[11].days).toHaveLength(10);
        expect(makeBars('year', 1, '2026-02-10')[11].label).toBe('February 2025');
    });

    // A missing or doubled day (e.g. when the clocks change) would make the averages wrong
    test.each(Object.keys(RANGES))('%s: no day is missing or doubled, over two pages', (range) => {
        const days = [1, 0].flatMap((back) => makeBars(range, back, TODAY)).flatMap((bar) => bar.days);
        expect(new Set(days).size).toBe(days.length);
        const oneDay = 24 * 60 * 60 * 1000;
        const span = (Date.parse(days[days.length - 1]) - Date.parse(days[0])) / oneDay + 1;
        expect(days.length).toBe(span);
    });
});

test('periodText', () => {
    expect(periodText('year', makeBars('year', 0, TODAY))).toBe('Jan – Dec 2026');
    expect(periodText('year', makeBars('year', 0, '2026-02-10'))).toBe('Mar 2025 – Feb 2026');
    expect(periodText('week', makeBars('week', 0, '2020-12-26'))).toBe('Dec 20 – Dec 26, 2020');
});

describe('dayTotals', () => {
    test('adds up the food of a day, and converts the weight', () => {
        const totals = dayTotals([
            food('2026-12-24', 500, 40), food('2026-12-24', 300, 10), weight('2026-12-24', 100, 'kg'),
        ], 'lbs');
        expect(totals['2026-12-24']).toMatchObject({ calories: 800, protein: 50 });
        expect(totals['2026-12-24'].weight).toBeCloseTo(220.46, 1);
    });

    test('a day with only a note or a weight has no calories (not 0)', () => {
        const totals = dayTotals([
            { date: '2026-12-24', type: 'note', text: 'hi' }, weight('2026-12-25', 180),
        ], 'lbs');
        expect(totals['2026-12-24'].calories).toBeUndefined();
        expect(totals['2026-12-25']).toEqual({ weight: 180 });
    });
});

describe('barValues and summary', () => {
    const entries = [
        food('2026-12-21', 2000, 150), food('2026-12-24', 2400, 170), food(TODAY, 600, 30),
        weight('2026-12-21', 182), weight(TODAY, 180.5),
    ];
    const totals = dayTotals(entries, 'lbs');
    const week = makeBars('week', 0, TODAY);

    test('empty days are gaps, and today shows what is logged so far', () => {
        expect(barValues(week, totals, 'calories', TODAY).map((bar) => bar.value))
            .toEqual([null, 2000, null, null, 2400, null, 600]);
    });

    test('the average skips empty days and today', () => {
        expect(summary(week, totals, 'calories', TODAY)).toEqual({ average: 2200, count: 2 });
        expect(summary(week, totals, 'protein', TODAY)).toEqual({ average: 160, count: 2 });
    });

    test('a month bar is the average per logged day, without today', () => {
        const december = barValues(makeBars('year', 0, TODAY), totals, 'calories', TODAY)[11];
        expect(december).toEqual({ value: 2200, count: 2 });
    });

    test('weight: the latest (today counts) and the change', () => {
        expect(summary(week, totals, 'weight', TODAY)).toEqual({ latest: 180.5, change: -1.5, count: 2 });
    });

    test('one weight has no change, and an empty diary gives null', () => {
        expect(summary(week, dayTotals([weight(TODAY, 180)], 'lbs'), 'weight', TODAY).change).toBeNull();
        expect(summary(week, {}, 'weight', TODAY)).toEqual({ latest: null, change: null, count: 0 });
        expect(summary(week, {}, 'calories', TODAY)).toEqual({ average: null, count: 0 });
    });
});

describe('makeScale', () => {
    const scale = (numbers, what = 'calories') => makeScale(numbers.map((value) => ({ value })), what);

    test('food starts at 0 and ends on a round number', () => {
        expect(scale([1900, null, 2450])).toEqual({ min: 0, max: 3000, ticks: [0, 1000, 2000, 3000] });
        expect(scale([160, 175]).ticks).toEqual([0, 50, 100, 150, 200]);
    });

    test('weight zooms in, but never on less than 3', () => {
        const { min, max } = scale([180.4, 180.6], 'weight');
        expect(max - min).toBeGreaterThanOrEqual(3);
        expect(min).toBeGreaterThan(170);
    });

    test('nothing logged gives null, and a day of 0 kcal still works', () => {
        expect(scale([null, null])).toBeNull();
        expect(scale([0]).max).toBeGreaterThan(0);
    });

    test('any numbers fit inside, with 2 to 5 lines', () => {
        for (let i = 1; i < 400; i++) {
            for (const what of ['calories', 'weight']) {
                const numbers = [i * 7.3, i * 7.3 + (i % 23)];
                const { min, max, ticks } = scale(numbers, what);
                expect(min).toBeLessThanOrEqual(numbers[0]);
                expect(max).toBeGreaterThanOrEqual(numbers[1]);
                expect(ticks.length).toBeGreaterThanOrEqual(2);
                expect(ticks.length).toBeLessThanOrEqual(5);
            }
        }
    });
});
