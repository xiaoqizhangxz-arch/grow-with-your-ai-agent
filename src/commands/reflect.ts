import type { HostAdapter } from '../domain/types.js';
import type { SkillConfig } from '../config/index.js';
import { runSkillCommand } from '../runtime/pipeline.js';
import { enrichReflectResult } from './shared.js';

export function runReflect(
  input: string,
  config: SkillConfig,
  adapter: HostAdapter,
  apply: boolean
) {
  return runSkillCommand({
    command: 'reflect',
    input,
    config,
    adapter,
    apply
  }).then((result) => enrichReflectResult({ result }));
}
