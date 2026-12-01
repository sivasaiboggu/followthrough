// Storage: a damaged or imported meeting is repaired, never fatal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadMeetings, importData, normaliseMeeting } from '../src/storage.js';

function fakeStorage(entries = {}) {
  const store = { ...entries };
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  return store;
}

test('normaliseMeeting: missing arrays become empty, missing sync becomes none', () => {
  const m = normaliseMeeting({ id: 'm1', title: 'Standup', date: '2026-11-20', actions: [{ id: 'a1', task: 'Send it' }] });
  assert.deepEqual(m.speakers, []);
  assert.deepEqual(m.turns, []);
  assert.deepEqual(m.decisions, []);
  assert.deepEqual(m.questions, []);
  assert.deepEqual(m.actions[0].sync, {
    jira: { state: 'none' }, notion: { state: 'none' }, asana: { state: 'none' },
  });
});

test('normaliseMeeting: a partial sync object is completed, not replaced', () => {
  const m = normaliseMeeting({
    id: 'm1', title: 'Standup', date: '2026-11-20',
    actions: [{ id: 'a1', task: 'Send it', sync: { jira: { state: 'synced', id: 'PROJ-1' } } }],
  });
  assert.equal(m.actions[0].sync.jira.state, 'synced');
  assert.equal(m.actions[0].sync.jira.id, 'PROJ-1');
  assert.deepEqual(m.actions[0].sync.notion, { state: 'none' });
  assert.deepEqual(m.actions[0].sync.asana, { state: 'none' });
});

test('normaliseMeeting: a malformed entry is skipped, and people fall back to speakers', () => {
  assert.equal(normaliseMeeting(null), null);
  assert.equal(normaliseMeeting('not a meeting'), null);
  assert.equal(normaliseMeeting({ title: 'No id' }), null);
  const m = normaliseMeeting({ id: 'm1', title: 'Standup', date: '2026-11-20', speakers: ['Priya'] });
  assert.deepEqual(m.people, ['Priya']);
});

test('loadMeetings: a corrupted stored list loads the good meetings only', () => {
  fakeStorage({
    'followthrough.v1.meetings': JSON.stringify([
      { id: 'good', title: 'Standup', date: '2026-11-20' },
      null,
      'broken',
      { id: 'alsogood', title: 'Retro', date: '2026-11-21', actions: 'not-an-array' },
    ]),
  });
  const list = loadMeetings();
  assert.equal(list.length, 2);
  assert.equal(list[0].id, 'good');
  assert.deepEqual(list[0].actions, []);
  assert.deepEqual(list[1].actions, []);
});

test('importData: imported meetings are normalised the same way', () => {
  const { meetings } = importData(JSON.stringify({
    app: 'followthrough', version: 1,
    meetings: [{ id: 'm1', title: 'Standup', date: '2026-11-20' }, null],
    settings: {},
  }));
  assert.equal(meetings.length, 1);
  assert.deepEqual(meetings[0].actions, []);
  assert.deepEqual(meetings[0].speakers, []);
});
