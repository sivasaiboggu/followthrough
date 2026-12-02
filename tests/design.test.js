// Design regression tests for the wave 4 notebook redesign.
// The token test fails on the wave 2 base: styles.css used
// var(--green-50) and var(--amber-50), neither of which was defined
// in :root, so the recap tint and the needs-attention row tint silently
// rendered as nothing. Every var() used must resolve to a token.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url)) + '/..';
const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const app = fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const fontsCss = fs.readFileSync(path.join(ROOT, 'fonts/caveat.css'), 'utf8');

test('every var(--…) used in styles.css is defined in :root', () => {
  const rootBlock = css.match(/:root\s*\{([^}]*)\}/s);
  assert.ok(rootBlock, 'no :root block in styles.css');
  const defined = new Set([...rootBlock[1].matchAll(/--([\w-]+)\s*:/g)].map((m) => m[1]));
  const used = new Set([...css.matchAll(/var\(--([\w-]+)/g)].map((m) => m[1]));
  for (const name of used) {
    assert.ok(defined.has(name), `var(--${name}) is used but never defined in :root`);
  }
});

test('no transition: all, and no keyframe animates width, height, top or left', () => {
  assert.doesNotMatch(css, /transition\s*:\s*all\b/);
  const keyframes = [...css.matchAll(/@keyframes\s+[\w-]+\s*\{([\s\S]*?)\n\}/g)].map((m) => m[1]);
  assert.ok(keyframes.length > 0, 'no @keyframes found, the motion plan is missing');
  for (const body of keyframes) {
    assert.doesNotMatch(body, /(^|[\s;])(width|height|top|left)\s*:/);
  }
});

test('prefers-reduced-motion switches motion off', () => {
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /transition-duration:\s*0\.01ms/);
});

test('rework identity hooks exist: top bar, page rule, thread spine, strike draw, filed stamp', () => {
  for (const hook of ['.topbar', '.page-head', '.row-list.thread', '.row-list.thread.draw-in::before', '.ledger.thread', '.ledger.thread.draw-in::before', '.action-task.draw::after', '.file-stamp', '.card.recap', '.skeleton', '.detail-cols', '.method-list', '.empty-copy', '.app-foot', '.dest-chip']) {
    assert.ok(css.includes(hook), `missing ${hook} in styles.css`);
  }
  assert.ok(html.includes('class="skeleton"'), 'no skeleton markup in index.html');
  assert.ok(html.includes('<header class="topbar">'), 'no top bar in index.html');
  assert.ok(html.includes('class="app-foot"'), 'no app footer in index.html');
  // The sidebar and the margin line are gone: the desk is a top bar
  // now, and the page head carries the red rule instead.
  assert.ok(!html.includes('<aside'), 'sidebar markup is still in index.html');
  assert.ok(!html.includes('sidebar-foot'), 'sidebar footer is still in index.html');
  assert.doesNotMatch(css, /\.content::before/);
  assert.doesNotMatch(css, /\.sidebar/);
  assert.doesNotMatch(css, /\.nav-label/);
  assert.doesNotMatch(css, /\.dest-row/);
  assert.doesNotMatch(css, /\.method-grid/);
  assert.doesNotMatch(css, /\.detail-rail/);
});

test('palette is the brief palette: manila paper, dark ink, one red thread', () => {
  const rootBlock = css.match(/:root\s*\{([^}]*)\}/s)[1];
  for (const [token, value] of [['--paper', '#F5EFE3'], ['--ink', '#2A2620'], ['--accent', '#A83226'], ['--muted', '#6E675A'], ['--line', '#E0D6BE']]) {
    assert.ok(new RegExp(`${token}:\\s*${value}`, 'i').test(rootBlock), `${token} is not ${value} in :root`);
  }
  // No violet or indigo anywhere in the stylesheet: no violet or
  // indigo words, and none of the common violet/indigo hex values.
  assert.doesNotMatch(css, /violet|indigo|purple/i);
  for (const hex of ['#6366F1', '#8B5CF6', '#7C3AED', '#4F46E5', '#A78BFA', '#818CF8', '#6D28D9', '#5B21B6', '#4338CA', '#3730A3', '#EEF2FF', '#EDE9FE', '#DDD6FE']) {
    assert.ok(!css.toUpperCase().includes(hex), `violet/indigo hex ${hex} in styles.css`);
  }
  // No amber left: needs-attention is the red thread now.
  assert.doesNotMatch(css, /--amber|amber/);
  assert.doesNotMatch(app, /pill amber/);
});

