---
name: grow-agent-qa-skill
description: |
  Run the D0/D1 skill QA gate against a local Grow with Your AI Agent runtime workspace.
  Use before adopting the tool in a new workspace and then as a recurring regression gate.
allowed-tools:
  - Bash
  - Read
  - Grep
  - Glob
---

# Grow Agent QA Skill

Repo root:

- `<repo-root>`

Runtime workspace:

- `<runtime-workspace>`

Run:

```bash
repo="/path/to/repo"
runtime="/path/to/runtime-workspace"

pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" qa-skill \
  --cwd "$runtime" \
  --report-dir "$runtime/.grow-agent-skill/reports"
```

Then report:

- pass/fail
- blocker count
- report paths
- key known-good commands

Use the generated artifacts here:

- `$runtime/.grow-agent-skill/reports/skill-qa-report.md`
- `$runtime/.grow-agent-skill/reports/dogfood-blockers.md`
- `$runtime/.grow-agent-skill/reports/known-good-commands.md`
