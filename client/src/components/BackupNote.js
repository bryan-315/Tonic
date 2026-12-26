import { Link } from 'react-router-dom';

import Icon from './Icon';
import { useDiarySync } from '../contexts/DiarySyncContext';

import styles from '../styles/Diary.module.css';

// The small note on the diary page that says whether the diary is backed up
// (decided 2026-11-22, "on trial": easy to remove if it's annoying).
//   ✓ Backed up
//   ⟳ Backing up…
//   2 changes waiting, will back up when online
//   ⚠ Log in again to back up
//   ⚠ Backup problem: ... Tap to try again.
// Tapping it backs up right away.
const BackupNote = () => {
    const { waiting, syncing, problem, loggedIn, online, syncNow } = useDiarySync();

    // Logged out after a login ran out: the diary works, but can't back up until you log in
    if (!loggedIn) {
        return (
            <p className={`${styles.backupNote} ${styles.backupWarn}`}>
                <Icon name="warning" /> <Link to="/login">Log in again</Link> to back up
                {waiting > 0 ? ` (${waiting} change${waiting === 1 ? '' : 's'} waiting)` : ''}
            </p>
        );
    }

    const changes = `${waiting} change${waiting === 1 ? '' : 's'}`;
    let text;
    let icon = null; // the name of the icon before the text, if any
    let warn = false;
    if (syncing) { text = 'Backing up…'; icon = 'sync'; }
    else if (problem) { text = `Backup problem: ${problem}. Tap to try again.`; icon = 'warning'; warn = true; }
    else if (waiting > 0 && !online) text = `${changes} waiting, will back up when online`;
    else if (waiting > 0) text = `${changes} waiting to back up`;
    else { text = 'Backed up'; icon = 'check'; }

    return (
        <button
            type="button"
            className={`${styles.backupNote} ${styles.backupBtn} ${warn ? styles.backupWarn : ''}`}
            onClick={syncNow}
            disabled={syncing}
            // aria-live: screen readers hear it when it changes ("Backed up")
            aria-live="polite"
        >
            {icon && <Icon name={icon} />} {text}
        </button>
    );
};

export default BackupNote;
