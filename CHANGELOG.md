# Changelog

Notable changes to Flare & Tell, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- The project is now available under the MIT License.
- Every page states that Flare & Tell does not give medical advice and links to a new About and privacy page that explains where your journal is kept and what leaves your browser.
- After your first save, the app asks the browser to keep your journal instead of deleting it to free space. My Data shows whether the browser agreed and suggests a backup when it did not.
- Saved products can be renamed from My Timeline, and the new name appears everywhere, including visit summaries. Products that no timeline entry uses can be removed.
- The app follows your device's dark mode, with readable contrast throughout, and turns off motion when your device asks for less.
- After one online visit, the app opens and works without a connection, including saving entries and downloading a visit summary PDF.
- A new Scan a Label page turns a typed or pasted ingredient panel into a numbered list you can check, edit and copy. Names broken across lines are rejoined, and "may contain" ingredients are marked. Nothing entered there is saved.

### Changed

- Deleting a timeline entry or saved question asks for confirmation in the row itself instead of in a browser pop-up, and keyboard focus moves predictably.

### Fixed

- Start Here source links open in a new tab, so following one no longer closes the journal or resets the fictional demo.

### Security

- The site sends a strict Content Security Policy and other security headers, so browsers block injected scripts, framing and referrer leaks.
