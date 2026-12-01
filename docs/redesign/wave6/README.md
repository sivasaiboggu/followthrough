# FollowThrough redesign, wave 6: the arch over the fresh page

Date: 1 Dec 2026. Base: main at cb3280fd, the wave-5 remote head. Wave 6 is a polish pass on top of wave 5, not a rebuild. Wave 5 already gave the notebook its pressed flower, one date per action and the margin-note script, so the audit found light slop only, and this pass fixes what it found and deepens the notebook character instead of inventing a new look.

Skill: unslop only, by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0, https://github.com/heydamir/unslop. No other design skill was used. On top of unslop, the wave-6 placements from Siva's shared references: the PinUI Storybook Hero arch for the empty states, the samuelbushii card language for the meeting figures, and the antique sepia editorial treatment for the footer note.

## Direction

- Product: FollowThrough turns meeting notes into decisions and owned action items, so nothing gets forgotten.
- Character: typewritten, warm, exact.
- World: a meeting notebook open on a desk, manila paper, a red thread, a pressed cosmos flower kept between the pages.
- Moments: the empty states, where one tall arch frames a small lamplit room with the open notebook, the thread and the pressed flower inside it; the meeting figures, set like a notebook tally in bold tabular numerals with room to breathe.
- Signature: the red thread, used only to tie actions to owners, plus the red margin line down the page.

## Audit summary

Full audit, one line per sign with where it lives, is in `~/workspace/projects/design-skills-2026-11-29/briefs-ui-wave6/followthrough.md`. The findings that drove changes:

- The margin notes rendered in the system cursive fallback in headless Chrome because Google Fonts is unreachable here; the real Caveat face never showed in a screenshot.
- The meeting figures did not read like a notebook tally: the detail stat row is 20px, but the meetings-list row counts were 13px with the bold figure inline, so "2 decisions 13 open 0 sent" read as small meta.
- The detail sub printed the date as ISO "2026-11-20" while the filed stamp beside it said "Filed 20 Nov 2026", two date formats on one screen. The attention ledger card-sub printed the same ISO date.
- The empty-state scene was a flat two-page spread, small for the moment it carries, with dead space around it in a very wide dashed box. The empty-state headlines were static.
- The footer note was plain muted text under a hairline, with no editorial treatment, and it is the only footer chrome this app has.
- The stat row padding, 12px 16px, was tight for figures that should breathe.
- No gradients, glows, blobs, glass, emoji, hype words, greeting headlines or unverified claims anywhere. The date chip shows one human date, the needs chip carries the red itself, no duplicate pills.

## What changed, per pass

1. Spacing: stat cells 12px 16px to 16px 20px, so the figures have air; empty-state padding 40px 24px to 48px 24px, so the taller arch sits with room around it. Everything else stays on the 4px scale.
2. Color: the footer note carries the antique sepia editorial treatment, a sheet-soft ground with a 3px double rule on top, like a colophon at the foot of a notebook page. Muted text on the sepia ground is 4.54:1, still past 4.5:1. Palette unchanged otherwise; the lamp light inside the arch is the scene ochre at 0.25 opacity, a flat fill, never a gradient.
3. Icons: no change. One set, 16px, stroke 1.5, ramp colors. The arch is an illustration, not an icon.
4. Copy: meeting dates read in words on the page heads. A humanDate helper, "20 Nov 2026", replaces the ISO date in the detail sub and the attention ledger card-sub, so one screen no longer shows the same day two ways. The filed stamp already said it in words. No other copy changed.
5. Type: Caveat 600 is bundled locally. `npm install @fontsource/caveat` (Voice bundled Pinyon Script the same way in wave 5, through its build; this repo has no build step, so `scripts/bundle-fonts.mjs`, run by `npm run fonts`, inlines the latin 600 woff2 as a base64 data URI into `fonts/caveat.css`, a plain UTF-8 text file, 67.2 kB, so the repo holds no binary font files). `index.html` links the local sheet and Caveat is gone from the Google Fonts URL; Courier Prime stays on the non-blocking link. The row-count figures go from 13px to 15px bold, the existing scale step, so the tally reads; the stat number stays the pinned 20px heading size. Four sizes still: 13, 15, 20, 24, plus 16px inputs on a phone.
6. Layout: the empty-state scene is one framed arch illustration, 300px wide and 300px tall, in place of the two-page spread; the red thread and pressed flower stay inside it. Section order and all flows unchanged.
7. Details: the footer note is the sepia band above; the arch frame is a 2px strong-hairline arch with the room clipped inside it. Nested radius unchanged.
8. Visuals: the arch, drawn in code: a tall arch framing a lamplit room, a hanging lamp with a red shade over a warm flat light disc, an open notebook on the desk with ruled lines and a red margin line, the pressed cosmos flower on the right page, and the red thread with its knot across the desk below. Four small static dots outside the arch. No generated images, none were needed. The filter-empty state stays plain text with no scene, because a fresh page is not what it means.
9. Motion: the empty-state headline rises word at a time out of a mask, 400ms with a 50ms stagger, three words, done inside 500ms; the arch floats gently, 7s, 4px, transform only. One easing curve throughout, the unslop token. Nothing else changed: buttons 120ms, icons and status 160 to 200ms, thread draw 300ms, strike 280ms, toast 260ms in and 200ms out, page settle 180ms, knot stagger 40ms. Everything stops under prefers-reduced-motion, including the float and the word rise.

