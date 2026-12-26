import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';

import { useServerReachable } from '../utils/connection';

import styles from '../styles/Ingredients.module.css';

// A link to a page that needs the server (create or edit a recipe/ingredient).
// Online: a normal link. Offline: it looks faded, and tapping it says why it doesn't work.
// `state` (optional) travels with the link without showing in the address.
// (Decided 2026-11-22: create / edit / delete need a connection, and their buttons say so.)
//
//   <OnlineLink to="/recipes/new" className={styles.newBtn} offlineMessage="...">+ New</OnlineLink>
const OnlineLink = ({ to, state, className, offlineMessage, children }) => {
    const online = useServerReachable();

    if (online) {
        return <Link to={to} state={state} className={className}>{children}</Link>;
    }
    return (
        <button
            type="button"
            className={`${className} ${styles.needsConnection}`}
            // aria-disabled (not disabled) so it can still be tapped to show the message
            aria-disabled="true"
            // `id` stops the same message from stacking up if tapped several times
            onClick={() => toast(offlineMessage, { id: 'needs-connection', icon: '📴' })}
        >
            {children}
        </button>
    );
};

export default OnlineLink;
