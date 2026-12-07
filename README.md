# Secret Santa Draw

Last updated: 2026-12-07 05:19 PM CST

[![CI](https://github.com/prajwalstark/Secret-Santa/actions/workflows/ci.yml/badge.svg)](https://github.com/prajwalstark/Secret-Santa/actions/workflows/ci.yml)

A single-page Secret Santa name drawing tool set around a 3D Christmas tree. Every person hangs on the tree as a paper gift tag; scrolling or dragging turns the tree, and each person taps their own tag to see, privately, who they're buying for.

Published as a Claude artifact: <https://claude.ai/artifact/CHUVdJWdr1t2VFMzzXQ5Kp> (private to its owner until shared).

## Contents

- [Features](#features)
- [Prerequisites](#prerequisites)
- [Usage](#usage)
- [Testing](#testing)
- [Files and modules](#files-and-modules)
- [How the draw works](#how-the-draw-works)
- [Organizer settings](#organizer-settings)
- [Troubleshooting](#troubleshooting)
- [Known limitations](#known-limitations)

## Features

- Add up to 80 people; each gets a tag on a spiral garland around the tree.
- Keep-apart pairs (couples, housemates) and an optional "no two people draw each other" rule.
- Event name, budget, exchange date and a note, shown with every match.
- Private reveal: pass the device round, each person taps their tag (on the tree or in the list).
- Organizer tools: reveal all (behind a confirmation), or copy each match as a private message without showing it on screen.
- Hidden, PIN-locked organizer settings to pick some matches by hand; see [Organizer settings](#organizer-settings).
- 3D scene built with CSS transforms, so names stay real, accessible HTML.
- System / Light / Dark appearance control, keyboard-operable, honours reduced motion.
- State is remembered in the browser's `localStorage` (key `secret-santa-v1`).

<sub>[↑ Back to contents](#contents)</sub>

## Prerequisites

- Any modern browser to use the page. No build step and no runtime dependencies.
- For tests: Node.js 20 or later (uses the built-in `node:test` runner).
- For the Python checks and the browser smoke check: Python 3.13 with the pinned, hash-locked tools, then Chromium:
  `pip install --require-hashes -r requirements-dev.txt && python3 -m playwright install chromium`

<sub>[↑ Back to contents](#contents)</sub>

## Usage

Open `index.html` in a browser, or publish it as an artifact. No server is needed.

```bash
open index.html            # macOS; or double-click the file
```

<sub>[↑ Back to contents](#contents)</sub>

## Testing

```bash
npm test                   # unit tests for the draw logic (node --test)
npm run smoke              # headless browser check: script errors, overflow, a full draw + reveal
ruff check scripts && ruff format --check scripts && mypy --strict scripts/smoke.py   # Python lint + types
```

The smoke check exits non-zero on any page script error or sideways overflow at laptop (1280px) and phone (390px) widths, or if the organizer settings are visible before being opened, can't be opened, accept a wrong PIN, or fail to apply a pick. It writes screenshots to `screenshots/` (git-ignored).

GitHub Actions runs the same three groups of checks (unit tests, Python lint and types, browser smoke check) on every push to `main` and every pull request; the badge at the top shows the latest result. Dependabot opens weekly pull requests to update the pinned actions and Python tools, waiting 7 days after each release.

To change a Python tool version, edit `requirements-dev.in`, then regenerate the lockfile:

```bash
pip-compile --generate-hashes --allow-unsafe -o requirements-dev.txt requirements-dev.in
```

<sub>[↑ Back to contents](#contents)</sub>

## Files and modules

| Path | Purpose |
|---|---|
| `index.html` | The whole page: markup, styles, and two scripts. |
| `index.html` → `<script id="santa-core">` | Pure logic with no DOM access, exported as `window.SantaCore`. Unit-tested. |
| `index.html` → second `<script>` | UI: 3D tree, panels, modal, appearance control, boot. |
| `tests/core.test.mjs` | Node unit tests; loads the core script straight out of `index.html`. |
| `scripts/smoke.py` | Playwright smoke check of the rendered page. |
| `requirements-dev.in` / `requirements-dev.txt` | Python tool pins, and the hash-locked lockfile compiled from them. |
| `.github/workflows/ci.yml` | GitHub Actions: unit tests, lint and types, smoke check. |
| `.github/dependabot.yml` | Weekly updates for the pinned actions and Python tools. |

Functions in `SantaCore`:

| Function | Purpose |
|---|---|
| `solve(names, pairs, noSwap, rng?, limit?, fixed?)` | Randomised backtracking draw around any organizer-fixed matches; returns `{giver: recipient}` or `null` if impossible. |
| `isValidDraw(names, draw, pairs, noSwap, fixed?)` | Checks a draw is a derangement that respects every rule (fixed matches are exempt from keep-apart and no-swap). |
| `validateFixed(names, fixed)` | Drops stale or self-gift picks and reports a recipient picked twice. |
| `messageFor(state, name, locale?)` | Plain-text private message for one giver. |
| `esc(value)` | Escapes HTML-significant characters. |
| `parseDate(s)` / `fmtDate(s, locale?)` | Local-date parsing (never UTC) and display. |
| `defaultDate(now?)` | The Friday at least a week ahead, as `YYYY-MM-DD`. |
| `shuffle(array, rng)` | Fisher–Yates shuffle with an injectable RNG. |
| `turnsFor(n)` / `helixPoint(t, H, turns)` / `helix(n, H)` | Garland geometry for the 3D tree. |

<sub>[↑ Back to contents](#contents)</sub>

## How the draw works

1. Givers are shuffled, then ordered most-constrained first (most keep-apart partners).
2. Each giver tries the remaining allowed recipients in random order, backtracking on dead ends.
3. If the search finishes without hitting its step cap, no valid draw exists and the page says so.
4. If the cap is hit (only plausible near 80 people with heavy rules), it retries with a fresh shuffle, up to 100 times.
5. Organizer-fixed matches are placed first and are exempt from keep-apart pairs; the rest are drawn around them. A swap is only allowed if both halves were picked by hand.

<sub>[↑ Back to contents](#contents)</sub>

## Organizer settings

A hidden panel for the organizer to pick some matches by hand. Nothing on the page shows that it exists.

- **Open it:** tap the star on top of the tree five times within about two seconds, or press **Alt+Shift+S** (Option+Shift+S on a Mac).
- **First time:** choose a PIN of at least 4 characters. After that, the PIN is asked for every time; closing the panel locks it again. Five wrong tries locks it for a minute.
- **Pick matches:** set a giver's menu to the person they should draw; leave everyone else on Random. Save checks the picks still leave a valid draw for everyone else.
- **Apply:** picks apply on the next draw. If names are already drawn, use **Save and redraw**.
- **If picks stop fitting** (say a picked person is removed), the next draw is fully random rather than showing an error on screen, and the panel says so next time it is opened.
- **Storage:** the PIN is kept only as a salted SHA-256 hash; picks are base64-encoded under the `localStorage` key `secret-santa-prefs`, separate from the rest of the page's state.

<sub>[↑ Back to contents](#contents)</sub>

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| "No draw fits these rules." | Too many keep-apart pairs, or "No two people draw each other" with very few people. Remove a pair or untick the rule. |
| "Copy blocked" on Copy message | The browser or frame refused clipboard access. Have the person tap their own tag instead. |
| The tree doesn't turn when scrolling | Your device has reduce-motion turned on. Use the ‹ › buttons. |
| Forgot the organizer PIN | On the PIN prompt choose **Forgot PIN**, then **Reset**. This clears the PIN and every pick; the current draw is kept. |
| Names or draw disappeared | Data lives in this browser's `localStorage`; another browser, device or private window starts fresh. |
| `npm test` says `Cannot find module …/tests` | Run `npm test` (which names the test file) rather than `node --test tests/` on Node 22. |
| Smoke check reports `ERR_TUNNEL_CONNECTION_FAILED` | Google Fonts is unreachable from that network. It is filtered out; fonts fall back to system faces. |

<sub>[↑ Back to contents](#contents)</sub>

## Known limitations

- Single device: the draw is not shared between devices or people; there is no server.
- Anyone holding the device can choose "Reveal all" (it asks for confirmation, but has no password).
- The organizer settings are hidden, not secure: someone who reads this README, the page source or the browser's storage can find them, and anyone with the PIN can open them. Picks only live in the browser where they were made.
- English only.
- No licence has been chosen yet.

<sub>[↑ Back to contents](#contents)</sub>
