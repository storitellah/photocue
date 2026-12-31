# Architecture

PhotoCue is a static TypeScript app with no framework. The PDF, contact sheet, picture and backup code load only when they’re used.

```
src/
  main.ts        Starts the app and the service worker
  library/       Assignments, the picker and sun times. No storage, no page.
  store/         IndexedDB, settings, moving 1.x data over, pictures, backups
  out/           PDF and contact sheet
  pwa/           Installing and updating
  ui/app.ts      Every screen and what the buttons do
  ui/dom.ts      Dialogs, messages, sharing, saving files
  util/          Text clean-up, ids, downloads
```

## Picking an assignment

`pick()` in `library/pick.ts` keeps the assignments that fit the place, time, people and light. It leaves out those already seen, and prefers those written for that place. When everything that fits has been seen, the one shown longest ago comes back first. If nothing fits, it drops one condition at a time.

## Data

The database is `photocue`, version 3, with three stores: `stories`, `jobs` and `photos`. A job is an assignment someone started or saved. The words are copied into it, so editing the library never changes saved work.

Versions 1 and 2 kept prompts inside each story. `store/migrate.ts` turns them into jobs when 2.0 first opens, and does the same for 1.x backups.

Settings, the assignment on screen and the seen list are in `localStorage` under `pc-`.

## Safety

- The page’s Content Security Policy allows only its own files.
- Text is cleaned when saved and escaped when shown (`util/sanitize.ts`).
- Restored backups are checked field by field. Only JPEG, PNG and WebP pictures are accepted.
