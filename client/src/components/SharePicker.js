import { useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';

import DiarySheet from './DiarySheet';
import Icon from './Icon';
import Loading from './Loading';
import useCachedFetch from '../utils/useCachedFetch';
import useSendJson from '../utils/useSendJson';
import { matchesSearch, sortItems } from '../utils/sortList';
import { folderOptions, foodsAnywhereIn } from '../utils/folders';
import {
    NO_PICKS, contentsText, countPicks, isFolderPicked, isFoodPicked, toggleFolder, toggleFood, toggleRecipe,
} from '../utils/share';

import pageStyles from '../styles/Ingredients.module.css';
import pickerStyles from '../styles/IngredientPicker.module.css';
import styles from '../styles/Share.module.css';

// "What do you want to share?": tick foods, whole folders and recipes, for one link.
//
// Props:
//   startTab:      'foods' or 'recipes'
//   startFolderId: a folder that's already ticked (when opened from inside it), or null
//   onMade(share): the link is ready
//   onClose():     close without making one
const SharePicker = ({ startTab, startFolderId = null, onMade, onClose }) => {
    const send = useSendJson();
    const [tab, setTab] = useState(startTab);
    const [search, setSearch] = useState('');
    const [picks, setPicks] = useState(
        startFolderId ? { ...NO_PICKS, folderIds: [startFolderId] } : NO_PICKS
    );
    const [busy, setBusy] = useState(false);

    // All three, because ticks on both tabs go in the same link
    const foodData = useCachedFetch('/api/ingredients');
    const folderData = useCachedFetch('/api/folders');
    const recipeData = useCachedFetch('/api/recipes');
    const error = foodData.error || folderData.error || recipeData.error;
    const ready = !error && foodData.data && folderData.data && recipeData.data;
    const foods = ready ? foodData.data.ingredients : [];
    const folders = ready ? folderData.data.folders : [];
    const recipes = ready ? recipeData.data.recipes : [];

    const onRecipes = tab === 'recipes';
    const matching = (items) => items.filter((item) => matchesSearch(item.name, search));
    const shownRecipes = sortItems(matching(recipes), 'az');
    const shownFoods = sortItems(matching(foods), 'az');
    // Every folder with its full path ("Meat / Chicken"), without the empty ones
    const shownFolders = folderOptions(folders)
        .map((option) => ({ ...option, count: foodsAnywhereIn(foods, folders, option.id).length }))
        .filter((option) => option.count > 0 && matchesSearch(option.label, search));

    const counts = countPicks(picks, folders, foods, recipes);
    const nothing = counts.recipes === 0 && counts.foods === 0;
    const hasAny = onRecipes ? recipes.length > 0 : foods.length > 0;
    const hasShown = onRecipes ? shownRecipes.length > 0 : shownFoods.length + shownFolders.length > 0;

    const handleMake = async () => {
        setBusy(true);
        try {
            const data = await send('/api/shares', 'POST', picks);
            onMade(data.share);
        } catch (err) {
            toast.error(err.message);
            setBusy(false); // still open, with the ticks kept, so you can try again
        }
    };

    // Drawn at the end of <body> so each tab can have its own colour (see ShareLinkDialog.js)
    return createPortal(
        <div className={onRecipes ? 'recipe-colors' : undefined}>
            <DiarySheet
                title="What do you want to share?"
                onClose={onClose}
                top={(
                    <>
                        <div className={styles.tabs}>
                            <button
                                type="button"
                                className={`${styles.tab} ${onRecipes ? '' : styles.tabOn}`}
                                aria-pressed={!onRecipes}
                                onClick={() => setTab('foods')}
                            >
                                Foods
                            </button>
                            <button
                                type="button"
                                className={`${styles.tab} ${onRecipes ? styles.tabOn : ''}`}
                                aria-pressed={onRecipes}
                                onClick={() => setTab('recipes')}
                            >
                                Recipes
                            </button>
                        </div>
                        <input
                            className={pickerStyles.search}
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={onRecipes ? 'Search my recipes' : 'Search my foods'}
                            aria-label={onRecipes ? 'Search my recipes' : 'Search my foods'}
                            autoComplete="off"
                        />
                    </>
                )}
                footer={(
                    <>
                        {counts.extra > 0 && (
                            <p className={styles.extra}>
                                + {counts.extra} food{counts.extra === 1 ? '' : 's'} used in the recipes, added for you
                            </p>
                        )}
                        <button
                            type="button"
                            className={pickerStyles.addBtn}
                            onClick={handleMake}
                            disabled={nothing || busy}
                        >
                            {busy && 'Making the link…'}
                            {!busy && (nothing
                                ? 'Tap things to pick them'
                                : `Share ${contentsText(counts.recipes, counts.foods)}`)}
                        </button>
                    </>
                )}
            >
                {error && <p className={pageStyles.errorBox} role="alert">{error}</p>}
                {!error && !ready && <Loading message="Loading..." />}
                {ready && !hasAny && (
                    <p className={pickerStyles.message}>
                        You don't have any {onRecipes ? 'recipes' : 'foods'} yet.
                    </p>
                )}
                {ready && hasAny && !hasShown && (
                    <p className={pickerStyles.message}>Nothing matches "{search.trim()}".</p>
                )}

                <ul className={pickerStyles.list}>
                    {!onRecipes && shownFolders.map((folder) => (
                        <PickRow
                            key={folder.id}
                            name={<><Icon name="folder" /> {folder.label}</>}
                            text={`Whole folder, ${folder.count} food${folder.count === 1 ? '' : 's'}`}
                            ticked={isFolderPicked(picks, folders, folder.id)}
                            onTap={() => setPicks((prev) => toggleFolder(prev, folders, foods, folder.id))}
                        />
                    ))}
                    {!onRecipes && shownFoods.map((food) => (
                        <PickRow
                            key={food._id}
                            name={food.name}
                            ticked={isFoodPicked(picks, folders, food)}
                            onTap={() => setPicks((prev) => toggleFood(prev, folders, foods, food))}
                        />
                    ))}
                    {onRecipes && shownRecipes.map((recipe) => (
                        <PickRow
                            key={recipe._id}
                            name={recipe.name}
                            text={`${recipe.lines.length} ingredient${recipe.lines.length === 1 ? '' : 's'}`}
                            ticked={picks.recipeIds.includes(recipe._id)}
                            onTap={() => setPicks((prev) => toggleRecipe(prev, recipe._id))}
                        />
                    ))}
                </ul>
            </DiarySheet>
        </div>,
        document.body
    );
};

// One row to tick. Same look as the other pickers.
const PickRow = ({ name, text, ticked, onTap }) => (
    <li>
        {/* aria-pressed tells screen readers whether it's ticked */}
        <button
            type="button"
            className={`${pickerStyles.row} ${ticked ? pickerStyles.rowSelected : ''}`}
            onClick={onTap}
            aria-pressed={ticked}
        >
            <span className={pickerStyles.check} aria-hidden="true">{ticked && <Icon name="check" />}</span>
            <span className={pickerStyles.rowText}>
                <span className={pickerStyles.name}>{name}</span>
                {text && <span className={pickerStyles.serving}>{text}</span>}
            </span>
        </button>
    </li>
);

export default SharePicker;
