# Passive Reflect for OpenClaw

`watch-host` monitors OpenClaw session transcript files and automatically keeps
your context files current as you use the agent — no explicit reflect commands
needed.

---

## How it works

```
OpenClaw session → idle timeout → transcript read → signal gate → write policy
                                                         │
                              gated_out: skip ──────────┤
                              quarantine: hold ──────────┤
                              silent_memory: MEMORY.md ──┤
                              queue_high_impact: digest ─┘
```

1. `watch-host` polls `--transcript-dir` every 30 seconds
2. A session is "closed" once its last user turn is older than `--idle-timeout-minutes`
3. The gate scores user turns for durable signals
4. Low-impact signals (goals, tensions, ideas) → silently written to `MEMORY.md`
5. High-impact signals (preferences, constraints, agent rules) → queued in a review digest, **not** written automatically

---

## Command

```bash
pnpm exec tsx src/cli.ts watch-host \
  --cwd /path/to/runtime-workspace \
  --host openclaw \
  --transcript-dir /path/to/openclaw/transcripts \
  --passive-reflect-enabled \
  --idle-timeout-minutes 10 \
  --gate-min-signal-score 0.2 \
  --no-dry-run
```

### Options

| Option | Default | Description |
|---|---|---|
| `--idle-timeout-minutes` | `10` | Minutes of silence before a session is processed |
| `--gate-min-signal-score` | `0.2` | Minimum weighted signal score to proceed |
| `--batch-review-targets` | `USER.md,AGENTS.md` | Targets to queue instead of write automatically |
| `--passive-reflect-enabled` | `false` | Must be set to enable passive reflect defaults |

---

## Write policies

| Policy | Trigger | Effect |
|---|---|---|
| `skip` | No durable signal or below threshold | Nothing written |
| `quarantine` | Opt-out / sensitive keyword detected | Held in quarantine table, never written |
| `silent_memory` | Goal, tension, or idea signal | `MEMORY.md` updated silently via section merge |
| `queue_high_impact` | Preference, constraint, or agent-rule signal | Queued in daily digest for human review |

---

## Signal scoring

| Signal | Weight | Patterns |
|---|---|---|
| `goal` | 0.25 | goal, priority, trying to, want to, aim, plan |
| `tension` | 0.25 | tension, stuck, confused, unclear, not sure, tradeoff |
| `preference` | 0.25 | I prefer, prefer, works best for me, I like |
| `constraint` | 0.25 | constraint, boundary, cannot, can't, must, avoid, do not want |
| `idea` | 0.20 | idea, maybe build, prototype, feature, experiment |
| `agent_rule` | 0.35 | agent should, always, never, avoid fluff, be direct |

Sessions score below `--gate-min-signal-score` are silently skipped.

---

## Privacy / opt-out

Any session containing these patterns is automatically **quarantined** — never written:

- `off the record`
- `do not save` / `don't save`
- `private`
- `health`
- `secret`

---

## Transcript formats

`watch-host` accepts `.jsonl`, `.json`, `.md`, or `.txt` files.

**JSONL (preferred)**
```jsonl
{"role":"user","content":"I prefer direct answers.","timestamp":"2026-03-29T00:00:00.000Z"}
{"role":"assistant","content":"Understood.","timestamp":"2026-03-29T00:00:01.000Z"}
```

**JSON array**
```json
[
  {"role":"user","content":"I prefer direct answers.","timestamp":"2026-03-29T00:00:00.000Z"}
]
```

**Tagged text**
```
user: I prefer direct answers.
assistant: Understood.
```

Only `user` turns are treated as authoritative input. Assistant turns are kept as debug metadata only.

---

## Review digest

High-impact items accumulate in:

```
<runtime-workspace>/.grow-agent-skill/reports/passive-review-YYYY-MM-DD.md
```

Example entry:
```markdown
## USER.md

- session: abc123
- confidence: high (0.85)
- why now: preference signal detected
- proposed change: I prefer direct answers.
- diff:
  + ### Profile: Preferences
  + - I prefer direct answers.
- action: review before any durable apply
```

To apply a reviewed change:
```bash
pnpm exec tsx src/cli.ts bootstrap-self \
  --cwd /path/to/runtime \
  --host openclaw \
  --input-file /path/to/reviewed-notes.txt \
  --no-dry-run --apply
```

---

## Duplicate suppression

Each processed session's content hash is stored in the trust ledger.
Re-processing the same session content produces a `gated_out: duplicate` decision — no duplicate writes.

---

## Running as a background process

For continuous passive refresh, run `watch-host` as a background daemon
alongside your normal OpenClaw usage:

```bash
# Start in background, log to file
pnpm exec tsx src/cli.ts watch-host \
  --cwd "$runtime" --host openclaw \
  --transcript-dir "$transcripts" \
  --passive-reflect-enabled --no-dry-run \
  >> "$runtime/.grow-agent-skill/watch-host.log" 2>&1 &
```

Or trigger it via a cron job / OpenClaw heartbeat after each session ends.
