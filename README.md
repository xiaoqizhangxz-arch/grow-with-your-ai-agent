# Grow with Your AI Agent Skill

Local-first `setup / reflect / refresh` runtime for `Codex`, `OpenClaw`, and generic `AGENTS.md` hosts.

## Current slice

This repository currently implements a real Phase 0 plus a harder tranche across M1-M7 foundations:

- TypeScript/Node CLI with `bootstrap-self`, `reflect`, `refresh-self`, and `watch-host`
- local SQLite store with migrations for raw payloads, quarantine, events, objects, snapshots, baselines, review sessions, trust ledger, writeback failures, policy runs, and stage cache
- canonical objects with identity keys, supersede links, promotion states, review session progress, and derived snapshots
- structured extraction with schema gate and quarantine path
- JSON-backed policy packs and prompt modules with stage-cache-backed routing
- section-based projections for `USER.md`, `AGENTS.md`, `MEMORY.md`, and the shadow idea lane
- drift-aware writeback with section-level merge classification, typed failures, and recovery recipes
- text review shell with decision state persistence, resume cursor, and replay trace output
- replay fixture runner and diff summaries for policy regression checks
- command-specific result enrichment for bootstrap, reflect, and refresh
- passive OpenClaw transcript watcher with idle-timeout gating and queued high-impact review digests
- QA gate and metrics reports for local validation
- optional skill wrappers, init flow, starter workspace, and operator docs
- `Codex`, `OpenClaw`, and `Generic AGENTS` host adapters
- dry-run by default, explicit `apply-approved` path via `--no-dry-run --apply`

## Install

```bash
pnpm install
pnpm approve-builds --all
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## License

MIT. See [LICENSE](LICENSE).

## Example

```bash
pnpm exec tsx src/cli.ts bootstrap-self --cwd . --host codex --input-file tests/fixtures/bootstrap.txt
pnpm exec tsx src/cli.ts reflect --cwd . --host codex --input-file tests/fixtures/reflect.txt
pnpm exec tsx src/cli.ts refresh-self --cwd . --host generic_agents --input-file tests/fixtures/refresh.txt
pnpm exec tsx src/cli.ts watch-host --cwd /path/to/runtime --host openclaw --transcript-dir /path/to/openclaw/transcripts --idle-timeout-minutes 10
pnpm exec tsx src/cli.ts inspect-store --cwd .
pnpm exec tsx src/cli.ts init --cwd /path/to/workspace
pnpm exec tsx src/cli.ts resume-review reflect --cwd .
pnpm exec tsx src/cli.ts preview-review reflect --cwd . --input-file tests/fixtures/reflect.txt
pnpm exec tsx src/cli.ts explain-routing reflect --cwd . --input-file tests/fixtures/reflect.txt
pnpm exec tsx src/cli.ts replay-fixture reflect --cwd . --input-file tests/fixtures/reflect.txt --compare-policy-version policy.v2
pnpm exec tsx src/cli.ts qa-skill --cwd . --report-dir ./.grow-agent-skill/reports
pnpm exec tsx src/cli.ts dogfood-metrics --cwd . --format markdown --report-dir ./.grow-agent-skill/reports
```

To write approved projections into `USER.md`, `AGENTS.md`, and `MEMORY.md` in the target workspace:

```bash
pnpm exec tsx src/cli.ts bootstrap-self --cwd /path/to/workspace --host codex --input-file tests/fixtures/bootstrap.txt --no-dry-run --apply
```

`--apply` by itself is rejected in CLI mode. Use `--no-dry-run --apply` when you intend to write durable changes.

## Current behavior notes

- Inputs now pass through `input envelope -> extraction schema gate -> canonical event/store`.
- `reflect_off` and malformed extraction results are rejected or quarantined instead of silently entering canonical state.
- Low-confidence or blocked idea fragments are preserved as blocked promotions instead of being written directly into durable host files.
- Host files are updated through marked sections, with section-level merge classification and persisted recovery recipes.
- Review sessions stay `in_progress` for dry-run/review-only flows and can be resumed through `resume-review`.
- Re-applying the same approved input is idempotent at the section scope and does not duplicate trust ledger writes.
- `init` writes `USER.md`, `AGENTS.md`, `MEMORY.md`, `IDEAS.md`, and `.grow-agent-skill/config.json`.
- Internal skill/operator docs live in `docs/`, the skill wrapper lives in `skills/grow-with-your-ai-agent/`, and the starter workspace lives in `examples/starter-workspace/`.
- `qa-skill` writes `skill-qa-report.md`, `dogfood-blockers.md`, and `known-good-commands.md` into the report directory.
- `dogfood-metrics` summarizes local completion, writeback, conflict, blocked-promotion, quarantine, and replay counts from the SQLite store.
- `watch-host` is the passive automation entrypoint for OpenClaw transcript ingestion.
- Keep local reports under the workspace `.grow-agent-skill/reports/` directory and regenerate `dogfood-metrics` at each checkpoint instead of relying on older snapshots.

## Repository Notes

- This repository is safe to use from any local clone path; no iCloud, Obsidian, or personal absolute paths are required.
- Generated workspaces, runtime archives, SQLite files, and local report directories are ignored by git.
- The `skills/` directory contains optional helper wrappers for agent environments; the CLI in `src/cli.ts` is the primary public surface.
