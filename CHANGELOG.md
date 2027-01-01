# Changelog

All notable changes to PhotoCue are documented here. This project adheres to
[Semantic Versioning](https://semver.org/).

## [2.1.0] - 2027-01-01

### Added

- “Save shots as PDF” under every shot list. Before you start, it gives you boxes to tick and lines for notes. After that, it includes your ticks, pictures and notes.

### Fixed

- Notes are saved as you type, so nothing is lost if you close the page or tap Finish straight away.

## [2.0.0] - 2026-12-31

### Changed

- Assignments are now written by hand. The old engine joined random phrases and often produced titles and sentences that made no sense.
- You choose the place, the time you have and whether to include people. Every assignment that comes up fits those choices.
- The spinner is the main button, in the middle of the screen. Tap it for an assignment, and again for another.
- The app is redesigned for one-handed use on a phone and has a two-column layout on larger screens.
- Workshop mode is now Group. It gives everyone a different assignment.

### Added

- 115 assignments with shot lists, for 13 kinds of place.
- Shooting view: tick off shots, add a picture to each, write notes, see the time left.
- Sunrise, sunset and low sun times worked out on the device, with exposure settings to start from.
- Stories show which kinds of picture are missing. They save as a PDF or a contact sheet.
- Backups include pictures.

### Fixed

- “Use My Location” only typed the words “My approximate location”. It now sets the light times.
- The home screen icon was an SVG, which iPhones ignore. It is now a PNG.

### Removed

- The random prompt engine, story path editor, high-contrast setting, and text, Markdown and image export of single prompts.

### Moving from 1.x

- Stories, prompts, notes and status carry over the first time 2.0 opens. Version 1 can’t open the data after that.
- Backups from 1.x can still be restored.

## [1.0.0] — 2026-08-07

### Added

- **Compositional prompt engine** with 18 modes, modular vocabulary banks, and
  per-mode templates producing hundreds of thousands of combinations offline.
- **Freshness system**: exact-repeat prevention, a "three meaningful components
  changed" rule against the recent 100, and per-installation seeding so
  different devices get different sequences.
- **One-tap spinner** (photographic command dial): tap, swipe, button, or
  spacebar; reduced-motion fade alternative.
- **Story Path mode** with default stages, next-stage suggestions, and
  skip/reorder/remove/repeat editing.
- **Story workspace**: saved prompts, status tracking, field notes, drag-to-
  reorder, and progress indicators.
- **Exports**: A4/US-Letter PDF, plain text, Markdown, JSON backup, and shareable
  image.
- **Versioned, validated backup/restore** with sanitisation and size limits.
- **IndexedDB storage** with forward-only migrations that preserve stories.
- **Installable PWA**: manifest, offline service worker, install prompt, update
  notification, maskable/adaptive icons, Apple touch icon, offline fallback.
- **Capacitor** configuration for Android and iOS, including APK/AAB scripts.
- **Editable SVG logo system** and icon set generated from a script.
- **Workshop mode** for facilitators with per-participant assignments and PDF
  export.
- **Accessibility**: keyboard support, visible focus, screen-reader labels, live
  announcements, high-contrast mode, adjustable text size, reduced motion.
- **Privacy controls**: export, import, clear location, delete all data; no
  account, no trackers.
- **Internationalisation** scaffolding (English default, RTL-ready).
- **Test suite**: engine, freshness (10,000 installations), sanitisation, story
  progression, database migration, backup validation, exports, and a UI smoke
  test.
- **Documentation**: README, architecture, prompt-engine, accessibility,
  privacy, security, and contribution guides; GitHub Actions for tests, Pages
  deployment, and Android builds.

[1.0.0]: https://github.com/storitellah/photocue/releases/tag/v1.0.0