## Reference placements, and what was left out

Applied: the PinUI Storybook Hero arch as one framed illustration on the empty states, headline rising word at a time out of a mask, gentle float, CSS animation only, reduced-motion support, the wave-5 easing curve; the samuelbushii card language on the action counts and meeting figures, bold tabular numerals, restrained color, generous white space; the antique sepia editorial treatment on the footer note, the only landing or footer chrome this app has. Left out, as suggestions not changes: a full scrolltide shader treatment, this app has no hero surface for one; a second serif display face, which would fight Courier Prime; removing the second "Try the sample meeting" button on the empty meetings view, both buttons are the same honest action and the header one is the page action. No image prompt was written, because the one scenic moment is built in code.

## Palette and type

- Paper #F5EFE3, record sheet #FCF9EF, sheet soft #EFE7D0.
- Ink #2A2620, ink soft #453E33, muted #6E675A, secondary text only.
- Hairline #E0D6BE, strong hairline #C6B892.
- One accent, thread red #A83226, hover #8C2A1F, soft #F9E9E4, line #E5B8AE. Warm white on accent #FDFBF5.
- Scene only: sage #7A8A6A, rose #CE8A8A, ochre #C19A5B.
- Type: Courier Prime for headings and body, Caveat 600 for margin notes only, bundled locally. Four sizes: display 24px, heading 20px, body 15px, small 13px, plus 16px inputs on a phone to stop iOS zoom, a platform rule not a fifth step. Numbers tabular.

Measured contrast, all text pairs 4.5:1 or better (wave-5 measured pairs, re-confirmed by the wave-6 render audit): ink on paper 13.13:1, ink-soft on paper 9.22:1, muted on paper 4.89:1, accent on paper 5.82:1, accent on sheet 6.33:1, muted on sheet 5.32:1, on-accent on accent 6.44:1, accent on accent-soft 5.65:1, muted on sheet-soft 4.54:1, script accent on sheet 6.33:1. Contrast audit by render (`node docs/redesign/wave6/checks.mjs`): 0 text nodes under 4.5:1 and 0 under 12px on all five views at 1440 and 390 (meetings 37 nodes, detail 270, new 34, attention 69, settings 67). Thread at 390: thread line x 39, ledger left 32, action rows left 56, the thread sits left of every row and each knot sits on the line. Strike after checking an action off: done, 282px wide, red rgb(168, 50, 38).

## Motion timings

One easing curve, cubic-bezier(0.22, 1, 0.36, 1). Buttons 120ms, chips 120ms, switch 150ms, check 160ms, status fade 200ms, knots 200ms staggered 40ms, toast 260ms in and 200ms out, thread draw 300ms, strike 280ms, page settle 180ms, panel rise 180ms, word rise 400ms with a 50ms stagger, arch float 7s, sending spinner 600ms linear. Everything stops under prefers-reduced-motion.

Reasoned deviations from the unslop tokens, recorded not hidden:

