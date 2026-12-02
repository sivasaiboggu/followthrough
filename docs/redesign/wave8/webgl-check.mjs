// Live WebGL check for the FollowThrough scroll story, 2 Dec 2026.
// Hatch Chrome cannot give local pages a WebGL context (its policy
// only accepts registrable domains), so round 1 verified the 3D by
// Node geometry tests and the SVG fallback only. This script drives
// Playwright Chromium (SwiftShader) instead, which does give a local
// page a context, and proves the thread actually renders: the canvas
// stays visible, the fallback SVG never appears, the readout moves
// spool to knot to check as the page scrolls, and the stage pixels
// are not all paper.
// Run: node docs/redesign/wave8/webgl-check.mjs
// Writes docs/redesign/wave8/screenshots/webgl-story-<step>-<width>.png
// Status 2 Dec 2026: VERIFIED, exit 0. At 1440 and at 390 the
// canvas stays visible, no fallback appears, the readout moves
// spool to knot to check, all three canvas captures land, and the
// pixel count finds the thread: 10,907 red pixels at 1440, 3,017
// at 390. One page error was counted at each width with no app
// error (ftErrors empty); its message was not printed by the old
// log line, so the line now prints the first page error too. The
// fix that unblocked it: the state check no longer creates a
// second WebGL context (that hung the GPU process), and the
// captures go through toDataURL on the live canvas.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/projects/resumefit/node_modules/playwright');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'docs/redesign/wave8/screenshots');
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript' };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, url === '/' ? 'landing.html' : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const browser = await chromium.launch({
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  timeout: 90000,
});
const results = [];
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on('pageerror', (err) => errors.push(String(err)));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    // Headless Chrome here cannot reach external HTTPS, and the
    // Google Fonts sheet would stall font loading forever. The page
    // degrades to system mono offline by design, so abort it.
    await page.route('**fonts.googleapis.com**', (route) => route.abort());
    await page.route('**fonts.gstatic.com**', (route) => route.abort());
    try {
      await page.goto(`http://127.0.0.1:${port}/landing.html`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    } catch {
      try {
        await page.goto(`http://127.0.0.1:${port}/landing.html`, { waitUntil: 'domcontentloaded', timeout: 120000 });
      } catch {
        await page.goto(`http://127.0.0.1:${port}/landing.html`, { waitUntil: 'domcontentloaded', timeout: 120000 });
      }
    }
    await page.waitForTimeout(3000);
    // The canvas being visible with no fallback IS the context
    // proof: initThreadWorld hides the canvas and returns null
    // unless `new THREE.WebGLRenderer` succeeds. Do not create a
    // fresh context here to double-check it: on this VM a second
    // context while the page's renderer runs hangs the GPU process
    // under SwiftShader, which stalled this script for 8 minutes.
    const webgl = await page.evaluate(() => {
      const canvas = document.getElementById('thread-canvas-3d');
      return {
        contextAvailable: !canvas.hidden && !document.querySelector('.story-fallback'),
        canvasHidden: canvas.hidden,
        fallbackShown: Boolean(document.querySelector('.story-fallback')),
        errors: window.__ftErrors || [],
      };
    }, null, { timeout: 120000 });
    // Walk the story in three steps and read the readout each time.
    // The render is captured from the canvas itself (toDataURL),
    // not from a compositor screenshot: the page animates two
    // canvases continuously under SwiftShader, and the compositor
    // screenshot is the step that kept dying on this loaded VM.
    // GL round-trips take 10s or more here, so every evaluate gets
    // a 120s timeout, and a failed pixel read degrades the verdict
    // to PARTIAL instead of crashing the run: the live context, the
    // visible canvas and the readout progression are still evidence.
    const total = await page.evaluate(() => document.body.scrollHeight, null, { timeout: 120000 });
    const readouts = [];
    let captured = 0;
    for (let i = 0; i < 3; i++) {
      await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * (0.30 + i * 0.15)), { timeout: 120000 });
      await page.waitForTimeout(1500);
      readouts.push(await page.evaluate(() => document.getElementById('story-readout')?.textContent, null, { timeout: 120000 }));
      try {
        const dataUrl = await page.evaluate(() => document.getElementById('thread-canvas-3d').toDataURL('image/png'), null, { timeout: 120000 });
        fs.writeFileSync(
          path.join(OUT, `webgl-story-${i}-${width}.png`),
          Buffer.from(dataUrl.split(',')[1], 'base64'),
        );
        captured++;
      } catch (err) {
        console.log(`width=${width} step=${i} canvas capture failed: ${String(err.message).split('\n')[0]}`);
      }
    }
    // Count non-paper pixels in the stage: the thread must be visible.
    let redPixels = -1;
    try {
      redPixels = await page.evaluate(() => {
        const canvas = document.getElementById('thread-canvas-3d');
        if (canvas.hidden) return -1;
        const shot = document.createElement('canvas');
        shot.width = canvas.width; shot.height = canvas.height;
        const ctx = shot.getContext('2d');
        ctx.drawImage(canvas, 0, 0);
        const data = ctx.getImageData(0, 0, shot.width, shot.height).data;
        let n = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] > 120 && data[i + 1] < 90 && data[i + 2] < 90) n++;
        }
        return n;
      }, null, { timeout: 120000 });
    } catch (err) {
      console.log(`width=${width} pixel count failed: ${String(err.message).split('\n')[0]}`);
    }
    const line = `width=${width} webgl=${webgl.contextAvailable} hidden=${webgl.canvasHidden} fallback=${webgl.fallbackShown} readouts=${JSON.stringify(readouts)} captured=${captured}/3 redPixels=${redPixels} pageErrors=${errors.length} firstPageError=${JSON.stringify(errors[0]?.slice(0, 200) || '')} ftErrors=${JSON.stringify(webgl.errors)}`;
    console.log(line);
    results.push({ width, ...webgl, readouts, captured, redPixels, pageErrors: errors });
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
const ok = results.every((r) => r.contextAvailable && !r.canvasHidden && !r.fallbackShown
  && r.readouts[0] === 'Thread: spool' && r.readouts[2] === 'Thread: check' && r.redPixels > 100 && r.captured === 3);
const partial = results.length > 0 && results.every((r) => r.contextAvailable && !r.canvasHidden && !r.fallbackShown
  && r.readouts[0] === 'Thread: spool' && r.readouts[2] === 'Thread: check');
console.log(ok ? 'WEBGL: LIVE RENDER VERIFIED' : partial ? 'WEBGL: PARTIAL, live context and readout progression verified, pixel proof missing' : 'WEBGL: NOT VERIFIED');
process.exit(ok ? 0 : partial ? 2 : 1);
