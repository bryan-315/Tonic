/*
  icons.js: every icon in Tonic, drawn for the app.

  Each icon is one line of text: the "path" a pen follows on a 24 × 24 grid.
    M x y = move the pen there without drawing      L / l = straight line
    H, V  = straight line sideways / up-down        A / a = part of a circle
    C / c = a curve                                 Z / z = close the shape
  A capital letter means an exact place on the grid, a small one means "from where the pen is".
  Example: close = 'M6 6l12 12M18 6L6 18' is two crossing lines.

  This file is plain data on purpose (like themes.js): the phone app (React Native) can draw
  the same paths later, so both apps share the icons. The website draws them in
  components/Icon.js, which also sets the colour and the thickness of the lines.

  To change an icon: replace its line. In Figma, draw it with lines (not filled shapes) in a
  24 × 24 frame, export as SVG, and copy the text inside d="...".
*/

export const ICON_GRID = 24; // the size of the grid the paths are drawn on
export const ICON_LINE = 2;  // line thickness on that grid

export const ICONS = {
    // Food
    meal:     'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-2.5 1.5-3.5 5-3.5 10H17', // fork and knife
    food:     'M12 8c-2-1.6-7-1.6-7 4 0 4.5 3 8.5 5 8.5.9 0 1.2-.5 2-.5s1.1.5 2 .5c2 0 5-4 5-8.5 0-5.6-5-5.6-7-4zM12 8c0-2.5 1-4.5 3.5-5', // apple
    quick:    'M13 3L5 14h6l-1 7 8-11h-6z', // lightning bolt
    folder:   'M3 6h6l2 3h10v10H3z',

    // Diary
    note:     'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
    weight:   'M7.5 21a7 7 0 1 1 9 0zM8.5 9.5C6.8 5.5 7.5 3 10 3h4c2.5 0 3.2 2.5 1.5 6.5', // kettlebell
    calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',

    // Side menu
    menu:     'M4 6h16M4 12h16M4 18h16',
    home:     'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
    book:     'M12 6c-2-1.6-5-2-9-2v14c4 0 7 .4 9 2 2-1.6 5-2 9-2V4c-4 0-7 .4-9 2zM12 6v14',
    account:  'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4 3-6 8-6s8 2 8 6',
    settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0M7 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0', // sliders

    // Buttons
    star:     'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9-4.3-4.1 5.9-.8z',
    check:    'M5 12.5l4.5 4.5L19 7.5',
    close:    'M6 6l12 12M18 6L6 18',
    left:     'M15 5l-7 7 7 7',
    right:    'M9 5l7 7-7 7',
    back:     'M20 12H4M10 6l-6 6 6 6',

    // Messages
    warning:  'M12 4L2.5 20h19zM12 10v4M12 17v.1',
    offline:  'M4 4l16 16M2.5 9A14 14 0 0 1 7 6.2M11 5.1A14 14 0 0 1 21.5 9M6 13a9 9 0 0 1 4-2.2M15.5 11.4A9 9 0 0 1 18 13M9.5 16.5a4 4 0 0 1 4-.7M12 20v.1', // crossed-out wifi
    sync:     'M20 12a8 8 0 0 1-14.5 4.6M4 12a8 8 0 0 1 14.5-4.6M19 3v5h-5M5 21v-5h5', // two arrows in a circle
};
