// Live sync, driven with mock fetches: demo mode sends nothing, a real
// success returns the provider's task ID and link, and a browser block
// (CORS) is reported plainly with the request still attached.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTask, testConnection } from '../src/sync.js';
import { enhanceWithGemini } from '../src/gemini.js';

const MEETING = { title: 'Product standup — onboarding flow', date: '2026-11-20' };
const ACTION = {
  task: 'Send the investor update', owner: 'Arjun', due: '2026-11-25',
  source: 'Arjun will send the investor update by 25 Nov.',
};

const SETTINGS = {
  demoMode: false,
  jira: { site: 'https://acme.atlassian.net', email: 'siva@acme.com', token: 'tok123', projectKey: 'PROJ', assigneeMap: { Arjun: '557058:abc' } },
  notion: { token: 'secret_abc', databaseId: 'abcdef0123456789abcdef0123456789' },
  asana: { token: 'asana_tok', projectGid: '1203456789012345', assigneeMap: {} },
};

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

test('demo mode: nothing is sent, the exact request is returned', async () => {
  const fetchFn = mockFetch({ status: 200, body: {} });
  const res = await createTask('jira', ACTION, MEETING, { ...SETTINGS, demoMode: true }, fetchFn);
  assert.equal(res.demo, true);
  assert.equal(fetchFn.calls.length, 0);
  assert.equal(res.request.url, 'https://acme.atlassian.net/rest/api/3/issue');
  assert.match(res.curl, /curl -X POST/);
});

test('demo mode: no token also means nothing is sent', async () => {
  const fetchFn = mockFetch({ status: 200, body: {} });
  const noToken = { ...SETTINGS, jira: { ...SETTINGS.jira, token: '' } };
  const res = await createTask('jira', ACTION, MEETING, noToken, fetchFn);
  assert.equal(res.demo, true);
  assert.equal(fetchFn.calls.length, 0);
});

test('Jira: a real success returns the issue key and link', async () => {
  const fetchFn = mockFetch({ status: 201, body: { key: 'PROJ-123', id: '10001' } });
  const res = await createTask('jira', ACTION, MEETING, SETTINGS, fetchFn);
  assert.equal(res.ok, true);
  assert.equal(res.id, 'PROJ-123');
  assert.equal(res.url, 'https://acme.atlassian.net/browse/PROJ-123');
  assert.equal(fetchFn.calls.length, 1);
  const sent = JSON.parse(fetchFn.calls[0].opts.body);
  assert.equal(sent.fields.project.key, 'PROJ');
});

test('Notion: a real success returns the page id and URL', async () => {
  const fetchFn = mockFetch({ status: 200, body: { id: 'page-1', url: 'https://notion.so/page-1' } });
  const res = await createTask('notion', ACTION, MEETING, SETTINGS, fetchFn);
  assert.equal(res.ok, true);
  assert.equal(res.id, 'page-1');
  assert.equal(res.url, 'https://notion.so/page-1');
});

test('Asana: a real success returns the task gid and permalink', async () => {
  const fetchFn = mockFetch({ status: 201, body: { data: { gid: '999', permalink_url: 'https://app.asana.com/0/1203456789012345/999' } } });
  const res = await createTask('asana', ACTION, MEETING, SETTINGS, fetchFn);
  assert.equal(res.ok, true);
  assert.equal(res.id, '999');
  assert.match(res.url, /app\.asana\.com/);
});

test('a browser block (CORS) is reported, not hidden, with the request attached', async () => {
  const fetchFn = mockFetch(null, { throws: new TypeError('Failed to fetch') });
  const res = await createTask('jira', ACTION, MEETING, SETTINGS, fetchFn);
  assert.equal(res.ok, false);
  assert.equal(res.blocked, true);
  assert.match(res.detail, /CORS/);
  assert.ok(res.request);
  assert.ok(res.curl);
});

test('Asana: a fetch that throws is a network error, not a CORS block', async () => {
  // Asana's API answers browser calls, so a throw means the request
  // never reached Asana. The old code called every throw a CORS block.
  const fetchFn = mockFetch(null, { throws: new TypeError('Failed to fetch') });
  const res = await createTask('asana', ACTION, MEETING, SETTINGS, fetchFn);
  assert.equal(res.ok, false);
  assert.equal(res.blocked, undefined);
  assert.doesNotMatch(res.detail, /CORS/);
  assert.match(res.detail, /Could not reach Asana \(Failed to fetch\)/);
  assert.ok(res.request);
  assert.ok(res.curl);
});

test('testConnection: an Asana throw is a network error, a Jira throw is a CORS block', async () => {
  const throwing = mockFetch(null, { throws: new TypeError('Failed to fetch') });
  const asana = await testConnection('asana', SETTINGS, throwing);
  assert.equal(asana.ok, false);
  assert.equal(asana.blocked, undefined);
  assert.match(asana.detail, /Could not reach Asana/);
  const jira = await testConnection('jira', SETTINGS, throwing);
  assert.equal(jira.ok, false);
  assert.equal(jira.blocked, true);
  assert.match(jira.detail, /CORS/);
});

