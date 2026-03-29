# Install and Init

## Setup

1. Run `pnpm install`
2. Run `pnpm approve-builds --all`
3. Run `pnpm typecheck && pnpm test && pnpm build`

## Initialize a Workspace

```bash
pnpm exec tsx src/cli.ts init --cwd /path/to/workspace
```

This creates:

- `USER.md`
- `AGENTS.md`
- `MEMORY.md`
- `IDEAS.md`
- `.grow-agent-skill/config.json`

## First Run

```bash
pnpm exec tsx src/cli.ts bootstrap-self --cwd /path/to/workspace --host codex --input-file tests/fixtures/bootstrap.txt --no-dry-run --apply
```

`--apply` requires `--no-dry-run` in CLI mode. Use that pair whenever you want durable writeback.

## QA and Metrics

Run the D0 gate:

```bash
pnpm exec tsx src/cli.ts qa-skill --cwd /path/to/workspace --report-dir /path/to/workspace/.grow-agent-skill/reports
```

Inspect current metrics:

```bash
pnpm exec tsx src/cli.ts dogfood-metrics --cwd /path/to/workspace --format markdown --report-dir /path/to/workspace/.grow-agent-skill/reports
```

Regenerate `dogfood-metrics` at every checkpoint. Treat the latest report as the source of truth, not an older snapshot.

## Passive OpenClaw Mode

To run passive reflect from OpenClaw transcripts:

```bash
pnpm exec tsx src/cli.ts watch-host --host openclaw --cwd /path/to/workspace --transcript-dir /path/to/openclaw/transcripts --idle-timeout-minutes 10
```

High-impact candidates will accumulate in `/path/to/workspace/.grow-agent-skill/reports/passive-review-YYYY-MM-DD.md`.
