import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { DEFAULT_THEME } from '../themes';
import { applyTheme } from '../utils/applyTheme';

// Display settings: the colour theme, what the diary counter shows, lbs or kg,
// and how the lists are sorted.
// Saved on this device only (localStorage), on purpose: it's how things LOOK,
// not data worth backing up (decided in the diary grilling, 2026-11-23).

const SETTINGS_KEY = 'tonicSettings';

export const DEFAULT_SETTINGS = {
    showProtein: false,
    showCarbs: false,
    showFat: false,
    // Fiber (part of carbs, added 2026-12-20) is for people who want to track it.
    // Off: no Fiber box in the forms and no fiber anywhere, so Tonic looks like before.
    // On: Fiber boxes in the food and quick food forms, and fiber in every total.
    showFiber: false,
    weightUnit: 'lbs',
    // How My Ingredients and My Recipes are sorted (see utils/sortList.js).
    // Set from the dropdown on those pages, and remembered here.
    ingredientSort: 'az',
    recipeSort: 'az',
    // Colour theme: a key from themes.js ('dark', 'light'...)
    theme: DEFAULT_THEME,
};

// Read the saved settings once, before the first render.
// Missing keys fall back to the defaults, so adding a new setting later can't break old saves.
// try/catch: localStorage can throw (blocked storage), and broken JSON shouldn't crash the app.
// Exported so index.js can put the theme on the page before the app first draws.
export const getSavedSettings = () => {
    try {
        const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
        return { ...DEFAULT_SETTINGS, ...(saved && typeof saved === 'object' ? saved : {}) };
    } catch {
        return DEFAULT_SETTINGS;
    }
};

const SettingsContext = createContext();

export const SettingsProvider = ({ children }) => {
    const [settings, setSettings] = useState(getSavedSettings);

    // Save whenever they change
    useEffect(() => {
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        } catch {
            // Storage blocked: the settings still work until the page is closed
        }
    }, [settings]);

    // Put the chosen theme on the page whenever it changes
    useEffect(() => {
        applyTheme(settings.theme);
    }, [settings.theme]);

    // Change some settings: updateSettings({ weightUnit: 'kg' })
    const updateSettings = useCallback((changes) => {
        setSettings((prev) => ({ ...prev, ...changes }));
    }, []);

    return (
        <SettingsContext.Provider value={{ settings, updateSettings }}>
            {children}
        </SettingsContext.Provider>
    );
};

// const { settings, updateSettings } = useSettings();
export const useSettings = () => useContext(SettingsContext);
