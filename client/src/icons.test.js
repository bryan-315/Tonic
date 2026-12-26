import fs from 'fs';
import path from 'path';
import { ICONS } from './icons';

// Every .js and .css file of the app, except the tests
const appFiles = (folder) =>
    fs.readdirSync(folder, { withFileTypes: true }).flatMap((item) => {
        const full = path.join(folder, item.name);
        if (item.isDirectory()) return appFiles(full);
        return /\.(js|css)$/.test(item.name) && !item.name.endsWith('.test.js') ? [full] : [];
    });

// Comments may use symbols (they're not on screen), so take them out before looking
const withoutComments = (code) =>
    code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');

// Arrows, technical symbols, shapes, stars, ticks and all emojis (but not – … · ×, which are text)
const SYMBOLS = /[\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{25A0}-\u{27FF}\u{2900}-\u{297F}\u{2B00}-\u{2BFF}\u{2039}\u{203A}\u{1F000}-\u{1FAFF}]/u;

const files = appFiles(__dirname).map((file) => [
    path.relative(__dirname, file),
    withoutComments(fs.readFileSync(file, 'utf8')),
]);

test('no emoji or symbol on screen: use <Icon name="..." /> instead', () => {
    const found = files.flatMap(([name, code]) =>
        code.split('\n').filter((line) => SYMBOLS.test(line)).map((line) => `${name}: ${line.trim()}`));
    expect(found).toEqual([]);
});

test('every icon used in the app exists', () => {
    const used = files.flatMap(([, code]) =>
        [...code.matchAll(/<Icon\s+name="(\w+)"/g)].map((match) => match[1]));
    expect(used.length).toBeGreaterThan(10); // the search itself works
    expect(used.filter((name) => !ICONS[name])).toEqual([]);
});
