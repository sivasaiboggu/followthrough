// Wave 8 guards: the landing page, the generative field, the 3D
// scroll story, the brand skill and its About page test.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url)) + '/..';
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const landingHtml = read('landing.html');
const landingCss = read('landing.css');
const landingJs = read('landing.js');
const fieldJs = read('src/thread-field.js');
const worldJs = read('src/thread-world.js');
const aboutHtml = read('docs/redesign/wave8/about.html');
const studioHtml = read('docs/redesign/wave8/thread-studio.html');
const philosophy = read('docs/redesign/wave8/thread-philosophy.md');
const skill = fs.readFileSync(path.join(os.homedir(), '.agents/skills/followthrough-brand/SKILL.md'), 'utf8');

const WAVE8_FILES = {
  'landing.html': landingHtml,
  'landing.css': landingCss,
  'landing.js': landingJs,
  'src/thread-field.js': fieldJs,
  'src/thread-world.js': worldJs,
  'docs/redesign/wave8/about.html': aboutHtml,
  'docs/redesign/wave8/thread-studio.html': studioHtml,
  'docs/redesign/wave8/thread-philosophy.md': philosophy,
};

test('no em-dash in any wave 8 writing', () => {
  for (const [name, text] of Object.entries(WAVE8_FILES)) {
    assert.ok(!text.includes('\u2014'), `${name} contains an em-dash`);
  }
  assert.ok(!skill.includes('\u2014'), 'followthrough-brand SKILL.md contains an em-dash');
});

test('chosen seed is 21 everywhere it is written down', () => {
  assert.match(fieldJs, /export const THREAD_SEED = 21;/);
  assert.match(landingJs, /seed: THREAD_SEED/);
  assert.match(skill, /Chosen seed: \*\*21\*\*/);
  assert.match(studioHtml, /THREAD_SEED/);
});

test('hero copy: the h1 names what is kept, the numbers are the real extractor counts', () => {
  assert.ok(landingHtml.includes('Nothing said in the meeting gets forgotten'));
  assert.ok(landingHtml.includes('2 decisions, 13 actions, 2 questions'));
  assert.ok(landingHtml.includes('Ship it once Meera signs off on the error copy'));
  assert.ok(landingHtml.includes('Sat 21 Nov'));
  assert.ok(landingHtml.includes('Mon 23 Nov'));
  assert.ok(landingHtml.includes('Open the notebook'));
  assert.ok(landingHtml.includes('See how it works'));
});

test('landing type scale is the brand scale: 56/40 display, 20, 15, 13', () => {
  const sizes = new Set([...landingCss.matchAll(/font-size:\s*([\d.]+)px/g)].map((m) => m[1]));
  assert.deepEqual([...sizes].sort((a, b) => a - b), ['13', '15', '20', '40', '56']);
  const aboutSizes = new Set([...aboutHtml.matchAll(/font-size:\s*([\d.]+)px/g)].map((m) => m[1]));
  assert.deepEqual([...aboutSizes].sort((a, b) => a - b), ['13', '15', '20', '28']);
});

test('no CDN scripts on the landing page: three, gsap and scrolltrigger are vendored', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'vendor/three.module.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'vendor/gsap.min.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'vendor/ScrollTrigger.min.js')));
  assert.ok(fs.statSync(path.join(ROOT, 'vendor/three.module.js')).size > 1000000, 'three.module.js looks truncated');
  assert.doesNotMatch(landingHtml, /src="https:\/\//);
  assert.doesNotMatch(landingHtml, /cdn\.jsdelivr|unpkg\.com|cdnjs/);
  assert.ok(landingHtml.includes('vendor/gsap.min.js'));
  assert.ok(landingHtml.includes('vendor/ScrollTrigger.min.js'));
  assert.ok(landingJs.includes("from './src/thread-field.js'"));
  assert.ok(landingJs.includes("from './src/thread-world.js'"));
});

