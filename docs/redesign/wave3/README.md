# FollowThrough redesign, wave 3: the meeting archive

Date: 1 Dec 2026. Base: main at 4df8b1c7 (verified after a fresh clone).
Wave 2 rebuilt this repo as a meeting paper trail and fixed 16 logic
defects. Wave 3 goes further: the app becomes an archive of meeting
records, with an identity no other of Siva's projects shares.

## Direction

A meeting is a file in an archive. Each meeting is a manila folder with
a tab carrying its date. Inside the folder, the record is typewritten:
one typewriter monospace face for everything, headings, body and
metadata alike. A red thread runs down the action list and ties each
action item to its owner. Nothing on the page is decoration. The thread,
the tabs and the type are the filing system itself: the tab tells you
which file you hold, the thread tells you who owns what, the type tells
you this is a record, not a marketing page.

## Tokens

Palette, manila archive tones. Warm greys only, one grey family.

- Manila paper `#ece1c2`, record sheet `#f6efdc`, sheet soft `#e9dcba`,
  drawer kraft `#e2d3a8`.
- Ink `#2b2620`, ink soft `#4a4238`, muted `#685e4f` (darkened from
  `#6f6455` after the CDP audit found 4.44:1 on manila paper).
- Manila rule `#d8c9a3`, strong rule `#bfae82`.
- One accent, thread red `#a93226` (hover `#8e2a1f`, soft `#f9e9e4`,
  line `#e5b8ae`). Thread red is the only accent hue: primary buttons,
  links, the active folder tab, the check state, the thread itself.
- Amber `#96590a` only for "needs attention" (soft `#fbf3d9`, line
  `#e8cf8f`). Red carries errors too, but an error always carries words
  with it ("Failed: …"), never colour alone.
- Synced state carries no colour of its own: ink text, a check mark and
  the word "Synced". Green is gone. The old green accent, green pill and
  green tint leave with wave 2.

One typeface: IBM Plex Mono 400/500/600/700 (Google Fonts), fallback
`ui-monospace, SF Mono, Menlo, Consolas, monospace`. No second family.
Typewriter type is the whole identity, so body copy, headings, dates,
counts and timestamps all set in it. Tabular numbers everywhere a count
appears, which the face gives by default. The font loads through a
non-blocking link in `index.html` (`media="print"`, swapped to `all`
on load), never through an `@import` in the stylesheet: on a slow or
missing network the plain import stalled the whole app, because module
scripts wait on pending stylesheets, and one render came back with an
empty meetings list. Offline, the system mono stack carries the same
look and the app runs at once.

Type scale: 12 / 13 / 14 / 15 / 16 / 22 / 24. Body 15px, row text 14px,
section heads 16px semibold, page heads 24px semibold. Line height 1.55
body, 1.2 heads. Headings use `text-wrap: balance`.

Radius scale: 6px sheets and folders, 4px inputs and buttons, 999px
pills, 50% avatars. Nothing above 6px except pills and avatars.

Spacing on a 4px scale: 4 / 8 / 12 / 16 / 20 / 24 / 28 / 32. Gap inside
a group 8px, gap between groups 16px or more.

## Layout language

- Sidebar is the drawer side in kraft. The content area is the manila
  sheet. The sidebar footer stays: the plain sentence about meetings
  staying in the browser.
- Folder tabs: the active nav item is a folder tab, sheet coloured,
  joined to the content edge. Each meeting row carries its date block
  as a folder tab, kraft filled, top corners 4px, sitting on the row's
  left edge. The meetings list is a stack of folders in the archive
  box, which gets a 2px kraft top edge.
- Red thread: a 2px thread-red line runs down the left edge of the
  action ledger on the detail page and on the needs-attention list.
  Each action row carries a knot, a small red dot on the thread, level
  with its owner chip. The thread is the link between an action and
  its owner, drawn, not implied.
- Filed stamp: the detail header carries a small bordered stamp reading
  the filed date, sentence case, no letter spacing. One stamp, on the
  detail page only.
- Stat strip stays a ruled strip, six cells, hairline dividers, now on
  the record sheet. Recap stays one card, now a folder with a tab
  labelled "Recap".
- Below 1080px the detail collapses to one column, actions first, then
  the decisions and questions rail, then the transcript, as in wave 2.
  Below 860px the sidebar becomes a top bar with a horizontally
  scrolling nav, as in wave 2. The thread stays on the left edge at
  every width.

## Motion and animation plan

Every animation answers a state change. Nothing moves for show. All
motion uses `transform` and `opacity` only, exact properties listed,
never `transition: all`, never `width`, `height`, `top` or `left`.
Easing is `cubic-bezier(0.23, 1, 0.32, 1)` (ease-out) for entries and
state changes. Durations: press feedback 100 to 160ms, state changes
120 to 180ms, view entry 180ms, toast 200ms.

- Route change: the content enters once per render, opacity 0 to 1
  with a 6px rise, 180ms ease-out. It tells you the file changed.
- Check toggle: the check mark scales 0.9 to 1, the row dims and the
  task strikes through, 160ms. The done state is visible without the
  animation too.
