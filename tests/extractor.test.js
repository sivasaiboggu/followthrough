// Transcript extraction: owners only from speakers, dates only from
// the words said, decisions kept apart from questions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTranscript, extractMeeting, buildRecap, ownerChoices } from '../src/extractor.js';
import { SAMPLE_MEETING } from '../src/sample.js';

const DATE = '2026-11-20';

test('parseTranscript: every line shape', () => {
  const { turns, speakers } = parseTranscript([
    'Priya: first line',
    'Priya 09:02: second line',
    '[09:03] Arjun: third line',
    '09:04 Meera — fourth line',
    'a continuation of the fourth line',
    'Dan: fifth line',
  ].join('\n'));
  assert.deepEqual(speakers, ['Priya', 'Arjun', 'Meera', 'Dan']);
  assert.equal(turns.length, 5);
  assert.equal(turns[1].time, '09:02');
  assert.equal(turns[2].time, '09:03');
  assert.equal(turns[3].time, '09:04');
  assert.equal(turns[3].text, 'fourth line a continuation of the fourth line');
});

test('parseTranscript: text with no speaker becomes one turn', () => {
  const { turns, speakers } = parseTranscript('just some notes\nwith no names at all');
  assert.deepEqual(speakers, []);
  assert.equal(turns.length, 1);
  assert.equal(turns[0].speaker, null);
});

function extract(text, date = DATE) {
  return extractMeeting(parseTranscript(text), date);
}

test('first-person commitment takes the speaker as owner', () => {
  const { actions } = extract("Priya: I'll send the deck by Friday");
  assert.equal(actions.length, 1);
  assert.equal(actions[0].owner, 'Priya');
  assert.equal(actions[0].task, 'Send the deck');
  assert.equal(actions[0].due, '2026-11-20');
});

test('"I will …" is a first-person commitment, not a person called I', () => {
  // Regression: the named-commitment pattern used to match "I will"
  // and record the owner as "I". A one-letter "name" is the pronoun.
  const { actions } = extract('Priya: I will send the deck by Friday');
  assert.equal(actions.length, 1);
  assert.equal(actions[0].owner, 'Priya');
  assert.equal(actions[0].task, 'Send the deck');
});

test('named commitment takes the named speaker as owner', () => {
  const { actions } = extract('Priya: Arjun will update the dashboard by Monday');
  assert.equal(actions[0].owner, 'Arjun');
  assert.equal(actions[0].task, 'Update the dashboard');
  assert.equal(actions[0].due, '2026-11-23');
});

test('addressed request takes the addressed speaker as owner', () => {
  const { actions } = extract('Priya: Meera, can you send the mockups by Friday?');
  assert.equal(actions[0].owner, 'Meera');
  assert.equal(actions[0].task, 'Send the mockups');
});

test('"Can someone" is an action with no owner — never a question', () => {
  const { actions, questions } = extract('Dan: Can someone check why staging is down?');
  assert.equal(actions.length, 1);
  assert.equal(actions[0].owner, null);
  assert.equal(actions[0].needsOwner, true);
  assert.equal(actions[0].task, 'Check why staging is down');
  assert.equal(questions.length, 0);
});

test('a person who is not a speaker is never invented as an owner', () => {
  const { actions } = extract('Priya: Can you ask Sam to send the report?');
  assert.equal(actions[0].owner, null);
  assert.equal(actions[0].needsOwner, true);
});

test('"We need to" is an action with no owner', () => {
  const { actions } = extract('Meera: We need to tell support about the new error message.');
  assert.equal(actions[0].owner, null);
  assert.equal(actions[0].needsOwner, true);
});

test('decisions are decisions, not actions', () => {
  const { decisions, actions } = extract('Priya: We decided to keep the old pricing page until the new one is reviewed.');
  assert.equal(decisions.length, 1);
  assert.equal(actions.length, 0);
  assert.match(decisions[0].text, /keep the old pricing page/);
});

