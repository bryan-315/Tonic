import { THEMES, MAIN_COLORS, EXTRA_COLORS, DEFAULT_THEME, allColors, themeKeyFor } from './themes';

// Safety checks for themes.js. If you add a theme and forget a colour, or pick
// colours that make text hard to read, these fail and say which theme and why.

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

// How easy text is to read on a background: the standard "contrast ratio"
// from the web accessibility rules (WCAG). 1 = invisible, 21 = black on white.
// 4.5 or more is the minimum for normal text.
const contrast = (hexA, hexB) => {
    const luminance = (hex) => {
        let h = hex.slice(1);
        if (h.length === 3) h = [...h].map((c) => c + c).join('');
        const [r, g, b] = [0, 2, 4].map((i) => {
            const v = parseInt(h.slice(i, i + 2), 16) / 255;
            return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [light, dark] = [luminance(hexA), luminance(hexB)].sort((a, b) => b - a);
    return (light + 0.05) / (dark + 0.05);
};

describe.each(Object.entries(THEMES))('theme "%s"', (key, theme) => {
    test('has a name, and a mode of "dark" or "light"', () => {
        expect(typeof theme.name).toBe('string');
        expect(['dark', 'light']).toContain(theme.mode);
    });

    test.each(MAIN_COLORS)('has the main colour "%s" (as #rrggbb)', (name) => {
        expect(theme.colors[name]).toMatch(HEX);
    });

    test('has no misspelled colour names', () => {
        const known = [...MAIN_COLORS, ...Object.keys(EXTRA_COLORS)];
        const unknown = Object.keys(theme.colors).filter((name) => !known.includes(name));
        expect(unknown).toEqual([]);
    });

    test('extra colours it sets are real colours', () => {
        for (const name of Object.keys(EXTRA_COLORS)) {
            if (theme.colors[name] !== undefined) expect(theme.colors[name]).toMatch(HEX);
        }
    });

    // Pairs that must be easy to read: [text colour, background colour]
    test.each([
        ['text', 'background'],
        ['text', 'surface'],
        ['subtext', 'background'],
        ['accent', 'background'],
        ['diary', 'background'],
        ['error', 'background'],
    ])('%s is readable on %s (contrast 4.5 or more)', (fg, bg) => {
        expect(contrast(theme.colors[fg], theme.colors[bg])).toBeGreaterThanOrEqual(4.5);
    });

    // The food and recipe colours: as names on the page and on cards, and with page-coloured
    // words on them (the main buttons of the recipe pages)
    test.each([
        ['food', 'background'],
        ['food', 'surface'],
        ['recipe', 'background'],
        ['recipe', 'surface'],
    ])('%s is readable on %s', (fg, bg) => {
        const colors = allColors(theme);
        expect(contrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
    });
});

test('the default theme exists', () => {
    expect(THEMES[DEFAULT_THEME]).toBeDefined();
});

test('allColors fills in the extra colours a theme left out', () => {
    const colors = allColors({ colors: { text: '#111111', accent: '#222222' } });
    expect(colors.food).toBe('#222222');    // copies accent
    expect(colors.protein).toBe('#111111'); // copies text
    expect(allColors({ colors: { accent: '#222222', food: '#333333' } }).food).toBe('#333333'); // its own wins
});

test('themeKeyFor picks the right theme', () => {
    expect(themeKeyFor('light')).toBe('light');
    expect(themeKeyFor('a-removed-theme')).toBe(DEFAULT_THEME); // unknown → default, not broken
    expect(themeKeyFor(undefined)).toBe(DEFAULT_THEME);
});
