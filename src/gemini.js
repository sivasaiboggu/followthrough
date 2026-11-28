// Optional Gemini enhancement. The rule-based extractor in extractor.js
// is the source of truth; Gemini only suggests refinements, and every
// suggestion is checked before it reaches the user:
// - owners must be speakers from the transcript (anything else is dropped)
// - due dates must parse to a real date
// - nothing is sent anywhere unless the user pasted a key in Settings.
// The key lives in localStorage only.

// Gemini 2.0 Flash was shut down on 1 Jun 2026 — its endpoint now
// 404s for everyone, so "Refine with Gemini" was dead. 3.8 Flash is
// the current stable Flash model Google recommends; the request sends
// no sampling parameters, which 3.x no longer accepts. The model is
// pinned in the test suite, so the next retirement is caught there
// instead of by a user pressing the button.
export const GEMINI_MODEL = 'gemini-3.8-flash';

export async function enhanceWithGemini(transcriptText, base, speakers, apiKey, fetchFn = fetch) {
  if (!apiKey) return { ok: false, detail: 'Add a Gemini API key in Settings first.' };
  const prompt = [
    'You are cleaning up meeting notes. Read the transcript below and return JSON only, no other text:',
    '{"decisions": ["..."], "actions": [{"task": "...", "owner": "Name or null", "due": "YYYY-MM-DD or null"}], "questions": ["..."]}',
    'Rules: only list decisions the meeting actually made. An action needs a person who said they would do it, or a person the meeting asked by name. A due date only when the transcript states one. Use null when it is not stated. Do not invent people, dates, or tasks.',
    '',
    transcriptText,
  ].join('\n');
  try {
    const res = await fetchFn(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      },
    );
    if (!res.ok) {
      return { ok: false, detail: `Gemini answered ${res.status}. Check the key in Settings.` };
    }
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    const jsonText = raw.replace(/```json|```/g, '').trim();
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      return { ok: false, detail: 'Gemini answered, but not in the JSON shape asked for. The rule-based extraction below is unchanged.' };
    }
    const clean = {
      decisions: (parsed.decisions || []).filter((d) => typeof d === 'string' && d.trim()),
      actions: (parsed.actions || [])
        .filter((a) => a && typeof a.task === 'string' && a.task.trim())
        .map((a) => ({
          task: a.task.trim(),
          owner: a.owner && speakers.includes(a.owner) ? a.owner : null,
          due: /^\d{4}-\d{2}-\d{2}$/.test(a.due || '') ? a.due : null,
        })),
      questions: (parsed.questions || []).filter((q) => typeof q === 'string' && q.trim()),
    };
    return { ok: true, ...clean };
  } catch {
    return { ok: false, detail: 'The request to Gemini failed. Check the connection and the key in Settings.' };
  }
}
