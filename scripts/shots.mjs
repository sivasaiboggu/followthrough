// Real Chrome renders for review: desktop 1280px + phone 390px for
// every view, with the sample meeting loaded. Run: node scripts/shots.mjs
// Writes screenshots/*.png.
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url)) + '/..';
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
    '--window-size=1280,900',
    firstUrl,
  ];
}

const pageUrl = (page) => `file://${ROOT}/${page}`;
const DEBUG_PORT = 9227;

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

  async waitForEvent(method, timeoutMs = 30000) {
    const start = Date.now();
    for (;;) {
      const i = this.events.findIndex((e) => e.method === method);
      if (i >= 0) return this.events.splice(i, 1)[0];
      if (Date.now() - start > timeoutMs) throw new Error(`timed out waiting for ${method}`);
      await delay(100);
    }
  }

  async evaluate(expression) {
    const { result } = await this.call('Runtime.evaluate', { expression, returnByValue: true });
    if (result.exceptionDetails) throw new Error(`evaluate failed: ${JSON.stringify(result.exceptionDetails)}`);
    return result.value;
  }

  close() { try { this.ws.close(); } catch { /* already closed */ } }
}

const SHOTS = [
  ['meetings-desktop', 'index.html?demo=1', 1280, false],
  ['meeting-detail-desktop', 'index.html?demo=1#/meeting/sample-standup', 1280, false],
  ['new-meeting-desktop', 'index.html?demo=1#/new', 1280, false],
  ['attention-desktop', 'index.html?demo=1#/attention', 1280, false],
  ['settings-desktop', 'index.html?demo=1#/settings', 1280, false],
  ['meetings-mobile', 'index.html?demo=1', 390, true],
  ['meeting-detail-mobile', 'index.html?demo=1#/meeting/sample-standup', 390, true],
  ['new-meeting-mobile', 'index.html?demo=1#/new', 390, true],
  ['meetings-1440', 'index.html?demo=1', 1440, false],
  ['meeting-detail-1440', 'index.html?demo=1#/meeting/sample-standup', 1440, false],
  ['meetings-768', 'index.html?demo=1', 768, false],
  ['meeting-detail-768', 'index.html?demo=1#/meeting/sample-standup', 768, false],
];

async function main() {
  fs.mkdirSync(path.join(ROOT, 'screenshots'), { recursive: true });
  const firstUrl = pageUrl('index.html?demo=1');
  const chrome = spawn(CHROME, chromeArgs(DEBUG_PORT, firstUrl));
  try {
    let wsUrl = null;
    // Cold start on a loaded VM can take well over 10 seconds before
    // DevTools listens; a short poll budget failed the suite on the
    // first run and passed warm. 30 seconds costs nothing when Chrome
    // is up in two.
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
      // Unique param per shot: every navigation is a full reload, so
      // hash-only navigations (which never fire loadEventFired) are not
      // a problem - a fixed wait after navigate is enough. The param
      // goes before the '#', or it would corrupt the route.
      const [base, hash] = page.split('#');
      const sep = base.includes('?') ? '&' : '?';
      const shotUrl = `${base}${sep}t=${++shotNo}${hash ? `#${hash}` : ''}`;
      await cdp.call('Page.navigate', { url: pageUrl(shotUrl) });
      await delay(2500);
      const { data } = await cdp.call('Page.captureScreenshot', { format: 'png' });
      const out = path.join(ROOT, 'screenshots', `${name}.png`);
      fs.writeFileSync(out, Buffer.from(data, 'base64'));
      const overflow = await cdp.evaluate(`document.documentElement.scrollWidth > document.documentElement.clientWidth`);
      console.log(`${name}.png  overflow=${overflow}`);
    }
    cdp.close();
  } finally {
    chrome.kill('SIGTERM');
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