- Headings, buttons and nav items use weight 700. Courier Prime ships only 400 and 700, so 500 and 600 do not exist for this face, and the typewriter voice needs the bold for hierarchy. Size and color carry the rest. Carried from wave 5, still holds.
- Page settle 180ms, toast 260 in and 200 out, strike 280ms sit below the token 300 to 500ms entrance band. The wave 4 brief pins short fades, this app changes views constantly, and a 400ms settle on every route change would feel slow. Carried from wave 5, still holds.
- The sending spinner loops at 600ms linear. It marks a live sending state, not decoration. Carried from wave 5, still holds.
- The arch floats on a slow 7s loop. The PinUI placement asks for the float, the amplitude is 4px, transform only, and it stops under reduced motion. New in wave 6.
- The favicon keeps stroke 2.4 at 24px. It is an image asset, not interface chrome. Carried from wave 5.
- The sidebar foot is pushed to the bottom by margin-top auto, which leaves an empty band between Settings and the foot on tall screens. That is the shelf the note sits on, and no content was invented to fill it. Carried from wave 5.

## Tests

- Before: 130 pass, 0 fail, at wave-5 remote head cb3280fd.
- After: 135 pass, 0 fail. The net plus 5 is the new design tests: Caveat bundled locally, the arch scene with its lamp, thread and flower, the word rise and arch float with reduced-motion cover, the tally figures with stat air, human dates on the page heads, the sepia footer.
- No existing assertion was weakened. The type-system test changed form, not force: it used to pin Caveat on the Google Fonts link, and now pins the bundled face, the local link, the 600 weight and the base64 data URI, which is a stronger pin on the same rule.
- Per file: audio 2, captions 6, clipboard 3, copy 5, dates 15, design 24, dictation 4, extractor 29, gemini 3, join 4, layout 3, payloads 13, search 1, storage 5, sync 18.

## Screenshots

Local only, under `docs/redesign/wave6/screenshots/`, never pushed. 17 files: meetings, meeting detail, new meeting, needs attention and settings at 1440 and 390; meetings and meeting detail at 768; the two empty states at 1440 with no demo data; plus the 390 thread close-up, the checked-off strike close-up, and the date-chip focus shot from the checks run. No overflow on any shot at any width. The margin notes now render in the real Caveat face: `document.fonts.check('600 20px Caveat')` is true in headless Chrome, and the only loaded webfont is "Caveat 600 loaded".

## Date picker, by a real interaction

Wave 5 verified the picker in code and test only. Wave 6 clicks it for real (`node docs/redesign/wave6/checks.mjs`): a dispatched mouse click at the center of the first date chip on the meeting detail, at 1440. The invisible native input took focus, it is the hit target under the pointer at that point, the chip shows its focus ring, and `input.showPicker()` returned without throwing. The native picker popup itself does not paint in the headless capture, so the popup opening is verified by the call returning, not by a visible popup in the screenshot.

## Unslop checklist

Direction written and followed, spacing on the 4px scale with equal things equal, icons and labels and numbers each in one aligned column, one tinted neutral ramp with three text roles and one accent at 4.5:1 or better, no hue gradients, gradient text, glows, colored shadows or blobs, no emoji, one icon set at one size and one stroke, weights 400 and 700 only because the face ships nothing between, no uppercase tracked labels, no italic emphasis, no negative tracking, no exclamation marks, no trailing periods on short strings, no greeting headline, no unverified claims, numbers in one format with tabular figures, nested radii, buttons sharing the control radius, the empty states carrying a real coded visual instead of filler, the first screen composed as a whole, no looping or bouncy motion except the live sending spinner and the brief-placed arch float, one easing curve, no animated layout properties. Template check: swap the product name and the thread, the pressed flower, the arch and the margin notes still say this product only.

## What could not be verified

- The native date picker popup opening visibly: the click, focus, hit target, focus ring and showPicker call are all verified, but headless Chrome does not paint the native popup in the capture, so the popup itself was not seen. In a real browser the same click opens it.
- Nothing else. Full suite green, renders clean, contrast audit clean.

## Files changed

Modified: README.md, index.html, package.json, package-lock.json, src/app.js, styles.css, tests/design.test.js. New: fonts/caveat.css, scripts/bundle-fonts.mjs, docs/redesign/wave6/README.md, docs/redesign/wave6/shots.mjs, docs/redesign/wave6/checks.mjs. Screenshots stay local only. No pull request; committed directly to main.
