import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { genericAgentsAdapter } from '../src/adapters/generic-agents.js';
import { loadConfig } from '../src/config/index.js';
import { codexAdapter } from '../src/adapters/codex.js';
import { runBootstrapSelf } from '../src/commands/bootstrap-self.js';
import { runReflect } from '../src/commands/reflect.js';
import { runRefreshSelf } from '../src/commands/refresh-self.js';
import { SkillStore } from '../src/db/store.js';
import { renderReviewBlocks } from '../src/review/render.js';

function tmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'grow-agent-skill-'));
}

describe('grow-agent-skill vertical slice', () => {
  test('bootstrap-self creates canonical objects and review blocks', async () => {
    const cwd = tmpDir();
    const config = loadConfig({ cwd, host: 'codex', dryRun: true });
    const input = fs.readFileSync(
      path.join(process.cwd(), 'tests/fixtures/bootstrap.txt'),
      'utf8'
    );
    const result = await runBootstrapSelf(input, config, codexAdapter, false);

    expect(result.objects.length).toBeGreaterThanOrEqual(3);
    expect(
      result.projections.some((projection) => projection.target === 'USER.md')
    ).toBe(true);
    expect(
      result.projections.some((projection) => projection.target === 'AGENTS.md')
    ).toBe(true);
    expect(renderReviewBlocks(result.reviewBlocks)).toContain(
      'proposed change:'
    );
  });

  test('reflect surfaces uncertainty and blocked promotion', async () => {
    const cwd = tmpDir();
    const config = loadConfig({ cwd, host: 'codex', dryRun: true });
    const input = fs.readFileSync(
      path.join(process.cwd(), 'tests/fixtures/reflect.txt'),
      'utf8'
    );
    const result = await runReflect(input, config, codexAdapter, false);

    expect(result.mode).toMatch(/reflect_/);
    expect(
      result.reviewBlocks.some((block) => block.kind === 'uncertainty')
    ).toBe(true);
    expect(result.blockedPromotions.length).toBeGreaterThanOrEqual(1);
  });

  test('store migrates and keeps events idempotent by command + hash', () => {
    const cwd = tmpDir();
    const dbPath = path.join(cwd, '.grow-agent-skill', 'skill.db');
    const store = new SkillStore(dbPath);
    store.migrate();
    expect(
      store.hasEvent('bootstrap-self', 'missing-hash', 'input_received')
    ).toBe(false);
    store.close();
  });

  test('refresh-self can apply approved projections into a target workspace', async () => {
    const cwd = tmpDir();
    const config = loadConfig({ cwd, host: 'generic_agents', dryRun: false });
    const input = fs.readFileSync(
      path.join(process.cwd(), 'tests/fixtures/refresh.txt'),
      'utf8'
    );

    const result = await runRefreshSelf(
      input,
      config,
      genericAgentsAdapter,
      true
    );

    expect(result.trustLedgerEntries.length).toBeGreaterThan(0);
    expect(fs.readFileSync(path.join(cwd, 'AGENTS.md'), 'utf8')).toContain(
      'Rule:'
    );
    expect(fs.readFileSync(path.join(cwd, 'MEMORY.md'), 'utf8')).toContain(
      'Memory:'
    );
    expect(result.blockedPromotions.length).toBeGreaterThanOrEqual(1);
  });
});
