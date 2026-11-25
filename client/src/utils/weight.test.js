import { convertWeight, roundWeight, weightText } from './weight';

test('convertWeight between lbs and kg', () => {
    expect(convertWeight(180, 'lbs', 'lbs')).toBe(180);
    expect(roundWeight(convertWeight(180, 'lbs', 'kg'))).toBe(81.6);
    expect(roundWeight(convertWeight(100, 'kg', 'lbs'))).toBe(220.5);
});

test('converting there and back gives the same number', () => {
    expect(roundWeight(convertWeight(convertWeight(182.4, 'lbs', 'kg'), 'kg', 'lbs'))).toBe(182.4);
});

test('weightText shows a saved weight in the chosen unit', () => {
    expect(weightText({ value: 180, unit: 'lbs' }, 'kg')).toBe('81.6');
    expect(weightText({ value: 182.4, unit: 'lbs' }, 'lbs')).toBe('182.4');
    expect(weightText({ value: 80, unit: 'kg' }, 'kg')).toBe('80');
});
