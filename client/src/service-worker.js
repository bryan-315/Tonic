/* eslint-disable no-restricted-globals */
// (`self` means "this service worker" here; the rule above is for normal page code.)

// THE SERVICE WORKER: a small helper the browser keeps running next to Tonic, even with no
// signal. It sits between the app and the internet, and for some requests it answers with a
// saved copy instead of going online. That's what lets the installed app OPEN offline.
//
// What it saves:
//   1. The website's own files (HTML, JavaScript, CSS). Saved when it installs.
//   2. The font (from Google Fonts) and recent food photos (from Cloudinary), as they're seen.
// What it NEVER saves: answers from our server (/api, /user). Your data already has its own
// offline system (the diary's browser database and the saved lists, see utils/diaryDb.js),
// and a second copy here could show old or someone else's data.
//
// It only runs in the BUILT website (yarn build / Cloudflare), not with `yarn start`.
// Create React App finds this file by its name and fills in the list of files (see below).

import { clientsClaim } from 'workbox-core';
import { ExpirationPlugin } from 'workbox-expiration';
import { precacheAndRoute, createHandlerBoundToURL } from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { CacheFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

// Take charge of open pages as soon as this service worker becomes active
clientsClaim();

// 1. The website's files. At build time, `self.__WB_MANIFEST` is replaced by the list of every
//    file in the build (each with a fingerprint), so they're all saved when the service worker
//    installs. When a new version is pushed, only the changed files are downloaded again.
precacheAndRoute(self.__WB_MANIFEST);

// Opening ANY page (e.g. /diary/2026-12-13) gets the saved index.html; React Router then
// shows the right page. It's the offline version of the "single-page-application" setting in
// wrangler.jsonc (Cloudflare, which hosts the website).
// Server addresses are left out: they must always really go to the server.
registerRoute(
    new NavigationRoute(createHandlerBoundToURL(process.env.PUBLIC_URL + '/index.html'), {
        denylist: [/^\/api/, /^\/user/],
    })
);

// 2a. The font. The stylesheet (small, may change): use the saved copy right away and fetch a
//     fresh one in the background. The font files themselves never change: saved for a year.
registerRoute(
    ({ url }) => url.origin === 'https://fonts.googleapis.com',
    new StaleWhileRevalidate({ cacheName: 'google-fonts-styles' })
);
registerRoute(
    ({ url }) => url.origin === 'https://fonts.gstatic.com',
    new CacheFirst({
        cacheName: 'google-fonts-files',
        plugins: [
            // Status 0 = a response from another website that the browser won't let us read
            // (normal for fonts and images from other sites). Still fine to save and show.
            new CacheableResponsePlugin({ statuses: [0, 200] }),
            new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 365 * 24 * 60 * 60 }),
        ],
    })
);

// 2b. Food photos. A photo's address never changes (a new photo gets a new address), so the
//     saved copy is always right. Keep the 200 most recently seen, for up to 60 days, so the
//     phone's storage can't fill up.
registerRoute(
    ({ url, request }) => url.hostname === 'res.cloudinary.com' && request.destination === 'image',
    new CacheFirst({
        cacheName: 'photos',
        plugins: [
            new CacheableResponsePlugin({ statuses: [0, 200] }),
            new ExpirationPlugin({
                maxEntries: 200,
                maxAgeSeconds: 60 * 24 * 60 * 60,
                // If the phone runs low on space, the browser may empty this cache first
                purgeOnQuotaError: true,
            }),
        ],
    })
);

// Updates: a new version waits politely until every Tonic tab is closed. The website shows
// "A new version of Tonic is ready" with a Reload button; clicking it sends this message,
// and the new version takes over right away (see serviceWorkerRegistration.js).
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

// Anything not matched above (including every request to our server) isn't touched:
// the browser sends it to the internet as usual.
