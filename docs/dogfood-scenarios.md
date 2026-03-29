# Dogfood Scenarios

Use these scenarios during internal dogfood and weekly regression triage.

1. Empty workspace init and first bootstrap
2. Starter workspace bootstrap refresh
3. Messy reflect input with multiple topics
4. Deep reflect that produces blocked promotion
5. Manual drift in `USER.md` before re-applying bootstrap
6. Manual drift in `AGENTS.md` before refresh apply
7. Repeated apply on same input to confirm idempotency
8. Interrupted dry-run review followed by `resume-review`
9. Denied/high-sensitivity reflect input that must quarantine
10. Replay diff after policy change
11. Missing file surfaces with BYOM override
12. Plain terminal host fallback for review shell scanning
13. OpenClaw passive transcript with trivial chat should gate out
14. OpenClaw passive transcript with stable preference should queue USER/AGENTS review digest
