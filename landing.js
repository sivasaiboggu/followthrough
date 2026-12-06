// Landing page driver: the generative hero field, the result card loop,
// and the scroll-driven thread story (Three.js + GSAP ScrollTrigger).
// Everything here degrades cleanly: no WebGL, no GSAP, or reduced
// motion all leave a readable page behind.
import { createThreadField, THREAD_SEED } from './src/thread-field.js';
import { initThreadWorld, spoolSvgPath } from './src/thread-world.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Hero field: the chosen seed, embedded.
const heroCanvas = document.getElementById('thread-canvas');
if (heroCanvas) {
  try {
    createThreadField(heroCanvas, { seed: THREAD_SEED });
  } catch (err) {
    window.__ftErrors.push(`thread field: ${err.message}`);
  }
}

// Result card loop: finished first, then the three steps arrive 700ms
// apart and hold. Restarts on pointer enter. Pause button stops it,
// and reduced motion shows the finished card with no loop.
const card = document.getElementById('hero-card');
const pauseBtn = document.getElementById('hero-card-pause');
if (card && pauseBtn) {
  const steps = [...card.querySelectorAll('[data-step]')];
  let paused = reduced;
  let timers = [];
  let cardVisible = true;

  function clearTimers() {
    for (const t of timers) clearTimeout(t);
    timers = [];
  }

  function showAll() {
    for (const step of steps) step.classList.add('is-shown');
  }

  function play() {
    clearTimers();
    for (const step of steps) step.classList.remove('is-shown');
    if (paused || !cardVisible) { showAll(); return; }
    showAll();
    // Finished first, hold, then the steps arrive 700ms apart and
    // hold again before the loop replays.
    timers.push(setTimeout(() => {
      for (const step of steps) step.classList.remove('is-shown');
      steps.forEach((step, i) => {
        timers.push(setTimeout(() => step.classList.add('is-shown'), 700 + i * 700));
      });
      timers.push(setTimeout(play, 700 + steps.length * 700 + 2400));
    }, 2400));
  }

  pauseBtn.addEventListener('click', () => {
    paused = !paused;
    pauseBtn.textContent = paused ? 'Play' : 'Pause';
    pauseBtn.setAttribute('aria-pressed', String(paused));
    if (paused) { clearTimers(); showAll(); }
    else play();
  });
  card.addEventListener('pointerenter', () => { if (!paused) play(); });
  const cardObserver = new IntersectionObserver((entries) => {
    cardVisible = entries[0].isIntersecting;
    if (cardVisible && !paused) play();
    else clearTimers();
  });
  cardObserver.observe(card);
  if (reduced) { showAll(); pauseBtn.textContent = 'Play'; pauseBtn.setAttribute('aria-pressed', 'true'); }
  else play();
}

// Scroll story: one thread, three shapes, driven by scroll.
const storyCanvas = document.getElementById('thread-canvas-3d');
const chapters = [...document.querySelectorAll('.story-chapter')];
if (storyCanvas && chapters.length === 3) {
  // The scroll story runs whether or not the 3D world exists. Without
  // WebGL the stage shows the spool as one still SVG thread instead of
  // an empty frame, and the chapters still change with the scroll.
  const world = initThreadWorld(storyCanvas);
  if (!world) {
    const stage = storyCanvas.parentElement;
    stage.insertAdjacentHTML('beforeend',
      `<svg class="story-fallback" viewBox="0 0 400 400" role="img" aria-label="A tangled green thread, drawn as one line">` +
      `<path d="${spoolSvgPath()}" fill="none" stroke="#007948" stroke-width="3" stroke-linecap="round"/></svg>`);
  }
  const setChapter = (progress) => {
    const active = progress < 0.66 ? 0 : progress < 1.33 ? 1 : 2;
    chapters.forEach((chapter, i) => chapter.classList.toggle('is-active', i === active));
    const readout = document.getElementById('story-readout');
    if (readout) readout.textContent = `Thread: ${['spool', 'knot', 'check'][active]}`;
  };

  if (reduced) {
    // No scroll choreography: the spool rests, all three chapters read.
    if (world) world.setProgress(0);
    chapters.forEach((chapter) => chapter.classList.add('is-active'));
  } else if (window.gsap && window.ScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);
    const state = { p: 0 };
    const apply = () => {
      if (world) world.setProgress(state.p);
      setChapter(state.p);
    };
    const mm = window.gsap.matchMedia();
    mm.add('(min-width: 701px)', () => {
      const tl = window.gsap.timeline({
        scrollTrigger: {
          trigger: '.story',
          start: 'top top',
          end: '+=1800',
          scrub: 1,
          pin: true,
          anticipatePin: 1,
        },
      });
      tl.to(state, { p: 2, duration: 1, ease: 'none', onUpdate: apply });
      return () => { tl.scrollTrigger.kill(); tl.kill(); };
    });
    mm.add('(max-width: 700px)', () => {
      const trigger = window.ScrollTrigger.create({
        trigger: '.story',
        start: 'top 70%',
        end: 'bottom 30%',
        scrub: true,
        onUpdate: (self) => {
          state.p = self.progress * 2;
          apply();
        },
      });
      return () => { trigger.kill(); };
    });
    apply();
  } else {
    window.__ftErrors.push('story: GSAP or ScrollTrigger missing, thread rests as the spool');
    if (world) world.setProgress(0);
  }
}
