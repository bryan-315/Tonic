import { Link } from 'react-router-dom';

import styles from '../styles/HomeWheel.module.css';

// The round menu on the home page: two arrows chasing each other (foods and recipes) around
// a closed book (the Diary). The shape comes from the owner's Figma drawing (2026-12-26), worked
// out with numbers here so both arrows are exactly the same.
//
// The animation is all in HomeWheel.module.css, and it plays whenever this appears,
// so every time the home page opens.

// ---------- The arrow's shape ----------
// The drawing is 308 wide and 308 tall, with the middle at 154, 154. That's just big enough
// for the arrows, so no room is wasted around them.
const SIZE = 308;
const MIDDLE = SIZE / 2;
const OUTER = 152; // from the middle to the arrow's outside edge
const INNER = 88;  // ...and to its inside edge
const TIP = 126;   // ...and to its point

// Angles are in degrees, going clockwise: 0 = right, 90 = down, 180 = left, 270 = up.
// So the top arrow goes from the bottom left, over the top, to the top right.
const BASE = 137.5;
const END = 312.5;
const POINT = 18;  // how far the tip sticks out (the base has a cut of the same size, so they fit)

// The place at some angle and distance from the middle, as "x y"
const place = (angle, distance) => {
    const radians = (angle * Math.PI) / 180; // Math.cos and Math.sin want radians
    const x = MIDDLE + distance * Math.cos(radians);
    const y = MIDDLE + distance * Math.sin(radians);
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
};

// turn: 0 for the top arrow, 180 for the bottom one (the same arrow, half a circle further)
const arrowPath = (turn) => {
    const base = BASE + turn;
    const end = END + turn;
    return [
        `M${place(base, OUTER)}`,                                // go to the base
        `A${OUTER} ${OUTER} 0 0 1 ${place(end, OUTER)}`,         // curve along the outside
        `L${place(end + POINT, TIP)}`,                           // line to the tip
        `L${place(end, INNER)}`,                                 // and back in
        `A${INNER} ${INNER} 0 0 0 ${place(base, INNER)}`,        // curve back along the inside
        `L${place(base + POINT, TIP)}Z`,                         // the cut in the base
    ].join('');
};

// ---------- The curved words ----------
// A curved line for words to sit on, like a baseline on paper. `center` is the angle its
// middle is at. The top arrow's words go clockwise. At the bottom, clockwise words would be
// upside down, so that line goes the other way.
const curve = (center, distance, halfAngle, clockwise) => {
    const from = clockwise ? center - halfAngle : center + halfAngle;
    const to = clockwise ? center + halfAngle : center - halfAngle;
    return `M${place(from, distance)}A${distance} ${distance} 0 0 ${clockwise ? 1 : 0} ${place(to, distance)}`;
};

const WORD_SIZE = 21;
const LETTER_WIDTH = 0.7; // of the word's size: every letter is as wide in this font (0.6), plus the space between (0.1)

// The underline under a word. text-decoration doesn't work on curved words in every browser,
// so it's a curved line of its own, as long as the word.
const underline = (word, center, distance, clockwise) => {
    const length = word.length * WORD_SIZE * LETTER_WIDTH;
    // How much of the circle that is: a full turn (360) is 2 x pi x distance long
    const halfAngle = ((length / (2 * Math.PI * distance)) * 360) / 2;
    return curve(center, distance, halfAngle, clockwise);
};

// Foods is on top because it comes first: you save foods, then build recipes from them.
// The names are in small letters, like "tonic" at the top of the page.
//
// wordAt, lineAt, textAt: how far from the middle the word, its underline and the small text sit.
// On the top arrow "lower" is closer to the middle; on the bottom one it's further away.
const ARROWS = [
    {
        id: 'foods', to: '/foods', word: 'foods', text: 'The foods you use, with their macros',
        turn: 0, center: 240, clockwise: true, wordAt: 123, lineAt: 118.5, textAt: 101, style: styles.foods,
    },
    {
        id: 'recipes', to: '/recipes', word: 'recipes', text: 'Build meals and see their totals',
        turn: 180, center: 60, clockwise: false, wordAt: 116, lineAt: 120.5, textAt: 138, style: styles.recipes,
    },
];

// The pages that flick over before the cover shuts
const PAGES = [0, 1, 2, 3, 4];

// Props:
//   date:  "Dec 26"
//   today: "1240 kcal", or '' while the diary is still being read
const HomeWheel = ({ date, today }) => (
    <nav className={styles.wheel} aria-label="Main sections">
        {/* The Diary is first here, so it's also first for screen readers and the Tab key */}
        <Link to="/diary" className={styles.book}>
            <span className={styles.back} />
            {PAGES.map((n) => (
                // --n: the page's number. The CSS uses it to start each page a bit later.
                <span key={n} className={styles.page} style={{ '--n': n }} />
            ))}
            <span className={styles.cover}>
                <span className={styles.title}>diary</span>
                <span className={styles.line}>{date}</span>
                <span className={styles.line}>{today}</span>
            </span>
        </Link>

        <svg className={styles.drawing} viewBox={`0 0 ${SIZE} ${SIZE}`}>
            {ARROWS.map(({ id, to, word, text, turn, center, clockwise, wordAt, lineAt, textAt, style }) => (
                <Link key={id} to={to} className={`${styles.arrowLink} ${style}`} aria-label={`${word}: ${text}`}>
                    {/* How the arrow grows: a copy of it slides around the circle into place, but
                        it's only visible inside this clipPath, which is the arrow's final shape.
                        So it comes in at the base, tip first. */}
                    <clipPath id={`${id}-shape`}>
                        <path d={arrowPath(turn)} />
                    </clipPath>
                    <g clipPath={`url(#${id}-shape)`}>
                        <path className={styles.arrow} d={arrowPath(turn)} />
                    </g>
                    {/* Invisible, but it catches taps: the whole arrow works before it has finished */}
                    <path className={styles.tapArea} d={arrowPath(turn)} />

                    {/* The words. <defs> holds the lines they sit on, which aren't drawn themselves.
                        startOffset 50% + text-anchor middle (in the CSS) = centered on the line. */}
                    <defs>
                        <path id={`${id}-word`} d={curve(center, wordAt, 80, clockwise)} />
                        <path id={`${id}-text`} d={curve(center, textAt, 80, clockwise)} />
                    </defs>
                    <g className={styles.words}>
                        <text className={styles.word} fontSize={WORD_SIZE}>
                            <textPath href={`#${id}-word`} startOffset="50%">{word}</textPath>
                        </text>
                        <path className={styles.underline} d={underline(word, center, lineAt, clockwise)} />
                        <text className={styles.text}>
                            <textPath href={`#${id}-text`} startOffset="50%">{text}</textPath>
                        </text>
                    </g>
                </Link>
            ))}
        </svg>
    </nav>
);

export default HomeWheel;
