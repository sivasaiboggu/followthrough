// Wave 7 checks: contrast audit of every view at 1440 and 390, plus
// scrolled captures of the action thread at 390, the drawn strike
// after checking an action off, and a real click on a date chip to
// verify the native picker. Local only, never pushed as images.
// Usage: node docs/redesign/wave7/checks.mjs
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
const DEBUG_PORT = 9233;

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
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
    const { result } = await this.call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(`evaluate failed: ${JSON.stringify(result.exceptionDetails)}`);
    return result.value;
  }
  close() { try { this.ws.close(); } catch { /* already closed */ } }
}

// Contrast audit: every element with direct text, computed color
// against the first non-transparent ancestor background.
const AUDIT = `(() => {
  function parse(c) {
    const m = c.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const [r, g, b, a] = m[1].split(',').map(Number);
    return { r, g, b, a: a === undefined ? 1 : a };
  }
  function lum({ r, g, b }) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function bgOf(el) {
    let n = el;
    while (n) {
      const bg = parse(getComputedStyle(n).backgroundColor);
      if (bg && bg.a > 0) return bg;
      n = n.parentElement;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  }
  const bad = [];
  let nodes = 0;
  let small = 0;
  document.querySelectorAll('body *').forEach((el) => {
    const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!text) return;
    nodes++;
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    if (size < 12) small++;
    const fg = parse(cs.color);
    const bg = bgOf(el);
    if (!fg) return;
    const l1 = lum(fg) + 0.05;
    const l2 = lum(bg) + 0.05;
    const ratio = Math.max(l1, l2) / Math.min(l1, l2);
    if (ratio < 4.5) bad.push(el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0] + ' "' + el.textContent.trim().slice(0, 40) + '" ' + ratio.toFixed(2) + ':1');
  });
  return { nodes, small, bad: bad.slice(0, 10) };
})()`;

