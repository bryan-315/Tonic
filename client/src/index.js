import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import "./styles/global.css";

// Context Imports
import { AuthProvider } from './contexts/AuthContext';
import { SidebarProvider } from './contexts/SidebarContext';
import { SettingsProvider } from './contexts/SettingsContext';
import { DiarySyncProvider } from './contexts/DiarySyncContext';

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