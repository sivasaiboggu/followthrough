// FollowThrough UI. Plain views, no framework: the top bar nav, the
// meetings list, the meeting detail, the new-meeting flow, the
// needs-attention list, and settings. Every control does what it says;
// nothing here is a placeholder.

import { parseTranscript, extractMeeting, buildRecap, ownerChoices } from './extractor.js';
import { parseCaptions } from './captions.js';
import { buildPayload, buildCurl, maskedHeaders } from './payloads.js';
import { testConnection, createTask, DESTINATIONS } from './sync.js';
import { enhanceWithGemini, buildAcceptedAction } from './gemini.js';
import { buildJoinRequest, latestJoinToken, describeJoinRequest } from './join.js';
import { createDictation } from './dictation.js';
import { copyText } from './clipboard.js';
import { wireAudioElement } from './audio.js';
import { loadMeetings, saveMeetings, loadSettings, saveSettings, exportData, importData } from './storage.js';
import { SAMPLE_MEETING } from './sample.js';

const $ = (sel, root = document) => root.querySelector(sel);
const content = $('#content');
const params = new URLSearchParams(location.search);

let meetings = loadMeetings();
let settings = loadSettings();
let state = { filter: 'all', search: '', newMethod: 'paste', preview: null, suggestions: null, payloadOpen: null, justToggled: null };

