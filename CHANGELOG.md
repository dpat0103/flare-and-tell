# Changelog

Notable changes to Flare & Tell, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- See what was in use around a reaction or flare: what you started or stopped in the 14 days before, what was already in use and what has no recorded dates, each with its matches with your list. It lists what you recorded and cannot tell what caused a reaction.
- Record the dates of a reaction or flare, from My products. Only a start and an optional end are saved, and they stay in this browser and in the backups you download.
- Record when you started and stopped using a product. Dates are optional, and one you leave blank stays unknown. Starting again keeps the earlier dates, and you can add, correct or remove them and say how often you used it. Backups made from now on hold these dates and cannot be opened by an older version of the app; older backups still work.
- On an iPhone or iPad, My products and My list now warn that the browser may delete what you saved, and explain how to keep it with a backup and the home screen app. My products and Backup show when you last downloaded a backup.
- Adding something to your list shows at once which of your saved products contain it, in the label's own words, and which could not be fully checked. For a prescription or medicated product, the app says to check with a doctor or pharmacist before you stop using it.
- Find an ingredient in your saved products by any of its names, see the exact wording on each label, and add it to your list from the results.
- One backup file now holds your list, your products and the dates of your reactions. Restoring can add it to what you have or replace it, and nothing changes if any part of the file cannot be read. Older list backups still work.
- My products: save a product after checking its label, with its brand, type, status and claims. Each one is checked again whenever your list changes, and is marked when its ingredient list is incomplete or not confirmed. Products stay in this browser, and photos are not saved.
- Open a saved product to edit its details, status or ingredients, or to delete it. Filter your products by type and status.
- Ingredients closely related to something on your list are shown separately, with how they are related and a source. They are never counted as matches. Names that only look like a paraben, an isothiazolinone or a daisy-family plant used to be matches and are now shown this way.
- Each entry on your list can record where it came from (a patch test, other doctor's advice or your own suspicion), a test type, a date and notes. Lists and backups you already have still open.
- Download your list as a file and restore it on another phone or browser.
- My list keeps your own allergens in this browser: add catalog entries, whole families or your own terms, and stop flagging ones you tolerate. Matches with your list come first.
- Flare & Tell now checks a label against a sourced catalog of common contact allergens. Matches come first, each with its family, reason and source, and near misses from a photo are shown for you to confirm. It never calls a product safe.
- The project is now available under the MIT License.
- Scan a Label turns a typed or pasted ingredient panel into a numbered list you can check, edit and copy. Names broken across lines are rejoined, and "may contain" ingredients are marked. Nothing entered there is saved. When a label lists its active ingredients separately, the page says that they were not read into the list.
- Scan a Label can read a photo of the ingredient list, taken with the camera or chosen from your photos. The photo is read on your device and never uploaded; the first scan downloads the reader, about 10 MB. Names that were hard to read are marked "Check" so you can compare them with the package.
- The app follows your device's dark mode, turns off motion when your device asks for less, and works without a connection after one online visit.
- An About and privacy page explains what stays on your device, and every page states that Flare & Tell does not give medical advice.

### Changed

- Flare & Tell now says that it is for anyone who checks the products in their routine, with eczema, a contact allergy or neither, and that it does not check for food or drug allergies.
- On a phone, Check, My products and My list are now at the bottom of the screen, within reach of your thumb. About and privacy is linked at the end of every page.
- When a label has a second ingredient list, or the list goes on after other text, the page says what was not checked. A term of your own beside another match in the same name is now shown too.
- Matches with your own list now come first and have their own count. Other common allergens follow in a quieter section.
- "No match found" appears only after you confirm that the ingredient list is complete and matches the package. Until then the app says that the label could not be fully checked.
- A misread version of one of your own terms is shown as a possible match.
- Products that list active ingredients separately can be fully checked once you add and confirm both lists.
- The label screen is now the home page, with a simpler phone-first design: the photo buttons and the paste box fit on one screen.

### Removed

- The journal, Visit Prep, the guides, Explore, My Data and the fictional demo. Entries already saved stay in the browser until its site data is cleared, but the app no longer opens them.

### Security

- The site sends a strict Content Security Policy and other security headers, so browsers block injected scripts, framing and referrer leaks.
