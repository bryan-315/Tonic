import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import { useAuth } from '../contexts/AuthContext';
import SharedLinks from '../components/SharedLinks';
import { addedTime } from '../utils/sortList';

import pageStyles from '../styles/Ingredients.module.css'; // page width, heading
import formStyles from '../styles/IngredientForm.module.css'; // boxes, hints, buttons
import styles from '../styles/Account.module.css';

// Account: see my details, and change my username, email or password.
// Each change is its own small form with its own Save button and error message, because you
// usually change one thing at a time (decided 2026-12-17).
//
// The server does the real checking (server/user_handlers/change*.js). Its messages
// ("Username already taken.", "That's not your current password.") are shown as they are.
const Account = () => {
    // Hooks go before any early return
    const { user } = useAuth();

    if (!user) {
        return (
            <div className={pageStyles.page}>
                <h2 className={pageStyles.heading}>Account</h2>
                <p>Please <Link to="/login">log in</Link> to see your account.</p>
            </div>
        );
    }

    // A MongoDB ID starts with the moment it was made, so the account's ID tells us when you joined
    const joined = new Date(addedTime(user) * 1000).toLocaleDateString(undefined, {
        year: 'numeric', month: 'long', day: 'numeric',
    });

    return (
        <div className={pageStyles.page}>
            <h2 className={pageStyles.heading}>Account</h2>

            {/* A "description list": label + value pairs */}
            <dl className={styles.details}>
                <dt>Username</dt>
                <dd>{user.username}</dd>
                <dt>Email</dt>
                <dd>{user.email}</dd>
                <dt>Joined</dt>
                <dd>{joined}</dd>
            </dl>

            <AccountForm
                legend="Change username"
                path="/api/me/username"
                fields={[{ name: 'username', label: 'New username', autoComplete: 'username' }]}
                startValues={(u) => ({ username: u.username })}
                successText={() => 'Username changed.'}
            />

            <AccountForm
                legend="Change email"
                hint="You log in with your email, so your current password is needed too."
                path="/api/me/email"
                fields={[
                    { name: 'email', label: 'New email', type: 'email', autoComplete: 'email' },
                    { name: 'currentPassword', label: 'Current password', type: 'password', autoComplete: 'current-password' },
                ]}
                startValues={(u) => ({ email: u.email, currentPassword: '' })}
                // Said clearly, because the email isn't confirmed yet: a typo would be your new login
                successText={(u) => `Email changed. From now on you log in with ${u.email}.`}
            />

            <AccountForm
                legend="Change password"
                hint="Your other devices will be logged out. This one stays logged in."
                path="/api/me/password"
                fields={[
                    { name: 'currentPassword', label: 'Current password', type: 'password', autoComplete: 'current-password' },
                    { name: 'newPassword', label: 'New password', type: 'password', autoComplete: 'new-password' },
                    { name: 'confirmPassword', label: 'New password again', type: 'password', autoComplete: 'new-password' },
                ]}
                startValues={() => ({ currentPassword: '', newPassword: '', confirmPassword: '' })}
                successText={() => 'Password changed. Other devices are logged out.'}
            />

            <SharedLinks />

            <DeleteAccount />
        </div>
    );
};

