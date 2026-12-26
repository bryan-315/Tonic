import {
    NO_FOLDER, folderUrl, foldersInside, folderPath, folderPathText, folderOptions,
    foodsDirectlyIn, foodsAnywhereIn,
} from './folders';

// Meat / Chicken / Frozen, and Dairy
const meat = { _id: 'm', name: 'Meat', parentId: null };
const chicken = { _id: 'c', name: 'chicken', parentId: 'm' };
const beef = { _id: 'b', name: 'Beef', parentId: 'm' };
const frozen = { _id: 'f', name: 'Frozen', parentId: 'c' };
const dairy = { _id: 'd', name: 'Dairy', parentId: null };
const folders = [meat, chicken, beef, frozen, dairy];

const foods = [
    { name: 'Turkey', folderId: 'm' },
    { name: 'Nuggets', folderId: 'f' },
    { name: 'Milk', folderId: 'd' },
    { name: 'Oats' },                          // saved before folders existed
    { name: 'Rice', folderId: null },          // taken out of its folder
    { name: 'Old thing', folderId: 'gone' },   // its folder doesn't exist anymore
];
const names = (list) => list.map((item) => item.name);

test('the address of a folder, and of the top', () => {
    expect(folderUrl('m')).toBe('/foods?view=folders&folder=m');
    expect(folderUrl(null)).toBe('/foods?view=folders');
});

test('folders directly inside, A to Z ignoring capitals', () => {
    expect(names(foldersInside(folders, null))).toEqual(['Dairy', 'Meat']);
    expect(names(foldersInside(folders, 'm'))).toEqual(['Beef', 'chicken']);
    expect(foldersInside(folders, 'f')).toEqual([]);
});

test('the path goes from the top down to the folder', () => {
    expect(names(folderPath(folders, 'f'))).toEqual(['Meat', 'chicken', 'Frozen']);
    expect(folderPathText(folders, 'f')).toBe('Meat / chicken / Frozen');
    expect(folderPath(folders, 'gone')).toEqual([]);
    expect(folderPathText(folders, undefined)).toBe('');
});

test('broken data (two folders inside each other) does not loop forever', () => {
    const loop = [{ _id: 'x', name: 'X', parentId: 'y' }, { _id: 'y', name: 'Y', parentId: 'x' }];
    expect(folderPath(loop, 'x')).toHaveLength(2);
});

test('dropdown options: each folder is followed by the ones inside it', () => {
    expect(folderOptions(folders).map((option) => option.label)).toEqual([
        'Dairy', 'Meat', 'Meat / Beef', 'Meat / chicken', 'Meat / chicken / Frozen',
    ]);
    expect(folderOptions([])).toEqual([]);
});

test('foods directly in a folder leave out the subfolders', () => {
    expect(names(foodsDirectlyIn(foods, folders, 'm'))).toEqual(['Turkey']);
});

test('foods anywhere in a folder include the subfolders', () => {
    expect(names(foodsAnywhereIn(foods, folders, 'm'))).toEqual(['Turkey', 'Nuggets']);
    expect(names(foodsAnywhereIn(foods, folders, 'b'))).toEqual([]);
});

test('"Not in a folder" has old foods, foods taken out, and foods whose folder is gone', () => {
    const expected = ['Oats', 'Rice', 'Old thing'];
    expect(names(foodsDirectlyIn(foods, folders, NO_FOLDER))).toEqual(expected);
    expect(names(foodsAnywhereIn(foods, folders, NO_FOLDER))).toEqual(expected);
});
