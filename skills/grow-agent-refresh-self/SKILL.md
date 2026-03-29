---
name: grow-agent-refresh-self
description: |
  Run refresh-self against a local Grow with Your AI Agent runtime workspace.
  Use for weekly or biweekly refresh, drift checks, and recurring-signal review.
allowed-tools:
  - Bash
  - Read
  - Grep
  - Glob
---

# Grow Agent Refresh Self

Repo root:

- `<repo-root>`

Runtime workspace:

- `<runtime-workspace>`

Use this skill for a periodic refresh.

If no refresh text is provided, ask for it first.
Write the content into a temporary text file in the runtime workspace, then run:

```bash
repo="/path/to/repo"
runtime="/path/to/runtime-workspace"
input="$runtime/.grow-agent-skill/tmp/refresh-input.txt"
mkdir -p "$runtime/.grow-agent-skill/tmp"

pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" refresh-self \
  --cwd "$runtime" \
  --host codex \
  --no-dry-run \
  --apply \
  --input-file "$input"
```

`--apply` must be paired with `--no-dry-run` in CLI mode.

After running, summarize:

- recurring summary
- freshness window
- changes proposed or written
- any merge, conflict, blocked promotion, or resume behavior
