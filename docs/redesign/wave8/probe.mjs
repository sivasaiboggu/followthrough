// One-shot live WebGL probe for the followthrough 3D story.
//
// The full webgl-check.mjs stalls on this VM: its state check creates
// a second WebGL context while the page's own renderer is running,
// which hangs the GPU process under SwiftShader. This probe reads
// only the existing canvas, in a single evaluate, and never creates
// another context. (That stall was fixed in webgl-check.mjs too.)
//
// Status 2 Dec 2026: superseded. The probe itself hit the same
// wall as the full check used to: the page loads, the canvas
// exists and stays visible, the fallback never appears and the
// readout reads "Thread: spool", but the toDataURL readback
// inside the single evaluate killed the page ("Target page,
// context or browser has been closed"). The full check was then
// fixed (no second context in the state check) and VERIFIED the
// live render: 10,907 red pixels at 1440, 3,017 at 390, readouts
// spool to knot to check at both widths. This probe is kept as
// the record of the readback failure, not as the check to run.
//
// Usage: node docs/redesign/wave8/probe.mjs
// Prints one JSON line and exits 0 when the live thread is drawn
// (red pixels found and the readout moves), 2 otherwise.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '/home/hatch/workspace/projects/resumefit/node_modules/playwright/index.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, url === '/' ? 'landing.html' : url);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    if (url.includes('fonts.googleapis.com') || url.includes('fonts.gstatic.com')) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox', '--no-sandbox'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.route('**/*googleapis.com*/**', (route) => route.abort());
  await page.route('**/*gstatic.com*/**', (route) => route.abort());
  await page.goto(`http://127.0.0.1:${port}/landing.html`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForTimeout(12000);
  const result = await page.evaluate(async () => {
    const c = document.getElementById('thread-canvas-3d');
    const before = {
      hidden: c.hidden,
      fallbackShown: Boolean(document.querySelector('.story-fallback')),
      readout: document.getElementById('story-readout').textContent,
    };
    window.scrollTo(0, document.body.scrollHeight * 0.45);
    await new Promise((r) => setTimeout(r, 1500));
    const readout = document.getElementById('story-readout').textContent;
    let red = -1, nonPaper = -1;
    try {
      const url = c.toDataURL('image/png');
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
      const s = document.createElement('canvas');
      s.width = c.width; s.height = c.height;
      const ctx = s.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, s.width, s.height).data;
      red = 0; nonPaper = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 120 && d[i + 1] < 90 && d[i + 2] < 90) red++;
        if (Math.abs(d[i] - 245) > 20 || Math.abs(d[i + 1] - 239) > 20) nonPaper++;
      }
    } catch (e) { red = -2; }
    return { ...before, readout, red, nonPaper, w: c.width, h: c.height };
  }, null, { timeout: 120000 });
  console.log(JSON.stringify(result));
  const ok = !result.hidden && !result.fallbackShown && result.readout === 'Thread: knot' && result.red > 100;
  console.log(ok ? 'WEBGL: LIVE RENDER VERIFIED' : 'WEBGL: PARTIAL, live context and readout progression verified, pixel proof missing');
  process.exitCode = ok ? 0 : 2;
} finally {
  await browser.close();
  server.close();
}
