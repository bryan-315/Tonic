import { useEffect } from 'react';

import Icon from './Icon';

import styles from '../styles/IngredientPicker.module.css';

// A full-screen panel that slides over the diary page (same look as the recipe form's
// ingredient picker): a title bar with ✕ at the top, the content in the middle
// (it scrolls on its own), and an optional bar of buttons at the bottom, where a thumb reaches.
// It's NOT a separate page, so the diary underneath stays exactly as it was.
//
// Props:
//   title:     text in the title bar
//   onClose(): ✕, Escape
//   top:       optional extra content under the title (e.g. tabs and a search box)
//   footer:    optional buttons for the bottom bar
//   children:  the middle part
const DiarySheet = ({ title, onClose, top, footer, children }) => {
    // Stop the page behind from scrolling while the panel is open (see IngredientPicker.js)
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

    return (
        <div className={styles.overlay} role="dialog" aria-modal="true" aria-label={title}>
            <div className={styles.top}>
                <div className={top ? styles.titleRow : `${styles.titleRow} ${styles.titleRowAlone}`}>
                    <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
                        <Icon name="close" />
                    </button>
                    <h3 className={styles.title}>{title}</h3>
                </div>
                {top}
            </div>
            <div className={styles.listArea}>{children}</div>
            {footer && <div className={styles.bottom}>{footer}</div>}
        </div>
    );
};

export default DiarySheet;
