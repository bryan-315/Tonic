import { isOldAddress, newAddressFor } from './siteAddress';

test('only the old address counts as old', () => {
    expect(isOldAddress('tonic-supercharged.someone.workers.dev')).toBe(true);
    expect(isOldAddress('tonicmacros.com')).toBe(false);
    expect(isOldAddress('localhost')).toBe(false);
    expect(isOldAddress('workers.dev.example.com')).toBe(false);
});

test('a shared link stays the same link at the new address', () => {
    expect(newAddressFor('/share/abc123')).toBe('https://tonicmacros.com/share/abc123');
    expect(newAddressFor('/')).toBe('https://tonicmacros.com/');
    expect(newAddressFor('/diary/2027-01-02')).toBe('https://tonicmacros.com/');
});
