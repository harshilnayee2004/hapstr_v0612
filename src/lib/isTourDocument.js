export default function isTourDocument(photo) {
  return /^business card\b|^flyer\b/i.test(String(photo?.caption || '').trim());
}