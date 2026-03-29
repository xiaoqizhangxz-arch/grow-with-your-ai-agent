import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { describe, expect, test } from 'vitest';
import { codexAdapter } from '../src/adapters/codex.js';
import { genericAgentsAdapter } from '../src/adapters/generic-agents.js';
import { loadConfig } from '../src/config/index.js';
import { runBootstrapSelf } from '../src/commands/bootstrap-self.js';
import { initWorkspace } from '../src/commands/init-workspace.js';
import { runRefreshSelf } from '../src/commands/refresh-self.js';

function tmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'grow-agent-d-'));
}

describe('tranche d infrastructure', () => {
  test('qa-skill generates D0 gate artifacts and known-good commands', () => {
    const cwd = tmpDir();
    const reportDir = path.join(cwd, '.grow-agent-skill', 'reports');
    const cli = path.join(process.cwd(), 'src/cli.ts');

    const output = execFileSync(
      'pnpm',
      ['exec', 'tsx', cli, 'qa-skill', '--cwd', cwd, '--report-dir', reportDir],
      { cwd: process.cwd(), encoding: 'utf8' }
    );
    const parsed = JSON.parse(output) as {
      passed: boolean;
      artifacts: {
        reportPath: string;
        blockersPath: string;
        knownGoodCommandsPath: string;
      };
      knownGoodCommands: string[];
    };

    expect(parsed.passed).toBe(true);
    expect(fs.existsSync(parsed.artifacts.reportPath)).toBe(true);
    expect(fs.existsSync(parsed.artifacts.blockersPath)).toBe(true);
    expect(fs.existsSync(parsed.artifacts.knownGoodCommandsPath)).toBe(true);
    expect(parsed.knownGoodCommands).toContain('init');
    expect(parsed.knownGoodCommands).toContain('bootstrap-self --host codex');
    expect(fs.readFileSync(parsed.artifacts.reportPath, 'utf8')).toContain(
      'Skill QA Report'
    );
  });

  test('dogfood-metrics summarizes persisted completion and failure signals', async () => {
    const cwd = tmpDir();
    const reportDir = path.join(cwd, '.grow-agent-skill', 'reports');
    const cli = path.join(process.cwd(), 'src/cli.ts');
    const config = loadConfig({ cwd, host: 'generic_agents', dryRun: false });
    initWorkspace(config);

    const input = fs.readFileSync(
      path.join(process.cwd(), 'tests/fixtures/refresh.txt'),
      'utf8'
    );
    await runRefreshSelf(input, config, genericAgentsAdapter, true);

    const jsonOutput = execFileSync(
      'pnpm',
      [
        'exec',
        'tsx',
        cli,
        'dogfood-metrics',
        '--cwd',
        cwd,
        '--report-dir',
        reportDir
      ],
      { cwd: process.cwd(), encoding: 'utf8' }
    );
    const report = JSON.parse(jsonOutput) as {
      writebackAcceptanceCount: number;
      blockedPromotionRate: number;
      raw: { trustLedgerCount: number };
    };

    expect(report.writebackAcceptanceCount).toBeGreaterThan(0);
    expect(report.raw.trustLedgerCount).toBeGreaterThan(0);
    expect(fs.existsSync(path.join(reportDir, 'dogfood-metrics.json'))).toBe(
      true
    );
    expect(fs.existsSync(path.join(reportDir, 'dogfood-metrics.md'))).toBe(
      true
    );
  });

  test('dogfood-metrics refreshes from the latest store state at each checkpoint', async () => {
    const cwd = tmpDir();
    const reportDir = path.join(cwd, '.grow-agent-skill', 'reports');
    const cli = path.join(process.cwd(), 'src/cli.ts');
    const config = loadConfig({ cwd, host: 'codex', dryRun: false });
    initWorkspace(config);

    const input = [
      'Who I am: Xiaoqi',
      'What I am trying to build: Grow with Your AI Agent Skill',
      'Current goals: achieve 13 phases beta version',
      'Preferences: efficiency',
      'Known tensions or open questions: I do not have coding experience'
    ].join('\n');
    await runBootstrapSelf(input, config, codexAdapter, true);

    const firstOutput = execFileSync(
      'pnpm',
      [
        'exec',
        'tsx',
        cli,
        'dogfood-metrics',
        '--cwd',
        cwd,
        '--report-dir',
        reportDir
      ],
      { cwd: process.cwd(), encoding: 'utf8' }
    );
    const firstReport = JSON.parse(firstOutput) as {
      bootstrapCompletion: number;
    };

    await runBootstrapSelf(input, config, codexAdapter, true);

    const secondOutput = execFileSync(
      'pnpm',
      [
        'exec',
        'tsx',
        cli,
        'dogfood-metrics',
        '--cwd',
        cwd,
        '--report-dir',
        reportDir
      ],
      { cwd: process.cwd(), encoding: 'utf8' }
    );
    const secondReport = JSON.parse(secondOutput) as {
      bootstrapCompletion: number;
    };

    expect(firstReport.bootstrapCompletion).toBe(1);
    expect(secondReport.bootstrapCompletion).toBe(2);
  });

  test('D-stage operator docs exist and cover dogfood/pilot scaffolding', () => {
    const docs = [
      'docs/qa-matrix.md',
      'docs/dogfood-scenarios.md',
      'docs/passive-reflect-openclaw.md',
      'docs/issue-taxonomy.md',
      'docs/feedback-template.md',
      'docs/incident-template.md',
      'docs/pilot-baseline-questionnaire.md',
      'docs/internal-release-channel.md',
      'docs/pilot-readiness-checklist.md',
      'docs/support-escalation.md'
    ];

    for (const doc of docs) {
      expect(fs.existsSync(path.join(process.cwd(), doc))).toBe(true);
    }

    const readme = fs.readFileSync(
      path.join(process.cwd(), 'README.md'),
      'utf8'
    );
    const installDoc = fs.readFileSync(
      path.join(process.cwd(), 'docs/install-init.md'),
      'utf8'
    );
    const skillDoc = fs.readFileSync(
      path.join(process.cwd(), 'skills/grow-with-your-ai-agent/SKILL.md'),
      'utf8'
    );

    expect(readme).toContain('qa-skill');
    expect(readme).toContain('dogfood-metrics');
    expect(installDoc).toContain('qa-skill');
    expect(installDoc).toContain('dogfood-metrics');
    expect(skillDoc).toContain('qa-skill');
    expect(skillDoc).toContain('dogfood-metrics');
  });
});
