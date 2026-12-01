// Local persistence. Everything stays in this browser: meetings,
// settings and tokens are stored in localStorage only, under keys
// namespaced to FollowThrough. Nothing is sent to any server by this
// module.

const MEETINGS_KEY = 'followthrough.v1.meetings';
const SETTINGS_KEY = 'followthrough.v1.settings';

export function defaultSettings() {
  return {
    demoMode: true,
    geminiKey: '',
    jira: { site: '', email: '', token: '', projectKey: '', assigneeMap: {} },
    notion: {
      token: '', databaseId: '',
      titleProp: 'Name', statusProp: 'Status', statusValue: 'Not started', dateProp: 'Due date',
      ownerProp: 'Owner', sourceProp: 'Source',
    },
    asana: { token: '', projectGid: '', assigneeMap: {} },
    joinRequests: [],
  };
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable (private mode): the app keeps working
    // in memory for this session.
  }
}

export function loadMeetings() {
  const list = readJSON(MEETINGS_KEY, []);
  if (!Array.isArray(list)) return [];
  return list.map(normaliseMeeting).filter((m) => m !== null);
}

export function saveMeetings(meetings) {
  writeJSON(MEETINGS_KEY, meetings);
}

// Repair one stored or imported meeting in place of crashing on it:
// missing lists become empty, a missing per-action sync object becomes
// "none" for every destination, and people fall back to the speakers.
// Returns null for an entry that is not a meeting at all, so the
// caller skips it instead of rendering nothing.
export function normaliseMeeting(m) {
  if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !m.id) return null;
  const out = { ...m };
  for (const key of ['actions', 'speakers', 'turns', 'decisions', 'questions']) {
    if (!Array.isArray(out[key])) out[key] = [];
  }
  if (typeof out.title !== 'string' || !out.title) out.title = 'Untitled meeting';
  if (typeof out.date !== 'string') out.date = '';
  if (!Array.isArray(out.people)) out.people = [...out.speakers];
  out.actions = out.actions
    .filter((a) => a && typeof a === 'object')
    .map((a) => ({ ...a, sync: normaliseSync(a.sync) }));
  return out;
}

const DESTS = ['jira', 'notion', 'asana'];

function normaliseSync(sync) {
  const out = {};
  for (const dest of DESTS) {
    const entry = sync && typeof sync === 'object' ? sync[dest] : null;
    out[dest] = entry && typeof entry === 'object' && typeof entry.state === 'string'
      ? entry
      : { state: 'none' };
  }
  return out;
}

export function loadSettings() {
  const saved = readJSON(SETTINGS_KEY, {});
  const base = defaultSettings();
  return {
    ...base,
    ...saved,
    jira: { ...base.jira, ...(saved.jira || {}) },
    notion: { ...base.notion, ...(saved.notion || {}) },
    asana: { ...base.asana, ...(saved.asana || {}) },
    joinRequests: Array.isArray(saved.joinRequests) ? saved.joinRequests : [],
  };
}

export function saveSettings(settings) {
  writeJSON(SETTINGS_KEY, settings);
}

export function exportData(meetings, settings) {
  return JSON.stringify({ app: 'followthrough', version: 1, meetings, settings }, null, 2);
}

export function importData(text) {
  const parsed = JSON.parse(text);
  if (!parsed || parsed.app !== 'followthrough' || !Array.isArray(parsed.meetings)) {
    throw new Error('That file is not a FollowThrough export.');
  }
  return { meetings: parsed.meetings.map(normaliseMeeting).filter((m) => m !== null), settings: parsed.settings || defaultSettings() };
}
