// The thread, in three dimensions: one green thread that breathes slowly
// and changes shape as the reader scrolls through the story.
//   chapter 1: a tangled spool (the transcript arrives as a knot of words)
//   chapter 2: a trefoil knot (each action tied to its owner)
//   chapter 3: a check mark (the task lands where work lives)
//
// One persistent WebGL world, one canvas. The morph is a real vertex
// lerp between three tube geometries with identical vertex counts, so
// nothing teleports. No spin on the calm chapter: the thread stops
// turning once the check arrives. Under prefers-reduced-motion the
// world renders one still frame of the spool and the story reads as
// plain stacked copy. If WebGL fails, the canvas hides and the copy
// still reads.

import * as THREE from '../vendor/three.module.js';

const THREAD_GREEN = 0x007948;
const INK = 0x0C1C16;
const PAPER = 0xFAF7EF;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function spoolPoints(count) {
  const rng = mulberry32(7);
  const pts = [];
  let p = new THREE.Vector3(1.4, 0.4, 0.6);
  let dir = new THREE.Vector3(0.3, 0.8, 0.5).normalize();
  for (let i = 0; i < count; i++) {
    pts.push(p.clone());
    const jitter = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(0.9);
    dir.add(jitter).normalize();
    p = p.clone().addScaledVector(dir, 0.32);
    // Pull back toward the ball so the walk stays a tangle, not a line.
    const r = p.length();
    const target = 1.5 + Math.sin(i * 0.11) * 0.35;
    p.multiplyScalar(1 + (target - r) * 0.08);
  }
  return pts;
}

function knotPoints(count) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const t = (i / (count - 1)) * Math.PI * 2;
    pts.push(new THREE.Vector3(
      (Math.sin(t) + 2 * Math.sin(2 * t)) * 0.55,
      (Math.cos(t) - 2 * Math.cos(2 * t)) * 0.55,
      -Math.sin(3 * t) * 0.55,
    ));
  }
  return pts;
}

function checkPoints(count) {
  const corner = new THREE.Vector3(-0.5, -0.9, 0);
  const a = new THREE.Vector3(-1.7, 0.1, 0);
  const b = new THREE.Vector3(1.7, 1.1, 0);
  const pts = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    let p;
    if (t < 0.38) {
      const u = t / 0.38;
      const e = u * u * (3 - 2 * u);
      p = a.clone().lerp(corner, e);
    } else {
      const u = (t - 0.38) / 0.62;
      const e = u * u * (3 - 2 * u);
      p = corner.clone().lerp(b, e);
    }
    p.z = Math.sin(t * Math.PI) * 0.25;
    pts.push(p);
  }
  return pts;
}

