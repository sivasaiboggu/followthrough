// Audio uploads: the blob URL is revoked after the file is read,
// on success and on error, instead of leaking one URL per upload.
import test from 'node:test';
import assert from 'node:assert/strict';
import { wireAudioElement } from '../src/audio.js';

function fakeAudio() {
  const handlers = {};
  return {
    duration: 125,
    addEventListener: (name, fn) => { handlers[name] = fn; },
    handlers,
  };
}

test('the blob URL is revoked once the length is known', () => {
  const revoked = [];
  const audio = fakeAudio();
  const notes = [];
  wireAudioElement(audio, 'blob:abc', 'rec.mp3', (msg) => notes.push(msg), (url) => revoked.push(url));
  audio.handlers.loadedmetadata();
  assert.deepEqual(revoked, ['blob:abc']);
  assert.match(notes[0], /2:05 long/);
});

test('the blob URL is revoked when the file cannot be read', () => {
  const revoked = [];
  const audio = fakeAudio();
  const notes = [];
  wireAudioElement(audio, 'blob:abc', 'rec.mp3', (msg) => notes.push(msg), (url) => revoked.push(url));
  audio.handlers.error();
  assert.deepEqual(revoked, ['blob:abc']);
  assert.match(notes[0], /could not be read/);
});