test('the four step 5 fixes are in the code', () => {
  // Fewer lines on a phone.
  assert.match(fieldJs, /0\.45/);
  assert.match(fieldJs, /w < 768/);
  // Pause when off-screen, in both canvases.
  assert.match(fieldJs, /IntersectionObserver/);
  assert.match(worldJs, /IntersectionObserver/);
  // No 3D spin on the calm chapter: rotation and breathing ease to
  // zero once the check arrives, and the close section has no canvas.
  assert.match(worldJs, /const calm = Math\.max\(0, Math\.min\(1, progress - 1\)\)/);
  assert.match(worldJs, /\(1 - calm\)/);
  const closeSection = landingHtml.match(/<section class="close"[\s\S]*?<\/section>/)[0];
  assert.ok(!closeSection.includes('<canvas'), 'close section carries a canvas');
  // Respect reduced motion everywhere.
  for (const [name, text] of [['landing.css', landingCss], ['landing.js', landingJs], ['src/thread-field.js', fieldJs], ['src/thread-world.js', worldJs]]) {
    assert.match(text, /prefers-reduced-motion/, `${name} has no reduced-motion handling`);
  }
  assert.match(landingCss, /@media \(prefers-reduced-motion: reduce\)/);
});

test('generative field: same seed, same page', async () => {
  const { seededRandom, THREAD_SEED, THREAD_DEFAULTS } = await import('../src/thread-field.js');
  assert.equal(THREAD_SEED, 21);
  assert.equal(THREAD_DEFAULTS.seed, 21);
  const first = seededRandom(21);
  const second = seededRandom(21);
  const other = seededRandom(22);
  const a = [first(), first(), first()];
  const b = [second(), second(), second()];
  const c = [other(), other(), other()];
  assert.deepEqual(a, b, 'same seed drew different numbers');
  assert.notDeepEqual(a, c, 'different seeds drew the same numbers');
  for (const n of a) assert.ok(n >= 0 && n < 1, 'random outside [0, 1)');
});

test('3D scroll story: three shapes share one vertex count, the lerp lands between them', async () => {
  const { buildThreadShapes, lerpPositions, spoolSvgPath } = await import('../src/thread-world.js');
  const shapes = buildThreadShapes();
  assert.equal(shapes.length, 3, 'spool, knot and check');
  const lengths = shapes.map((g) => g.attributes.position.array.length);
  assert.ok(lengths.every((n) => n === lengths[0]), `shapes differ in vertex count: ${lengths}`);
  assert.equal(lengths[0], (300 + 1) * (8 + 1) * 3, 'tube vertex count is not 301 x 9 x 3');
  const a = shapes[0].attributes.position.array;
  const b = shapes[1].attributes.position.array;
  const out = new Float32Array(a.length);
  lerpPositions(a, b, 0, out);
  assert.deepEqual([...out.slice(0, 6)], [...a.slice(0, 6)], 'lerp at 0 is not the first shape');
  lerpPositions(a, b, 1, out);
  assert.deepEqual([...out.slice(0, 6)], [...b.slice(0, 6)], 'lerp at 1 is not the second shape');
  lerpPositions(a, b, 0.5, out);
  for (let i = 0; i < 6; i++) {
    assert.ok(Math.abs(out[i] - (a[i] + b[i]) / 2) < 1e-6, `lerp at 0.5 is not the midpoint at ${i}`);
  }
  const d = spoolSvgPath();
  assert.ok(d.startsWith('M'), 'fallback spool path does not start with M');
  assert.ok(d.includes('L'), 'fallback spool path has no line segments');
  const nums = d.match(/-?\d+\.?\d*/g).map(Number);
  assert.ok(Math.min(...nums) >= 0 && Math.max(...nums) <= 400, 'fallback spool path leaves its 400 frame');
});

test('brand skill captures the whole design', () => {
  for (const line of [
    '#F5EFE3', '#2A2620', '#A83226', 'Courier Prime', 'Caveat',
    'cubic-bezier(0.16, 1, 0.3, 1)', 'Chosen seed: **21**',
    '300 tubular, 8', 'trefoil knot', 'Never do', 'cameraPath',
    'routeIndexCount', '56px', 'top bar', 'Desk hero',
  ]) {
    assert.ok(skill.includes(line), `brand skill is missing "${line}"`);
  }
});

