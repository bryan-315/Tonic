import { useState, useCallback, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';

import Icon from '../components/Icon';
import Loading from '../components/Loading';
import DayCounter from '../components/DayCounter';
import WeightBox from '../components/WeightBox';
import DayNoteBox from '../components/DayNoteBox';
import DiaryBlocks from '../components/DiaryBlocks';
import MealPicker from '../components/MealPicker';
import MealForm from '../components/MealForm';
import QuickFoodForm from '../components/QuickFoodForm';
import NoteForm from '../components/NoteForm';
import DiaryCalendar from '../components/DiaryCalendar';
import BackupNote from '../components/BackupNote';
import {
    getDayEntries,
    saveDayValue,
    clearDayValue,
    addEntry,
    updateEntry,
    deleteEntry,
    restoreEntry,
} from '../utils/diaryDb';
import { entryToMealForm, quickEntryToForm, blankQuickForm } from '../utils/diaryMeals';
import { todayKey, isDateKey, addDays, dayTitle, formatDay } from '../utils/dates';
import { ZERO_MACROS, addMacros } from '../utils/macros';

import pageStyles from '../styles/Ingredients.module.css'; // page width, prompt
import styles from '../styles/Diary.module.css';

// How long "Opening your diary..." can take before we explain why (see slowOpen below)
const SLOW_OPEN_MS = 5000;

// The weight and the day's note sit in their own boxes at the top; everything else is a block
const TOP_TYPES = ['weight', 'dayNote'];

// A short name for a block, for messages like "Burrito deleted"
const blockName = (entry) => (entry.type === 'note' ? 'Note' : entry.name || 'Quick food');

// The diary: one page per day. /diary is today, /diary/2026-11-23 is that day.
// Everything here is read from and saved to the database ON THE PHONE (utils/diaryDb.js),
// so it works with no connection (only picking a recipe or ingredient needs the server, for now).
// See BACKLOG.md, Feature 5.
const Diary = () => {
    // Hooks first, before any early return
    const { date: dateFromUrl } = useParams();
    // diaryUserId: the logged-in user, or (after a login ran out) whose diary is on this
    // device. The diary keeps working either way; it backs up after the next login.
    const { diaryUserId } = useAuth();
    const navigate = useNavigate();
    const userId = diaryUserId;

    // Which panel is open on top of the page (null = none). One of:
    //   { kind: 'calendar' }                                the month calendar
    //   { kind: 'picker' }                                  choose a recipe or ingredient
    //   { kind: 'meal',  form, entryId, fromPicker }        how much? (entryId set = editing)
    //   { kind: 'quick', form, entryId }                    quick food
    //   { kind: 'note',  text, entryId }                    extra note
    const [sheet, setSheet] = useState(null);
    const [addOpen, setAddOpen] = useState(false); // the "+ Add" choices

    const today = todayKey();
    const date = dateFromUrl ?? today; // no date in the address = today
    const validDate = isDateKey(date);

    // useLiveQuery runs the query, AND runs it again by itself whenever the entries
    // change (a weight saved, a block added...), so the page is always up to date.
    // It gives `undefined` while the first read is still running.
    // The array at the end works like useEffect's: re-run when the user or day changes.
    const entries = useLiveQuery(
        () => (userId && validDate ? getDayEntries(userId, date) : []),
        [userId, date, validDate]
    );

    // The panels use this in their own useEffect (Escape key), so it should be the
    // SAME function on every render (see useCallback in EditIngredient.js)
    const closeSheet = useCallback(() => setSheet(null), []);

    // Opening the diary normally takes a split second. It can take much longer when Tonic is
    // ALSO open in another tab or window: Android pauses the one in the background, and if it
    // was paused in the middle of saving, the diary database stays busy until Android lets it
    // finish (seen 2026-12-13: ~30 s). After a few seconds, say so instead of spinning silently.
    // (Hooks go before the early returns below.)
    const stillOpening = entries === undefined;
    const [slowOpen, setSlowOpen] = useState(false);
    useEffect(() => {
        if (!stillOpening) {
            setSlowOpen(false);
            return;
        }
        const timer = setTimeout(() => setSlowOpen(true), SLOW_OPEN_MS);
        return () => clearTimeout(timer);
    }, [stillOpening]);

    if (!userId) {
        return (
            <p className={pageStyles.prompt}>
                <Link to="/login">Log in</Link> to use your diary.
            </p>
        );
    }

    if (!validDate) {
        return (
            <div className={pageStyles.page}>
                <p className={pageStyles.prompt}>
                    "{date}" isn't a date. <Link to="/diary">Go to today</Link>
                </p>
            </div>
        );
    }

    if (stillOpening) {
        return (
            <>
                <Loading message="Opening your diary..." />
                {slowOpen && (
                    <p className={pageStyles.prompt} role="status">
                        Still opening… If Tonic is open in another tab or window, close it.
                    </p>
                )}
            </>
        );
    }

    const weight = entries.find((entry) => entry.type === 'weight');
    const dayNote = entries.find((entry) => entry.type === 'dayNote');
    const blocks = entries.filter((entry) => !TOP_TYPES.includes(entry.type));

    // The counter adds up every entry that has macros (meals and quick foods)
    const totals = entries
        .filter((entry) => entry.macros)
        .reduce((sum, entry) => addMacros(sum, entry.macros), ZERO_MACROS);

    const title = dayTitle(date, today);

    // ---------- Adding, changing and deleting blocks ----------

    // Save from any panel: a new block, or changes to the one being edited
    const saveBlock = async (fields) => {
        const editingId = sheet.entryId;
        setSheet(null);
        if (editingId) {
            await updateEntry(editingId, fields);
            toast.success('Saved');
        } else {
            await addEntry(userId, date, fields);
            toast.success(`${blockName(fields)} added`);
            // Show the new block (it's at the bottom of the list)
            setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 50);
        }
    };

    // Delete with no "Are you sure?": the block goes, and a message offers Undo for a few seconds
    const deleteBlock = async (entry) => {
        setSheet(null);
        await deleteEntry(entry.id);
        // A toast can hold any JSX. `t` is this toast, so the button can close it.
        toast(
            (t) => (
                <span className={styles.undoToast}>
                    {blockName(entry)} deleted
                    <button
                        type="button"
                        className={styles.undoBtn}
                        onClick={() => {
                            restoreEntry(entry.id);
                            toast.dismiss(t.id);
                        }}
                    >
                        Undo
                    </button>
                </span>
            ),
            { duration: 6000 }
        );
    };

    // A block was tapped: open it for editing (only its saved copy is needed, so it works offline)
    const openBlock = (entry) => {
        if (entry.type === 'note') setSheet({ kind: 'note', text: entry.text, entryId: entry.id });
        else if (entry.type === 'quick') setSheet({ kind: 'quick', form: quickEntryToForm(entry), entryId: entry.id });
        else setSheet({ kind: 'meal', form: entryToMealForm(entry), entryId: entry.id });
    };

    // One of the "+ Add" choices
    const startAdding = (kind) => {
        setAddOpen(false);
        if (kind === 'meal') setSheet({ kind: 'picker' });
        if (kind === 'quick') setSheet({ kind: 'quick', form: blankQuickForm, entryId: null });
        if (kind === 'note') setSheet({ kind: 'note', text: '', entryId: null });
    };

    // The block being edited, if any (for its Delete button)
    const editing = sheet && sheet.entryId ? entries.find((entry) => entry.id === sheet.entryId) : null;
    const onDelete = editing ? () => deleteBlock(editing) : undefined;
    const submitLabel = editing ? 'Save changes' : 'Add to diary';

    return (
        <div className={`${pageStyles.page} ${styles.page}`}>
            {/* Day switcher: ‹ previous day | the day | next day › */}
            <nav className={styles.dayNav} aria-label="Change day">
                <Link to={`/diary/${addDays(date, -1)}`} className={styles.arrow} aria-label="Previous day">
                    <Icon name="left" />
                </Link>
                {/* The title is also the calendar button: tap the day to pick another one */}
                <button
                    type="button"
                    className={styles.dayTitleBox}
                    onClick={() => setSheet({ kind: 'calendar' })}
                    aria-label={`${title}. Open the calendar`}
                >
                    <h2 className={styles.dayTitle}>{title}</h2>
                    <p className={styles.daySubtitle}>
                        <Icon name="calendar" /> {/* Under "Today" / "Yesterday" / "Tomorrow", also say which date it is */}
                        {['Today', 'Yesterday', 'Tomorrow'].includes(title) ? formatDay(date) : 'Calendar'}
                    </p>
                </button>
                <Link to={`/diary/${addDays(date, 1)}`} className={styles.arrow} aria-label="Next day">
                    <Icon name="right" />
                </Link>
            </nav>
            {date !== today && (
                <p className={styles.backToToday}><Link to="/diary">Back to today</Link></p>
            )}
            {/* "✓ Backed up" / "2 changes waiting" (tap to back up now) */}
            <BackupNote />

            <DayCounter totals={totals} />

            {/* key={date}: a fresh box for each day, so a half-typed value or an error
                message never carries over to another day */}
            <WeightBox
                key={`weight-${date}`}
                entry={weight}
                onSave={(fields) => saveDayValue(userId, date, 'weight', fields)}
                onClear={() => clearDayValue(userId, date, 'weight')}
            />
            <DayNoteBox
                key={`note-${date}`}
                entry={dayNote}
                onSave={(fields) => saveDayValue(userId, date, 'dayNote', fields)}
                onClear={() => clearDayValue(userId, date, 'dayNote')}
            />

            <DiaryBlocks entries={blocks} onOpen={openBlock} />

            {/* + Add: tap once to show the three choices */}
            {addOpen ? (
                <div className={styles.addChoices}>
                    <button type="button" className={styles.addChoice} onClick={() => startAdding('meal')}>
                        <Icon name="meal" /> Meal
                    </button>
                    <button type="button" className={styles.addChoice} onClick={() => startAdding('quick')}>
                        <Icon name="quick" /> Quick food
                    </button>
                    <button type="button" className={styles.addChoice} onClick={() => startAdding('note')}>
                        <Icon name="note" /> Note
                    </button>
                    <button
                        type="button"
                        className={styles.addCancel}
                        onClick={() => setAddOpen(false)}
                        aria-label="Close the add choices"
                    >
                        <Icon name="close" />
                    </button>
                </div>
            ) : (
                <button type="button" className={styles.addBtn} onClick={() => setAddOpen(true)}>
                    + Add
                </button>
            )}

            {/* The open panel, if any. Only one at a time. */}
            {sheet && sheet.kind === 'calendar' && (
                <DiaryCalendar
                    userId={userId}
                    selected={date}
                    today={today}
                    onClose={closeSheet}
                    onPick={(key) => {
                        setSheet(null);
                        // Today gets the short address, like the sidebar link
                        navigate(key === today ? '/diary' : `/diary/${key}`);
                    }}
                />
            )}
            {sheet && sheet.kind === 'picker' && (
                <MealPicker
                    onClose={closeSheet}
                    onPick={(form) => setSheet({ kind: 'meal', form, entryId: null, fromPicker: true })}
                />
            )}
            {sheet && sheet.kind === 'meal' && (
                <MealForm
                    initialForm={sheet.form}
                    submitLabel={submitLabel}
                    onSubmit={saveBlock}
                    // Picked the wrong thing? ✕ goes back to the list instead of closing everything
                    onClose={sheet.fromPicker ? () => setSheet({ kind: 'picker' }) : closeSheet}
                    onDelete={onDelete}
                />
            )}
            {sheet && sheet.kind === 'quick' && (
                <QuickFoodForm
                    initialForm={sheet.form}
                    submitLabel={submitLabel}
                    onSubmit={saveBlock}
                    onClose={closeSheet}
                    onDelete={onDelete}
                />
            )}
            {sheet && sheet.kind === 'note' && (
                <NoteForm
                    initialText={sheet.text}
                    submitLabel={submitLabel}
                    onSubmit={saveBlock}
                    onClose={closeSheet}
                    onDelete={onDelete}
                />
            )}
        </div>
    );
};

export default Diary;
