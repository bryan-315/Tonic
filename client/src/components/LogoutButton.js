import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useDiarySync } from '../contexts/DiarySyncContext';
import { useNavigate } from 'react-router-dom';
import { countUnsynced } from '../utils/diaryDb';

import styles from '../styles/Navbar.module.css';

const LogoutButton = () => {
    const { user, logout } = useAuth();
    const { syncNow } = useDiarySync();
    const navigate = useNavigate();
    const [busy, setBusy] = useState(false);

    // Logging out also removes your diary from this device (decided 2026-11-22), so:
    // 1. try a last backup, so nothing is lost if the server can be reached
    // 2. if some changes STILL aren't backed up (offline), warn before they're deleted
    const handleLogout = async () => {
        setBusy(true);
        await syncNow(); // never throws: problems only show in the backup note
        const waiting = await countUnsynced(user._id);
        if (waiting > 0 && !window.confirm(
            `${waiting} diary change${waiting === 1 ? '' : 's'} ${waiting === 1 ? 'isn\'t' : 'aren\'t'} backed up yet ` +
            'and will be lost. Log out anyway?'
        )) {
            setBusy(false);
            return;
        }

        // Forget the user and the login token, and remove the diary from this device.
        // No server call needed: with JWT the server doesn't keep a list of logged-in users.
        await logout();
        navigate('/');
    };

    return (
        <button
            onClick={handleLogout}
            className={styles.button}
            disabled={busy}
        >
            {busy ? 'Logging out…' : 'Logout'}
        </button>
    );
};

export default LogoutButton;
