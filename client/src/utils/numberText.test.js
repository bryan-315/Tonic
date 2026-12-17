// Tests for the number-box helpers. Run with `yarn test` in the client folder.
import { toNumber, isNumberText, numberOrNaN, lineAmountError } from './numberText';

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

describe('lineAmountError', () => {
    const nameOf = (line) => line.name;
    const tip = 'Put 0 to leave it out.';

    test('0 is allowed, like any number of 0 or more', () => {
        expect(lineAmountError([{ name: 'Yogurt', amount: '170' }, { name: 'Biscoff', amount: '0' }], nameOf, tip)).toBe('');
        expect(lineAmountError([{ name: 'Oil', amount: '0,5' }], nameOf, tip)).toBe('');
    });

    test('an empty box names the line and suggests 0', () => {
        const message = lineAmountError([{ name: 'Yogurt', amount: '170' }, { name: 'Biscoff', amount: '  ' }], nameOf, tip);
        expect(message).toBe('Line 2 (Biscoff): the amount is empty. Put 0 to leave it out.');
    });

    test('text and negative numbers are refused', () => {
        expect(lineAmountError([{ name: 'Rice cake', amount: 'abc' }], nameOf, tip)).toMatch(/Line 1 \(Rice cake\).*0 or more/);
        expect(lineAmountError([{ name: 'Rice cake', amount: '-5' }], nameOf, tip)).toMatch(/0 or more/);
    });
});