test('type system: Courier Prime for the interface, Caveat only for handwritten margin notes', () => {
  assert.match(css, /--font:\s*'Courier Prime'/);
  assert.match(html, /family=Courier\+Prime/);
  assert.match(html, /media="print" onload="this\.media='all'"/);
  // The script face is bundled locally in fonts/caveat.css, not
  // fetched from Google Fonts, so the real Caveat renders with no
  // network instead of the system cursive fallback.
  assert.match(html, /href="fonts\/caveat\.css"/);
  assert.doesNotMatch(html, /family=Caveat/);
  assert.match(fontsCss, /@font-face\s*\{[^}]*font-family: 'Caveat'/);
  assert.match(fontsCss, /font-weight: 600/);
  assert.match(fontsCss, /data:font\/woff2;base64,/);
  assert.match(css, /--script:\s*'Caveat', cursive/);
  assert.equal(css.match(/Caveat/g).length, 1, 'Caveat must appear once in styles.css, in the --script token');
  assert.match(css, /\.margin-note\s*\{[^}]*font-family: var\(--script\)/);
  assert.equal(app.match(/margin-note/g).length, 2, 'margin notes belong in the two empty states only');
});

test('no em-dash in the files wave 4 wrote', () => {
  for (const [name, text] of [['index.html', html], ['styles.css', css], ['src/app.js', app]]) {
    assert.ok(!text.includes('\u2014'), `${name} contains an em-dash`);
  }
});

test('plain human copy: technical and AI labels are gone from screens', () => {
  for (const gone of ['Refine with Gemini', 'Gemini suggestions', 'Ready to sync', 'Synced:', 'Not synced', 'See request', 'Extract decisions and actions', 'Web Speech API', 'rule-based extraction']) {
    assert.ok(!app.includes(gone), `src/app.js still says "${gone}"`);
  }
  for (const kept of ['Suggest more', 'What needs doing', 'Saved:', 'See what gets sent', 'Find decisions and actions']) {
    assert.ok(app.includes(kept), `src/app.js is missing "${kept}"`);
  }
});

