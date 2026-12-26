import { useEffect } from 'react';

import Icon from './Icon';
import { useServerReachable, checkServer } from '../utils/connection';

import styles from '../styles/OfflineBar.module.css';

// How often to check whether the server is back, while offline
const RETRY_EVERY_MS = 20000;

// A small bar at the top of every page while the server can't be reached:
// "Offline: showing saved data." The diary keeps working normally underneath.
// It checks by itself every 20 seconds, and when the phone gets its network back.
const OfflineBar = () => {
    const online = useServerReachable();

    useEffect(() => {
        if (online) return;
        const timer = setInterval(checkServer, RETRY_EVERY_MS);
        // The browser fires "online" when the phone's network comes back
        window.addEventListener('online', checkServer);
        return () => {
            clearInterval(timer);
            window.removeEventListener('online', checkServer);
        };
    }, [online]);

    if (online) return null;

    return (
        // role="status": screen readers announce it when it appears
        <div className={styles.bar} role="status">
            <span><Icon name="offline" /> Offline: showing saved data.</span>
            <button type="button" className={styles.retryBtn} onClick={checkServer}>
                Try again
            </button>
        </div>
    );
};

export default OfflineBar;
