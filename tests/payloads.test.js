// Payload builders: the exact request each provider expects, and the
// honest limits (no assignee is ever guessed).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildJiraPayload, buildNotionPayload, buildAsanaPayload, buildPayload, buildCurl, shellQuote, maskedHeaders,
} from '../src/payloads.js';
import { execFileSync } from 'node:child_process';

const MEETING = { title: 'Product standup — onboarding flow', date: '2026-11-20' };
const ACTION = {
  task: 'Send the investor update', owner: 'Arjun', due: '2026-11-25', dueLabel: 'Wed 25 Nov',
  source: 'Arjun will send the investor update by 25 Nov.',
};
const ACTION_NO_DUE = { ...ACTION, task: 'Update the changelog', owner: 'Dan', due: null };
const ACTION_NO_OWNER = { ...ACTION, task: 'Check why staging is down', owner: null, due: null };

const SETTINGS = {
  jira: { site: 'https://acme.atlassian.net', email: 'siva@acme.com', token: 'tok123', projectKey: 'PROJ', assigneeMap: { Arjun: '557058:abc' } },
  notion: { token: 'secret_abc', databaseId: 'abcdef0123456789abcdef0123456789', titleProp: 'Name', statusProp: 'Status', dateProp: 'Due date', ownerProp: 'Owner', sourceProp: 'Source' },
  asana: { token: 'asana_tok', projectGid: '1203456789012345', assigneeMap: { Arjun: '98765' } },
};

test('Jira: full payload shape', () => {
  const req = buildJiraPayload(ACTION, MEETING, SETTINGS);
  assert.equal(req.method, 'POST');
  assert.equal(req.url, 'https://acme.atlassian.net/rest/api/3/issue');
  assert.equal(req.body.fields.project.key, 'PROJ');
  assert.equal(req.body.fields.summary, 'Send the investor update');
  assert.equal(req.body.fields.issuetype.name, 'Task');
  assert.equal(req.body.fields.duedate, '2026-11-25');
  assert.equal(req.body.fields.assignee.accountId, '557058:abc');
  assert.deepEqual(req.body.fields.labels, ['followthrough']);
  assert.equal(req.body.fields.description.type, 'doc');
  const descText = JSON.stringify(req.body.fields.description);
  assert.match(descText, /Product standup/);
  assert.match(descText, /Arjun will send the investor update by 25 Nov/);
});

test('Jira: no due date means no duedate field; no mapping means no assignee', () => {
  const req = buildJiraPayload(ACTION_NO_OWNER, MEETING, SETTINGS);
  assert.equal('duedate' in req.body.fields, false);
  assert.equal('assignee' in req.body.fields, false);
});

test('Jira: summary is capped at 255 characters', () => {
  const long = { ...ACTION, task: 'x'.repeat(300) };
  const req = buildJiraPayload(long, MEETING, SETTINGS);
  assert.equal(req.body.fields.summary.length, 255);
});

test('Notion: page create in the configured database', () => {
  const req = buildNotionPayload(ACTION, MEETING, SETTINGS);
  assert.equal(req.method, 'POST');
  assert.equal(req.url, 'https://api.notion.com/v1/pages');
  assert.equal(req.headers['Notion-Version'], '2022-06-28');
  assert.equal(req.body.parent.database_id, 'abcdef0123456789abcdef0123456789');
  assert.equal(req.body.properties.Name.title[0].text.content, 'Send the investor update');
  assert.equal(req.body.properties.Status.select.name, 'Not started');
  assert.equal(req.body.properties['Due date'].date.start, '2026-11-25');
  assert.equal(req.body.properties.Owner.rich_text[0].text.content, 'Arjun');
});

test('Notion: no owner becomes "Unassigned" text, no date means no date property', () => {
  const req = buildNotionPayload(ACTION_NO_OWNER, MEETING, SETTINGS);
  assert.equal(req.body.properties.Owner.rich_text[0].text.content, 'Unassigned');
  assert.equal('Due date' in req.body.properties, false);
});

