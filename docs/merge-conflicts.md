# Merge Conflict Handling

When a host file section has drifted since the last applied baseline:

1. The writeback path classifies the section as `manual_review_required`
2. No write is applied to that section
3. A typed `conflict` writeback failure is persisted
4. Re-run in review mode, inspect the compare block, then apply again once resolved

Conflict handling is section-scoped. Other safe sections may still apply.
