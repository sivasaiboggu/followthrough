// Clipboard: success is reported only when the write resolves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { copyText } from '../src/clipboard.js';

test('copyText reports true when the write resolves', async () => {
  let written = null;
  const ok = await copyText('curl -X POST', (text) => { written = text; return Promise.resolve(); });
  assert.equal(ok, true);
  assert.equal(written, 'curl -X POST');
});

test('copyText reports false when the write rejects', async () => {
  const ok = await copyText('curl -X POST', () => Promise.reject(new Error('denied')));
  assert.equal(ok, false);
});

test('copyText reports false when there is no clipboard write at all', async () => {
  assert.equal(await copyText('x', null), false);
  assert.equal(await copyText('x', undefined), false);
});
