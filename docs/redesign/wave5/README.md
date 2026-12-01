# FollowThrough redesign, wave 5: the same notebook, pressed flower between the pages

Date: 1 Dec 2026. Base: main at 1dfb87ec, the wave 4 remote head. Wave 5 is a polish pass, not a rebuild. Wave 4 already cleaned the worst slop, so the audit found light slop only, and this pass fixes what it found and deepens the notebook character instead of inventing a new look.

Skill: unslop only, by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0, https://github.com/heydamir/unslop. No other design skill was used. On top of unslop, Siva asked on 1 Dec 2026 (X post by @amananimates, scrolltide.co, "Like this i want") for the scrolltide visual language, with unslop still the authority and followthrough keeping its own character. The suggested match was the botanical template, cream editorial with a serif headline and a red italic accent, which fits the meeting notebook's manila paper, the red thread is the red accent.

## Direction

- Product: FollowThrough turns meeting notes into decisions and owned action items, so nothing gets forgotten.
- Character: typewritten, warm, exact.
- World: a meeting notebook open on a desk, manila paper, a red thread, a pressed flower kept between the pages.
- Moments: the red thread tying each action to its owner; the empty states, where an open notebook page with a pressed cosmos flower and a handwritten margin note says the page is fresh.
- Signature: the red thread, used only to tie actions to owners, plus the red margin line down the page.

## Audit summary

Full audit, one line per sign with where it lives, is in `~/workspace/projects/design-skills-2026-11-29/briefs-ui-wave5/followthrough.md`. The findings that drove changes:

- The date chip printed the date twice, native input 11/21/2026 plus the label Sat 21 Nov, and with no date it said the same thing three times.
- Needs owner and Needs date pills repeated what the owner and date chips already said.
- Nav rows sat 12px apart with section labels 8px above their items, against the token 2 to 4 and 24 above, 8 below.
- Icons ran at three strokes, 2, 2.4 and 3, with a hardcoded grey on the search icon.
- Headings carried negative tracking, -0.01em everywhere and -0.02em on the 24px h1, where the tokens allow it only from 40px.
- The recap paragraph carried an inline 14.5px, outside the four-size type scale.
- Three method cards were equal width with the same shape, template rhythm.
- The Need attention stat read the same as the other five stats.
- The brand tag wrapped to two lines in the 248px sidebar.
- The empty states were bare text, the one place a scenic moment belongs.
- No gradients, glows, blobs, glass, emoji, hype words, greeting headlines or unverified claims anywhere. The screen would still fit another notebook-style product if the name changed, so the direction was pushed harder in the empty states, not in a new look.

## What changed, per pass

