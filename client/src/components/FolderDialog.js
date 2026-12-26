import { useState, useEffect } from 'react';

import { MAX_FOLDER_NAME_LENGTH } from '../utils/folders';

// Same pop-up look as the "used in recipes" one
import dialog from '../styles/DeleteIngredientDialog.module.css';
import styles from '../styles/Folders.module.css';

// The folder pop-up. It does two jobs:
// - making a new folder:            <FolderDialog onSave={...} onClose={...} />
// - ⚙ settings of an existing one:  <FolderDialog folder={folder} onSave={...} onDelete={...} onClose={...} />
//
// Props:
//   folder:       the folder to change, or nothing for a new one
//   insideName:   name of the folder around it ("" = it's a top folder), for the texts
//   onSave(name), onDelete(): do the request. They throw an Error if it fails,
//                 and the pop-up shows its message.
//   onClose():    close without changing anything
const FolderDialog = ({ folder, insideName, onSave, onDelete, onClose }) => {
    const [name, setName] = useState(folder ? folder.name : '');
    const [confirming, setConfirming] = useState(false); // "Delete folder" tapped once: ask to be sure
    const [busy, setBusy] = useState(false);             // a request is running
    const [error, setError] = useState('');

    // Stop the page behind from scrolling while it's open (same as the other pop-ups)
    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, []);

    // Escape = Cancel (but not in the middle of saving).
    // This pop-up can sit on top of another panel that also listens for Escape (the food form
    // inside a recipe). `true` makes this one hear the key first, and stopImmediatePropagation
    // keeps it from the others, so Escape only closes the pop-up and not the form under it.
    useEffect(() => {
        const handleKey = (e) => {
            if (e.key !== 'Escape') return;
            e.stopImmediatePropagation();
            if (!busy) onClose();
        };
        window.addEventListener('keydown', handleKey, true);
        return () => window.removeEventListener('keydown', handleKey, true);
    }, [busy, onClose]);

    // Run onSave or onDelete. If it works the page closes the pop-up, so only a failure
    // needs handling here.
    const run = async (action) => {
        setBusy(true);
        setError('');
        try {
            await action();
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault(); // don't reload the page
        if (!name.trim()) {
            setError('Please give the folder a name.');
            return;
        }
        run(() => onSave(name.trim()));
    };

    const title = folder ? 'Folder settings' : 'New folder';

    return (
        // The dark backdrop. Tapping it (outside the box) cancels, like most phone pop-ups.
        <div className={dialog.backdrop} onClick={busy ? undefined : onClose}>
            {/* stopPropagation: a tap INSIDE the box shouldn't also count as a tap on the backdrop */}
            <div
                className={dialog.box}
                role="dialog"
                aria-modal="true"
                aria-labelledby="folder-dialog-title"
                onClick={(e) => e.stopPropagation()}
            >
                <h3 id="folder-dialog-title" className={dialog.title}>
                    {confirming ? `Delete ${folder.name}?` : title}
                </h3>

                {error && <p className={styles.dialogError} role="alert">{error}</p>}

                {confirming ? (
                    <div className={dialog.choices}>
                        <p className={dialog.text}>
                            No food is deleted. The foods and folders inside
                            {insideName ? ` move to ${insideName}.` : ' move out of it.'}
                        </p>
                        <button
                            type="button"
                            className={styles.dangerBtn}
                            onClick={() => run(onDelete)}
                            disabled={busy}
                        >
                            {busy ? 'Deleting…' : 'Delete folder'}
                        </button>
                        <button
                            type="button"
                            className={dialog.cancelBtn}
                            onClick={() => setConfirming(false)}
                            disabled={busy}
                        >
                            Back
                        </button>
                    </div>
                ) : (
                    <form className={dialog.choices} onSubmit={handleSubmit}>
                        <label className={styles.nameLabel} htmlFor="folder-name">
                            {!folder && insideName ? `Name (inside ${insideName})` : 'Name'}
                        </label>
                        <input
                            id="folder-name"
                            className={styles.nameInput}
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            maxLength={MAX_FOLDER_NAME_LENGTH}
                            autoComplete="off"
                            // A new folder: straight to typing. Settings: don't pop the keyboard
                            // up over the Delete button.
                            autoFocus={!folder}
                        />
                        <button type="submit" className={styles.saveBtn} disabled={busy}>
                            {busy ? 'Saving…' : folder ? 'Save name' : 'Create folder'}
                        </button>
                        {folder && (
                            <button
                                type="button"
                                className={styles.dangerBtn}
                                onClick={() => {
                                    setError('');
                                    setConfirming(true);
                                }}
                                disabled={busy}
                            >
                                Delete folder…
                            </button>
                        )}
                        <button type="button" className={dialog.cancelBtn} onClick={onClose} disabled={busy}>
                            Cancel
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};

export default FolderDialog;
