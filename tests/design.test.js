// Design regression tests for the wave 11 Dose redesign.
// The token test fails on the wave 2 base: styles.css used
// var(--green-50) and var(--amber-50), neither of which was defined
// in :root, so the recap tint and the needs-attention row tint silently
// rendered as nothing. Every var() used must resolve to a token, in
// styles.css :root or in the Hallmark tokens.css it imports.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url)) + '/..';
const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const tokens = fs.readFileSync(path.join(ROOT, 'tokens.css'), 'utf8');
const app = fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const landingHtml = fs.readFileSync(path.join(ROOT, 'landing.html'), 'utf8');
const landingCss = fs.readFileSync(path.join(ROOT, 'landing.css'), 'utf8');

test('styles.css imports the Hallmark tokens first, and every var(--…) used resolves to a token', () => {
  assert.ok(css.indexOf('@import url("./tokens.css");') < css.indexOf(':root'), 'tokens.css is not the first import in styles.css');
  const rootBlocks = [
    ...css.matchAll(/:root\s*\{([^}]*)\}/gs),
    ...tokens.matchAll(/:root\s*\{([^}]*)\}/gs),
  ].map((m) => m[1]).join('\n');
  const defined = new Set([...rootBlocks.matchAll(/--([\w-]+)\s*:/g)].map((m) => m[1]));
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

test('rework identity hooks exist: top bar, page rule, thread spine, strike draw, filed stamp, tray', () => {
  for (const hook of ['.topbar', '.page-head', '.row-list.thread', '.row-list.thread.draw-in::before', '.ledger.thread', '.ledger.thread.draw-in::before', '.action-task.draw::after', '.file-stamp', '.card.recap', '.skeleton', '.detail-cols', '.method-list', '.empty-copy', '.app-foot', '.dest-chip', '.tray', '.tray-cells', '.stamp']) {
    assert.ok(css.includes(hook), `missing ${hook} in styles.css`);
  }
  assert.ok(html.includes('class="skeleton"'), 'no skeleton markup in index.html');
  assert.ok(html.includes('<header class="topbar">'), 'no top bar in index.html');
  assert.ok(html.includes('class="app-foot"'), 'no app footer in index.html');
  // The sidebar and the margin line are gone: the desk is a top bar
  // now, and the page head carries the green rule instead.
  assert.ok(!html.includes('<aside'), 'sidebar markup is still in index.html');
  assert.ok(!html.includes('sidebar-foot'), 'sidebar footer is still in index.html');
  assert.doesNotMatch(css, /\.content::before/);
  assert.doesNotMatch(css, /\.sidebar/);
  assert.doesNotMatch(css, /\.nav-label/);
  assert.doesNotMatch(css, /\.dest-row/);
  assert.doesNotMatch(css, /\.method-grid/);
  assert.doesNotMatch(css, /\.detail-rail/);
});

test('palette is the Dose palette: warm morning paper, green-black ink, one pharmacy green', () => {
  // The hexes live in tokens.css as oklch; the project tokens alias them.
  for (const [token, value] of [
    ['--color-paper', 'oklch(97.6% 0.011 88)'], ['--color-ink', 'oklch(21% 0.025 170)'],
    ['--color-accent', 'oklch(50% 0.13 160)'], ['--color-muted', 'oklch(49% 0.024 165)'],
    ['--color-rule', 'oklch(86.5% 0.022 140)'], ['--color-accent-soft', 'oklch(88% 0.08 160)'],
    ['--color-accent-deep', 'oklch(42% 0.11 162)'],
  ]) {
    assert.ok(tokens.includes(`${token}: ${value}`), `${token} is not ${value} in tokens.css`);
  }
  const rootBlock = css.match(/:root\s*\{([^}]*)\}/s)[1];
  for (const [token, value] of [['--paper', 'var(--color-paper)'], ['--ink', 'var(--color-ink)'], ['--accent', 'var(--color-accent)'], ['--muted', 'var(--color-muted)'], ['--line', 'var(--color-rule)']]) {
    assert.ok(rootBlock.includes(`${token}: ${value}`), `${token} is not ${value} in styles.css :root`);
  }
  // No violet or indigo anywhere in the stylesheet: no violet or
  // indigo words, and none of the common violet/indigo hex values.
  assert.doesNotMatch(css, /violet|indigo|purple/i);
  assert.doesNotMatch(landingCss, /violet|indigo|purple/i);
  for (const hex of ['#6366F1', '#8B5CF6', '#7C3AED', '#4F46E5', '#A78BFA', '#818CF8', '#6D28D9', '#5B21B6', '#4338CA', '#3730A3', '#EEF2FF', '#EDE9FE', '#DDD6FE']) {
    assert.ok(!css.toUpperCase().includes(hex), `violet/indigo hex ${hex} in styles.css`);
  }
  // No red left: the notebook's thread red is gone, and the old paper
  // and ink hexes with it. Missed or late is grey now, per Dose.
  for (const hex of ['#A83226', '#8C2A1F', '#F9E9E4', '#E5B8AE', '#F5EFE3', '#FCF9EF', '#EFE7D0', '#2A2620', '#453E33', '#6E675A', '#E0D6BE', '#C6B892']) {
    assert.ok(!css.toUpperCase().includes(hex), `notebook hex ${hex} is still in styles.css`);
    assert.ok(!landingCss.toUpperCase().includes(hex), `notebook hex ${hex} is still in landing.css`);
    assert.ok(!app.includes(hex), `notebook hex ${hex} is still in src/app.js`);
  }
  // No amber left: needs-attention is grey now.
  assert.doesNotMatch(css, /--amber|amber/);
  assert.doesNotMatch(app, /pill amber/);
});

