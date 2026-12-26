/*
  themes.js: Tonic's colour themes.

  A theme is a short list of colours. Everything else on screen is worked out
  from these in styles/colors.css (e.g. a card's border = a little text colour
  mixed into the card colour), so a new theme only needs this list.

  This file is plain JavaScript on purpose: the phone app (React Native) can
  read the same file later, so both apps share the themes.

  To add a theme: copy one below, give it a new key and name, change the
  colours. It shows up in Settings by itself. The tests (themes.test.js)
  check that it has every main colour and that its text is easy to read.
*/

// Every theme must have these. What each one is for:
export const MAIN_COLORS = [
    'background', // the page
    'surface',    // cards, boxes, the top bar
    'text',       // normal text
    'subtext',    // hints, faded text
    'accent',     // main buttons, links, names, what's chosen or focused
    'diary',      // everything diary (so it looks different from the recipe book)
    'error',      // errors, delete buttons
    'warning',    // warnings, offline bar, favourite stars
    'success',    // "Saved"
];

// A theme MAY have these. Left out = they copy the colour named here.
// They're ready for trying new colours (e.g. a colour per macro) without
// every theme having to choose them.
export const EXTRA_COLORS = {
    food: 'accent',    // food names
    recipe: 'accent',  // recipe names
    protein: 'text',
    carbs: 'text',
    fat: 'text',
    homeFoods: 'text',            // the Foods arrow on the home page
    homeFoodsText: 'background',  // the word on it
};

export const THEMES = {
    dark: {
        name: 'Tonic Dark',
        mode: 'dark', // tells the browser to draw its own parts (scrollbars, dropdowns) dark
        colors: {
            background: '#242425',
            surface:    '#1C1C1C',
            text:       '#cdecf5',
            subtext:    '#8FA3AA',
            accent:     '#7AA2F7', // light blue (the gloomy teal moved to the light theme)
            diary:      '#b79304', // gold
            error:      '#E06C75',
            warning:    '#E5C07B',
            success:    '#98C379',
        },
    },
    light: {
        name: 'Tonic Light',
        mode: 'light',
        colors: {
            background: '#F5F3EE', // soft off-white: easier on the eyes than pure white
            surface:    '#FFFFFF',
            text:       '#1E2A2F',
            subtext:    '#56636A',
            accent:     '#2B5F6D', // Tonic's teal: dark enough to read on a light page
            diary:      '#806200', // deeper gold: light gold is hard to read on white
            error:      '#B3363F',
            warning:    '#875600',
            success:    '#2E7234',
            homeFoods:     '#9DB7BE', // a paler teal than the Recipes arrow
            homeFoodsText: '#1E2A2F',
        },
    },
};

export const DEFAULT_THEME = 'dark';

// A theme's full colour list: its own colours, plus the extras it left out.
export const allColors = (theme) => {
    const colors = { ...theme.colors };
    for (const [extra, copyOf] of Object.entries(EXTRA_COLORS)) {
        if (!colors[extra]) colors[extra] = colors[copyOf];
    }
    return colors;
};

// Which theme a setting means. The setting is a theme key ('dark', 'light'...).
// Unknown keys (e.g. a theme that was removed) fall back to the default
// instead of breaking.
export const themeKeyFor = (setting) => (THEMES[setting] ? setting : DEFAULT_THEME);
