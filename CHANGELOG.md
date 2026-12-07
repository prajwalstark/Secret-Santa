# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com), with date-based sections.

## 2026-12-07

### Added

- GitHub Actions CI (unit tests, Python lint and types, browser smoke check) with actions pinned to commit SHAs, a live CI badge in the README, a hash-locked `requirements-dev.txt`, and Dependabot updates with a 7-day cooldown.
- Hidden organizer settings, opened with five taps on the tree's star or Alt+Shift+S and locked by a PIN, to pick some matches by hand while everyone else is drawn at random.
- `validateFixed`, plus `fixed` support in `solve` and `isValidDraw`, with 4 more unit tests; the smoke check now exercises the organizer settings.
- Secret Santa draw page: gift-tag names, keep-apart pairs, no-swap rule, exchange details, private pass-the-device reveal, reveal all, and copy-as-message.
- 3D scrollable layout: CSS 3D Christmas tree with tags on a spiral garland that turns on scroll and drag, and panels that tilt in as you scroll.
- System / Light / Dark appearance control, skip link, modal focus trap, reduced-motion support.
- Pure `SantaCore` logic script with 11 Node unit tests.
- Playwright smoke check (`scripts/smoke.py`), README, and project scaffolding.

### Fixed

- Tags and garland beads on the tree now use absolute positioning, so all tags show (previously only the first two).
