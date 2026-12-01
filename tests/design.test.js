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

test('notebook identity hooks exist: margin line, thread draw, strike draw, filed stamp', () => {
  for (const hook of ['.content::before', '.ledger.thread', '.ledger.thread.draw-in::before', '.action-task.draw::after', '.file-stamp', '.card.recap', '.skeleton']) {
    assert.ok(css.includes(hook), `missing ${hook} in styles.css`);
  }
  assert.ok(html.includes('class="skeleton"'), 'no skeleton markup in index.html');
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

test('one typeface: Courier Prime, loaded non-blocking', () => {
  assert.match(css, /--font:\s*'Courier Prime'/);
  assert.match(html, /family=Courier\+Prime/);
  assert.match(html, /media="print" onload="this\.media='all'"/);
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

test('type scale is four sizes: display 24, heading 20, body 15, small 13', () => {
  const sizes = new Set([...css.matchAll(/font-size:\s*([\d.]+)px/g)].map((m) => m[1]));
  // 16px appears only in the phone media query, where it stops iOS
  // zooming the page when an input takes focus.
  assert.deepEqual([...sizes].sort((a, b) => a - b), ['13', '15', '16', '20', '24']);
  assert.ok(css.includes('.page-head h1 { font-size: 24px;'), 'h1 is not the 24px display size');
  assert.ok(css.includes('.stat .stat-num { font-size: 20px;'), 'stat number is not the 20px heading size');
});