test('desk hero: sheet, window and strip on the field, no collage left', () => {
  for (const hook of ['hero-sheet', 'hero-thread', 'hero-strip', 'hero-strip-steps', 'story-readout', 'Thread: spool']) {
    assert.ok(landingHtml.includes(hook), `landing is missing "${hook}"`);
  }
  assert.ok(landingCss.includes('.hero-sheet'), 'landing.css has no sheet');
  assert.ok(landingCss.includes('.hero > canvas'), 'field canvas is not the full hero background');
  assert.ok(landingCss.includes('.hero-sheet h1 {'), 'h1 is not on the sheet');
  assert.ok(landingCss.includes('font-size: 56px'), 'h1 is not the 56px display size');
  assert.ok(!landingHtml.includes('hero-art'), 'collage hero art frame is still in the landing');
  assert.ok(!landingHtml.includes('class="hero-card"'), 'collage result card is still in the landing');
  assert.ok(!landingHtml.includes('hero-card-steps'), 'collage card steps are still in the landing');
  assert.ok(!landingHtml.includes('hero-card-title'), 'collage card title is still in the landing');
  assert.ok(!landingHtml.includes('hero-text'), 'collage text column is still in the landing');
  assert.ok(landingJs.includes("Thread: ${['spool', 'knot', 'check'][active]}"), 'readout does not name the shape');
  // The brand plus the header button need more than 390px, so the
  // header button is hidden on phones; the hero carries the same
  // button full width below it. Caught on the 390 screenshot.
  assert.match(landingCss, /\.land-nav \.btn \{ display: none; \}/, 'header button is not hidden on phones');
});

test('3D scroll story: the camera travels, the route draws itself, the knots part', async () => {
  const { cameraPath, routeIndexCount, TUBE_INDEX_COUNT } = await import('../src/thread-world.js');
  assert.equal(TUBE_INDEX_COUNT, 300 * 8 * 6, 'tube index count is not 300 x 8 x 6');
  const atSpool = cameraPath(0);
  const atKnot = cameraPath(1);
  const atCheck = cameraPath(2);
  const close = (got, want) => got.length === want.length && got.every((v, i) => Math.abs(v - want[i]) < 1e-9);
  assert.ok(close(atSpool.pos, [0, 0.4, 8.6]), 'camera does not start far over the spool');
  assert.ok(close(atCheck.pos, [0, -0.2, 4.8]), 'camera does not end close on the check');
  assert.ok(atKnot.pos[2] < atSpool.pos[2] && atKnot.pos[2] > atCheck.pos[2], 'camera does not travel closer through the knot');
  assert.ok(atKnot.pos[0] > 0, 'camera does not move to the side for the knot');
  const mid = cameraPath(0.5);
  assert.ok(mid.pos[2] < atSpool.pos[2] && mid.pos[2] > atKnot.pos[2], 'camera path is not smooth between spool and knot');
  assert.ok(mid.look[0] > atSpool.look[0] && mid.look[0] < atKnot.look[0], 'camera look does not travel with it');
  assert.equal(routeIndexCount(2), TUBE_INDEX_COUNT, 'route is not fully drawn at the check');
  assert.equal(routeIndexCount(2, true), TUBE_INDEX_COUNT, 'reduced motion does not draw the route whole');
  assert.ok(routeIndexCount(0) > 0 && routeIndexCount(0) < TUBE_INDEX_COUNT, 'route does not start partly drawn');
  assert.ok(routeIndexCount(0) < routeIndexCount(1) && routeIndexCount(1) < routeIndexCount(2), 'route does not grow with the scroll');
  assert.match(worldJs, /setDrawRange\(0, routeIndexCount\(clamped, reduced\)\)/, 'world does not draw the route from the scroll');
  assert.match(worldJs, /cameraPath\(progress\)/, 'world does not travel the camera with the scroll');
  assert.match(worldJs, /multiplyScalar\(part\)/, 'knots do not part as the thread untangles');
  assert.match(worldJs, /preserveDrawingBuffer: true/, 'canvas pixels are not readable for the live-render check');
});

test('about page follows the brand skill', () => {
  assert.ok(aboutHtml.includes('THREAD_SEED'), 'about page does not use the chosen seed');
  assert.ok(aboutHtml.includes('../../../styles.css'), 'about page does not use the project tokens');
  assert.ok(aboutHtml.includes('Open the notebook'));
  assert.ok(aboutHtml.includes('Meetings and tokens stay in this browser'));
  assert.ok(aboutHtml.includes('Jira and Notion need a small server in front'));
});
