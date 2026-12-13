// Checks whether a photo file arrived COMPLETE, before we shrink and upload it.
//
// Why: on Android, right after you crop or edit a photo in the Gallery, the phone can hand the
// browser only the FIRST PART of the file (it still remembers the old, smaller file size).
// Chrome happily draws the part it got, fills the rest with grey, and our upload "works", so
// you end up with a grey photo and no error. This check catches that and refuses the upload.
//
// How: a JPEG file is a list of sections, each starting with a 2-byte "marker" (0xFF + a code):
//   FF D8          "START OF IMAGE"  (always the first 2 bytes)
//   FF E0..FF EF   info sections (camera details, colour profile, a small preview picture…)
//                  Each one says how long it is, so we can jump over it.
//   FF DA          "START OF SCAN": the actual picture data starts after this section
//   FF D9          "END OF IMAGE"    ("THE END")
// A cut-off file is missing its FF D9 after the picture data.
//
// Two traps this avoids:
// - The small preview picture inside the info sections is a mini JPEG with its OWN FF D9.
//   So we jump over the info sections first and only look for FF D9 AFTER the picture starts.
// - Samsung camera photos often keep extra data AFTER the FF D9 (e.g. the video of a "motion
//   photo"). So we can't just check the last 2 bytes of the file; we search for FF D9 instead.
//   Inside picture data, the byte FF is always followed by 00 (or a D0–D7 "restart" code), so
//   FF D9 there can only be the real end.
//
// Anything we don't understand (not a JPEG, or an unusual layout) counts as "not cut off":
// this check is only allowed to block photos it's SURE are broken.

/**
 * Looks at the raw bytes of a file. Returns true only for a JPEG that is clearly cut off.
 * Kept separate from the File-reading part below so it's easy to test.
 * @param {Uint8Array} bytes
 */
export function isJpegCutOff(bytes) {
    // Not a JPEG (no "START OF IMAGE")? Not our business: PNG, WebP… pass through.
    if (bytes.length < 2 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) return false;

    // 1. Jump from section to section until "START OF SCAN" (FF DA)
    let i = 2;
    let pictureStart = -1;
    while (pictureStart === -1) {
        // The file ends in the middle of the info sections: definitely cut off
        if (i + 1 >= bytes.length) return true;
        // Every section must start with FF. If not, the layout is unusual: don't judge it.
        if (bytes[i] !== 0xFF) return false;

        const code = bytes[i + 1];
        // Extra FF bytes are allowed as padding between sections: skip one and look again
        if (code === 0xFF) { i += 1; continue; }
        // A few markers have no length after them (they're just the 2 bytes): skip them
        if (code === 0x01 || (code >= 0xD0 && code <= 0xD7)) { i += 2; continue; }
        // THE END before any picture data: an odd file, but not a cut-off one
        if (code === 0xD9) return false;

        // The next 2 bytes say how long this section is (that count includes those 2 bytes)
        if (i + 3 >= bytes.length) return true;
        const length = (bytes[i + 2] << 8) | bytes[i + 3];
        const next = i + 2 + length;
        if (code === 0xDA) pictureStart = next;
        i = next;
    }

    // 2. Search the picture data for "END OF IMAGE" (FF D9)
    for (let j = pictureStart; j + 1 < bytes.length; j++) {
        if (bytes[j] === 0xFF && bytes[j + 1] === 0xD9) return false; // found it: complete
    }
    return true; // no "THE END" after the picture started: cut off
}

/**
 * Reads a picked photo and says whether it's a cut-off JPEG.
 * If the file can't be read at all, it answers false and lets the rest of the upload decide.
 * @param {File} file
 */
export async function isPhotoCutOff(file) {
    try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        return isJpegCutOff(bytes);
    } catch (err) {
        console.warn('Could not check whether the photo is complete:', err);
        return false;
    }
}
