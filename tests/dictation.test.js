// Dictation: one toggle handler with explicit state. Pressing the
// button while listening stops the same session instead of starting
// a second one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDictation } from '../src/dictation.js';

function fakeRecognitionClass() {
  const sessions = [];
  class Fake {
    constructor() {
      this.started = 0;
      this.stopped = 0;
      sessions.push(this);
    }

    start() { this.started += 1; }
    stop() { this.stopped += 1; }
  }
  Fake.sessions = sessions;
  return Fake;
}

test('toggle starts once, then stops the same session', () => {
  const Rec = fakeRecognitionClass();
  const notes = [];
  const d = createDictation({
    recognitionClass: Rec,
    onNote: (msg) => notes.push(msg),
    baseText: () => '',
    onText: () => {},
  });
  assert.equal(d.isListening(), false);
  d.toggle();
  assert.equal(d.isListening(), true);
  assert.equal(Rec.sessions.length, 1);
  assert.equal(Rec.sessions[0].started, 1);
  assert.match(notes[0], /Listening/);
  d.toggle();
  assert.equal(d.isListening(), false);
  assert.equal(Rec.sessions.length, 1);
  assert.equal(Rec.sessions[0].stopped, 1);
});

test('a second press never starts a second session', () => {
  const Rec = fakeRecognitionClass();
  const d = createDictation({
    recognitionClass: Rec,
    onNote: () => {},
    baseText: () => '',
    onText: () => {},
  });
  d.toggle();
  d.toggle();
  d.toggle();
  assert.equal(Rec.sessions.length, 2);
  assert.equal(Rec.sessions[0].stopped, 1);
  assert.equal(Rec.sessions[1].started, 1);
});

test('the session ending on its own clears the listening state', () => {
  const Rec = fakeRecognitionClass();
  const notes = [];
  const d = createDictation({
    recognitionClass: Rec,
    onNote: (msg) => notes.push(msg),
    baseText: () => '',
    onText: () => {},
  });
  d.toggle();
  Rec.sessions[0].onend();
  assert.equal(d.isListening(), false);
  assert.match(notes[notes.length - 1], /Stopped/);
  d.toggle();
  assert.equal(Rec.sessions.length, 2);
});

test('no speech support is a plain message, not a crash', () => {
  const notes = [];
  const d = createDictation({
    recognitionClass: null,
    onNote: (msg) => notes.push(msg),
    baseText: () => '',
    onText: () => {},
  });
  d.toggle();
  assert.equal(d.isListening(), false);
  assert.match(notes[0], /not available/);
});
