import type { HostAdapter } from '../domain/types.js';
import type { SkillConfig } from '../config/index.js';
import { runSkillCommand } from '../runtime/pipeline.js';
import { enrichRefreshResult } from './shared.js';

export function runRefreshSelf(
  input: string,
  config: SkillConfig,
  adapter: HostAdapter,
  apply: boolean
) {
  return runSkillCommand({
    command: 'refresh-self',
    input,
    config,
    adapter,
    apply
  }).then((result) => enrichRefreshResult({ result, config }));
}