test('"let\'s go with" is a decision', () => {
  const { decisions } = extract("Meera: Decision on the trial button: let's go with the green button.");
  assert.equal(decisions.length, 1);
});

test('questions end in "?" and are not actions', () => {
  const { questions, actions } = extract('Arjun: Should the trial be 14 days or 30?');
  assert.equal(questions.length, 1);
  assert.equal(actions.length, 0);
  assert.equal(questions[0].text, 'Should the trial be 14 days or 30');
});

test('an action with no date is flagged, not guessed', () => {
  const { actions } = extract("Dan: I'll update the changelog once the fix ships.");
  assert.equal(actions[0].due, null);
  assert.equal(actions[0].needsDate, true);
});

test('one sentence can hold two commitments', () => {
  const { actions } = extract("Meera: I'll have the spec ready by Friday, and I'll send the mockups to Arjun by Monday.");
  assert.equal(actions.length, 2);
  assert.equal(actions[0].due, '2026-11-20');
  assert.equal(actions[1].due, '2026-11-23');
  assert.equal(actions[1].task, 'Send the mockups to Arjun');
});

test('identical sentences are not duplicated', () => {
  const { actions } = extract("Priya: I'll send the deck by Friday.\nPriya: I'll send the deck by Friday.");
  assert.equal(actions.length, 1);
});

test('Action item: prefix is honoured', () => {
  const { actions } = extract('Dan: Action item: I will pair with Arjun on the flaky test.');
  assert.equal(actions.length, 1);
  assert.equal(actions[0].owner, 'Dan');
  assert.equal(actions[0].task, 'Pair with Arjun on the flaky test');
});

test('sample standup: full extraction', () => {
  const parsed = parseTranscript(SAMPLE_MEETING.transcript);
  assert.deepEqual(parsed.speakers, ['Priya', 'Arjun', 'Meera', 'Dan']);
  assert.equal(parsed.turns.length, 16);
  const ex = extractMeeting(parsed, SAMPLE_MEETING.date);
  assert.equal(ex.decisions.length, 2);
  assert.equal(ex.actions.length, 13);
  assert.equal(ex.questions.length, 2);
  const byTask = (t) => ex.actions.find((a) => a.task === t);
  assert.equal(byTask('Send the investor update').owner, 'Arjun');
  assert.equal(byTask('Send the investor update').due, '2026-11-25');
  assert.equal(byTask('Check why the staging build is failing').needsOwner, true);
  assert.equal(byTask('Update the changelog once the fix ships').needsDate, true);
  assert.equal(byTask('Post the recap in the channel').due, '2026-11-20');
  assert.equal(ex.actions.filter((a) => a.needsOwner || a.needsDate).length, 5);
});

test('a decimal or version number does not split the sentence or lose the date', () => {
  const { actions } = extract("Priya: I'll ship v2.0 by Friday.");
  assert.equal(actions.length, 1);
  assert.equal(actions[0].task, 'Ship v2.0');
  assert.equal(actions[0].due, '2026-11-20');
});

test('abbreviations do not split the sentence', () => {
  const { actions } = extract("Priya: I'll ask the U.S. team about it by Friday.");
  assert.equal(actions.length, 1);
  assert.equal(actions[0].task, 'Ask the U.S. team about it');
  assert.equal(actions[0].due, '2026-11-20');
});

test('a named commitment after "Dr." keeps the full name and date', () => {
  const { actions } = extract('Priya: Dr. Rao will send the notes by Friday.');
  assert.equal(actions.length, 1);
  assert.equal(actions[0].owner, 'Dr. Rao');
  assert.equal(actions[0].task, 'Send the notes');
  assert.equal(actions[0].due, '2026-11-20');
});

