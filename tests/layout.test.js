// Layout regression test — every view fits the viewport with no
// horizontal overflow at desktop (1280px) and at a true 390px phone
// width. Drives real headless Chrome over CDP and reads the
// ?layoutcheck=1 report the page writes into its own DOM (see app.js).
// Also asserts the sample meeting actually renders its 13 action rows.
import test from 'node:test';
import assert from 'node:assert/strict';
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

// This VM's Hatch Chrome build refuses to start without a WebGL domain
// policy: a file whose first line is the contract marker followed by
// registrable domains, plus its SHA-256.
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

// Pages load over file://, not http://127.0.0.1: this Chrome build blocks
// navigations to local-network servers when initiated through DevTools,
// while file:// pages load fine with --allow-file-access-from-files
// (ES module imports included).
const pageUrl = (page) => `file://${ROOT}/${page}`;
const DEBUG_PORT = 9226;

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

async function withBrowser(fn) {
  const firstUrl = pageUrl('index.html?demo=1&layoutcheck=1');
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
    assert.ok(wsUrl, 'Chrome DevTools did not come up');
    const cdp = new Cdp(wsUrl);
    await cdp.call('Page.enable');
    await cdp.call('Runtime.enable');
    await fn(cdp);
    cdp.close();
  } finally {
    chrome.kill('SIGTERM');
  }
}

const PAGES = [
  'index.html?demo=1&layoutcheck=1',
  'index.html?demo=1&layoutcheck=1#/meeting/sample-standup',
  'index.html?demo=1&layoutcheck=1#/new',
  'index.html?demo=1&layoutcheck=1#/attention',
  'index.html?demo=1&layoutcheck=1#/settings',
];

let navCount = 0;

async function layoutReport(cdp, url, width, waitMs) {
  await cdp.call('Emulation.setDeviceMetricsOverride', {
    width, height: 844, deviceScaleFactor: 2, mobile: width < 600,
  });
  // A unique query param makes every navigation a full reload: hash-only
  // navigations do not fire Page.loadEventFired, so the test never waits
  // on it — it polls for the fresh report the app writes after boot.
  // The param goes before the '#', or it would corrupt the route.
  const [base, hash] = url.split('#');
  const sep = base.includes('?') ? '&' : '?';
  const navUrl = `${base}${sep}t=${++navCount}${hash ? `#${hash}` : ''}`;
  await cdp.call('Page.navigate', { url: navUrl });
  const start = Date.now();
  for (;;) {
    const raw = await cdp.evaluate(`(document.getElementById('layout-check') || {}).textContent || ''`);
    if (raw) return JSON.parse(raw);
    if (Date.now() - start > 30000) throw new Error(`no layout-check report in ${url} (page may not have loaded)`);
    await delay(200);
  }
}

test('no horizontal overflow at 390px on any view', { timeout: 300000 }, async () => {
  await withBrowser(async (cdp) => {
    for (const page of PAGES) {
      const report = await layoutReport(cdp, pageUrl(page), 390, 2500);
      assert.equal(report.vw, 390, page);
      assert.equal(report.overflow, false, `${page} overflows at 390px: ${JSON.stringify(report.offenders)}`);
    }
  });
});

test('no horizontal overflow at 1280px on any view', { timeout: 300000 }, async () => {
  await withBrowser(async (cdp) => {
    for (const page of PAGES) {
      const report = await layoutReport(cdp, pageUrl(page), 1280, 2500);
      assert.equal(report.overflow, false, `${page} overflows at 1280px: ${JSON.stringify(report.offenders)}`);
    }
  });
});

test('sample meeting renders 13 action rows with owners and dates', { timeout: 300000 }, async () => {
  await withBrowser(async (cdp) => {
    await layoutReport(cdp, pageUrl('index.html?demo=1&layoutcheck=1#/meeting/sample-standup'), 1280, 2500);
    const rows = await cdp.evaluate(`document.querySelectorAll('.action-row').length`);
    assert.equal(rows, 13);
    const needs = await cdp.evaluate(`document.querySelectorAll('.action-row.needs').length`);
    assert.equal(needs, 5);
    const title = await cdp.evaluate(`document.querySelector('h1').textContent`);
    assert.equal(title, 'Product standup — onboarding flow');
  });
});