test('no leftover wave 2 green accent', () => {
  assert.doesNotMatch(css, /#166534|#14532d|#f0fdf4|#bbf7d0|--green/);
  assert.doesNotMatch(app, /pill green/);
});

test('settings fields have labels tied with for/id, not placeholders alone', () => {
  for (const id of ['jira-site', 'jira-email', 'jira-token', 'jira-project', 'jira-map',
    'notion-token', 'notion-db', 'notion-title', 'notion-status', 'notion-status-value',
    'notion-date', 'notion-owner', 'asana-token', 'asana-project', 'asana-map']) {
    assert.ok(app.includes(`for="${id}"`), `no label for="${id}"`);
    assert.ok(app.includes(`id="${id}"`), `no input id="${id}"`);
  }
});

test('motion-design stagger budget: knots step 40ms, so 13 rows finish inside 500ms', () => {
  assert.doesNotMatch(app, /knot-delay:\$\{[^}]*\* 70/);
  assert.ok(app.includes('knot-delay:${index * 40}ms'), 'action-row knot stagger is not 40ms');
  assert.ok(app.includes('knot-delay:${i * 40}ms'), 'ledger-item knot stagger is not 40ms');
});

test('motion-design enter longer than exit: toast arrives at 260ms, leaves at 200ms', () => {
  assert.match(css, /animation: toast-in 260ms/);
  assert.match(css, /animation: toast-out 200ms/);
});

test('check box keeps a 44px tap target on a phone', () => {
  assert.match(css, /\.check::after\s*\{[^}]*inset: -12px/);
});

test('type scale is four sizes: display 28, heading 20, body 15, small 13', () => {
  const sizes = new Set([...css.matchAll(/font-size:\s*([\d.]+)px/g)].map((m) => m[1]));
  // 16px appears only in the phone media query, where it stops iOS
  // zooming the page when an input takes focus.
  assert.deepEqual([...sizes].sort((a, b) => a - b), ['13', '15', '16', '20', '28']);
  assert.ok(css.includes('.page-head h1 { font-size: 28px;'), 'h1 is not the 28px display size');
  assert.ok(css.includes('.stat .stat-num { font-size: 28px;'), 'stat number is not the 28px display size');
  assert.ok(css.includes('.row-date b { display: block; font-size: 28px;'), 'meeting day numeral is not the 28px display size');
});

test('no negative letter spacing on headings or the brand', () => {
  assert.doesNotMatch(css, /letter-spacing:\s*-/);
});

test('top bar rhythm: tabs gap 4px, open tab marked with a red rule, destination chips on the right', () => {
  assert.match(css, /\.nav\s*\{[^}]*gap: 4px/);
  assert.match(css, /\.nav-item\.active\s*\{[^}]*border-bottom-color: var\(--accent\)/);
  assert.match(css, /\.topbar\s*\{[^}]*gap: 24px/);
  assert.match(css, /\.dest-chips\s*\{[^}]*margin-left: auto/);
  assert.ok(app.includes('class="dest-chip'), 'destination chips are not rendered by renderDestList');
  assert.ok(app.includes('class="topbar-new"') || html.includes('topbar-new'), 'no New meeting button in the top bar');
});

test('page head carries the red rule, stat strip carries one under the tally', () => {
  assert.match(css, /\.page-head\s*\{[^}]*border-bottom: 2px solid var\(--accent\)/);
  assert.match(css, /\.stat-row\s*\{[^}]*border-bottom: 2px solid var\(--accent\)/);
});

test('one human date per action: no duplicate date text, no repeated needs pills', () => {
  // The native date input sits invisible over the chip, so the label
  // beside it is the only date the eye reads.
  assert.match(css, /\.date-chip input\s*\{[^}]*position: absolute; inset: 0/);
  assert.match(css, /\.date-chip input\s*\{[^}]*opacity: 0/);
  assert.match(css, /\.date-chip:focus-within/);
  // The missing owner or date reads on the chip itself, not in a
  // second pill repeating the same words.
  assert.doesNotMatch(app, /pill needs">Needs date/);
  assert.doesNotMatch(app, /pill needs">Needs owner/);
  assert.ok(app.includes('owner-chip ${a.owner'), 'owner chip does not carry its own needs state');
  assert.ok(app.includes('date-chip ${a.due'), 'date chip does not carry its own needs state');
});

test('empty-state scene stays inside the scene: sage and rose nowhere else', () => {
  assert.doesNotMatch(css, /#7A8A6A|#CE8A8A|#C19A5B/);
  assert.ok(app.includes('function emptyScene()'), 'no empty-state scene helper in src/app.js');
  for (const hex of ['#7A8A6A', '#CE8A8A', '#C19A5B']) {
    assert.ok(app.includes(hex), `${hex} is missing from the scene in src/app.js`);
  }
  assert.equal(app.match(/emptyScene\(\)/g).length, 3, 'scene helper must be defined once and used in the two empty states');
});

test('motion curve is the project’s own slow-float curve, not the shared token', () => {
  // Wave 7: Slow and floaty is this project's movement personality, so
  // the one curve is cubic-bezier(0.16, 1, 0.3, 1), a long soft
  // landing, instead of the shared unslop token (0.22, 1, 0.36, 1)
  // used in waves 5 and 6. Exactly one curve in this project.
  assert.match(css, /--ease-out: cubic-bezier\(0\.16, 1, 0\.3, 1\)/);
  assert.doesNotMatch(css, /cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
  const curves = new Set([...css.matchAll(/cubic-bezier\([^)]*\)/g)].map((m) => m[0]));
  assert.equal(curves.size, 1, 'more than one easing curve in styles.css');
});

test('empty states carry one framed arch: lamplit room, notebook, thread, pressed flower', () => {
  assert.ok(app.includes('class="empty-scene arch"'), 'scene is not the arch');
  assert.ok(app.includes('arch-clip'), 'arch clip is missing');
  assert.ok(app.includes('M144,76 L176,76'), 'lamp shade is missing from the arch room');
  assert.ok(app.includes('M72,240'), 'red thread is missing from the arch room');
  assert.ok(app.includes('function riseWords('), 'no word-rise helper for the empty headlines');
  assert.ok(app.includes(`riseWords('No meetings yet')`), 'meetings empty headline does not rise word at a time');
  assert.ok(app.includes(`riseWords('Nothing needs attention')`), 'attention empty headline does not rise word at a time');
  for (const hex of ['#7A8A6A', '#CE8A8A', '#C19A5B']) {
    assert.ok(app.includes(hex), `${hex} is missing from the scene in src/app.js`);
  }
  assert.doesNotMatch(css, /#7A8A6A|#CE8A8A|#C19A5B/);
});

test('empty headline rises word at a time, arch floats gently, both stop under reduced motion', () => {
  assert.match(css, /animation: word-rise 400ms var\(--ease-out\)/);
  assert.match(css, /animation-delay: calc\(var\(--wi, 0\) \* 50ms\)/);
  assert.match(css, /@keyframes word-rise\s*\{[^}]*transform: translateY\(110%\)/);
  assert.match(css, /animation: arch-float 9s var\(--ease-out\) infinite alternate/);
  assert.match(css, /@keyframes arch-float\s*\{[^}]*transform: translateY\(0\)/);
  assert.match(css, /\.empty-scene\.arch, \.rise-words \.w > span \{ animation: none; \}/);
});

test('meeting figures read like a tally: 15px bold numerals in the row counts, air in the stat row', () => {
  assert.match(css, /\.row-count b \{[^}]*font-size: 15px/);
  assert.match(css, /\.stat \{[^}]*padding: 16px 20px/);
  assert.ok(css.includes('.stat .stat-num { font-size: 28px;'), 'stat number is not the 28px display size');
});

test('meeting dates read in words on the page heads, not as ISO', () => {
  assert.ok(app.includes('function humanDate(iso)'), 'no humanDate helper in src/app.js');
  assert.ok(app.includes('humanDate(m.date)'), 'detail sub does not use the human date');
  assert.doesNotMatch(app, /\$\{esc\(m\.date\)\}, \$\{esc\(m\.speakers/);
});

test('footer note carries the sepia editorial treatment', () => {
  assert.match(css, /\.footer-note \{[^}]*background: var\(--sheet-soft\)/);
  assert.match(css, /\.footer-note \{[^}]*border-top: 3px double var\(--line-strong\)/);
  assert.match(css, /\.footer-note \{[^}]*padding: 16px/);
});

test('arch scene is drawn around the thread: bookmark ribbon on the page, light pooled on the desk', () => {
  // The thread marks the right page itself: a ribbon from the top of
  // the page down past its bottom edge, with a knot at the tip.
  assert.ok(app.includes('M196,170 L202,170 L202,218 L199,222 L196,218 Z'), 'thread bookmark ribbon is missing from the arch room');
  assert.ok(app.includes('cx="199" cy="222"'), 'bookmark knot is missing from the arch room');
  // The lamp light pools on the desk instead of hanging as one big disc.
  assert.ok(app.includes('<ellipse cx="160" cy="216" rx="84" ry="5"'), 'light pool on the desk is missing');
  assert.doesNotMatch(app, /cy="104" r="56"/);
  // The notebook is bigger, so the page is the subject of the room.
  assert.ok(app.includes('<rect x="100" y="170" width="56" height="44"'), 'left notebook page is not the bigger wave-7 page');
  assert.ok(app.includes('<rect x="160" y="170" width="56" height="44"'), 'right notebook page is not the bigger wave-7 page');
  // The four stray dots outside the arch are gone.
  for (const dot of ['cx="20" cy="64"', 'cx="300" cy="88"', 'cx="296" cy="196"', 'cx="24" cy="180"']) {
    assert.ok(!app.includes(dot), `stray dot ${dot} is still in the scene`);
  }
});

test('empty states open as one page, arch beside the words', () => {
  assert.match(css, /\.empty\s*\{[^}]*grid-template-columns: 280px minmax\(0, 1fr\)/);
  assert.match(css, /\.empty\s*\{[^}]*max-width: 880px/);
  assert.match(css, /\.empty\.plain\s*\{[^}]*grid-template-columns: 1fr/);
  assert.ok(app.includes('class="empty-copy"'), 'empty states have no copy column');
  assert.ok(app.includes('class="empty plain"') || app.includes("empty${meetings.length === 0 ? '' : ' plain'}"), 'filter empty state is not plain');
});

test('meetings read as dated ledger entries on a thread spine', () => {
  assert.match(css, /\.row-list\.thread\s*\{[^}]*padding-left: 24px/);
  assert.match(css, /\.row-list\.thread::before\s*\{[^}]*background: var\(--accent\)/);
  assert.match(css, /\.row-item \.row-title \{[^}]*font-size: 20px/);
  assert.ok(app.includes('class="row-list thread"'), 'meetings list is not on the thread spine');
  assert.ok(app.includes('knot-delay:${i * 40}ms'), 'meeting row knot stagger is not 40ms');
});

test('detail reads top to bottom: actions first, decisions and questions side by side', () => {
  assert.match(css, /\.detail-cols\s*\{[^}]*grid-template-columns: 1fr 1fr/);
  assert.ok(app.includes('class="detail-cols"'), 'detail has no side-by-side columns');
  assert.doesNotMatch(app, /detail-rail/);
  assert.doesNotMatch(app, /detail-main/);
  const detail = app.slice(app.indexOf('function renderDetail'), app.indexOf('function suggestionsPanel'));
  assert.ok(detail.indexOf('What needs doing') < detail.indexOf('detail-cols'), 'actions do not come before the columns');
});

test('new meeting methods are numbered rows down the page', () => {
  assert.match(css, /\.method-list\s*\{[^}]*flex-direction: column/);
  assert.match(css, /\.method\s*\{[^}]*grid-template-columns: 48px minmax\(0, 1fr\) auto/);
  assert.ok(app.includes('class="method-list"'), 'methods are not a list');
  for (const n of ['1', '2', '3']) assert.ok(app.includes(`class="method-num" aria-hidden="true">${n}`), `method number ${n} is missing`);
});

test('empty meetings paragraph opens with the fresh page', () => {
  assert.ok(app.includes('Open a fresh page: paste a transcript'), 'empty meetings copy does not open with the fresh page');
});
