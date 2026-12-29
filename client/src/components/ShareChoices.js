import { useState } from 'react';

import { useSettings } from '../contexts/SettingsContext';
import { macrosText, servingText } from '../utils/ingredientText';

import pageStyles from '../styles/Ingredients.module.css';
import styles from '../styles/Share.module.css';

// "You already have some of these": when adding a shared link, one question for each food or
// recipe that has the same name as one of yours but isn't the same.
//
// Props:
//   conflicts:      from the server: { foods: [{ index, name, newName, canKeep, mine, theirs }],
//                   recipes: [{ index, name, newName }] }
//   sharedBy:       the username of who shared it
//   busy:           adding right now
//   onAdd(choices): { foods: { 0: 'keep' }, recipes: { 2: 'new' } }, by position in the share
//   onBack()
const ShareChoices = ({ conflicts, sharedBy, busy, onAdd, onBack }) => {
    const { settings } = useSettings();

    // "Keep mine" is chosen at first, wherever that's possible: it changes the least
    const chooseAll = (choice) => ({
        foods: Object.fromEntries(conflicts.foods.map((one) => [one.index, one.canKeep ? choice : 'new'])),
        recipes: Object.fromEntries(conflicts.recipes.map((one) => [one.index, choice])),
    });
    const [choices, setChoices] = useState(() => chooseAll('keep'));

    // kind: 'foods' or 'recipes'
    const choose = (kind, index, choice) => {
        setChoices((prev) => ({ ...prev, [kind]: { ...prev[kind], [index]: choice } }));
    };

    const total = conflicts.foods.length + conflicts.recipes.length;

    // One of the two sides in the comparison
    const side = (title, food) => (
        <div className={styles.side}>
            <p className={styles.small}>{title}</p>
            <p className={pageStyles.serving}>{servingText(food.serving)}</p>
            <p className={pageStyles.macros}>{macrosText(food, settings.showFiber)}</p>
        </div>
    );

    return (
        <div className={pageStyles.page}>
            <h2 className={pageStyles.heading}>You already have {total === 1 ? 'one of these' : 'some of these'}</h2>
            <p className={styles.small}>Same name, but not the same inside. Which should be used?</p>

            {/* Many questions: answer them all at once */}
            {total > 2 && (
                <div className={styles.linkButtons}>
                    <button type="button" className={styles.outlineBtn} onClick={() => setChoices(chooseAll('keep'))}>Keep all mine</button>
                    <button type="button" className={styles.outlineBtn} onClick={() => setChoices(chooseAll('new'))}>Add all of theirs</button>
                </div>
            )}

            {conflicts.foods.map((one) => (
                <Question
                    key={`food-${one.index}`}
                    id={`food-${one.index}`}
                    name={one.name}
                    value={choices.foods[one.index]}
                    onChange={(choice) => choose('foods', one.index, choice)}
                    canKeep={one.canKeep}
                    keepText={one.canKeep
                        ? 'Shared recipes will use yours'
                        : 'Not possible: yours doesn\'t have the unit the recipe uses'}
                    newText={`${sharedBy}'s is saved as "${one.newName}"`}
                >
                    <div className={styles.sides}>
                        {side('Yours', one.mine)}
                        {side(`From ${sharedBy}`, one.theirs)}
                    </div>
                </Question>
            ))}
            {conflicts.recipes.map((one) => (
                <Question
                    key={`recipe-${one.index}`}
                    id={`recipe-${one.index}`}
                    name={one.name}
                    value={choices.recipes[one.index]}
                    onChange={(choice) => choose('recipes', one.index, choice)}
                    canKeep
                    keepText={`${sharedBy}'s recipe isn't added`}
                    newText={`${sharedBy}'s is saved as "${one.newName}"`}
                />
            ))}

            <div className={styles.addBar}>
                <button type="button" className={styles.mainBtn} onClick={() => onAdd(choices)} disabled={busy}>
                    {busy ? 'Adding…' : 'Add to my Tonic'}
                </button>
                <button type="button" className={styles.plainBtn} onClick={onBack} disabled={busy}>Back</button>
            </div>
        </div>
    );
};

// One question with its two answers. A <fieldset> groups them, so screen readers say which
// food an answer is about. Radio buttons with the same `name` allow only one answer.
const Question = ({ id, name, value, onChange, canKeep, keepText, newText, children }) => (
    <fieldset className={styles.question}>
        <legend className={styles.questionName}>{name}</legend>
        {children}
        <label className={`${styles.answer} ${canKeep ? '' : styles.answerOff}`}>
            <input type="radio" name={id} checked={value === 'keep'} onChange={() => onChange('keep')} disabled={!canKeep} />
            <span>Keep mine<span className={styles.answerText}>{keepText}</span></span>
        </label>
        <label className={styles.answer}>
            <input type="radio" name={id} checked={value === 'new'} onChange={() => onChange('new')} />
            <span>Add the new one too<span className={styles.answerText}>{newText}</span></span>
        </label>
    </fieldset>
);

export default ShareChoices;