test('a lead-in followed by a comma does not hide the commitment', () => {
  const a = extract("Priya: So, I'll send the update by Friday.").actions;
  assert.equal(a.length, 1);
  assert.equal(a[0].owner, 'Priya');
  assert.equal(a[0].due, '2026-11-20');
  const b = extract('Priya: Well, Arjun will send the report by Friday.').actions;
  assert.equal(b.length, 1);
  assert.equal(b[0].owner, 'Arjun');
  assert.equal(b[0].due, '2026-11-20');
  const c = extract("Priya: OK, I'll send it Friday.").actions;
  assert.equal(c.length, 1);
  assert.equal(c[0].due, '2026-11-20');
});

test('a decision that hands someone a job also creates the action', () => {
  const ex = extract('Priya: We decided to have Arjun send the report by Friday.');
  assert.equal(ex.decisions.length, 1);
  assert.equal(ex.actions.length, 1);
  assert.equal(ex.actions[0].owner, 'Arjun');
  assert.equal(ex.actions[0].task, 'Send the report');
  assert.equal(ex.actions[0].due, '2026-11-20');
  const agreed = extract('Priya: We agreed to have Meera send the mockups by Monday.');
  assert.equal(agreed.decisions.length, 1);
  assert.equal(agreed.actions.length, 1);
  assert.equal(agreed.actions[0].owner, 'Meera');
  assert.equal(agreed.actions[0].due, '2026-11-23');
});

test('a decision with no handover stays a decision only', () => {
  const ex = extract('Priya: We decided to keep the old pricing page.');
  assert.equal(ex.decisions.length, 1);
  assert.equal(ex.actions.length, 0);
});

test('a bare weekday is a due date, not part of the task', () => {
  const { actions } = extract("Priya: I'll send it Friday.");
  assert.equal(actions.length, 1);
  assert.equal(actions[0].task, 'Send it');
  assert.equal(actions[0].due, '2026-11-20');
  assert.equal(actions[0].needsDate, false);
});

test('parseTranscript: three-word names and lowercase names are speakers', () => {
  const a = parseTranscript("Mary Jane Watson: I'll send the notes by Friday.");
  assert.deepEqual(a.speakers, ['Mary Jane Watson']);
  assert.equal(a.turns[0].speaker, 'Mary Jane Watson');
  const b = parseTranscript("priya: I'll send the notes by Friday.");
  assert.deepEqual(b.speakers, ['priya']);
  assert.equal(b.turns[0].speaker, 'priya');
});

test('a three-word or lowercase speaker still owns their commitment', () => {
  const a = extract("Mary Jane Watson: I'll send the notes by Friday.");
  assert.equal(a.actions.length, 1);
  assert.equal(a.actions[0].owner, 'Mary Jane Watson');
  assert.equal(a.actions[0].due, '2026-11-20');
  const b = extract("priya: I'll send the notes by Friday.");
  assert.equal(b.actions.length, 1);
  assert.equal(b.actions[0].owner, 'priya');
});

test('extractMeeting keeps the named people, including owners who never spoke', () => {
  const ex = extract('Priya: Arjun will send the investor update by 25 Nov.');
  assert.ok(ex.people.includes('Priya'));
  assert.ok(ex.people.includes('Arjun'));
  assert.equal(ex.actions[0].owner, 'Arjun');
});

test('ownerChoices lists speakers, named people, and the current owner', () => {
  const meeting = { speakers: ['Priya'], people: ['Priya', 'Arjun'] };
  assert.deepEqual(ownerChoices(meeting, 'Arjun'), ['Priya', 'Arjun']);
  assert.deepEqual(ownerChoices(meeting, 'Meera'), ['Priya', 'Arjun', 'Meera']);
  assert.deepEqual(ownerChoices({ speakers: ['Priya'] }, null), ['Priya']);
});

test('buildRecap: counts and first decision only, nothing invented', () => {
  const ex = extractMeeting(parseTranscript(SAMPLE_MEETING.transcript), SAMPLE_MEETING.date);
  const recap = buildRecap(ex);
  assert.match(recap, /2 decisions, 13 action items, 2 open questions/);
  assert.match(recap, /5 action items still need an owner or a date/);
  assert.match(recap, /Decided: We decided yesterday to keep the old pricing page/);
});
