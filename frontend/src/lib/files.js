/** Browser file helpers: reading uploads, compressing photos and triggering downloads. */

export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('read'));
    reader.readAsDataURL(file);
  });
}

export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('read'));
    reader.readAsText(file);
  });
}

/**
 * Resizes an image to at most 700px on its longest side and re-encodes it as JPEG (quality 0.62),
 * which keeps marketplace posts small enough for localStorage.
 */
export function compressImageToJpeg(file, { maxSide = 700, quality = 0.62 } = {}) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      reject(new Error('type'));
      return;
    }
    readFileAsDataURL(file)
      .then((src) => {
        const img = new Image();
        img.onerror = () => reject(new Error('bad'));
        img.onload = () => {
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = src;
      })
      .catch(reject);
  });
}

/** Saves a Blob as a file download. */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const csvCell = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
export const toCsv = (rows) => rows.map((row) => row.map(csvCell).join(',')).join('\n');
