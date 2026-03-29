# Passive Reflect For OpenClaw

Use this mode when OpenClaw is the primary companion-style host and you want durable context to update after a conversation naturally ends.

## Command

```bash
pnpm exec tsx src/cli.ts watch-host \
  --host openclaw \
  --cwd /path/to/runtime \
  --transcript-dir /path/to/openclaw/transcripts \
  --idle-timeout-minutes 10
```

## What It Does

- reads OpenClaw transcript/session files from the configured transcript directory
- treats one transcript file as one passive session
- waits until a session has been idle for the configured timeout
- runs a lightweight durable-signal gate before calling `reflect`
- silently writes low-risk `MEMORY.md` / shadow-lane updates
- queues `USER.md` / `AGENTS.md` candidates into a daily markdown digest instead of auto-writing them

## Transcript Assumptions

Supported formats:

- `.jsonl` with one turn object per line
- `.json` arrays of turn objects
- `.md` / `.txt` transcripts with `user:` / `assistant:` prefixes

Only user-authored turns are treated as authoritative durable input.
Assistant turns are kept only as debug metadata.

## Idle Timeout

- default: `10` minutes
- a session is processed only after the latest user turn is older than the timeout
- if a transcript keeps growing, it stays open and is not reflected yet

## Review Queue

High-impact candidates are written to:

- `runtime/.grow-agent-skill/reports/passive-review-YYYY-MM-DD.md`

This digest is the manual review surface for `USER.md` and `AGENTS.md`.

## Fallback Rule

Preferred path:

- stable local transcript/session files from OpenClaw

Fallback path:

- only if OpenClaw cannot expose a stable local transcript directory, use a thin wrapper that records stdin/stdout into transcript files first, then point `watch-host` at that directory

Do not modify OpenClaw internals for v1 unless the transcript-file path is impossible.
