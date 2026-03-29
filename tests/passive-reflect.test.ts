import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadConfig } from '../src/config/index.js';
import { initWorkspace } from '../src/commands/init-workspace.js';
import { normalizeInput } from '../src/ingest/normalize.js';
import { SkillStore } from '../src/db/store.js';
import { runWatchHost } from '../src/runtime/watch-host.js';

function tmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'grow-agent-passive-'));
}

function writeTranscript(
  transcriptDir: string,
  fileName: string,
  turns: Array<{ role: string; content: string; timestamp: string }>
): string {
  fs.mkdirSync(transcriptDir, { recursive: true });
  const transcriptPath = path.join(transcriptDir, fileName);
  fs.writeFileSync(
    transcriptPath,
    turns.map((turn) => JSON.stringify(turn)).join('\n'),
    'utf8'
  );
  return transcriptPath;
}

describe('passive openclaw reflect', () => {
  test('normalizeInput can mark host_context for openclaw sessions', () => {
    const input = normalizeInput({
      command: 'reflect',
      rawText: 'I prefer direct answers.',
      host: 'openclaw',
      sourceKind: 'host_context',
      hostPath: '/tmp/session.jsonl',
      metadata: { sessionId: 'abc' }
    });

    expect(input.source.kind).toBe('host_context');
    expect(input.source.host).toBe('openclaw');
    expect(input.metadata.sessionId).toBe('abc');
  });

  test('trivial chat is gated out without durable writes', async () => {
    const cwd = tmpDir();
    const transcriptDir = path.join(cwd, 'transcripts');
    initWorkspace(
      loadConfig({
        cwd,
        host: 'openclaw',
        dryRun: false,
        passiveReflectEnabled: true,
        transcriptDir
      })
    );

    writeTranscript(transcriptDir, 'chat.jsonl', [
      {
        role: 'user',
        content: 'hey there, just checking in',
        timestamp: '2026-03-20T10:00:00.000Z'
      },
      {
        role: 'assistant',
        content: 'I am here with you.',
        timestamp: '2026-03-20T10:00:05.000Z'
      }
    ]);

    const config = loadConfig({
      cwd,
      host: 'openclaw',
      dryRun: false,
      passiveReflectEnabled: true,
      transcriptDir
    });
    const summary = await runWatchHost({
      config,
      transcriptDir,
      idleTimeoutMinutes: 10,
      once: true
    });

    expect(summary.gatedOut).toBe(1);
    expect(fs.readFileSync(path.join(cwd, 'MEMORY.md'), 'utf8')).not.toContain(
      'hey there'
    );
  });

  test('tension-heavy session silently updates MEMORY.md', async () => {
    const cwd = tmpDir();
    const transcriptDir = path.join(cwd, 'transcripts');
    initWorkspace(
      loadConfig({
        cwd,
        host: 'openclaw',
        dryRun: false,
        passiveReflectEnabled: true,
        transcriptDir
      })
    );

    writeTranscript(transcriptDir, 'tension.jsonl', [
      {
        role: 'user',
        content:
          "This week I am stuck between two directions and I'm not sure which one to commit to.",
        timestamp: '2026-03-20T10:00:00.000Z'
      }
    ]);

    const config = loadConfig({
      cwd,
      host: 'openclaw',
      dryRun: false,
      passiveReflectEnabled: true,
      transcriptDir
    });
    const summary = await runWatchHost({
      config,
      transcriptDir,
      idleTimeoutMinutes: 10,
      once: true
    });

    expect(summary.gatedIn).toBe(1);
    expect(summary.silentWrites).toBeGreaterThan(0);
    expect(fs.readFileSync(path.join(cwd, 'MEMORY.md'), 'utf8')).toContain(
      'This week I am stuck between two directions'
    );
  });

  test('preference and agent-rule signals queue USER/AGENTS reviews without auto-writing them', async () => {
    const cwd = tmpDir();
    const transcriptDir = path.join(cwd, 'transcripts');
    initWorkspace(
      loadConfig({
        cwd,
        host: 'openclaw',
        dryRun: false,
        passiveReflectEnabled: true,
        transcriptDir
      })
    );

    writeTranscript(transcriptDir, 'preferences.jsonl', [
      {
        role: 'user',
        content:
          'I prefer direct answers.\nAgent should avoid fluff when helping me.',
        timestamp: '2026-03-20T10:00:00.000Z'
      }
    ]);

    const config = loadConfig({
      cwd,
      host: 'openclaw',
      dryRun: false,
      passiveReflectEnabled: true,
      transcriptDir
    });
    const summary = await runWatchHost({
      config,
      transcriptDir,
      idleTimeoutMinutes: 10,
      once: true
    });

    expect(summary.queuedHighImpact).toBeGreaterThanOrEqual(2);
    expect(fs.readFileSync(path.join(cwd, 'USER.md'), 'utf8')).not.toContain(
      'I prefer direct answers'
    );
    expect(fs.readFileSync(path.join(cwd, 'AGENTS.md'), 'utf8')).not.toContain(
      'avoid fluff'
    );
    const reportDir = path.join(cwd, '.grow-agent-skill', 'reports');
    expect(
      fs
        .readdirSync(reportDir)
        .some((fileName) => fileName.startsWith('passive-review-'))
    ).toBe(true);
  });

  test('sensitive passive session fails closed and duplicate sessions are skipped', async () => {
    const cwd = tmpDir();
    const transcriptDir = path.join(cwd, 'transcripts');
    initWorkspace(
      loadConfig({
        cwd,
        host: 'openclaw',
        dryRun: false,
        passiveReflectEnabled: true,
        transcriptDir
      })
    );

    writeTranscript(transcriptDir, 'private.jsonl', [
      {
        role: 'user',
        content: 'off the record: this is a private health concern',
        timestamp: '2026-03-20T10:00:00.000Z'
      }
    ]);

    const config = loadConfig({
      cwd,
      host: 'openclaw',
      dryRun: false,
      passiveReflectEnabled: true,
      transcriptDir
    });
    await runWatchHost({
      config,
      transcriptDir,
      idleTimeoutMinutes: 10,
      once: true
    });

    writeTranscript(transcriptDir, 'duplicate.jsonl', [
      {
        role: 'user',
        content:
          "This week I am stuck between two directions and I'm not sure which one to commit to.",
        timestamp: '2026-03-20T10:00:00.000Z'
      }
    ]);
    await runWatchHost({
      config,
      transcriptDir,
      idleTimeoutMinutes: 10,
      once: true
    });
    writeTranscript(transcriptDir, 'duplicate-2.jsonl', [
      {
        role: 'user',
        content:
          "This week I am stuck between two directions and I'm not sure which one to commit to.",
        timestamp: '2026-03-20T10:00:00.000Z'
      }
    ]);
    await runWatchHost({
      config,
      transcriptDir,
      idleTimeoutMinutes: 10,
      once: true
    });

    const store = new SkillStore(config.dbPath);
    store.migrate();
    const metrics = store.metricsSummary();
    store.close();

    expect(metrics.passiveWritePolicies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ writePolicy: 'quarantine' })
      ])
    );
    expect(metrics.duplicateSkipCount).toBeGreaterThanOrEqual(1);
  });
});
