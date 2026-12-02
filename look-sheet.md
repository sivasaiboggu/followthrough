# FollowThrough look sheet (Signature Studio, wave 7)

## Signature Idea

This product feels like a meeting notebook left open on the table with a red thread marking the page, so everything looks and moves like paper, ink and one red thread.

## Who it is for

Someone who has just left a meeting and is afraid something said in the room will slip. After using it they feel caught up and sure nothing was missed. The product lives on a meeting table, as an open notebook.

## Color

One paper, one ink, one thread red. Scene colors live only inside the arch illustration, never in the chrome.

- Paper #F5EFE3, record sheet #FCF9EF, sheet soft #EFE7D0
- Ink #2A2620, ink soft #453E33, muted #6E675A (secondary text only)
- Hairline #E0D6BE, strong hairline #C6B892
- Thread red #A83226, hover #8C2A1F, soft #F9E9E4, line #E5B8AE
- Warm white on accent #FDFBF5
- Scene only: sage #7A8A6A, rose #CE8A8A, ochre #C19A5B

No violet, no indigo, no purple-blue gradients, no glows, no glass, no blobs. Flat fills only.

Measured contrast, all text pairs 4.5:1 or better (wave 5 measured, wave 6 render audit re-confirmed, wave 7 checks re-run): ink on paper 13.13:1, ink soft on paper 9.22:1, muted on paper 4.89:1, accent on paper 5.82:1, accent on sheet 6.33:1, muted on sheet 5.32:1, on-accent on accent 6.44:1, accent on accent-soft 5.65:1, muted on sheet-soft 4.54:1, script accent on sheet 6.33:1.

## Type

- Courier Prime 400 and 700 only, for headings and body. The face ships nothing between, so 700 carries all hierarchy.
- Caveat 600 for margin notes only, in the two empty states. Bundled locally in fonts/caveat.css, so the real face renders with no network.
- Four sizes: display 24px, heading 20px, body 15px, small 13px, plus 16px inputs on a phone to stop iOS zoom, a platform rule not a fifth step. Numbers tabular.

## Shape

- Sheets 4px, controls 2px, pills 999px. Hairlines for rules, never shadows for depth.
- One icon set, 16px, stroke 1.5, ramp colors.
- Texture is paper: manila ground, a red margin line down every page, a sepia colophon band under the footer note.

## Space

A 4px scale, airy and slow. The empty states are composed as one page, not a wide field: the fresh-page box is capped at 680px and centred, so the arch, the margin note, the headline and the one button sit together.

## Movement personality

Slow and floaty. Exactly one curve for the whole project: cubic-bezier(0.16, 1, 0.3, 1), a long soft landing. It replaces the shared unslop token used in waves 5 and 6, because this project floats and the token does not.

- Empty headline rises word at a time out of a mask, 400ms with a 50ms stagger, done inside 500ms.
- The arch floats gently, 9s, 4px, transform only.
- The thread draws in on page entry, 300ms, knots following at 40ms steps.
- Short fades stay brief because this app changes views constantly: page settle 180ms, toast 260ms in and 200ms out, strike 280ms. The sending spinner loops at 600ms because it marks a live sending state.
- Everything stops under prefers-reduced-motion, including the float and the word rise.

## The Signature Moment

The framed arch illustration on the empty states: a hanging lamp with a red shade over an open notebook, a pressed cosmos flower kept between the pages, and the red thread marking the page itself as a bookmark ribbon with a knot, plus the thread across the desk below. The headline rises word at a time out of a mask. The thread is the idea made visible: it ties actions to owners on the detail and attention ledgers, and it marks the page in the arch.

## Step 4 check against the ledger

The followthrough row already exists in ~/workspace/design-ledger.md with these exact anchors; wave 7 keeps them, so no new row is added. Closest neighbours: resumefit shares the red accent family and a framed arch, but its font is Source Serif 4, its corners are 4px and 12px, its movement is Calm and precise, and its arch is a print shop scene on the landing hero, while this arch is a lamplit room on the empty states. ai-sdr-agent shares the red accent family, but its font is Manrope, its corners are 16px and 4px, its movement is Quick and snappy, and it has no arch. No other row matches this sheet on 2 or more of accent family, headline font, corner style, movement personality and hero layout type.

## What wave 7 changed

- The arch scene is redrawn around the thread: the notebook is bigger, the thread now marks the right page as a bookmark ribbon with a knot, the lamp light pools on the desk instead of hanging as one big disc, and the four stray dots outside the arch are gone.
- The empty states are composed as one centred page, 680px wide.
- Movement is now the project's own slow-float curve, and the arch floats slower, 9s instead of 7s.
- Words: the empty meetings paragraph opens with the fresh page. Nothing else reworded; every feature, all content and the section order are unchanged.