- Sync: the button shows "Sending…" with a small spinner (a rotating
  border segment, 600ms linear). On the result the button changes
  state with a 150ms colour transition, and the request panel opens
  with opacity and a 4px rise, 180ms ease-out.
- Payload tabs and filter chips: active state crossfades 120ms.
- Toast: rises 8px with opacity, 200ms ease-out, leaves the same way
  it came in.
- Method select: the selected folder tab rises 2px on selection. Hover
  changes border colour only, no lift.
- Search and inputs: border colour and focus ring transitions, 120ms.
  No width animation.
- Switch: knob moves by `transform: translateX`, 150ms, as in wave 2.
- Dictation: while the mic is live, the dictate button shows a
  recording dot that pulses, 1.2s ease-in-out. The pulse means
  recording is on. It stops the moment dictation stops.
- Focus-visible rings appear instantly. Press feedback is
  `transform: scale(0.97)` on buttons and chips.

Reduced motion: under `prefers-reduced-motion: reduce`, every
transition and animation is off, content is visible with no script
tricks, the spinner is replaced by the "Sending…" text alone, and the
recording dot is a static dot. Nothing stays hidden.

## Every detail state

- Empty: meetings list shows a folder with a tab, "No meetings yet",
  what to do next, and the sample button. A search with no matches
  names the query ("Nothing matches “standup”. Clear the search.")
  and offers a way out. The attention list empty state says every
  open action has an owner and a date.
- Error: notices keep a paper tint with a red border and plain words
  that say what went wrong and how to fix it. A failed sync shows
  "Failed: …" with the reason from the destination. Connection test
  results are text in a live region, not colour alone.
- Forms: every input keeps a visible label. Placeholders are examples
  only ("e.g. Weekly product standup"). Inputs are 16px on mobile so
  iOS does not zoom. Errors sit under their own field.
- Lists: meeting rows, action rows, decision and question rows are
  hairline ledger rows, not boxed cards. Rows wrap, long titles
  truncate with ellipsis, full text stays reachable in the detail.
