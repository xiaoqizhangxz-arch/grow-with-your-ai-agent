---
name: grow-agent-watch-host
description: |
  Start the passive reflect watcher for the Grow with Your AI Agent skill.
  Monitors OpenClaw transcript files, gates each session for durable signals,
  silently updates MEMORY.md for low-impact signals, and queues USER.md /
  AGENTS.md changes for human review rather than writing them automatically.
  Use this for continuous passive context refresh during normal agent use.
allowed-tools:
  - Bash
  - Read
---

# grow-agent-watch-host

Passive reflect watcher. Reads OpenClaw session transcripts, gates on signal
quality, and updates the grow-agent-skill runtime workspace automatically.

## Behavior

| Signal type | Write policy |
|---|---|
| No durable signal detected | `skip` — nothing written |
| Sensitive / opt-out content | `quarantine` — held for review |
| Goal / tension / idea | `silent_memory` — MEMORY.md updated silently |
| Preference / constraint / agent rule | `queue_high_impact` — queued for human review, USER.md / AGENTS.md not touched |

A `passive-review-<date>.md` digest is written to `.grow-agent-skill/reports/`
whenever high-impact items accumulate.

## Usage

```bash
repo="/path/to/grow-with-your-ai-agent"
runtime="/path/to/runtime-workspace"
transcripts="/path/to/openclaw/transcripts"

# Run continuously (poll every 30s)
pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" watch-host \
  --cwd "$runtime" \
  --host openclaw \
  --transcript-dir "$transcripts" \
  --passive-reflect-enabled \
  --idle-timeout-minutes 10 \
  --no-dry-run

# Run once (for testing / cron)
pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" watch-host \
  --cwd "$runtime" \
  --host openclaw \
  --transcript-dir "$transcripts" \
  --passive-reflect-enabled \
  --idle-timeout-minutes 10 \
  --no-dry-run \
  # (once mode via --once flag or end after first cycle)
```

## Transcript format

Accepts `.jsonl`, `.json`, `.md`, or `.txt` files in `--transcript-dir`.

JSONL (preferred):
```jsonl
{"role":"user","content":"I prefer direct answers.","timestamp":"2026-03-29T00:00:00.000Z"}
{"role":"assistant","content":"Understood.","timestamp":"2026-03-29T00:00:01.000Z"}
```

Tagged text (fallback):
```
user: I prefer direct answers.
assistant: Understood.
```

## Gate thresholds

Default `--gate-min-signal-score 0.2`. Lower = more sessions pass gate.
Signals: `goal` (0.25) · `tension` (0.25) · `preference` (0.25) · `constraint` (0.25) · `idea` (0.2) · `agent_rule` (0.35)

## Privacy

Any session containing `off the record`, `private`, `health`, `do not save`,
or `secret` is automatically quarantined and never written to host files.

## Review digest

High-impact items accumulate in `.grow-agent-skill/reports/passive-review-<date>.md`.
Review and apply manually when ready:

```bash
pnpm --dir "$repo" exec tsx "$repo/src/cli.ts" bootstrap-self \
  --cwd "$runtime" --host openclaw \
  --input-file /path/to/reviewed-content.txt \
  --no-dry-run --apply
```
