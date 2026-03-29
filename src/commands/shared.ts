import fs from 'node:fs';
import type {
  CommandResult,
  HostAdapter,
  ProjectionTarget
} from '../domain/types.js';
import type { SkillConfig } from '../config/index.js';

export function enrichBootstrapResult(args: {
  result: CommandResult;
  config: SkillConfig;
  adapter: HostAdapter;
}): CommandResult {
  const paths = args.adapter.discoverPaths(args.config.cwd);
  const initializationSummary = [
    !paths.userPath || !fs.existsSync(paths.userPath)
      ? 'USER.md will be initialized from bootstrap context.'
      : 'USER.md already exists and will be updated incrementally.',
    !paths.agentsPath || !fs.existsSync(paths.agentsPath)
      ? 'AGENTS.md will be initialized with collaboration rules.'
      : 'AGENTS.md already exists and will be updated incrementally.',
    !paths.memoryPath || !fs.existsSync(paths.memoryPath)
      ? 'MEMORY.md will be initialized for low-weight durable context.'
      : 'MEMORY.md already exists and will preserve prior memory.'
  ];

  const byTarget = summarizeTargets(args.result.projections);
  return {
    ...args.result,
    commandDetails: {
      ...args.result.commandDetails,
      bootstrap: {
        setupRationale:
          'Bootstrap prioritizes stable profile and agent rules so future sessions start with shared context instead of re-explaining basics.',
        initializationSummary: [
          ...initializationSummary,
          `Projection split: ${byTarget.join(' | ')}`
        ]
      }
    }
  };
}

export function enrichReflectResult(args: {
  result: CommandResult;
}): CommandResult {
  const tensions = asStringArray(args.result.replayTrace.tensions);
  const goals = asStringArray(args.result.replayTrace.goals);
  const constraints = asStringArray(args.result.replayTrace.constraints);
  const recurringThemes = asStringArray(
    args.result.replayTrace.recurringThemes
  );

  return {
    ...args.result,
    commandDetails: {
      ...args.result.commandDetails,
      reflect: {
        tensions,
        goals,
        constraints,
        themeSummary:
          recurringThemes.length > 0
            ? `Recurring themes detected: ${recurringThemes.join(', ')}`
            : 'No recurring themes were strong enough to summarize yet.'
      }
    }
  };
}

export function enrichRefreshResult(args: {
  result: CommandResult;
  config: SkillConfig;
}): CommandResult {
  const recurringThemes = asStringArray(
    args.result.replayTrace.recurringThemes
  );
  return {
    ...args.result,
    commandDetails: {
      ...args.result.commandDetails,
      refresh: {
        freshnessWindow: {
          cadenceDays: args.config.refreshCadenceDays,
          freshnessWindowDays: args.config.freshnessWindowDays
        },
        recurringSummary:
          recurringThemes.length > 0
            ? `This refresh surfaced recurring signals: ${recurringThemes.join(', ')}`
            : 'This refresh did not surface strong recurring signals.',
        resumeSummary: args.result.resumedFromSessionId
          ? `Resumed prior in-progress review session ${args.result.resumedFromSessionId}.`
          : 'Started a fresh review session for this refresh.'
      }
    }
  };
}

function summarizeTargets(projections: CommandResult['projections']): string[] {
  const counts = new Map<ProjectionTarget, number>();
  for (const projection of projections) {
    counts.set(projection.target, (counts.get(projection.target) ?? 0) + 1);
  }
  return [...counts.entries()].map(([target, count]) => `${target}: ${count}`);
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}
