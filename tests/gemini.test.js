// Gemini: timeout, real-date validation, and accepted-action labels.
import test from 'node:test';
import assert from 'node:assert/strict';
import { enhanceWithGemini, buildAcceptedAction } from '../src/gemini.js';

function mockFetch(response, { throws = null } = {}) {
  const calls = [];
  const fn = async (url, opts) => {
    calls.push({ url, opts });
    if (throws) throw throws;
    return {
      ok: response.status >= 200 && response.status < 300,
      status: response.status,
      json: async () => response.body,
    };
  };
  fn.calls = calls;
  return fn;
}

function geminiBody(actions) {
  return {
    candidates: [{ content: { parts: [{ text: JSON.stringify({
      decisions: [], actions, questions: [],
    }) }] } }],
  };
}

test('Gemini: an impossible due date is dropped, a real one is kept', async () => {
  const fetchFn = mockFetch({ status: 200, body: geminiBody([
    { task: 'Send the deck', owner: 'Priya', due: '2026-02-30' },
    { task: 'Call the vendor', owner: 'Priya', due: '2026-02-28' },
    { task: 'Book the room', owner: 'Priya', due: '2026-13-01' },
  ]) });
  const res = await enhanceWithGemini('Priya: I will send the deck.', null, ['Priya'], 'key123', fetchFn);
  assert.equal(res.ok, true);
  assert.equal(res.actions[0].due, null);
  assert.equal(res.actions[1].due, '2026-02-28');
  assert.equal(res.actions[2].due, null);
});

test('Gemini: a hanging request times out and says so plainly', async () => {
  const hanging = async (url, opts) => new Promise((resolve, reject) => {
    opts.signal.addEventListener('abort', () => {
      const err = new Error('The operation was aborted.');
      err.name = 'AbortError';
      reject(err);
    });
  });
  const res = await enhanceWithGemini('text', null, ['Priya'], 'key123', hanging, { timeoutMs: 20 });
  assert.equal(res.ok, false);
  assert.match(res.detail, /too long|timed out/i);
});

test('buildAcceptedAction: the due label reads like everywhere else', () => {
  const a = buildAcceptedAction({ task: 'Send the deck', owner: 'Priya', due: '2026-11-20' }, 'm1');
  assert.equal(a.due, '2026-11-20');
  assert.equal(a.dueLabel, 'Fri 20 Nov');
  assert.equal(a.needsDate, false);
  assert.equal(a.status, 'open');
  const undated = buildAcceptedAction({ task: 'Check the build', owner: null, due: null }, 'm2');
  assert.equal(undated.dueLabel, null);
  assert.equal(undated.needsDate, true);
  assert.equal(undated.needsOwner, true);
});
