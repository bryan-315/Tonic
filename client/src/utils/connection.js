import { useSyncExternalStore } from 'react';

// Can the app reach the server right now? Every request through authFetch updates this,
// so the whole app knows (the "Offline" bar, the "+ New" buttons...). See BACKLOG.md, Story 5.7.
//
// Why not just navigator.onLine? It only says whether the PHONE has a network.
// The phone can be online while our server is down or asleep, and that matters just as much.

export const OFFLINE_MESSAGE = 'Can\'t reach the server right now. Check your connection and try again.';

// Thrown when a request couldn't reach the server at all (no network, server down).
// Pages can tell it apart from normal errors like "Recipe not found":
//   if (err instanceof OfflineError) ...
export class OfflineError extends Error {
    constructor() {
        super(OFFLINE_MESSAGE);
        this.name = 'OfflineError';
    }
}

// ---------- A tiny shared "store" (one value, plus who wants to hear when it changes) ----------
// React's useSyncExternalStore (below) lets components read a value that lives OUTSIDE React
// and re-render when it changes. It's how one variable here can update the whole app.

let serverReachable = true;
const listeners = new Set();

const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener); // React calls this when it stops listening
};

const getServerReachable = () => serverReachable;

export const setServerReachable = (value) => {
    if (value === serverReachable) return;
    serverReachable = value;
    listeners.forEach((listener) => listener());
};

// In a component: const online = useServerReachable();
export const useServerReachable = () => useSyncExternalStore(subscribe, getServerReachable);

// ---------- Where the server is ----------
// REACT_APP_API_URL: the server's address, e.g. "https://tonic-api-bhll.onrender.com".
// - On my PC it isn't set, so it's "" and requests stay "/api/...". `yarn start` then forwards
//   them to localhost:8000 (the "proxy" line in client/package.json).
// - Online, the website (Cloudflare) and the server (Render) live at different addresses, and there
//   is no `yarn start` to forward anything, so it's set in Cloudflare's build settings ("Build variables").
// Create React App only lets the website see settings whose name starts with REACT_APP_,
// and it copies their values INTO the built website. So never put a secret in one:
// anyone can read the website's code. (A server address isn't a secret.)
// The trailing "/" is removed so "https://x.com/" + "/api" doesn't become "https://x.com//api".
const API_URL = (process.env.REACT_APP_API_URL || '').replace(/\/+$/, '');

// ---------- fetch, but it notices when the server can't be reached ----------

// Like fetch(), and it keeps serverReachable up to date.
// `url` is a path on OUR server, like '/api/recipes'; the server's address is added here,
// in this one place, so no page needs to know where the server lives.
// - fetch() itself fails (no network, nothing listening)  -> unreachable, throws OfflineError
// - a 5xx answer that isn't JSON                          -> unreachable, throws OfflineError
//   (our server always answers in JSON. A non-JSON 5xx comes from something in between:
//    the dev proxy when `yarn dev` isn't running, or a hosting page saying the server is down.)
// - anything else (even 401 or 404)                        -> reachable, returns the response
export const fetchTracked = async (url, options) => {
    let res;
    try {
        res = await fetch(API_URL + url, options);
    } catch {
        setServerReachable(false);
        throw new OfflineError();
    }
    const isJson = (res.headers.get('content-type') || '').includes('application/json');
    if (res.status >= 500 && !isJson) {
        setServerReachable(false);
        throw new OfflineError();
    }
    setServerReachable(true);
    return res;
};

// Knock on the server's door to see if it's back. /api/me without a login answers
// 401 "Please log in" in JSON, which is enough to know the server is there.
export const checkServer = async () => {
    try {
        await fetchTracked('/api/me');
    } catch {
        // Still unreachable; fetchTracked already noted it
    }
};
