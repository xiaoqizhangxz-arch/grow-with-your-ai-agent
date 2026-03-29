---
name: grow-agent-bootstrap-self
description: |
  Run bootstrap-self against a local Grow with Your AI Agent runtime workspace.
  Use when starting a new user's bootstrap/self-description.
allowed-tools:
  - Bash
  - Read
  - Grep
  - Glob
---

# Grow Agent Bootstrap Self

Repo root:

- `<repo-root>`

Runtime workspace:

- `<runtime-workspace>`

Use this skill when the user wants to bootstrap the runtime workspace with a real self-description.

If the user has not provided bootstrap content yet, ask for it first.
Write the content into a temporary text file in the runtime workspace, then run:

```bash
repo="/path/to/repo"
runtime="/path/to/runtime-workspace"
input="$runtime/.grow-agent-skill/tmp/bootstrap-input.txt"
mkdir -p "$runtime/.grow-agent-skill/tmp"

pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" bootstrap-self \
  --cwd "$runtime" \
  --host codex \
  --no-dry-run \
  --apply \
  --input-file "$input"
```

`--apply` must be paired with `--no-dry-run` in CLI mode.

After running, summarize:

- session id
- summary
- command-specific `setupRationale` and `initializationSummary` if present
- what was written to `USER.md` and `AGENTS.md`
- whether any blocked promotions or uncertainties appeared
