// Tests for the number-box helpers. Run with `yarn test` in the client folder.
import { toNumber, isNumberText, numberOrNaN } from './numberText';

test('toNumber reads normal numbers and commas', () => {
    expect(toNumber('30')).toBe(30);
    expect(toNumber(' 2.5 ')).toBe(2.5);
    expect(toNumber('1,5')).toBe(1.5); // comma keyboards
});

test('isNumberText says yes only to real numbers', () => {
    expect(isNumberText('30')).toBe(true);
    expect(isNumberText('1,5')).toBe(true);
    expect(isNumberText('abc')).toBe(false);
    expect(isNumberText('12g')).toBe(false);
    expect(isNumberText('')).toBe(false);    // blank is not a number (Number("") would be 0!)
    expect(isNumberText('   ')).toBe(false);
});

test('numberOrNaN gives a number, or NaN for anything else (blank included)', () => {
    expect(numberOrNaN('400')).toBe(400);
    expect(numberOrNaN('1,5')).toBe(1.5);
    expect(numberOrNaN('abc')).toBeNaN();
    expect(numberOrNaN('')).toBeNaN();       // NOT 0: a box being typed in shouldn't count as zero
});
