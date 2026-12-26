import { useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';

// A custom hook: send a change to the server as JSON and get its answer.
//
//   const send = useSendJson();
//   const data = await send('/api/folders', 'POST', { name: 'Meat', parentId: null });
//
// If the server refuses, it throws an Error with the server's message, so whoever called it
// can show that message (the pop-ups do it with try/catch).
const useSendJson = () => {
    const { authFetch } = useAuth();
    return useCallback(async (url, method, body) => {
        const res = await authFetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: body && JSON.stringify(body), // no body = nothing sent (e.g. DELETE)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Something went wrong.');
        return data;
    }, [authFetch]);
};

export default useSendJson;
