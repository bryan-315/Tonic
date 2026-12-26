import { useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import AddFoodsSheet from './AddFoodsSheet';
import FolderDialog from './FolderDialog';
import Icon from './Icon';
import needsConnection from '../utils/needsConnection';
import { useServerReachable } from '../utils/connection';
import useSendJson from '../utils/useSendJson';
import {
    MAX_FOLDER_DEPTH, NO_FOLDER, folderUrl, foldersInside, folderPath, foodsAnywhereIn,
} from '../utils/folders';

import pageStyles from '../styles/Ingredients.module.css';
import styles from '../styles/Folders.module.css';

// The top part of the Folders view on My Foods: where you are (Folders / Meat / Chicken),
// the ⚙, "+ Add foods" and "+ New folder" buttons, and the folders inside this one.
// The foods themselves are listed below it by the page (MyIngredients.js).
//
// Props:
//   folders, foods:  everything the user has
//   folderId:        the open folder; null = the top; NO_FOLDER = "Not in a folder"
//   updateFolders:   updateData from useCachedFetch('/api/folders')
//   updateFoods:     updateData from useCachedFetch('/api/ingredients')
//   onDeleted():     a folder was deleted, so foods and folders moved: load both again
//   showFolders:     false while searching (the results are foods only)
const FolderBrowser = ({ folders, foods, folderId, updateFolders, updateFoods, onDeleted, showFolders }) => {
    const send = useSendJson();
    const online = useServerReachable();
    const navigate = useNavigate();
    const [dialog, setDialog] = useState(null); // null, 'add', 'new' or 'settings'

    // useCallback: the pop-up uses this in its own useEffect (for the Escape key)
    const closeDialog = useCallback(() => setDialog(null), []);

    const atTop = folderId === null;
    const path = folderPath(folders, folderId); // [] at the top and for "Not in a folder"
    const folder = path[path.length - 1] || null;      // the open folder
    const parent = path[path.length - 2] || null;      // the one around it
    const canAddFolder = atTop || (folder && path.length < MAX_FOLDER_DEPTH);
    const looseCount = foodsAnywhereIn(foods, folders, NO_FOLDER).length;

    // Changing folders needs a connection, like every other change to foods
    const openDialog = (which) => {
        if (!online) {
            needsConnection('Changing folders needs a connection.');
            return;
        }
        setDialog(which);
    };

    // Put many foods in this folder at once
    const addFoods = async (ids) => {
        const data = await send('/api/folders/move-foods', 'POST', { ingredientIds: ids, folderId: folder._id });
        // Same change on screen (and in the copy on the phone), without loading everything again
        updateFoods((current) => ({
            ...current,
            ingredients: current.ingredients.map((food) =>
                (ids.includes(food._id) ? { ...food, folderId: folder._id } : food)),
        }));
        closeDialog();
        toast.success(data.message);
    };

    const createFolder = async (name) => {
        const data = await send('/api/folders', 'POST', { name, parentId: folderId });
        updateFolders((current) => ({ ...current, folders: [...current.folders, data.folder] }));
        closeDialog();
        toast.success(`${data.folder.name} created!`);
    };

    const renameFolder = async (name) => {
        const data = await send(`/api/folders/${folder._id}`, 'PATCH', { name });
        updateFolders((current) => ({
            ...current,
            folders: current.folders.map((one) => (one._id === folder._id ? data.folder : one)),
        }));
        closeDialog();
        toast.success('Folder renamed');
    };

    const deleteFolder = async () => {
        const data = await send(`/api/folders/${folder._id}`, 'DELETE');
        closeDialog();
        toast.success(data.message);
        // Go to the folder around it, where everything moved to. `replace` swaps the address
        // instead of adding one, so Back doesn't lead to the folder that's gone.
        navigate(folderUrl(folder.parentId), { replace: true });
        onDeleted();
    };

    return (
        <>
            {/* Where you are. At the top there's nothing to go back to, so it's hidden. */}
            {!atTop && (
                <div className={styles.pathRow}>
                    <nav className={styles.path} aria-label="Folder path">
                        <Link to={folderUrl(null)}>Folders</Link>
                        {path.slice(0, -1).map((one) => (
                            <span key={one._id}>
                                {' / '}
                                <Link to={folderUrl(one._id)}>{one.name}</Link>
                            </span>
                        ))}
                        {' / '}
                        <strong>{folder ? folder.name : 'Not in a folder'}</strong>
                    </nav>
                    {folder && (
                        <button
                            type="button"
                            className={styles.settingsBtn}
                            onClick={() => openDialog('settings')}
                            aria-label={`Settings of the folder ${folder.name}`}
                        >
                            <Icon name="settings" />
                        </button>
                    )}
                </div>
            )}

            {(canAddFolder || folder) && (
                <div className={styles.actions}>
                    {folder && (
                        <button type="button" className={styles.actionBtn} onClick={() => openDialog('add')}>
                            + Add foods
                        </button>
                    )}
                    {canAddFolder && (
                        <button type="button" className={styles.actionBtn} onClick={() => openDialog('new')}>
                            + New folder
                        </button>
                    )}
                </div>
            )}

            {showFolders && (
                <ul className={`${pageStyles.list} ${styles.folderList}`}>
                    {folderId !== NO_FOLDER && foldersInside(folders, folderId).map((one) => (
                        <FolderRow
                            key={one._id}
                            to={folderUrl(one._id)}
                            icon="folder"
                            name={one.name}
                            count={foodsAnywhereIn(foods, folders, one._id).length}
                        />
                    ))}
                    {/* What's left to sort. Only at the top, and only if there is something. */}
                    {atTop && looseCount > 0 && (
                        <FolderRow
                            to={folderUrl(NO_FOLDER)}
                            icon="food"
                            name="Not in a folder"
                            count={looseCount}
                        />
                    )}
                </ul>
            )}

            {dialog === 'add' && folder && (
                <AddFoodsSheet
                    folder={folder}
                    folders={folders}
                    foods={foods}
                    onAdd={addFoods}
                    onClose={closeDialog}
                />
            )}
            {dialog === 'new' && (
                <FolderDialog
                    insideName={folder ? folder.name : ''}
                    onSave={createFolder}
                    onClose={closeDialog}
                />
            )}
            {dialog === 'settings' && folder && (
                <FolderDialog
                    folder={folder}
                    insideName={parent ? parent.name : ''}
                    onSave={renameFolder}
                    onDelete={deleteFolder}
                    onClose={closeDialog}
                />
            )}
        </>
    );
};

// One folder in the list: 📁 Chicken   6 ›
const FolderRow = ({ to, icon, name, count }) => (
    <li>
        <Link to={to} className={`${pageStyles.card} ${styles.folderRow}`}>
            <span className={styles.folderIcon}><Icon name={icon} /></span>
            <span className={styles.folderName}>{name}</span>
            <span className={styles.count} aria-label={`${count} food${count === 1 ? '' : 's'}`}>{count} <Icon name="right" /></span>
        </Link>
    </li>
);

export default FolderBrowser;
