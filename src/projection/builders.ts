import { nanoid } from 'nanoid';
import type {
  BlockedPromotion,
  CanonicalObject,
  PolicyPack,
  PromotionCandidate,
  PromotionState,
  ProjectionBaseline,
  ProjectionCandidate,
  ProjectionTarget
} from '../domain/types.js';
import { simpleDiff, extractSection, wrapSection } from './sections.js';

const projectionMap: Record<CanonicalObject['lane'], ProjectionTarget> = {
  stable_profile: 'USER.md',
  agent_rules: 'AGENTS.md',
  self_memory: 'MEMORY.md',
  idea_fragments: 'IDEA_LANE'
};

export function buildProjectionCandidates(args: {
  objects: CanonicalObject[];
  surfaces: Record<string, string>;
  baselines: ProjectionBaseline[];
  highImpactTargets: ProjectionTarget[];
}): ProjectionCandidate[] {
  return args.objects
    .filter((object) => object.consent !== 'denied')
    .map((object) => {
      const target = projectionMap[object.lane];
      const sectionKey = `${target}:${object.identityKey}`;
      const currentSurface = currentSurfaceForTarget(args.surfaces, target);
      const currentContent = extractSection(currentSurface, sectionKey);
      const baseline = args.baselines.find(
        (item) => item.sectionKey === sectionKey
      );
      const baselineContent = baseline?.baselineContent ?? '';
      const renderedContent = renderSection(object, sectionKey);
      const conflict = Boolean(
        baseline && currentContent && currentContent !== baselineContent
      );
      const blocked =
        object.state === 'blocked' ||
        (object.lane === 'idea_fragments' && object.confidenceState === 'low');
      const mergeState = conflict
        ? 'manual_review_required'
        : blocked
          ? 'blocked'
          : currentContent === renderedContent
            ? 'unchanged'
            : baselineContent.length === 0 && currentContent.length === 0
              ? 'auto_merged'
              : 'clean';
      return {
        id: nanoid(),
        objectId: object.id,
        sectionKey,
        target,
        proposedChange: renderBodyLine(object),
        renderedContent,
        currentContent,
        baselineContent,
        diffText: simpleDiff(
          currentContent || baselineContent,
          renderedContent
        ),
        whyNow: renderWhyNow(object),
        confidence: object.confidence,
        confidenceState: object.confidenceState,
        consequenceOfSkipping: consequenceOfSkipping(object),
        sensitivity: object.sensitivity,
        consent: object.consent,
        requiresApproval: args.highImpactTargets.includes(target),
        grouped:
          object.lane === 'self_memory' || object.lane === 'idea_fragments',
        status: conflict ? 'conflict' : blocked ? 'blocked' : 'ready',
        mergeState,
        operationKeyScope: `${target}:${sectionKey}`
      } satisfies ProjectionCandidate;
    });
}

export function buildBlockedPromotions(
  objects: CanonicalObject[]
): BlockedPromotion[] {
  return objects
    .filter(
      (object) => object.lane === 'idea_fragments' && object.confidence < 0.72
    )
    .map((object) => ({
      id: nanoid(),
      objectId: object.id,
      blocker:
        'Idea fragment does not yet have enough specificity for promotion.',
      nextStep:
        'Clarify the problem, audience, and next artifact before promoting to a brief, plan, or spec.',
      score: object.confidence
    }));
}

