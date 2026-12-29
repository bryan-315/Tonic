import {
    NO_PICKS, contentsText, countPicks, isFoodPicked, isFolderPicked, toggleFolder, toggleFood, toggleRecipe,
} from './share';

// Meat / Chicken, and Dairy
const folders = [
    { _id: 'meat', name: 'Meat', parentId: null },
    { _id: 'chicken', name: 'Chicken', parentId: 'meat' },
    { _id: 'dairy', name: 'Dairy', parentId: null },
];
const beef = { _id: 'beef', folderId: 'meat' };
const wings = { _id: 'wings', folderId: 'chicken' };
const thigh = { _id: 'thigh', folderId: 'chicken' };
const milk = { _id: 'milk', folderId: 'dairy' };
const oats = { _id: 'oats' };
const foods = [beef, wings, thigh, milk, oats];
const recipes = [{ _id: 'chili', lines: [{ ingredientId: 'beef' }, { ingredientId: 'oats' }, { ingredientId: 'oats' }] }];

const tickedFoods = (picks) => foods.filter((food) => isFoodPicked(picks, folders, food)).map((food) => food._id);

test('ticking a folder ticks everything in it, also in its subfolders', () => {
    const picks = toggleFolder(NO_PICKS, folders, foods, 'meat');
    expect(picks.folderIds).toEqual(['meat']);
    expect(tickedFoods(picks)).toEqual(['beef', 'wings', 'thigh']);
    expect(isFolderPicked(picks, folders, 'chicken')).toBe(true);
});

test('a folder replaces the ticks of what is inside it', () => {
    let picks = toggleFood(NO_PICKS, folders, foods, beef);
    picks = toggleFood(picks, folders, foods, oats);
    picks = toggleFolder(picks, folders, foods, 'chicken');
    picks = toggleFolder(picks, folders, foods, 'meat');
    expect(picks).toEqual({ foodIds: ['oats'], folderIds: ['meat'], recipeIds: [] });
});

test('unticking one food of a ticked folder keeps the others', () => {
    let picks = toggleFolder(NO_PICKS, folders, foods, 'meat');
    picks = toggleFood(picks, folders, foods, wings);
    expect(picks.folderIds).toEqual([]);
    expect(tickedFoods(picks)).toEqual(['beef', 'thigh']);
});

test('unticking a subfolder keeps the rest of the folder around it', () => {
    let picks = toggleFolder(NO_PICKS, folders, foods, 'meat');
    picks = toggleFolder(picks, folders, foods, 'chicken');
    expect(tickedFoods(picks)).toEqual(['beef']);
});

test('ticking twice goes back to nothing', () => {
    expect(toggleFolder(toggleFolder(NO_PICKS, folders, foods, 'meat'), folders, foods, 'meat')).toEqual(NO_PICKS);
    expect(toggleFood(toggleFood(NO_PICKS, folders, foods, oats), folders, foods, oats)).toEqual(NO_PICKS);
    expect(toggleRecipe(toggleRecipe(NO_PICKS, 'chili'), 'chili')).toEqual(NO_PICKS);
});

test('counts each food once, and the ones a recipe brings along', () => {
    let picks = toggleRecipe(NO_PICKS, 'chili');
    expect(countPicks(picks, folders, foods, recipes)).toEqual({ recipes: 1, foods: 2, extra: 2 });
    picks = toggleFolder(picks, folders, foods, 'meat'); // beef is in the folder AND in the recipe
    expect(countPicks(picks, folders, foods, recipes)).toEqual({ recipes: 1, foods: 4, extra: 1 });
});

test('says what a link holds', () => {
    expect(contentsText(1, 3)).toBe('1 recipe and 3 foods');
    expect(contentsText(0, 1)).toBe('1 food');
    expect(contentsText(2, 0)).toBe('2 recipes');
});
