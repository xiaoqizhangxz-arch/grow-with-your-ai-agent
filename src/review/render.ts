import { nanoid } from 'nanoid';
import type {
  BlockedPromotion,
  ProjectionCandidate,
  ReviewBlock,
  ReviewStage
} from '../domain/types.js';

function stageRank(stage: ReviewStage): number {
  switch (stage) {
    case 'what_changed':
      return 0;
    case 'candidate_updates':
      return 1;
    case 'needs_judgment':
      return 2;
    case 'low_weight_memory':
      return 3;
  }
}

function riskRank(candidate: ProjectionCandidate): number {
  if (candidate.target === 'AGENTS.md') return 1;
  if (candidate.target === 'USER.md') return 2;
  if (candidate.status === 'conflict') return 3;
  if (candidate.confidenceState === 'low') return 4;
  return 5;
}

export function buildReviewBlocks(args: {
  commandSummary: string;
  recurringThemes: string[];
  projections: ProjectionCandidate[];
  blockedPromotions: BlockedPromotion[];
  decisionStates?: Record<string, ReviewBlock['decisionState']>;
}): ReviewBlock[] {
  const blocks: ReviewBlock[] = [
    {
      id: nanoid(),
      itemKey: 'orientation',
      kind: 'orientation',
      stage: 'what_changed',
      state: 'success',
      decisionState: args.decisionStates?.orientation ?? 'approved',
      riskRank: 0,
      item: 'Review orientation',
      proposedChange: args.commandSummary,
      whyNow:
        args.recurringThemes.length > 0
          ? `Recurring themes: ${args.recurringThemes.join(', ')}`
          : 'This review exists because new context was captured and routed into durable lanes.',
      provenance: 'canonical_event_log',
      confidenceState: 'high',
      userOptions: ['continue review'],
      consequenceOfSkipping:
        'High-impact updates may remain unapplied and low-weight context may stay uncaptured.'
    }
  ];

  const candidateBlocks = args.projections.map((projection) => {
    const stage =
      projection.status === 'conflict' ||
      projection.status === 'blocked' ||
      projection.confidenceState === 'low'
        ? 'needs_judgment'
        : projection.requiresApproval
          ? 'candidate_updates'
          : 'low_weight_memory';
    const kind =
      projection.status === 'conflict'
        ? 'conflict'
        : projection.status === 'blocked' ||
            projection.confidenceState === 'low'
          ? 'uncertainty'
          : projection.grouped
            ? 'low_weight'
            : 'candidate_update';

    return {
      id: nanoid(),
      itemKey: projection.operationKeyScope,
      kind,
      stage,
      state: projection.status === 'blocked' ? 'partial' : 'success',
      decisionState:
        args.decisionStates?.[projection.operationKeyScope] ??
        (projection.status === 'blocked' ? 'blocked' : 'pending'),
      riskRank: riskRank(projection),
      item: projection.target,
      proposedChange: projection.proposedChange,
      whyNow: projection.whyNow,
      provenance: projection.objectId,
      confidenceState: projection.confidenceState,
      userOptions:
        projection.status === 'conflict'
          ? ['review conflict', 'skip']
          : projection.requiresApproval
            ? ['approve', 'skip']
            : ['store', 'skip'],
      consequenceOfSkipping: projection.consequenceOfSkipping,
      compareText: projection.diffText
    } satisfies ReviewBlock;
  });

  const blockedBlocks = args.blockedPromotions.map(
    (blocked) =>
      ({
        id: nanoid(),
        itemKey: `promotion:${blocked.objectId}`,
        kind: 'blocked_promotion',
        stage: 'needs_judgment',
        state: 'partial',
        decisionState:
          args.decisionStates?.[`promotion:${blocked.objectId}`] ?? 'blocked',
        riskRank: 3,
        item: `Blocked promotion for ${blocked.objectId}`,
        proposedChange: blocked.blocker,
        whyNow:
          'An idea fragment is promising enough to keep but not yet safe to promote.',
        provenance: blocked.objectId,
        confidenceState: blocked.score >= 0.55 ? 'medium' : 'low',
        userOptions: ['clarify later', 'leave blocked'],
        consequenceOfSkipping: blocked.nextStep
      }) satisfies ReviewBlock
  );

  const completion: ReviewBlock = {
    id: nanoid(),
    itemKey: 'completion',
    kind: 'completion',
    stage: 'low_weight_memory',
    state: 'success',
    decisionState: args.decisionStates?.completion ?? 'approved',
    riskRank: 99,
    item: 'Completion state',
    proposedChange: `Prepared ${args.projections.length} projection candidates and ${args.blockedPromotions.length} blocked promotions.`,
    whyNow: 'The review is ready for dry-run inspection or approved writeback.',
    provenance: 'runtime',
    confidenceState: 'high',
    userOptions: ['finish'],
    consequenceOfSkipping:
      'No projections will be written, but the canonical ledger remains available for refresh.'
  };

  return [blocks[0], ...candidateBlocks, ...blockedBlocks, completion].sort(
    (left, right) =>
      stageRank(left.stage) - stageRank(right.stage) ||
      left.riskRank - right.riskRank
  );
}

export function renderReviewBlocks(blocks: ReviewBlock[]): string {
  return blocks
    .map((block) =>
      [
        `## ${block.stage} :: ${block.item}`,
        `state: ${block.state}`,
        `decision: ${block.decisionState}`,
        `item: ${block.item}`,
        `proposed change: ${block.proposedChange}`,
        `why now: ${block.whyNow}`,
        `source or provenance: ${block.provenance}`,
        `confidence/state: ${block.confidenceState}`,
        block.compareText ? `compare: ${block.compareText}` : null,
        `user options: ${block.userOptions.join(' | ')}`,
        `consequence of skipping: ${block.consequenceOfSkipping}`
      ]
        .filter(Boolean)
        .join('\n')
    )
    .join('\n\n');
}
