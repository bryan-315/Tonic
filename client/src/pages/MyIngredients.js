import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';

import Loading from '../components/Loading';
import OnlineLink from '../components/OnlineLink';
import ShareButton from '../components/ShareButton';
import ListTools from '../components/ListTools';
import FoodCard from '../components/FoodCard';
import FolderBrowser from '../components/FolderBrowser';
import useCachedFetch from '../utils/useCachedFetch';
import useFavoriteToggle from '../utils/useFavoriteToggle';
import { matchesSearch, sortItems, favoritesFirst } from '../utils/sortList';
import {
    NO_FOLDER, folderUrl, folderPath, folderPathText, foodsDirectlyIn, foodsAnywhereIn,
} from '../utils/folders';

import styles from '../styles/Ingredients.module.css';
import folderStyles from '../styles/Folders.module.css';
import shareStyles from '../styles/Share.module.css';

// "My Foods" (called ingredients in the code): the logged-in user's saved foods.
// Two views, chosen by the address so the Back button works between them:
//   /foods                          All foods: every food, always
//   /foods?view=folders             the top folders, and "Not in a folder"
//   /foods?view=folders&folder=ID   inside a folder
// Favourites (★) are pinned to the top; the rest follow the sort chosen in the dropdown.
// Handles the four list states: loading, error, empty, results (plus "nothing matches the search").
const MyIngredients = () => {
    // Hooks first, before any early return
    const { user } = useAuth();
    const { settings, updateSettings } = useSettings();
    const [search, setSearch] = useState('');
    const location = useLocation();
    const [params] = useSearchParams(); // the part of the address after the "?"
    const inFolders = params.get('view') === 'folders';
    const folderId = params.get('folder'); // null = the top

    // Shows the copy saved on the phone first (works offline), then the latest from the server.
    // See utils/useCachedFetch.js. (Logged out, it loads nothing.)
    const { data, error: foodsError, updateData, reload } = useCachedFetch('/api/ingredients');
    const ingredients = data ? data.ingredients : null; // null = still loading
    const {
        data: folderData, error: foldersError, updateData: updateFolders, reload: reloadFolders,
    } = useCachedFetch('/api/folders');
    const folders = folderData ? folderData.folders : null;
    // Tap ☆ / ★ (see utils/useFavoriteToggle.js)
    const toggleFavorite = useFavoriteToggle({ apiPath: '/api/ingredients', listKey: 'ingredients', updateData });

    if (!user) {
        return (
            <p className={styles.prompt}>
                <Link to="/login">Log in</Link> to see your foods.
            </p>
        );
    }

    // "All foods" doesn't need the folders, so a problem with them doesn't stop it
    const error = foodsError || (inFolders ? foldersError : '');
    const loading = !error && (ingredients === null || (inFolders && folders === null));
    const ready = !error && !loading;
    const searching = search.trim() !== '';

    // A folder that was deleted (an old bookmark, or deleted on another device)
    const folderGone = ready && inFolders && folderId !== null && folderId !== NO_FOLDER
        && folderPath(folders, folderId).length === 0;

    // 1. The foods this view is about
    let candidates = [];
    if (ready) {
        if (!inFolders) candidates = ingredients;
        // The top of Folders: only folders are listed, but a search there looks through every food
        else if (folderId === null) candidates = searching ? ingredients : [];
        // In a folder: its own foods. A search also looks in its subfolders.
        else if (searching) candidates = foodsAnywhereIn(ingredients, folders, folderId);
        else candidates = foodsDirectlyIn(ingredients, folders, folderId);
    }
    // 2. Only the ones matching the search, sorted, favourites on top
    const shown = favoritesFirst(
        sortItems(candidates.filter((ing) => matchesSearch(ing.name, search)), settings.ingredientSort)
    );

    // Said when the open folder has nothing at all in it
    const emptyFolder = ready && inFolders && !folderGone && !searching && folderId !== null
        && foodsDirectlyIn(ingredients, folders, folderId).length === 0
        && !folders.some((folder) => folder.parentId === folderId);

    return (
        <div className={styles.page}>
            <div className={styles.header}>
                <h2 className={styles.heading}>My Foods</h2>
                <div className={shareStyles.headerButtons}>
                    {/* Inside a folder, that folder starts ticked. The key = a fresh button per folder. */}
                    {ready && ingredients.length > 0 && (
                        <ShareButton
                            key={folderId || 'all'}
                            startTab="foods"
                            startFolderId={folderId === NO_FOLDER || folderGone ? null : folderId}
                        />
                    )}
                    <OnlineLink
                        to="/foods/new"
                        // Made from inside a folder: the new food starts in it, and saving comes back here
                        state={{
                            from: location.pathname + location.search,
                            folderId: folderId === NO_FOLDER ? null : folderId,
                        }}
                        className={styles.newBtn}
                        offlineMessage="Adding a food needs a connection."
                    >
                        + New
                    </OnlineLink>
                </div>
            </div>

            {/* All foods | Folders. Links, not buttons: each view has its own address. */}
            <nav className={folderStyles.views} aria-label="How to show my foods">
                <Link
                    to="/foods"
                    className={`${folderStyles.view} ${inFolders ? '' : folderStyles.viewOn}`}
                    aria-current={inFolders ? undefined : 'page'}
                >
                    All foods
                </Link>
                <Link
                    to={folderUrl(null)}
                    className={`${folderStyles.view} ${inFolders ? folderStyles.viewOn : ''}`}
                    aria-current={inFolders ? 'page' : undefined}
                >
                    Folders
                </Link>
            </nav>

            {/* 1. Error */}
            {error && <p className={styles.errorBox} role="alert">{error}</p>}

            {/* 2. Loading */}
            {loading && <Loading message="Loading your foods..." />}

            {/* 3. Empty */}
            {ready && !inFolders && ingredients.length === 0 && (
                <p className={styles.empty}>
                    No foods yet.<br />
                    Add the things you eat often, like oats, eggs, your protein powder or a pizza slice.
                </p>
            )}
            {folderGone && (
                <p className={styles.prompt}>
                    This folder doesn't exist anymore.<br />
                    <Link to={folderUrl(null)}>Back to my folders</Link>
                </p>
            )}

            {/* 4. Results: search + sort, then the folders (in that view), then the food cards */}
            {ready && !folderGone && (
                <>
                    {ingredients.length > 0 && (
                        <ListTools
                            what="foods"
                            search={search}
                            onSearch={setSearch}
                            sortBy={settings.ingredientSort}
                            onSort={(value) => updateSettings({ ingredientSort: value })}
                        />
                    )}

                    {inFolders && (
                        <FolderBrowser
                            // A new key = a fresh component for each folder, so a pop-up left open closes
                            // when the phone's Back button goes to another folder
                            key={folderId || 'top'}
                            folders={folders}
                            foods={ingredients}
                            folderId={folderId}
                            updateFolders={updateFolders}
                            updateFoods={updateData}
                            onDeleted={() => {
                                reload();
                                reloadFolders();
                            }}
                            showFolders={!searching}
                        />
                    )}

                    {inFolders && folderId === null && !searching && folders.length === 0 && (
                        <p className={styles.empty}>
                            No folders yet.<br />
                            Make some to sort your foods your way, like Meat, Dairy or Snacks.
                        </p>
                    )}
                    {emptyFolder && (
                        <p className={styles.empty}>
                            {folderId === NO_FOLDER ? 'Every food is in a folder.' : 'This folder is empty. Tap "+ Add foods" to fill it.'}
                        </p>
                    )}

                    {/* Foods exist, but none match the search */}
                    {searching && ingredients.length > 0 && shown.length === 0 && (
                        <p className={styles.empty}>No foods match "{search.trim()}".</p>
                    )}

                    <ul className={styles.list}>
                        {shown.map((ingredient) => (
                            <FoodCard
                                key={ingredient._id}
                                food={ingredient}
                                onToggleFavorite={toggleFavorite}
                                from={location.pathname + location.search}
                                // A folder search can find foods in subfolders, so say where each one is
                                folderText={inFolders && searching
                                    ? folderPathText(folders, ingredient.folderId)
                                    : ''}
                            />
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
};

export default MyIngredients;
