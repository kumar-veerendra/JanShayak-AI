/**
 * Browser clipboard & Web Share helpers for attaching civic photo evidence easily.
 */

/**
 * Converts an image File (PNG/JPG/WebP) into a PNG Blob suitable for navigator.clipboard.write.
 */
export async function convertFileToPngBlob(file) {
  if (!file) return null;
  if (file.type === 'image/png') {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(objectUrl);
          resolve(blob || null);
        }, 'image/png');
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };

    img.src = objectUrl;
  });
}

/**
 * Copies a PNG image Blob to the system clipboard so it can be pasted directly into Gmail (Ctrl+V).
 */
export async function copyImageBlobToClipboard(pngBlob) {
  if (!pngBlob || typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    return false;
  }
  try {
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': pngBlob })
    ]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks whether the current browser/device supports Web Share Level 2 with file attachments.
 */
export function canNativeShareWithFile(file) {
  if (!file || typeof navigator === 'undefined') return false;
  try {
    return Boolean(
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    );
  } catch {
    return false;
  }
}