1. Spacing: nav gap 12px to 4px; section labels 20px above and 4px below, first label flush, which lands 24 above and 8 below once the gaps are counted. Footer note margin 32px to 24px. The second action-meta row inline margin 10px to 8px, back on the 4px scale.
2. Color: ease curve aligned to the unslop token cubic-bezier(0.22, 1, 0.36, 1). Search icon takes the muted ramp color instead of hardcoded #78716c. Palette unchanged: manila, ink, thread red. Sage #7A8A6A, rose #CE8A8A and ochre #C19A5B live only inside the empty-state scene, never in the chrome.
3. Icons: one stroke, 1.5, on every interface icon, nav icons 16px, brand mark 18px, search 16px, check glyph 12px at stroke 2. The favicon asset keeps its own 2.4 stroke at 24px; it is an asset, not interface chrome.
4. Copy: the date chip shows one human date. The native date input sits invisible over the whole chip, so tapping it opens the picker, while the label beside it, Sat 21 Nov or Needs date, is the only date the eye reads. Keyboard focus lands on the chip through :focus-within. The Needs owner and Needs date pills are gone; a chip with nothing set carries the red itself. Brand tag shortened to "Nothing forgotten" so it fits on one line. The recap paragraph lost its inline 14.5px and reads at the body 15px.
5. Type: negative letter spacing removed from all headings and the brand name. Weights stay 400 and 700, see the deviation below. The script accent is Caveat 600, loaded on the same non-blocking link as Courier Prime, used only for the handwritten margin notes in the two empty states, "a fresh page" and "all caught up", 20px in thread red. The serif display stays Courier Prime, the notebook's own typewriter serif.
6. Layout: method grid 1.5fr 1fr 1fr, so the usual way in, Paste a transcript, takes the wider column. The Need attention stat number turns thread red when the count is above zero, the one number that matters. Section order and all flows unchanged.
7. Details: date and owner chips carry their own needs state; the date chip gets a visible focus ring; method cards press to 0.98. Radius scale unchanged, 4px sheets, 2px controls, pills 999px.
8. Visuals: the empty states carry a scene drawn in code, an open notebook page with ruled lines and a red margin line, a red thread with a knot across the lower half, and a pressed cosmos flower, flat fills only, no gradients. No generated images, none were needed. The filter-empty state stays plain text, no scene, because a fresh page is not what it means.
9. Motion: one easing curve throughout, now exactly the token curve. Nothing else changed: buttons 120ms, icons and status 160 to 200ms, thread draw 300ms, strike 280ms, toast 260ms in and 200ms out, page settle 180ms, knot stagger 40ms. The method card gains the same 120ms press scale the buttons already had. No transition: all, no hover scale, no looping motion except the sending spinner, which is a live state.

## Scrolltide application, and what was left out

Applied: the botanical match as a coded scene from the product's own world, cream editorial palette already in place, a red script accent where a hand would write in the margin. Left out, as suggestions not changes: a full switch to clean sans-serif UI labels and buttons, which would flatten the typewriter voice that makes this notebook this notebook; and a second serif display face for headlines, which would fight Courier Prime rather than deepen it. If Siva wants the full sans switch, it is a one-pass change, labels, buttons, chips and nav in a sans face, Courier Prime kept for content only. No image prompt was written, because the one scenic moment is built in code; a generated image would suit only a marketing page this app does not have.

## Palette and type

- Paper #F5EFE3, record sheet #FCF9EF, sheet soft #EFE7D0.
- Ink #2A2620, ink soft #453E33, muted #6E675A, secondary text only.
- Hairline #E0D6BE, strong hairline #C6B892.
- One accent, thread red #A83226, hover #8C2A1F, soft #F9E9E4, line #E5B8AE. Warm white on accent #FDFBF5.
- Scene only: sage #7A8A6A, rose #CE8A8A, ochre #C19A5B.
- Type: Courier Prime for headings and body, Caveat 600 for margin notes only. Four sizes: display 24px, heading 20px, body 15px, small 13px, plus 16px inputs on a phone to stop iOS zoom, a platform rule not a fifth step. Numbers tabular.

Measured contrast, all text pairs 4.5:1 or better: ink on paper 13.13:1, ink-soft on paper 9.22:1, muted on paper 4.89:1, accent on paper 5.82:1, accent on sheet 6.33:1, muted on sheet 5.32:1, on-accent on accent 6.44:1, accent on accent-soft 5.65:1, muted on sheet-soft 4.54:1, script accent on sheet 6.33:1. Contrast audit by render (`node docs/redesign/wave5/checks.mjs`): 0 text nodes under 4.5:1 and 0 under 12px on all five views at 1440 and 390 (meetings 37 nodes, detail 270, new 34, attention 69, settings 67). Detail dropped from 276 nodes in wave 4 because the duplicate pills are gone. Thread at 390: thread line x 39, ledger left 32, action rows left 56, the thread sits left of every row and each knot sits on the line. Strike after checking an action off: done, 282px wide, red rgb(168, 50, 38).

## Motion timings

