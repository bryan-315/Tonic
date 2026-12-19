import { THEMES, allColors, themeKeyFor } from '../themes';

// Put a theme on the page.
// Each theme colour becomes a CSS variable on <html>: background → --theme-background.
// colors.css points every colour job at these, so the whole app changes at once.
export const applyTheme = (setting) => {
    const theme = THEMES[themeKeyFor(setting)];
    const root = document.documentElement;

    for (const [name, value] of Object.entries(allColors(theme))) {
        root.style.setProperty(`--theme-${name}`, value);
    }

    // Lets the browser draw its own parts (scrollbars, dropdown lists, tick boxes) to match
    root.style.colorScheme = theme.mode;

    // The phone's top bar (when Tonic is installed) matches our top bar
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme.colors.surface);
};
