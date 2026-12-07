# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com), with date-based sections.

## 2026-12-07

### Added

- Secret Santa draw page: gift-tag names, keep-apart pairs, no-swap rule, exchange details, private pass-the-device reveal, reveal all, and copy-as-message.
- 3D scrollable layout: CSS 3D Christmas tree with tags on a spiral garland that turns on scroll and drag, and panels that tilt in as you scroll.
- System / Light / Dark appearance control, skip link, modal focus trap, reduced-motion support.
- Pure `SantaCore` logic script with 11 Node unit tests.
- Playwright smoke check (`scripts/smoke.py`), README, and project scaffolding.

### Fixed

- Tags and garland beads on the tree now use absolute positioning, so all tags show (previously only the first two).
