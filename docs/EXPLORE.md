# Explore source review

Checked December 12, 2026 against the linked pages in [answers](../src/answers.ts). Original definitions and prompts await owner review. No clinician review is claimed.

- Eczema and atopic dermatitis use the National Library of Medicine’s MedlinePlus Eczema topic (updated June 15, 2025). The canonical URL identifies the record.
- Patch testing and topical treatment terms use American Academy of Dermatology patient pages updated March 15, 2021 and July 13, 2026 respectively.
- Contact dermatitis, flares and emollients use NHS pages last reviewed May 3, 2023, September 6, 2024 and October 24, 2023 respectively.
- Recording and visit planning use National Eczema Association appointment guidance and the journal’s own controls.

## Maintainer refresh

With Node 24 and npm ci, run `node scripts/refresh.mjs` manually. The only request is the fixed English healthTopics search for eczema. Run at most daily to respect [NLM caching and rate guidance](https://medlineplus.gov/about/developers/webservices/). Keep [reuse restrictions](https://medlineplus.gov/about/using/usingcontent/) in mind. Use only topic metadata, never summaries, provider articles or media.

Compare medline.json.local with src/medline.json. Check the live topic, title, aliases, source dates, related answers and prompts. Only after editorial review, copy the approved candidate into src/medline.json, update the test fixture and dates as needed and submit a PR. The candidate date is the UTC fetch date. Discard stale candidates on failure. The script cannot replace bundled data, even on success. Normal CI and production never call NLM.

Search lives in component state. Only an explicit save writes an ordinary v1 question. Demo saves use the existing in-memory journal. Following a source opens its fixed URL without a referrer.
