import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

const configSchema = z.object({
  cwd: z.string(),
  host: z.enum(['codex', 'generic_agents', 'openclaw']).default('codex'),
  dbPath: z.string(),
  dryRun: z.boolean().default(true),
  defaultCliMode: z
    .enum(['dry-run', 'review-only', 'apply-approved'])
    .default('dry-run'),
  policyVersion: z.string().default('policy.v1'),
  promptVersion: z.string().default('prompt.v1'),
  modelProvider: z.string().default('manual'),
  userPath: z.string().optional(),
  agentsPath: z.string().optional(),
  memoryPath: z.string().optional(),
  ideaPath: z.string().optional(),
  refreshCadenceDays: z.number().int().positive().default(7),
  freshnessWindowDays: z.number().int().positive().default(14),
  passiveReflectEnabled: z.boolean().default(false),
  passiveHost: z.enum(['openclaw']).default('openclaw'),
  transcriptDir: z.string().optional(),
  idleTimeoutMinutes: z.number().int().positive().default(10),
  gateMinSignalScore: z.number().min(0).max(1).default(0.2),
  batchReviewTargets: z
    .array(z.enum(['USER.md', 'AGENTS.md', 'MEMORY.md', 'IDEA_LANE']))
    .default(['USER.md', 'AGENTS.md'])
});

export type SkillConfig = z.infer<typeof configSchema>;

export function loadConfig(
  input: Partial<SkillConfig> & { cwd: string }
): SkillConfig {
  const workspaceConfig = readWorkspaceConfig(input.cwd);
  return configSchema.parse({
    cwd: workspaceConfig.cwd ?? input.cwd,
    host: input.host ?? workspaceConfig.host ?? 'codex',
    dbPath:
      input.dbPath ??
      workspaceConfig.dbPath ??
      path.join(input.cwd, '.grow-agent-skill', 'skill.db'),
    dryRun: input.dryRun ?? workspaceConfig.dryRun ?? true,
    defaultCliMode:
      input.defaultCliMode ?? workspaceConfig.defaultCliMode ?? 'dry-run',
    policyVersion:
      input.policyVersion ?? workspaceConfig.policyVersion ?? 'policy.v1',
    promptVersion:
      input.promptVersion ?? workspaceConfig.promptVersion ?? 'prompt.v1',
    modelProvider:
      input.modelProvider ?? workspaceConfig.modelProvider ?? 'manual',
    userPath: input.userPath ?? workspaceConfig.userPath,
    agentsPath: input.agentsPath ?? workspaceConfig.agentsPath,
    memoryPath: input.memoryPath ?? workspaceConfig.memoryPath,
    ideaPath:
      input.ideaPath ??
      workspaceConfig.ideaPath ??
      path.join(input.cwd, 'IDEAS.md'),
    refreshCadenceDays:
      input.refreshCadenceDays ?? workspaceConfig.refreshCadenceDays ?? 7,
    freshnessWindowDays:
      input.freshnessWindowDays ?? workspaceConfig.freshnessWindowDays ?? 14,
    passiveReflectEnabled:
      input.passiveReflectEnabled ??
      workspaceConfig.passiveReflectEnabled ??
      false,
    passiveHost: input.passiveHost ?? workspaceConfig.passiveHost ?? 'openclaw',
    transcriptDir: input.transcriptDir ?? workspaceConfig.transcriptDir,
    idleTimeoutMinutes:
      input.idleTimeoutMinutes ?? workspaceConfig.idleTimeoutMinutes ?? 10,
    gateMinSignalScore:
      input.gateMinSignalScore ?? workspaceConfig.gateMinSignalScore ?? 0.2,
    batchReviewTargets: input.batchReviewTargets ??
      workspaceConfig.batchReviewTargets ?? ['USER.md', 'AGENTS.md']
  });
}

export function workspaceConfigPath(cwd: string): string {
  return path.join(cwd, '.grow-agent-skill', 'config.json');
}

function readWorkspaceConfig(cwd: string): Partial<SkillConfig> {
  const configPath = workspaceConfigPath(cwd);
  if (!fs.existsSync(configPath)) {
    return {};
  }
  try {
    return JSON.parse(
      fs.readFileSync(configPath, 'utf8')
    ) as Partial<SkillConfig>;
  } catch {
    return {};
  }
}
