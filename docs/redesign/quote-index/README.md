# Quote Index

The public entry point is `landing.html`; `index.html` is the workbench. Run the existing static server and open either URL; no build or external runtime is needed. The preview reads the real sample transcript through the existing extractor. It does not send tasks, ask for a key, or connect a live call.

## Direction and decisions

Three concepts were considered: a meeting-calendar dashboard (too similar to the previous week tray), a neon transcription console (too loud for long reading), and a Quote Index. The third uses cold paper, one blue mark, and correspondence between a spoken line and a task. Editorial references were [iA Writer](https://ia.net/writer), for giving the text space; [Linear](https://linear.app/), for product-first explanations; and [Codrops](https://tympanus.net/codrops/), for using motion as correspondence rather than decoration. No assets or code were imported from those sites.

Prioritized review:

1. The old hero said tasks were sent. The new specimen says Demo only and shows what is ready or still missing.
2. The headline promised nothing could be forgotten. It now describes the practical benefit: find the line behind the task.
3. Evidence was static copy beneath every action. A unique exact match now jumps to the real transcript turn and back to the same control.
4. Missing owner and missing date are different problems. The landing examples illustrate both with genuine sample data.
5. The generic background motion pulled focus from reading. An underline and a brief line-to-card trace now explain what changed.
6. Mobile navigation hid entire routes horizontally. A two-column navigation fits without horizontal scrolling and keeps 44px targets.
7. Decision and question blocks competed with the source. The transcript is the first related panel alongside the actions at wide widths.
8. The demo and real sending affordances needed separate language. Demo mode says Preview; live mode says Send.
9. Exact quote links must never invent evidence. Ambiguous matches and ungrounded model suggestions receive no transcript jump.
10. The previous landing brought remote media and a large 3D path. Both entry points now use local fonts, markup and CSS.

## Scope and verification

Settings, live provider handling, local storage schema and meeting extraction were not changed. The landing no longer imports the older canvas assets, which remain in the repository for historical prototypes.

`node --test tests/quote-index.test.js tests/copy.test.js` checks evidence, real sample fixtures and copy. `python tests/quote_index_browser.py --browser /path/to/chromium` uses the real URL paths on loopback only and covers 360–1920px, keyboard, touch, reduced motion, demo preview, and creation of a synthetic transcript. Use `--captures DIRECTORY` for the screenshot matrix. The baseline `npm test` on the prior commit already failed historical visual-design assertions, two machine-local brand skill reads, and browser tests without a supported browser path. These assertions were not removed or silenced.
