import fs from 'node:fs';
import path from 'node:path';
import type { BatchReviewQueueItem } from '../domain/types.js';

export function digestKeyFor(timestamp: string): string {
  return timestamp.slice(0, 10);
}

export function renderBatchReviewDigest(
  items: BatchReviewQueueItem[],
  generatedAt: string
): string {
  const grouped = new Map<string, BatchReviewQueueItem[]>();
  for (const item of items) {
    const group = grouped.get(item.target) ?? [];
    group.push(item);
    grouped.set(item.target, group);
  }

  const sections = [...grouped.entries()].map(([target, queueItems]) =>
    [
      `## ${target}`,
      ...queueItems.flatMap((item) => [
        `- session: ${item.sessionId}`,
        `- transcript: ${item.transcriptPath}`,
        `- confidence: ${item.confidenceState} (${item.confidence.toFixed(2)})`,
        `- why now: ${item.whyNow}`,
        `- proposed change: ${item.proposedChange}`,
        `- diff:`,
        '```diff',
        item.diffText,
        '```',
        '- action: review before any durable apply',
        ''
      ])
    ].join('\n')
  );

  return [
    '# Passive High-Impact Review Digest',
    '',
    `- generated at: ${generatedAt}`,
    `- pending items: ${items.length}`,
    '- review surfaces: USER.md / AGENTS.md',
    '',
    ...sections
  ].join('\n');
}

export function writeBatchReviewDigest(args: {
  reportDir: string;
  digestKey: string;
  items: BatchReviewQueueItem[];
  generatedAt: string;
}): string | null {
  if (args.items.length === 0) return null;
  fs.mkdirSync(args.reportDir, { recursive: true });
  const outputPath = path.join(
    args.reportDir,
    `passive-review-${args.digestKey}.md`
  );
  fs.writeFileSync(
    outputPath,
    renderBatchReviewDigest(args.items, args.generatedAt),
    'utf8'
  );
  return outputPath;
}
