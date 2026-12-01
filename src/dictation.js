// Dictation: one toggle handler with explicit listening state.
// The old code bound start to the button click and added a once-only
// stop listener to the same button, so the next click started a new
// session before stopping the old one, and the button could never
// stop dictation. This controller starts on the first press and stops
// the same session on the next.

// recognitionClass: the SpeechRecognition constructor (or null when
// the browser has none). hooks: onNote(msg) for the status line,
// baseText() for what is already in the transcript box, onText(text)
// for dictated words.
export function createDictation({ recognitionClass, onNote, baseText, onText, onEnd = () => {} }) {
  let rec = null;
  let listening = false;
  let finalText = '';

  function stop() {
    if (!rec) return;
    const session = rec;
    rec = null;
    listening = false;
    try { session.stop(); } catch { /* already stopped */ }
  }

  function toggle() {
    if (listening) {
      stop();
      onNote('Stopped. The dictated words are in the transcript box. Add speaker names before extracting.');
      return;
    }
    if (!recognitionClass) {
      onNote('Dictation is not available in this browser. Paste the transcript instead. Chrome and Edge support it.');
      return;
    }
    finalText = '';
    const base = baseText() ? `${baseText().replace(/\s+$/, '')} ` : '';
    const session = new recognitionClass();
    session.continuous = true;
    session.interimResults = true;
    session.lang = 'en-US';
    session.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      onText(base + (finalText ? `${finalText} ` : '') + interim);
    };
    session.onend = () => {
      rec = null;
      listening = false;
      onEnd();
      onNote('Stopped. The dictated words are in the transcript box. Add speaker names before extracting.');
    };
    session.onerror = (e) => {
      onNote(`Dictation stopped (${e.error || 'error'}). Paste the transcript instead.`);
    };
    rec = session;
    listening = true;
    onNote('Listening… speak now. Click again to stop.');
    session.start();
  }

  return { toggle, isListening: () => listening };
}
