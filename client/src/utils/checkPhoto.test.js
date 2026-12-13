import { isJpegCutOff } from './checkPhoto';

// Tiny fake JPEGs, built byte by byte. Real photos have the same layout, just much longer.
const START = [0xFF, 0xD8];                         // START OF IMAGE
const INFO = [0xFF, 0xE0, 0x00, 0x04, 0x4A, 0x46];  // an info section, 4 bytes long (incl. the length)
const SCAN = [0xFF, 0xDA, 0x00, 0x04, 0x01, 0x02];  // START OF SCAN, 4 bytes long
const PICTURE = [0x12, 0xFF, 0x00, 0x34, 0xFF, 0xD3, 0x56]; // picture data: FF 00 and a restart code are normal here
const END = [0xFF, 0xD9];                           // END OF IMAGE

const bytes = (...parts) => new Uint8Array(parts.flat());

describe('isJpegCutOff', () => {
    it('says a complete JPEG is fine', () => {
        expect(isJpegCutOff(bytes(START, INFO, SCAN, PICTURE, END))).toBe(false);
    });

    it('catches a JPEG cut off in the middle of the picture', () => {
        expect(isJpegCutOff(bytes(START, INFO, SCAN, PICTURE))).toBe(true);
    });

    it('catches a JPEG cut off in the middle of the info sections', () => {
        expect(isJpegCutOff(bytes(START, INFO.slice(0, 3)))).toBe(true);
    });

    it('accepts extra data after the end, like Samsung motion photos', () => {
        const samsungExtra = [0x53, 0x45, 0x46, 0x54, 0x00, 0x00, 0xAB, 0xCD];
        expect(isJpegCutOff(bytes(START, INFO, SCAN, PICTURE, END, samsungExtra))).toBe(false);
    });

    it("isn't fooled by the small preview picture's own end marker", () => {
        // An info section holding a mini JPEG (with its own FF D9), then the real picture, cut off
        const preview = [...START, 0x99, ...END];
        const infoWithPreview = [0xFF, 0xE1, 0x00, preview.length + 2, ...preview];
        expect(isJpegCutOff(bytes(START, infoWithPreview, SCAN, PICTURE))).toBe(true);
        expect(isJpegCutOff(bytes(START, infoWithPreview, SCAN, PICTURE, END))).toBe(false);
    });

    it('leaves other formats alone (PNG, empty file)', () => {
        const png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        expect(isJpegCutOff(bytes(png))).toBe(false);
        expect(isJpegCutOff(bytes([]))).toBe(false);
    });

    it("doesn't judge a JPEG whose layout it doesn't understand", () => {
        expect(isJpegCutOff(bytes(START, [0x00, 0x11, 0x22]))).toBe(false);
    });
});