export function buildPromotionStates(args: {
  objects: CanonicalObject[];
  policy: PolicyPack;
  command: CanonicalObject['provenance']['sourceCommand'];
  timestamp: string;
}): PromotionState[] {
  return args.objects
    .filter(
      (object) =>
        object.lane === 'idea_fragments' && object.consent !== 'denied'
    )
    .map((object) => {
      const candidate = object.confidence >= args.policy.thresholds.promotion;
      return {
        id: nanoid(),
        objectId: object.id,
        status: candidate ? 'candidate' : 'blocked',
        destination: candidate ? 'plan' : undefined,
        blocker: candidate
          ? undefined
          : 'Idea fragment does not yet have enough specificity for promotion.',
        nextStep: candidate
          ? undefined
          : 'Clarify the problem, audience, and next artifact before promoting to a brief, plan, or spec.',
        rationale: candidate
          ? 'This idea fragment has enough confidence to be reviewed as a promotion candidate.'
          : 'This idea fragment should be preserved but not promoted yet.',
        score: object.confidence,
        command: args.command,
        createdAt: args.timestamp,
        updatedAt: args.timestamp
      };
    });
}

export function buildPromotionCandidates(
  states: PromotionState[]
): PromotionCandidate[] {
  return states
    .filter((state) => state.status === 'candidate' && state.destination)
    .map((state) => ({
      id: nanoid(),
      objectId: state.objectId,
      destination: state.destination as PromotionCandidate['destination'],
      rationale: state.rationale,
      score: state.score
    }));
}

export function baselinesFromAppliedCandidates(args: {
  hostPaths: Record<ProjectionTarget, string | undefined>;
  candidates: ProjectionCandidate[];
  timestamp: string;
}): ProjectionBaseline[] {
  return args.candidates.map((candidate) => ({
    id: nanoid(),
    target: candidate.target,
    hostPath: args.hostPaths[candidate.target] ?? candidate.target,
    objectId: candidate.objectId,
    sectionKey: candidate.sectionKey,
    baselineContent: candidate.renderedContent,
    lastAppliedHash: candidate.diffText,
    updatedAt: args.timestamp
  }));
}

function renderSection(object: CanonicalObject, sectionKey: string): string {
  const heading =
    object.lane === 'agent_rules'
      ? 'Agent Rule'
      : object.lane === 'stable_profile'
        ? 'Profile'
        : object.lane === 'idea_fragments'
          ? 'Idea Fragment'
          : 'Memory';
  const body = [
    `### ${heading}: ${object.title}`,
    renderBodyLine(object),
    '',
    `summary: ${object.summary}`,
    `confidence: ${object.confidenceState}`,
    `source: ${object.provenance.sourceCommand}`
  ].join('\n');
  return wrapSection(sectionKey, body);
}

function renderBodyLine(object: CanonicalObject): string {
  switch (object.lane) {
    case 'stable_profile':
      return `- ${object.body}`;
    case 'agent_rules':
      return `- Rule: ${object.body}`;
    case 'idea_fragments':
      return `- Idea fragment: ${object.body}`;
    default:
      return `- Memory: ${object.body}`;
  }
}

function currentSurfaceForTarget(
  surfaces: Record<string, string>,
  target: ProjectionTarget
): string {
  switch (target) {
    case 'USER.md':
      return surfaces.userPath ?? '';
    case 'AGENTS.md':
      return surfaces.agentsPath ?? '';
    case 'MEMORY.md':
      return surfaces.memoryPath ?? '';
    case 'IDEA_LANE':
      return surfaces.ideaPath ?? surfaces.memoryPath ?? '';
  }
}

function renderWhyNow(object: CanonicalObject): string {
  switch (object.lane) {
    case 'stable_profile':
      return 'This affects how the agent should understand the user on future tasks.';
    case 'agent_rules':
      return 'This changes how the agent should behave during future collaboration.';
    case 'idea_fragments':
      return 'This should be preserved now so it can be promoted later if it proves durable.';
    default:
      return 'This is low-weight context that may help future refresh or recall.';
  }
}

function consequenceOfSkipping(object: CanonicalObject): string {
  switch (object.lane) {
    case 'stable_profile':
      return 'The agent may continue using stale assumptions about the user.';
    case 'agent_rules':
      return 'The agent may keep repeating an avoidable collaboration mistake.';
    case 'idea_fragments':
      return 'The idea may stay uncaptured and be harder to recover later.';
    default:
      return 'This context will remain outside durable memory for now.';
  }
}
