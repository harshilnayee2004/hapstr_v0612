const FOLDER_COUNT_KEY = 'oh-folder-count';

/** Ordinal label for a tour folder: 1 → "first", 2 → "2nd", 3 → "3rd", 11 → "11th". */
export function tourFolderLabel(n) {
  const num = Number(n) || 0;
  if (num === 1) return 'first';
  if (num <= 0) return '';
  const mod100 = num % 100;
  const mod10 = num % 10;
  if (mod100 >= 11 && mod100 <= 13) return `${num}th`;
  if (mod10 === 1) return `${num}st`;
  if (mod10 === 2) return `${num}nd`;
  if (mod10 === 3) return `${num}rd`;
  return `${num}th`;
}

/** Counts this buyer's tour folders on this device and returns the new folder's number. */
export function nextFolderNumber() {
  try {
    const next = (Number(localStorage.getItem(FOLDER_COUNT_KEY)) || 0) + 1;
    localStorage.setItem(FOLDER_COUNT_KEY, String(next));
    return next;
  } catch {
    return 1;
  }
}

/** Folders already created, without incrementing. */
export function currentFolderCount() {
  try {
    return Number(localStorage.getItem(FOLDER_COUNT_KEY)) || 0;
  } catch {
    return 0;
  }
}