import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';

import { contentsText, shareUrl } from '../utils/share';
import copyText from '../utils/copyText';

// Same pop-up look as the folder settings
import dialog from '../styles/DeleteIngredientDialog.module.css';
import folderStyles from '../styles/Folders.module.css';
import styles from '../styles/Share.module.css';

// The pop-up with a finished link: send it, or copy it.
//
// Props:
//   share:     the link, as the server sent it: { code, title, recipeCount, foodCount, expiresAt }
//   note:      optional extra line
//   isRecipe:  true = the recipe colour (green)
//   onClose()
const ShareLinkDialog = ({ share, note, isRecipe, onClose }) => {
    const linkBox = useRef(null);
    const url = shareUrl(share.code);
    // The phone's own "share with..." menu. Most computers' browsers don't have it.
    const canSend = typeof navigator.share === 'function';

    // Stop the page behind from scrolling while it's open (same as the other pop-ups)
    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, []);

    // Escape closes it
    useEffect(() => {
        const handleKey = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [onClose]);

    const handleSend = async () => {
        try {
            await navigator.share({ title: `${share.title} on Tonic`, url });
        } catch (err) {
            // AbortError = they closed the phone's menu without choosing: not a problem
            if (err.name !== 'AbortError') toast.error('That didn\'t work. Copy the link instead.');
        }
    };

    const handleCopy = async () => {
        if (await copyText(url)) {
            toast.success('Link copied!');
        } else {
            // Select it, so it can be copied by hand
            linkBox.current.focus();
            linkBox.current.select();
            toast.error('Couldn\'t copy it. The link is selected, so you can copy it yourself.');
        }
    };

    // createPortal draws this at the end of the page's <body> instead of inside the page that
    // opened it. That way it doesn't inherit the page's colours, and picks its own (isRecipe).
    return createPortal(
        <div className={isRecipe ? 'recipe-colors' : undefined}>
            <div className={dialog.backdrop} onClick={onClose}>
                {/* stopPropagation: a tap INSIDE the box shouldn't also count as a tap on the backdrop */}
                <div
                    className={dialog.box}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="share-dialog-title"
                    onClick={(e) => e.stopPropagation()}
                >
                    <h3 id="share-dialog-title" className={`${dialog.title} ${styles.wrap}`}>Share {share.title}</h3>
                    <p className={dialog.text}>{contentsText(share.recipeCount, share.foodCount)}.</p>
                    {note && <p className={styles.small}>{note}</p>}

                    {/* readOnly: it can be selected and copied, but not changed */}
                    <input
                        ref={linkBox}
                        className={`${folderStyles.nameInput} ${styles.link}`}
                        type="text"
                        value={url}
                        readOnly
                        aria-label="The link"
                        onFocus={(e) => e.target.select()}
                    />

                    <div className={dialog.choices}>
                        {canSend && (
                            <button type="button" className={folderStyles.saveBtn} onClick={handleSend}>
                                Send…
                            </button>
                        )}
                        <button
                            type="button"
                            className={canSend ? styles.outlineBtn : folderStyles.saveBtn}
                            onClick={handleCopy}
                        >
                            Copy link
                        </button>
                        <p className={styles.small}>
                            Works for 30 days. Anyone with the link can see these foods and recipes, and
                            your username. Never your diary, weight or email. You can turn it off on the
                            Account page.
                        </p>
                        <button type="button" className={dialog.cancelBtn} onClick={onClose}>Done</button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default ShareLinkDialog;