test('type system: Schibsted Grotesk display, Instrument Sans body, DM Mono labels, all bundled locally', () => {
  assert.match(css, /--font:\s*'Instrument Sans'/);
  assert.match(css, /--display:\s*'Schibsted Grotesk'/);
  assert.match(css, /--mono:\s*'DM Mono'/);
  // No script face anywhere: Dose has no handwriting, and the margin
  // notes are DM Mono labels now.
  assert.doesNotMatch(css, /Caveat/);
  assert.doesNotMatch(html, /Caveat/);
  assert.doesNotMatch(landingHtml, /Caveat/);
  assert.doesNotMatch(css, /Courier Prime/);
  assert.doesNotMatch(html, /Courier Prime/);
  // The faces are bundled locally in fonts/*.css, not fetched from
  // Google Fonts, so the real faces render with no network.
  for (const face of ['schibsted-grotesk', 'instrument-sans', 'dm-mono']) {
    assert.ok(html.includes(`href="fonts/${face}.css"`), `index.html does not load fonts/${face}.css`);
    assert.ok(landingHtml.includes(`href="fonts/${face}.css"`), `landing.html does not load fonts/${face}.css`);
    const fontsCss = fs.readFileSync(path.join(ROOT, `fonts/${face}.css`), 'utf8');
    assert.match(fontsCss, /data:font\/woff2;base64,/);
  }
  assert.doesNotMatch(html, /fonts\.googleapis\.com/);
  assert.doesNotMatch(landingHtml, /fonts\.googleapis\.com/);
  assert.match(css, /\.margin-note\s*\{[^}]*font-family: var\(--mono\)/);
  assert.equal(app.match(/margin-note/g).length, 2, 'margin notes belong in the two empty states only');
});

