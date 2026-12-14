import { addedTime, matchesSearch, sortItems, favoritesFirst } from './sortList';

// Made-up IDs: the first 8 characters are the time they were added (bigger = newer)
const oats = { _id: '650000000000000000000001', name: 'oats' };
const banana = { _id: '670000000000000000000002', name: 'Banana' };
const whey = { _id: '660000000000000000000003', name: 'Whey', favorite: true };
const list = [oats, banana, whey];

test('reads the time an item was added from its ID', () => {
    expect(addedTime(banana)).toBeGreaterThan(addedTime(whey));
    expect(addedTime(whey)).toBeGreaterThan(addedTime(oats));
});

test('A to Z ignores capitals', () => {
    expect(sortItems(list, 'az').map((i) => i.name)).toEqual(['Banana', 'oats', 'Whey']);
});

test('newest first and oldest first', () => {
    expect(sortItems(list, 'newest').map((i) => i.name)).toEqual(['Banana', 'Whey', 'oats']);
    expect(sortItems(list, 'oldest').map((i) => i.name)).toEqual(['oats', 'Whey', 'Banana']);
});

test('an unknown sort falls back to A to Z, and the original list is not changed', () => {
    expect(sortItems(list, 'something old').map((i) => i.name)).toEqual(['Banana', 'oats', 'Whey']);
    expect(list.map((i) => i.name)).toEqual(['oats', 'Banana', 'Whey']);
});

test('favourites go first, and each group keeps its order', () => {
    const sorted = favoritesFirst(sortItems(list, 'az'));
    expect(sorted.map((i) => i.name)).toEqual(['Whey', 'Banana', 'oats']);
});

test('search ignores capitals and spaces around the text', () => {
    expect(matchesSearch('Oats', '  OAT ')).toBe(true);
    expect(matchesSearch('Oats', 'whey')).toBe(false);
    expect(matchesSearch('Oats', '')).toBe(true); // empty search shows everything
});