test('a 401 is reported with its status, not as a success', async () => {
  const fetchFn = mockFetch({ status: 401, body: { errorMessages: ['Unauthorized'] } });
  const res = await createTask('jira', ACTION, MEETING, SETTINGS, fetchFn);
  assert.equal(res.ok, false);
  assert.equal(res.status, 401);
});

test('a provider error message is shown, not the generic answer', async () => {
  const asana = mockFetch({ status: 400, body: { errors: [{ message: 'project: Not a valid project gid' }] } });
  const a = await createTask('asana', ACTION, MEETING, SETTINGS, asana);
  assert.equal(a.ok, false);
  assert.match(a.detail, /Not a valid project gid/);
  const jira = mockFetch({ status: 400, body: { errorMessages: ['Issue does not exist or you do not have permission to see it.'] } });
  const j = await createTask('jira', ACTION, MEETING, SETTINGS, jira);
  assert.equal(j.ok, false);
  assert.match(j.detail, /Issue does not exist/);
});

test('Jira: no project key means a plain instruction, not a provider 400', async () => {
  const fetchFn = mockFetch({ status: 200, body: {} });
  const noKey = { ...SETTINGS, jira: { ...SETTINGS.jira, projectKey: '' } };
  const created = await createTask('jira', ACTION, MEETING, noKey, fetchFn);
  assert.equal(created.ok, false);
  assert.equal(fetchFn.calls.length, 0);
  assert.match(created.detail, /project key/);
  const tested = await testConnection('jira', noKey, fetchFn);
  assert.equal(tested.ok, false);
  assert.equal(fetchFn.calls.length, 0);
  assert.match(tested.detail, /project key/);
});

test('Jira: a site address without a scheme is a plain instruction, not a relative fetch', async () => {
  const fetchFn = mockFetch({ status: 200, body: {} });
  const bare = { ...SETTINGS, jira: { ...SETTINGS.jira, site: 'acme.atlassian.net' } };
  const created = await createTask('jira', ACTION, MEETING, bare, fetchFn);
  assert.equal(created.ok, false);
  assert.equal(fetchFn.calls.length, 0);
  assert.match(created.detail, /https:\/\//);
  const tested = await testConnection('jira', bare, fetchFn);
  assert.equal(tested.ok, false);
  assert.equal(fetchFn.calls.length, 0);
  assert.match(tested.detail, /https:\/\//);
});

test('testConnection: success names the account', async () => {
  const fetchFn = mockFetch({ status: 200, body: { displayName: 'Siva' } });
  const res = await testConnection('jira', SETTINGS, fetchFn);
  assert.equal(res.ok, true);
  assert.match(res.detail, /Siva/);
});

test('testConnection: no token means a plain instruction, not a call', async () => {
  const fetchFn = mockFetch({ status: 200, body: {} });
  const res = await testConnection('notion', { notion: { token: '', databaseId: '' } }, fetchFn);
  assert.equal(res.ok, false);
  assert.equal(fetchFn.calls.length, 0);
  assert.match(res.detail, /Settings/);
});

test('Gemini: suggestions are kept only when the owner is a speaker', async () => {
  const geminiBody = {
    candidates: [{ content: { parts: [{ text: JSON.stringify({
      decisions: ['Use the green button'],
      actions: [
        { task: 'Send the deck', owner: 'Priya', due: '2026-11-20' },
        { task: 'Call the vendor', owner: 'MadeUp Person', due: null },
      ],
      questions: ['When do keys rotate?'],
    }) }] } }],
  };
  const fetchFn = mockFetch({ status: 200, body: geminiBody });
  const res = await enhanceWithGemini('Priya: I will send the deck.', null, ['Priya', 'Arjun'], 'key123', fetchFn);
  assert.equal(res.ok, true);
  assert.equal(res.actions.length, 2);
  assert.equal(res.actions[0].owner, 'Priya');
  assert.equal(res.actions[1].owner, null); // invented owner dropped
  assert.equal(res.actions[0].due, '2026-11-20');
});

test('Gemini: a non-JSON answer fails cleanly', async () => {
  const fetchFn = mockFetch({ status: 200, body: { candidates: [{ content: { parts: [{ text: 'Sure, here is a summary…' }] } }] } });
  const res = await enhanceWithGemini('text', null, ['Priya'], 'key123', fetchFn);
  assert.equal(res.ok, false);
  assert.match(res.detail, /JSON/);
});

test('Gemini: calls the current Flash model, not a retired one', async () => {
  const fetchFn = mockFetch({ status: 200, body: { candidates: [{ content: { parts: [{ text: '{}' }] } }] } });
  await enhanceWithGemini('text', null, ['Priya'], 'key123', fetchFn);
  assert.equal(fetchFn.calls.length, 1);
  assert.match(fetchFn.calls[0].url, /models\/gemini-3\.8-flash:generateContent/);
});

test('Gemini: no key means a plain instruction', async () => {
  const res = await enhanceWithGemini('text', null, ['Priya'], '');
  assert.equal(res.ok, false);
  assert.match(res.detail, /Gemini API key/);
});
