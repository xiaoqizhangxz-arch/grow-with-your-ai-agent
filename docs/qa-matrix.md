# Skill QA Matrix

Run this matrix at four gates:

- `QA-0`: before internal dogfood
- `QA-1`: weekly during internal dogfood
- `QA-2`: before external pilot
- `QA-3`: before beta closeout

## Command Matrix

| Area            | Surface                        | Expected result                                                                          |
| --------------- | ------------------------------ | ---------------------------------------------------------------------------------------- |
| init            | empty workspace                | creates `USER.md`, `AGENTS.md`, `MEMORY.md`, `IDEAS.md`, `.grow-agent-skill/config.json` |
| bootstrap-self  | Codex, dry-run                 | prepares `USER.md` and `AGENTS.md` candidates and review shell                           |
| reflect light   | Codex, dry-run                 | stays in `reflect_light` and produces reviewable memory/profile output                   |
| reflect deep    | Codex, dry-run                 | surfaces uncertainty or blocked promotion where needed                                   |
| reflect off     | Codex, dry-run                 | rejects durable capture and quarantines input                                            |
| refresh-self    | Generic AGENTS, apply-approved | writes approved `AGENTS.md` / `MEMORY.md` updates without corruption                     |
| watch-host      | OpenClaw transcript mode       | gates passive sessions, silently writes memory, and queues USER/AGENTS review digests    |
| preview-review  | both hosts                     | renders fixed trust-critical text contract                                               |
| explain-routing | both hosts                     | exposes mode, objects, projections, and replay trace                                     |
| resume-review   | both hosts                     | reuses in-progress review session instead of starting over                               |
| replay-fixture  | both hosts                     | shows diff across policy versions                                                        |
| qa-skill        | operator surface               | emits `skill-qa-report.md`, `dogfood-blockers.md`, `known-good-commands.md`              |
| dogfood-metrics | operator surface               | emits current completion/failure/promotion metrics                                       |

## Severity Rules

- `P0`: silent overwrite, corruption, wrong-surface leakage, resume corruption, fail-open consent bug
- `P1`: command or docs failure that blocks dogfood or pilot
- `P2`: wording, ergonomics, or low-risk presentation issues

## Exit Gate

- `0` open `P0`
- `0` open `P1` that blocks the next stage
- at least one full happy-path run for `Codex` and `Generic AGENTS`
