// Narrow, local evidence lookup. An ambiguous or ungrounded action must
// not point to a transcript turn just because it has similar words.
export function findSourceTurn(turns, action) {
  if (!Array.isArray(turns) || !action || typeof action.source !== 'string' || !action.source.trim()) return -1;
  const normalize = value => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  const quote = normalize(action.source);
  if (quote === 'Suggested by Gemini') return -1;
  const speaker = normalize(action.speaker);
  const matches = [];
  turns.forEach((turn, index) => {
    if (turn && (!speaker || normalize(turn.speaker) === speaker) && normalize(turn.text).includes(quote)) {
      matches.push(index);
    }
  });
  return matches.length === 1 ? matches[0] : -1;
}
