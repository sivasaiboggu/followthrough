// Wave 7 renders: every view at 1440 and 390, plus the two empty
// states with no demo data. Usage: node docs/redesign/wave7/shots.mjs
// Writes docs/redesign/wave7/screenshots/*.png (local only).
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'docs/redesign/wave7/screenshots');
const CHROME = process.env.CHROME_BIN
  || ['/opt/meta-chromium/chrome', '/usr/bin/chromium-browser', 'google-chrome']
    .find((c) => c.startsWith('/') ? fs.existsSync(c) : true);

function chromeArgs(debugPort, firstUrl) {
  const policy = 'hatch-webgl-allowed-domains-v1\nexample.com\n';
  const file = path.join(os.tmpdir(), 'followthrough-webgl-policy.txt');
  fs.writeFileSync(file, policy);
  const sha = createHash('sha256').update(policy).digest('hex');
  return [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--allow-file-access-from-files',
    `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'followthrough-chrome-'))}`,
    `--hatch-webgl-allowed-domains-file=${file}`,
    `--hatch-webgl-allowed-domains-sha256=${sha}`,
    `--remote-debugging-port=${debugPort}`,
    '--window-size=1440,900',
    firstUrl,
  ];
}

const pageUrl = (page) => `file://${ROOT}/${page}`;
const DEBUG_PORT = 9232;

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

const SHOTS = [
  ['meetings-1440', 'index.html?demo=1', 1440, false],
  ['meeting-detail-1440', 'index.html?demo=1#/meeting/sample-standup', 1440, false],
  ['new-meeting-1440', 'index.html?demo=1#/new', 1440, false],
  ['attention-1440', 'index.html?demo=1#/attention', 1440, false],
  ['settings-1440', 'index.html?demo=1#/settings', 1440, false],
  ['meetings-390', 'index.html?demo=1', 390, true],
  ['meeting-detail-390', 'index.html?demo=1#/meeting/sample-standup', 390, true],
  ['new-meeting-390', 'index.html?demo=1#/new', 390, true],
  ['attention-390', 'index.html?demo=1#/attention', 390, true],
  ['settings-390', 'index.html?demo=1#/settings', 390, true],
  ['meetings-768', 'index.html?demo=1', 768, false],
  ['meeting-detail-768', 'index.html?demo=1#/meeting/sample-standup', 768, false],
  ['empty-meetings-1440', 'index.html', 1440, false],
  ['empty-attention-1440', 'index.html#/attention', 1440, false],
];

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const firstUrl = pageUrl('index.html?demo=1');
  const chrome = spawn(CHROME, chromeArgs(DEBUG_PORT, firstUrl));
  try {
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
    let shotNo = 0;
    for (const [name, page, width, mobile] of SHOTS) {
      await cdp.call('Emulation.setDeviceMetricsOverride', {
        width, height: 844, deviceScaleFactor: 2, mobile,
      });
      // The empty states need no stored meetings: the demo shots before
      // them seed the sample into localStorage, so clear it first.
      if (name.startsWith('empty-')) {
        await cdp.evaluate(`localStorage.clear()`);
      }
      const [base, hash] = page.split('#');
      const sep = base.includes('?') ? '&' : '?';
      const shotUrl = `${base}${sep}t=${++shotNo}${hash ? `#${hash}` : ''}`;
      await cdp.call('Page.navigate', { url: pageUrl(shotUrl) });
      // Readiness wait: poll until the app rendered (skeleton gone and
      // the page heading is present), up to 30s, then settle 300ms.
      for (let i = 0; i < 60; i++) {
        const ready = await cdp.evaluate(`!document.querySelector('.skeleton') && !!document.querySelector('.page-head, .card, .empty')`);
        if (ready) break;
        await delay(500);
      }
      await delay(900);
      const { data } = await cdp.call('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
      const overflow = await cdp.evaluate(`document.documentElement.scrollWidth > document.documentElement.clientWidth`);
      console.log(`${name}.png  overflow=${overflow}`);
    }
    cdp.close();
  } finally {
    chrome.kill('SIGTERM');
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
