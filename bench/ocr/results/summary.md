| Engine | Exact names | Near names | Character error | Median time | Start-up |
| --- | --- | --- | --- | --- | --- |
| tesseract | 53% | 57% | 38% | 246 ms | 122 ms |
| tesseract-clean | 59% | 67% | 26% | 623 ms | 125 ms |
| paddle-v6-tiny | 78% | 81% | 16% | 1351 ms | 522 ms |
| own-v6-tiny | 80% | 84% | 13% | 1322 ms | 201 ms |
| own-v5-mobile | 71% | 81% | 17% | 2349 ms | 313 ms |
| own-v6-small | 84% | 86% | 11% | 4076 ms | 280 ms |

| Exact names by condition | tesseract | tesseract-clean | paddle-v6-tiny | own-v6-tiny | own-v5-mobile | own-v6-small |
| --- | --- | --- | --- | --- | --- | --- |
| clean | 100% | 99% | 99% | 99% | 94% | 100% |
| small | 77% | 67% | 94% | 89% | 57% | 94% |
| lowContrast | 99% | 81% | 95% | 100% | 98% | 100% |
| curved | 9% | 23% | 0% | 0% | 0% | 0% |
| glare | 57% | 59% | 95% | 96% | 95% | 96% |
| blur | 4% | 0% | 43% | 52% | 25% | 77% |
| dim | 88% | 74% | 95% | 94% | 88% | 98% |
| rotated | 17% | 27% | 89% | 96% | 91% | 100% |
| inverted | 0% | 80% | 98% | 98% | 94% | 100% |
| partial | 79% | 77% | 69% | 78% | 74% | 78% |

| 4x CPU throttle, median time | Start-up |
| --- | --- |
| tesseract: 449 ms | 125 ms |
| tesseract-clean: 1818 ms | 123 ms |
| paddle-v6-tiny: 7434 ms | 2311 ms |
| own-v6-tiny: 7286 ms | 1022 ms |
| own-v5-mobile: 13341 ms | 1513 ms |
| own-v6-small: 23226 ms | 1361 ms |

Requests to other origins: none
Page errors: none
