# Diagnosed eczema in the 2024 National Health Interview Survey

Checked December 12, 2026. [Adult Data Brief 545](https://www.cdc.gov/nchs/products/databriefs/db545.htm) and [child Data Brief 546](https://www.cdc.gov/nchs/products/databriefs/db546.htm) use household interviews representing U.S. civilians outside institutions. Both rash and professional diagnosis questions must be affirmative. These are population shares within each age group. They do not measure first diagnoses in 2024 or individual risk.

For each brief the total in [the snapshot](../src/nhis.json) is the eczema row of Table 1 (data table for Figure 1). The ordered age rows are the age section of Table 3 (Figure 3). Read the percentage and parenthesized 95% limits, excluding standard errors and footnote markers. The [regression test](../src/survey.test.ts) lists the nine reconciled triples. Preserve one decimal place. The adult age footnote reports a significant quadratic trend. The accompanying text identifies the specific adult differences in the detail view. The child brief finds no significant age differences.

Both appeared January 8, 2026 per the published dates in [CDC Stacks 174634](https://stacks.cdc.gov/view/cdc/174634) and [174635](https://stacks.cdc.gov/view/cdc/174635). January 13 is the archive availability date.

Updates are manual. Compare a separate candidate against the named tables and definitions. Reject missing or suppressed rows rather than entering zero. Retain the last reviewed file if any check fails. Review source links, dates, scale, notes, validation rules and independent expected values together in a PR before replacing the snapshot. CI needs no CDC connection.
