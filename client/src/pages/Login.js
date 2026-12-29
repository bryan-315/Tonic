import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { fetchTracked } from "../utils/connection";

import styles from "../styles/Auth.module.css";

import LogoutButton from "../components/LogoutButton";

const Login = () => {
    // States/Hooks
    const [input, setInput] = useState({
        email: "",
        password: ""
    });
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const navigate = useNavigate();
    const { user, login } = useAuth();
    // Where to go afterwards: back to the page that sent you here (a shared link), or home.
    // `state` comes from our own <Link state={...}>, never from the web address, so a link can't
    // use it to send you to another website.
    const location = useLocation();
    const goTo = location.state?.from || '/';

    // Functions
    const handleInputChange = (e) => {
        setInput({
            ...input,
            [e.target.name]: e.target.value
        });
    }

    const handleLogin = async (e) => {
        e.preventDefault();
        setError("");
        const { email, password } = input;
        // Basic validation
        if (!email || !password) {
            setError("All fields are required.");
            return;
        }
        // setLoading goes AFTER validation: if validation fails and returns early,
        // the button would otherwise be stuck on "Logging in..." forever (same fix as Signup)
        setLoading(true);
        try {
            // fetchTracked instead of fetch: it adds the server's address (needed online, where
            // the website and server are at different addresses), and if the server can't be
            // reached it throws an OfflineError with a friendly message (shown by the catch below)
            const res = await fetchTracked('/user/login', {
                method: 'POST',
                // for cookies later credentials: 'include'
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });
            const data = await res.json();
            if (!res.ok) {
                // Handle error
                console.error(data.message);
                setLoading(false);
                setError(data.message || 'Login failed');
                throw new Error(data.message || 'Login failed');
            }
            // Successful login: save the user AND their login token
            setLoading(false);
            // login() returns false if this device holds another account's diary changes that
            // aren't backed up, and the person chose not to lose them (see AuthContext.js)
            if (await login(data.user, data.token)) navigate(goTo);
        } catch (err) {
            setLoading(false);
            // Handle error
            console.error(err);
            setError(err.message || 'Login failed');
        }
        };

    return (
        <div className={styles.authWrapper}>
        {!user && 
        <>
            <h2 className={styles.authHeading}>Login to Your Tonic Account</h2>
            <form onSubmit={handleLogin} className={styles.authForm}>
            {error && <p className={styles.errorMsg}>{error}</p>}
                <div className={styles.formRow}>
                    <label htmlFor="email" className={styles.label}>Email</label>
                    <input
                        type="email"
                        name="email"
                        value={input.email}
                        onChange={handleInputChange}
                        required
                        className={styles.input}
                    />
                </div>
                <div className={styles.formRow}>
                    <label htmlFor="password" className={styles.label}>Password</label>
                <input
                    type="password"
                    name="password"
                    value={input.password}
                    onChange={handleInputChange}
                    required
                    className={styles.input}
                />
                </div>
                <button
                type="submit"
                className={styles.submitBtn}
                disabled={loading}
                >
                    {loading ? "Logging in..." : "Log in"}
                </button>
                {/*{!loading && <button type="submit">Log in</button>}
                {loading && <button disabled>Loading...</button>}*/}
            <p>Don't have an account? <Link to="/signup" state={location.state}>Sign up</Link></p>
            </form>
        </>}
        {user && <div>
            <h1>You are logged in as: {user.username}!</h1>
            <LogoutButton />
            <Link to="/">Go to Home</Link>
        </div>}
        </div>
    );
};

export default Login;