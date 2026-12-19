import { parseTranscript, extractMeeting } from './src/extractor.js';
import { SAMPLE_MEETING } from './src/sample.js';
import { findSourceTurn } from './src/evidence.js';

const parsed = parseTranscript(SAMPLE_MEETING.transcript);
const { actions } = extractMeeting(parsed, SAMPLE_MEETING.date);
const sampleByStatus = [
  actions.find(action => action.due && action.owner),
  actions.find(action => !action.due && action.owner),
  actions.find(action => action.due && !action.owner),
];
const copy = [
  ['ready', 'Ready to review', 'Both details came from the transcript. This sample does not send tasks.'],
  ['date', 'Needs date', '“Once the fix ships” is not a date. This action stays on Needs attention.'],
  ['owner', 'Needs owner', 'The date was stated but no owner was named. This action stays on Needs attention.'],
];
const fields = {
  speaker: document.querySelector('#spec-speaker'),
  quote: document.querySelector('#spec-quote'),
  state: document.querySelector('#spec-state'),
  task: document.querySelector('#spec-task'),
  owner: document.querySelector('#spec-owner'),
  date: document.querySelector('#spec-date'),
  note: document.querySelector('#spec-note'),
};
const specimen = document.querySelector('.specimen');
const controls = document.querySelector('.example-inputs');
const sheet = document.querySelector('.relationship');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
let effects = [];
function clearMotion() {
  effects.forEach(effect => effect.cancel());
  effects = [];
}
function show(index, animate = true) {
  const action = sampleByStatus[index];
  if (!action) return;
  const [kind, state, note] = copy[index];
  const turn = parsed.turns[findSourceTurn(parsed.turns, action)];
  sheet.dataset.kind = kind;
  fields.speaker.textContent = [action.speaker, turn?.time].filter(Boolean).join(' / ');
  fields.quote.textContent = action.source;
  fields.state.textContent = state;
  fields.task.textContent = action.task;
  fields.owner.textContent = action.owner || 'Needs owner';
  fields.date.textContent = action.dueLabel || action.due || 'Needs date';
  fields.note.textContent = note;
  clearMotion();
  if (!animate || reduce.matches || !sheet.animate) return;
  effects.push(sheet.querySelector('.correspondence path').animate(
    [{strokeDashoffset: 1}, {strokeDashoffset: 0}], {duration: 260, easing: 'ease-out'},
  ));
  effects.push(sheet.querySelector('.task-note').animate(
    [{opacity: .72, transform:'translateY(4px)'}, {opacity: 1, transform:'translateY(0)'}],
    {duration: 190, easing: 'ease-out'},
  ));
}
controls.addEventListener('change', event => {
  if (event.target.name === 'example') show(Number(event.target.value));
});
reduce.addEventListener?.('change', clearMotion);
specimen.addEventListener('focusout', event => {
  if (!specimen.contains(event.relatedTarget)) clearMotion();
});
controls.hidden = false;
show(0, false);
