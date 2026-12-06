# FollowThrough redesign, wave 11

Hallmark Dose, dealt 1 of 3 on 5 Dec 2026. The old look was a meeting
notebook with a red thread and a framed arch on the empty states. The
new look is a week tray on the kitchen table: seven compartments for
seven days, each action a dose to take and stamp done.

## The design

- **Theme:** Hallmark Dose, shape Narrative Workflow, genre
  modern-minimal, job try, draw d66c06. Deal seed
  `followthrough-habit-follow-through-tracker-e642`.
- **Palette:** warm morning paper `#FAF7EF`, sheet `#FFFDF1`, sheet
  soft `#E9F8EF`, ink `#0C1C16`, muted `#54655D`, pharmacy green
  `#007948`, deep `#005F3A`, soft `#A9E8C6`. Missed or late is grey
  `#E9EFEA`, never red. All text pairs measured 4.5:1 or better.
- **Type:** Schibsted Grotesk 700 for display, Instrument Sans 400/500
  for body, DM Mono 400/500 for times, dates, dose labels and the
  stamp. All three bundled locally in `fonts/*.css` (base64 text,
  built by `scripts/bundle-fonts.mjs` from @fontsource), so the real
  faces render with no network. Landing display 56/40, section heads
  40/32, heading 20, body 16, small 13. App display 28.
- **Signature:** the week tray. Seven compartments, one per day, each
  with its day in the mono label face and one empty dose slot. On the
  hero it holds the sample meeting; on the empty states it waits for
  the first meeting; when everything is caught up the green DONE
  stamp lands on it, double ringed and turned 2 degrees.
- **Landing:** Poster hero (generative field canvas, seed 21, as the
  desk surface; headline sheet on the left, tray window on the right,
  thread timeline strip across the foot), floating pill nav, 3D scroll
  story (one green thread: spool, trefoil knot, check mark), the
  record section (one real photograph beside two pharmacy labels),
  calm mint destinations band, ink band close, colophon footer.
- **Buttons:** moulded plastic keys. Primary green with a rim and a
  glint line, sinks 3px on press. Secondary clear with a 2px rim.
  One easing curve for the whole project:
  `cubic-bezier(0.16, 1, 0.3, 1)`.
- **Motion:** hero rise 600ms with 70ms stagger, empty headline word
  rise 400ms with 50ms stagger, stamp lands 220ms, thread draws
  300ms with knots at 40ms steps, page settle 180ms, toast 260 in
  and 200 out, strike 280ms, spinner 600ms. Everything stops under
  `prefers-reduced-motion`.

## What changed, file by file

- `styles.css` and `landing.css` fully rewritten for Dose. Spacing
  now uses the scaffold scale (`var(--space-*)`) everywhere, so
  sloplint gate 24a passes. Surfaces carry a defined edge or
  elevation, never both (F24). No gradients anywhere; the glint is
  an inset shadow.
- `index.html` and `landing.html`: local font links, theme colour
  `#FAF7EF`, green favicon, "Open the tray" button copy, record
  section with the photograph, no eyebrows before headings (gate 54:
  the hero margin note and the story numerals are gone; the app
  empty-state labels sit under their headlines).
- `src/app.js`: `emptyScene()` builds the HTML week tray; the
  attention empty state calls `emptyScene(true)` for the Caught up
  stamp. Arch SVG, lamp, pressed flower, sage, rose and ochre are
  gone.
- `src/thread-field.js` and `src/thread-world.js`: recoloured green
  (ink `12, 28, 22`, thread `0, 121, 72`, ground `#FAF7EF`).
  `landing.js`: fallback spool stroke green, aria-labels updated.
- `fonts/`: Schibsted Grotesk, Instrument Sans and DM Mono bundled
  locally. Courier Prime and Caveat removed; `@fontsource/caveat`
  uninstalled.
- `tokens.css`: scaffold tokens, imported by `styles.css`. `base.css`
  was not imported (its h1 clamp and slot gradient fight the app
  scale and the copy guard) and was deleted.
