import type { HostAdapter } from '../domain/types.js';
import type { SkillConfig } from '../config/index.js';
import { runSkillCommand } from '../runtime/pipeline.js';
import { enrichBootstrapResult } from './shared.js';

export function runBootstrapSelf(
  input: string,
  config: SkillConfig,
  adapter: HostAdapter,
  apply: boolean
) {
  return runSkillCommand({
    command: 'bootstrap-self',
    input,
    config,
    adapter,
    apply
  }).then((result) => enrichBootstrapResult({ result, config, adapter }));
}
