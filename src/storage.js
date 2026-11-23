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
      titleProp: 'Name', statusProp: 'Status', dateProp: 'Due date',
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
  return Array.isArray(list) ? list : [];
}

export function saveMeetings(meetings) {
  writeJSON(MEETINGS_KEY, meetings);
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
  return { meetings: parsed.meetings, settings: parsed.settings || defaultSettings() };
}
