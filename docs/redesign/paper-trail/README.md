# FollowThrough redesign: a meeting paper trail

Date: 1 Dec 2026. Base: main at 8cb9830d. This round landed together with the
logic round (16 defects, 41 new tests); the full suite is 111 green.

## Direction

The old interface read as a generic card kit: boxed cards, tracked-caps nav
labels, decorative status dots, middle-dot-joined meta strings. The rebuild
treats a meeting as a paper trail, a clerk's ledger. One ruled page per
meeting: a date block, a ruled stat strip, hairline rows for actions, a
sticky rail for decisions and open questions, the transcript underneath.
Nothing decorative. Everything on the page is either a fact from a meeting
or a control that acts on one.

## Tokens

- Paper `#fafaf8`, surface `#ffffff`, ink `#1c1917`, ink-soft `#44403c`,
  muted `#78716c`, hairline `#e7e5e4`, strong line `#d6d3d1`.
- One accent: deep green `#166534` (hover `#14532d`, soft `#f0fdf4`,
  line `#bbf7d0`). Amber `#b45309` only for "needs attention" (soft
  `#fffbeb`, line `#fde68a`). Red `#b91c1c` only for errors (soft
  `#fef2f2`, line `#fecaca`).
- One font: Satoshi 400/500/700 (Fontshare), system fallback when offline.
  Tabular numbers everywhere a count appears.
- Radius scale: 8px cards, 6px inputs and buttons, 999px pills.
- Spacing on a 4px scale. Motion only for state changes, exact-property
  transitions plus `:active { transform: scale(0.97) }`, gated by
  `prefers-reduced-motion`.
- No gradients, no glass, no glow shadows, no emoji, no decorative dots.

## References

1. Mobbin meeting-notes app screens: dense checkbox-led action rows with
   inline owner and due.
2. Linear issue lists: row-led lists with counts at right, one accent,
   no decoration.
3. Notion database views: title plus property columns, plain copy, ruled
   rows.
4. Arc UI / Xzero Meeting Summary component: meeting header, decisions
   and action items with transcript quotes, send-to-Linear/Notion buttons.
5. Field Notes paper goods: ruled paper, restrained type, one ink colour.
6. Page Flows recorded settings flows: grouped form cards with plain hints.
7. UI Sources app screens: sidebar with destination status rows.

## Wireframes

Meetings list (1280):

```
+--------+-----------------------------------------------------------+
| logo   | Meetings                                    [Try sample]  |
| Follow | 1 meeting, 5 action items still need an owner or a date   |
| Through|                                                           |
|        | [ Search meetings or people ] [All] [Needs] [Not] [Sync] |
| Work   |                                                           |
| Meet.  | +-------------------------------------------------------+  |
| Needs 5| | 20  | Product standup, onboarding flow              |  |
| New    | | Nov | Priya, Arjun, Meera, Dan, Sample              |  |
|        | |     | 2 decisions  13 open  0 synced  [5 need att.]|  |
| Dest.  | +-------------------------------------------------------+  |
| Jira   |                                                           |
| Notion | Meetings are stored in this browser only. Open a meeting |
| Asana  | to see its decisions, action items, and what has been    |
|        | sent to Jira, Notion, or Asana.                         |
| Set.   |                                                           |
+--------+-----------------------------------------------------------+
```

Meeting detail (1280):

