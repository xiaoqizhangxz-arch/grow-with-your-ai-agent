# Rollback and Recovery

Every successful writeback stores a recovery recipe in the trust ledger:

- `hostTarget`
- `sectionKey`
- `restoreContent`

If a write needs to be reversed:

1. Read the latest trust ledger entry for the affected section
2. Restore `restoreContent` into the host file
3. Re-run in dry-run or preview mode before applying again
