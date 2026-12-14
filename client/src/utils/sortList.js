// Search, sort and "favourites first" for the ingredient and recipe lists.
// Plain functions (no React), so they're easy to test (see sortList.test.js).

// The sort choices in the dropdown: [value saved in Settings, text shown]
export const SORT_OPTIONS = [
    ['az', 'A to Z'],
    ['newest', 'Newest first'],
    ['oldest', 'Oldest first'],
];

// When something was added, in seconds.
// Every MongoDB _id starts with the time it was created: its first 8 characters are the
// seconds since 1970, written in hexadecimal (base 16). So even ingredients saved before
// we stored a `createdAt` date can be sorted by when they were added.
//   "6758f0a1..." -> parseInt("6758f0a1", 16) -> 1733882017 (Dec 2024)
export const addedTime = (item) => parseInt(String(item._id).slice(0, 8), 16) || 0;

// A to Z the way the server does it: capitals don't matter ("apple" before "Banana").
// sensitivity 'accent' = same rule as the server's collation (strength 2).
const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'accent' });

// Does this name match what's typed in the search box?
// Ignores capitals and spaces around the text ("  OAT" finds "Oats").
export const matchesSearch = (name, search) =>
    name.toLowerCase().includes(search.trim().toLowerCase());

// A sorted COPY of the list (never changes the original: React state must not be changed in place)
export const sortItems = (items, sortBy) => {
    const copy = [...items];
    if (sortBy === 'newest') return copy.sort((a, b) => addedTime(b) - addedTime(a));
    if (sortBy === 'oldest') return copy.sort((a, b) => addedTime(a) - addedTime(b));
    return copy.sort(byName); // 'az', and anything unknown (e.g. an old saved setting)
};

// Favourites pinned to the top, everything else after, each group keeping its order
export const favoritesFirst = (items) => [
    ...items.filter((item) => item.favorite === true),
    ...items.filter((item) => item.favorite !== true),
];
