// Copy guard — the playbook's slop checklist, enforced by the build.
// Fails on emoji, banned marketing words, decoration gradients, frosted
// glass, and over-rounded cards in user-facing code.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url)) + '/..';
const SCANNED = [
  'index.html',
  'landing.html',
  'styles.css',
  'landing.css',
  ...fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith('.js')).map((f) => `src/${f}`),
];

const BANNED_WORDS = [
  'seamless', 'supercharge', 'elevate', 'unlock', 'revolutionize', 'revolutionary',
  'ai-powered', 'the future of', 'game-changing', 'cutting-edge', 'next-gen',
  'effortless', 'magical', 'delight', '10x', 'rocket', 'sparkle',
];

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;

function userFacingLines(file) {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  return text.split('\n').filter((line) => {
    const t = line.trim();
    if (!t) return false;
    // Skip full-line comments — the guard is about what the user reads.
    if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return false;
    return true;
  });
}

test('no emoji in user-facing text', () => {
  for (const file of SCANNED) {
    for (const line of userFacingLines(file)) {
      assert.doesNotMatch(line, EMOJI_RE, `${file}: ${line.trim()}`);
    }
  }
});

test('no banned marketing words in user-facing text', () => {
  for (const file of SCANNED) {
    for (const line of userFacingLines(file)) {
      const lower = line.toLowerCase();
      for (const word of BANNED_WORDS) {
        assert.ok(!lower.includes(word), `${file} contains banned word "${word}": ${line.trim()}`);
      }
    }
  }
});

test('no decoration gradients or frosted glass in CSS', () => {
  for (const file of ['styles.css', 'landing.css']) {
    const css = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.doesNotMatch(css, /linear-gradient|radial-gradient/, file);
    assert.doesNotMatch(css, /backdrop-filter/, file);
    assert.doesNotMatch(css, /box-shadow:\s*0 0 \d+px/, file);
  }
});

test('no over-rounded cards: radii stay at 14px or below (pills excepted)', () => {
  // Wave 11 Dose sets 14px surfaces and 10px controls, still well
  // below the old 2xl-style rounding the guard is really about.
  for (const file of ['styles.css', 'landing.css']) {
    const css = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const radii = [...css.matchAll(/border-radius:\s*([^;]+);/g)].map((m) => m[1].trim());
    for (const r of radii) {
      if (r === '999px' || r === '50%') continue; // pills and avatars
      if (r.startsWith('var(')) continue; // --radius / --radius-sm tokens (14px / 10px)
      const px = Number.parseFloat(r);
      assert.ok(!Number.isNaN(px) && px <= 14, `${file}: card radius too large: ${r}`);
    }
  }
});

test('no invented stats or pricing in user-facing text', () => {
  for (const file of SCANNED) {
    for (const line of userFacingLines(file)) {
      const lower = line.toLowerCase();
      assert.ok(!/₹\s?\d|rs\.?\s?\d|\$\d+\/mo/.test(lower), `${file}: invented price? ${line.trim()}`);
      assert.ok(!/trusted by|10,?000\+ users|loved by teams/.test(lower), `${file}: invented social proof? ${line.trim()}`);
    }
  }
});
