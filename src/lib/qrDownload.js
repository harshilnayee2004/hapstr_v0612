/** File name for a downloaded QR image. Lower-case, no spaces, safe on every OS. */
export function qrFileName({ label, token, address } = {}) {
  const slug = (v) => String(v || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  const parts = ['hapstr-qr', slug(address) || slug(label), slug(token)].filter(Boolean);
  return `${parts.join('-')}.png`;
}

/** True for a PNG/JPEG data URL produced by the qrcode library. */
export function isImageDataUrl(v) {
  return typeof v === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v);
}
