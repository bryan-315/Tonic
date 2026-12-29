import { useCallback, useState } from 'react';
import toast from 'react-hot-toast';

import SharePicker from './SharePicker';
import ShareLinkDialog from './ShareLinkDialog';
import needsConnection from '../utils/needsConnection';
import useSendJson from '../utils/useSendJson';
import { useServerReachable } from '../utils/connection';

import styles from '../styles/Share.module.css';

// The "Share" button, with everything it opens. It works in two ways:
// - on a recipe:   <ShareButton recipe={recipe} note="..." />
//                  makes the link for that recipe right away
// - on a list:     <ShareButton startTab="foods" startFolderId={id or null} />
//                  first asks what to share (SharePicker)
const ShareButton = ({ recipe, note, startTab, startFolderId }) => {
    const send = useSendJson();
    const online = useServerReachable();
    const [picking, setPicking] = useState(false); // the "What do you want to share?" window is open
    const [busy, setBusy] = useState(false);
    const [share, setShare] = useState(null);      // the finished link
    const [open, setOpen] = useState(false);       // the pop-up showing it

    // useCallback: the pop-ups use these in a useEffect (for the Escape key)
    const closePicker = useCallback(() => setPicking(false), []);
    const closeLink = useCallback(() => setOpen(false), []);

    const showLink = (newShare) => {
        setPicking(false);
        setShare(newShare);
        setOpen(true);
    };

    const handleClick = async () => {
        if (!online) {
            needsConnection('Sharing needs a connection.');
            return;
        }
        if (!recipe) {
            setPicking(true);
            return;
        }
        // Tapped again for the same version of the recipe: show the same link, instead of
        // making a new one each time
        const version = `${recipe._id} ${recipe.updatedAt}`;
        if (share && share.version === version) {
            setOpen(true);
            return;
        }
        setBusy(true);
        try {
            const data = await send('/api/shares', 'POST', { recipeIds: [recipe._id] });
            showLink({ ...data.share, version });
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBusy(false); // whether it worked or not
        }
    };

    return (
        <>
            <button type="button" className={styles.shareBtn} onClick={handleClick} disabled={busy}>
                {busy ? 'Sharing…' : 'Share'}
            </button>
            {picking && (
                <SharePicker
                    startTab={startTab}
                    startFolderId={startFolderId}
                    onMade={showLink}
                    onClose={closePicker}
                />
            )}
            {open && (
                <ShareLinkDialog
                    share={share}
                    note={note}
                    isRecipe={share.recipeCount > 0}
                    onClose={closeLink}
                />
            )}
        </>
    );
};

export default ShareButton;
