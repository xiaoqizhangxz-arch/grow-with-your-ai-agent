import { nanoid } from 'nanoid';
import type {
  BatchReviewQueueItem,
  ProjectionTarget
} from '../domain/types.js';
import { isoNow } from '../utils/clock.js';

export function buildBatchReviewItems(args: {
  sessionId: string;
  transcriptPath: string;
  digestKey: string;
  candidates: Array<{
    target: ProjectionTarget;
    objectId: string;
    confidence: number;
    confidenceState: string;
    whyNow: string;
    proposedChange: string;
    diffText: string;
  }>;
}): BatchReviewQueueItem[] {
  const now = isoNow();
  return args.candidates.map((candidate) => ({
    id: nanoid(),
    sessionId: args.sessionId,
    target: candidate.target,
    objectId: candidate.objectId,
    confidence: candidate.confidence,
    confidenceState:
      candidate.confidenceState as BatchReviewQueueItem['confidenceState'],
    whyNow: candidate.whyNow,
    proposedChange: candidate.proposedChange,
    diffText: candidate.diffText,
    digestKey: args.digestKey,
    transcriptPath: args.transcriptPath,
    status: 'pending',
    createdAt: now,
    updatedAt: now
  }));
}
