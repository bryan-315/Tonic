import { useState, useEffect, useRef } from 'react';

import Icon from './Icon';

import formStyles from '../styles/IngredientForm.module.css';
import styles from '../styles/Diary.module.css';

// Same limit as the recipe description
export const MAX_NOTE_LENGTH = 5000;

// The note box at the top of every diary day. Like the weight box, it saves by itself
// when you tap out of it. Line breaks are kept.
//
// Props:
//   entry:     the day's saved note entry, or undefined if there's none
//   onSave(n): save { text }
//   onClear(): remove the day's note (the box was emptied)
const DayNoteBox = ({ entry, onSave, onClear }) => {
    const savedText = entry ? entry.text : '';

    const [text, setText] = useState(savedText);
    const [justSaved, setJustSaved] = useState(false);
    const boxRef = useRef(null);

    // Show the saved note when it changes, but never while you're typing in the box
    useEffect(() => {
        if (document.activeElement !== boxRef.current) setText(savedText);
    }, [savedText]);

    useEffect(() => {
        if (!justSaved) return;
        const timer = setTimeout(() => setJustSaved(false), 2000);
        return () => clearTimeout(timer);
    }, [justSaved]);

    const handleBlur = async () => {
        if (text === savedText) return;
        // Only spaces or empty lines = no note
        if (!text.trim()) {
            await onClear();
            setText('');
            return;
        }
        await onSave({ text });
        setJustSaved(true);
    };

    return (
        <div className={styles.dayBox}>
            <div className={styles.noteLabelRow}>
                <span className={styles.dayBoxLabel}><Icon name="note" /> Note</span>
                <span className={styles.saved} aria-live="polite">{justSaved ? 'Saved' : ''}</span>
            </div>
            <textarea
                ref={boxRef}
                className={`${formStyles.input} ${styles.noteInput}`}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onBlur={handleBlur}
                maxLength={MAX_NOTE_LENGTH}
                rows={2}
                placeholder="Anything about today"
                aria-label="Note for this day"
            />
        </div>
    );
};

export default DayNoteBox;
