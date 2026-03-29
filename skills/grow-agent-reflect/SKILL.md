---
name: grow-agent-reflect
description: |
  Run reflect against a local Grow with Your AI Agent runtime workspace.
  Use for self-clarification, goals, tensions, constraints, and idea capture.
allowed-tools:
  - Bash
  - Read
  - Grep
  - Glob
---

# Grow Agent Reflect

Repo root:

- `<repo-root>`

Runtime workspace:

- `<runtime-workspace>`

Use this skill when the user wants to reflect on a question, tension, goal, or idea.

If no reflection text is provided, ask for it first.
Routing mode is inferred by the CLI:

- default expected path: `reflect_light`
- messy, high-signal, or idea-heavy inputs should naturally route toward `reflect_deep`
- use `reflect_off` only when the user explicitly wants reflection disabled

Write the content into a temporary text file in the runtime workspace, then run:

```bash
repo="/path/to/repo"
runtime="/path/to/runtime-workspace"
input="$runtime/.grow-agent-skill/tmp/reflect-input.txt"
mkdir -p "$runtime/.grow-agent-skill/tmp"

pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" reflect \
  --cwd "$runtime" \
  --host codex \
  --no-dry-run \
  --apply \
  --input-file "$input"
```

`--apply` must be paired with `--no-dry-run` in CLI mode.

After running, summarize:

- mode actually used
- structured `tensions`, `goals`, `constraints`, and `themeSummary` if present
- any blocked promotion or uncertainty
- what was written, if anything
