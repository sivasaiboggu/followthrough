// Audio uploads: the blob URL for the file is revoked once its
// length is known, or when the file cannot be read, so one URL does
// not leak per upload.
export function wireAudioElement(audio, objectUrl, fileName, onNote, revoke = URL.revokeObjectURL) {
  audio.addEventListener('loadedmetadata', () => {
    revoke(objectUrl);
    const mins = Math.floor(audio.duration / 60);
    const secs = Math.round(audio.duration % 60);
    onNote(`${fileName}: ${mins}:${String(secs).padStart(2, '0')} long. The browser cannot transcribe an audio file on its own: use “Dictate with live mic” while the recording plays, or paste the transcript from your meeting app.`);
  });
  audio.addEventListener('error', () => {
    revoke(objectUrl);
    onNote(`${fileName} could not be read as audio here. Paste the transcript instead.`);
  });
}
