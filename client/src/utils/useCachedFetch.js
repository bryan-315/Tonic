import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';

import { readCache, writeCache } from './diaryDb';
import { OfflineError, useServerReachable } from './connection';

// A custom hook: load something from the server, with an offline copy (Story 5.7).
//
//   const { data, error, fromCache } = useCachedFetch('/api/recipes');
//
// 1. Shows the copy saved on the phone right away, if there is one (instant, even offline)
// 2. Asks the server for the latest, then shows it and saves it as the new copy
// 3. If the server can't be reached, keeps showing the copy (fromCache stays true)
//
// Returns:
//   data:      the server's answer (fresh or saved), or null while loading
//   error:     a message if nothing could be shown ("" otherwise)
//   fromCache: true while the data shown is the saved copy
//   reload():  ask the server again
//   updateData(change): change the data on screen and the saved copy (see below)
//
// A "custom hook" is just a function whose name starts with "use" and that uses other
// hooks. It lets several pages share the same loading logic.
const useCachedFetch = (path) => {
    const { user, authFetch, diaryUserId } = useAuth();
    // Whose saved copy to use. After a login runs out, the diary still works, and its meal
    // picker can still use the saved copy; it just can't ask the server (see below).
    const userId = diaryUserId;
    const loggedIn = Boolean(user);
    // `path` is kept in the state too, to know when a NEW path is asked for
    const [state, setState] = useState({ data: null, error: '', fromCache: false, path });
    const [attempt, setAttempt] = useState(0); // bumped by reload()

    useEffect(() => {
        if (!userId || !path) return;

        // If the page closes, or asks for another path, before the answers arrive,
        // `cancelled` stops this old request from overwriting the new one's data.
        let cancelled = false;

        const load = async () => {
            // 1. The saved copy (only shown if nothing fresher arrived first)
            const cached = await readCache(userId, path);
            if (cancelled) return;
            if (cached) {
                setState((prev) => (prev.data && !prev.fromCache
                    ? prev
                    : { data: cached.data, error: '', fromCache: true, path }));
            }

            // Not logged in (the login ran out): the saved copy is all there is
            if (!loggedIn) {
                if (!cached) setState({ data: null, error: 'Log in again to load this.', fromCache: false, path });
                return;
            }

            // 2. The latest from the server
            try {
                const res = await authFetch(path);
                const data = await res.json();
                if (!res.ok) throw new Error(data.message || 'Something went wrong.');
                if (cancelled) return;
                setState({ data, error: '', fromCache: false, path });
                await writeCache(userId, path, data);
            } catch (err) {
                if (cancelled) return;
                // 3. Offline, but there's a copy on screen: keep it (the Offline bar explains)
                if (err instanceof OfflineError && cached) return;
                setState({ data: null, error: err.message, fromCache: false, path });
            }
        };

        // A new path (another recipe): start fresh, so the old one isn't shown meanwhile.
        // The same path again (reload): keep showing what's there until the answer comes.
        setState((prev) => (prev.path === path ? prev : { data: null, error: '', fromCache: false, path }));
        load();
        // The cleanup function: runs when the page closes or before the effect runs again
        return () => {
            cancelled = true;
        };
    }, [userId, loggedIn, path, authFetch, attempt]);

    const reload = useCallback(() => setAttempt((n) => n + 1), []);

    // Change the data on screen AND the copy saved on the phone, without asking the server
    // again. Used after a small change the server already accepted (or is about to), like
    // starring an ingredient:
    //   updateData((data) => ({ ...data, ingredients: changedList }))
    // It takes a function (like setState does) so it always starts from the latest data.
    // The saved copy matters: other screens (e.g. the diary's food picker) read it too.
    const latestData = useRef(state.data);
    latestData.current = state.data;
    const updateData = useCallback((change) => {
        if (!latestData.current) return;
        const next = change(latestData.current);
        latestData.current = next; // so two quick changes in a row both count
        setState((prev) => ({ ...prev, data: next }));
        if (userId && path) writeCache(userId, path, next);
    }, [userId, path]);

    // Back online while showing the saved copy: get the latest by itself.
    // useRef remembers the previous value between renders WITHOUT causing a re-render,
    // so we can react only to the change "offline -> online" (not to every render while online).
    const online = useServerReachable();
    const wasOnline = useRef(online);
    const { fromCache } = state;
    useEffect(() => {
        if (online && !wasOnline.current && fromCache) reload();
        wasOnline.current = online;
    }, [online, fromCache, reload]);

    const { data, error } = state;
    return { data, error, fromCache, reload, updateData };
};

export default useCachedFetch;
