# Keep the journal in the browser

## Status

Superseded for the journal by [ADR 0005](0005-remove-the-journal-without-an-export.md). The rule that personal data stays in the browser still applies.

## Context

The journal contains self-reported skin observations, product use, and questions for clinical visits. Users need to keep those records, review what they share, and recover their journal independently of the hosted app.

## Decision

Store personal records in IndexedDB. Serve the application, its images, and its PDF font as static assets. Generate visit PDFs in the browser from the selected preview and provide a versioned JSON backup for the entire journal. Validate a backup before opening the transaction that replaces the records. Keep fictional demo records in a separate in-memory journal.

An account-backed store could provide automatic sync and recovery. A server-generated PDF could simplify support for additional writing systems. Both would require sending journal data beyond the browser, which is outside the privacy model for this release.

## Consequences

- Personal records stay with the browser and site address. Changing devices or clearing storage can remove access unless the user has a backup.
- A shared PDF contains the entries and questions selected in the preview. A JSON backup contains the full journal and should be stored privately.
- The report keeps the date precision originally entered. Approximate months overlap a report window by calendar month. Unknown dates require explicit inclusion.
- The PDF font supports common Latin, Greek, and Cyrillic text and punctuation. Unsupported characters remain available in the browser and JSON backup.

The PDF font is Noto Sans from the [upstream font repository](https://github.com/notofonts/noto-fonts/tree/ffebf8c1ee449e544955a7e813c54f9b73848eac/hinted/ttf/NotoSans), distributed with its [Open Font License](../../e2e/fixtures/NotoSans-LICENSE.txt), now used only by the browser tests.
