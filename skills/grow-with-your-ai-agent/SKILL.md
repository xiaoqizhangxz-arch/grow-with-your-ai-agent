---
name: grow-with-your-ai-agent
description: |
  Optional skill wrapper for the local Grow with Your AI Agent CLI.
  Use for init, bootstrap-self, reflect, refresh-self, watch-host, preview-review,
  explain-routing, resume-review, qa-skill, and dogfood-metrics in a local runtime workspace.
allowed-tools:
  - Bash
  - Read
  - Grep
  - Glob
---

# Grow with Your AI Agent

This skill wraps the local CLI runtime in a repo clone and runtime workspace.
It is local-first: durable state stays in the runtime workspace,
not in the repo root.

Repo root:

- `<repo-root>`

Runtime workspace:

- `<runtime-workspace>`

## Primary commands

```bash
repo="/path/to/repo"
runtime="/path/to/runtime-workspace"

pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" init --cwd "$runtime"
pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" bootstrap-self --cwd "$runtime" --host codex --no-dry-run --apply --input-file /path/to/bootstrap.txt
pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" reflect --cwd "$runtime" --host codex --no-dry-run --apply --input-file /path/to/reflect.txt
pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" refresh-self --cwd "$runtime" --host codex --no-dry-run --apply --input-file /path/to/refresh.txt
pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" watch-host --cwd "$runtime" --host openclaw --transcript-dir /path/to/openclaw/transcripts --idle-timeout-minutes 10
pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" preview-review reflect --cwd "$runtime" --input-file /path/to/reflect.txt
pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" explain-routing reflect --cwd "$runtime" --input-file /path/to/reflect.txt
pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" resume-review reflect --cwd "$runtime"
pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" qa-skill --cwd "$runtime" --report-dir "$runtime/.grow-agent-skill/reports"
pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" dogfood-metrics --cwd "$runtime" --format markdown --report-dir "$runtime/.grow-agent-skill/reports"
```

In CLI mode, `--apply` is rejected unless it is paired with `--no-dry-run`.

## Recommended skill-level entrypoints

Prefer these narrower slash commands in normal usage:

- `grow-agent-dogfood-start`
- `grow-agent-bootstrap-self`
- `grow-agent-reflect`
- `grow-agent-refresh-self`
- `grow-agent-qa-skill`
- `grow-agent-dogfood-metrics`

## Assumptions

- The CLI backend lives in the repo root above.
- The runtime workspace is local and writable.
- Default durable surfaces are `USER.md`, `AGENTS.md`, `MEMORY.md`, and `IDEAS.md`.
