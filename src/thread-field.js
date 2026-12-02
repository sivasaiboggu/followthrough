// The Thread Remembers: a seeded generative field for the FollowThrough
// hero. Ink strokes drift along a slow sine current; three red threads
// weave through them and stay whole. Same seed, same page, every time.
// Philosophy: docs/redesign/wave8/thread-philosophy.md
//
// No dependencies, plain canvas. The hero embeds the chosen seed;
// the studio (docs/redesign/wave8/thread-studio.html) explores seeds
// with live controls for seed, speed, line count and colour.
//
// Rules it keeps on its own:
// - fewer lines on a small screen (a phone is a smaller table)
// - pauses when the canvas leaves the screen
// - under prefers-reduced-motion it draws one still frame and stops

export const THREAD_SEED = 21;
export const THREAD_DEFAULTS = Object.freeze({
  seed: THREAD_SEED,
  speed: 1,
  lines: 900,
  color: 'both', // 'ink' | 'thread' | 'both'
});

const INK = '42, 38, 32';
const THREAD = '168, 50, 38';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Exported so the test suite can check the seed promise: the same
// seed always draws the same page.
export { mulberry32 as seededRandom };

export function createThreadField(canvas, opts = {}) {
  const params = { ...THREAD_DEFAULTS, ...opts };
  const ctx = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rng = mulberry32(params.seed);
  // Seeded phases for the layered sine field: the same seed draws the
  // same current.
  const phase = [rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2];
  let w = 0;
  let h = 0;
  let dpr = 1;
  let particles = [];
  let threads = [];
  let raf = 0;
  let running = false;
  let visible = true;
  let time = rng() * 100;
  let pointer = null;

  function fieldAngle(x, y) {
    const a = Math.sin(x * 0.0021 + phase[0] + time * 0.00012)
      + Math.cos(y * 0.0017 + phase[1])
      + Math.sin((x + y) * 0.0011 + phase[2]);
    let angle = a * 1.1 + phase[3] * 0.02;
    if (pointer) {
      const dx = x - pointer.x;
      const dy = y - pointer.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 14400) {
        const push = Math.atan2(dy, dx);
        const strength = (1 - Math.sqrt(d2) / 120) * 1.4;
        angle = angle * (1 - strength) + push * strength;
      }
    }
    return angle;
  }

  function lineBudget() {
    const small = w < 768;
    return Math.round(params.lines * (small ? 0.45 : 1));
  }

  function spawnParticle(anywhere) {
    return {
      x: anywhere ? rng() * w : (rng() < 0.5 ? rng() * w : (rng() < 0.5 ? -10 : w + 10)),
      y: anywhere ? rng() * h : (rng() < 0.5 ? rng() * h : (rng() < 0.5 ? -10 : h + 10)),
      life: 0,
      max: 60 + rng() * 120,
      step: 0.6 + rng() * 1.1,
    };
  }

  function spawnThread() {
    // Threads start anywhere on the page and run mostly across it,
    // the way a bookmark ribbon runs across an open notebook.
    const x = rng() * w * 0.6;
    const y = h * (0.2 + rng() * 0.6);
    return { x, y, pts: [[x, y]], step: 1.4 + rng() * 0.8, width: 1.6 + rng() * 0.6 };
  }

  function reset() {
    rng = mulberry32(params.seed);
    particles = Array.from({ length: lineBudget() }, () => spawnParticle(true));
    threads = params.color === 'ink' ? [] : [spawnThread(), spawnThread(), spawnThread()];
    time = rng() * 100;
  }

  function step() {
    time += 0.9 * params.speed;
    ctx.lineCap = 'round';
    // Fade the page a touch each frame so strokes leave a soft trail
    // instead of piling up into a solid block.
    ctx.fillStyle = 'rgba(245, 239, 227, 0.08)';
    ctx.fillRect(0, 0, w, h);
    if (params.color !== 'thread') {
      ctx.lineWidth = 1;
      for (const p of particles) {
        const a = fieldAngle(p.x, p.y);
        const nx = p.x + Math.cos(a) * p.step * params.speed;
        const ny = p.y + Math.sin(a) * p.step * params.speed;
        const fade = p.life < 20 ? p.life / 20 : 1 - (p.life - 20) / (p.max - 20);
        ctx.strokeStyle = `rgba(${INK}, ${Math.max(0, 0.16 * fade)})`;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        p.x = nx; p.y = ny; p.life += 1;
        if (p.life > p.max || p.x < -20 || p.x > w + 20 || p.y < -20 || p.y > h + 20) {
          Object.assign(p, spawnParticle(false));
        }
      }
    }
    if (params.color !== 'ink') {
      for (const t of threads) {
        const head = t.pts[t.pts.length - 1];
        // The thread follows the same current as the ink, but it is
        // pulled toward running across the page, and it turns back
        // from the top and bottom edges instead of leaving the page.
        let a = fieldAngle(head[0], head[1]) * 0.35;
        if (head[1] < 24) a = Math.abs(a);
        if (head[1] > h - 24) a = -Math.abs(a);
        const nx = head[0] + Math.cos(a) * t.step * params.speed;
        const ny = head[1] + Math.sin(a) * t.step * params.speed;
        t.pts.push([nx, ny]);
        if (t.pts.length > 520) t.pts.shift();
        ctx.strokeStyle = `rgba(${THREAD}, 0.75)`;
        ctx.lineWidth = t.width;
        ctx.beginPath();
        ctx.moveTo(t.pts[0][0], t.pts[0][1]);
        for (const [px, py] of t.pts) ctx.lineTo(px, py);
        ctx.stroke();
        if (nx > w + 30 || ny < -30 || ny > h + 30) Object.assign(t, spawnThread());
      }
    }
  }

  function frame() {
    if (!running) return;
    step();
    raf = requestAnimationFrame(frame);
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#F5EFE3';
    ctx.fillRect(0, 0, w, h);
    reset();
    // Warm the field up before the first paint, so the page arrives
    // drawn instead of empty, and a slow frame rate still shows the
    // threads at full length. Under reduced motion this is the whole
    // drawing: one still frame, no loop after it.
    for (let i = 0; i < 220; i++) step();
  }

  function start() {
    if (running) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  const observer = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (reduced) return;
    if (visible) start();
    else stop();
  });
  observer.observe(canvas);

  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);

  canvas.addEventListener('pointermove', (ev) => {
    const rect = canvas.getBoundingClientRect();
    pointer = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  });
  canvas.addEventListener('pointerleave', () => { pointer = null; });

  resize();
  if (!reduced && visible) start();

  return {
    setSeed(seed) { params.seed = seed; resize(); },
    setParams(next) { Object.assign(params, next); resize(); },
    getParams() { return { ...params }; },
    renderStatic() { resize(); },
    start,
    stop,
    destroy() { stop(); observer.disconnect(); ro.disconnect(); },
  };
}

if (typeof window !== 'undefined') {
  window.FollowThroughThreadField = { createThreadField, THREAD_SEED, THREAD_DEFAULTS };
}
