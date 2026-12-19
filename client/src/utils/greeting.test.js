// Tests for the home page greeting. Run with:   yarn test
import { greetingFor } from './greeting';

// "16:59" -> a Date at 4:59pm on some day (local time, like the phone's clock)
const at = (time) => {
    const [hour, minute] = time.split(':').map(Number);
    return new Date(2026, 11, 19, hour, minute);
};

// test.each runs the same test once per row: [time, expected greeting].
// Most rows sit right on an edge (the last minute before a change, and the first after),
// because that's where mistakes like < vs <= show up.
test.each([
    ['0:00', 'Hello'],          // midnight
    ['4:59', 'Hello'],
    ['5:00', 'Good morning'],
    ['10:59', 'Good morning'],
    ['11:00', 'Hello'],
    ['14:30', 'Hello'],
    ['16:59', 'Hello'],
    ['17:00', 'Good evening'],
    ['21:59', 'Good evening'],
    ['22:00', 'Hello'],
    ['23:59', 'Hello'],
])('at %s it says "%s"', (time, expected) => {
    expect(greetingFor(at(time))).toBe(expected);
});

test('uses the current time when no time is given', () => {
    // Whatever time the test runs at, it must be one of the three
    expect(['Good morning', 'Good evening', 'Hello']).toContain(greetingFor());
});