One easing curve, cubic-bezier(0.22, 1, 0.36, 1). Buttons 120ms, chips 120ms, switch 150ms, check 160ms, status fade 200ms, knots 200ms staggered 40ms, toast 260ms in and 200ms out, thread draw 300ms, strike 280ms, page settle 180ms, panel rise 180ms, sending spinner 600ms linear. Everything stops under prefers-reduced-motion.

Reasoned deviations from the unslop tokens, recorded not hidden:

- Headings, buttons and nav items use weight 700. Courier Prime ships only 400 and 700, so 500 and 600 do not exist for this face, and the typewriter voice needs the bold for hierarchy. Size and color carry the rest.
- Page settle 180ms, toast 260 in and 200 out, strike 280ms sit below the token 300 to 500ms entrance band. The wave 4 brief pins short fades, this app changes views constantly, and a 400ms settle on every route change would feel slow.
- The sending spinner loops at 600ms linear. It marks a live sending state, not decoration.
- The favicon keeps stroke 2.4 at 24px. It is an image asset, not interface chrome.
- The sidebar foot is pushed to the bottom by margin-top auto, which leaves an empty band between Settings and the foot on tall screens. That is the shelf the note sits on, and no content was invented to fill it.

## Tests

- Before: 125 pass, 0 fail, at wave 4 remote head 1dfb87ec.
- After: 130 pass, 0 fail. The net plus 5 is the new design tests: type system with the bounded script accent, no negative letter spacing, nav rhythm, one human date per action with no repeated needs pills, scene colours only inside the scene, motion curve matches the token.
- No existing assertion was weakened. The one-typeface test became the type-system test: Courier Prime for the interface, Caveat only in margin notes, both loaded non-blocking.
- Per file: audio 2, captions 6, clipboard 3, copy 5, dates 15, design 19, dictation 4, extractor 29, gemini 3, join 4, layout 3, payloads 13, search 1, storage 5, sync 18.

## Screenshots

Local only, under `docs/redesign/wave5/screenshots/`, never pushed. 28 files: 12 before, 16 after. After set: meetings, meeting detail, new meeting, needs attention and settings at 1440 and 390; meetings and meeting detail at 768; plus the two empty states at 1440 (meetings and attention, no demo data) and the 390 thread close-up and the checked-off strike close-up from the checks run. No overflow on any shot at any width. The headless Chrome on this VM cannot reach Google Fonts, so the screenshots render the script notes in the system cursive fallback; in a browser with network, Caveat loads on the same non-blocking link as Courier Prime.

## Unslop checklist

Direction written and followed, spacing on the 4px scale with equal things equal, icons and labels and numbers each in one aligned column, one tinted neutral ramp with three text roles and one accent at 4.5:1 or better, no hue gradients, gradient text, glows, colored shadows or blobs, no emoji, one icon set at one size and one stroke, weights 400 and 700 only because the face ships nothing between, no uppercase tracked labels, no italic emphasis, no negative tracking, no exclamation marks, no trailing periods on short strings, no greeting headline, no unverified claims, numbers in one format with tabular figures, nested radii, buttons sharing the control radius, the empty states carrying a real coded visual instead of filler, the first screen composed as a whole, no looping or bouncy motion, one easing curve, no animated layout properties. Template check: swap the product name and the thread, the pressed flower and the margin notes still say this product only.

## What could not be verified

- The Caveat script face in its true form: the render VM cannot reach Google Fonts, so the screenshots show the cursive fallback. The link, the weight and the fallback are all in place and the design test pins them.
- The date picker opening from the invisible overlay input: verified in code and by the design test, not by tapping a real native picker, which headless Chrome does not open.
- Nothing else. Full suite green, renders clean, contrast audit clean.

## Files changed

Modified: README.md, index.html, src/app.js, styles.css, tests/design.test.js. New: docs/redesign/wave5/README.md, docs/redesign/wave5/shots.mjs, docs/redesign/wave5/checks.mjs. Screenshots stay local only. No pull request; committed directly to main.
