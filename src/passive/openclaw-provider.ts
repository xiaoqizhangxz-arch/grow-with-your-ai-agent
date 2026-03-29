import fs from 'node:fs';
import path from 'node:path';
import type {
  HostConversationDelta,
  HostConversationProvider,
  HostConversationSession,
  HostConversationTurn
} from '../domain/types.js';
import { stableHash } from '../utils/hash.js';

interface StoredSession {
  transcriptPath: string;
  offset: number;
}

export class OpenClawTranscriptProvider implements HostConversationProvider {
  private readonly transcriptDir: string;
  private readonly checkpoints = new Map<string, StoredSession>();

  constructor(transcriptDir: string) {
    this.transcriptDir = transcriptDir;
  }

  async discoverSessions(): Promise<HostConversationSession[]> {
    if (!fs.existsSync(this.transcriptDir)) {
      return [];
    }

    const files = walkTranscriptFiles(this.transcriptDir);
    return files.map((transcriptPath) => ({
      sessionId: stableHash(transcriptPath),
      transcriptPath
    }));
  }

  async readSessionDelta(sessionId: string): Promise<HostConversationDelta> {
    const stored = this.checkpoints.get(sessionId);
    if (!stored) {
      throw new Error(`Unknown transcript session: ${sessionId}`);
    }
    const raw = fs.readFileSync(stored.transcriptPath, 'utf8');
    const turns = parseTranscript(raw, stored.transcriptPath);
    const newTurns = turns.slice(stored.offset);
    const userTurns = turns.filter((turn) => turn.role === 'user');
    const debugTranscript = turns
      .map((turn) => `${turn.role}: ${turn.content}`)
      .join('\n');

    return {
      sessionId,
      transcriptPath: stored.transcriptPath,
      allTurns: turns,
      newTurns,
      nextOffset: turns.length,
      authoritativeText: userTurns.map((turn) => turn.content).join('\n'),
      debugTranscript,
      startedAt: turns[0]?.timestamp,
      lastUserAt: userTurns.at(-1)?.timestamp
    };
  }

  async checkpoint(sessionId: string, offset: number): Promise<void> {
    const stored = this.checkpoints.get(sessionId);
    if (!stored) {
      throw new Error(`Unknown transcript session: ${sessionId}`);
    }
    this.checkpoints.set(sessionId, { ...stored, offset });
  }

  async closeSession(sessionId: string): Promise<void> {
    const stored = this.checkpoints.get(sessionId);
    if (!stored) return;
    this.checkpoints.set(sessionId, stored);
  }

  seedSession(session: HostConversationSession, offset: number): void {
    this.checkpoints.set(session.sessionId, {
      transcriptPath: session.transcriptPath,
      offset
    });
  }
}

function walkTranscriptFiles(root: string): string[] {
  const entries = fs.readdirSync(root, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(root, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkTranscriptFiles(fullPath));
      continue;
    }
    if (/\.(jsonl|json|md|txt)$/i.test(entry.name)) {
      files.push(fullPath);
    }
  }

  return files.sort();
}

function parseTranscript(
  raw: string,
  transcriptPath: string
): HostConversationTurn[] {
  const byJson = parseJsonTranscript(raw);
  if (byJson.length > 0) return byJson;

  const byJsonl = parseJsonlTranscript(raw);
  if (byJsonl.length > 0) return byJsonl;

  return parseTaggedTranscript(raw, transcriptPath);
}

function parseJsonTranscript(raw: string): HostConversationTurn[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => toTurn(item))
      .filter((turn): turn is HostConversationTurn => Boolean(turn));
  } catch {
    return [];
  }
}

function parseJsonlTranscript(raw: string): HostConversationTurn[] {
  const turns = raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .map((item) => toTurn(item))
    .filter((turn): turn is HostConversationTurn => Boolean(turn));

  return turns;
}

function parseTaggedTranscript(
  raw: string,
  transcriptPath: string
): HostConversationTurn[] {
  const lines = raw.split(/\n+/);
  const turns: HostConversationTurn[] = [];
  let currentRole: HostConversationTurn['role'] | null = null;
  let buffer: string[] = [];

  const push = () => {
    if (!currentRole || buffer.length === 0) return;
    turns.push({
      role: currentRole,
      content: buffer.join('\n').trim(),
      timestamp: fs.statSync(transcriptPath).mtime.toISOString()
    });
    buffer = [];
  };

  for (const line of lines) {
    const match = line.match(/^(user|assistant|system)\s*:\s*(.*)$/i);
    if (match) {
      push();
      currentRole = match[1].toLowerCase() as HostConversationTurn['role'];
      buffer = [match[2]];
    } else if (currentRole) {
      buffer.push(line);
    }
  }
  push();

  return turns;
}

function toTurn(value: unknown): HostConversationTurn | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const roleValue =
    typeof record.role === 'string'
      ? record.role
      : typeof record.author === 'string'
        ? record.author
        : typeof record.speaker === 'string'
          ? record.speaker
          : null;
  const role =
    roleValue && /user/i.test(roleValue)
      ? 'user'
      : roleValue && /assistant|agent/i.test(roleValue)
        ? 'assistant'
        : roleValue && /system/i.test(roleValue)
          ? 'system'
          : null;
  const content =
    typeof record.content === 'string'
      ? record.content
      : typeof record.text === 'string'
        ? record.text
        : typeof record.message === 'string'
          ? record.message
          : null;
  const timestamp =
    typeof record.timestamp === 'string'
      ? record.timestamp
      : typeof record.createdAt === 'string'
        ? record.createdAt
        : typeof record.time === 'string'
          ? record.time
          : new Date().toISOString();

  if (!role || !content || content.trim().length === 0) {
    return null;
  }

  return {
    role,
    content: content.trim(),
    timestamp
  };
}