function uid() {
  return `m${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function initials(name) {
  return name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
}

function toast(msg) {
  const root = $('#toast-root');
  root.innerHTML = `<div class="toast">${esc(msg)}</div>`;
  setTimeout(() => {
    const t = root.querySelector('.toast');
    if (t) t.classList.add('toast-leave');
  }, 3200);
  setTimeout(() => { root.innerHTML = ''; }, 3450);
}

function persist() {
  saveMeetings(meetings);
  saveSettings(settings);
}

function attentionItems() {
  const out = [];
  for (const m of meetings) {
    for (const a of m.actions) {
      if (a.status !== 'done' && (a.needsOwner || a.needsDate)) out.push({ meeting: m, action: a });
    }
  }
  return out;
}

function openActionCount(m) {
  return m.actions.filter((a) => a.status !== 'done').length;
}

function syncedCount(m) {
  return m.actions.filter((a) => Object.values(a.sync || {}).some((s) => s.state === 'synced')).length;
}

// ---------- meeting construction ----------

function buildMeeting(title, date, transcriptText) {
  const parsed = parseTranscript(transcriptText);
  const extracted = extractMeeting(parsed, date);
  const id = uid();
  return {
    id,
    title: title.trim() || 'Untitled meeting',
    date,
    speakers: parsed.speakers,
    people: extracted.people,
    turns: parsed.turns,
    transcript: transcriptText,
    decisions: extracted.decisions,
    actions: extracted.actions.map((a) => ({
      id: uid(), ...a, status: 'open', sync: { jira: { state: 'none' }, notion: { state: 'none' }, asana: { state: 'none' } },
    })),
    questions: extracted.questions,
    recap: buildRecap(extracted),
    createdAt: new Date().toISOString(),
  };
}

function seedSample() {
  if (meetings.some((m) => m.sample)) return;
  const m = buildMeeting(SAMPLE_MEETING.title, SAMPLE_MEETING.date, SAMPLE_MEETING.transcript);
  m.id = 'sample-standup'; // fixed, so tests and screenshots can link to it
  m.sample = true;
  meetings.unshift(m);
  persist();
}

// ---------- routing ----------

function route() {
  const hash = location.hash || '#/meetings';
  const [, view, arg] = hash.split('/');
  if (view === 'meeting' && arg) renderDetail(arg);
  else if (view === 'new') renderNew();
  else if (view === 'attention') renderAttention();
  else if (view === 'settings') renderSettings();
  else renderMeetings();
  // One entry per route change: the new file settles in. Re-renders
  // from typing or toggling do not replay it. The thread draws in
  // only on a route change, never on a re-render of the same page.
  content.classList.remove('view-enter');
  void content.offsetWidth;
  content.classList.add('view-enter');
  content.querySelector('.ledger.thread')?.classList.add('draw-in');
  content.querySelector('.row-list.thread')?.classList.add('draw-in');
}

function setActiveNav(view) {
  document.querySelectorAll('.nav-item').forEach((b) => {
    const on = b.dataset.view === view;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  const n = attentionItems().length;
  const badge = $('#attention-count');
  badge.textContent = String(n);
  badge.classList.toggle('zero', n === 0);
  renderDestList();
}

function renderDestList() {
  const rows = Object.entries(DESTINATIONS).map(([key, def]) => {
    const configured = def.hasToken(settings);
    const label = configured ? (settings.demoMode ? 'Demo' : 'Connected') : 'Not set';
    return `<span class="dest-chip${configured ? ' on' : ''}">${def.name}<span class="dest-state">${label}</span></span>`;
  }).join('');
  $('#dest-list').innerHTML = rows;
}

// The ledger date block for a meeting row: day number over the
// short month, from the YYYY-MM-DD date.
function dateBlock(iso) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const parts = String(iso || '').split('-');
  const day = Number(parts[2]) || '';
  const month = months[(Number(parts[1]) || 1) - 1] || '';
  return `<span class="row-date" aria-hidden="true"><b class="num">${day}</b><span>${month}</span></span>`;
}

// ---------- meetings list ----------

// The fresh page scene for empty states, drawn in code: one tall arch
// framing a small lamplit room, with the open notebook on its desk, the
// red thread marking the right page as a bookmark ribbon with a knot
// at its tip, a second thread across the desk, and a pressed cosmos
// flower kept between the pages. The lamp light pools on the desk
// instead of hanging as one big disc. Flat fills only, no gradients.
// The sage, rose and ochre live only inside this scene, never in the
// chrome. The arch floats gently by CSS; the headline rises word at a time.
function emptyScene() {
  return `<svg class="empty-scene arch" viewBox="0 0 320 300" role="img" aria-label="A tall arched window over a lamplit room, with an open notebook page marked by a red thread and a pressed cosmos flower" focusable="false">
  <defs>
    <clipPath id="arch-clip"><path d="M44,292 L44,136 A116,116 0 0 1 276,136 L276,292 Z"/></clipPath>
  </defs>
  <path d="M44,292 L44,136 A116,116 0 0 1 276,136 L276,292 Z" fill="#FCF9EF" stroke="#C6B892" stroke-width="2"/>
  <g clip-path="url(#arch-clip)">
    <circle cx="160" cy="100" r="44" fill="#C19A5B" opacity="0.25"/>
    <line x1="160" y1="28" x2="160" y2="76" stroke="#453E33" stroke-width="2"/>
    <path d="M144,76 L176,76 L184,94 L136,94 Z" fill="#A83226"/>
    <circle cx="160" cy="100" r="6" fill="#C19A5B"/>
    <rect x="64" y="212" width="192" height="8" fill="#EFE7D0"/>
    <ellipse cx="160" cy="216" rx="84" ry="5" fill="#C19A5B" opacity="0.3"/>
    <rect x="100" y="170" width="56" height="44" rx="2" fill="#FCF9EF" stroke="#E0D6BE"/>
    <rect x="160" y="170" width="56" height="44" rx="2" fill="#FCF9EF" stroke="#E0D6BE"/>
    <line x1="158" y1="170" x2="158" y2="214" stroke="#C6B892"/>
    <line x1="110" y1="176" x2="110" y2="208" stroke="#A83226" stroke-width="2"/>
    <g stroke="#E0D6BE"><line x1="122" y1="182" x2="148" y2="182"/><line x1="122" y1="194" x2="148" y2="194"/><line x1="122" y1="206" x2="148" y2="206"/></g>
    <g transform="translate(180,196)">
      <path d="M0,2 C-1,6 2,10 1,14" fill="none" stroke="#7A8A6A" stroke-width="2"/>
      <g fill="#CE8A8A">
        <ellipse cx="0" cy="-6" rx="3" ry="6"/>
        <ellipse cx="0" cy="-6" rx="3" ry="6" transform="rotate(72)"/>
        <ellipse cx="0" cy="-6" rx="3" ry="6" transform="rotate(144)"/>
        <ellipse cx="0" cy="-6" rx="3" ry="6" transform="rotate(216)"/>
        <ellipse cx="0" cy="-6" rx="3" ry="6" transform="rotate(288)"/>
      </g>
      <circle r="2" fill="#C19A5B"/>
    </g>
    <path d="M196,170 L202,170 L202,218 L199,222 L196,218 Z" fill="#A83226"/>
    <circle cx="199" cy="222" r="3" fill="#A83226"/>
    <path d="M72,240 C110,226 150,244 188,230 C216,221 236,230 250,224" fill="none" stroke="#A83226" stroke-width="2"/>
    <circle cx="250" cy="224" r="3" fill="#A83226"/>
  </g>
</svg>`;
}

// The empty-state headline, split so each word rises out of its mask
// in turn. Three words at most, so the whole rise finishes in 500ms.
function riseWords(text) {
  return `<span class="rise-words">${text.split(' ').map((w, i) => `<span class="w" style="--wi:${i}"><span>${esc(w)}</span></span>`).join(' ')}</span>`;
}

function renderMeetings() {
  setActiveNav('meetings');
  const q = state.search.trim().toLowerCase();
  let list = meetings.slice().sort((a, b) => b.date.localeCompare(a.date));
  if (state.filter === 'attention') list = list.filter((m) => m.actions.some((a) => a.status !== 'done' && (a.needsOwner || a.needsDate)));
  if (state.filter === 'unsynced') list = list.filter((m) => m.actions.some((a) => a.status !== 'done' && !Object.values(a.sync || {}).some((s) => s.state === 'synced')));
  if (state.filter === 'synced') list = list.filter((m) => m.actions.length > 0 && m.actions.every((a) => a.status === 'done' || Object.values(a.sync || {}).some((s) => s.state === 'synced')));
  if (q) list = list.filter((m) => m.title.toLowerCase().includes(q) || m.speakers.some((s) => s.toLowerCase().includes(q)));

  const filters = [
    ['all', 'All'], ['attention', 'Needs attention'], ['unsynced', 'Not sent'], ['synced', 'Sent'],
  ].map(([k, label]) => `<button type="button" class="chip ${state.filter === k ? 'active' : ''}" data-action="filter" data-value="${k}">${label}</button>`).join('');

  content.innerHTML = `
    <div class="page-head">
      <div>
        <h1>Meetings</h1>
        <p class="sub">${meetings.length} meeting${meetings.length === 1 ? '' : 's'}, ${attentionItems().length} action item${attentionItems().length === 1 ? '' : 's'} still need an owner or a date</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn" data-action="load-sample">Try the sample meeting</button>
        <a class="btn btn-primary" href="#/new">New meeting</a>
      </div>
    </div>
    <div class="toolbar">
      <label class="search">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input id="search" type="search" placeholder="Search meetings" value="${esc(state.search)}" aria-label="Search meetings">
      </label>
      ${filters}
    </div>
    ${list.length === 0 ? `
      <div class="empty${meetings.length === 0 ? '' : ' plain'}">
        ${meetings.length === 0 ? `${emptyScene()}` : ''}
        <div class="empty-copy">
        ${meetings.length === 0 ? '<div class="margin-note">a fresh page</div>' : ''}
        <h3>${meetings.length === 0 ? riseWords('No meetings yet') : 'Nothing matches that filter'}</h3>
        <p>${meetings.length === 0
          ? 'Open a fresh page: paste a transcript, upload a recording, or try the sample meeting. FollowThrough pulls out the decisions, the action items, and the open questions, and nothing gets forgotten.'
          : q ? `Nothing matches “${esc(state.search.trim())}”. Try a different filter, or clear the search.` : 'Try a different filter, or clear the search.'}</p>
        ${meetings.length === 0 ? '<button type="button" class="btn btn-primary" data-action="load-sample">Try the sample meeting</button>' : q ? '<button type="button" class="btn" data-action="clear-search">Clear search</button>' : ''}
        </div>
      </div>` : `
      <div class="row-list thread">
        ${list.map((m, i) => {
          const needs = m.actions.filter((a) => a.status !== 'done' && (a.needsOwner || a.needsDate)).length;
          return `<button type="button" class="row-item" data-action="open-meeting" data-id="${m.id}" style="--knot-delay:${i * 40}ms}">
            ${dateBlock(m.date)}
            <span class="row-main">
              <span class="row-title">${esc(m.title)}</span>
              <span class="row-meta num">${esc(m.speakers.join(', ') || 'No speakers')}${m.sample ? ', Sample' : ''}</span>
            </span>
            <span class="row-counts">
              <span class="row-count"><b class="num">${m.decisions.length}</b> decisions</span>
              <span class="row-count"><b class="num">${openActionCount(m)}</b> open</span>
              <span class="row-count"><b class="num">${syncedCount(m)}</b> sent</span>
              ${needs > 0 ? `<span class="pill needs">${needs} need attention</span>` : '<span class="pill">Covered</span>'}
            </span>
          </button>`;
        }).join('')}
      </div>`}
    <p class="footer-note">Meetings are stored in this browser only. Open a meeting to see its decisions, action items, and what has been sent to Jira, Notion, or Asana.</p>
  `;
  $('#search').addEventListener('input', (e) => {
    const start = e.target.selectionStart;
    const end = e.target.selectionEnd;
    state.search = e.target.value;
    renderMeetings();
    const s = $('#search');
    s.focus();
    s.setSelectionRange(start, end);
  });
}

// ---------- meeting detail ----------

function syncPill(dest, s) {
  if (!s || s.state === 'none') return `<button type="button" class="sync-btn" data-action="sync" data-dest="${dest}">Send to ${DESTINATIONS[dest].name}</button>`;
  if (s.state === 'ready') return `<button type="button" class="sync-btn" data-action="sync" data-dest="${dest}">Ready to send: ${DESTINATIONS[dest].name}</button>`;
  if (s.state === 'synced') return `<button type="button" class="sync-btn synced" data-action="sync" data-dest="${dest}">Saved: ${esc(s.id || DESTINATIONS[dest].name)}</button>`;
  return `<button type="button" class="sync-btn failed" data-action="sync" data-dest="${dest}">Failed: ${DESTINATIONS[dest].name}</button>`;
}

function actionRow(m, a, index = 0) {
  const needs = a.needsOwner || a.needsDate;
  const ownerOptions = ['<option value="">No owner yet</option>', ...ownerChoices(m, a.owner).map((s) => `<option value="${esc(s)}" ${a.owner === s ? 'selected' : ''}>${esc(s)}</option>`)].join('');
  const payloadOpen = state.payloadOpen === `${m.id}:${a.id}`;
  return `
  <div class="action-row ${a.status === 'done' ? 'done' : ''} ${needs && a.status !== 'done' ? 'needs' : ''}" data-action-id="${a.id}" style="--knot-delay:${index * 40}ms">
    <button type="button" class="check ${a.status === 'done' ? 'on' : ''}" data-action="toggle-action" data-meeting="${m.id}" data-id="${a.id}" aria-label="Mark ${a.status === 'done' ? 'open' : 'done'}">
      ${a.status === 'done' ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>' : ''}
    </button>
    <div class="action-body">
      <div class="action-task${a.id === state.justToggled ? ' draw' : ''}">${esc(a.task)}</div>
      <div class="action-meta">
        <span class="owner-chip ${a.owner ? '' : 'needs'}">
          <span class="avatar">${a.owner ? esc(initials(a.owner)) : '?'}</span>
          <select data-action="set-owner" data-meeting="${m.id}" data-id="${a.id}" aria-label="Owner">${ownerOptions}</select>
        </span>
        <span class="date-chip ${a.due ? '' : 'needs'}">
          <input type="date" value="${a.due || ''}" data-action="set-due" data-meeting="${m.id}" data-id="${a.id}" aria-label="Due date">
          ${a.due ? `<span class="num">${esc(a.dueLabel || a.due)}</span>` : '<span>Needs date</span>'}
        </span>
      </div>
      <div class="action-meta" style="margin-top: 8px;">
        <span class="sync-box">
          ${['jira', 'notion', 'asana'].map((d) => syncPill(d, (a.sync || {})[d])).join('')}
        </span>
        <button type="button" class="btn btn-sm" data-action="toggle-payload" data-key="${m.id}:${a.id}">${payloadOpen ? 'Hide what gets sent' : 'See what gets sent'}</button>
      </div>
      ${payloadOpen ? payloadPanel(m, a) : ''}
      <div class="action-source">Said in the meeting: “${esc(a.source)}”</div>
    </div>
  </div>`;
}

function payloadPanel(m, a) {
  const dest = state.payloadDest || 'jira';
  const tabs = ['jira', 'notion', 'asana'].map((d) =>
    `<button type="button" class="chip ${dest === d ? 'active' : ''}" data-action="payload-dest" data-value="${d}">${DESTINATIONS[d].name}</button>`).join('');
  let body = '';
  try {
    const req = buildPayload(dest, a, m, settings);
    const syncState = (a.sync || {})[dest] || { state: 'none' };
    body = `
      <p class="muted" style="font-size:13px; margin: 8px 0 0;">${esc(DESTINATIONS[dest].note)}</p>
      <pre class="payload">${esc(JSON.stringify({ method: req.method, url: req.url, headers: maskedHeaders(req.headers), body: req.body }, null, 2))}</pre>
      <div class="payload-actions">
        <button type="button" class="btn btn-sm" data-action="copy-curl" data-dest="${dest}" data-meeting="${m.id}" data-id="${a.id}">Copy as cURL</button>
        ${syncState.state === 'synced' && syncState.url ? `<a class="btn btn-sm" href="${esc(syncState.url)}" target="_blank" rel="noopener">Open ${esc(syncState.id || 'task')}</a>` : ''}
        ${syncState.state === 'failed' && syncState.detail ? `<span class="pill red">${esc(syncState.detail)}</span>` : ''}
      </div>`;
  } catch (err) {
    body = `<div class="notice error"><p>${esc(err.message)}</p></div>`;
  }
  return `<div class="payload-wrap"><div class="toolbar" style="margin: 12px 0 0;">${tabs}</div>${body}</div>`;
}

// The filed stamp for a meeting header: "Filed 20 Nov 2026".
function filedStamp(iso) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const parts = String(iso || '').split('-');
  const day = Number(parts[2]) || '';
  const month = months[(Number(parts[1]) || 1) - 1] || '';
  const year = parts[0] || '';
  return `Filed ${day} ${month} ${year}`;
}

// A meeting date in words, "20 Nov 2026", for the page heads: the
// detail sub and the attention ledger used to print the ISO date next
// to a human one, so one screen showed the same day two ways.
function humanDate(iso) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const parts = String(iso || '').split('-');
  const day = Number(parts[2]) || '';
  const month = months[(Number(parts[1]) || 1) - 1] || '';
  const year = parts[0] || '';
  return `${day} ${month} ${year}`;
}

function renderDetail(id) {
  const m = meetings.find((x) => x.id === id);
  if (!m) { location.hash = '#/meetings'; return; }
  setActiveNav('meetings');
  const needs = m.actions.filter((a) => a.status !== 'done' && (a.needsOwner || a.needsDate)).length;
  content.innerHTML = `
    <div class="page-head">
      <div>
        <h1>${esc(m.title)}</h1>
        <p class="sub num">${esc(humanDate(m.date))}, ${esc(m.speakers.join(', ') || 'No speakers')}</p>
        <span class="file-stamp">${esc(filedStamp(m.date))}</span>
      </div>
      <div class="page-actions">
        <button type="button" class="btn" data-action="export-recap" data-id="${m.id}">Export recap</button>
        <button type="button" class="btn" data-action="refine-gemini" data-id="${m.id}">Suggest more</button>
        <button type="button" class="btn btn-danger" data-action="delete-meeting" data-id="${m.id}">Delete</button>
      </div>
    </div>

    ${state.suggestions && state.suggestions.meetingId === m.id ? suggestionsPanel(m) : ''}

    <div class="stat-row">
      <div class="stat"><div class="stat-num num">${m.decisions.length}</div><div class="stat-label">Decisions</div></div>
      <div class="stat"><div class="stat-num num">${openActionCount(m)}</div><div class="stat-label">Open actions</div></div>
      <div class="stat"><div class="stat-num num">${m.actions.filter((a) => a.status === 'done').length}</div><div class="stat-label">Done</div></div>
      <div class="stat"><div class="stat-num num">${m.questions.length}</div><div class="stat-label">Open questions</div></div>
      <div class="stat"><div class="stat-num num">${syncedCount(m)}</div><div class="stat-label">Sent</div></div>
      <div class="stat ${needs > 0 ? 'attention' : ''}"><div class="stat-num num">${needs}</div><div class="stat-label">Need attention</div></div>
    </div>

    <div class="card recap">
      <h2>Recap</h2>
      <p>${esc(m.recap)}</p>
    </div>

    <div class="section">
      <div class="section-head"><h2>What needs doing</h2><span class="count num">${m.actions.length}</span></div>
      ${m.actions.length === 0 ? '<p class="muted">No actions came out of this meeting.</p>' : `<div class="ledger thread">${m.actions.map((a, i) => actionRow(m, a, i)).join('')}</div>`}
    </div>

    <div class="detail-cols">
      <div class="section">
        <div class="section-head"><h2>Decisions</h2><span class="count num">${m.decisions.length}</span></div>
        ${m.decisions.length === 0 ? '<p class="muted">No decisions were stated plainly in this meeting.</p>' : `<div class="ledger">${m.decisions.map((d) => `
          <div class="decision-item">${esc(d.text)}<div class="who">${d.speaker ? `${esc(d.speaker)}: ` : ''}“${esc(d.source)}”</div></div>`).join('')}</div>`}
      </div>

      <div class="section">
        <div class="section-head"><h2>Open questions</h2><span class="count num">${m.questions.length}</span></div>
        ${m.questions.length === 0 ? '<p class="muted">No open questions.</p>' : `<div class="ledger">${m.questions.map((q) => `
          <div class="question-item">${esc(q.text)}?<div class="who">${q.speaker ? `Asked by ${esc(q.speaker)}: ` : ''}“${esc(q.source)}”</div></div>`).join('')}</div>`}
      </div>
    </div>

    <div class="section">
      <div class="section-head"><h2>Transcript</h2><span class="count num">${m.turns.length} turns</span></div>
      <div class="transcript">
        ${m.turns.map((t) => `<div class="turn"><div class="turn-head"><span class="turn-name">${esc(t.speaker || 'Unknown')}</span>${t.time ? `<span class="turn-time">${esc(t.time)}</span>` : ''}</div>${esc(t.text)}</div>`).join('')}
      </div>
    </div>
  `;
}

function suggestionsPanel(m) {
  const s = state.suggestions;
  const rows = [];
  for (const d of s.newDecisions) rows.push(`<div class="decision-item">Decision: ${esc(d)} <button type="button" class="btn btn-sm" data-action="accept-suggestion" data-kind="decision" data-text="${esc(d)}">Add</button></div>`);
  for (const a of s.newActions) rows.push(`<div class="decision-item">Action: ${esc(a.task)}${a.owner ? `, ${esc(a.owner)}` : ', no owner'}${a.due ? `, due ${esc(a.due)}` : ', no date'} <button type="button" class="btn btn-sm" data-action="accept-suggestion" data-kind="action" data-index="${s.newActions.indexOf(a)}">Add</button></div>`);
  for (const q of s.newQuestions) rows.push(`<div class="decision-item">Question: ${esc(q)} <button type="button" class="btn btn-sm" data-action="accept-suggestion" data-kind="question" data-text="${esc(q)}">Add</button></div>`);
  return `
    <div class="notice">
      <p><b>More suggestions.</b> A second pass over the transcript found these. Each one is checked against the people in the meeting. Anything with a made-up owner was dropped. Add only the ones you want.</p>
      ${rows.length === 0 ? '<p>Nothing new. The second pass agreed with what is already here.</p>' : rows.join('')}
      <div class="payload-actions"><button type="button" class="btn btn-sm" data-action="dismiss-suggestions">Dismiss</button></div>
    </div>`;
}

// ---------- new meeting ----------

function renderNew() {
  setActiveNav('new');
  const method = state.newMethod;
  content.innerHTML = `
    <div class="page-head">
      <div>
        <h1>New meeting</h1>
        <p class="sub">Get the meeting in, then FollowThrough pulls out what was decided and what needs doing.</p>
      </div>
    </div>

    <div class="method-list">
      <button type="button" class="method ${method === 'paste' ? 'selected' : ''}" data-action="set-method" data-value="paste">
        <span class="method-num" aria-hidden="true">1</span>
        <span class="method-body">
          <h3>Paste a transcript</h3>
          <p>Copy the transcript from Zoom, Meet, Teams, or your notes app. Lines like “Priya: …” are read as turns.</p>
        </span>
        <span class="method-tag">Fastest</span>
      </button>
      <button type="button" class="method ${method === 'audio' ? 'selected' : ''}" data-action="set-method" data-value="audio">
        <span class="method-num" aria-hidden="true">2</span>
        <span class="method-body">
          <h3>Upload audio or a file</h3>
          <p>Drop a recording, a .vtt/.srt caption file, or a .txt transcript. Dictate live with the microphone when the browser supports it.</p>
        </span>
        <span class="method-tag">Recording</span>
      </button>
      <button type="button" class="method ${method === 'join' ? 'selected' : ''}" data-action="set-method" data-value="join">
        <span class="method-num" aria-hidden="true">3</span>
        <span class="method-body">
          <h3>Join a call</h3>
          <p>Ask the bot to join a Zoom, Meet, or Teams call. It needs a bot token. This page says exactly where it goes.</p>
        </span>
        <span class="method-tag">Needs a token</span>
      </button>
    </div>

    ${method === 'join' ? joinPanel() : `
    <div class="card">
      <div class="form-grid">
        <div class="field">
          <label for="mtitle">Meeting title</label>
          <input class="input" id="mtitle" type="text" placeholder="e.g. Weekly product standup" value="${esc(state.newTitle || '')}">
        </div>
        <div class="field">
          <label for="mdate">Meeting date</label>
          <input class="input" id="mdate" type="date" value="${esc(state.newDate || new Date().toISOString().slice(0, 10))}">
          <div class="hint">Dates like “by Friday” are resolved against this day.</div>
        </div>
      </div>
      ${method === 'audio' ? `
        <div class="field">
          <label for="mfile">Recording or transcript file</label>
          <input class="input" id="mfile" type="file" accept="audio/*,.vtt,.srt,.txt,.md">
          <div class="hint" id="file-note">A .vtt, .srt, or .txt file is read as a transcript. An audio file shows its length here. The browser cannot transcribe a file on its own, so use dictation below, or paste the transcript.</div>
        </div>
        <div class="field">
          <button type="button" class="btn" id="dictate-btn">Dictate with live mic</button>
          <span class="hint" id="dictate-note" style="display:inline; margin-left:8px;">Speak, and the words land in the transcript box.</span>
        </div>` : ''}
      <div class="field">
        <label for="mtranscript">Transcript</label>
        <textarea class="textarea" id="mtranscript" placeholder="Priya 09:02: Morning, everyone. …">${esc(state.newTranscript || '')}</textarea>
      </div>
      <div class="toolbar" style="margin-bottom:0;">
        <button type="button" class="btn btn-primary" data-action="extract">Find decisions and actions</button>
        <button type="button" class="btn" data-action="load-sample">Try the sample meeting instead</button>
      </div>
    </div>`}

    ${state.preview ? previewPanel() : ''}
  `;
  wireNew();
}

function joinPanel() {
  const providers = ['Zoom', 'Google Meet', 'Microsoft Teams'];
  const saved = settings.joinRequests || [];
  return `
    <div class="card">
      <h2>Join a call</h2>
      <p class="card-sub">A meeting bot cannot join from this page alone. It needs a server and a bot token. Save the request here, and the exact request a bot service needs is shown below. Nothing is joined until a token is on file.</p>
      <div class="form-grid">
        <div class="field">
          <label for="jprovider">Call provider</label>
          <select class="select" id="jprovider">${providers.map((p) => `<option>${p}</option>`).join('')}</select>
        </div>
        <div class="field">
          <label for="jurl">Meeting link</label>
          <input class="input" id="jurl" type="url" placeholder="https://zoom.us/j/… or https://meet.google.com/…">
        </div>
      </div>
      <div class="field">
        <label for="jtoken">Bot token (from your bot provider, e.g. Recall.ai)</label>
        <input class="input" id="jtoken" type="password" placeholder="Paste the token here. It stays in this browser" value="${esc(latestJoinToken(saved))}">
        <div class="hint">No token, no join. FollowThrough will not pretend otherwise. With a token, the request below is what a bot service sends to join the call and return a transcript.</div>
      </div>
      <button type="button" class="btn btn-primary" data-action="save-join">Save join request</button>
    </div>
    <div class="card">
      <h2>What a bot service needs</h2>
      <p class="card-sub">This is the request, shown exactly as it would be sent. The token field is filled in only when you paste one above.</p>
      <pre class="payload">${esc(JSON.stringify({
        meeting_url: '<paste the meeting link>',
        bot_name: 'FollowThrough',
        transcription: { provider: 'deepgram', language: 'en' },
        recording: { enabled: true },
        webhook_url: '<your server, to receive the transcript>',
      }, null, 2))}</pre>
    </div>
    ${saved.length > 0 ? `
    <div class="card">
      <h2>Saved join requests</h2>
      ${saved.map((r) => `
        <div class="decision-item">
          <b>${esc(r.provider)}</b> ${esc(r.url)}
          <div class="who">${esc(describeJoinRequest(r))} Saved ${esc(r.createdAt.slice(0, 10))}.</div>
        </div>`).join('')}
    </div>` : ''}`;
}

function previewPanel() {
  const p = state.preview;
  const needs = p.actions.filter((a) => a.needsOwner || a.needsDate).length;
  return `
    <div class="card">
      <h2>What came out of it</h2>
      <p class="card-sub">${esc(p.recap)}</p>
      <dl class="kv">
        <dt>Decisions</dt><dd class="num">${p.decisions.length}</dd>
        <dt>What needs doing</dt><dd class="num">${p.actions.length}${needs > 0 ? ` (${needs} need an owner or a date)` : ''}</dd>
        <dt>Open questions</dt><dd class="num">${p.questions.length}</dd>
      </dl>
      <div class="payload-actions">
        <button type="button" class="btn btn-primary" data-action="save-meeting">Save this meeting</button>
        <button type="button" class="btn" data-action="discard-preview">Discard</button>
      </div>
    </div>`;
}

function wireNew() {
  const file = $('#mfile');
  if (file) file.addEventListener('change', handleFileUpload);
  const dictateBtn = $('#dictate-btn');
  if (dictateBtn) {
    // One toggle handler with explicit listening state: the button
    // starts dictation on the first press and stops the same session
    // on the next, instead of stacking a new session per press.
    const note = $('#dictate-note');
    const box = $('#mtranscript');
    const dictation = createDictation({
      recognitionClass: window.SpeechRecognition || window.webkitSpeechRecognition || null,
      onNote: (msg) => { note.textContent = msg; },
      baseText: () => box.value,
      onText: (text) => { box.value = text; state.newTranscript = text; },
      onEnd: () => { state.newTranscript = box.value; dictateBtn.classList.remove('recording'); },
    });
    dictateBtn.addEventListener('click', () => {
      dictation.toggle();
      dictateBtn.classList.toggle('recording', dictation.isListening());
    });
  }
}

async function handleFileUpload(e) {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  const note = $('#file-note');
  const box = $('#mtranscript');
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  if (['vtt', 'srt', 'txt', 'md'].includes(ext)) {
    const text = await f.text();
    box.value = ext === 'vtt' || ext === 'srt' ? parseCaptions(text) : text;
    state.newTranscript = box.value;
    note.textContent = `Read ${f.name} as a transcript (${box.value.split('\n').filter(Boolean).length} lines). Check the speaker names before you continue.`;
    toast('Transcript file loaded');
    return;
  }
  if (f.type.startsWith('audio/') || ['mp3', 'm4a', 'wav', 'ogg', 'webm'].includes(ext)) {
    const url = URL.createObjectURL(f);
    const audio = new Audio(url);
    wireAudioElement(audio, url, f.name, (msg) => { note.textContent = msg; }, (u) => URL.revokeObjectURL(u));
    return;
  }
  note.textContent = `Could not use ${f.name}. Upload a .vtt, .srt, .txt transcript, or an audio file.`;
}

// ---------- needs attention ----------

function renderAttention() {
  setActiveNav('attention');
  const items = attentionItems();
  content.innerHTML = `
    <div class="page-head">
      <div>
        <h1>Needs attention</h1>
        <p class="sub">Every action item with no owner or no date, across all meetings. This is the “nothing forgotten” list. Clear it and every action has someone and a day.</p>
      </div>
    </div>
    ${items.length === 0 ? `
      <div class="empty">
        ${emptyScene()}
        <div class="empty-copy">
        <div class="margin-note">all caught up</div>
        <h3>${riseWords('Nothing needs attention')}</h3>
        <p>Every open action has an owner and a due date. New meetings land here when something is missing.</p>
        <a class="btn btn-primary" href="#/meetings">Back to meetings</a>
        </div>
      </div>` : `<div class="ledger thread">${items.map(({ meeting: m, action: a }, i) => `
      <div class="ledger-item" style="--knot-delay:${i * 40}ms">
        <h3>${esc(a.task)}</h3>
        <p class="card-sub">${esc(m.title)}, ${esc(humanDate(m.date))}, “${esc(a.source)}”</p>
        <div class="action-meta">
          <span class="owner-chip ${a.owner ? '' : 'needs'}">
            <span class="avatar">${a.owner ? esc(initials(a.owner)) : '?'}</span>
            <select data-action="set-owner" data-meeting="${m.id}" data-id="${a.id}" aria-label="Owner">
              <option value="">No owner yet</option>
              ${ownerChoices(m, a.owner).map((s) => `<option value="${esc(s)}" ${a.owner === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
            </select>
          </span>
          <span class="date-chip ${a.due ? '' : 'needs'}">
            <input type="date" value="${a.due || ''}" data-action="set-due" data-meeting="${m.id}" data-id="${a.id}" aria-label="Due date">
            ${a.due ? `<span class="num">${esc(a.dueLabel || a.due)}</span>` : '<span>Needs date</span>'}
          </span>
          <a class="btn btn-sm" href="#/meeting/${m.id}">Open meeting</a>
        </div>
      </div>`).join('')}</div>`}
  `;
}

// ---------- settings ----------

function renderSettings() {
  setActiveNav('settings');
  const s = settings;
  content.innerHTML = `
    <div class="page-head">
      <div>
        <h1>Settings</h1>
        <p class="sub">Tokens and IDs stay in this browser only. Nothing here is sent anywhere except the destination you choose, when you press send.</p>
      </div>
    </div>

    <div class="toggle-row">
      <div class="toggle-label">
        <b>Demo mode</b>
        <span>On: pressing send shows the exact request that would be sent and marks the task “ready to send”. Nothing leaves the page. Off: pressing send really sends it, when the details are on file.</span>
      </div>
      <button type="button" class="switch ${s.demoMode ? 'on' : ''}" data-action="toggle-demo" aria-label="Demo mode"></button>
    </div>

    <div class="card dest-card">
      <div class="dest-head"><h3>Jira</h3><span class="pill">${DESTINATIONS.jira.hasToken(s) ? 'Details on file' : 'Not set'}</span></div>
      <p class="card-sub">Create issues in a Jira Cloud project. Needs an API token (Atlassian account → Security → API tokens) and the project key.</p>
      <div class="notice"><p>${esc(DESTINATIONS.jira.note)}</p></div>
      <div class="form-grid">
        <div class="field"><label for="jira-site">Site URL</label><input class="input" id="jira-site" data-setting="jira.site" type="url" placeholder="https://your-team.atlassian.net" value="${esc(s.jira.site)}"></div>
        <div class="field"><label for="jira-email">Account email</label><input class="input" id="jira-email" data-setting="jira.email" type="email" placeholder="you@company.com" value="${esc(s.jira.email)}"></div>
        <div class="field"><label for="jira-token">API token</label><input class="input" id="jira-token" data-setting="jira.token" type="password" value="${esc(s.jira.token)}"></div>
        <div class="field"><label for="jira-project">Project key</label><input class="input" id="jira-project" data-setting="jira.projectKey" type="text" placeholder="PROJ" value="${esc(s.jira.projectKey)}"></div>
      </div>
      <div class="field"><label for="jira-map">Assignee map: owner name to Jira account ID (one per line, “Priya: 557058:abc”)</label>
        <textarea class="textarea" id="jira-map" style="min-height:64px" data-setting-map="jira">${esc(Object.entries(s.jira.assigneeMap || {}).map(([k, v]) => `${k}: ${v}`).join('\n'))}</textarea>
        <div class="hint">Without a mapping, issues are created unassigned. FollowThrough never guesses an account ID.</div>
      </div>
      <button type="button" class="btn" data-action="test-dest" data-dest="jira">Test connection</button>
      <span class="muted" role="status" id="test-jira" style="font-size:13px; margin-left:8px;"></span>
    </div>

    <div class="card dest-card">
      <div class="dest-head"><h3>Notion</h3><span class="pill">${DESTINATIONS.notion.hasToken(s) ? 'Details on file' : 'Not set'}</span></div>
      <p class="card-sub">Create pages in a Notion database. Needs an internal integration token and the database ID, with the integration invited to the database.</p>
      <div class="notice"><p>${esc(DESTINATIONS.notion.note)}</p></div>
      <div class="form-grid">
        <div class="field"><label for="notion-token">Integration token</label><input class="input" id="notion-token" data-setting="notion.token" type="password" value="${esc(s.notion.token)}"></div>
        <div class="field"><label for="notion-db">Database ID</label><input class="input" id="notion-db" data-setting="notion.databaseId" type="text" placeholder="32 hex characters from the database URL" value="${esc(s.notion.databaseId)}"></div>
        <div class="field"><label for="notion-title">Title property</label><input class="input" id="notion-title" data-setting="notion.titleProp" type="text" value="${esc(s.notion.titleProp)}"></div>
        <div class="field"><label for="notion-status">Status property</label><input class="input" id="notion-status" data-setting="notion.statusProp" type="text" value="${esc(s.notion.statusProp)}"></div>
        <div class="field"><label for="notion-status-value">Status value</label><input class="input" id="notion-status-value" data-setting="notion.statusValue" type="text" value="${esc(s.notion.statusValue || 'Not started')}"></div>
        <div class="field"><label for="notion-date">Due date property</label><input class="input" id="notion-date" data-setting="notion.dateProp" type="text" value="${esc(s.notion.dateProp)}"></div>
        <div class="field"><label for="notion-owner">Owner property (text)</label><input class="input" id="notion-owner" data-setting="notion.ownerProp" type="text" value="${esc(s.notion.ownerProp)}"></div>
      </div>
      <div class="hint" style="margin-bottom:12px;">Notion rejects the create when the database has no status option with exactly the value above. Set it to an option your database actually has.</div>
      <button type="button" class="btn" data-action="test-dest" data-dest="notion">Test connection</button>
      <span class="muted" role="status" id="test-notion" style="font-size:13px; margin-left:8px;"></span>
    </div>

    <div class="card dest-card">
      <div class="dest-head"><h3>Asana</h3><span class="pill">${DESTINATIONS.asana.hasToken(s) ? 'Details on file' : 'Not set'}</span></div>
      <p class="card-sub">Create tasks in an Asana project. Needs a personal access token and the project ID.</p>
      <div class="notice"><p>${esc(DESTINATIONS.asana.note)}</p></div>
      <div class="form-grid">
        <div class="field"><label for="asana-token">Personal access token</label><input class="input" id="asana-token" data-setting="asana.token" type="password" value="${esc(s.asana.token)}"></div>
        <div class="field"><label for="asana-project">Project ID</label><input class="input" id="asana-project" data-setting="asana.projectGid" type="text" placeholder="e.g. 1203456789012345" value="${esc(s.asana.projectGid)}"></div>
      </div>
      <div class="field"><label for="asana-map">Assignee map: owner name to Asana user ID (one per line, “Priya: 12345”)</label>
        <textarea class="textarea" id="asana-map" style="min-height:64px" data-setting-map="asana">${esc(Object.entries(s.asana.assigneeMap || {}).map(([k, v]) => `${k}: ${v}`).join('\n'))}</textarea>
        <div class="hint">Without a mapping, tasks are created unassigned.</div>
      </div>
      <button type="button" class="btn" data-action="test-dest" data-dest="asana">Test connection</button>
      <span class="muted" role="status" id="test-asana" style="font-size:13px; margin-left:8px;"></span>
    </div>

    <div class="card">
      <h2>Gemini (optional)</h2>
      <p class="card-sub">A second pass over the transcript that suggests anything missed the first time. Suggestions are checked against the people in the meeting before they are shown.</p>
      <div class="field">
        <label for="gemini-key">Gemini API key</label>
        <input class="input" id="gemini-key" data-setting="geminiKey" type="password" value="${esc(s.geminiKey)}">
        <div class="hint">From Google AI Studio. The key stays in this browser and is only used when you press “Suggest more”.</div>
      </div>
    </div>

    <div class="card">
      <h2>Your data</h2>
      <p class="card-sub">Meetings and settings live in this browser's local storage.</p>
      <div class="toolbar" style="margin-bottom:0;">
        <button type="button" class="btn" data-action="export-data">Export everything (.json)</button>
        <label class="btn" for="import-file" style="cursor:pointer;">Import a backup</label>
        <input id="import-file" type="file" accept=".json" style="display:none">
        <button type="button" class="btn btn-danger" data-action="clear-data">Delete all meetings</button>
      </div>
    </div>

    <details class="help">
      <summary>Why do Jira and Notion need a cURL or a proxy?</summary>
      <p>Browsers block cross-site requests unless the other site explicitly allows them. Jira Cloud and Notion do not send that permission, so the call never leaves the page. This is the browser protecting your token, not a bug in FollowThrough. The request FollowThrough builds is exact, so the copied cURL creates the same task from a terminal. Asana's data API does answer browser calls, so with a personal access token it can create tasks directly from this page.</p>
    </details>
    <details class="help">
      <summary>How do I join a real call?</summary>
      <p>Joining needs a bot that sits in the call and records it. A service like Recall.ai runs that bot on its own servers. Paste its token on the New meeting page, save the join request, and the request is ready for the bot service. FollowThrough itself never joins a call from this page.</p>
    </details>
  `;
  wireSettings();
}

function wireSettings() {
  document.querySelectorAll('[data-setting]').forEach((el) => {
    el.addEventListener('change', () => {
      const [group, key] = el.dataset.setting.split('.');
      if (key) settings[group][key] = el.value.trim();
      else settings[group] = el.value;
      persist();
      renderDestList();
    });
  });
  document.querySelectorAll('[data-setting-map]').forEach((el) => {
    el.addEventListener('change', () => {
      const group = el.dataset.settingMap;
      const map = {};
      for (const line of el.value.split('\n')) {
        const m = line.match(/^([^:]+):\s*(.+)$/);
        if (m) map[m[1].trim()] = m[2].trim();
      }
      settings[group].assigneeMap = map;
      persist();
      toast('Assignee map saved');
    });
  });
  const imp = $('#import-file');
  if (imp) imp.addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try {
      const { meetings: m, settings: s } = importData(await f.text());
      meetings = m;
      settings = { ...settings, ...s };
      persist();
      toast('Backup imported');
      renderSettings();
    } catch (err) {
      toast(err.message);
    }
  });
}

