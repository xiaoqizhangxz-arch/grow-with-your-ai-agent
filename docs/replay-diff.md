# Replay Diff

Use replay diff to compare policy behavior without editing business code.

```bash
pnpm exec tsx src/cli.ts replay-fixture reflect --cwd . --input-file tests/fixtures/reflect.txt --compare-policy-version policy.v2
```

The diff reports:

- mode changes
- object lane changes
- projection target/status changes
- blocked promotion deltas
- promotion candidate deltas
