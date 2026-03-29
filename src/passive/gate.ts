import { nanoid } from 'nanoid';
import type { PassiveReflectDecision } from '../domain/types.js';
import { isoNow } from '../utils/clock.js';
import { stableHash } from '../utils/hash.js';

const signalPatterns: Array<{
  signal: string;
  weight: number;
  patterns: RegExp[];
}> = [
  {
    signal: 'goal',
    weight: 0.25,
    patterns: [/\b(goal|priority|trying to|want to|aim|plan)\b/i]
  },
  {
    signal: 'tension',
    weight: 0.25,
    patterns: [/\b(tension|stuck|confused|unclear|not sure|tradeoff)\b/i]
  },
  {
    signal: 'preference',
    weight: 0.25,
    patterns: [/\b(i prefer|prefer|works best for me|i like)\b/i]
  },
  {
    signal: 'constraint',
    weight: 0.25,
    patterns: [/\b(constraint|boundary|cannot|can't|must|avoid|do not want)\b/i]
  },
  {
    signal: 'idea',
    weight: 0.2,
    patterns: [/\b(idea|maybe build|prototype|feature|experiment)\b/i]
  },
  {
    signal: 'agent_rule',
    weight: 0.35,
    patterns: [/\b(agent should|always|never|avoid fluff|be direct)\b/i]
  }
];

const quarantinePatterns = [
  /\boff the record\b/i,
  /\bdo not save\b/i,
  /\bdon't save\b/i,
  /\bprivate\b/i,
  /\bhealth\b/i,
  /\bsecret\b/i
];

export function evaluatePassiveReflect(args: {
  sessionId: string;
  host: PassiveReflectDecision['host'];
  transcriptPath: string;
  authoritativeText: string;
  gateMinSignalScore: number;
  duplicateOfLedger: boolean;
}): PassiveReflectDecision {
  const text = args.authoritativeText.trim();
  const contentHash = stableHash(`reflect:${text.replace(/\s+/g, ' ')}`);

  if (text.length === 0) {
    return makeDecision(args, {
      contentHash,
      gateResult: 'gated_out',
      matchedSignals: [],
      shouldRunReflect: false,
      writePolicy: 'skip',
      reason: 'No user-authored turns were available for durable capture.'
    });
  }

  if (args.duplicateOfLedger) {
    return makeDecision(args, {
      contentHash,
      gateResult: 'gated_out',
      matchedSignals: ['duplicate'],
      duplicateOfLedger: true,
      shouldRunReflect: false,
      writePolicy: 'skip',
      reason: 'Session text matches a previously captured reflect input.'
    });
  }

  if (quarantinePatterns.some((pattern) => pattern.test(text))) {
    return makeDecision(args, {
      contentHash,
      gateResult: 'gated_in',
      matchedSignals: ['opt_out_or_sensitive'],
      shouldRunReflect: true,
      writePolicy: 'quarantine',
      reason:
        'Sensitive or explicit opt-out content should flow through quarantine.'
    });
  }

  const matchedSignals = signalPatterns
    .filter(({ patterns }) => patterns.some((pattern) => pattern.test(text)))
    .map(({ signal }) => signal);
  const score = signalPatterns.reduce((sum, entry) => {
    return matchedSignals.includes(entry.signal) ? sum + entry.weight : sum;
  }, 0);

  if (matchedSignals.length === 0 || score < args.gateMinSignalScore) {
    return makeDecision(args, {
      contentHash,
      gateResult: 'gated_out',
      matchedSignals,
      shouldRunReflect: false,
      writePolicy: 'skip',
      reason:
        matchedSignals.length === 0
          ? 'No durable signal was detected in the session.'
          : `Signal score ${score.toFixed(2)} is below the gate threshold.`
    });
  }

  const writePolicy =
    matchedSignals.includes('preference') ||
    matchedSignals.includes('constraint') ||
    matchedSignals.includes('agent_rule')
      ? 'queue_high_impact'
      : 'silent_memory';

  return makeDecision(args, {
    contentHash,
    gateResult: 'gated_in',
    matchedSignals,
    shouldRunReflect: true,
    writePolicy,
    reason: `Matched durable signals: ${matchedSignals.join(', ')}.`
  });
}

function makeDecision(
  args: {
    sessionId: string;
    host: PassiveReflectDecision['host'];
    transcriptPath: string;
  },
  input: Omit<
    PassiveReflectDecision,
    | 'id'
    | 'sessionId'
    | 'host'
    | 'transcriptPath'
    | 'createdAt'
    | 'duplicateOfLedger'
  > & {
    duplicateOfLedger?: boolean;
  }
): PassiveReflectDecision {
  return {
    id: nanoid(),
    sessionId: args.sessionId,
    host: args.host,
    transcriptPath: args.transcriptPath,
    contentHash: input.contentHash,
    gateResult: input.gateResult,
    matchedSignals: input.matchedSignals,
    duplicateOfLedger: input.duplicateOfLedger ?? false,
    shouldRunReflect: input.shouldRunReflect,
    writePolicy: input.writePolicy,
    reason: input.reason,
    createdAt: isoNow()
  };
}
