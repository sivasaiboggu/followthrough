// Wave 8 screenshots: baseline (before) and after states for the
// landing page and the app, at 1440 / 768 / 390.
// Run: node docs/redesign/wave8/shots.mjs [before|after]
// Writes docs/redesign/wave8/screenshots/<name>.png
// Adapted from scripts/shots.mjs: same headless Chrome + CDP approach,
// same WebGL policy file, local file:// URLs only.
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'docs/redesign/wave8/screenshots');
const CHROME = process.env.CHROME_BIN
  || ['/opt/meta-chromium/chrome', '/usr/bin/chromium-browser', 'google-chrome']
    .find((c) => c.startsWith('/') ? fs.existsSync(c) : true);
const DEBUG_PORT = 9228;
const MODE = process.argv[2] === 'after' ? 'after' : 'before';
// Optional third arg: index of the first shot to take, so a run
// killed partway can resume without retaking the finished shots.
// A non-numeric third arg instead takes only the shots whose name
// contains it, so one failed shot can be retaken on its own.
const START_ARG = process.argv[3] || '';
const START = /^\d+$/.test(START_ARG) ? Number(START_ARG) : 0;
const ONLY = /^\d+$/.test(START_ARG) ? '' : START_ARG;

function chromeArgs(debugPort, firstUrl) {
  const policy = 'hatch-webgl-allowed-domains-v1\nexample.com\n';
  const scratch = path.join(ROOT, '.scratch');
  fs.mkdirSync(scratch, { recursive: true });
  const file = path.join(scratch, 'followthrough-wave8-webgl-policy.txt');
  fs.writeFileSync(file, policy);
  const sha = createHash('sha256').update(policy).digest('hex');
  return [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--allow-file-access-from-files',
    `--user-data-dir=${fs.mkdtempSync(path.join(scratch, 'followthrough-wave8-chrome-'))}`,
    `--hatch-webgl-allowed-domains-file=${file}`,
    `--hatch-webgl-allowed-domains-sha256=${sha}`,
    `--remote-debugging-port=${debugPort}`,
    '--window-size=1440,900',
    firstUrl,
  ];
}

const pageUrl = (page) => `file://${ROOT}/${page}`;

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    };
  }
  async call(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    const done = new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
    this.ws.send(JSON.stringify({ id, method, params }));
    return done;
  }
  async evaluate(expression) {
    const { result } = await this.call('Runtime.evaluate', { expression, returnByValue: true });
    if (result.exceptionDetails) throw new Error(`evaluate failed: ${JSON.stringify(result.exceptionDetails)}`);
    return result.value;
  }
  close() { try { this.ws.close(); } catch { /* already closed */ } }
}

// [name, page, width, mobile, scrollY fraction of page height (0 = top)]
const SHOTS = MODE === 'before' ? [
  ['before-empty-1440', 'index.html', 1440, false, 0],
  ['before-empty-390', 'index.html', 390, true, 0],
  ['before-meetings-1440', 'index.html?demo=1', 1440, false, 0],
  ['before-meetings-390', 'index.html?demo=1', 390, true, 0],
  ['before-detail-1440', 'index.html?demo=1#/meeting/sample-standup', 1440, false, 0],
] : [
  ['rework-landing-hero-1440', 'landing.html', 1440, false, 0],
  ['rework-landing-hero-768', 'landing.html', 768, false, 0],
  ['rework-landing-hero-390', 'landing.html', 390, true, 0],
  ['rework-landing-story-1440', 'landing.html', 1440, false, 0.30],
  ['rework-landing-story-mid-1440', 'landing.html', 1440, false, 0.45],
  ['rework-landing-story-end-1440', 'landing.html', 1440, false, 0.60],
  ['rework-landing-story-390', 'landing.html', 390, true, 0.45],
  ['rework-landing-close-1440', 'landing.html', 1440, false, 1],
  ['rework-landing-close-390', 'landing.html', 390, true, 1],
  ['rework-app-empty-1440', 'index.html', 1440, false, 0],
  ['rework-app-empty-390', 'index.html', 390, true, 0],
  ['rework-app-meetings-1440', 'index.html?demo=1', 1440, false, 0],
  ['rework-app-meetings-390', 'index.html?demo=1', 390, true, 0],
  ['rework-app-detail-1440', 'index.html?demo=1#/meeting/sample-standup', 1440, false, 0],
  ['rework-app-detail-390', 'index.html?demo=1#/meeting/sample-standup', 390, true, 0],
  ['rework-app-new-1440', 'index.html#/new', 1440, false, 0],
  ['rework-app-new-390', 'index.html#/new', 390, true, 0],
  ['rework-app-attention-1440', 'index.html?demo=1#/attention', 1440, false, 0],
  ['rework-app-settings-1440', 'index.html#/settings', 1440, false, 0],
  ['rework-about-1440', 'docs/redesign/wave8/about.html', 1440, false, 0],
  ['rework-about-390', 'docs/redesign/wave8/about.html', 390, true, 0],
];

async function connect() {
  let wsUrl = null;
  for (let i = 0; i < 150; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
    } catch { /* not up yet */ }
    await delay(200);
  }
  if (!wsUrl) throw new Error('Chrome DevTools did not come up');
  const cdp = new Cdp(wsUrl);
  await cdp.call('Page.enable');
  await cdp.call('Runtime.enable');
  return cdp;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const firstUrl = pageUrl(SHOTS[0][1]);
  const chrome = spawn(CHROME, chromeArgs(DEBUG_PORT, firstUrl));
  try {
    let cdp = await connect();
    let shotNo = 0;
    for (let shotIdx = 0; shotIdx < SHOTS.length; shotIdx++) {
      const [name, page, width, mobile, frac] = SHOTS[shotIdx];
      shotNo++;
      if (shotIdx < START) continue;
      if (ONLY && !name.includes(ONLY)) continue;
      // One detached renderer must not kill the whole set: each shot
      // is attempted on its own, and a dead target is reconnected
      // before the next shot. This VM kills renderers under load.
      try {
        await cdp.call('Emulation.setDeviceMetricsOverride', {
          width, height: 844, deviceScaleFactor: 2, mobile,
        });
        const [base, hash] = page.split('#');
        const sep = base.includes('?') ? '&' : '?';
        const shotUrl = `${base}${sep}t=${++shotNo}${hash ? `#${hash}` : ''}`;
        await cdp.call('Page.navigate', { url: pageUrl(shotUrl) });
        await delay(3000);
        if (frac > 0) {
          await cdp.evaluate(`window.scrollTo(0, document.body.scrollHeight * ${frac});`);
          await delay(1800);
        }
        const { data } = await cdp.call('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
        const overflow = await cdp.evaluate(`document.documentElement.scrollWidth > document.documentElement.clientWidth`);
        const consoleErrors = await cdp.evaluate(`(window.__ftErrors || []).length`);
        console.log(`${name}.png  overflow=${overflow}  pageErrors=${consoleErrors}`);
      } catch (err) {
        console.log(`${name}.png  FAILED ${String(err.message || err).split('\n')[0]}`);
        try { cdp.close(); } catch { /* already dead */ }
        try { cdp = await connect(); } catch (err2) {
          console.log(`reconnect failed: ${String(err2.message || err2).split('\n')[0]}`);
          break;
        }
      }
    }
    cdp.close();
  } finally {
    chrome.kill('SIGTERM');
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
