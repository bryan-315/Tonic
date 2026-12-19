import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import toast from "react-hot-toast";
import "./styles/colors.css"; // every colour job; loaded first so all styles can use them
import "./styles/global.css";
import { register, applyUpdate } from "./serviceWorkerRegistration";

// Context Imports
import { AuthProvider } from './contexts/AuthContext';
import { SidebarProvider } from './contexts/SidebarContext';
import { SettingsProvider } from './contexts/SettingsContext';
import { DiarySyncProvider } from './contexts/DiarySyncContext';
import { getSavedSettings } from './contexts/SettingsContext';
import { applyTheme } from './utils/applyTheme';

// Put the saved colour theme on the page BEFORE the app draws for the first time,
// so a light-theme user doesn't see a flash of dark first.
applyTheme(getSavedSettings().theme);

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(

    <AuthProvider>
        {/* Diary backups: when to back up, and the "✓ Backed up" status. Inside AuthProvider
            because it needs the login. */}
        <DiarySyncProvider>
        <SidebarProvider>
            {/* Settings (diary counter, lbs/kg), saved on this device */}
            <SettingsProvider>
                <App />
            </SettingsProvider>
        </SidebarProvider>
        </DiarySyncProvider>
    </AuthProvider>

);

// Offline helper (service worker): lets the installed app open with no signal.
// When a new version has been downloaded, show a message that stays until it's used.
// (Same `id` every time, so it never shows twice.)
register({
    onUpdate: (registration) => {
        toast(
            () => (
                <span>
                    A new version of Tonic is ready.
                    <button
                        type="button"
                        onClick={() => applyUpdate(registration)}
                        style={{ marginLeft: "0.75rem", padding: "0.5rem 0.9rem", minHeight: "44px", cursor: "pointer" }}
                    >
                        Reload
                    </button>
                </span>
            ),
            { id: "app-update", duration: Infinity }
        );
    },
});
