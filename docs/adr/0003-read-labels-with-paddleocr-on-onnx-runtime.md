# ADR 0003: Read ingredient labels with PaddleOCR models on ONNX Runtime Web

**Status:** Accepted (confirmed by the owner on 2026-12-18)
**Date:** 2026-12-18

## In plain language

The label scanner reads photos with PaddleOCR's small "PP-OCRv6 tiny" text models, run in the browser by Microsoft's ONNX Runtime. Everything happens on the phone, and nothing costs money. In a side-by-side test on 80 fictional label photos, it read 80% of ingredient names exactly right, against 53% for the Tesseract engine used in the earlier prototype (59% with extra photo clean-up). We run the models with about 250 lines of our own code instead of PaddleOCR's official browser kit, because that kit would force the site to allow `unsafe-eval`, a security setting we keep switched off.

## Context

Reading the label is the core of the Phase 4 scanner (#29, #63). Allergen checks come later and depend on getting the ingredient list right first. The constraints:

- **Free.** No paid service, account or billing setup.
- **On the device.** Photos and text never leave the browser (ADR 0001), which rules out cloud OCR.
- **iPhone Safari and Android Chrome**, including from the Home Screen.
- **The site's content security policy** allows scripts only from the site itself and no string evaluation.

The #38 prototype used Tesseract.js on the raw photo with no clean-up, and was never measured.

## Options considered

1. **Tesseract.js 7** (Apache-2.0). A small runtime (about 4.4 MB compressed for the engine and English model) and fast. It expects clean, flat, dark-on-light text. We also tested it with our own photo clean-up (local thresholding after a light blur), which helped with glare and light text on dark labels but hurt small print.
2. **PaddleOCR models through the official `@paddleocr/paddleocr-js` SDK** (Apache-2.0). It finds text regions before reading them, which suits photos. It bundles OpenCV.js, whose generated bindings need `'unsafe-eval'`, and by default fetches ONNX Runtime from a CDN and models from Baidu's servers. The third-party `ppu-paddle-ocr` wrapper uses OpenCV.js too.
3. **The same PaddleOCR models run by our own small pipeline on `onnxruntime-web`** (MIT). Image resizing, finding text regions, cutting out each line and decoding characters are done on raw pixels with a few short geometry routines (`src/scanner/paddle.ts`), so the background worker needs no canvas. The model files and runtime are served from our own site. It needs `'wasm-unsafe-eval'`, which allows compiling WebAssembly and nothing else.

Ruled out without testing: cloud OCR (sends photos off the device, and some free tiers need a billing account), Chrome's `TextDetector` (not in iPhone Safari), and vision-language models in the browser (hundreds of MB and slow on phones).

## Evidence

`bench/ocr` renders eight fictional products in ten conditions (clean, small print, low contrast, curved, glare, blur, dim and noisy, rotated, light-on-dark and cut off at the edge) as 2000 × 1500 JPEG photos, and scores each engine after the same parsing step. Full results are in [bench/ocr/results/summary.md](../../bench/ocr/results/summary.md).

| Engine | Exact names | Near names | Character error | Time per photo | 4x throttled | First-scan download |
| --- | --- | --- | --- | --- | --- | --- |
| Tesseract.js, as in #38 | 53% | 57% | 38% | 0.2 s | 0.4 s | 4.4 MB |
| Tesseract.js with clean-up | 59% | 67% | 26% | 0.6 s | 1.8 s | 4.4 MB |
| Official SDK, PP-OCRv6 tiny | 78% | 81% | 16% | 1.4 s | 7.4 s | about 9.5 MB plus OpenCV.js |
| **Our pipeline, PP-OCRv6 tiny** | **80%** | **84%** | **13%** | **1.8 s** | **9.1 s** | **about 10 MB** |
| Our pipeline, PP-OCRv5 mobile | 70% | 80% | 19% | 2.8 s | 15.4 s | about 22 MB |
| Our pipeline, PP-OCRv6 small | 84% | 86% | 11% | 4.6 s | 24.0 s | about 30 MB |

By condition, our PP-OCRv6 tiny pipeline against Tesseract with clean-up: clean 99% vs 99%, small print 88% vs 67%, low contrast 99% vs 81%, glare 95% vs 59%, blur 56% vs 0%, dim 91% vs 74%, rotated 96% vs 27%, light-on-dark 98% vs 80%, cut off 78% vs 77% (the best possible is below 100%), curved 0% vs 23%.

Our pipeline's rows are the app's own code (`src/scanner`), measured after review changes that replaced canvas resizing with plain pixel code, which costs about a third more time. Times are desktop Chromium on one thread. The throttled column runs Chromium's 4x CPU slowdown on four photos as a rough guide to a mid-range phone; real phone timing is part of #30. "Near" counts names a dictionary of known ingredient names could repair (within 15% of the name's length).

## Decision

Option 3 with the PP-OCRv6 tiny detection and recognition models, pending owner confirmation in the pull request for #63.

## Reasoning

Reasoning, confirmed by the owner: accuracy on real packaging matters more than download size, and PaddleOCR was clearly ahead wherever photos were imperfect: glare, blur, small print, dim light and light-on-dark labels. The official SDK reached the same accuracy (our pipeline matched or beat it on every condition), but it needs `'unsafe-eval'`, which would weaken the protection the content security policy gives every page of the app, including the journal. Our pipeline keeps the policy strict at the cost of code we maintain. The tiny models are a quarter of the size of the small ones and three times faster, for a few points of accuracy.

## Consequences

- **First scan downloads about 10 MB** (3.8 MB ONNX Runtime WebAssembly compressed, 6.2 MB models), which the browser then caches. The app's offline cache leaves these files out, so scanning needs a connection; everything else still works offline.
- **The content security policy gains `'wasm-unsafe-eval'`** in `script-src`, and `blob:` in `img-src` to preview the photo.
- **About 250 lines of OCR code are ours to maintain.** A model upgrade means re-running `bench/ocr` and checking the pre- and post-processing values against the new model's `inference.yml`.
- **The model files (6.2 MB) are committed to the repository** under `src/scanner/models/`, with their source and license, so builds do not depend on Baidu's servers.
- **Curved labels remain hard.** No engine read the strongly curved test photos. The scanner's tips ask people to photograph a wrapped list in halves, and #30's physical tests will show how common this is.
- **Phones will take several seconds per scan.** Reading runs in a background worker with progress and a cancel button. Multithreading (2–3x faster) needs cross-origin isolation headers, which can be considered separately.
- **Photo reading needs iOS 16.4 or later** (or another browser with WebAssembly SIMD), because the runtime is built for it. Older browsers get the typed or pasted list only, with a note saying why.
- **Doubtful names are marked "Check" below a character confidence of 0.7.** On the test photos that marks 67% of misread names and 16% of correct ones; 0.9 would mark 86% and 36%. Confidence alone separates them poorly, which is another reason for #67.
- **Misread names can be repaired later** (#67) by matching against a list of known ingredient names, worth a few points on top of these results.
