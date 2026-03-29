---
name: grow-agent-dogfood-metrics
description: |
  Summarize current dogfood metrics from a local Grow with Your AI Agent runtime workspace.
  Use during validation and before pilot-readiness review.
allowed-tools:
  - Bash
  - Read
  - Grep
  - Glob
---

# Grow Agent Dogfood Metrics

Repo root:

- `<repo-root>`

Runtime workspace:

- `<runtime-workspace>`

Run:

```bash
repo="/path/to/repo"
runtime="/path/to/runtime-workspace"

pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" dogfood-metrics \
  --cwd "$runtime" \
  --format markdown \
  --report-dir "$runtime/.grow-agent-skill/reports"
```

Then summarize:

- bootstrap / reflect / refresh completion
- writeback acceptance
- conflict rate
- blocked promotion rate
- report paths

Notes:

- Regenerate this report at every D2 checkpoint.
- Treat the newest `dogfood-metrics` output as the source of truth, not an older snapshot file.
