import { useState, useEffect, useRef } from 'react';

import Icon from './Icon';
import { isNumberText, toNumber } from '../utils/numberText';
import { weightText, MAX_WEIGHT } from '../utils/weight';
import { useSettings } from '../contexts/SettingsContext';

import formStyles from '../styles/IngredientForm.module.css';
import styles from '../styles/Diary.module.css';

// The weight box at the top of every diary day. There's no Save button:
// it saves by itself when you tap out of the box (the "blur" event) or press Enter.
//
// Props:
//   entry:     the day's saved weight entry, or undefined if there's none
//   onSave(w): save { value, unit }
//   onClear(): remove the day's weight (the box was emptied)
const WeightBox = ({ entry, onSave, onClear }) => {
    const { settings } = useSettings();
    const unit = settings.weightUnit;

    // What the saved weight looks like in the chosen unit, e.g. "182.4" (or "" if none)
    const savedText = entry ? weightText(entry, unit) : '';

    const [text, setText] = useState(savedText);
    const [error, setError] = useState('');
    const [justSaved, setJustSaved] = useState(false); // shows "Saved" for a moment
    const inputRef = useRef(null);

    // When the saved weight changes (just saved, another day opened, or lbs <-> kg),
    // show it in the box. But never while you're typing in it.
    useEffect(() => {
        if (document.activeElement !== inputRef.current) setText(savedText);
    }, [savedText]);

    // Hide "Saved" after 2 seconds. The cleanup cancels the timer if the box goes away first.
    useEffect(() => {
        if (!justSaved) return;
        const timer = setTimeout(() => setJustSaved(false), 2000);
        return () => clearTimeout(timer);
    }, [justSaved]);

    const handleBlur = async () => {
        const typed = text.trim();
        setError('');

        // Nothing changed. Comparing with the SHOWN text matters: a weight saved in lbs
        // shows as "81.6" in kg mode, and just tapping in and out must not re-save it as 81.6 kg.
        if (typed === savedText) return;

        if (typed === '') {
            await onClear();
            return;
        }
        if (!isNumberText(typed)) {
            setError('Type a number, e.g. 182.4');
            return;
        }
        const value = toNumber(typed);
        if (value <= 0 || value > MAX_WEIGHT) {
            setError(`Weight must be above 0 and at most ${MAX_WEIGHT}.`);
            return;
        }
        // Saved exactly as typed, in the unit chosen right now
        await onSave({ value, unit });
        setJustSaved(true);
    };

    return (
        <div className={styles.dayBox}>
            <label className={styles.weightRow}>
                <span className={styles.dayBoxLabel}><Icon name="weight" /> Weight</span>
                <input
                    ref={inputRef}
                    className={`${formStyles.input} ${styles.weightInput}`}
                    type="text"
                    inputMode="decimal"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onBlur={handleBlur}
                    // Enter = done: tapping out of the box saves it
                    onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
                    placeholder="–"
                    aria-label={`Weight in ${unit}`}
                    aria-invalid={error ? 'true' : 'false'}
                />
                <span className={styles.weightUnit}>{unit}</span>
                {/* aria-live: screen readers announce "Saved" when it appears */}
                <span className={styles.saved} aria-live="polite">{justSaved ? 'Saved' : ''}</span>
            </label>
            {error && <p className={styles.boxError} role="alert">{error}</p>}
        </div>
    );
};

export default WeightBox;
