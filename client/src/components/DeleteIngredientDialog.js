import { useEffect } from 'react';

import styles from '../styles/DeleteIngredientDialog.module.css';

// The "Whey is used in 2 recipes" pop-up, shown when deleting an ingredient that recipes use.
// (window.confirm can only do OK / Cancel, and this needs three choices.)
//
// Props:
//   name:          the ingredient's name
//   usedIn:        [{ _id, name, onlyThisIngredient }] from the server
//   onChoose(c):   c is "remove" (delete from recipes too) or "keep" (keep it in recipes)
//   onCancel():    close without deleting
//   busy:          true while the delete request is running (buttons disabled)
const DeleteIngredientDialog = ({ name, usedIn, onChoose, onCancel, busy }) => {
    // Same as the ingredient picker: stop the page behind from scrolling while it's open
    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, []);

    // Escape = Cancel (but not in the middle of deleting)
    useEffect(() => {
        const handleKey = (e) => {
            if (e.key === 'Escape' && !busy) onCancel();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [busy, onCancel]);

    const count = usedIn.length;
    // Recipes that would be left with no ingredients if it's removed from them
    const leftEmpty = usedIn.filter((recipe) => recipe.onlyThisIngredient).map((recipe) => recipe.name);

    return (
        // The dark backdrop. Tapping it (outside the box) cancels, like most phone pop-ups.
        <div className={styles.backdrop} onClick={busy ? undefined : onCancel}>
            {/* stopPropagation: a tap INSIDE the box shouldn't also count as a tap on the backdrop */}
            <div
                className={styles.box}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="delete-dialog-title"
                onClick={(e) => e.stopPropagation()}
            >
                <h3 id="delete-dialog-title" className={styles.title}>Delete {name}?</h3>
                <p className={styles.text}>
                    {name} is used in {count} recipe{count === 1 ? '' : 's'}:
                </p>
                <ul className={styles.recipes}>
                    {usedIn.map((recipe) => (
                        <li key={recipe._id}>{recipe.name}</li>
                    ))}
                </ul>

                <div className={styles.choices}>
                    <button
                        type="button"
                        className={styles.choice}
                        onClick={() => onChoose('remove')}
                        disabled={busy}
                    >
                        <span className={styles.choiceName}>Delete from recipes too</span>
                        <span className={styles.choiceText}>
                            Takes {name} out of {count === 1 ? 'that recipe' : 'those recipes'}, so the totals go down.
                        </span>
                        {leftEmpty.length > 0 && (
                            <span className={styles.warning}>
                                {leftEmpty.join(', ')} will be left with no ingredients.
                            </span>
                        )}
                    </button>

                    <button
                        type="button"
                        className={styles.choice}
                        onClick={() => onChoose('keep')}
                        disabled={busy}
                    >
                        <span className={styles.choiceName}>Keep it in recipes</span>
                        <span className={styles.choiceText}>
                            Hides {name} from your ingredients. Recipes still show it and count its macros.
                        </span>
                    </button>

                    <button type="button" className={styles.cancelBtn} onClick={onCancel} disabled={busy}>
                        {busy ? 'Deleting…' : 'Cancel'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DeleteIngredientDialog;