const PAGES = [
  ['meetings', 'index.html?demo=1'],
  ['detail', 'index.html?demo=1#/meeting/sample-standup'],
  ['new', 'index.html?demo=1#/new'],
  ['attention', 'index.html?demo=1#/attention'],
  ['settings', 'index.html?demo=1#/settings'],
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
    let n = 0;
    for (const [name, page] of PAGES) {
      for (const width of [1440, 390]) {
        await cdp.call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 2, mobile: width < 600 });
        const [base, hash] = page.split('#');
        const sep = base.includes('?') ? '&' : '?';
        await cdp.call('Page.navigate', { url: pageUrl(`${base}${sep}t=${++n}${hash ? `#${hash}` : ''}`) });
        for (let i = 0; i < 60; i++) {
          const ready = await cdp.evaluate(`!document.querySelector('.skeleton') && !!document.querySelector('.page-head, .card, .empty')`);
          if (ready) break;
          await delay(500);
        }
        await delay(300);
        const audit = await cdp.evaluate(AUDIT);
        console.log(`${name} ${width}: ${audit.nodes} text nodes, ${audit.small} under 12px, ${audit.bad.length} under 4.5:1`);
        for (const b of audit.bad) console.log('  ' + b);
      }
    }
    // Thread at 390: scroll the action ledger into view and capture.
    await cdp.call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await cdp.call('Page.navigate', { url: pageUrl(`index.html?demo=1&t=${++n}#/meeting/sample-standup`) });
    for (let i = 0; i < 60; i++) {
      const ready = await cdp.evaluate(`!document.querySelector('.skeleton') && !!document.querySelector('.page-head, .card, .empty')`);
      if (ready) break;
      await delay(500);
    }
    await delay(300);
    await cdp.evaluate(`document.querySelector('.ledger.thread').scrollIntoView({ block: 'start' })`);
    await delay(700);
    let shot = await cdp.call('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, 'detail-actions-390.png'), Buffer.from(shot.data, 'base64'));
    // Thread attachment: the thread line x must sit left of every
    // action row, and each knot must sit on the line.
    const thread = await cdp.evaluate(`(() => {
      const ledger = document.querySelector('.ledger.thread');
      const lr = ledger.getBoundingClientRect();
      const rows = [...document.querySelectorAll('.action-row')].slice(0, 3).map((r) => {
        const rr = r.getBoundingClientRect();
        const cs = getComputedStyle(r, '::before');
        return { rowLeft: Math.round(rr.left), rowTop: Math.round(rr.top) };
      });
      const threadX = Math.round(lr.left + 7);
      return { threadX, ledgerLeft: Math.round(lr.left), rows };
    })()`);
    console.log('thread 390:', JSON.stringify(thread));
    // Check an action off: the strike draws through the task.
    await cdp.evaluate(`document.querySelector('.action-row .check').click()`);
    await delay(500);
    shot = await cdp.call('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, 'detail-checked-390.png'), Buffer.from(shot.data, 'base64'));
    const strike = await cdp.evaluate(`(() => {
      const task = document.querySelector('.action-row.done .action-task');
      if (!task) return { done: false };
      const cs = getComputedStyle(task, '::after');
      return { done: true, afterWidth: cs.width, afterBg: cs.backgroundColor, transform: cs.transform };
    })()`);
    console.log('strike 390:', JSON.stringify(strike));
    // Date picker, by a real interaction: click the date chip the way
    // a person would, then check the invisible native input took focus
    // and is the hit target under the pointer, and ask it to open its
    // picker. Headless Chrome may not paint the native picker popup,
    // so the focus, hit target and showPicker result are the record.
    await cdp.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 844, deviceScaleFactor: 2, mobile: false });
    await cdp.call('Page.navigate', { url: pageUrl(`index.html?demo=1&t=${++n}#/meeting/sample-standup`) });
    for (let i = 0; i < 60; i++) {
      const ready = await cdp.evaluate(`!document.querySelector('.skeleton') && !!document.querySelector('.page-head, .card, .empty')`);
      if (ready) break;
      await delay(500);
    }
    await delay(900);
    const chip = await cdp.evaluate(`(() => {
      const input = document.querySelector('.date-chip input');
      if (!input) return null;
      const r = input.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    })()`);
    console.log('date chip at:', JSON.stringify(chip));
    await cdp.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: chip.x, y: chip.y, button: 'left', clickCount: 1 });
    await cdp.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: chip.x, y: chip.y, button: 'left', clickCount: 1 });
    await delay(300);
    const picker = await cdp.evaluate(`(() => {
      const input = document.querySelector('.date-chip input');
      const el = document.elementFromPoint(${chip.x}, ${chip.y});
      const out = {
        focused: document.activeElement === input,
        hitTargetIsInput: el === input,
        chipHasFocusRing: getComputedStyle(input.closest('.date-chip')).boxShadow !== 'none',
      };
      try { input.showPicker(); out.showPicker = 'called'; }
      catch (e) { out.showPicker = 'threw ' + e.name; }
      return out;
    })()`);
    console.log('date picker:', JSON.stringify(picker));
    shot = await cdp.call('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, 'detail-date-1440.png'), Buffer.from(shot.data, 'base64'));
    // Wave 7 scene: the thread marks the notebook page, the light
    // pools on the desk, and the empty state sits as one centred page.
    await cdp.evaluate(`localStorage.clear()`);
    await cdp.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 844, deviceScaleFactor: 2, mobile: false });
    await cdp.call('Page.navigate', { url: pageUrl(`index.html?t=${++n}`) });
    for (let i = 0; i < 60; i++) {
      const ready = await cdp.evaluate(`!document.querySelector('.skeleton') && !!document.querySelector('.page-head, .card, .empty')`);
      if (ready) break;
      await delay(500);
    }
    await delay(900);
    const scene = await cdp.evaluate(`(() => {
      const svg = document.querySelector('.empty-scene.arch');
      const box = document.querySelector('.empty');
      const inner = svg ? svg.innerHTML : '';
      return {
        arch: !!svg,
        caveat: document.fonts.check('600 20px Caveat'),
        bookmark: inner.includes('M196,170 L202,170'),
        pool: inner.includes('rx="84"'),
        strayDots: ['cx="20" cy="64"', 'cx="300" cy="88"'].some((d) => inner.includes(d)),
        emptyMaxWidth: getComputedStyle(box).maxWidth,
      };
    })()`);
    console.log('wave7 scene:', JSON.stringify(scene));
    cdp.close();
  } finally {
    chrome.kill('SIGTERM');
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
