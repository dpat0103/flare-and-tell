| Engine | Exact names | Near names | Character error | Median time | Start-up |
| --- | --- | --- | --- | --- | --- |
| tesseract | 53% | 57% | 38% | 246 ms | 122 ms |
| tesseract-clean | 59% | 67% | 26% | 623 ms | 125 ms |
| paddle-v6-tiny | 78% | 81% | 16% | 1351 ms | 522 ms |
| own-v6-tiny | 80% | 84% | 13% | 1787 ms | 201 ms |
| own-v5-mobile | 70% | 80% | 19% | 2827 ms | 315 ms |
| own-v6-small | 84% | 86% | 11% | 4561 ms | 282 ms |

| Exact names by condition | tesseract | tesseract-clean | paddle-v6-tiny | own-v6-tiny | own-v5-mobile | own-v6-small |
| --- | --- | --- | --- | --- | --- | --- |
| clean | 100% | 99% | 99% | 99% | 96% | 100% |
| small | 77% | 67% | 94% | 88% | 57% | 94% |
| lowContrast | 99% | 81% | 95% | 99% | 99% | 100% |
| curved | 9% | 23% | 0% | 0% | 0% | 0% |
| glare | 57% | 59% | 95% | 95% | 95% | 100% |
| blur | 4% | 0% | 43% | 56% | 15% | 77% |
| dim | 88% | 74% | 95% | 91% | 85% | 96% |
| rotated | 17% | 27% | 89% | 96% | 91% | 100% |
| inverted | 0% | 80% | 98% | 98% | 93% | 100% |
| partial | 79% | 77% | 69% | 78% | 73% | 78% |

| 4x CPU throttle, median time | Start-up |
| --- | --- |
| tesseract: 449 ms | 125 ms |
| tesseract-clean: 1818 ms | 123 ms |
| paddle-v6-tiny: 7434 ms | 2311 ms |
| own-v6-tiny: 9126 ms | 1023 ms |
| own-v5-mobile: 15389 ms | 1567 ms |
| own-v6-small: 23950 ms | 1434 ms |

| own-v6-tiny: mark names below | Misread names marked | Correct names marked |
| --- | --- | --- |
| 0.5 | 33% of 66 | 2% of 656 |
| 0.7 | 67% of 66 | 16% of 656 |
| 0.8 | 76% of 66 | 25% of 656 |
| 0.85 | 80% of 66 | 30% of 656 |
| 0.9 | 86% of 66 | 36% of 656 |
| 0.95 | 92% of 66 | 42% of 656 |

| own-v5-mobile: mark names below | Misread names marked | Correct names marked |
| --- | --- | --- |
| 0.5 | 39% of 132 | 4% of 594 |
| 0.7 | 76% of 132 | 16% of 594 |
| 0.8 | 80% of 132 | 24% of 594 |
| 0.85 | 83% of 132 | 28% of 594 |
| 0.9 | 86% of 132 | 35% of 594 |
| 0.95 | 90% of 132 | 44% of 594 |

| own-v6-small: mark names below | Misread names marked | Correct names marked |
| --- | --- | --- |
| 0.5 | 25% of 32 | 0% of 690 |
| 0.7 | 56% of 32 | 3% of 690 |
| 0.8 | 59% of 32 | 5% of 690 |
| 0.85 | 66% of 32 | 6% of 690 |
| 0.9 | 72% of 32 | 8% of 690 |
| 0.95 | 78% of 32 | 14% of 690 |

Requests to other origins: none
Page errors: Connecting to 'data:application/octet-stream;base64,AGFzbQEAAAABvi+zBGAEf39/fwBgA39/fwBgA3… / Fetch API cannot load data:application/octet-stream;base64,AGFzbQEAAAABvi+zBGAEf39/fwBgA39…
