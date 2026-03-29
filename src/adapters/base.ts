import fs from 'node:fs/promises';
import path from 'node:path';
import { nanoid } from 'nanoid';
import type {
  HostProjectionSurface,
  ProjectionBaseline,
  ProjectionCandidate,
  ReviewBlock,
  TrustLedgerEntry,
  WritebackFailure
} from '../domain/types.js';
import { isoNow } from '../utils/clock.js';
import { stableHash } from '../utils/hash.js';
import { renderReviewBlocks as renderContractBlocks } from '../review/render.js';
import { mergeSection } from '../projection/sections.js';

export async function readProjectionSurfaces(
  paths: HostProjectionSurface
): Promise<Record<string, string>> {
  const entries = await Promise.all(
    Object.entries(paths).map(async ([key, filePath]) => {
      if (!filePath) return [key, ''] as const;
      try {
        return [key, await fs.readFile(filePath, 'utf8')] as const;
      } catch {
        return [key, ''] as const;
      }
    })
  );

  return Object.fromEntries(entries);
}

export function renderPatches(candidates: ProjectionCandidate[]): string {
  return candidates
    .map((candidate) =>
      [
        `## ${candidate.target}`,
        `item: ${candidate.objectId}`,
        `status: ${candidate.status}`,
        `merge state: ${candidate.mergeState}`,
        `proposed change: ${candidate.proposedChange}`,
        `why now: ${candidate.whyNow}`,
        `compare: ${candidate.diffText}`,
        `requires approval: ${candidate.requiresApproval ? 'yes' : 'no'}`,
        `consequence of skipping: ${candidate.consequenceOfSkipping}`
      ].join('\n')
    )
    .join('\n\n');
}

export async function writeApprovedProjection(
  paths: HostProjectionSurface,
  candidates: ProjectionCandidate[],
  baselines: ProjectionBaseline[],
  approvedBy = 'cli --apply'
): Promise<{
  entries: TrustLedgerEntry[];
  failures: WritebackFailure[];
  appliedCandidates: ProjectionCandidate[];
}> {
  const entries: TrustLedgerEntry[] = [];
  const failures: WritebackFailure[] = [];
  const appliedCandidates: ProjectionCandidate[] = [];

  for (const candidate of candidates.filter(
    (item) => item.status === 'ready'
  )) {
    const destination = resolveTargetPath(paths, candidate.target);
    if (!destination) {
      failures.push({
        id: nanoid(),
        target: candidate.target,
        failureClass: 'missing_path',
        affectedTarget: candidate.target,
        recoveryAction:
          'Configure the host path before applying this projection again.',
        retryable: true,
        operationKeyScope: candidate.operationKeyScope,
        mergeState: 'blocked',
        details: { sectionKey: candidate.sectionKey },
        createdAt: isoNow()
      });
      continue;
    }

    const baseline = baselines.find(
      (item) =>
        item.sectionKey === candidate.sectionKey &&
        item.hostPath === destination
    );
    const currentFile = sanitizeLegacyContent(
      await safeRead(destination),
      candidate.target
    );
    const merged = mergeSection({
      content: currentFile,
      sectionKey: candidate.sectionKey,
      baselineSection: baseline?.baselineContent ?? candidate.baselineContent,
      nextSection: candidate.renderedContent
    });

    if (merged.mergeState === 'manual_review_required') {
      failures.push({
        id: nanoid(),
        target: candidate.target,
        failureClass: 'conflict',
        affectedTarget: destination,
        recoveryAction:
          'Review the current host file and re-run in review mode before applying again.',
        retryable: true,
        mergeState: merged.mergeState,
        operationKeyScope: candidate.operationKeyScope,
        details: {
          sectionKey: candidate.sectionKey,
          currentSection: merged.currentSection,
          baselineContent:
            baseline?.baselineContent ?? candidate.baselineContent,
          renderedContent: candidate.renderedContent
        },
        createdAt: isoNow()
      });
      continue;
    }

    await fs.mkdir(path.dirname(destination), { recursive: true });
    await fs.writeFile(destination, merged.after, 'utf8');

    entries.push({
      id: nanoid(),
      objectId: candidate.objectId,
      target: candidate.target,
      whatChanged: candidate.proposedChange,
      why: candidate.whyNow,
      approvedBy,
      hostTarget: destination,
      revertPointer: `restore-section:${candidate.sectionKey}:${stableHash(merged.before)}`,
      beforeContent: merged.before,
      afterContent: merged.after,
      baselineHash: stableHash(candidate.baselineContent),
      recoveryRecipe: {
        hostTarget: destination,
        sectionKey: candidate.sectionKey,
        restoreContent: merged.before
      },
      createdAt: isoNow()
    });
    appliedCandidates.push(candidate);
  }

  return { entries, failures, appliedCandidates };
}

function resolveTargetPath(
  paths: HostProjectionSurface,
  target: ProjectionCandidate['target']
): string | undefined {
  switch (target) {
    case 'USER.md':
      return paths.userPath;
    case 'AGENTS.md':
      return paths.agentsPath;
    case 'MEMORY.md':
      return paths.memoryPath;
    case 'IDEA_LANE':
      return paths.ideaPath ?? paths.memoryPath;
  }
}

async function safeRead(filePath: string): Promise<string> {
  try {
    return await fs.readFile(filePath, 'utf8');
  } catch {
    return '';
  }
}

function sanitizeLegacyContent(
  content: string,
  target: ProjectionCandidate['target']
): string {
  if (
    target !== 'USER.md' ||
    !content.includes('PASTE_USER_BOOTSTRAP_INPUT_HERE')
  ) {
    return content;
  }

  const sanitized = content
    .replace(
      /\n{0,2}<!-- grow-agent-skill:USER\.md:[^:]+:start -->[\s\S]*?PASTE_USER_BOOTSTRAP_INPUT_HERE[\s\S]*?<!-- grow-agent-skill:USER\.md:[^:]+:end -->\n?/g,
      '\n'
    )
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd();

  return sanitized.length > 0 ? `${sanitized}\n` : '';
}

export function renderReviewBlocks(blocks: ReviewBlock[]): string {
  return renderContractBlocks(blocks);
}
