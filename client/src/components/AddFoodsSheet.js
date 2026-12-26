import { useState } from 'react';
import toast from 'react-hot-toast';

import DiarySheet from './DiarySheet';
import Icon from './Icon';
import { matchesSearch, sortItems } from '../utils/sortList';
import { NO_FOLDER, folderPathText, foodsDirectlyIn } from '../utils/folders';

import styles from '../styles/IngredientPicker.module.css';

// "+ Add foods" in a folder: tick many foods, then put them all in the folder at once.
// Same look as the ingredient picker. It's a separate component because it works differently:
// each food says which folder it's in now, and adding MOVES it.
//
// Props:
//   folder:         the folder to add to
//   folders, foods: everything the user has
//   onAdd(ids):     do the request; throws an Error if it fails
//   onClose():      close without adding
const AddFoodsSheet = ({ folder, folders, foods, onAdd, onClose }) => {
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState([]); // ticked food IDs
    const [busy, setBusy] = useState(false);

    // Foods already in this folder aren't listed. The ones without a folder come first:
    // those are the ones left to sort.
    const others = sortItems(foods.filter((food) => food.folderId !== folder._id), 'az');
    const loose = foodsDirectlyIn(others, folders, NO_FOLDER);
    const inAnother = others.filter((food) => !loose.includes(food));
    const shown = [...loose, ...inAnother].filter((food) => matchesSearch(food.name, search));

    // Tap once to tick, tap again to untick. Ticks stay while you search for more.
    const toggle = (id) => {
        setSelected((prev) => (prev.includes(id) ? prev.filter((one) => one !== id) : [...prev, id]));
    };

    const handleAdd = async () => {
        setBusy(true);
        try {
            await onAdd(selected); // the panel closes if it works
        } catch (err) {
            toast.error(err.message);
            setBusy(false); // still open, with the ticks kept, so you can try again
        }
    };

    const count = selected.length;

    return (
        <DiarySheet
            title={`Add foods to ${folder.name}`}
            onClose={onClose}
            top={(
                <input
                    className={styles.search}
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search my foods"
                    aria-label="Search my foods"
                    autoComplete="off"
                />
            )}
            footer={(
                <button
                    type="button"
                    className={styles.addBtn}
                    onClick={handleAdd}
                    disabled={count === 0 || busy}
                >
                    {busy && 'Adding…'}
                    {!busy && (count === 0 ? 'Tap foods to pick them' : `Add ${count} food${count === 1 ? '' : 's'}`)}
                </button>
            )}
        >
            {foods.length === 0 && <p className={styles.message}>You don't have any foods yet.</p>}
            {foods.length > 0 && others.length === 0 && (
                <p className={styles.message}>All your foods are already in {folder.name}.</p>
            )}
            {others.length > 0 && shown.length === 0 && (
                <p className={styles.message}>No foods match "{search.trim()}".</p>
            )}

            <ul className={styles.list}>
                {shown.map((food) => {
                    const isSelected = selected.includes(food._id);
                    const where = folderPathText(folders, food.folderId); // '' = no folder
                    return (
                        <li key={food._id}>
                            {/* aria-pressed tells screen readers whether it's ticked */}
                            <button
                                type="button"
                                className={`${styles.row} ${isSelected ? styles.rowSelected : ''}`}
                                onClick={() => toggle(food._id)}
                                aria-pressed={isSelected}
                            >
                                <span className={styles.check} aria-hidden="true">{isSelected && <Icon name="check" />}</span>
                                <span className={styles.rowText}>
                                    <span className={styles.name}>{food.name}</span>
                                    {/* So it's no surprise that adding it here takes it out of there */}
                                    <span className={styles.serving}>
                                        {where ? <>Now in <Icon name="folder" /> {where}</> : 'Not in a folder'}
                                    </span>
                                </span>
                                {food.imageUrl && <img src={food.imageUrl} alt="" className={styles.thumb} />}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </DiarySheet>
    );
};

export default AddFoodsSheet;
