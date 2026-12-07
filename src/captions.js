// Caption files (.vtt / .srt) -> plain transcript lines.
//
// WebVTT voice spans carry the speaker: <v Priya>words</v> means Priya
// said the words. Stripping every <...> tag wholesale - what the old
// code did - deleted the speaker with the tag, so a .vtt transcript
// came out as bare lines with no speakers and the extractor could not
// tell who committed to what. The voice span becomes "Priya: words"
// instead; every other tag (formatting, timestamps, cue settings) is
// dropped, and the usual cue numbers, timestamp lines and headers are
// skipped. Plain .srt files have no voice spans and pass through
// unchanged apart from the same skipping.
export function parseCaptions(text) {
  const lines = [];
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (/^\d+$/.test(line)) continue; // cue numbers
    if (/^\d{2}:\d{2}/.test(line) || line.includes('-->')) continue; // timestamps
    if (/^(WEBVTT|NOTE|STYLE|REGION)/i.test(line)) continue;
    // <v Priya> or <v.loud Priya> -> "Priya: "; the class (if any) is
    // dropped, the name is kept.
    let out = line.replace(/<v(?:\.[^>\s]+)?\s+([^>]+)>/gi, '$1: ');
    out = out.replace(/<\/v\s*>/gi, '');
    // Any other markup: timestamp tags, <c.class>, <i>, <b>, <u>.
    out = out.replace(/<[^>]+>/g, '');
    out = decodeEntities(out).trim();
    if (out) lines.push(out);
  }
  return lines.join('\n');
}

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}
