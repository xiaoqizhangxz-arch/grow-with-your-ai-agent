export function markerStart(sectionKey: string): string {
  return `<!-- grow-agent-skill:${sectionKey}:start -->`;
}

export function markerEnd(sectionKey: string): string {
  return `<!-- grow-agent-skill:${sectionKey}:end -->`;
}

export function wrapSection(sectionKey: string, body: string): string {
  return `${markerStart(sectionKey)}\n${body}\n${markerEnd(sectionKey)}`;
}

export function extractSection(content: string, sectionKey: string): string {
  const start = markerStart(sectionKey);
  const end = markerEnd(sectionKey);
  const startIndex = content.indexOf(start);
  const endIndex = content.indexOf(end);

  if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) {
    return '';
  }

  return content.slice(startIndex, endIndex + end.length);
}

import type { MergeState } from '../domain/types.js';

export function replaceSection(
  content: string,
  sectionKey: string,
  nextSection: string
): { before: string; after: string } {
  const current = extractSection(content, sectionKey);
  if (!current) {
    const separator = content.trim().length === 0 ? '' : '\n\n';
    return { before: content, after: `${content}${separator}${nextSection}\n` };
  }

  return {
    before: content,
    after: content.replace(current, nextSection)
  };
}

export function simpleDiff(before: string, after: string): string {
  if (before === after) return 'no diff';
  return `--- before\n${before || '[empty]'}\n+++ after\n${after || '[empty]'}`;
}

export function mergeSection(args: {
  content: string;
  sectionKey: string;
  baselineSection: string;
  nextSection: string;
}): {
  mergeState: MergeState;
  before: string;
  after: string;
  currentSection: string;
} {
  const currentSection = extractSection(args.content, args.sectionKey);
  const baseline = args.baselineSection;
  const next = args.nextSection;

  if (currentSection === next) {
    return {
      mergeState: 'unchanged',
      before: args.content,
      after: args.content,
      currentSection
    };
  }

  if (currentSection === baseline) {
    const replaced = replaceSection(args.content, args.sectionKey, next);
    return {
      mergeState: baseline.length === 0 ? 'auto_merged' : 'clean',
      before: replaced.before,
      after: replaced.after,
      currentSection
    };
  }

  if (baseline.length === 0 && currentSection.length === 0) {
    const replaced = replaceSection(args.content, args.sectionKey, next);
    return {
      mergeState: 'auto_merged',
      before: replaced.before,
      after: replaced.after,
      currentSection
    };
  }

  return {
    mergeState: 'manual_review_required',
    before: args.content,
    after: args.content,
    currentSection
  };
}
