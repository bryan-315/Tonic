import { useLocation } from 'react-router-dom';

import { useDiarySync } from '../contexts/DiarySyncContext';
import { NEW_HOST, isOldAddress, newAddressFor } from '../utils/siteAddress';

import styles from '../styles/MovedNotice.module.css';

// "Tonic has moved", shown at the top of every page, ONLY on the old address.
//
// Why don't we just forward people automatically? To a phone, a new address is a whole new app
// with its own storage. Diary entries that only exist in the old app (made offline, not backed
// up yet) would be left behind. So people move when they're ready, and we warn them about those.
const MovedNotice = () => {
    // Hooks first, before the early return below
    const { pathname } = useLocation();
    const { waiting, loggedIn } = useDiarySync(); // waiting: diary changes not backed up yet

    if (!isOldAddress(window.location.hostname)) return null;

    return (
        // <details> = a box that opens and closes by itself when you tap its <summary>.
        // Closed it's one line, so it doesn't get in the way of people who aren't ready to move.
        <details className={styles.notice}>
            <summary className={styles.title}>
                Tonic has moved to <strong>{NEW_HOST}</strong>. Tap to see how to switch.
            </summary>

            {waiting > 0 && (
                <p className={styles.warning}>
                    Wait before switching: {waiting} diary {waiting === 1 ? 'change isn\'t' : 'changes aren\'t'} backed
                    up yet. Stay connected to the internet, and log in again if the diary asks you to.
                </p>
            )}
            <ol className={styles.steps}>
                <li>Open the new address in your browser{loggedIn ? ' and log in' : ''}.</li>
                <li>If you use Tonic as an app on your phone, install it again from there.</li>
                <li>Check that your things are there, then remove the old app.</li>
            </ol>
            <p className={styles.text}>
                Your account, foods, recipes and diary come with you. Only the display settings
                (theme, lbs or kg...) have to be chosen again.
            </p>
            <a href={newAddressFor(pathname)} className={styles.button}>Open {NEW_HOST}</a>
        </details>
    );
};

export default MovedNotice;
