# Label reading models

PaddleOCR's PP-OCRv6 tiny text detection and recognition models, in ONNX format, as
published by PaddlePaddle under the Apache License 2.0
([license and source](../../../public/licenses/paddleocr-models.txt)). ADR 0003 explains
why the app uses them and how they were chosen.

| File | From | SHA-256 |
| --- | --- | --- |
| `PP-OCRv6_tiny_det.onnx` | `inference.onnx` in `PP-OCRv6_tiny_det_onnx_infer.tar` | `193bab7a04fca699a6c82e6abb5b81bdb28177f0abd4062552b04908dafb19f8` |
| `PP-OCRv6_tiny_rec.onnx` | `inference.onnx` in `PP-OCRv6_tiny_rec_onnx_infer.tar` | `9ef676d6ed3c88256a2d92c640c44f25b0c40947e111b14b8be8f594091563e6` |
| `PP-OCRv6_tiny_rec_dict.json` | `PostProcess.character_dict` in the recognition archive's `inference.yml` | |

The archives come from
`https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/`.
`bench/ocr` downloads them (`npm run models`). To change models, extract the new files
the same way, update `src/scanner/paddle.ts` if the new `inference.yml` lists different
pre- or post-processing values, and re-run the comparison in `bench/ocr`.
