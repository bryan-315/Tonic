import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import toast from 'react-hot-toast';

const CLOUD_NAME    = 'djijwros2';
const UPLOAD_PRESET = 'tonic_unsigned';
const UPLOAD_URL    = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`;

// Biggest photo allowed: 10 MB (Cloudinary's free plan limit per image).
// This check is only for a FRIENDLY message: anyone could skip the website and upload straight
// to Cloudinary, so the real protection is in Cloudinary's settings (BACKLOG.md, step 6c).
const MAX_PHOTO_MB = 10;
const MAX_PHOTO_BYTES = MAX_PHOTO_MB * 1024 * 1024;

const ImageUploader = ({ imageUrl, onUpload }) => {
    const onDrop = useCallback(async files => {
        const file = files[0];
        // Nothing accepted (e.g. the file was refused below): nothing to upload
        if (!file) return;
        const data = new FormData();
        data.append('file', file);
        data.append('upload_preset', UPLOAD_PRESET);
        try {
            const res = await fetch(UPLOAD_URL, { method: 'POST', body: data });
            const json = await res.json();
            if (!res.ok) {
                toast.error(json.error?.message || 'Failed to upload image');
                return;
            }
            onUpload(json.secure_url);
        } catch (err) {
            console.error('Upload error:', err);
            toast.error(err.message || 'Network error uploading image');
        }
    }, [onUpload]);

    // react-dropzone checks the type and size itself, and sends refused files here instead
    const onDropRejected = useCallback(rejections => {
        const codes = rejections.flatMap(rejection => rejection.errors.map(error => error.code));
        if (codes.includes('file-too-large')) {
            toast.error(`That photo is too big. Photos must be under ${MAX_PHOTO_MB} MB.`);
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
        maxSize: MAX_PHOTO_BYTES,
        multiple: false,
    });

    return (
        <fieldset>
        <legend>Image (optional)</legend>
        <div
            {...getRootProps()}
            style={{ border: '2px dashed #aaa', padding: '1rem', textAlign: 'center' }}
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