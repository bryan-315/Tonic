// Switches on the service worker (src/service-worker.js) and watches for new versions.
//
// How updates work:
// 1. You push a new version. Cloudflare publishes it.
// 2. Next time Tonic is opened (or comes back to the screen), the browser checks for a new
//    service worker, finds one, and downloads the new files in the background.
// 3. The new version then WAITS: switching files under a page that's already open could break
//    it. We call `onUpdate`, which shows "A new version of Tonic is ready" with a Reload button.
// 4. Reload → we tell the waiting version to take over (SKIP_WAITING), then reload the page.
// If you ignore the message, the new version starts by itself the next time Tonic is fully
// closed and opened again.

/**
 * @param {{ onUpdate: (registration: ServiceWorkerRegistration) => void }} options
 */
export function register({ onUpdate }) {
    // Only in the built website (yarn build / Cloudflare). With `yarn start`, a saved copy of the
    // files would hide the changes you're making while coding.
    if (process.env.NODE_ENV !== 'production') return;
    // Very old browsers don't have service workers: Tonic still works, just not offline-first.
    if (!('serviceWorker' in navigator)) return;

    window.addEventListener('load', async () => {
        try {
            const registration = await navigator.serviceWorker.register(
                `${process.env.PUBLIC_URL}/service-worker.js`
            );

            // A version may already be waiting (downloaded during an earlier visit)
            if (registration.waiting && navigator.serviceWorker.controller) {
                onUpdate(registration);
            }

            // A new version starts downloading…
            registration.addEventListener('updatefound', () => {
                const newWorker = registration.installing;
                if (!newWorker) return;
                newWorker.addEventListener('statechange', () => {
                    // …and finished. If a version was already running, this one is an UPDATE.
                    // (With no version running, it's the very first install: nothing to say.)
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                        onUpdate(registration);
                    }
                });
            });

            // An installed app can stay open in the background for days. Check for a new
            // version every time it comes back to the screen.
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') {
                    registration.update().catch(() => {
                        // No signal: fine, we'll check next time
                    });
                }
            });
        } catch (err) {
            console.warn('Could not start the offline helper (service worker):', err);
        }
    });
}

/**
 * Called by the Reload button: lets the waiting new version take over, then reloads.
 * @param {ServiceWorkerRegistration} registration
 */
export function applyUpdate(registration) {
    const waiting = registration.waiting;
    if (!waiting) {
        window.location.reload();
        return;
    }
    // Reload once the new version is in charge. (Listening only now, after the click, so the
    // very first install never causes a surprise reload.)
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    waiting.postMessage({ type: 'SKIP_WAITING' });
}
