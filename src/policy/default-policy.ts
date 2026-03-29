import type { PolicyPack, PromptModule } from '../domain/types.js';

export const defaultPolicyPack: PolicyPack = {
  version: 'policy.v1',
  name: 'setup-refresh-shadow-lane',
  promptModuleVersion: 'prompt.v1',
  thresholds: {
    uncertainty: 0.55,
    promotion: 0.72
  },
  laneRules: {
    stable_profile: ['i am', 'i prefer', 'my goal', 'priority', 'constraint'],
    agent_rules: [
      'agent should',
      'always',
      'never',
      'reply style',
      'when coding'
    ],
    self_memory: [
      'this week',
      'recently',
      'I noticed',
      'memory',
      'stuck',
      'not sure',
      'unclear',
      'confused',
      'wondering'
    ],
    idea_fragments: [
      'idea',
      'maybe build',
      'prototype',
      'new feature',
      'experiment'
    ]
  },
  modeRules: {
    task: ['implement', 'fix', 'ship', 'task'],
    mixed: ['bootstrap', 'setup', 'multiple topics'],
    reflect_light: ['feel', 'thinking', 'wondering', 'reflect'],
    reflect_deep: ['stuck', 'confused', 'tension', 'unclear', 'not sure'],
    reflect_off: ['off the record', 'do not save']
  },
  reviewRules: {
    highImpactTargets: ['USER.md', 'AGENTS.md']
  }
};

export const defaultPromptModule: PromptModule = {
  version: 'prompt.v1',
  policyVersion: 'policy.v1',
  templates: {
    orientation:
      'Summarize what changed, why this review exists now, and where trust-critical judgment is required.',
    extraction:
      'Extract stable profile, agent rules, self-memory, idea fragments, recurring themes, and mode from the input.',
    refresh:
      'Compare recent context with prior understanding and identify safe updates versus items needing review.'
  }
};
