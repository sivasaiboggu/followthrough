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

// Real-calendar validation: Date.UTC rolls out-of-range values
// forward ("30 Feb" becomes 2 Mar), so a day is only real when the
// month holds that many days.
export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

export function isValidDateParts(year, month, day) {
  return Number.isInteger(month) && month >= 0 && month <= 11
    && Number.isInteger(day) && day >= 1 && day <= daysInMonth(year, month);
}

// "YYYY-MM-DD" that names a real calendar day.
export function isValidISODate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return false;
  return isValidDateParts(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

// A month/day in the meeting year, rolled to next year when the date
// already passed. Returns null when the day is not real in that month.
function monthDayDate(from, month, day) {
  const year = from.getUTCFullYear();
  if (!isValidDateParts(year, month, day)) return null;
  let d = new Date(Date.UTC(year, month, day));
  if (d < from) d = new Date(Date.UTC(year + 1, month, day));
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
    const d = monthDayDate(from, MONTHS[m[2]], Number(m[1]));
    if (d) return { date: toISO(d), label: formatDue(toISO(d)), span: [m.index, m.index + m[0].length] };
  }
  m = lower.match(new RegExp(`\\b(?:by\\s+)?(${MONTH_NAMES})\\s+(\\d{1,2})\\b`));
  if (m) {
    const d = monthDayDate(from, MONTHS[m[1]], Number(m[2]));
    if (d) return { date: toISO(d), label: formatDue(toISO(d)), span: [m.index, m.index + m[0].length] };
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

  // "in two weeks" / "in a week" / "in 2 weeks"
  m = lower.match(/\bin (a|two|three|\d+) weeks?\b/);
  if (m) {
    const n = m[1] === 'a' ? 7 : m[1] === 'two' ? 14 : m[1] === 'three' ? 21 : Number(m[1]) * 7;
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

  // Bare weekday (e.g. "send it Friday"), like bare today/tomorrow.
  m = lower.match(new RegExp(`\\b(${WEEKDAYS.join('|')})\\b`));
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
