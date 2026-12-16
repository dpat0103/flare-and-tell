# Local cosmetic label scanner prototype

This prototype supports the capture study in [issue #30](https://github.com/dpat0103/flare-and-tell/issues/30), part of the [Phase 4 milestone](https://github.com/dpat0103/flare-and-tell/milestone/7).

```sh
npm ci
npm run build:scanner
npm run preview:scanner -- --host 127.0.0.1 --port 4174
```

Open [the scanner prototype](http://127.0.0.1:4174/scanner-prototype.html). Use fictional U.S. English cosmetic labels. The build goes to `.vite/scanner-prototype`. The production app builds independently into `dist`.

Try the paste baseline with `Ingredients: Water, Glycerin, Lanolin, Fragrance.` and the watch terms `Lanolin, Limonene`. Complete the review against the label. The expected exact match is Lanolin. The camera and photo picker use the same local OCR code. The photo, extracted text, and watch terms live in memory and can be cleared together. The preview serves the OCR worker, WebAssembly core, and English model from its own origin.

## Verification

```sh
npm run build:scanner
npx playwright test -c playwright.scanner.config.ts
```

The Playwright fixture draws a fictional label into an image and checks its transcription, incomplete and confirmed results, request methods and origins, and reset on reload. It also covers a corrupt picture and cancellation. Device emulation can check the layout and browser engine. Record physical iPhone Safari and Android Chrome browser and home-screen results in #30 before choosing camera support for the pilot.

For the phone comparison, use the same transcription across a clean control, small print, glare, curved packaging, a partial panel, and a multiline panel. Record missing and incorrect names, OCR and correction time, and total time against manual entry. Repeat in a fresh browser context and with cached assets. The prototype starts a worker per scan, so repeat timings measure asset caching and worker startup together. Check capture permission, cancel, selection, large text, and scan requests on each phone.

[Catalog review #32](https://github.com/dpat0103/flare-and-tell/issues/32) owns clinically reviewed aliases and explanations. [Pilot integration #33](https://github.com/dpat0103/flare-and-tell/issues/33) owns the journal entry point and handoff. This standalone prototype matches user-entered names exactly after normalizing case and spacing.