// ---------- actions ----------

function findAction(meetingId, actionId) {
  const m = meetings.find((x) => x.id === meetingId);
  const a = m && m.actions.find((x) => x.id === actionId);
  return { m, a };
}

async function handleSync(btn, dest) {
  const row = btn.closest('[data-action-id]');
  const actionId = row?.dataset.actionId;
  const meetingId = (location.hash.split('/')[2]) || null;
  const { m, a } = findAction(meetingId, actionId);
  if (!m || !a) return;
  // A meeting loaded from an old or damaged backup may carry an
  // action with no sync object; give it one instead of throwing.
  if (!a.sync || typeof a.sync !== 'object') {
    a.sync = { jira: { state: 'none' }, notion: { state: 'none' }, asana: { state: 'none' } };
  }
  if ((a.sync[dest] || {}).state === 'synced') {
    if (!confirm('This task is already saved. Send it again as a new task?')) return;
  }
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> Sending…';
  const result = await createTask(dest, a, m, settings);
  a.sync[dest] = result.demo
    ? { state: 'ready', detail: 'Demo mode. Nothing sent. The request is shown below.' }
    : result.ok
      ? { state: 'synced', id: result.id, url: result.url }
      : { state: 'failed', detail: result.detail };
  if (result.demo) state.payloadOpen = `${m.id}:${a.id}`;
  state.payloadDest = dest;
  persist();
  renderDetail(m.id);
  // The changed status fades in quietly instead of jumping.
  document.querySelector(`[data-action-id="${a.id}"] .sync-btn[data-dest="${dest}"]`)?.classList.add('status-in');
  toast(result.demo ? 'Ready to send. See the exact request below.' : result.ok ? `Created in ${DESTINATIONS[dest].name}${result.id ? ` (${result.id})` : ''}.` : `Could not create it: ${result.detail}`);
}

