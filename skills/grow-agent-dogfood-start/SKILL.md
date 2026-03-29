---
name: grow-agent-dogfood-start
description: |
  Prepare or verify a local Grow with Your AI Agent runtime workspace.
  Use first in a new thread before real usage. It verifies the repo build, ensures
  the runtime workspace is initialized, and runs the D0 QA gate.
allowed-tools:
  - Bash
  - Read
  - Grep
  - Glob
---

# Grow Agent Dogfood Start

Use this skill to verify the repo and runtime are ready for usage.

Repo root:

- `<repo-root>`

Runtime workspace:

- `<runtime-workspace>`

Run, in order:

```bash
repo="/path/to/repo"
runtime="/path/to/runtime-workspace"

pnpm --dir "$repo" install
pnpm --dir "$repo" approve-builds --all || true
pnpm --dir "$repo" typecheck
pnpm --dir "$repo" test
pnpm --dir "$repo" build
pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" init --cwd "$runtime"
pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" qa-skill --cwd "$runtime" --report-dir "$runtime/.grow-agent-skill/reports"
```

Then report:

- whether QA passed
- report paths under `$runtime/.grow-agent-skill/reports`
- the next recommended command: `grow-agent-bootstrap-self`

Notes:

- This step is fully automatable and does not require human judgment.
- If everything is already green, keep the summary short and move on.
