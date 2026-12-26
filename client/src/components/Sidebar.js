//import { useState } from 'react';
import { useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

import Icon from './Icon';

import styles from '../styles/Sidebar.module.css'; 

import { useAuth } from '../contexts/AuthContext';
import { useSidebar } from '../contexts/SidebarContext';
//import styles from './Sidebar.module.css'; // your future CSS module

// Screens this wide or narrower count as phones (the menu closes itself on page change).
// 767 so that a tablet held upright (768px) counts as a big screen.
const PHONE_MAX_WIDTH = 767;

const Sidebar = ({ children }) => {
    //const [isOpen, setIsOpen] = useState(false);
    const { isOpen, toggle, close } = useSidebar();
    const { user } = useAuth();
    // useLocation() gives the address of the page we're on (e.g. "/recipes").
    // It changes every time you go to another page.
    const { pathname } = useLocation();

    // On phones, close the menu whenever the page changes: when open, it covers a big part
    // of a narrow screen. This catches every way of changing page (a menu link, a card on
    // the home page, the back button), not just clicks in the menu.
    // On computers there's room for it, so it stays open.
    useEffect(() => {
        if (window.matchMedia(`(max-width: ${PHONE_MAX_WIDTH}px)`).matches) {
            close();
        }
    }, [pathname, close]);

    return (
        <div className={`${styles.sidebar} ${isOpen ? styles.expanded : styles.collapsed}`}>
            <button
                className={styles.toggleBtn}
                onClick={toggle}
                aria-label={isOpen ? 'Close sidebar' : 'Open sidebar'}
            >
                <Icon name={isOpen ? 'close' : 'menu'} />
            </button>
            
            {isOpen && <nav className={styles.nav}>
                {/* In here you could map a list of RecipeCards or Links */}
                <ul className={styles.navList}>
                    <li>
                        <NavLink to="/"
                        className={({ isActive }) =>
                            `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                        }>
                        <Icon name="home" />
                        { isOpen && <span className={isOpen ? styles.linkText : styles.linkTextHidden}>
                        Home
                        </span>}
                        </NavLink>
                    </li>
                    {/* The diary, recipes and ingredients are private, so these links only show when logged in */}
                    {user && <>
                        {/* Diary first and in its own color: it's the part of the app you'll
                            open most, and it's a different job from the recipe book below */}
                        <li>
                            <NavLink to="/diary"
                            className={({ isActive }) =>
                                `${styles.navLink} ${styles.diaryLink} ${isActive ? styles.diaryLinkActive : ''}`
                            }>
                                <Icon name="book" />
                                <span className={isOpen ? styles.linkText : styles.linkTextHidden}>
                                    Diary
                                </span>
                            </NavLink>
                        </li>
                        {/* Graphs of the diary, so it's in the diary's color too */}
                        <li>
                            <NavLink to="/progress"
                            className={({ isActive }) =>
                                `${styles.navLink} ${styles.diaryLink} ${isActive ? styles.diaryLinkActive : ''}`
                            }>
                                <span className={isOpen ? styles.linkText : styles.linkTextHidden}>
                                    Progress
                                </span>
                            </NavLink>
                        </li>
                        {/* Foods, then recipes: the same order and colors as on the home page */}
                        <li>
                            <NavLink to="/foods"
                            className={({ isActive }) =>
                                `${styles.navLink} ${styles.foodLink} ${isActive ? styles.foodLinkActive : ''}`
                            }>
                                <span className={isOpen ? styles.linkText : styles.linkTextHidden}>
                                    My Foods
                                </span>
                            </NavLink>
                        </li>
                        <li>
                            <NavLink to="/recipes"
                            className={({ isActive }) =>
                                `${styles.navLink} ${styles.recipeLink} ${isActive ? styles.recipeLinkActive : ''}`
                            }>
                                <span className={isOpen ? styles.linkText : styles.linkTextHidden}>
                                    My Recipes
                                </span>
                            </NavLink>
                        </li>
                        {/* My username, email and password */}
                        <li>
                            <NavLink to="/account"
                            className={({ isActive }) =>
                                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                            }>
                                <Icon name="account" />
                                <span className={isOpen ? styles.linkText : styles.linkTextHidden}>
                                    Account
                                </span>
                            </NavLink>
                        </li>
                    </>}
                    {/* Settings are saved on the device, so they work logged in or not */}
                    <li>
                        <NavLink to="/settings"
                        className={({ isActive }) =>
                            `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                        }>
                            <Icon name="settings" />
                            <span className={isOpen ? styles.linkText : styles.linkTextHidden}>
                                Settings
                            </span>
                        </NavLink>
                    </li>
                </ul>
                {children}
            </nav>}
        </div>
    );
};

export default Sidebar;