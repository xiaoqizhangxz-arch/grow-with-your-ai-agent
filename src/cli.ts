import fs from 'node:fs';
import { Command } from 'commander';
import { codexAdapter } from './adapters/codex.js';
import { genericAgentsAdapter } from './adapters/generic-agents.js';
import { openclawAdapter } from './adapters/openclaw.js';
import { runBootstrapSelf } from './commands/bootstrap-self.js';
import { initWorkspace } from './commands/init-workspace.js';
import { runReflect } from './commands/reflect.js';
import { runRefreshSelf } from './commands/refresh-self.js';
import { loadConfig } from './config/index.js';
import { SkillStore } from './db/store.js';
import {
  collectDogfoodMetrics,
  renderMetricsMarkdown,
  runSkillQa
} from './runtime/qa.js';
import { replayFixture, diffReplaySummaries } from './runtime/replay.js';
import { runWatchHost } from './runtime/watch-host.js';

const program = new Command();

program
  .name('grow-agent-skill')
  .description('Setup-and-refresh copilot with a shadow idea lane')
  .option('--host <host>', 'host adapter', 'codex')
  .option('--cwd <cwd>', 'working directory', process.cwd())
  .option('--db-path <path>', 'sqlite database path')
  .option('--user-path <path>', 'override USER.md path')
  .option('--agents-path <path>', 'override AGENTS.md path')
  .option('--memory-path <path>', 'override MEMORY.md path')
  .option('--idea-path <path>', 'override IDEAS.md path')
  .option('--transcript-dir <path>', 'OpenClaw transcript/session directory')
  .option('--policy-version <version>', 'policy pack version', 'policy.v1')
  .option('--prompt-version <version>', 'prompt module version', 'prompt.v1')
  .option(
    '--default-cli-mode <mode>',
    'default cli mode: dry-run | review-only | apply-approved'
  )
  .option('--refresh-cadence-days <days>', 'refresh cadence in days', (value) =>
    Number(value)
  )
  .option(
    '--freshness-window-days <days>',
    'freshness window in days',
    (value) => Number(value)
  )
  .option(
    '--idle-timeout-minutes <minutes>',
    'idle timeout for passive host session closure',
    (value) => Number(value)
  )
  .option(
    '--gate-min-signal-score <score>',
    'minimum signal score for passive reflect gating',
    (value) => Number(value)
  )
  .option(
    '--batch-review-targets <targets>',
    'comma-separated projection targets to queue instead of writing'
  )
  .option(
    '--compare-policy-version <version>',
    'candidate policy pack version for replay diff'
  )
  .option('--report-dir <path>', 'directory for generated QA/metrics reports')
  .option('--format <format>', 'json | markdown', 'json')
  .option('--passive-reflect-enabled', 'enable passive reflect defaults', false)
  .option('--apply', 'write approved projections to host files', false)
  .option('--no-dry-run', 'disable dry-run mode')
  .option('--input-file <path>', 'read command input from a file')
  .argument(
    '<command>',
    'bootstrap-self | reflect | refresh-self | watch-host | init | inspect-store | resume-review | replay-fixture | preview-review | explain-routing | qa-skill | dogfood-metrics'
  )
  .argument('[input]', 'raw input text')
  .action(async (commandName, rawInput, options) => {
    if (
      ['bootstrap-self', 'reflect', 'refresh-self'].includes(commandName) &&
      options.apply &&
      options.dryRun
    ) {
      throw new Error(
        '--apply requires --no-dry-run in CLI mode. Use --no-dry-run --apply to write approved projections.'
      );
    }

    const config = loadConfig({
      cwd: options.cwd,
      host: options.host,
      dbPath: options.dbPath,
      dryRun: options.dryRun,
      policyVersion: options.policyVersion,
      promptVersion: options.promptVersion,
      defaultCliMode: options.defaultCliMode,
      userPath: options.userPath,
      agentsPath: options.agentsPath,
      memoryPath: options.memoryPath,
      ideaPath: options.ideaPath,
      transcriptDir: options.transcriptDir,
      refreshCadenceDays: options.refreshCadenceDays,
      freshnessWindowDays: options.freshnessWindowDays,
      passiveReflectEnabled: options.passiveReflectEnabled,
      idleTimeoutMinutes: options.idleTimeoutMinutes,
      gateMinSignalScore: options.gateMinSignalScore,
      batchReviewTargets: parseBatchReviewTargets(options.batchReviewTargets)
    });

    if (commandName === 'init') {
      const result = initWorkspace(config);
      process.stdout.write(JSON.stringify(result, null, 2));
      return;
    }

    if (commandName === 'inspect-store') {
      const store = new SkillStore(config.dbPath);
      store.migrate();
      const objects = store.listObjects();
      const sessions = ['bootstrap-self', 'reflect', 'refresh-self'].map(
        (command) => store.latestReviewSession(command as never)
      );
      store.close();
      process.stdout.write(JSON.stringify({ objects, sessions }, null, 2));
      return;
    }

    if (commandName === 'qa-skill') {
      const report = await runSkillQa({
        cwd: options.cwd,
        reportDir: options.reportDir
      });
      process.stdout.write(JSON.stringify(report, null, 2));
      return;
    }

    if (commandName === 'dogfood-metrics') {
      const report = collectDogfoodMetrics({
        cwd: options.cwd,
        format: options.format,
        reportDir: options.reportDir
      });
      process.stdout.write(
        options.format === 'markdown'
          ? renderMetricsMarkdown(report)
          : JSON.stringify(report, null, 2)
      );
      return;
    }

    if (commandName === 'watch-host') {
      if (options.host !== 'openclaw') {
        throw new Error('watch-host currently requires --host openclaw.');
      }
      if (!options.transcriptDir) {
        throw new Error('watch-host requires --transcript-dir.');
      }
      process.stdout.write(
        JSON.stringify(
          {
            status: 'watching',
            host: 'openclaw',
            transcriptDir: options.transcriptDir,
            idleTimeoutMinutes: options.idleTimeoutMinutes ?? 10
          },
          null,
          2
        ) + '\n'
      );
      await runWatchHost({
        config,
        transcriptDir: options.transcriptDir,
        idleTimeoutMinutes: options.idleTimeoutMinutes ?? 10,
        once: false
      });
      return;
    }

    if (commandName === 'resume-review') {
      if (
        !rawInput ||
        !['bootstrap-self', 'reflect', 'refresh-self'].includes(rawInput)
      ) {
        throw new Error(
          'resume-review requires one of: bootstrap-self | reflect | refresh-self'
        );
      }
      const store = new SkillStore(config.dbPath);
      store.migrate();
      const session = store.latestReviewSession(rawInput as never);
      if (!session) {
        store.close();
        throw new Error(`No review session found for command: ${rawInput}`);
      }
      const objects = store.listObjectsByIds(session.objectIds);
      store.close();
      process.stdout.write(JSON.stringify({ session, objects }, null, 2));
      return;
    }

    const adapter =
      options.host === 'generic_agents'
        ? genericAgentsAdapter
        : options.host === 'openclaw'
          ? openclawAdapter
          : codexAdapter;

    if (commandName === 'replay-fixture') {
      if (
        !rawInput ||
        !['bootstrap-self', 'reflect', 'refresh-self'].includes(rawInput)
      ) {
        throw new Error(
          'replay-fixture requires one of: bootstrap-self | reflect | refresh-self'
        );
      }
      if (!options.inputFile || !fs.existsSync(options.inputFile)) {
        throw new Error('replay-fixture requires --input-file.');
      }
      if (!options.comparePolicyVersion) {
        throw new Error('replay-fixture requires --compare-policy-version.');
      }
      const baseline = await replayFixture({
        fixtureName: `${rawInput}-baseline`,
        command: rawInput,
        inputFile: options.inputFile,
        cwd: options.cwd,
        adapter,
        policyVersion: options.policyVersion,
        promptVersion: options.promptVersion
      });
      const candidate = await replayFixture({
        fixtureName: `${rawInput}-candidate`,
        command: rawInput,
        inputFile: options.inputFile,
        cwd: options.cwd,
        adapter,
        policyVersion: options.comparePolicyVersion,
        promptVersion: options.promptVersion
      });
      const diff = diffReplaySummaries(baseline, candidate);
      const store = new SkillStore(config.dbPath);
      store.migrate();
      store.insertReplayResult({
        fixtureName: `${rawInput}-baseline`,
        policyVersion: options.policyVersion,
        promptVersion: options.promptVersion,
        command: rawInput,
        contentHash: JSON.stringify(baseline),
        result: baseline
      });
      store.insertReplayResult({
        fixtureName: `${rawInput}-candidate`,
        policyVersion: options.comparePolicyVersion,
        promptVersion: options.promptVersion,
        command: rawInput,
        contentHash: JSON.stringify(candidate),
        result: candidate
      });
      store.close();
      process.stdout.write(JSON.stringify(diff, null, 2));
      return;
    }

    if (commandName === 'preview-review' || commandName === 'explain-routing') {
      if (
        !rawInput ||
        !['bootstrap-self', 'reflect', 'refresh-self'].includes(rawInput)
      ) {
        throw new Error(
          `${commandName} requires one of: bootstrap-self | reflect | refresh-self`
        );
      }
      if (!options.inputFile || !fs.existsSync(options.inputFile)) {
        throw new Error(`${commandName} requires --input-file.`);
      }
      const input = fs.readFileSync(options.inputFile, 'utf8');
      const runner =
        rawInput === 'bootstrap-self'
          ? runBootstrapSelf
          : rawInput === 'reflect'
            ? runReflect
            : runRefreshSelf;
      const result = await runner(input, config, adapter, false);
      if (commandName === 'preview-review') {
        process.stdout.write(adapter.renderReviewBlocks(result.reviewBlocks));
      } else {
        process.stdout.write(
          JSON.stringify(
            {
              command: result.command,
              mode: result.mode,
              commandDetails: result.commandDetails,
              objects: result.objects.map((object) => ({
                id: object.id,
                lane: object.lane,
                title: object.title,
                confidenceState: object.confidenceState,
                state: object.state,
                summary: object.summary
              })),
              projections: result.projections.map((projection) => ({
                target: projection.target,
                status: projection.status,
                mergeState: projection.mergeState,
                whyNow: projection.whyNow
              })),
              replayTrace: result.replayTrace
            },
            null,
            2
          )
        );
      }
      return;
    }

    const input =
      options.inputFile && fs.existsSync(options.inputFile)
        ? fs.readFileSync(options.inputFile, 'utf8')
        : rawInput;

    if (!input) {
      throw new Error(
        'Input text is required either as an argument or via --input-file.'
      );
    }

    const runner =
      commandName === 'bootstrap-self'
        ? runBootstrapSelf
        : commandName === 'reflect'
          ? runReflect
          : commandName === 'refresh-self'
            ? runRefreshSelf
            : null;

    if (!runner) {
      throw new Error(`Unknown command: ${commandName}`);
    }

    const result = await runner(input, config, adapter, Boolean(options.apply));

    process.stdout.write(
      [
        `# ${result.command}`,
        `session: ${result.sessionId}`,
        `cli mode: ${result.cliMode}`,
        `mode: ${result.mode}`,
        `summary: ${result.summary}`,
        result.commandDetails
          ? `command details: ${JSON.stringify(result.commandDetails, null, 2)}`
          : null,
        '',
        adapter.renderReviewBlocks(result.reviewBlocks),
        '',
        '--- projections ---',
        adapter.renderPatches(result.projections),
        '',
        '--- promotion candidates ---',
        JSON.stringify(result.promotionCandidates, null, 2),
        '',
        '--- replay trace ---',
        JSON.stringify(result.replayTrace, null, 2)
      ]
        .filter(Boolean)
        .join('\n')
    );
  });

program.parseAsync(process.argv).catch((error: Error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});

function parseBatchReviewTargets(
  rawValue?: string
): Array<'USER.md' | 'AGENTS.md' | 'MEMORY.md' | 'IDEA_LANE'> | undefined {
  if (!rawValue) return undefined;
  return rawValue
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean) as Array<
    'USER.md' | 'AGENTS.md' | 'MEMORY.md' | 'IDEA_LANE'
  >;
}
