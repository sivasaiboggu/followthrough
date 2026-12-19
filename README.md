# FollowThrough

Turns a meeting transcript into tasks in Jira, Notion, or Asana, so nothing gets forgotten.

Paste a transcript (or load the one-click sample standup), and FollowThrough pulls out the decisions, the action items with owner and due date, and the open questions - then sends each action to Jira, Notion, or Asana. Anything with no owner or no date lands on the "Needs attention" list until it has both.

## Run it

No build step, no dependencies. Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Open `landing.html` for the public walkthrough or `index.html` for the workbench. Both run on static hosting. Everything is stored in the browser’s local storage; provider calls are optional.

## What works

- **Get the meeting in** - paste a transcript (`Name: …`, `Name HH:MM: …`, `[HH:MM] Name: …`), upload a `.vtt` / `.srt` / `.txt` transcript, upload an audio file (length shown; the browser cannot transcribe a file on its own), dictate live with the Web Speech API where the browser supports it, or try the sample standup in one click.
- **Turn it into actions** - a rule-based extractor: decisions, action items with owner + due date, open questions, and a short recap. Owners come only from people the meeting named; due dates only from dates the meeting stated ("by Friday", "EOD tomorrow", "by 25 Nov", resolved against the meeting date). Everything else is flagged "needs owner" / "needs date" - never guessed. Every item keeps the line it came from, so it can be checked against the recording.
- **Create tasks in Jira, Notion, or Asana** - exact REST payloads for all three, per-destination connection tests, and a demo mode that shows the exact request and marks tasks "ready to sync" without sending anything. With a token and demo mode off, the real call is attempted and the returned task ID and link are shown.
- **Dashboard** - meetings list with search and filters (all / needs attention / not synced / synced), per-meeting stats, per-action sync status, and a "Needs attention" view of every item missing an owner or a date.
- **Optional Gemini pass** - paste a Gemini API key in Settings and "Suggest more" suggests anything the rule-based pass missed. Suggestions are checked against the transcript's speakers before they are shown, and each one is added only if you choose it.

## What needs a token (and where it goes)

All of this lives in Settings, in this browser only.

| To do | What you need | Where it goes |
|---|---|---|
| Create Jira issues | Jira Cloud site URL, account email, API token (Atlassian account → Security → API tokens), project key | Settings → Jira |
| Create Notion pages | Internal integration token + database ID, integration invited to the database | Settings → Notion |
| Create Asana tasks | Personal access token + project ID | Settings → Asana |
| Gemini refinement | Gemini API key (Google AI Studio) | Settings → Gemini |
| Join a live call | A bot token from a bot provider (e.g. Recall.ai) + the meeting link | New meeting → Join a call |

**Honest limit - read this before expecting a live sync:** Jira Cloud and Notion send no CORS headers, so a browser cannot call their APIs directly - the call is blocked before it leaves the page. FollowThrough builds the exact request, shows it, and gives you a runnable cURL for it; or put a small server in front. Jira also works from a browser with OAuth 3LO through `api.atlassian.com`. Asana's data API does answer browser calls with a personal access token, so that one can create tasks directly from this page. Joining a live call needs a bot server too - this page cannot join a call on its own, and it says so where the token goes.

Assignees: map owner names to account/user IDs in Settings (Jira account ID, Asana user ID). Without a mapping, tasks are created unassigned - FollowThrough never guesses an ID.

## Design

The [Quote Index update](docs/redesign/quote-index/README.md) connects actions to transcript evidence. The walkthrough uses three outcomes from the actual sample standup; no task is sent from it. In the workbench, **Show line** opens an exact, unambiguous source line and **Back to action** restores focus.


Built from the design playbook (`~/workspace/design-playbook.md`). Wave 6 (1 Dec 2026, `docs/redesign/wave6/README.md`) polishes the wave 5 notebook with the unslop skill only: the empty states carry one framed arch illustration in code, a lamplit room with the open notebook, the red thread and the pressed flower inside it, and the empty-state headlines rise word at a time; Caveat is bundled locally so the real script face renders with no network; the meeting figures read like a tally in bold tabular numerals; and the footer note carries a sepia editorial treatment. Wave 5 (1 Dec 2026, `docs/redesign/wave5/README.md`) deepens the wave 4 notebook with the unslop skill only, plus the scrolltide botanical language Siva asked for: the empty states carry a coded scene of an open notebook page with a pressed cosmos flower and a handwritten margin note in red script, the date on each action is printed once in human words, and the first way in on the new meeting page takes the wider column. Wave 4 (`docs/redesign/wave4/README.md`) rebuilt it as a meeting notebook: manila paper, dark ink, one red thread, one typewriter face (Courier Prime, system mono fallback, loaded without blocking the page). Meetings read like notebook pages with a red margin line down the left; the actions sit on a red thread that ties each one to its owner, and checking an action off draws the thread through it. One accent, thread red `#a83226`; needs attention is red too, with words carrying the meaning, never colour alone. Motion only for state changes: a 180ms settle on route change, the thread drawing in, knots following in order, the strike drawing through a checked action, a quiet fade on sync status changes, a sending spinner, a request panel rise, toast in and out, and a recording dot while the mic is live, all off under `prefers-reduced-motion`. Wave 3 (`docs/redesign/wave3/README.md`) had rebuilt it as a meeting archive; wave 2 (`docs/redesign/paper-trail/README.md`) as a paper trail ledger.

## Tests

```bash
npm test   # node --test tests/*.test.js
```

130 tests: extractor (owners, dates, decisions, questions, the full sample standup), caption files (.vtt voice spans keep their speaker), relative-date resolution, Jira/Notion/Asana payload builders, shell-safe cURL quoting (apostrophes survive a real shell round-trip), live sync with mock fetches (demo mode, real success, CORS block for Jira/Notion, network error - not a CORS block - for Asana, 401, connection tests), Gemini suggestion filtering and the current Flash model (pinned, so a retired model is caught by the suite instead of by a user), a copy guard (emoji, banned marketing words, gradients, over-rounded cards, invented stats), design guards (every CSS token resolves, no `transition: all`, no keyframe animates width/height/top/left, reduced-motion switch, notebook hooks, one human date per action, script accent only in empty-state margin notes, scene colours only inside the scene, nav rhythm, no negative letter spacing, the unslop motion curve), and headless-Chrome layout tests (no horizontal overflow at 1280px and 390px on every view; the sample meeting renders its 13 action rows).

Screenshots of every view, desktop and mobile, are in `docs/redesign/wave5/screenshots/` (rendered with `node docs/redesign/wave5/shots.mjs after`).

## Limits, stated plainly

- One action per sentence: a sentence holding two commitments is split only on ", and I'll / I will …". Unusual phrasing may need the owner or date fixed by hand - the edit controls are on every action row.
- Relative dates follow the meeting date; "next Monday" means the Monday after the coming one.
- Dictation needs a browser with the Web Speech API (Chrome, Edge); Safari and Firefox do not support live speech recognition.
- The extractor is rule-based and English-first.

## Version

1.1.1 - MIT.
