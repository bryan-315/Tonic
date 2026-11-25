//import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { FaBars, FaTimes, FaHome, FaBookOpen, FaCog } from 'react-icons/fa';

import styles from '../styles/Sidebar.module.css'; 

import { useAuth } from '../contexts/AuthContext';
import { useSidebar } from '../contexts/SidebarContext';
//import styles from './Sidebar.module.css'; // your future CSS module

const Sidebar = ({ children }) => {
    //const [isOpen, setIsOpen] = useState(false);
    const { isOpen, toggle } = useSidebar();
    const { user } = useAuth();
    
    return (
        <div className={`${styles.sidebar} ${isOpen ? styles.expanded : styles.collapsed}`}>
            <button
                className={styles.toggleBtn}
                onClick={toggle}
                aria-label={isOpen ? 'Close sidebar' : 'Open sidebar'}
            >
                {isOpen ? <FaTimes /> : <FaBars />}
            </button>
            
            {isOpen && <nav className={styles.nav}>
                {/* In here you could map a list of RecipeCards or Links */}
                <ul className={styles.navList}>
                    <li>
                        <NavLink to="/"
                        className={({ isActive }) =>
                            `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                        }>
                        <FaHome />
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
                                <FaBookOpen />
                                <span className={isOpen ? styles.linkText : styles.linkTextHidden}>
                                    Diary
                                </span>
                            </NavLink>
                        </li>
                        <li>
                            <NavLink to="/recipes"
                            className={({ isActive }) =>
                                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                            }>
                                <span className={isOpen ? styles.linkText : styles.linkTextHidden}>
                                    My Recipes
                                </span>
                            </NavLink>
                        </li>
                        <li>
                            <NavLink to="/ingredients"
                            className={({ isActive }) =>
                                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                            }>
                                <span className={isOpen ? styles.linkText : styles.linkTextHidden}>
                                    My Ingredients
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
                            <FaCog />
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