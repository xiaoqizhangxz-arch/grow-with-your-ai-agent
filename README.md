# Grow with Your AI Agent

Local-first `setup / reflect / refresh` copilot for `Codex`, `OpenClaw`, and generic `AGENTS.md` hosts.

Keeps your agent's context files (`USER.md`, `AGENTS.md`, `MEMORY.md`) current as you work — either through explicit reflection commands or passively, by watching conversation transcripts and updating them in the background.

---

## What it does

Most agents have `USER.md`, `AGENTS.md`, and `MEMORY.md` files that describe who you are, how you work, and what you're building. These files drift. Deep rules go untouched. New preferences aren't captured. Context slowly becomes stale.

This tool gives you two ways to keep them fresh:

### Active — you tell it explicitly
```
bootstrap-self   Set up a new workspace with your first self-description
reflect          Capture goals, tensions, preferences, and ideas after any session
refresh-self     Weekly or biweekly update pass over your context files
```

### Passive — it watches and updates automatically
```
watch-host       Monitor OpenClaw transcript files; gate sessions on signal quality;
                 silently update MEMORY.md for low-impact signals; queue USER.md /
                 AGENTS.md changes for your review before writing them
```

---

## How passive reflect works

```
OpenClaw session ends
      │
      ▼
watch-host polls transcript dir (every 30s)
      │
      ▼
gate: any durable signals? (goals, tensions, preferences, constraints, ideas, agent rules)
      │                          │
   gated out                  gated in
   (nothing written)               │
                                   ▼
                      writePolicy decision
                      ┌─────────────────────────────────────────┐
                      │ silent_memory      → MEMORY.md updated   │
                      │ queue_high_impact  → USER.md / AGENTS.md │
                      │                     queued for review     │
                      │ quarantine         → sensitive content    │
                      │                     held, never written   │
                      └─────────────────────────────────────────┘
```

Preferences, constraints, and agent rules are **never written automatically** to `USER.md` or `AGENTS.md`. They accumulate in a `passive-review-<date>.md` digest for you to review and apply when ready.

---

## Install

```bash
pnpm install
pnpm approve-builds --all
pnpm typecheck
pnpm test
pnpm build
```

---

## Quick start

### Init a workspace
```bash
pnpm exec tsx src/cli.ts init --cwd /path/to/workspace
```

### Bootstrap (first-time self-description)
```bash
pnpm exec tsx src/cli.ts bootstrap-self \
  --cwd /path/to/workspace \
  --host codex \
  --input-file my-self-description.txt \
  --no-dry-run --apply
```

### Reflect after a session
```bash
pnpm exec tsx src/cli.ts reflect \
  --cwd /path/to/workspace \
  --host codex \
  --input-file my-reflect-notes.txt \
  --no-dry-run --apply
```

### Start passive watcher (OpenClaw)
```bash
pnpm exec tsx src/cli.ts watch-host \
  --cwd /path/to/workspace \
  --host openclaw \
  --transcript-dir /path/to/openclaw/transcripts \
  --passive-reflect-enabled \
  --idle-timeout-minutes 10 \
  --no-dry-run
```

### Review passive high-impact digest
```bash
cat /path/to/workspace/.grow-agent-skill/reports/passive-review-2026-03-29.md
```

---

## All commands

| Command | What it does |
|---|---|
| `init` | Create `USER.md`, `AGENTS.md`, `MEMORY.md`, `IDEAS.md`, workspace config |
| `bootstrap-self` | First high-quality self-description → USER/AGENTS candidates |
| `reflect` | Capture goals, tensions, ideas from a session |
| `refresh-self` | Weekly context refresh pass |
| `watch-host` | Passive transcript watcher (OpenClaw) |
| `preview-review` | Preview what a reflect run would produce |
| `explain-routing` | Show how input would be routed through policy |
| `resume-review` | Resume an in-progress review session |
| `replay-fixture` | Regression test: replay a fixture, diff against baseline |
| `inspect-store` | Dump SQLite store state |
| `qa-skill` | D0 QA gate — verify skill health |
| `dogfood-metrics` | Summarize completion, conflict, quarantine counts |

---

## Write policies

| Policy | Trigger | Effect |
|---|---|---|
| `skip` | No durable signal | Nothing written |
| `quarantine` | Sensitive / opt-out content | Held for review, never written |
| `silent_memory` | Goal, tension, idea | MEMORY.md updated silently |
| `queue_high_impact` | Preference, constraint, agent rule | Queued in digest, USER/AGENTS untouched |

Opt-out: any session containing `off the record`, `private`, `health`, `do not save`, or `secret` is automatically quarantined.

---

## Safety model

- **Dry-run by default.** `--apply` alone is rejected; requires `--no-dry-run --apply` together.
- **Section-level drift detection.** User-authored content in `USER.md` / `AGENTS.md` is never silently overwritten. Manual edits are surfaced as `manual_review_required` conflicts.
- **Idempotent.** Re-applying the same input is a no-op at the section scope.
- **Audit chain.** Every write, conflict, quarantine, and blocked promotion is persisted in SQLite with provenance.

---

## Transcript formats (watch-host)

Accepts `.jsonl`, `.json`, `.md`, or `.txt` files.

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

---

## Operator docs

`docs/` contains full operator documentation:

- `install-init.md` — installation and workspace setup
- `dogfood-scenarios.md` — example usage patterns
- `qa-matrix.md` — QA gate checklist
- `known-limitations.md` — current constraints
- `merge-conflicts.md` — conflict recovery
- `rollback-recovery.md` — rollback procedures
- `pilot-readiness-checklist.md` — external pilot checklist
- `passive-reflect-openclaw.md` — passive reflect deep dive

---

## Skills (optional)

`skills/` contains helper wrappers for agent environments (Codex, Claude Code, etc.):

- `grow-with-your-ai-agent` — primary skill wrapper
- `grow-agent-bootstrap-self`
- `grow-agent-reflect`
- `grow-agent-refresh-self`
- `grow-agent-watch-host`
- `grow-agent-qa-skill`
- `grow-agent-dogfood-metrics`
- `grow-agent-dogfood-start`

---

## License

MIT. See [LICENSE](LICENSE).
