# Contributing

## Prerequisites

- Node.js `>=22`
- `pnpm@10`

## Setup

```bash
pnpm install
pnpm approve-builds --all
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Development Workflow

1. Make changes in the repository root.
2. Use `pnpm exec tsx src/cli.ts init --cwd /path/to/workspace` to create a fresh local workspace.
3. Validate your change against a real workspace when it affects writeback, review, replay, or passive host flows.
4. Run the full check suite before opening a pull request.

## Pull Requests

- Keep changes scoped.
- Add or update tests when behavior changes.
- Update docs when command surface, file paths, or operator behavior changes.
- Do not commit local workspaces, runtime archives, SQLite files, or generated reports.

## Safety

- `--apply` must be paired with `--no-dry-run` in CLI mode.
- Treat `USER.md` and `AGENTS.md` as high-impact surfaces.
- Prefer replay and QA checks when changing routing, extraction, or projection behavior.
