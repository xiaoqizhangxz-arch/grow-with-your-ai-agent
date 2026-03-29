import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { describe, expect, test } from 'vitest';
import { codexAdapter } from '../src/adapters/codex.js';
import { loadConfig } from '../src/config/index.js';
import { runBootstrapSelf } from '../src/commands/bootstrap-self.js';
import { initWorkspace } from '../src/commands/init-workspace.js';
import { runReflect } from '../src/commands/reflect.js';
import { runRefreshSelf } from '../src/commands/refresh-self.js';

function tmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'grow-agent-bc-'));
}

describe('tranche b and c', () => {
  test('bootstrap enriches setup rationale and initialization summary', async () => {
    const cwd = tmpDir();
    const config = loadConfig({ cwd, host: 'codex', dryRun: true });
    const input = fs.readFileSync(
      path.join(process.cwd(), 'tests/fixtures/bootstrap.txt'),
      'utf8'
    );

    const result = await runBootstrapSelf(input, config, codexAdapter, false);

    expect(result.commandDetails?.bootstrap?.setupRationale).toContain(
      'stable profile and agent rules'
    );
    expect(
      result.commandDetails?.bootstrap?.initializationSummary.some((line) =>
        line.includes('USER.md')
      )
    ).toBe(true);
  });

  test('reflect exposes tensions, goals, constraints, and theme summary', async () => {
    const cwd = tmpDir();
    const config = loadConfig({ cwd, host: 'codex', dryRun: true });
    const input = [
      'I am wondering whether this should become a workflow or a product.',
      'My goal is to preserve good ideas without re-explaining them.',
      'A constraint is that I do not want a hosted backend yet.'
    ].join('\n');

    const result = await runReflect(input, config, codexAdapter, false);

    expect(result.commandDetails?.reflect?.tensions.length).toBeGreaterThan(0);
    expect(result.commandDetails?.reflect?.goals.length).toBeGreaterThan(0);
    expect(result.commandDetails?.reflect?.constraints.length).toBeGreaterThan(
      0
    );
    expect(result.commandDetails?.reflect?.themeSummary).toContain('themes');
  });

  test('refresh exposes freshness window and recurring summary', async () => {
    const cwd = tmpDir();
    const config = loadConfig({
      cwd,
      host: 'codex',
      dryRun: true,
      refreshCadenceDays: 5,
      freshnessWindowDays: 12
    });
    const input = fs.readFileSync(
      path.join(process.cwd(), 'tests/fixtures/refresh.txt'),
      'utf8'
    );

    const result = await runRefreshSelf(input, config, codexAdapter, false);

    expect(result.commandDetails?.refresh?.freshnessWindow.cadenceDays).toBe(5);
    expect(
      result.commandDetails?.refresh?.freshnessWindow.freshnessWindowDays
    ).toBe(12);
    expect(result.commandDetails?.refresh?.recurringSummary).toContain(
      'refresh'
    );
  });

  test('init workspace creates files and config including idea path', () => {
    const cwd = tmpDir();
    const config = loadConfig({ cwd, host: 'codex', dryRun: true });

    const result = initWorkspace(config);

    expect(result.createdFiles.length).toBeGreaterThanOrEqual(4);
    expect(fs.existsSync(path.join(cwd, 'USER.md'))).toBe(true);
    expect(fs.existsSync(path.join(cwd, 'AGENTS.md'))).toBe(true);
    expect(fs.existsSync(path.join(cwd, 'MEMORY.md'))).toBe(true);
    expect(fs.existsSync(path.join(cwd, 'IDEAS.md'))).toBe(true);
    expect(fs.existsSync(result.configPath)).toBe(true);
    const persisted = JSON.parse(fs.readFileSync(result.configPath, 'utf8'));
    expect(persisted.ideaPath).toContain('IDEAS.md');
  });

  test('preview-review and explain-routing are stable CLI debug surfaces', () => {
    const cwd = tmpDir();
    const fixture = path.join(process.cwd(), 'tests/fixtures/reflect.txt');
    const cli = path.join(process.cwd(), 'src/cli.ts');

    const preview = execFileSync(
      'pnpm',
      [
        'exec',
        'tsx',
        cli,
        'preview-review',
        'reflect',
        '--cwd',
        cwd,
        '--input-file',
        fixture
      ],
      { cwd: process.cwd(), encoding: 'utf8' }
    );
    const explain = execFileSync(
      'pnpm',
      [
        'exec',
        'tsx',
        cli,
        'explain-routing',
        'reflect',
        '--cwd',
        cwd,
        '--input-file',
        fixture
      ],
      { cwd: process.cwd(), encoding: 'utf8' }
    );

    expect(preview).toContain('proposed change:');
    expect(explain).toContain('"objects"');
    expect(explain).toContain('"commandDetails"');
  });

  test('skill wrapper and docs cover the current internal command surface', () => {
    const skillDoc = fs.readFileSync(
      path.join(process.cwd(), 'skills/grow-with-your-ai-agent/SKILL.md'),
      'utf8'
    );
    const readme = fs.readFileSync(
      path.join(process.cwd(), 'README.md'),
      'utf8'
    );
    const docs = [
      'docs/install-init.md',
      'docs/privacy-local-storage.md',
      'docs/merge-conflicts.md',
      'docs/blocked-promotions.md',
      'docs/rollback-recovery.md',
      'docs/replay-diff.md',
      'docs/known-limitations.md',
      'docs/capability-matrix.md',
      'docs/example-outputs.md'
    ];

    expect(skillDoc).toContain('preview-review');
    expect(skillDoc).toContain('explain-routing');
    expect(readme).toContain('resume-review');
    expect(readme).toContain('replay-fixture');
    for (const doc of docs) {
      expect(fs.existsSync(path.join(process.cwd(), doc))).toBe(true);
    }
  });

  test('starter workspace mirrors init surface', () => {
    const starter = path.join(process.cwd(), 'examples/starter-workspace');
    expect(fs.existsSync(path.join(starter, 'USER.md'))).toBe(true);
    expect(fs.existsSync(path.join(starter, 'AGENTS.md'))).toBe(true);
    expect(fs.existsSync(path.join(starter, 'MEMORY.md'))).toBe(true);
    expect(fs.existsSync(path.join(starter, 'IDEAS.md'))).toBe(true);
  });
});
