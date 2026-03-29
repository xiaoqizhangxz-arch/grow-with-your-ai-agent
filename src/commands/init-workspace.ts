import fs from 'node:fs';
import path from 'node:path';
import type { SkillConfig } from '../config/index.js';
import { workspaceConfigPath } from '../config/index.js';

export interface InitWorkspaceResult {
  createdFiles: string[];
  configPath: string;
}

export function initWorkspace(config: SkillConfig): InitWorkspaceResult {
  const createdFiles: string[] = [];
  const fileTargets = [
    config.userPath ?? path.join(config.cwd, 'USER.md'),
    config.agentsPath ?? path.join(config.cwd, 'AGENTS.md'),
    config.memoryPath ?? path.join(config.cwd, 'MEMORY.md'),
    config.ideaPath ?? path.join(config.cwd, 'IDEAS.md')
  ];

  for (const filePath of fileTargets) {
    if (!fs.existsSync(filePath)) {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(
        filePath,
        initialFileContent(path.basename(filePath)),
        'utf8'
      );
      createdFiles.push(filePath);
    }
  }

  const configPath = workspaceConfigPath(config.cwd);
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(
    configPath,
    JSON.stringify(
      {
        host: config.host,
        dbPath: config.dbPath,
        dryRun: config.dryRun,
        defaultCliMode: config.defaultCliMode,
        policyVersion: config.policyVersion,
        promptVersion: config.promptVersion,
        modelProvider: config.modelProvider,
        userPath: config.userPath ?? path.join(config.cwd, 'USER.md'),
        agentsPath: config.agentsPath ?? path.join(config.cwd, 'AGENTS.md'),
        memoryPath: config.memoryPath ?? path.join(config.cwd, 'MEMORY.md'),
        ideaPath: config.ideaPath ?? path.join(config.cwd, 'IDEAS.md'),
        refreshCadenceDays: config.refreshCadenceDays,
        freshnessWindowDays: config.freshnessWindowDays,
        passiveReflectEnabled: config.passiveReflectEnabled,
        passiveHost: config.passiveHost,
        transcriptDir: config.transcriptDir,
        idleTimeoutMinutes: config.idleTimeoutMinutes,
        gateMinSignalScore: config.gateMinSignalScore,
        batchReviewTargets: config.batchReviewTargets
      },
      null,
      2
    ),
    'utf8'
  );

  return { createdFiles, configPath };
}

function initialFileContent(name: string): string {
  switch (name) {
    case 'USER.md':
      return '# USER\n\n<!-- grow-agent-skill will maintain profiled user context here -->\n';
    case 'AGENTS.md':
      return '# AGENTS\n\n<!-- grow-agent-skill will maintain collaboration rules here -->\n';
    case 'IDEAS.md':
      return '# IDEAS\n\n<!-- grow-agent-skill will store shadow idea lane fragments here -->\n';
    default:
      return '# MEMORY\n\n<!-- grow-agent-skill will maintain low-weight durable memory here -->\n';
  }
}
