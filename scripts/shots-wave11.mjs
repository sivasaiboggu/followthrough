// Wave 11 before/after screenshots: landing + app views at 1440, 768
// and 390, with an overflow and console-error report per shot.
// Usage: node scripts/shots-wave11.mjs <outdir>
// Writes PNGs plus report.json into the outdir. Binary output only;
// never pushed, never committed.
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url)) + '/..';
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'shots/wave11-after'));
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
const DEBUG_PORT = 9228;

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.errors = [];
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
        if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
          this.errors.push(msg.params.entry.text);
        }
        if (msg.method === 'Runtime.exceptionThrown') {
          this.errors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
        }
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

// [name, page, width, mobile]
const FILTER = process.argv[3] || '';
const SHOTS = [
  ['landing-1440', 'landing.html', 1440, false],
  ['landing-768', 'landing.html', 768, false],
  ['landing-390', 'landing.html', 390, true],
  ['empty-1440', 'index.html', 1440, false],
  ['empty-390', 'index.html', 390, true],
  ['meetings-1440', 'index.html?demo=1', 1440, false],
  ['meetings-768', 'index.html?demo=1', 768, false],
  ['meetings-390', 'index.html?demo=1', 390, true],
  ['meeting-detail-1440', 'index.html?demo=1#/meeting/sample-standup', 1440, false],
  ['meeting-detail-768', 'index.html?demo=1#/meeting/sample-standup', 768, false],
  ['meeting-detail-390', 'index.html?demo=1#/meeting/sample-standup', 390, true],
  ['new-meeting-1440', 'index.html?demo=1#/new', 1440, false],
  ['new-meeting-390', 'index.html?demo=1#/new', 390, true],
  ['attention-1440', 'index.html?demo=1#/attention', 1440, false],
  ['attention-390', 'index.html?demo=1#/attention', 390, true],
  ['settings-1440', 'index.html?demo=1#/settings', 1440, false],
  ['settings-390', 'index.html?demo=1#/settings', 390, true],
];

async function connect() {
  for (let i = 0; i < 150; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page) {
        const cdp = new Cdp(page.webSocketDebuggerUrl);
        await cdp.call('Page.enable');
        await cdp.call('Runtime.enable');
        await cdp.call('Log.enable');
        return cdp;
      }
    } catch { /* not up yet */ }
    await delay(200);
  }
  throw new Error('Chrome DevTools did not come up');
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const firstUrl = pageUrl('landing.html');
  const chrome = spawn(CHROME, chromeArgs(DEBUG_PORT, firstUrl));
  const report = [];
  try {
    let cdp = await connect();
    let shotNo = 0;
    for (const [name, page, width, mobile] of SHOTS.filter((s) => !FILTER || s[0] === FILTER)) {
      try {
        await cdp.call('Emulation.setDeviceMetricsOverride', {
          width, height: 844, deviceScaleFactor: 2, mobile,
        });
        const [base, hash] = page.split('#');
        const sep = base.includes('?') ? '&' : '?';
        const shotUrl = `${base}${sep}t=${++shotNo}${hash ? `#${hash}` : ''}`;
        cdp.errors = [];
        await cdp.call('Page.navigate', { url: pageUrl(shotUrl) });
        await delay(3000);
        const { data } = await cdp.call('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
        const overflow = await cdp.evaluate(`document.documentElement.scrollWidth > document.documentElement.clientWidth`);
        const pageErrors = await cdp.evaluate(`(window.__ftErrors || []).join(' | ')`);
        const errs = [...cdp.errors];
        if (pageErrors) errs.push(pageErrors);
        report.push({ name, width, overflow, errors: errs });
        console.log(`${name}.png  overflow=${overflow} errors=${errs.length}${errs.length ? ' ' + errs.join(' | ') : ''}`);
      } catch (err) {
        // A detached target after a navigation kills the session: reconnect
        // and record the shot as failed instead of losing the whole run.
        report.push({ name, width, overflow: null, errors: [`shot failed: ${err.message}`] });
        console.log(`${name}.png  SHOT FAILED: ${err.message}`);
        try { cdp.close(); } catch { /* already closed */ }
        cdp = await connect();
      }
    }
    cdp.close();
  } finally {
    chrome.kill('SIGTERM');
  }
  const existing = fs.existsSync(path.join(OUT, 'report.json'))
    ? JSON.parse(fs.readFileSync(path.join(OUT, 'report.json'), 'utf8')) : [];
  const merged = [...existing.filter((r) => !report.some((n) => n.name === r.name)), ...report];
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(merged, null, 2) + '\n');
}

main().catch((err) => { console.error(err); process.exit(1); });