// Static fallback for the story stage when WebGL is unavailable: the
// spool drawn as one SVG path from the same seeded points, so the
// stage is never an empty frame.
export function spoolSvgPath() {
  const pts = spoolPoints(280);
  const W = 400;
  const H = 400;
  const PAD = 24;
  // Normalise the walk into the frame: centre it and scale it to fit,
  // so the tangle reads whole instead of drifting off one edge.
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const scale = Math.min((W - PAD * 2) / (maxX - minX), (H - PAD * 2) / (maxY - minY));
  const d = pts.map((p, i) => {
    const x = PAD + (p.x - minX) * scale + ((W - PAD * 2) - (maxX - minX) * scale) / 2;
    const y = PAD + (p.y - minY) * scale + ((H - PAD * 2) - (maxY - minY) * scale) / 2;
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return d;
}
// Pure geometry, exported so the test suite can check the morph
// without a GPU: the three shapes must share one vertex count, and
// the lerp between them must land exactly between them.
export const THREAD_TUBE_SEGMENTS = 300;
export const THREAD_RADIAL_SEGMENTS = 8;
// A tube's index count: every tubular segment across every radial
// segment draws two triangles, six indices each.
export const TUBE_INDEX_COUNT = THREAD_TUBE_SEGMENTS * THREAD_RADIAL_SEGMENTS * 6;

// The camera travels along the thread as it untangles: far and level
// over the spool, closer and to the side for the knot, close and level
// again for the check. Pure, so the tests can check the path without
// a GPU. Progress 0 is the spool, 1 the knot, 2 the check.
export const CAMERA_KEYS = [
  { p: 0, pos: [0, 0.4, 8.6], look: [0, 0, 0] },
  { p: 1, pos: [1.8, 0.7, 5.6], look: [0.2, 0, 0] },
  { p: 2, pos: [0, -0.2, 4.8], look: [0, 0.1, 0] },
];

function smooth01(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export function cameraPath(progress) {
  const p = Math.max(0, Math.min(2, progress));
  const from = Math.min(1, Math.floor(p));
  const to = Math.min(2, from + 1);
  const t = smooth01(p - from);
  const a = CAMERA_KEYS[from];
  const b = CAMERA_KEYS[to];
  const lerp3 = (u, v) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, u[2] + (v[2] - u[2]) * t];
  return { pos: lerp3(a.pos, b.pos), look: lerp3(a.look, b.look) };
}

// The route draws itself: the thread is drawn from its start, and the
// drawn share grows with the scroll. At rest a third of the spool is
// already drawn, so the stage never opens empty; at the check the
// whole thread is drawn. Under reduced motion the world draws whole.
export function routeIndexCount(progress, reduced = false) {
  if (reduced) return TUBE_INDEX_COUNT;
  const t = Math.max(0, Math.min(1, progress / 2));
  return Math.floor(TUBE_INDEX_COUNT * (0.35 + 0.65 * t));
}

export function buildThreadShapes() {
  const COUNT = 301;
  return [spoolPoints(COUNT), knotPoints(COUNT), checkPoints(COUNT)].map((pts) => {
    const closed = pts[0].distanceTo(pts[pts.length - 1]) < 0.01;
    const curve = new THREE.CatmullRomCurve3(pts, closed);
    return new THREE.TubeGeometry(curve, THREAD_TUBE_SEGMENTS, 0.055, THREAD_RADIAL_SEGMENTS, false);
  });
}

export function lerpPositions(a, b, t, out) {
  for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * t;
  return out;
}

export function initThreadWorld(canvas, onReady) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    // preserveDrawingBuffer keeps the drawn thread readable from the
    // page (screenshots and the live-render check), at no cost this
    // small scene can feel.
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch (err) {
    canvas.hidden = true;
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(PAPER, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const startCam = cameraPath(0);
  camera.position.set(...startCam.pos);
  camera.lookAt(...startCam.look);

  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(3, 4, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xFAF7EF, 0.5);
  fill.position.set(-4, -2, 3);
  scene.add(fill);

  const COUNT = 301;
  const shapes = buildThreadShapes();
  const arrays = shapes.map((g) => g.attributes.position.array);
  const live = shapes[0].clone();
  const thread = new THREE.Mesh(
    live,
    new THREE.MeshStandardMaterial({ color: THREAD_GREEN, roughness: 0.55, metalness: 0 }),
  );
  const group = new THREE.Group();
  group.add(thread);
  scene.add(group);

  // Three small ink knots that tie on during chapter 2.
  const knots = [];
  const knotGeo = new THREE.SphereGeometry(0.13, 20, 16);
  const knotMat = new THREE.MeshStandardMaterial({ color: INK, roughness: 0.6, metalness: 0 });
  const knotSpots = [
    new THREE.Vector3(0.4, 1.15, 0.4),
    new THREE.Vector3(-1.05, 0.1, -0.3),
    new THREE.Vector3(0.9, -0.9, 0.3),
  ];
  for (const spot of knotSpots) {
    const knot = new THREE.Mesh(knotGeo, knotMat);
    knot.position.copy(spot);
    knot.scale.setScalar(0.001);
    group.add(knot);
    knots.push(knot);
  }

  let progress = 0; // 0 = spool, 1 = knot, 2 = check
  let morphDirty = true;
  let raf = 0;
  let running = false;
  let visible = true;
  const clock = new THREE.Clock();

  function applyMorph() {
    const clamped = Math.max(0, Math.min(2, progress));
    const from = Math.min(1, Math.floor(clamped));
    const t = clamped - from;
    const to = Math.min(2, from + 1);
    const a = arrays[from];
    const b = arrays[to];
    const out = live.attributes.position.array;
    lerpPositions(a, b, t, out);
    live.attributes.position.needsUpdate = true;
    live.computeVertexNormals();
    // The route draws itself as the scroll advances.
    live.setDrawRange(0, routeIndexCount(clamped, reduced));
    // Knots tie on through chapter 2 and stay tied. As the thread
    // untangles they part: each knot drifts away from the centre, so
    // the tangle opens instead of sitting still.
    const knotScale = Math.max(0, Math.min(1, clamped));
    const part = 1 + 0.35 * Math.max(0, Math.min(1, clamped));
    for (let i = 0; i < knots.length; i++) {
      knots[i].scale.setScalar(Math.max(0.001, knotScale));
      knots[i].position.copy(knotSpots[i]).multiplyScalar(part);
    }
    morphDirty = false;
  }

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function render() {
    const dt = Math.min(clock.getDelta(), 1 / 30);
    const t = clock.elapsedTime;
    // Breathe slowly, and only while the story is still unfolding.
    // Once the check arrives the thread rests: no spin, no pulse.
    const calm = Math.max(0, Math.min(1, progress - 1));
    const breathe = 1 + Math.sin(t * 0.9) * 0.025 * (1 - calm);
    group.scale.setScalar(breathe);
    if (!reduced) group.rotation.y += dt * 0.12 * (1 - calm);
    // The camera travels along the thread as it untangles.
    const cam = cameraPath(progress);
    camera.position.set(...cam.pos);
    camera.lookAt(...cam.look);
    if (morphDirty) applyMorph();
    renderer.render(scene, camera);
  }

  function frame() {
    if (!running) return;
    render();
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (running || reduced) return;
    running = true;
    clock.getDelta();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  const observer = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) start();
    else stop();
  });
  observer.observe(canvas);
  window.addEventListener('resize', resize);
  resize();
  applyMorph();
  if (reduced) {
    render();
  } else if (visible) {
    start();
  }
  if (typeof onReady === 'function') onReady();

  return {
    // progress: 0 spool, 1 knot, 2 check. Called by the scroll driver.
    setProgress(value) {
      const next = Math.max(0, Math.min(2, value));
      if (Math.abs(next - progress) > 0.0001) morphDirty = true;
      progress = next;
      if (reduced) render();
    },
    getProgress() { return progress; },
    renderStill() { applyMorph(); render(); },
    destroy() { stop(); observer.disconnect(); window.removeEventListener('resize', resize); renderer.dispose(); },
  };
}
