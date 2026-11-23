// Relative-date resolution for meeting transcripts.
// Every date comes from words the meeting actually said ("by Friday",
// "EOD tomorrow", "by 25 Nov"). Nothing is guessed: if no date phrase
// is present, the result is null and the action is flagged "needs date".

export const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
export const MONTHS = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8,
  september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};

export function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toISO(date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d;
}

// Next occurrence of `weekday` (0 = Sunday) on or after `from`.
export function nextWeekday(from, weekday) {
  const delta = (weekday - from.getUTCDay() + 7) % 7;
  return addDays(from, delta);
}

// Friday of the week containing `from` (weeks start Monday). If that
// Friday is already past (a Saturday or Sunday meeting), the next one.
export function endOfWeek(from) {
  return nextWeekday(from, 5);
}

// Monday of next week.
export function nextWeekMonday(from) {
  const day = from.getUTCDay();
  const delta = ((8 - day) % 7) || 7; // days until next Monday
  return addDays(from, delta);
}

export function formatDue(iso) {
  const d = parseISO(iso);
  const day = WEEKDAYS[d.getUTCDay()];
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()];
  return `${day[0].toUpperCase()}${day.slice(1, 3)} ${d.getUTCDate()} ${month}`;
}

const MONTH_NAMES = Object.keys(MONTHS).join('|');

// Find a due-date phrase in a sentence. Returns
// { date: 'YYYY-MM-DD', label: 'Fri 20 Nov', span: [start, end] }
// where span marks the matched text so the caller can strip it from the
// task wording, or null when the sentence states no date.
export function findDuePhrase(sentence, meetingISO) {
  const from = parseISO(meetingISO);
  const lower = sentence.toLowerCase();
  let m;

  // "by 25 Nov" / "by Nov 25" / "25 November"
  m = lower.match(new RegExp(`\\b(?:by\\s+)?(\\d{1,2})\\s+(${MONTH_NAMES})\\b`));
  if (m) {
    const d = new Date(Date.UTC(from.getUTCFullYear(), MONTHS[m[2]], Number(m[1])));
    return { date: toISO(d), label: formatDue(toISO(d)), span: [m.index, m.index + m[0].length] };
  }
  m = lower.match(new RegExp(`\\b(?:by\\s+)?(${MONTH_NAMES})\\s+(\\d{1,2})\\b`));
  if (m) {
    const d = new Date(Date.UTC(from.getUTCFullYear(), MONTHS[m[1]], Number(m[2])));
    return { date: toISO(d), label: formatDue(toISO(d)), span: [m.index, m.index + m[0].length] };
  }

  // "by end of week" / "end of the week"
  m = lower.match(/\b(?:by\s+)?end of (?:the\s+)?week\b/);
  if (m) {
    const d = endOfWeek(from);
    return { date: toISO(d), label: formatDue(toISO(d)), span: [m.index, m.index + m[0].length] };
  }

  // "next week"
  m = lower.match(/\bnext week\b/);
  if (m) {
    const d = nextWeekMonday(from);
    return { date: toISO(d), label: formatDue(toISO(d)), span: [m.index, m.index + m[0].length] };
  }

  // "in two weeks" / "in a week"
  m = lower.match(/\bin (a|two|three) weeks?\b/);
  if (m) {
    const n = m[1] === 'a' ? 7 : m[1] === 'two' ? 14 : 21;
    const d = addDays(from, n);
    return { date: toISO(d), label: formatDue(toISO(d)), span: [m.index, m.index + m[0].length] };
  }

  // "next Monday" — the Monday after the coming one.
  m = lower.match(new RegExp(`\\bnext\\s+(${WEEKDAYS.join('|')})\\b`));
  if (m) {
    const plain = nextWeekday(from, WEEKDAYS.indexOf(m[1]));
    const d = addDays(plain, 7);
    return { date: toISO(d), label: formatDue(toISO(d)), span: [m.index, m.index + m[0].length] };
  }

  // "by EOD tomorrow" / "EOD Friday" / "by Friday" / "on Monday" /
  // "before Thursday" / "by noon" / "by end of day"
  m = lower.match(new RegExp(
    `\\b(?:by\\s+|before\\s+|on\\s+)?(?:eod|end of (?:the\\s+)?day)\\s+(tomorrow|today|${WEEKDAYS.join('|')})\\b`,
  ));
  if (m) return resolveDayWord(m[1], from, m);
  m = lower.match(new RegExp(
    `\\b(?:by\\s+|before\\s+|on\\s+)(tomorrow|today|${WEEKDAYS.join('|')})\\b`,
  ));
  if (m) return resolveDayWord(m[1], from, m);
  m = lower.match(/\b(?:by\s+)?(?:eod|end of (?:the\s+)?day|noon)\b/);
  if (m) {
    const d = from;
    return { date: toISO(d), label: formatDue(toISO(d)), span: [m.index, m.index + m[0].length] };
  }

  // Bare "today" / "tomorrow" (e.g. "pick this up today").
  m = lower.match(/\b(today|tomorrow)\b/);
  if (m) return resolveDayWord(m[1], from, m);

  return null;
}

function resolveDayWord(word, from, m) {
  let d;
  if (word === 'today') d = from;
  else if (word === 'tomorrow') d = addDays(from, 1);
  else d = nextWeekday(from, WEEKDAYS.indexOf(word));
  return { date: toISO(d), label: formatDue(toISO(d)), span: [m.index, m.index + m[0].length] };
}
