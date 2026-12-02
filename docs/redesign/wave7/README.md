# FollowThrough redesign, wave 7: the thread marks the page

Date: 2 Dec 2026. Base: main at 8d151f9, the wave-6 remote head. Wave 7 is a Signature Studio redesign on top of wave 6, not a rebuild. Wave 6 already gave the empty states their arch and bundled Caveat, so this pass follows Signature Studio steps 1 to 10 in order and deepens the one idea instead of inventing a new look.

Skill: Signature Studio only for the direction, with unslop as the final cleanup pass after the seven self-tests, by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0, https://github.com/heydamir/unslop. No other design skill was used.

## Direction

- Product: FollowThrough turns what was said in a meeting into actions with owners and dates, so nothing gets forgotten.
- Character: typewritten, warm, exact.
- World: a meeting notebook left open on the table, manila paper, a red thread marking the page, a pressed cosmos flower kept between the pages.
- Signature Idea: this product feels like a meeting notebook left open on the table with a red thread marking the page, so everything looks and moves like paper, ink and one red thread.
- Moments: the empty states, where one tall arch frames a small lamplit room and the red thread now marks the notebook page itself; the meeting figures, set like a notebook tally in bold tabular numerals with room to breathe.
- Signature: the red thread, used only to tie actions to owners, plus the red margin line down the page.

## Audit summary

Step 9 pre-pass, judged against the wave-6 after screenshots:

- The arch scene was good, but the lamp light hung as one big pale disc, the notebook sat small inside the arch, and the red thread, the signature, was a thin wavy line low in the arch that was easy to miss. Four small dots outside the arch read as dust specks.
- The empty-state box spanned the full content width, so the arch sat in a wide dashed field with dead space on both sides instead of one composed page.
- Movement used the shared unslop curve, the same curve every other project uses, so nothing about the way this notebook moves was its own, even though its personality is Slow and floaty.
- Words were already plain. The one opening that could carry more of the notebook was the empty meetings paragraph, which started mid-instruction instead of opening the fresh page.
- Everything else held: no gradients, glows, blobs, glass, emoji, hype words, greeting headlines or unverified claims anywhere. The date chip shows one human date, the needs chip carries the red itself, no duplicate pills. The thread ledger, the filed stamp, the tally figures and the sepia footer all still earn their place.

## What changed, per pass

1. Look Sheet: written at the project root as `look-sheet.md`. Same anchors as the ledger row for this project, with two wave-7 decisions recorded in it: the movement curve is now the project's own slow-float curve, and the empty states are composed as one centred page.
2. Scene: the arch is redrawn around the thread in `src/app.js` `emptyScene()`. The notebook is bigger (pages 56 by 44 instead of 46 by 40, with a third ruled line on the left page). The thread now marks the right page as a bookmark ribbon with a knot at its tip, hanging past the page edge, as well as the thread across the desk below. The lamp light disc shrinks from r56 to r44 and the light pools on the desk as a flat ellipse either side of the notebook. The four stray dots outside the arch are gone. The pressed flower stays on the right page, beside the ribbon.
3. Composition: the empty-state box is capped at 680px and centred, so the arch, the margin note, the headline and the one button sit together as a single page.
4. Movement: `--ease-out` is now cubic-bezier(0.16, 1, 0.3, 1), a long soft landing, replacing the shared unslop token (0.22, 1, 0.36, 1). It is still exactly one curve in the project. The arch float slows from 7s to 9s at the same 4px amplitude. Nothing else changes: buttons 120ms, icons and status 160 to 200ms, thread draw 300ms, strike 280ms, toast 260ms in and 200ms out, page settle 180ms, knot stagger 40ms, word rise 400ms with a 50ms stagger, sending spinner 600ms linear. Everything stops under prefers-reduced-motion.
5. Words: the empty meetings paragraph now opens "Open a fresh page: paste a transcript, upload a recording, or try the sample meeting." Nothing else reworded. Every feature, all content and the section order are unchanged.
6. Tests: three new design tests pin the redrawn scene (bookmark ribbon and knot, light pool, bigger pages, no stray dots), the centred empty page, and the new copy opening. The motion-curve test now pins the slow-float curve and asserts exactly one curve in the stylesheet; the arch-float test now pins 9s. No existing assertion was weakened: the curve change is a deliberate, recorded decision, permitted by the brief, and the test pins the new value as strictly as it pinned the old one.

## Step 4 check against the ledger

