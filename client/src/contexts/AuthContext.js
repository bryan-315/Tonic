import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { fetchTracked } from '../utils/connection';
import { countUnsynced, wipeUserData } from '../utils/diaryDb';

const AuthContext = createContext();

// localStorage keys. The user info and the login token are saved separately.
const USER_KEY = 'tonicUser';
const TOKEN_KEY = 'tonicToken';
// Whose diary is on this device. It stays when a login runs out (the diary keeps working),
// and is cleared by Log out (see BACKLOG.md, "Offline design decisions").
const DIARY_OWNER_KEY = 'tonicDiaryOwner';

// Read saved values once, before the first render, so a refresh keeps you logged in.
// try/catch: localStorage can throw (e.g. blocked storage), and broken JSON shouldn't crash the app.
const getSavedUser = () => {
    try {
        const saved = localStorage.getItem(USER_KEY);
        return saved ? JSON.parse(saved) : null;
    } catch {
        return null;
    }
};
const getSavedToken = () => {
    try {
        return localStorage.getItem(TOKEN_KEY);
    } catch {
        return null;
    }
};
// Saved owner, or (for logins from before the diary existed) the saved user
const getSavedDiaryOwner = () => {
    try {
        return localStorage.getItem(DIARY_OWNER_KEY) || getSavedUser()?._id || null;
    } catch {
        return null;
    }
};

export const AuthProvider = ({ children }) => {
    // user: the logged-in user's info (null when logged out)
    // token: the login token ("membership card") the server gave us at login
    const [user, setUser] = useState(getSavedUser);
    const [token, setToken] = useState(getSavedToken);
    // diaryOwner: the user ID whose diary is on this device (can be set while logged out:
    // after a login runs out, the diary still works and waits to be backed up)
    const [diaryOwner, setDiaryOwner] = useState(getSavedDiaryOwner);

    // Keep localStorage in sync whenever user or token change
    useEffect(() => {
        try {
            if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
            else      localStorage.removeItem(USER_KEY);
            if (token) localStorage.setItem(TOKEN_KEY, token);
            else       localStorage.removeItem(TOKEN_KEY);
            if (diaryOwner) localStorage.setItem(DIARY_OWNER_KEY, diaryOwner);
            else            localStorage.removeItem(DIARY_OWNER_KEY);
        } catch {
            // If storage is blocked, the app still works; you just won't stay logged in after a refresh
        }
    }, [user, token, diaryOwner]);

    // Call after a successful login or signup:  if (await login(user, token)) navigate(...)
    // Returns false if the person changed their mind (see below), and nothing is logged in.
    //
    // If this device holds ANOTHER account's diary, it's removed from the device first.
    // Anything already backed up is safe on the server; if some changes aren't backed up yet,
    // ask first, because those would be lost for good.
    const login = useCallback(async (newUser, newToken) => {
        if (diaryOwner && diaryOwner !== newUser._id) {
            const waiting = await countUnsynced(diaryOwner);
            if (waiting > 0 && !window.confirm(
                `This device has ${waiting} diary change${waiting === 1 ? '' : 's'} from another account ` +
                `that ${waiting === 1 ? 'isn\'t' : 'aren\'t'} backed up yet. ` +
                `Logging in will delete ${waiting === 1 ? 'it' : 'them'} from this device. Continue?`
            )) {
                return false;
            }
            await wipeUserData(diaryOwner);
        }
        setDiaryOwner(newUser._id);
        setUser(newUser);
        setToken(newToken);
        return true;
    }, [diaryOwner]);

    // Log out (the Log out button). Removes this user's diary and offline copies from the
    // device too (decided 2026-11-22). LogoutButton.js warns first if anything isn't backed up.
    // Forgetting the token is all logging out needs: with JWT the server keeps no list.
    const logout = useCallback(async () => {
        if (diaryOwner) await wipeUserData(diaryOwner);
        setDiaryOwner(null);
        setUser(null);
        setToken(null);
    }, [diaryOwner]);

    // After a change on the Account page: the server sends back the updated user, and after a
    // password change, a new login token too (the old one stops working, see server/auth.js).
    // Same person, so the diary on the device stays.
    const updateAccount = useCallback((newUser, newToken) => {
        setUser(newUser);
        if (newToken) setToken(newToken);
    }, []);

    // A login that ran out (the server said 401). NOT the same as logging out:
    // the diary stays on the device and keeps working, and backs up after the next login.
    const expireLogin = useCallback(() => {
        setUser(null);
        setToken(null);
    }, []);

    // fetch(), but for routes that need a login.
    // It adds the token to the request, and if the server answers 401
    // (token missing, fake or expired) it ends the login with a message (expireLogin: the diary stays).
    // One exception: if the account was deleted (maybe on another device), there's nothing to log
    // back into, so it logs out fully and removes the diary from this device too (decided 2026-12-18).
    // If the server can't be reached at all, it throws an OfflineError with a friendly
    // message, and the whole app learns it's offline (see utils/connection.js).
    // Use it like fetch: const res = await authFetch('/api/me');
    const authFetch = useCallback(async (url, options = {}) => {
        const res = await fetchTracked(url, {
            ...options,
            headers: {
                ...options.headers,
                // The server's requireAuth middleware reads this header
                Authorization: `Bearer ${token}`,
            },
        });

        if (res.status === 401) {
            // Read the answer's code. clone(): an answer can only be read once, and the page
            // that called authFetch may still want to read it. .catch: not every 401 is JSON.
            const data = await res.clone().json().catch(() => ({}));
            if (data.code === 'accountDeleted') {
                await logout(); // forgets the login AND removes the diary from this device
                toast.error('This account was deleted, so it was removed from this device.', { id: 'account-deleted' });
            } else {
                expireLogin();
                // `id` stops the same toast from showing twice if several requests fail at once
                toast.error('Your login expired. Please log in again.', { id: 'login-expired' });
            }
        }
        return res;
    }, [token, expireLogin, logout]);

    // When the app first loads, check the saved login is still valid.
    useEffect(() => {
        // Saved user but no token = logged in before tokens existed. Treat it like a login
        // that ran out (quietly, and without removing the diary from the device).
        if (user && !token) {
            expireLogin();
            return;
        }
        if (!token) return;

        // Ask the server "who am I?". authFetch handles the 401 (expired) case by itself.
        const checkLogin = async () => {
            try {
                const res = await authFetch('/api/me');
                if (res.ok) {
                    const data = await res.json();
                    setUser(data.user); // refresh with the latest info from the database
                }
            } catch {
                // Server unreachable: keep the saved login and try again next time
            }
        };
        checkLogin();
        // Empty array on purpose: only run once, when the app loads.
        // (Re-running on every token change would re-check right after each login, which is pointless.)
    }, []);

    // Whose diary to show: the logged-in user, or, after a login ran out, the diary still on
    // this device (it keeps working and backs up after the next login)
    const diaryUserId = user ? user._id : diaryOwner;

    return (
        // Pages log in and out with login() and logout(), and the Account page uses
        // updateAccount(); setUser stays private to this file
        <AuthContext.Provider value={{ user, token, login, logout, updateAccount, authFetch, diaryUserId }}>
            {children}
        </AuthContext.Provider>
    );
};

// Custom hook for easier access to the AuthContext
export const useAuth = () => useContext(AuthContext);
