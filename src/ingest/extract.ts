import { z } from 'zod';
import type {
  ExtractionEnvelope,
  InputEnvelope,
  Lane,
  PolicyPack,
  QuarantineRecord
} from '../domain/types.js';
import { detectMode } from '../runtime/router.js';
import { isoNow } from '../utils/clock.js';
import { nanoid } from 'nanoid';

const extractionSchema = z.object({
  mode: z.enum([
    'task',
    'mixed',
    'reflect_light',
    'reflect_deep',
    'reflect_off'
  ]),
  recurringThemes: z.array(z.string()),
  tensions: z.array(z.string()),
  goals: z.array(z.string()),
  constraints: z.array(z.string()),
  objects: z.array(
    z.object({
      lane: z.enum([
        'stable_profile',
        'agent_rules',
        'self_memory',
        'idea_fragments'
      ]),
      title: z.string().min(1),
      body: z.string().min(1),
      confidence: z.number().min(0).max(1),
      sourceOffsets: z.tuple([z.number(), z.number()]).optional()
    })
  )
});

export function extractStructuredEnvelope(args: {
  input: InputEnvelope;
  policy: PolicyPack;
}):
  | { ok: true; envelope: ExtractionEnvelope }
  | { ok: false; quarantine: QuarantineRecord } {
  const mode = detectMode(args.input, args.policy);
  if (mode === 'reflect_off') {
    return {
      ok: false,
      quarantine: {
        id: nanoid(),
        command: args.input.command,
        contentHash: args.input.contentHash,
        reason: 'Input explicitly opted out of durable capture.',
        rawPayloadPointer: `raw:${args.input.id}`,
        status: 'rejected',
        details: { mode },
        createdAt: isoNow()
      }
    };
  }

  const text = args.input.normalizedText.toLowerCase();
  const segments = buildSegments(args.input.rawText, mode);

  const recurringThemes = [
    /(repeat|again|kept repeating)/.test(text) ? 'recurring repetition' : null,
    /(goal|priority|constraint)/.test(text) ? 'planning signals' : null,
    /(idea|prototype|feature|experiment)/.test(text) ? 'idea generation' : null
  ].filter(Boolean) as string[];
  const tensions = collectMatches(
    segments,
    /(tension|conflicted|unclear|stuck|not sure|wondering)/i
  );
  const goals = collectMatches(
    segments,
    /(goal|want|priority|trying to|trying|aim)/i
  );
  const constraints = collectMatches(
    segments,
    /(constraint|cannot|can't|must|need to|limited|avoid|off the record)/i
  );

  const objects = (
    segments.length > 0 ? segments : [args.input.normalizedText]
  ).map((segment) => ({
    lane: inferLane(segment, args.input.command, args.policy),
    title: segment.split(/[.!?]/)[0].slice(0, 72),
    body: segment,
    confidence: inferConfidence(segment),
    sourceOffsets: undefined
  }));

  const parsed = extractionSchema.safeParse({
    mode,
    recurringThemes,
    tensions,
    goals,
    constraints,
    objects
  });

  if (!parsed.success || parsed.data.objects.length === 0) {
    return {
      ok: false,
      quarantine: {
        id: nanoid(),
        command: args.input.command,
        contentHash: args.input.contentHash,
        reason: 'Structured extraction did not produce a valid envelope.',
        rawPayloadPointer: `raw:${args.input.id}`,
        status: 'quarantined',
        details: parsed.success ? { empty: true } : parsed.error.flatten(),
        createdAt: isoNow()
      }
    };
  }

  return {
    ok: true,
    envelope: parsed.data
  };
}

function collectMatches(segments: string[], pattern: RegExp): string[] {
  return segments.filter((segment) => pattern.test(segment)).slice(0, 5);
}

function inferLane(
  chunk: string,
  command: InputEnvelope['command'],
  policy: PolicyPack
): Lane {
  const text = chunk.toLowerCase();
  const laneOrder: Lane[] =
    command === 'bootstrap-self'
      ? ['agent_rules', 'idea_fragments', 'stable_profile', 'self_memory']
      : ['agent_rules', 'idea_fragments', 'self_memory', 'stable_profile'];
  const laneRules: Record<Lane, string[]> = {
    ...policy.laneRules,
    self_memory:
      command === 'bootstrap-self'
        ? policy.laneRules.self_memory
        : Array.from(
            new Set([
              ...policy.laneRules.self_memory,
              'stuck',
              'not sure',
              'unclear',
              'confused',
              'wondering'
            ])
          )
  };

  for (const lane of laneOrder) {
    const keywords = laneRules[lane];
    if (keywords.some((keyword) => text.includes(keyword))) {
      return lane;
    }
  }
  return command === 'bootstrap-self' ? 'stable_profile' : 'self_memory';
}

function inferConfidence(chunk: string): number {
  let score = chunk.length > 40 ? 0.8 : 0.68;
  if (/(maybe|not sure|unclear|conflicted|wondering)/i.test(chunk))
    score -= 0.22;
  if (/(goal|priority|constraint|agent should)/i.test(chunk)) score += 0.05;
  return Math.max(0.2, Math.min(0.95, Number(score.toFixed(2))));
}

function buildSegments(
  rawText: string,
  mode: ExtractionEnvelope['mode']
): string[] {
  const lines = rawText
    .split(/\n+/)
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (mode !== 'reflect_deep') {
    return lines;
  }

  return lines.flatMap((line) =>
    line
      .split(/[.!?]+/)
      .map((segment) => segment.trim())
      .filter(Boolean)
  );
}
