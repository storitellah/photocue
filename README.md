<p align="center">
  <img src="assets/logo/logo-stacked.svg" alt="PhotoCue by Storitellah" width="220" />
</p>

# PhotoCue

Photo assignments you can shoot now. Say where you are, how long you have and whether you want people in the pictures, then tap the spinner to get an assignment with a shot list.

Open it at [photocue.pages.dev](https://photocue.pages.dev). It installs on phones and computers, works offline and needs no account.

<p>
  <img src="docs/images/spinner.png" width="240" alt="The spinner, with the words Tap to spin" />
  <img src="docs/images/assignment.png" width="240" alt="An assignment called Ask one stranger, with four shots to make" />
  <img src="docs/images/shooting.png" width="240" alt="The same assignment while shooting, with two shots ticked" />
  <img src="docs/images/story.png" width="240" alt="A story laid out as ten kinds of picture, with one done" />
</p>

## What it does

- **Assignments.** 115 of them, written by hand, for 13 kinds of place. Each has three or more shots and advice on how to get them. Nothing repeats until you’ve seen everything that fits.
- **Shooting.** Start an assignment to tick off shots, add a picture to each one, write notes and see how much time is left. Save the shots as a PDF to print or send.
- **Light.** Sunrise, sunset and low sun for your city or position, worked out on the device, with camera settings to start from.
- **Stories.** Collect assignments into a story and see which of ten kinds of picture are still missing. Save it as a PDF or a contact sheet.
- **Groups.** Paste in names for a class, workshop or photo walk. Everyone gets a different assignment, one page each in the PDF.
- **Permission reminders** for people, schools, clinics, workplaces and places of worship. You can turn them off.

## Development

You need Node 20 or newer.

```bash
npm install
npm run dev
npm test
npm run build
```

To host it in a subfolder, set the base path: `BASE_PATH=/photocue/ npm run build`.

`python3 scripts/make-assets.py` makes the icons and PDF fonts. `node scripts/generate-logo.mjs` makes the logo files.

Android and iOS builds use Capacitor. Run `npm run build` first, then `npm run android` or `npm run ios`.

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the code is laid out.

## Contributing

New assignments are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to write one.

## Privacy

Everything you make stays in your browser. See [PRIVACY.md](PRIVACY.md).

## License

The code is under the [MIT License](LICENSE). The assignments are under [CC BY 4.0](LICENSE-CONTENT).

Made by [Brian Otieno](https://storitellah.com). You can [leave a tip on Ko-fi](https://ko-fi.com/kiberastories).
