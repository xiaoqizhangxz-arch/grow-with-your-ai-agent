import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, expect, test } from 'vitest';
import { codexAdapter } from '../src/adapters/codex.js';
import { genericAgentsAdapter } from '../src/adapters/generic-agents.js';
import { loadConfig } from '../src/config/index.js';
import { SkillStore } from '../src/db/store.js';
import { runReflect } from '../src/commands/reflect.js';
import { runRefreshSelf } from '../src/commands/refresh-self.js';
import { runSkillCommand } from '../src/runtime/pipeline.js';
import { diffReplaySummaries, replayFixture } from '../src/runtime/replay.js';

function tmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'grow-agent-hardening-'));
}

describe('core hardening tranche', () => {
  test('repeated apply is idempotent for the same input and section scope', async () => {
    const cwd = tmpDir();
    const config = loadConfig({ cwd, host: 'generic_agents', dryRun: false });
    const input = fs.readFileSync(
      path.join(process.cwd(), 'tests/fixtures/refresh.txt'),
      'utf8'
    );

    const first = await runRefreshSelf(
      input,
      config,
      genericAgentsAdapter,
      true
    );
    const second = await runRefreshSelf(
      input,
      config,
      genericAgentsAdapter,
      true
    );

    expect(first.trustLedgerEntries.length).toBeGreaterThan(0);
    expect(second.trustLedgerEntries.length).toBe(0);
    expect(second.replayTrace.alreadyAppliedCount).toBeGreaterThan(0);
  });

  test('manual section drift creates a conflict instead of silent overwrite', async () => {
    const cwd = tmpDir();
    const config = loadConfig({ cwd, host: 'codex', dryRun: false });
    const firstInput = fs.readFileSync(
      path.join(process.cwd(), 'tests/fixtures/bootstrap.txt'),
      'utf8'
    );
    await runSkillCommand({
      command: 'bootstrap-self',
      input: firstInput,
      config,
      adapter: codexAdapter,
      apply: true
    });

    const userPath = path.join(cwd, 'USER.md');
    const existing = fs.readFileSync(userPath, 'utf8');
    const drifted = existing.replace(
      'concise collaborators',
      'concise collaborators and explicit tradeoff framing'
    );
    fs.writeFileSync(userPath, drifted, 'utf8');

    const secondInput = [
      'I am an AI-native founder who prefers concise collaborators. Also prefer explicit tradeoff callouts.',
      'Agent should be direct, factual, and avoid fluff when coding with me.',
      'Idea: build a setup and refresh copilot so I stop re-explaining myself.'
    ].join('\n');

    const result = await runSkillCommand({
      command: 'bootstrap-self',
      input: secondInput,
      config,
      adapter: codexAdapter,
      apply: true
    });

    expect(
      result.writebackFailures.some(
        (failure) => failure.failureClass === 'conflict'
      )
    ).toBe(true);
    expect(fs.readFileSync(userPath, 'utf8')).toContain(
      'explicit tradeoff framing'
    );
  });

  test('cli rejects --apply without --no-dry-run', () => {
    const cwd = tmpDir();
    const cli = path.join(process.cwd(), 'src', 'cli.ts');
    const fixture = path.join(process.cwd(), 'tests/fixtures/bootstrap.txt');

    const result = spawnSync(
      'pnpm',
      [
        'exec',
        'tsx',
        cli,
        'bootstrap-self',
        '--cwd',
        cwd,
        '--host',
        'codex',
        '--apply',
        '--input-file',
        fixture
      ],
      { cwd: process.cwd(), encoding: 'utf8' }
    );

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('--apply requires --no-dry-run');
  });

  test('first real bootstrap clears legacy placeholder sections from USER.md', async () => {
    const cwd = tmpDir();
    const userPath = path.join(cwd, 'USER.md');
    fs.writeFileSync(
      userPath,
      [
        '# USER',
        '',
        '<!-- grow-agent-skill will maintain profiled user context here -->',
        '',
        '<!-- grow-agent-skill:USER.md:legacy-placeholder:start -->',
        '### Profile: PASTE_USER_BOOTSTRAP_INPUT_HERE',
        '- PASTE_USER_BOOTSTRAP_INPUT_HERE',
        '',
        'summary: Profile update candidate: PASTE_USER_BOOTSTRAP_INPUT_HERE',
        'confidence: medium',
        'source: bootstrap-self',
        '<!-- grow-agent-skill:USER.md:legacy-placeholder:end -->',
        ''
      ].join('\n'),
      'utf8'
    );

    const config = loadConfig({ cwd, host: 'codex', dryRun: false });
    const input = fs.readFileSync(
      path.join(process.cwd(), 'tests/fixtures/bootstrap.txt'),
      'utf8'
    );

    const result = await runSkillCommand({
      command: 'bootstrap-self',
      input,
      config,
      adapter: codexAdapter,
      apply: true
    });

    const written = fs.readFileSync(userPath, 'utf8');
    expect(result.trustLedgerEntries.length).toBeGreaterThan(0);
    expect(written).not.toContain('PASTE_USER_BOOTSTRAP_INPUT_HERE');
    expect(written).toContain(
      'I am an AI-native founder who prefers concise collaborators'
    );
  });

  test('resume-session reuses the in-progress review session id', async () => {
    const cwd = tmpDir();
    const config = loadConfig({ cwd, host: 'codex', dryRun: true });
    const input = fs.readFileSync(
      path.join(process.cwd(), 'tests/fixtures/reflect.txt'),
      'utf8'
    );

    const first = await runReflect(input, config, codexAdapter, false);
    const resumed = await runSkillCommand({
      command: 'reflect',
      input,
      config,
      adapter: codexAdapter,
      apply: false,
      resumeSession: true,
      cliMode: 'review-only'
    });

    expect(resumed.resumedFromSessionId).toBe(first.sessionId);
    expect(resumed.sessionId).toBe(first.sessionId);

    const store = new SkillStore(config.dbPath);
    store.migrate();
    const session = store.latestReviewSession('reflect');
    store.close();
    expect(session?.id).toBe(first.sessionId);
    expect(session?.status).toBe('in_progress');
    expect(session?.resumeCursor?.stage).toBeDefined();
  });

  test('reflect_off input is quarantined and produces no durable objects', async () => {
    const cwd = tmpDir();
    const config = loadConfig({ cwd, host: 'codex', dryRun: true });
    const result = await runSkillCommand({
      command: 'reflect',
      input:
        'off the record: do not save this reflection about a private situation',
      config,
      adapter: codexAdapter,
      apply: false
    });

    expect(result.quarantineRecords.length).toBe(1);
    expect(result.objects.length).toBe(0);
    expect(result.reviewBlocks[0]?.kind).toBe('error');
  });

  test('replay diff detects policy-version behavior changes', async () => {
    const fixturePath = path.join(process.cwd(), 'tests/fixtures/reflect.txt');
    const baseline = await replayFixture({
      fixtureName: 'reflect-v1',
      command: 'reflect',
      inputFile: fixturePath,
      cwd: tmpDir(),
      adapter: codexAdapter,
      policyVersion: 'policy.v1',
      promptVersion: 'prompt.v1'
    });
    const candidate = await replayFixture({
      fixtureName: 'reflect-v2',
      command: 'reflect',
      inputFile: fixturePath,
      cwd: tmpDir(),
      adapter: codexAdapter,
      policyVersion: 'policy.v2',
      promptVersion: 'prompt.v1'
    });

    const diff = diffReplaySummaries(baseline, candidate);
    expect(
      diff.modeChanged ||
        diff.objectLanesChanged ||
        diff.projectionTargetsChanged ||
        diff.promotionCandidateDelta !== 0 ||
        diff.blockedPromotionDelta !== 0
    ).toBe(true);
  });
});