```
+--------+-----------------------------------------------------------+
|        | Product standup, onboarding flow   [Export] [Refine] [Del]|
|        | 2026-11-20, Priya, Arjun, Meera, Dan                      |
|        |                                                           |
|        | 2 Decisions | 13 Open actions | 0 Done | 2 Questions ...  |
|        | ----------------------------------------------------------|
|        | Recap (green tint card)                                   |
|        | 2 decisions, 13 action items, 2 open questions...         |
|        |                                                           |
|        | Action items 13              | Decisions 2                |
|        | ---------------------------- | -------------------------- |
|        | [ ] Ship it once Meera...    | We decided yesterday...    |
|        |     [Arjun v] [11/21/2026]   | Priya: "We decided..."     |
|        |     [Send to Jira] [Notion]  | -------------------------- |
|        |     Said in the meeting: ... | Decision on the trial...   |
|        | ---------------------------- | Meera: "Decision on..."    |
|        | [ ] Have the onboarding...   |                            |
|        |     ...                      | Open questions 2           |
|        |                              | do we know when the API... |
|        | Transcript (full width)      | Asked by Arjun: "..."      |
|        | Priya 09:02 Morning...       |                            |
+--------+-----------------------------------------------------------+
```

Below 1080px the detail collapses to one column: actions first, then the
decisions and questions rail, then the transcript. The stat strip wraps
from 6 columns to 3 + 3. Below 640px the sidebar becomes a top bar with a
horizontally scrolling nav.

## What changed

- `styles.css` rewritten: all colours and fonts through `:root` tokens,
  `overflow-x: clip` on html and body, toast capped at
  `calc(100% - 32px)`, skip-link styles, sentence-case `.nav-label`,
  decorative dots removed, exact-property transitions, balanced headings,
  16px inputs on mobile, ledger styles (`.row-date` date block,
  `.stat-row` ruled 6-column strip, `.detail-layout` grid with sticky
  rail at 1080px+, `.ledger` hairline rows, `.card.recap` green tint,
  `.ledger-item` for attention rows, `.content` max-width 1020px,
  page-head h1 26px).
- `index.html`: skip link to `#content`; title changed to
  "FollowThrough, nothing gets forgotten" (the old title used an em dash).
- `src/app.js` markup: date block on meeting rows; commas and colons
  instead of middle-dot joins everywhere (list sub, row meta, sync pill
  labels, detail sub, decision and question attribution lines, attention
  card sub); detail restructured into recap card plus
  `detail-layout` (actions main column, decisions and open questions in
  a sticky rail, transcript full width below); action, decision and
  question rows wrapped in `.ledger`; attention items changed from
  `.card` to `.ledger-item` inside `.ledger`; `aria-current="page"` on
  the active nav item.
- Em dashes scrubbed from every user-facing string (app.js, sync.js,
  gemini.js, dictation.js, audio.js, payloads.js Notion source property,
  index.html title). Left untouched on purpose: em dashes inside code
  comments, the sample transcript content in `src/sample.js` (must not
  change), and the extractor line regex character class `[:—–-]`, which
  must match dashes in pasted transcripts.
- `scripts/shots.mjs`: added 1440 and 768 captures alongside 1280 and
  390.

## Uizze slop count per screen

Counted on the rendered pages at 1440, 1280, 768 and 390. A slop tell is
one of: an accent hue beyond the single green plus the amber/red status
ramps, a radius outside the 8/6/999 scale, an emoji, a gradient, glass or
glow, a decorative dot, a tracked-caps label, a middle-dot-joined meta
string, a dead control, invented copy.

- Meetings list: 0. Needs attention: 0. Meeting detail: 0. New meeting: 0.
  Settings: 0.
- The amber pill and amber row tint are status, not decoration: amber is
  used only where an action lacks an owner or a date. Red appears only on
  the Delete button and failed sync states.

## Detector results

- Impeccable static detect (`impeccable detect index.html styles.css
  src/app.js`): 0 anti-patterns. Three `[side-tab]` findings on the first
  pass (recap card, notice, needs action row) were fixed by replacing the
  3px left rules with background tints (green tint recap, paper tint
  notice, amber tint needs rows) and full borders on the notice variants.
- Impeccable parsed-page scan over a served URL could not run on this VM:
  the launcher browser is blocked by local network access checks
  (`ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS` for localhost and
  127.0.0.1, even with `--no-proxy-server`). Substitute: a CDP audit of
  the rendered detail page (all text nodes, computed size and contrast).
  It found 2 real issues, both fixed: transcript timestamps at 2.52:1
  (now `--muted`, 4.8:1) and avatar initials at 10.5px (now 12px). Final
  CDP audit: no text under 12px, no contrast under 4.5:1.
