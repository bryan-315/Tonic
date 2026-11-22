import { NavLink } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

import LogoutButton from './LogoutButton';

import styles from '../styles/Navbar.module.css';

// Top bar: the logo (goes home) and the login buttons.
// Creating things happens on each page's own "+ New" button, so there's no create button here.
const Navbar = () => {
    const { user } = useAuth();

    return (
        <nav className={styles.navbar}>
            <NavLink to="/" className={styles.logo}>
                <h1>tonic</h1>
            </NavLink>
            <div className={styles.authGroup}>
                {user ? (
                    <LogoutButton />
                ) : (
                    <>
                        <NavLink to="/login" className={styles.button}>Log in</NavLink>
                        <NavLink to="/signup" className={styles.button}>Sign up</NavLink>
                    </>
                )}
            </div>
        </nav>
    );
};

export default Navbar;
