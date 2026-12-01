// Join requests: the token is kept with the request, and "on file"
// is only claimed when a token really is stored.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildJoinRequest, latestJoinToken, describeJoinRequest } from '../src/join.js';

test('buildJoinRequest keeps the token with the request', () => {
  const r = buildJoinRequest({ provider: 'Zoom', url: 'https://zoom.us/j/123', token: 'tok-abc' });
  assert.equal(r.provider, 'Zoom');
  assert.equal(r.url, 'https://zoom.us/j/123');
  assert.equal(r.token, 'tok-abc');
  assert.equal(r.hasToken, true);
});

test('buildJoinRequest without a token says so plainly', () => {
  const r = buildJoinRequest({ provider: 'Google Meet', url: 'https://meet.google.com/abc', token: '' });
  assert.equal(r.hasToken, false);
  assert.equal(r.token, '');
});

test('latestJoinToken returns the newest stored token, or nothing', () => {
  assert.equal(latestJoinToken([]), '');
  assert.equal(latestJoinToken([{ hasToken: false }]), '');
  const requests = [
    buildJoinRequest({ provider: 'Zoom', url: 'https://zoom.us/j/1', token: 'old' }),
    buildJoinRequest({ provider: 'Zoom', url: 'https://zoom.us/j/2', token: 'new' }),
  ];
  assert.equal(latestJoinToken(requests), 'new');
});

test('describeJoinRequest never claims a token that is not stored', () => {
  const withToken = buildJoinRequest({ provider: 'Zoom', url: 'https://zoom.us/j/1', token: 'tok' });
  assert.match(describeJoinRequest(withToken), /Token on file/);
  const without = buildJoinRequest({ provider: 'Zoom', url: 'https://zoom.us/j/1', token: '' });
  assert.match(describeJoinRequest(without), /Waiting for a bot token/);
  assert.doesNotMatch(describeJoinRequest(without), /Token on file/);
  const legacy = { provider: 'Zoom', url: 'https://zoom.us/j/1', hasToken: true };
  assert.match(describeJoinRequest(legacy), /Waiting for a bot token/);
});