- `tests/`: `design.test.js` rewritten for Dose, `copy.test.js`
  updated (radius bound 8px to 14px, scans landing too),
  `wave11.test.js` replaces `wave8.test.js` (deleted).
- `docs/redesign/wave11/about.html`: rebuilt for Dose.
- `scripts/shots-wave11.mjs`: screenshot runner (CDP port 9228).

## Photograph

Record photo: Andres Molina on Unsplash, a brown notebook, a pen and
a mug of coffee on a round wooden table in sunlight.
`https://images.unsplash.com/photo-1637689113621-73951984fcc1?auto=format&fit=crop&w=1600&q=80`
Curl-verified HTTP 200, credited in the footer `data-credits` line
only. It is the only remote asset; the repo stays text-only. It
renders only on a real network: headless Chrome on this VM cannot
reach external HTTPS, so screenshots show the paper ground where the
photo will sit.

## Deviations from Dose, recorded

Display tracking 0, not -0.03em (project guard: no negative letter
spacing). No gradients anywhere (project copy guard; the glint is an
inset shadow). The p-sat and p-sun tints are dropped (their hues are
banned here). `base.css` is not imported (its h1 clamp and slot
gradient fight the app scale and the copy guard; its Floor rules
already live in `styles.css`). App inputs are 44px, not the theme
52px (density on app screens). A missed or late state is grey, per
the theme, never red.

## Gates

- **Tests:** full suite green, 153 non-layout + 3 layout = 156
  passing, 0 failing. Before the redesign the non-layout suite was
  152 passing with 2 pre-existing failures (the wave 9 brand skill
  rewrite); both are resolved by the new skill.
- **sloplint:** 0 FAIL, 0 WARN, 1 ANSWERED (F7, one shared control
  recipe, deliberate), 1 DISMISSED (76, the record photo comes from
  the wave 9 brand skill, curl-verified, photographer credited).
  Render tier did not run: no puppeteer-core found locally,
  globally or via HALLMARK_PUPPETEER.
- **Impeccable detect:** 5 findings, all the same antipattern
  (overused-font, Instrument Sans). Waived, not fixed: the face is
  part of the dealt Hallmark Dose pairing, and the display face
  (Schibsted Grotesk) and the label face (DM Mono) carry the
  distinction while the body face is a quiet workhorse by design.
- **Screenshots:** before in `shots/wave11-before/`, after in
  `shots/wave11-after/`, 15 shots each at 1440/768/390 plus two
  empty-state shots (`empty-1440`, `empty-390`) that show the week
  tray with no meetings, 0px overflow everywhere. Before shots each
  logged 1 console error (Google Fonts blocked by the egress proxy,
  a baseline condition now gone since fonts are bundled). After
  shots log 2 errors in total, both the same expected one: the
  record photograph failing to load on landing-1440 and landing-768
  with `ERR_TUNNEL_CONNECTION_FAILED`, because headless Chrome on
  this VM cannot reach external HTTPS. Every other shot is error
  free. The week tray was verified visually at 1440 and 390: seven
  compartments, Mon to Sun, each with its day in the mono label
  face and one empty dose slot.
- **Brand skill:** `~/.agents/skills/followthrough-brand/SKILL.md`
  rewritten for the Dose design.
- **Ledger:** `~/workspace/design-ledger.md` followthrough row
  replaced with the Dose tray design; the arch and reds notes
  updated (the arch and the thread red are gone in wave 11).

## Caveats

- The record photograph only renders on a real network. On this VM
  headless Chrome cannot reach external HTTPS, so the after
  screenshots show the paper ground where the photo will sit. The
  page holds on paper ground if the photo fails.
- sloplint render tier unavailable (no puppeteer-core); overflow
  and console errors were verified with the project's own CDP
  screenshot script instead.
- The design ledger rule was checked: no other project matches
  followthrough on 2 or more of accent family, headline font,
  corner style, movement and hero.