function download(filename, text, type = 'text/plain') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function recapMarkdown(m) {
  const lines = [`# ${m.title}`, '', `Date: ${m.date}`, `People: ${m.speakers.join(', ')}`, '', m.recap, '', '## Decisions', ''];
  for (const d of m.decisions) lines.push(`- ${d.text}`);
  lines.push('', '## What needs doing', '');
  for (const a of m.actions) {
    lines.push(`- [${a.status === 'done' ? 'x' : ' '}] ${a.task} - ${a.owner || 'no owner'}${a.due ? `, due ${a.due}` : ', no date'}`);
  }
  lines.push('', '## Open questions', '');
  for (const q of m.questions) lines.push(`- ${q.text}?`);
  lines.push('', '---', '', 'Made with FollowThrough.');
  return lines.join('\n');
}

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;

  if (action === 'filter') { state.filter = el.dataset.value; renderMeetings(); }
  if (action === 'clear-search') { state.search = ''; renderMeetings(); }
  if (action === 'open-meeting') { location.hash = `#/meeting/${el.dataset.id}`; }
  if (action === 'load-sample') {
    seedSample();
    const sample = meetings.find((m) => m.sample);
    location.hash = `#/meeting/${sample.id}`;
    toast('Sample meeting loaded');
  }
  if (action === 'set-method') { state.newMethod = el.dataset.value; state.preview = null; renderNew(); }
  if (action === 'extract') {
    const title = $('#mtitle').value;
    const date = $('#mdate').value || new Date().toISOString().slice(0, 10);
    const text = $('#mtranscript').value.trim();
    state.newTitle = title;
    state.newDate = date;
    state.newTranscript = text;
    if (!text) { toast('Paste a transcript first.'); return; }
    const parsed = parseTranscript(text);
    const extracted = extractMeeting(parsed, date);
    state.preview = { ...extracted, recap: buildRecap(extracted), title, date, text, speakers: parsed.speakers, turns: parsed.turns };
    renderNew();
    document.querySelector('.card:last-of-type')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  if (action === 'discard-preview') { state.preview = null; renderNew(); }
  if (action === 'save-meeting') {
    const p = state.preview;
    if (!p) return;
    const m = buildMeeting(p.title, p.date, p.text);
    meetings.unshift(m);
    state.preview = null;
    state.newTitle = '';
    state.newTranscript = '';
    persist();
    location.hash = `#/meeting/${m.id}`;
    toast('Meeting saved');
  }
  if (action === 'save-join') {
    const provider = $('#jprovider').value;
    const url = $('#jurl').value.trim();
    const token = $('#jtoken').value.trim();
    if (!url) { toast('Paste the meeting link first.'); return; }
    settings.joinRequests = settings.joinRequests || [];
    const request = buildJoinRequest({ provider, url, token });
    settings.joinRequests.unshift(request);
    persist();
    toast(request.hasToken ? 'Join request saved with a token on file.' : 'Join request saved. It waits for a bot token.');
    renderNew();
  }
  if (action === 'toggle-action') {
    const { m, a } = findAction(el.dataset.meeting, el.dataset.id);
    if (!m || !a) return;
    a.status = a.status === 'done' ? 'open' : 'done';
    persist();
    // The strike draws only on the tap that checks it off, not on
    // every re-render of a row that was already done.
    state.justToggled = a.status === 'done' ? a.id : null;
    if (location.hash.startsWith('#/meeting/')) renderDetail(m.id);
    else renderAttention();
    state.justToggled = null;
  }
  if (action === 'toggle-payload') {
    const key = el.dataset.key;
    state.payloadOpen = state.payloadOpen === key ? null : key;
    const id = location.hash.split('/')[2];
    renderDetail(id);
  }
  if (action === 'payload-dest') { state.payloadDest = el.dataset.value; const id = location.hash.split('/')[2]; renderDetail(id); }
  if (action === 'sync') { await handleSync(el, el.dataset.dest); }
  if (action === 'copy-curl') {
    const { m, a } = findAction(el.dataset.meeting, el.dataset.id);
    if (!m || !a) return;
    const req = buildPayload(el.dataset.dest, a, m, settings);
    const copied = await copyText(buildCurl(req), (text) => navigator.clipboard.writeText(text));
    toast(copied
      ? 'cURL copied. It contains your token, so do not share it.'
      : 'Could not copy the cURL. The browser blocked clipboard access. Open the request and copy it by hand.');
  }
  if (action === 'export-recap') {
    const m = meetings.find((x) => x.id === el.dataset.id);
    if (m) download(`${m.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-recap.md`, recapMarkdown(m), 'text/markdown');
  }
  if (action === 'delete-meeting') {
    const m = meetings.find((x) => x.id === el.dataset.id);
    if (m && confirm(`Delete “${m.title}” and its ${m.actions.length} actions?`)) {
      meetings = meetings.filter((x) => x.id !== m.id);
      persist();
      location.hash = '#/meetings';
      toast('Meeting deleted');
    }
  }
  if (action === 'refine-gemini') {
    const m = meetings.find((x) => x.id === el.dataset.id);
    if (!m) return;
    el.disabled = true;
    el.textContent = 'Looking again…';
    const res = await enhanceWithGemini(m.transcript, null, m.speakers, settings.geminiKey);
    if (!res.ok) { toast(res.detail); renderDetail(m.id); return; }
    const seenD = new Set(m.decisions.map((d) => d.text.toLowerCase()));
    const seenA = new Set(m.actions.map((a) => a.task.toLowerCase()));
    const seenQ = new Set(m.questions.map((q) => q.text.toLowerCase()));
    state.suggestions = {
      meetingId: m.id,
      newDecisions: res.decisions.filter((d) => !seenD.has(d.toLowerCase())),
      newActions: res.actions.filter((a) => !seenA.has(a.task.toLowerCase())),
      newQuestions: res.questions.filter((q) => !seenQ.has(q.toLowerCase())),
    };
    renderDetail(m.id);
  }
  if (action === 'accept-suggestion') {
    const m = meetings.find((x) => x.id === state.suggestions.meetingId);
    if (!m) return;
    const kind = el.dataset.kind;
    if (kind === 'decision') m.decisions.push({ text: el.dataset.text, speaker: null, source: 'Suggested in a second pass' });
    if (kind === 'question') m.questions.push({ text: el.dataset.text, speaker: null, source: 'Suggested in a second pass' });
    if (kind === 'action') {
      const s = state.suggestions.newActions[Number(el.dataset.index)];
      if (s) m.actions.push(buildAcceptedAction(s, uid()));
    }
    m.recap = buildRecap({ decisions: m.decisions, actions: m.actions, questions: m.questions });
    state.suggestions = null;
    persist();
    renderDetail(m.id);
    toast('Added');
  }
  if (action === 'dismiss-suggestions') { state.suggestions = null; const id = location.hash.split('/')[2]; renderDetail(id); }
  if (action === 'toggle-demo') { settings.demoMode = !settings.demoMode; persist(); renderSettings(); toast(settings.demoMode ? 'Demo mode on. Nothing is sent.' : 'Demo mode off. Syncing attempts the real call.'); }
  if (action === 'test-dest') {
    const dest = el.dataset.dest;
    const out = $(`#test-${dest}`);
    out.textContent = 'Checking…';
    const res = await testConnection(dest, settings);
    out.textContent = res.ok ? res.detail : res.detail;
    out.style.color = res.ok ? 'var(--accent)' : 'var(--red)';
    renderDestList();
  }
  if (action === 'export-data') download('followthrough-backup.json', exportData(meetings, settings), 'application/json');
  if (action === 'clear-data') {
    if (confirm('Delete all meetings? Settings and tokens stay.')) {
      meetings = [];
      persist();
      location.hash = '#/meetings';
      toast('All meetings deleted');
    }
  }
});

