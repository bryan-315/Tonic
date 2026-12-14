import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';

import { useAuth } from './AuthContext';
import { countUnsynced } from '../utils/diaryDb';
import { syncDiary } from '../utils/diarySync';
import { OfflineError, useServerReachable } from '../utils/connection';

// WHEN to back up the diary, and the status the diary page shows ("✓ Backed up").
// Decided 2026-11-22: back up
//   - right after a change (if online)  -> a short wait first, so typing several things
//                                          in a row sends them together
//   - when the connection comes back
//   - when the app opens (or you come back to it)
//   - when you tap the backup note
// Each backup also downloads changes made on other devices.
// None of these run while Tonic is in the background (see syncNow).

// Wait this long after the last change before backing up
const AFTER_CHANGE_MS = 1500;

const DiarySyncContext = createContext();

export const DiarySyncProvider = ({ children }) => {
    const { user, authFetch, diaryUserId } = useAuth();
    const loggedIn = Boolean(user);
    const online = useServerReachable();

    const [syncing, setSyncing] = useState(false);
    const [problem, setProblem] = useState(''); // a message when the last backup failed
    const [rounds, setRounds] = useState(0);      // counts finished backups (see "Right after a change")

    // How many changes are waiting to be backed up. Live: updates by itself after every change.
    const waiting = useLiveQuery(
        () => (diaryUserId ? countUnsynced(diaryUserId) : 0),
        [diaryUserId]
    );

    // Back up now (push + pull). Safe to call any time: it does nothing when logged out,
    // and syncDiary never runs twice at once.
    const syncNow = useCallback(async () => {
        if (!loggedIn) return;
        // Only the copy of Tonic you're LOOKING AT backs up. A copy in the background (another
        // tab, or the installed app behind Chrome) can be paused by the phone at any moment.
        // If that happens in the middle of a backup, the diary database stays busy, and the copy
        // you're using is stuck on "Opening your diary..." until the phone lets the paused one
        // finish (seen 2026-12-13: ~30 s). The background copy backs up as soon as you switch
        // back to it (see "Coming back to the app" below), so nothing is missed.
        if (document.visibilityState === 'hidden') return;
        setSyncing(true);
        try {
            const { refused } = await syncDiary(user._id, authFetch);
            // Refused entries are rare (bad data); say so, so they don't wait forever unnoticed
            setProblem(refused.length > 0
                ? `${refused.length} change${refused.length === 1 ? '' : 's'} couldn't be backed up (${refused[0].message})`
                : '');
        } catch (err) {
            // Offline isn't a "problem": the note already says changes are waiting
            setProblem(err instanceof OfflineError ? '' : err.message);
        } finally {
            setSyncing(false);
            setRounds((n) => n + 1);
        }
    }, [loggedIn, user, authFetch]);

    // When the app opens, or after logging in: back up and download, once per login.
    // syncedFor remembers which user that was already done for, because this effect also
    // re-runs when syncNow is re-created (e.g. the app refreshes the user info on load).
    const syncedFor = useRef(null);
    useEffect(() => {
        const id = loggedIn ? user._id : null;
        if (id && syncedFor.current !== id) syncNow();
        syncedFor.current = id;
    }, [loggedIn, user, syncNow]);

    // Right after a change: wait a moment, then back up.
    // If another change comes before the wait is over, the cleanup cancels the old timer
    // and a new wait starts, so a burst of changes becomes one backup.
    // `rounds` is in the list so this also runs after each backup finishes: something
    // changed WHILE it was being sent still needs a backup. It stops when nothing is waiting,
    // when offline, or after a problem (so a failing backup doesn't retry forever).
    useEffect(() => {
        if (!loggedIn || !online || !waiting || problem) return;
        const timer = setTimeout(syncNow, AFTER_CHANGE_MS);
        return () => clearTimeout(timer);
    }, [loggedIn, online, waiting, problem, rounds, syncNow]);

    // The connection came back: back up (and catch up on other devices' changes)
    const wasOnline = useRef(online);
    useEffect(() => {
        if (online && !wasOnline.current) syncNow();
        wasOnline.current = online;
    }, [online, syncNow]);

    // Coming back to the app (switching back to the tab, or to the installed app on a phone)
    useEffect(() => {
        const handleVisible = () => {
            if (document.visibilityState === 'visible') syncNow();
        };
        document.addEventListener('visibilitychange', handleVisible);
        return () => document.removeEventListener('visibilitychange', handleVisible);
    }, [syncNow]);

    const value = { waiting: waiting ?? 0, syncing, problem, loggedIn, online, syncNow };
    return <DiarySyncContext.Provider value={value}>{children}</DiarySyncContext.Provider>;
};

// const { waiting, syncing, problem, syncNow } = useDiarySync();
export const useDiarySync = () => useContext(DiarySyncContext);
