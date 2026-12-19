import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import toast from 'react-hot-toast';

import { shrinkPhoto } from '../utils/shrinkPhoto';
import { isPhotoCutOff } from '../utils/checkPhoto';

const CLOUD_NAME    = 'djijwros2';
const UPLOAD_PRESET = 'tonic_unsigned';
const UPLOAD_URL    = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`;

// Photos are shrunk in the browser before uploading (see utils/shrinkPhoto.js), so even huge
// phone photos end up small. Two limits remain:
// - MAX_PICK_MB: the biggest file you can pick at all. Opening a giant image takes a lot of
//   memory and could freeze a phone's browser.
// - MAX_UPLOAD_MB: Cloudinary's free plan refuses images over 10 MB. Only matters when a photo
//   can't be shrunk (the browser can't open its format) and the original is sent as-is.
// These checks are for FRIENDLY messages: anyone could skip the website and upload straight to
// Cloudinary, so the real protection is in Cloudinary's settings (BACKLOG.md, step 6c).
const MB = 1024 * 1024;
const MAX_PICK_MB = 50;
const MAX_UPLOAD_MB = 10;

const ImageUploader = ({ imageUrl, onUpload }) => {
    const onDrop = useCallback(async files => {
        const original = files[0];
        // Nothing accepted (e.g. the file was refused below): nothing to upload
        if (!original) return;

        // One message that changes as it goes (same `id` = update it instead of adding another)
        const toastId = toast.loading('Uploading photo…');
        try {
            // 0. Make sure the whole photo arrived. Right after a photo is edited, Android can
            //    hand over only part of the file, which would upload as a mostly grey picture.
            //    (See utils/checkPhoto.js.)
            if (await isPhotoCutOff(original)) {
                toast.error("This photo didn't fully load from your phone. Wait a minute and try again, or save a copy of it in your gallery first.", { id: toastId, duration: 8000 });
                return;
            }

            // 1. Shrink it. If the browser can't open this format, send the original if it's
            //    small enough for Cloudinary.
            let file;
            try {
                file = await shrinkPhoto(original);
            } catch (err) {
                console.warn('Could not shrink the photo, sending the original:', err);
                if (original.size > MAX_UPLOAD_MB * MB) {
                    toast.error(`This photo's format can't be shrunk, and it's over ${MAX_UPLOAD_MB} MB. Try a JPG or PNG.`, { id: toastId });
                    return;
                }
                file = original;
            }

            // 2. Upload it to Cloudinary, which answers with the photo's web address
            const data = new FormData();
            data.append('file', file);
            data.append('upload_preset', UPLOAD_PRESET);
            const res = await fetch(UPLOAD_URL, { method: 'POST', body: data });
            const json = await res.json();
            if (!res.ok) {
                toast.error(json.error?.message || 'Failed to upload image', { id: toastId });
                return;
            }
            toast.success('Photo uploaded', { id: toastId });
            onUpload(json.secure_url);
        } catch (err) {
            console.error('Upload error:', err);
            toast.error(err.message || 'Network error uploading image', { id: toastId });
        }
    }, [onUpload]);

    // react-dropzone checks the type and size itself, and sends refused files here instead
    const onDropRejected = useCallback(rejections => {
        const codes = rejections.flatMap(rejection => rejection.errors.map(error => error.code));
        if (codes.includes('file-too-large')) {
            toast.error(`That photo is too big. Photos must be under ${MAX_PICK_MB} MB.`);
        } else if (codes.includes('file-invalid-type')) {
            toast.error('Please choose an image file (JPG, PNG, WebP…).');
        } else {
            toast.error('Please choose one image.');
        }
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        onDropRejected,
        accept: { 'image/*': [] },
        maxSize: MAX_PICK_MB * MB,
        multiple: false,
    });

    return (
        <fieldset>
        <legend>Image (optional)</legend>
        <div
            {...getRootProps()}
            style={{ border: '2px dashed var(--upload-border)', padding: '1rem', textAlign: 'center' }}
        >
            <input {...getInputProps()} />
            {isDragActive
            ? 'Drop the image here…'
            : 'Drag & drop an image, or click to select'}
        </div>
        {imageUrl && (
            <div style={{ marginTop: '1rem' }}>
            <img
                src={imageUrl}
                alt="preview"
                style={{
                    width: '100%',
                    height: '100%',
                    maxWidth: '400px',
                    objectFit: 'cover'
                    }}
            />
            </div>
        )}
        </fieldset>
    );
}

export default ImageUploader;