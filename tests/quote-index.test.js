import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {findSourceTurn} from '../src/evidence.js';
import {SAMPLE_MEETING} from '../src/sample.js';
import {parseTranscript, extractMeeting} from '../src/extractor.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('source jumps identify exact, case-preserving transcript evidence without guessing', () => {
  const turns = [
    {speaker:'Arjun',text:'Open the draft. I will check it on Friday.'},
    {speaker:'Meera',text:'We can wait. I will check it on Friday.'},
    {speaker:'Dan',text:'I will send    it by Monday.'},
  ];
  assert.equal(findSourceTurn(turns, {speaker:'Arjun', source:'I will check it on Friday.'}), 0);
  assert.equal(findSourceTurn(turns, {speaker:'Dan', source:'I will send it by Monday.'}), 2);
  assert.equal(findSourceTurn(turns, {source:'I will check it on Friday.'}), -1);
  assert.equal(findSourceTurn(turns, {speaker:'Arjun',source:'check it on Monday.'}), -1);
  assert.equal(findSourceTurn(turns, {source:'Suggested by Gemini'}), -1);
  assert.equal(findSourceTurn(turns, {}), -1);
  assert.equal(findSourceTurn([{speaker:'Dan',text:'Same line.'},{speaker:'Dan',text:'Same line.'}],
    {speaker:'Dan',source:'Same line.'}), -1);
});

test('all three landing examples are backed by different source turns in the real sample', () => {
  const transcript = parseTranscript(SAMPLE_MEETING.transcript);
  const {actions} = extractMeeting(transcript, SAMPLE_MEETING.date);
  const ready = actions.find(a => a.owner && a.due);
  const noDate = actions.find(a => a.owner && !a.due);
  const noOwner = actions.find(a => !a.owner && a.due);
  assert.equal(actions.length, 13);
  assert.deepEqual([ready.owner, ready.dueLabel], ['Arjun', 'Sat 21 Nov']);
  assert.deepEqual([noDate.owner,noDate.due], ['Dan',null]);
  assert.deepEqual([noOwner.owner,noOwner.dueLabel], [null,'Mon 23 Nov']);
  const matches = [ready,noDate,noOwner].map(action => findSourceTurn(transcript.turns, action));
  assert.equal(new Set(matches).size, 3);
  assert.ok(matches.every(index => index >= 0));
});

test('the live entry points use only local fonts, scripts and media', () => {
  for (const file of ['landing.html','landing.css','landing.js','index.html','styles.css','desk.css']) {
    const markup = read(file);
    assert.doesNotMatch(markup, /src="https?:|url\(['"]?https?:|from ['"]https?:/);
    assert.doesNotMatch(markup, /linear-gradient|radial-gradient|backdrop-filter/);
  }
  assert.match(read('landing.html'), /<mark id="spec-quote">/);
  assert.match(read('landing.html'), /This sample does not send tasks/);
  assert.doesNotMatch(read('landing.html'), /Sent to Jira|<canvas/);
  assert.match(read('landing.js'), /prefers-reduced-motion: reduce/);
  assert.match(read('landing.js'), /effect.cancel\(\)/);
});
