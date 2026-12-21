# Label OCR engine comparison

This folder holds the comparison behind [ADR 0003](../../docs/adr/0003-read-labels-with-paddleocr-on-onnx-runtime.md). It reads the same fictional label photos with each candidate engine in headless Chromium and scores the ingredient lists that come out.

It is a separate npm project so its packages never enter the app's dependency tree.

## Run it

```sh
cd bench/ocr
npm ci
npm run models      # downloads the official PaddleOCR model archives into public/models/
node run.mjs        # all engines; or name some: node run.mjs tesseract-clean paddle-v6-tiny
```

Results go to `results/summary.md` (committed) and `results/results.json` (ignored, includes every transcription).

## What it measures

- **Test photos.** `src/labels.ts` defines eight fictional products. `src/render.ts` draws each label into a 2000 × 1500 JPEG "photo" in ten conditions: clean, small print, low contrast, curved bottle, glare, blur, dim and noisy, rotated, light text on a dark label and a panel cut off at the edge. Rendering is deterministic, so every run scores the same pixels.
- **Exact names.** The share of ingredient names read character for character after the same simple parsing step (`src/score.ts`).
- **Near names.** Names within a small edit distance (15% of the name's length, at least one character), which a dictionary of known ingredient names could repair.
- **Character error.** Edit distance between the parsed panel and the true panel, divided by the panel's length.
- **Time.** Per photo, including decoding, on this computer's CPU, one inference thread. A second pass uses Chromium's 4x CPU throttle on four photos as a rough phone estimate.
- **Network and policy.** The page is served with the app's content security policy plus what the engines need. Requests to any other origin are listed.

## Limits

- The photos are synthetic. Real packaging adds texture, reflections, perspective, focus blur and fonts that these do not. Physical iPhone and Android tests with real products stay in [#30](https://github.com/dpat0103/flare-and-tell/issues/30).
- Fonts come from the computer running the comparison (Windows fonts here), so results can shift on another system.
- CPU throttling only approximates a phone. Phone timings need real devices.
