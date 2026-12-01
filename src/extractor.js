// Transcript -> decisions, action items, open questions, recap.
// Rules, from the meeting-follow-up playbook:
// - An owner or a date is recorded only when the meeting set one.
//   Anything else is flagged "needs owner" / "needs date", never guessed.
// - Owner names come from the transcript's speakers only.
// - Decisions are kept apart from proposals and open questions.
// - Every item keeps its source line, so it can be checked against the
//   recording.

import { findDuePhrase } from './dates.js';

// ---- transcript parsing ----

// Accepts lines in any of these shapes:
//   Priya: text
//   Priya 09:02: text
//   [09:02] Priya: text
//   09:02 Priya — text
// Lines with no speaker continue the previous turn. Text with no
// speaker at all becomes a single turn with speaker null.
export function parseTranscript(text) {
  const turns = [];
  const speakers = [];
  const lineRe = /^(?:\[?(\d{1,2}:\d{2})\]?\s+)?([A-Za-z][A-Za-z'’.-]+(?:\s+[A-Z][A-Za-z'’.-]*)*)(?:\s+(\d{1,2}:\d{2}))?\s*[:—–-]\s+(.*)$/;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(lineRe);
    if (m) {
      const speaker = m[2].trim();
      if (!speakers.includes(speaker)) speakers.push(speaker);
      turns.push({ speaker, time: m[1] || m[3] || null, text: m[4].trim() });
    } else if (turns.length > 0) {
      turns[turns.length - 1].text += ` ${line}`;
    } else {
      turns.push({ speaker: null, time: null, text: line });
    }
  }
  return { turns, speakers };
}