test('Asana: task create with notes carrying the source', () => {
  const req = buildAsanaPayload(ACTION, MEETING, SETTINGS);
  assert.equal(req.method, 'POST');
  assert.equal(req.url, 'https://app.asana.com/api/1.0/tasks');
  assert.equal(req.body.data.name, 'Send the investor update');
  assert.equal(req.body.data.due_on, '2026-11-25');
  assert.deepEqual(req.body.data.projects, ['1203456789012345']);
  assert.equal(req.body.data.assignee, '98765');
  assert.match(req.body.data.notes, /Product standup/);
  assert.match(req.body.data.notes, /Arjun will send the investor update by 25 Nov/);
});

test('Asana: no due date, no mapping — fields are omitted, not guessed', () => {
  const req = buildAsanaPayload(ACTION_NO_DUE, MEETING, { asana: { token: 't', projectGid: '1', assigneeMap: {} } });
  assert.equal('due_on' in req.body.data, false);
  assert.equal('assignee' in req.body.data, false);
});

test('buildPayload dispatches by destination', () => {
  assert.equal(buildPayload('jira', ACTION, MEETING, SETTINGS).url.includes('atlassian.net'), true);
  assert.equal(buildPayload('notion', ACTION, MEETING, SETTINGS).url, 'https://api.notion.com/v1/pages');
  assert.equal(buildPayload('asana', ACTION, MEETING, SETTINGS).url.includes('asana.com'), true);
  assert.throws(() => buildPayload('trello', ACTION, MEETING, SETTINGS), /Unknown destination/);
});

test('buildCurl: runnable form with method, URL, headers and body', () => {
  const req = buildJiraPayload(ACTION, MEETING, SETTINGS);
  const curl = buildCurl(req);
  assert.match(curl, /^curl -X POST 'https:\/\/acme\.atlassian\.net\/rest\/api\/3\/issue'/);
  assert.match(curl, /-H 'Content-Type: application\/json'/);
  assert.match(curl, /--data '\{"fields":/);
});

test('shellQuote: an apostrophe survives a real shell round-trip', () => {
  // The value that broke the old buildCurl: "Call O'Brien".
  for (const value of ["O'Brien", 'say "hi" $HOME `date`', 'plain', 'two\nlines']) {
    const out = execFileSync('sh', ['-c', `printf %s ${shellQuote(value)}`], { encoding: 'utf8' });
    assert.equal(out, value);
  }
  assert.equal(shellQuote("O'Brien"), `'O'\\''Brien'`);
});

test('buildCurl: a task with an apostrophe produces a cURL the shell parses back whole', () => {
  const apostrophe = { ...ACTION, task: "Call O'Brien about the launch", source: "Priya said she'd call O'Brien" };
  const req = buildJiraPayload(apostrophe, MEETING, SETTINGS);
  const curl = buildCurl(req);
  // Pull the --data argument out and let the shell unquote it: the
  // JSON that comes back must be the exact body, apostrophes included.
  const dataArg = curl.split('\n').find((l) => l.includes('--data')).replace(/^\s*--data\s*/, '').trim();
  const body = execFileSync('sh', ['-c', `printf %s ${dataArg}`], { encoding: 'utf8' });
  const parsed = JSON.parse(body);
  assert.equal(parsed.fields.summary, "Call O'Brien about the launch");
  assert.match(JSON.stringify(parsed.fields.description), /she'd call O'Brien/);
});

test('Notion: the status value comes from settings, defaulting to "Not started"', () => {
  const custom = buildNotionPayload(ACTION, MEETING, {
    ...SETTINGS,
    notion: { ...SETTINGS.notion, statusValue: 'In progress' },
  });
  assert.equal(custom.body.properties.Status.select.name, 'In progress');
  const fallback = buildNotionPayload(ACTION, MEETING, SETTINGS);
  assert.equal(fallback.body.properties.Status.select.name, 'Not started');
});

test('maskedHeaders hides the secret, keeps the rest', () => {
  const out = maskedHeaders({ Authorization: 'Bearer secret_abc', 'Content-Type': 'application/json' });
  assert.equal(out.Authorization, '••••••••');
  assert.equal(out['Content-Type'], 'application/json');
});