- Unslop detector (`scripts/detect.js`): 15 findings, all dispositioned.
  5 "noticeable" placeholder-label flags in settings are false positives:
  every flagged input has a visible `<label>` sibling (Site URL, Account
  email, Project key, Database ID, Project ID). 10 "minor" hover-only
  flags are not applicable: this is a desktop-first web app, hover is
  progressive enhancement and touch gets `:active`.
- Hallmark sloplint (`--genre modern-minimal --scope app`): first run 36
  findings (2 FAIL, 31 REFLEX, 3 WARN). Final run: 1 WARN.
  Fixed: FAIL 10a (switch knob animated `left`, now `transform`),
  FAIL 39a (disabled sync button used opacity alone, now fill, ink and
  cursor too), all 31 REFLEX 24b (spacing rounded onto the 4px scale),
  WARN 40 `.nav-count.zero` (4.40:1, text darkened to `--ink-soft`),
  WARN 40 `.check` (checkmark colour moved to the checked state only,
  white on green). Remaining: WARN F7, waived (see below).

## Better-interface self-review (ranked)

1. Meeting row title and meta jammed onto one line at 1280. Fixed:
   `.row-title` and `.row-meta` are now block level, always stacked.
2. Transcript timestamps too faint to read (2.52:1). Fixed: `--muted`.
3. Avatar initials 10.5px. Fixed: 12px.
4. Side-tab left rules read as decoration. Fixed: tints, see above.
5. Disabled sync button signalled only by opacity. Fixed: fill, ink,
   cursor.
6. 31 spacing values off the 4px scale (10px, 14px, 6px, 3px...). Fixed.
7. Mobile nav scrolls horizontally with the last item clipped. Kept:
   pre-existing pattern, every item reachable by scroll, active item
   always visible.

## Rules not applied, with reasons

- Hallmark F7 (same container recipe on `.btn`, `.input`, `.textarea`,
  `.select`): waived. One shared control recipe is deliberate in an
  Operate app; roles differ by fill (primary green, danger red), weight
  and height, not by inventing a second box style.
- Hallmark "about 80 words per screen" and hero rules: do not apply to a
  data-driven Operate app; copy is real meeting content, not marketing.
- Taste "one section per screen": does not apply; a meeting record is
  decisions plus actions plus questions plus transcript by design.
- ThinkUI: not connected (needs Siva's own account key). Not invoked.
- Stitch MCP: not configured. Not invoked.
- scroll-world: not run (needs explicit say-so and budget approval).
- Uizze $9 reference library: not bought.
- Unslop hover-only minors and placeholder-label flags: see Detector
  results above.

## Verification

- Tests: `node --test tests/*.test.js` = 111 pass, 0 fail. Suites:
  audio 2, captions 6, clipboard 3, copy 5, dates 15, dictation 4,
  extractor 29, gemini 3, join 4, layout 3, payloads 13, search 1,
  storage 5, sync 18. Baseline was 69; 42 new tests (41 logic
  regressions plus the restored `formatDue` test). No build, typecheck
  or lint step exists in this repo.
- Screenshots (local only, PNGs are not pushed): `screenshots/after/`
  holds 12 renders, all `overflow=false`: meetings, meeting detail, new
  meeting, attention, settings at 1280; meetings, meeting detail, new
  meeting at 390; meetings and meeting detail at 1440 and 768.
  `screenshots/before/` holds the 8 baseline renders at 1280 and 390.
- Sample meeting unchanged: same date 2026-11-20, 16 turns, 4 speakers,
  2 decisions, 13 actions, 2 questions, 5 needing owner or date.
  Gemini model pin `gemini-3.8-flash` unchanged. No fake data, no dead
  controls.
