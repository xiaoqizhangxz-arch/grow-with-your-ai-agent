import { nanoid } from 'nanoid';
import type {
  CommandName,
  HostName,
  InputEnvelope,
  InputSourceKind
} from '../domain/types.js';
import { isoNow } from '../utils/clock.js';
import { stableHash } from '../utils/hash.js';

export interface NormalizeInputArgs {
  command: CommandName;
  rawText: string;
  host: HostName;
  hostPath?: string;
  sourceKind?: InputSourceKind;
  metadata?: Record<string, string>;
}

export function normalizeInput(args: NormalizeInputArgs): InputEnvelope {
  const normalizedText = args.rawText.trim().replace(/\s+/g, ' ');

  return {
    id: nanoid(),
    command: args.command,
    rawText: args.rawText,
    normalizedText,
    source: {
      kind: args.sourceKind ?? 'command',
      host: args.host,
      hostPath: args.hostPath
    },
    createdAt: isoNow(),
    contentHash: stableHash(`${args.command}:${normalizedText}`),
    metadata: args.metadata ?? {}
  };
}
