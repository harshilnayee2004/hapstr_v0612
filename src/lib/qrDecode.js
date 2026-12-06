import jsQR from 'jsqr';

/**
 * Decode a QR code from an image File.
 *
 * Phone photos are large, so jsQR runs on progressively downscaled copies,
 * which is far more reliable than reading a 12MP image directly.
 * Resolves to the decoded text, or null when no QR code is found.
 */
export function decodeQrFromFile(file) {
  return new Promise((resolve) => {
    if (!file) {
      resolve(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      try {
        for (const size of [1200, 900, 600, 400]) {
          const code = decodeAtSize(img, size);
          if (code && code.data) {
            resolve(code.data);
            return;
          }
        }
        resolve(null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function decodeAtSize(img, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  return jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
}

/**
 * Pull the open-house share token out of a decoded QR code.
 * Share links look like https://…/open-house/<token>.
 */
export function openHouseTokenFromQr(text) {
  const match = String(text || '').trim().match(/\/open-house\/([^/?#]+)/);
  return match?.[1] || null;
}