# Contributing to PhotoCue

You don’t need to write code to help. Assignments, translations and bug reports are all useful.

## Writing an assignment

Assignments live in `src/library/assignments.ts`. You can edit that file, or open an issue with the “Assignment” form and we’ll add it.

A good assignment:

- can be shot by someone standing in that kind of place, in the time given;
- says what to photograph, not how to feel about it;
- lists shots that are different from each other, so the set works as a small sequence;
- gives one piece of advice about light, position, timing or people;
- assumes nothing about who lives there, how much money they have or whether the place is safe.

Read it aloud. If you wouldn’t say it to a photographer standing next to you, rewrite it.

The tests check that every assignment is complete and that at least five fit each choice of place, time and people.

## Code

1. Make a branch.
2. Run `npm install`.
3. Make the change and add a test if it can break.
4. Run `npm test` and `npm run build`.
5. Try it on a phone-sized screen, by keyboard and offline.
6. Open a pull request.

## Licences

Code you contribute is under the MIT License. Assignments are under CC BY 4.0.

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).
