# Security Policy

## Supported Versions

This project is pre-1.0. Security fixes are applied on the latest mainline state.

## Reporting

Please do not open public issues for suspected secrets exposure, local data leakage, or trust-boundary bugs.

Report privately to the maintainer with:

- what you observed
- reproduction steps
- affected command or host surface
- whether durable files or local SQLite state were modified

## Scope

Security-sensitive areas include:

- durable writeback into `USER.md`, `AGENTS.md`, `MEMORY.md`, and `IDEAS.md`
- quarantine and fail-closed behavior
- passive transcript ingestion
- local SQLite storage of raw payloads and trust ledger records
