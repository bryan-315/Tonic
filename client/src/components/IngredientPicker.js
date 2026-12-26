import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';

import FolderFilter from './FolderFilter';
import Icon from './Icon';
import IngredientForm, { blankIngredientForm } from './IngredientForm';
import { servingText } from '../utils/ingredientText';
import { matchesSearch, favoritesFirst } from '../utils/sortList';
import { NO_FOLDER } from '../utils/folders';
import useFolderFilter from '../utils/useFolderFilter';

import styles from '../styles/IngredientPicker.module.css';

// Full-screen "pick ingredients" panel, shown on top of the recipe form.
// It's NOT a separate page (same URL), so nothing typed in the form is lost while it's open.
// "+ New food" opens the normal ingredient form as one more layer on top, for the same reason.
//
// Props:
//   ingredients:                 all of the user's ingredients (A to Z)
//   usedIds:                     a Set of ingredient IDs already in the recipe ("in recipe" tag)
//   onAdd(ids):                  called with the picked IDs, in the order they were tapped
//   onClose():                   close without adding anything
//   onIngredientCreated(ing):    a new ingredient was saved; the recipe form adds it to its list
//   title:                       optional, "Add ingredients" by default (the diary says "Add foods")
//   usedLabel:                   optional, the tag on foods already used ("in recipe" / "in meal")
//   itemWord:                    optional, for the Add button: "Add 2 ingredients" / "Add 2 foods"
const IngredientPicker = ({
    ingredients, usedIds, onAdd, onClose, onIngredientCreated,
    title = 'Add ingredients', usedLabel = 'in recipe', itemWord = 'ingredient',
}) => {
    const { authFetch } = useAuth();
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState([]); // picked IDs, in tap order
    const [creating, setCreating] = useState(false); // is the "new ingredient" layer open?
    const folderFilter = useFolderFilter(); // the folder dropdown under the search box
    const { folderId } = folderFilter;

    // A new food starts in the folder you're looking at.
    // useMemo keeps it the SAME object between renders: IngredientForm starts over whenever
    // initialData changes, which would erase what's typed.
    const newFoodData = useMemo(
        () => ({ ...blankIngredientForm, folderId: folderId === NO_FOLDER ? '' : folderId }),
        [folderId]
    );

    // While the panel is open, stop the page behind it from scrolling (otherwise phones scroll both).
    // The cleanup function runs when the panel closes and puts scrolling back.
    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, []);

    // Escape closes the top layer: the new-ingredient form if it's open, otherwise the picker
    useEffect(() => {
        const handleKey = (e) => {
            if (e.key !== 'Escape') return;
            if (creating) setCreating(false);
            else onClose();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [creating, onClose]);

    // Tap once to select, tap again to unselect
    const toggle = (id) => {
        setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    // Save a new ingredient (same request as the New Ingredient page).
    // Throwing an Error makes IngredientForm show its message, e.g. a duplicate name.
    const handleCreate = async (payload) => {
        const res = await authFetch('/api/ingredients', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Could not save the food.');

        const created = data.ingredient;
        onIngredientCreated(created);               // the recipe form adds it to the list
        setSelected((prev) => [...prev, created._id]); // ...and it comes back already ✓ selected
        setSearch('');                              // clear the search so it's visible in the list
        // Same reason: saved in another folder than the one shown? Go back to all foods
        if ((created.folderId || '') !== folderId) folderFilter.setFolderId('');
        folderFilter.reload();                      // a new folder may have been made in the form
        setCreating(false);
    };

    // Search ignores capitals and spaces around the text ("  OAT" finds "Oats").
    // Favourites (★) first, so the things you use most are at the top.
    const shown = favoritesFirst(folderFilter.apply(ingredients).filter((ing) => matchesSearch(ing.name, search)));

    const count = selected.length;

    // Layer 2: the new-ingredient form, covering the picker
    if (creating) {
        return (
            <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="New food">
                <div className={styles.top}>
                    <div className={styles.titleRow}>
                        <button
                            type="button"
                            className={styles.closeBtn}
                            onClick={() => setCreating(false)}
                            aria-label="Back to the list"
                        >
                            <Icon name="close" />
                        </button>
                        <h3 className={styles.title}>New food</h3>
                    </div>
                </div>
                <div className={styles.listArea}>
                    <IngredientForm
                        initialData={newFoodData}
                        onSubmit={handleCreate}
                        onCancel={() => setCreating(false)}
                        submitLabel="Save and select"
                    />
                </div>
            </div>
        );
    }

    // Layer 1: the ingredient list
    return (
        // role="dialog" + aria-modal tell screen readers this panel sits on top of the page
        <div className={styles.overlay} role="dialog" aria-modal="true" aria-label={title}>
            <div className={styles.top}>
                <div className={styles.titleRow}>
                    <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
                        <Icon name="close" />
                    </button>
                    <h3 className={styles.title}>{title}</h3>
                </div>
                <input
                    className={styles.search}
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search my foods"
                    aria-label="Search my foods"
                    autoComplete="off"
                />
                <FolderFilter filter={folderFilter} />
            </div>

            <div className={styles.listArea}>
                {/* No ingredients at all */}
                {ingredients.length === 0 && (
                    <p className={styles.message}>You don't have any foods yet.</p>
                )}

                {/* Ingredients exist, but none match the search or the folder */}
                {ingredients.length > 0 && shown.length === 0 && (
                    <p className={styles.message}>{folderFilter.nothingText(search)}</p>
                )}

                {shown.length > 0 && (
                    <ul className={styles.list}>
                        {shown.map((ing) => {
                            const isSelected = selected.includes(ing._id);
                            return (
                                <li key={ing._id}>
                                    {/* A button (not a div) so it works with keyboards and screen readers.
                                        aria-pressed says whether it's currently picked. */}
                                    <button
                                        type="button"
                                        className={`${styles.row} ${isSelected ? styles.rowSelected : ''}`}
                                        onClick={() => toggle(ing._id)}
                                        aria-pressed={isSelected}
                                    >
                                        <span className={styles.check} aria-hidden="true">
                                            {isSelected && <Icon name="check" />}
                                        </span>
                                        <span className={styles.rowText}>
                                            <span className={styles.name}>
                                                {ing.favorite && <span className={styles.favMark} role="img" aria-label="Favourite"><Icon name="star" filled /></span>}
                                                {ing.name}
                                                {usedIds.has(ing._id) && (
                                                    <span className={styles.tag}>{usedLabel}</span>
                                                )}
                                            </span>
                                            <span className={styles.serving}>{servingText(ing.serving)}</span>
                                        </span>
                                        {/* Small photo on the right, so names stay lined up
                                            whether or not an ingredient has one */}
                                        {ing.imageUrl && (
                                            <img src={ing.imageUrl} alt="" className={styles.thumb} />
                                        )}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}

                <p className={styles.missing}>Missing something?</p>
                <button type="button" className={styles.newBtn} onClick={() => setCreating(true)}>
                    + New food
                </button>
            </div>

            <div className={styles.bottom}>
                <button
                    type="button"
                    className={styles.addBtn}
                    onClick={() => onAdd(selected)}
                    disabled={count === 0}
                >
                    {count === 0 ? `Tap ${itemWord}s to pick them` : `Add ${count} ${itemWord}${count === 1 ? '' : 's'}`}
                </button>
            </div>
        </div>
    );
};

export default IngredientPicker;
