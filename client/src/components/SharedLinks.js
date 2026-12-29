import { useState } from 'react';
import toast from 'react-hot-toast';

import Loading from './Loading';
import copyText from '../utils/copyText';
import needsConnection from '../utils/needsConnection';
import useCachedFetch from '../utils/useCachedFetch';
import useSendJson from '../utils/useSendJson';
import { useServerReachable } from '../utils/connection';
import { contentsText, shareUrl } from '../utils/share';

import pageStyles from '../styles/Ingredients.module.css';
import formStyles from '../styles/IngredientForm.module.css';
import styles from '../styles/Share.module.css';

// "Shared links" on the Account page: the links that still work, to copy again or turn off.
const SharedLinks = () => {
    const { data, error, updateData } = useCachedFetch('/api/shares');
    // The copy saved on the phone can be old, so leave out the ones that ended since
    const shares = data ? data.shares.filter((share) => new Date(share.expiresAt) > new Date()) : null;

    // Take it off the list without loading everything again
    const removeShare = (id) => updateData((current) => ({
        ...current,
        shares: current.shares.filter((share) => share._id !== id),
    }));

    return (
        <section className={formStyles.group} aria-labelledby="shared-links-title">
            <h3 id="shared-links-title" className={styles.sectionTitle}>Shared links</h3>
            {error && <p className={pageStyles.errorBox} role="alert">{error}</p>}
            {!error && !shares && <Loading message="Loading your links..." />}
            {shares && shares.length === 0 && (
                <p className={formStyles.hint}>
                    No links right now. Tap Share on a recipe, My Recipes or My Foods to make one.
                </p>
            )}
            {shares && shares.length > 0 && (
                <>
                    <p className={formStyles.hint}>
                        A link you turn off stops working right away. What people already added stays theirs.
                    </p>
                    <ul className={pageStyles.list}>
                        {shares.map((share) => (
                            <LinkRow key={share._id} share={share} onTurnedOff={removeShare} />
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
};

// One link: what's in it, until when, Copy and Turn off
const LinkRow = ({ share, onTurnedOff }) => {
    const send = useSendJson();
    const online = useServerReachable();
    const [confirming, setConfirming] = useState(false); // "Turn off" tapped once: ask to be sure
    const [busy, setBusy] = useState(false);

    const until = new Date(share.expiresAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

    const handleCopy = async () => {
        if (await copyText(shareUrl(share.code))) toast.success('Link copied!');
        else toast.error('Couldn\'t copy the link.');
    };

    const handleTurnOff = async () => {
        if (!online) {
            needsConnection('Turning off a link needs a connection.');
            return;
        }
        setBusy(true);
        try {
            const data = await send(`/api/shares/${share._id}`, 'DELETE');
            toast.success(data.message);
            onTurnedOff(share._id); // this row disappears
        } catch (err) {
            toast.error(err.message);
            setBusy(false);
        }
    };

    return (
        <li className={styles.linkRow}>
            <p className={styles.linkName}>{share.title}</p>
            <p className={styles.small}>
                {contentsText(share.recipeCount, share.foodCount)} · works until {until}
            </p>
            <div className={styles.linkButtons}>
                {confirming ? (
                    <>
                        <button type="button" className={styles.offBtn} onClick={handleTurnOff} disabled={busy}>
                            {busy ? 'Turning off…' : 'Yes, turn it off'}
                        </button>
                        <button type="button" className={styles.plainBtn} onClick={() => setConfirming(false)} disabled={busy}>
                            Keep it
                        </button>
                    </>
                ) : (
                    <>
                        <button type="button" className={styles.outlineBtn} onClick={handleCopy}>Copy link</button>
                        <button type="button" className={styles.offBtn} onClick={() => setConfirming(true)}>Turn off</button>
                    </>
                )}
            </div>
        </li>
    );
};

export default SharedLinks;