// One small form: some boxes, a Save button, and its own error message.
// Props:
//   legend, hint:  the title and the grey text under it
//   path:          the server route it sends to (PATCH)
//   fields:        the boxes: [{ name, label, type, autoComplete }]
//   startValues(user): what the boxes hold at first, and again after a save
//   successText(user): the green message after a save
const AccountForm = ({ legend, hint, path, fields, startValues, successText }) => {
    const { user, authFetch, updateAccount } = useAuth();
    const [values, setValues] = useState(() => startValues(user));
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    const handleChange = (e) => {
        setValues({ ...values, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSaving(true);
        try {
            const res = await authFetch(path, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(values),
            });
            const data = await res.json();
            if (!res.ok) {
                setError(data.message || 'Something went wrong. Please try again.');
                return;
            }
            // Save the updated user on the device (and the new login token after a password change)
            updateAccount(data.user, data.token);
            setValues(startValues(data.user)); // passwords are emptied, the new name/email shows
            toast.success(successText(data.user));
        } catch (err) {
            // Offline: authFetch throws an error with a friendly message (see utils/connection.js)
            setError(err.message || 'Something went wrong. Please try again.');
        } finally {
            // finally runs whether it worked or not, so the button never stays stuck on "Saving..."
            setSaving(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} noValidate>
            <fieldset className={formStyles.group}>
                <legend className={formStyles.legend}>{legend}</legend>
                {hint && <p className={formStyles.hint}>{hint}</p>}

                {fields.map((field) => (
                    <label key={field.name} className={formStyles.field}>
                        <span className={formStyles.label}>{field.label}</span>
                        <input
                            className={formStyles.input}
                            type={field.type || 'text'}
                            name={field.name}
                            value={values[field.name]}
                            onChange={handleChange}
                            autoComplete={field.autoComplete}
                        />
                    </label>
                ))}

                {/* role="alert": screen readers read it out as soon as it appears */}
                {error && <p className={formStyles.error} role="alert">{error}</p>}

                <button type="submit" className={`${formStyles.submitBtn} ${styles.saveBtn}`} disabled={saving}>
                    {saving ? 'Saving...' : 'Save'}
                </button>
            </fieldset>
        </form>
    );
};

// The word to type to confirm. Capitals are ignored, like on the server (deleteAccount.js).
const CONFIRM_WORD = 'DELETE';

// Delete my account: at the very bottom, in red, apart from the other forms.
// It can't be undone, so it takes three things before the button works (decided 2026-12-18):
//   1. the current password (someone holding your unlocked phone can't do it)
//   2. a tick box that says what gets deleted (so you read it)
//   3. typing DELETE (so it can't be done by accident)
// The server checks 1 and 3 again: the page can be skipped, the server can't.
const DeleteAccount = () => {
    const { authFetch, logout } = useAuth();
    const navigate = useNavigate();
    const [password, setPassword] = useState('');
    const [understood, setUnderstood] = useState(false);
    const [confirmText, setConfirmText] = useState('');
    const [error, setError] = useState('');
    const [deleting, setDeleting] = useState(false);

    // The button stays greyed out until all three are done
    const ready = password !== '' && understood && confirmText.trim().toUpperCase() === CONFIRM_WORD;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!ready) return;
        setError('');
        setDeleting(true);
        try {
            const res = await authFetch('/api/me', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ currentPassword: password, confirmText }),
            });
            const data = await res.json();
            if (!res.ok) {
                setError(data.message || 'Something went wrong. Please try again.');
                setDeleting(false);
                return;
            }
            // The account is gone from the server. Now forget it on this device too.
            // Go to the home page FIRST: logging out empties this page (it needs a user),
            // and a page that's already gone shouldn't be the one moving you elsewhere.
            navigate('/');
            // logout() forgets the login and removes the diary from this device.
            // (No "not backed up yet" warning like the Log out button: the diary is being deleted anyway.)
            await logout();
            toast.success('Your account was deleted.');
        } catch (err) {
            // Offline: authFetch throws an error with a friendly message (see utils/connection.js)
            setError(err.message || 'Something went wrong. Please try again.');
            setDeleting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} noValidate className={styles.dangerForm}>
            <fieldset className={`${formStyles.group} ${styles.dangerGroup}`}>
                <legend className={`${formStyles.legend} ${styles.dangerLegend}`}>Delete my account</legend>
                <p className={formStyles.hint}>
                    Deletes your account, foods, recipes, diary and photos from Tonic, right away and
                    for good. It can't be undone. Your other devices are logged out too.
                </p>

                <label className={formStyles.field}>
                    <span className={formStyles.label}>Current password</span>
                    <input
                        className={formStyles.input}
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                    />
                </label>

                {/* The whole row is the label, so tapping anywhere on it ticks the box */}
                <label className={styles.checkRow}>
                    <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={understood}
                        onChange={(e) => setUnderstood(e.target.checked)}
                    />
                    I understand everything is deleted for good
                </label>

                <label className={formStyles.field}>
                    <span className={formStyles.label}>Type {CONFIRM_WORD} to confirm</span>
                    <input
                        className={formStyles.input}
                        type="text"
                        value={confirmText}
                        onChange={(e) => setConfirmText(e.target.value)}
                        // Phone keyboards: capital letters, no autocorrect turning it into "Delete"
                        autoCapitalize="characters"
                        autoCorrect="off"
                        autoComplete="off"
                        spellCheck={false}
                    />
                </label>

                {error && <p className={formStyles.error} role="alert">{error}</p>}

                <button type="submit" className={styles.deleteBtn} disabled={!ready || deleting}>
                    {deleting ? 'Deleting...' : 'Delete my account forever'}
                </button>
            </fieldset>
        </form>
    );
};

export default Account;
