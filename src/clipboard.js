// Clipboard: report whether the write really worked, so the UI
// only claims success when the copy landed.
export async function copyText(text, writeText) {
  if (typeof writeText !== 'function') return false;
  try {
    await writeText(text);
    return true;
  } catch {
    return false;
  }
}