The followthrough row already exists in `~/workspace/design-ledger.md` with these exact anchors, so no new row was added. Closest neighbours: resumefit shares the red accent family and a framed arch, but its font is Source Serif 4, its corners are 4px and 12px, its movement is Calm and precise, and its arch is a print shop scene on the landing hero, while this arch is a lamplit room on the empty states. ai-sdr-agent shares the red accent family, but its font is Manrope, its corners are 16px and 4px, its movement is Quick and snappy, and it has no arch. No other row matches this sheet on 2 or more of accent family, headline font, corner style, movement personality and hero layout type.

## Palette and type

- Paper #F5EFE3, record sheet #FCF9EF, sheet soft #EFE7D0.
- Ink #2A2620, ink soft #453E33, muted #6E675A, secondary text only.
- Hairline #E0D6BE, strong hairline #C6B892.
- One accent, thread red #A83226, hover #8C2A1F, soft #F9E9E4, line #E5B8AE. Warm white on accent #FDFBF5.
- Scene only: sage #7A8A6A, rose #CE8A8A, ochre #C19A5B.
- Type: Courier Prime for headings and body, Caveat 600 for margin notes only, bundled locally. Four sizes: display 24px, heading 20px, body 15px, small 13px, plus 16px inputs on a phone to stop iOS zoom, a platform rule not a fifth step. Numbers tabular.

Measured contrast, all text pairs 4.5:1 or better (wave-5 measured pairs, re-confirmed by the wave-7 render audit): ink on paper 13.13:1, ink-soft on paper 9.22:1, muted on paper 4.89:1, accent on paper 5.82:1, accent on sheet 6.33:1, muted on sheet 5.32:1, on-accent on accent 6.44:1, accent on accent-soft 5.65:1, muted on sheet-soft 4.54:1, script accent on sheet 6.33:1. Contrast audit by render (`node docs/redesign/wave7/checks.mjs`): 0 text nodes under 4.5:1 and 0 under 12px on all five views at 1440 and 390 (meetings 37 nodes, detail 270, new 34, attention 69, settings 67). Thread at 390: thread line x 39, ledger left 32, action rows left 56, the thread sits left of every row and each knot sits on the line. Strike after checking an action off: done, 282px wide, red rgb(168, 50, 38).

## Motion timings

One easing curve, cubic-bezier(0.16, 1, 0.3, 1). Buttons 120ms, chips 120ms, switch 150ms, check 160ms, status fade 200ms, knots 200ms staggered 40ms, toast 260ms in and 200ms out, thread draw 300ms, strike 280ms, page settle 180ms, panel rise 180ms, word rise 400ms with a 50ms stagger, arch float 9s, sending spinner 600ms linear. Everything stops under prefers-reduced-motion.

Reasoned deviations from the unslop tokens, recorded not hidden (carried from waves 5 and 6, plus one new):

- Headings, buttons and nav items use weight 700. Courier Prime ships only 400 and 700, so 500 and 600 do not exist for this face, and the typewriter voice needs the bold for hierarchy. Size and color carry the rest. Carried from wave 5, still holds.
- Page settle 180ms, toast 260 in and 200 out, strike 280ms sit below the token 300 to 500ms entrance band. The wave 4 brief pins short fades, this app changes views constantly, and a 400ms settle on every route change would feel slow. Carried from wave 5, still holds.
- The sending spinner loops at 600ms linear. It marks a live sending state, not decoration. Carried from wave 5, still holds.
- The arch floats on a slow 9s loop. The PinUI placement asks for the float, the amplitude is 4px, transform only, and it stops under reduced motion. Slowed from 7s in wave 7, because Slow and floaty is this project's movement personality.
- The easing curve is cubic-bezier(0.16, 1, 0.3, 1), not the unslop token (0.22, 1, 0.36, 1). New in wave 7: the shared token is the same curve every project uses, and this notebook floats. Exactly one curve in the project, pinned by test.
- The favicon keeps stroke 2.4 at 24px. It is an image asset, not interface chrome. Carried from wave 5.
- The sidebar foot is pushed to the bottom by margin-top auto, which leaves an empty band between Settings and the foot on tall screens. That is the shelf the note sits on, and no content was invented to fill it. Carried from wave 5.

## Step 9 self-tests

Scored out of 10 after looking at the after screenshots at 1440, 768 and 390:

