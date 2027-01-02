// Tonic moved from its free Cloudflare address (something.workers.dev) to its own domain on
// 2027-01-02. Both addresses open the same website; the old one shows a "we moved" notice.

export const NEW_HOST = 'tonicmacros.com';

// Is this the old address? `hostname` is the address without https:// (window.location.hostname)
export const isOldAddress = (hostname) => hostname.endsWith('.workers.dev');

// Where the notice's button goes. Someone looking at a shared link keeps that link;
// everyone else starts at the home page, where they can log in.
export const newAddressFor = (pathname) =>
    `https://${NEW_HOST}${pathname.startsWith('/share/') ? pathname : '/'}`;
