# ADR 0002: Cache the app shell with a hand-written service worker

**Status:** Proposed
**Date:** 2026-12-17

## In plain language

To let the home-screen app open without a connection, the site installs a small service worker that keeps a copy of the app's own files. It is about forty lines we maintain ourselves, generated with the exact file list of each build, rather than a plugin that adds a dependency.

## Context

The journal is already stored on the device, but the app's code is not, so a home-screen launch with no signal shows the browser's offline error (#46). The privacy model (ADR 0001) means nothing personal may be cached or sent anywhere. Build files have content hashes in their names, and the app has no runtime API to cache.

## Options considered

1. **`vite-plugin-pwa` (Workbox):** mature, with update prompts, runtime caching strategies and a generated manifest. It adds a dependency tree, its own configuration surface and generated code that the owner would need to understand and explain.
2. **Hand-written worker plus a small Vite plugin:** the plugin writes `dist/sw.js` with the build's file list and a version hash. The worker precaches those files, serves them cache-first, uses the network first for page loads with the cached shell as fallback, and deletes the previous build's cache when a new one activates. No dependency is added, but update edge cases are our own responsibility.

## Decision

Option 2, pending owner confirmation in the pull request for #46.

## Reasoning

Proposed reasoning, for the owner to confirm or replace: the app has one shell, hashed assets and no runtime data to cache, so Workbox's flexibility would go unused. A short file that does one thing is easier to explain and to audit against the privacy model than generated code.

## Consequences

- A new deployment takes over on the first visit after it ships. A tab left open on the previous build may fail to lazy-load its PDF chunk once the old cache is deleted. Without the worker, the same thing already happens once Cloudflare stops serving the old files.
- The worker caches about 1.6 MB, including jsPDF's optional chunks, which the app never loads. Narrowing the list would save space but adds a rule that can go stale.
- If runtime caching, update prompts or background sync are ever needed, revisit option 1.