test('no em-dash in the files wave 11 wrote', () => {
  for (const [name, text] of [['index.html', html], ['landing.html', landingHtml], ['styles.css', css], ['landing.css', landingCss], ['src/app.js', app]]) {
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

test('needs-attention is grey, never red: the words carry it', () => {
  assert.match(css, /\.pill\.needs\s*\{[^}]*background: var\(--needs-bg\)/);
  assert.match(css, /\.action-row\.needs\s*\{[^}]*background: var\(--needs-bg\)/);
  assert.match(css, /\.owner-chip\.needs, \.date-chip\.needs\s*\{[^}]*background: var\(--needs-bg\)/);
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

test('type scale is four sizes: display 28, heading 20, body 16, small 13', () => {
  const sizes = new Set([...css.matchAll(/font-size:\s*([\d.]+)px/g)].map((m) => m[1]));
  assert.deepEqual([...sizes].sort((a, b) => a - b), ['13', '16', '20', '28']);
  assert.ok(css.includes('.page-head h1 { font-size: 28px;'), 'h1 is not the 28px display size');
  assert.ok(css.includes('.stat .stat-num { font-family: var(--display); font-size: 28px;'), 'stat number is not the 28px display size');
  assert.ok(css.includes('.row-date b { display: block; font-family: var(--mono); font-size: 28px;'), 'meeting day numeral is not the 28px display size');
});

test('no negative letter spacing on headings or the brand', () => {
  assert.doesNotMatch(css, /letter-spacing:\s*-/);
  assert.doesNotMatch(landingCss, /letter-spacing:\s*-/);
  assert.doesNotMatch(tokens, /--tracking-display:\s*-/);
});

test('top bar rhythm: tabs gap 4px, open tab marked with a green rule, destination chips on the right', () => {
  assert.match(css, /\.nav\s*\{[^}]*gap: var\(--space-2xs\)/);
  assert.match(css, /\.nav-item\.active\s*\{[^}]*border-bottom-color: var\(--accent\)/);
  assert.match(css, /\.topbar\s*\{[^}]*gap: var\(--space-lg\)/);
  assert.match(css, /\.dest-chips\s*\{[^}]*margin-left: auto/);
  assert.ok(app.includes('class="dest-chip'), 'destination chips are not rendered by renderDestList');
  assert.ok(app.includes('class="topbar-new"') || html.includes('topbar-new'), 'no New meeting button in the top bar');
});

test('page head carries the green rule, stat strip carries one under the tally', () => {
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

test('motion curve is the project’s own slow landing, not the shared token', () => {
  // Wave 11 keeps the one curve from the notebook: cubic-bezier(0.16,
  // 1, 0.3, 1), a long soft landing. Exactly one curve in this project.
  assert.match(css, /--ease-out: cubic-bezier\(0\.16, 1, 0\.3, 1\)/);
  assert.doesNotMatch(css, /cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
  const curves = new Set([...css.matchAll(/cubic-bezier\([^)]*\)/g)].map((m) => m[0]));
  assert.equal(curves.size, 1, 'more than one easing curve in styles.css');
});

test('buttons are moulded plastic keys: green primary, rim below, sink on press', () => {
  assert.match(css, /\.btn-primary\s*\{[^}]*background: var\(--accent\)/);
  assert.match(css, /\.btn-primary\s*\{[^}]*box-shadow: inset 0 1px 0 var\(--glint\), 0 3px 0 var\(--accent-hover\)/);
  assert.match(css, /\.btn-primary:active\s*\{[^}]*transform: translateY\(3px\)/);
  assert.match(css, /\.btn\s*\{[^}]*box-shadow: inset 0 1px 0 var\(--glint\), 0 2px 0 var\(--line-strong\)/);
});

test('empty states carry one week tray: seven compartments, one for each day', () => {
  assert.ok(app.includes('class="empty-scene tray"'), 'scene is not the tray');
  assert.ok(app.includes("const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']"), 'tray days are missing');
  assert.ok(app.includes('function emptyScene(stamped = false)'), 'emptyScene takes no stamped flag');
  assert.ok(app.includes('emptyScene(true)'), 'attention empty state does not stamp the tray');
  assert.ok(app.includes('<span class="stamp">Caught up</span>'), 'caught-up stamp is missing');
  assert.ok(app.includes('function riseWords('), 'no word-rise helper for the empty headlines');
  assert.ok(app.includes(`riseWords('No meetings yet')`), 'meetings empty headline does not rise word at a time');
  assert.ok(app.includes(`riseWords('Nothing needs attention')`), 'attention empty headline does not rise word at a time');
  // The arch is gone: no arch clip, no lamp, no pressed flower.
  assert.doesNotMatch(app, /arch-clip|empty-scene arch|M144,76 L176,76/);
  assert.doesNotMatch(css, /\.empty-scene\.arch|arch-float/);
  assert.doesNotMatch(css, /#7A8A6A|#CE8A8A|#C19A5B/);
});

test('empty headline rises word at a time, stamp lands once, both stop under reduced motion', () => {
  assert.match(css, /animation: word-rise 400ms var\(--ease-out\)/);
  assert.match(css, /animation-delay: calc\(var\(--wi, 0\) \* 50ms\)/);
  assert.match(css, /@keyframes word-rise\s*\{[^}]*transform: translateY\(110%\)/);
  assert.match(css, /animation: stamp-in 220ms var\(--ease-out\) both/);
  assert.match(css, /@keyframes stamp-in\s*\{[^}]*transform: scale\(1\.15\) rotate\(2deg\)/);
  assert.match(css, /\.stamp, \.rise-words \.w > span \{ animation: none; \}/);
});

test('meeting figures read like a tally: 16px bold numerals in the row counts, air in the stat row', () => {
  assert.match(css, /\.row-count b \{[^}]*font-size: 16px/);
  assert.match(css, /\.stat \{[^}]*padding: var\(--space-md\) var\(--space-lg\)/);
  assert.ok(css.includes('.stat .stat-num { font-family: var(--display); font-size: 28px;'), 'stat number is not the 28px display size');
});

test('meeting dates read in words on the page heads, not as ISO', () => {
  assert.ok(app.includes('function humanDate(iso)'), 'no humanDate helper in src/app.js');
  assert.ok(app.includes('humanDate(m.date)'), 'detail sub does not use the human date');
  assert.doesNotMatch(app, /\$\{esc\(m\.date\)\}, \$\{esc\(m\.speakers/);
});

test('footer note carries the colophon treatment', () => {
  assert.match(css, /\.footer-note \{[^}]*background: var\(--sheet-soft\)/);
  assert.match(css, /\.footer-note \{[^}]*border-top: 3px double var\(--line-strong\)/);
  assert.match(css, /\.footer-note \{[^}]*padding: var\(--space-md\)/);
});

test('empty states open as one page, tray beside the words', () => {
  assert.match(css, /\.empty\s*\{[^}]*grid-template-columns: 320px minmax\(0, 1fr\)/);
  assert.match(css, /\.empty\s*\{[^}]*max-width: 880px/);
  assert.match(css, /\.empty\.plain\s*\{[^}]*grid-template-columns: 1fr/);
  assert.ok(app.includes('class="empty-copy"'), 'empty states have no copy column');
  assert.ok(app.includes('class="empty plain"') || app.includes("empty${meetings.length === 0 ? '' : ' plain'}"), 'filter empty state is not plain');
});

test('meetings read as dated tray entries on a green thread spine', () => {
  assert.match(css, /\.row-list\.thread\s*\{[^}]*padding: var\(--space-2xs\) var\(--space-md\) var\(--space-2xs\) var\(--space-lg\)/);
  assert.match(css, /\.row-list\.thread\s*\{[^}]*background: var\(--sheet-soft\)/);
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