function splitSentences(text) {
  // A dot between digits is a decimal or a version ("v2.0"), and the
  // dots in "Dr.", "e.g." and "U.S." end no sentence either. Hide
  // those dots before splitting, then put them back, so a commitment
  // and its date stay in one sentence.
  const DOT = '';
  const protectedText = text
    .replace(/(\d)\.(\d)/g, `$1${DOT}$2`)
    .replace(/\b(?:Dr|Mr|Mrs|Ms|St|Sr|Jr|Prof|Capt|Lt|Col|Gen|Sgt|Rev|Hon|e\.g|i\.e|U\.S|U\.K|Ph\.D|M\.D)\./gi, (m) => m.replace(/\./g, DOT));
  // Split on sentence ends, keeping the terminator so "?" survives.
  const parts = protectedText.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [];
  const out = [];
  for (const part of parts) {
    // One spoken sentence can hold two commitments:
    // "I'll do X by Friday, and I'll send Y by Monday."
    // Split on ", and I'll / I will / I can" so each gets its own owner
    // and date.
    const clauses = part.split(/,\s+and\s+(?=I(?:'ll| will| am going to| can)\b)/i);
    for (const clause of clauses) {
      const s = clause.replaceAll(DOT, '.').trim();
      if (s) out.push(s);
    }
  }
  return out;
}

const LEAD_INS = /^(?:okay|ok|yeah|yes|right|so|and|but|well|anyway|also),?\s+/i;

function stripLeadIn(s) {
  let out = s;
  for (let i = 0; i < 2; i++) {
    const next = out.replace(LEAD_INS, '');
    if (next === out) break;
    out = next;
  }
  return out;
}

const DECISION_RE = /\b(we decided|we agreed|we settled on|decision:|let'?s go with|we'?ll go with|we'?ve decided|decided to|agreed to|final call)\b/i;

const FIRST_PERSON_RE = /^(?:i'?ll|i will|i'?m going to|i'?m gonna|i can|let me|i'?ll take|i'?ll own)\b/i;
const NAMED_COMMIT_RE = /^([A-Za-z][A-Za-z'’.-]+(?:\s+[A-Z][A-Za-z'’.-]*)*)\s+(?:will|is going to|to)\b/;
const ADDRESSED_RE = /^([A-Za-z][A-Za-z'’.-]+(?:\s+[A-Z][A-Za-z'’.-]*)*)[,.]\s*(?:can|could|would)\s+you\b/i;
const REQUEST_RE = /\b(?:can|could|would)\s+you\b/i;
const SOMEONE_RE = /\b(?:can|could)\s+(?:someone|anyone)\b/i;
const NEED_RE = /^(?:we need to|someone needs to|we should|we have to)\b/i;
const PREFIX_RE = /^(?:action item|todo|next step)\s*:\s*/i;

function cleanTask(sentence) {
  let s = stripLeadIn(sentence);
  s = s.replace(PREFIX_RE, '');
  // Named commitment: "Arjun will send…" / "Arjun to send…"
  s = s.replace(NAMED_COMMIT_RE, '');
  // Addressed request: "Meera, can you send…"
  s = s.replace(ADDRESSED_RE, '');
  s = s.replace(FIRST_PERSON_RE, '');
  s = s.replace(/^(?:can|could)\s+you\s+/i, '');
  s = s.replace(/^(?:can|could)\s+(?:someone|anyone)\s+/i, '');
  s = s.replace(/^please\s+/i, '');
  s = s.replace(NEED_RE, '');
  s = s.replace(/[.!?,;]+$/, '').trim();
  s = s.replace(/\s+/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Extract from one parsed transcript. meetingDate is 'YYYY-MM-DD'.
export function extractMeeting(parsed, meetingDate) {
  const decisions = [];
  const actions = [];
  const questions = [];
  const seen = new Set();

  // People the meeting named: speakers, plus anyone named in a
  // commitment ("Arjun will…") or addressed directly ("Meera, can
  // you…"). A name in one of those positions is an owner the meeting
  // set — not an invention. Anyone else is never used as an owner.
  const people = [...parsed.speakers];
  for (const turn of parsed.turns) {
    for (const sentence of splitSentences(turn.text)) {
      // A lead-in ("Well, Arjun will…") hides the name the same way it
      // hides the commitment, so strip it before looking for people.
      const stripped = stripLeadIn(sentence);
      for (const re of [NAMED_COMMIT_RE, ADDRESSED_RE]) {
        const m = stripped.match(re);
        if (m && !people.includes(m[1])) people.push(m[1]);
      }
      // A decision that hands someone a job names them too, even
      // though the sentence starts with "We decided…".
      const handover = decisionCommitment(stripped);
      if (handover) {
        const hm = handover.match(NAMED_COMMIT_RE);
        if (hm && !people.includes(hm[1])) people.push(hm[1]);
      }
    }
  }

  for (const turn of parsed.turns) {
    for (const sentence of splitSentences(turn.text)) {
      const clean = stripLeadIn(sentence);
      if (!clean) continue;

      // Decisions first: a sentence that settles something is a
      // decision. When it also hands someone a job ("decided to have
      // Arjun send…"), the action is tracked as well. Deciding
      // something is no reason to lose the work.
      if (DECISION_RE.test(clean)) {
        const text = clean.replace(/[.!?]+$/, '').trim();
        const key = `d:${text.toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          decisions.push({ text, speaker: turn.speaker, source: sentence.trim() });
        }
        const handover = decisionCommitment(clean);
        if (handover) tryAddAction(handover, turn, people, seen, actions, meetingDate, sentence.trim());
        continue;
      }

      // Action items.
      if (tryAddAction(clean, turn, people, seen, actions, meetingDate, sentence.trim())) continue;

      // Open questions: a sentence ending in "?" that is not an action
      // request (those are handled above).
      if (/\?\s*$/.test(clean)) {
        const text = clean
          .replace(/^(?:one\s+)?question\s*[:—–-]\s*/i, '')
          .replace(/[?]+$/, '').trim();
        const key = `q:${text.toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          questions.push({ text, speaker: turn.speaker, source: sentence.trim() });
        }
      }
    }
  }

  return { decisions, actions, questions, people };
}

// The commitment hidden inside a decision sentence, as a sentence the
// action matcher understands, or null when the decision hands nobody
// a job. "We decided to have Arjun send the report by Friday" becomes
// "Arjun will send the report by Friday"; "we decided that Arjun will
// send it" is found the same way.
function decisionCommitment(clean) {
  const handover = clean.match(/\b(?:decided|agreed)\s+to\s+have\s+(.+)$/i);
  if (handover) {
    const named = handover[1].match(/^([A-Za-z][A-Za-z'’.-]+(?:\s+[A-Z][A-Za-z'’.-]*)*)\s+(.+)$/);
    if (named) return `${named[1]} will ${named[2]}`;
    return null;
  }
  const named = clean.match(/([A-Za-z][A-Za-z'’.-]+(?:\s+[A-Z][A-Za-z'’.-]*)*)\s+(?:will|is going to)\s+.+$/);
  if (named) return named[0];
  return null;
}

// Match one sentence as an action and add it. Returns true when an
// action was added (or was already recorded).
function tryAddAction(sentence, turn, people, seen, actions, meetingDate, source) {
  const action = matchAction(sentence, turn, people);
  if (!action) return false;
  const due = findDuePhrase(sentence, meetingDate);
  let task = cleanTask(sentence);
  if (due) {
    // Strip the date phrase from the task wording.
    const [start, end] = due.span;
    const before = sentence.slice(0, start);
    const after = sentence.slice(end);
    task = cleanTask(`${before} ${after}`.replace(/\s+/g, ' ').trim());
    // "by EOD tomorrow" leaves a dangling "by" — cleanTask's
    // leading-strip does not cover it; drop a trailing preposition.
    task = task.replace(/\s+(by|before|on)$/i, '');
  }
  if (!task) return false;
  const key = `a:${(action.owner || '')}:${task.toLowerCase()}`;
  if (seen.has(key)) return true;
  seen.add(key);
  actions.push({
    task,
    owner: action.owner,
    needsOwner: !action.owner,
    due: due ? due.date : null,
    dueLabel: due ? due.label : null,
    needsDate: !due,
    speaker: turn.speaker,
    source,
  });
  return true;
}

// Owner names for a dropdown: everyone the meeting named, plus the
// speakers, plus the owner already on the action, so an owner who
// never spoke can still be picked again.
export function ownerChoices(meeting, currentOwner) {
  const names = [];
  for (const name of [...(meeting.people || []), ...(meeting.speakers || [])]) {
    if (name && !names.includes(name)) names.push(name);
  }
  if (currentOwner && !names.includes(currentOwner)) names.push(currentOwner);
  return names;
}

function matchAction(sentence, turn, people) {
  // "Action item: …" / "TODO: …"
  if (PREFIX_RE.test(sentence)) {
    const rest = sentence.replace(PREFIX_RE, '');
    return { owner: ownerFromText(rest, turn, people) };
  }
  // "Arjun will send…" / "Arjun to send…"
  let m = sentence.match(NAMED_COMMIT_RE);
  if (m && people.includes(m[1])) return { owner: m[1] };
  // "Meera, can you send…"
  m = sentence.match(ADDRESSED_RE);
  if (m && people.includes(m[1])) return { owner: m[1] };
  // "I'll …" / "I'm going to …" / "Let me …"
  if (FIRST_PERSON_RE.test(sentence)) return { owner: turn.speaker };
  // "Can someone …?" — an action with no owner until someone takes it.
  if (SOMEONE_RE.test(sentence)) {
    return { owner: findCommitmentName(sentence, people) };
  }
  // "Can you …?" — the person being asked is not named, so nobody owns
  // it yet. A name mentioned elsewhere in the sentence (a recipient,
  // someone to ask) is not the owner.
  if (REQUEST_RE.test(sentence)) {
    return { owner: null };
  }
  // "We need to …" / "Someone needs to …" — an action with no owner,
  // unless the sentence names who ("We need Arjun to send…").
  if (NEED_RE.test(sentence)) {
    return { owner: findCommitmentName(sentence, people) };
  }
  return null;
}

function ownerFromText(sentence, turn, people) {
  let m = sentence.match(NAMED_COMMIT_RE);
  if (m && people.includes(m[1])) return m[1];
  m = sentence.match(ADDRESSED_RE);
  if (m && people.includes(m[1])) return m[1];
  if (FIRST_PERSON_RE.test(sentence)) return turn.speaker;
  if (SOMEONE_RE.test(sentence) || NEED_RE.test(sentence)) {
    return findCommitmentName(sentence, people);
  }
  if (REQUEST_RE.test(sentence)) return null;
  return null;
}

// "Arjun to send…" anywhere in a sentence: the named person is the one
// who has to do it.
function findCommitmentName(sentence, people) {
  for (const name of people) {
    const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${safe}\\s+to\\s+[a-z]`, 'i').test(sentence)) return name;
  }
  return null;
}

// Short recap written from what was actually extracted — counts and
// the first decision. No invented summary.
export function buildRecap(extracted) {
  const { decisions, actions, questions } = extracted;
  const needAttention = actions.filter((a) => a.needsOwner || a.needsDate).length;
  const lines = [];
  lines.push(
    `${decisions.length} decision${decisions.length === 1 ? '' : 's'}, ` +
    `${actions.length} action item${actions.length === 1 ? '' : 's'}, ` +
    `${questions.length} open question${questions.length === 1 ? '' : 's'}.`,
  );
  if (needAttention > 0) {
    lines.push(`${needAttention} action item${needAttention === 1 ? '' : 's'} still need${needAttention === 1 ? 's' : ''} an owner or a date.`);
  }
  if (decisions.length > 0) {
    lines.push(`Decided: ${decisions[0].text}.`);
  }
  return lines.join(' ');
}