document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-action="set-owner"], [data-action="set-due"]');
  if (!el) return;
  const { m, a } = findAction(el.dataset.meeting, el.dataset.id);
  if (!m || !a) return;
  if (el.dataset.action === 'set-owner') {
    a.owner = el.value || null;
    a.needsOwner = !a.owner;
  } else {
    a.due = el.value || null;
    a.needsDate = !a.due;
    if (a.due) {
      const d = new Date(`${a.due}T00:00:00Z`);
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      a.dueLabel = `${days[d.getUTCDay()]} ${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
    } else a.dueLabel = null;
  }
  m.recap = buildRecap({ decisions: m.decisions, actions: m.actions, questions: m.questions });
  persist();
  if (location.hash.startsWith('#/meeting/')) renderDetail(m.id);
  else renderAttention();
});

// ---------- boot ----------

if (params.has('demo')) seedSample();
window.addEventListener('hashchange', route);
// The skeleton in index.html paints first; the real page replaces
// it on the next frame, so the loading state is seen, not skipped.
requestAnimationFrame(() => route());

if (params.has('layoutcheck')) {
  const measureLayout = () => {
    const vw = document.documentElement.clientWidth;
    const offenders = [];
    document.querySelectorAll('body *').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.right > vw + 1 || r.left < -1)) {
        offenders.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} right=${Math.round(r.right)}`);
      }
    });
    const report = { vw, overflow: document.documentElement.scrollWidth > vw + 1, offenders: offenders.slice(0, 10) };
    const node = document.getElementById('layout-check');
    if (node) node.textContent = JSON.stringify(report);
  };
  // Re-measure after every render: hash changes do not reload the page,
  // so a boot-only measurement would go stale.
  const scheduleMeasure = () => requestAnimationFrame(() => setTimeout(measureLayout, 600));
  window.addEventListener('hashchange', scheduleMeasure);
  scheduleMeasure();
}
