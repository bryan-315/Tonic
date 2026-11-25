import { useState } from 'react';

import DiarySheet from './DiarySheet';
import { MAX_NOTE_LENGTH } from './DayNoteBox';

import formStyles from '../styles/IngredientForm.module.css';
import pickerStyles from '../styles/IngredientPicker.module.css';
import styles from '../styles/Diary.module.css';

// An extra note block further down the day (e.g. "Lunch" as a header, or "felt sick after this").
// Used to add one AND to edit one.
//
// Props:
//   initialText: "" for a new note
//   submitLabel, onSubmit(fields), onClose(), onDelete() (optional): like MealForm
const NoteForm = ({ initialText, submitLabel, onSubmit, onClose, onDelete }) => {
    const [text, setText] = useState(initialText);
    const [error, setError] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!text.trim()) {
            setError('Write something first, or use Delete to remove the note.');
            return;
        }
        onSubmit({ type: 'note', text });
    };

    const footer = (
        <div className={styles.sheetButtons}>
            {onDelete && (
                <button type="button" className={styles.sheetDeleteBtn} onClick={onDelete}>
                    Delete
                </button>
            )}
            <button type="submit" form="note-form" className={pickerStyles.addBtn}>
                {submitLabel}
            </button>
        </div>
    );

    return (
        <DiarySheet title="Note" onClose={onClose} footer={footer}>
            <form id="note-form" onSubmit={handleSubmit} noValidate className={styles.sheetForm}>
                <textarea
                    className={`${formStyles.input} ${styles.noteInput} ${styles.noteFormInput}`}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    maxLength={MAX_NOTE_LENGTH}
                    rows={5}
                    placeholder="e.g. Lunch, or anything you want to remember"
                    aria-label="Note"
                    // Open the keyboard right away: writing is the only thing to do here
                    autoFocus
                />
                {error && <p className={styles.sheetError} role="alert">{error}</p>}
            </form>
        </DiarySheet>
    );
};

export default NoteForm;
