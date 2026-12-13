// Shrinks a photo in the browser before it's uploaded (Feature 6, step 6b).
//
// Why: phone cameras make big files (a 50 MP Samsung photo can be 15–30 MB). Cloudinary's free
// plan refuses images over 10 MB, and big uploads are slow on mobile data. Recipe photos never
// need more than ~1600 pixels across, so we shrink them first:
//   a 25 MB, 8000-pixel-wide photo  ->  about 300 KB at 1600 pixels wide
//
// Bonus: phone photos carry hidden info (EXIF), including the GPS location where they were
// taken. Redrawing the photo keeps only the pixels, so that info is removed.
//
// How: draw the photo smaller on a <canvas> (an invisible drawing area), then save the canvas
// as a JPEG file.

const MAX_SIDE = 1600;     // longest side, in pixels
const JPEG_QUALITY = 0.85; // 0 to 1: 0.85 looks the same as the original to the eye

// Returns a new, smaller JPEG File.
// Throws if the browser can't open this kind of image (e.g. HEIC on some browsers).
export const shrinkPhoto = async (file) => {
    // createImageBitmap opens the image file. imageOrientation 'from-image' reads the photo's
    // "which way is up" note, so phone photos taken sideways come out the right way up.
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });

    // The new size: same shape, longest side at most MAX_SIDE (small photos keep their size)
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    // JPEG has no see-through parts: paint white first, or transparent PNG areas turn black
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close(); // free the full-size image from memory right away

    // canvas.toBlob gives the picture as file data. It uses a "callback" (a function it calls
    // when done) instead of a promise, so wrap it in a Promise to be able to `await` it.
    const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
            (result) => (result ? resolve(result) : reject(new Error('Could not shrink the photo.'))),
            'image/jpeg',
            JPEG_QUALITY
        );
    });

    // Keep the original name, with .jpg at the end (e.g. "dinner.png" -> "dinner.jpg")
    const name = file.name.replace(/\.[^.]*$/, '') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg' });
};