- Cover test: hide the logo and the name, the notebook, red thread, margin line, arch and typewriter type still say meeting notebook. 9.
- Swap test: change the words and the thread-marked page, pressed flower, arch room and margin notes still say this product only. 9.
- Squint test: one clear thing per screen, the arch on empty states, the tally row on detail, the one row on the list. 9.
- Five-second test: a stranger sees Meetings, New meeting and Try the sample meeting and knows what to do next. 9.
- Memory test: the arch with the thread marking the notebook page. 9.
- Neighbor test: next to the last three projects, the typewriter face, thread red and arch on empty states read as a different project. 9.
- Honesty test: every number is a real count from the sample meeting, no invented quotes, logos or claims. 10.
- Idea 9, Hero 9, Look 9, Movement 8, Words 9, Ease of use 9, Phone feel 9. Nothing below 8, so nothing was held back for fixing. Movement scores 8 because the float is deliberately gentle; the new curve is real but subtle at these short timings.

Floor checklist: text easy to read everywhere (contrast audit clean), every button and link reachable by keyboard with a visible focus mark, check box keeps a 44px tap target on a phone, the arch has a meaningful description, the page never scrolls sideways at any width, reduced-motion fallback exists, fonts limited with Caveat bundled locally and Courier Prime on a non-blocking link, every color and font comes from the Look Sheet.

## Tests

- Before: 135 pass, 0 fail, at wave-6 local head 8d151f9 (verified before starting; the first run showed two transient Chrome DevTools launch failures that did not recur on the re-run, which passed 135 of 135).
- After: 138 pass, 0 fail. The net plus 3 is the new design tests: the redrawn arch scene, the centred empty page, the copy opening.
- No existing assertion was weakened. The motion-curve test changed form, not force: it used to pin the shared unslop token, and now pins the project's own slow-float curve and asserts exactly one curve, which is a stronger pin on the same rule.
- Per file: audio 2, captions 6, clipboard 3, copy 5, dates 15, design 27, dictation 4, extractor 29, gemini 3, join 4, layout 3, payloads 13, search 1, storage 5, sync 18.

## Screenshots

Local only, under `docs/redesign/wave7/screenshots/`, never pushed. 17 files: meetings, meeting detail, new meeting, needs attention and settings at 1440 and 390; meetings and meeting detail at 768; the two empty states at 1440 with no demo data; plus the 390 thread close-up, the checked-off strike close-up, and the date-chip focus shot from the checks run. No overflow on any shot at any width. The margin notes render in the real Caveat face: `document.fonts.check('600 20px Caveat')` is true in headless Chrome. The wave-7 scene check reports arch true, bookmark true, light pool true, no stray dots, empty max-width 680px.

## Date picker, by a real interaction

Re-verified in wave 7 (`node docs/redesign/wave7/checks.mjs`): a dispatched mouse click at the center of the first date chip on the meeting detail, at 1440. The invisible native input took focus, it is the hit target under the pointer at that point, the chip shows its focus ring, and `input.showPicker()` returned without throwing. The native picker popup itself does not paint in the headless capture, so the popup opening is verified by the call returning, not by a visible popup in the screenshot. Same caveat as wave 6.

## Unslop checklist

Direction written and followed (look-sheet.md), spacing on the 4px scale with equal things equal, icons and labels and numbers each in one aligned column, one tinted neutral ramp with three text roles and one accent at 4.5:1 or better, no hue gradients, gradient text, glows, colored shadows or blobs, no emoji, one icon set at one size and one stroke, weights 400 and 700 only because the face ships nothing between, no uppercase tracked labels, no italic emphasis, no negative tracking, no exclamation marks, no trailing periods on short strings, no greeting headline, no unverified claims, numbers in one format with tabular figures, nested radii, buttons sharing the control radius, the empty states carrying a real coded visual instead of filler, the first screen composed as a whole, no looping or bouncy motion except the live sending spinner and the brief-placed arch float, one easing curve, no animated layout properties. Template check: swap the product name and the thread, the pressed flower, the arch and the margin notes still say this product only.

## What could not be verified

- The native date picker popup opening visibly: the click, focus, hit target, focus ring and showPicker call are all verified, but headless Chrome does not paint the native popup in the capture, so the popup itself was not seen. In a real browser the same click opens it. Carried from wave 6.
- The first baseline test run showed two transient Chrome DevTools launch failures (layout and search tests) that did not recur on the immediate re-run, which passed 135 of 135. The after run passed 138 of 138 on its first attempt. No test was changed to work around this.
- Nothing else. Full suite green, renders clean, contrast audit clean.

## Files changed

Modified: styles.css, src/app.js, tests/design.test.js. New: look-sheet.md, docs/redesign/wave7/README.md, docs/redesign/wave7/shots.mjs, docs/redesign/wave7/checks.mjs. Screenshots stay local only. No pull request; committed directly to main.