- Buttons: one primary action per view, verb first, one label per
  action everywhere ("New meeting", "Save this meeting", "Send to
  Jira"). Destructive actions confirm first and stay red outlined,
  never filled.
- Loading: "Sending…", "Checking…", "Asking Gemini…" with a spinner
  where the result lands. No shimmer, no skeleton decoration. A
  loading state matches the layout it replaces.
- Typography and spacing: the scale and 4px grid above, applied on
  every screen. No text under 12px. No contrast pair under 4.5:1,
  checked by a CDP audit of the rendered pages (see Verification).

## References

1. Field Notes and archival stationery: manila stock, kraft folders,
   typewritten labels, red thread binding.
2. Mobbin meeting-notes app screens: dense checkbox-led action rows
   with inline owner and due (kept from wave 2).
3. Linear issue lists: row-led lists with counts at right, one accent
   (kept from wave 2).
4. Notion database views: title plus property columns, plain copy,
   ruled rows (kept from wave 2).
5. A physical filing cabinet: folder tabs, drawer labels, one red
   thread tying a bundle together.

## Logic defects found on the base

1. `styles.css` uses `var(--green-50)` for the recap card and
   `var(--amber-50)` for rows that need attention, but neither token
   is defined in `:root`. Both tints silently fall back to nothing, so
   the recap card and the needs-attention rows render without the tint
   wave 2 intended. Fixed by defining the tints as real tokens and
   covered by a regression test that fails on the base: every
   `var(--…)` used in `styles.css` must be defined in `:root`.
2. The meetings empty state for a search with no matches does not name
   the query ("Nothing matches that filter"). Fixed: it names the
   search text and offers to clear it.
3. The Google Fonts `@import` at the top of `styles.css` stalled the
   whole app on a slow or missing network: module scripts wait on
   pending stylesheets, so `app.js` did not run until the font request
   timed out, and one screenshot render came back with an empty
   meetings list and an attention count of 0. Fixed by loading the
   font through a non-blocking link in `index.html` (`media="print"`,
   swapped to `all` on load). The app now renders at once offline in
   the system mono stack.

## Uizze slop count per screen

Counted on the rendered pages at 1440 and 390. A slop tell is one of:
an accent hue beyond the single thread red plus the amber status ramp,
a radius outside the 6/4/999 scale, an emoji, a gradient, glass or
glow, a decorative dot, a tracked-caps label, a middle-dot-joined meta
string, a dead control, invented copy.

- Meetings list: 0. Needs attention: 0. Meeting detail: 0. New
  meeting: 0. Settings: 0.
- The red thread, the folder tabs and the kraft sidebar are the
  filing system, not decoration: the thread ties actions to owners,
  the tabs carry dates, the kraft marks the drawer side. Amber
  appears only where an action lacks an owner or a date. Red appears
  only on the accent, the thread, and error text that also says what
  failed.

## Detector results

- Impeccable static detect (`impeccable detect index.html styles.css
  src/app.js`): 1 finding, severity warning, `[pulsing-dot]` on
  `.btn.recording::before`. Waived, with the reason: the rule itself
  reserves pulse animation for indicators tied to genuinely live,
  changing data, and this dot exists only while the SpeechRecognition
  session is live. It appears on the first press, stops the moment
  dictation stops, and is a static dot under reduced motion. The
  "Listening… speak now" note next to it says the same thing in words.
- Unslop detector (`scripts/detect.js`, `--platform web`): 9 findings,
  all dispositioned. 5 "noticeable" placeholder-label flags in
  settings are false positives: every flagged input has a visible
  `<label>` sibling (Site URL, Account email, Project key, Database ID,
  Project ID) and the placeholder is an example, not the label. 4
  "minor" status-dot flags are the functional dots, not decoration:
  the recording dot (live mic state), the two thread knots (they mark
  each action's place on the red thread), and the sending spinner
  (progress while a sync call runs).
- Hallmark sloplint (`--genre modern-minimal --scope app`): first run
  0 FAIL, 1 REFLEX, 1 WARN. Fixed: REFLEX 24b (`.nav` gap 10px off
  the 4px scale, now 12px; the 7px folder tab fits inside it). Final
  run: 0 FAIL, 0 REFLEX, 1 WARN. Remaining: WARN F7, waived (see
  below).
- CDP contrast audit of the rendered pages (all five views, 1440 and
  390): first run found 6 nodes under 4.5:1, all muted text on manila
  paper at 4.44:1 (page sub lines, attention card subs). Fixed by
  darkening `--muted` to `#685e4f`. Final run: 0 nodes under 4.5:1, 0
  text under 12px, across 715 text nodes.

## Better-interface self-review (ranked)

1. Muted text at 4.44:1 on manila paper (page subs, attention card
   subs). Fixed: `--muted` darkened to `#685e4f`; final CDP audit 0
   under 4.5:1.
2. Nav gap 10px off the 4px scale. Fixed: 12px.
3. `--green-50` and `--amber-50` used but never defined, so the recap
   tint and the needs-row tint silently rendered as nothing. Fixed
   with real tokens, covered by a regression test that fails on the
   base.
4. Search with no matches did not name the query. Fixed: it names the
   search text and offers a Clear search button.
5. Connection test results were text with no live region. Fixed:
   `role="status"` on the Jira, Notion and Asana result spans.
6. Sidebar muted text on kraft would have read 3.9:1. Nav labels,
   destination states and the sidebar footer use ink soft instead,
   verified by the audit.
7. Mobile nav scrolls horizontally with the last item clipped. Kept:
   pre-existing pattern, every item reachable by scroll, active item
   always visible.

## Rules not applied, with reasons

- Impeccable `[pulsing-dot]` on the dictation recording dot: waived.
  The rule reserves pulse animation for indicators tied to genuinely
  live, changing data, and the dot exists only while the mic session
  is live. See Detector results.
- Hallmark F7 (same container recipe on buttons, inputs, textareas,
  selects): waived, carried from wave 2. One shared control recipe is
  deliberate in an Operate app; roles differ by fill, weight and
  height, not by inventing a second box style.
- Hallmark "about 80 words per screen" and hero rules: do not apply
  to a data-driven Operate app; copy is real meeting content, not
  marketing.
- Taste "one section per screen": does not apply; a meeting record is
  decisions plus actions plus questions plus transcript by design.
- Anthropic default 1 (warm cream plus terracotta serif) is close to
  manila plus red thread in spirit, but the brief pins this direction
  exactly, and the brief wins: the face is typewriter mono, not serif,
  the accent is archive red, not terracotta, and the layout is a
  filing system, not a cream landing page.
- ThinkUI: not connected (needs Siva's own account key). Not invoked.
- Stitch MCP: not configured. Not invoked.
- scroll-world: not run (needs explicit say-so and budget approval).
- Uizze $9 reference library: not bought.

## Verification

- Tests: `node --test tests/*.test.js` = 116 pass, 0 fail. Baseline
  was 111; 5 new tests in `tests/design.test.js` (every `var(--…)` in
  `styles.css` resolves to a `:root` token, no `transition: all`, no
  keyframe animates width, height, top or left, reduced-motion switch
  exists, archive hooks exist, no leftover wave 2 green). The token
  test fails on the base (`--green-50`, `--amber-50` undefined).
  Suites: audio 2, captions 6, clipboard 3, copy 5, dates 15,
  design 5, dictation 4, extractor 29, gemini 3, join 4, layout 3,
  payloads 13, search 1, storage 5, sync 18. No build, typecheck or
  lint step exists in this repo.
- Screenshots (local only, PNGs are not pushed):
  `docs/redesign/wave3/screenshots/before/` holds the 10 baseline
  renders at 1440 and 390, all five views.
  `docs/redesign/wave3/screenshots/after/` holds the 10 wave 3
  renders at 1440 and 390, all five views.
- Sample meeting unchanged: same date 2026-11-20, 16 turns, 4
  speakers, 2 decisions, 13 actions, 2 questions, 5 needing owner or
  date. Gemini model pin `gemini-3.8-flash` unchanged. No fake data,
  no dead controls.
