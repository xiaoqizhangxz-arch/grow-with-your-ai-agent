import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { nanoid } from 'nanoid';
import type {
  BatchReviewQueueItem,
  CanonicalEvent,
  CanonicalObject,
  HostSessionRecord,
  ObjectLink,
  ObjectSnapshot,
  OperationKey,
  PassiveReflectDecision,
  PromotionState,
  ProjectionBaseline,
  QuarantineRecord,
  RawPayloadRecord,
  ReviewSession,
  TrustLedgerEntry,
  WritebackFailure
} from '../domain/types.js';
import { isoNow, systemClock } from '../utils/clock.js';
import { stableHash } from '../utils/hash.js';
import { migrations } from './migrations.js';

export class SkillStore {
  private readonly db: Database.Database;

  constructor(dbPath: string) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
  }

  migrate(): void {
    for (const sql of migrations) {
      this.db.exec(sql);
    }
    this.ensureColumn(
      'trust_ledger',
      'recovery_recipe_json',
      "TEXT NOT NULL DEFAULT '{}'"
    );
    this.ensureColumn(
      'review_sessions',
      'content_hash',
      "TEXT NOT NULL DEFAULT ''"
    );
    this.ensureColumn(
      'review_sessions',
      'decision_states_json',
      "TEXT NOT NULL DEFAULT '{}'"
    );
    this.ensureColumn(
      'review_sessions',
      'mode',
      "TEXT NOT NULL DEFAULT 'task'"
    );
    this.ensureColumn('review_sessions', 'resume_cursor_json', 'TEXT');
  }

  close(): void {
    this.db.close();
  }

  private ensureColumn(
    tableName: string,
    columnName: string,
    definition: string
  ): void {
    const rows = this.db
      .prepare(`PRAGMA table_info(${tableName})`)
      .all() as Array<{ name: string }>;
    if (rows.some((row) => row.name === columnName)) {
      return;
    }
    this.db.exec(
      `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`
    );
  }

  hasEvent(
    command: string,
    contentHash: string,
    type: CanonicalEvent['type']
  ): boolean {
    const row = this.db
      .prepare(
        'SELECT 1 FROM events WHERE command = ? AND content_hash = ? AND type = ? LIMIT 1'
      )
      .get(command, contentHash, type);
    return Boolean(row);
  }

  hasOperationKey(
    operation: OperationKey['operation'],
    command: OperationKey['command'],
    contentHash: string,
    targetKey: string
  ): boolean {
    const row = this.db
      .prepare(
        'SELECT 1 FROM operation_keys WHERE operation = ? AND command = ? AND content_hash = ? AND target_key = ? LIMIT 1'
      )
      .get(operation, command, contentHash, targetKey);
    return Boolean(row);
  }

  insertOperationKey(key: OperationKey): void {
    this.db
      .prepare(
        'INSERT OR IGNORE INTO operation_keys (id, operation, command, content_hash, target_key, created_at) VALUES (@id, @operation, @command, @content_hash, @target_key, @created_at)'
      )
      .run({
        id: key.id,
        operation: key.operation,
        command: key.command,
        content_hash: key.contentHash,
        target_key: key.targetKey,
        created_at: key.createdAt
      });
  }

  insertRawPayload(payload: RawPayloadRecord): void {
    this.db
      .prepare(
        'INSERT OR REPLACE INTO raw_payloads (pointer, content_hash, command, source_kind, source_host, raw_text, normalized_text, metadata_json, created_at) VALUES (@pointer, @content_hash, @command, @source_kind, @source_host, @raw_text, @normalized_text, @metadata_json, @created_at)'
      )
      .run({
        pointer: payload.pointer,
        content_hash: payload.contentHash,
        command: payload.command,
        source_kind: payload.sourceKind,
        source_host: payload.sourceHost,
        raw_text: payload.rawText,
        normalized_text: payload.normalizedText,
        metadata_json: JSON.stringify(payload.metadata),
        created_at: payload.createdAt
      });
  }

  insertQuarantine(record: QuarantineRecord): void {
    this.db
      .prepare(
        'INSERT INTO quarantine_records (id, command, content_hash, reason, raw_payload_pointer, status, details_json, created_at) VALUES (@id, @command, @content_hash, @reason, @raw_payload_pointer, @status, @details_json, @created_at)'
      )
      .run({
        id: record.id,
        command: record.command,
        content_hash: record.contentHash,
        reason: record.reason,
        raw_payload_pointer: record.rawPayloadPointer,
        status: record.status,
        details_json: JSON.stringify(record.details),
        created_at: record.createdAt
      });
  }

  insertEvent(command: string, event: CanonicalEvent): void {
    this.db
      .prepare(
        'INSERT OR IGNORE INTO events (id, type, source, timestamp, content_hash, command, policy_version, prompt_version, raw_payload_pointer, payload_json) VALUES (@id, @type, @source, @timestamp, @content_hash, @command, @policy_version, @prompt_version, @raw_payload_pointer, @payload_json)'
      )
      .run({
        id: event.id,
        type: event.type,
        source: event.source,
        timestamp: event.timestamp,
        content_hash: event.contentHash,
        command,
        policy_version: event.policyVersion,
        prompt_version: event.promptVersion,
        raw_payload_pointer: event.rawPayloadPointer,
        payload_json: JSON.stringify(event.payload)
      });
  }

  upsertObjects(objects: CanonicalObject[]): void {
    const stmt = this.db.prepare(
      'INSERT INTO objects (id, identity_key, lane, state, title, body, summary, tags_json, stability_score, freshness_score, sensitivity, consent, confidence, confidence_state, provenance_json, links_json, supersedes_json, merged_into, last_reviewed_at, last_projected_at, created_at, updated_at) VALUES (@id, @identity_key, @lane, @state, @title, @body, @summary, @tags_json, @stability_score, @freshness_score, @sensitivity, @consent, @confidence, @confidence_state, @provenance_json, @links_json, @supersedes_json, @merged_into, @last_reviewed_at, @last_projected_at, @created_at, @updated_at) ON CONFLICT(id) DO UPDATE SET identity_key = excluded.identity_key, lane = excluded.lane, state = excluded.state, title = excluded.title, body = excluded.body, summary = excluded.summary, tags_json = excluded.tags_json, stability_score = excluded.stability_score, freshness_score = excluded.freshness_score, sensitivity = excluded.sensitivity, consent = excluded.consent, confidence = excluded.confidence, confidence_state = excluded.confidence_state, provenance_json = excluded.provenance_json, links_json = excluded.links_json, supersedes_json = excluded.supersedes_json, merged_into = excluded.merged_into, last_reviewed_at = excluded.last_reviewed_at, last_projected_at = excluded.last_projected_at, updated_at = excluded.updated_at'
    );
    const tx = this.db.transaction((items: CanonicalObject[]) => {
      for (const item of items) {
        stmt.run({
          id: item.id,
          identity_key: item.identityKey,
          lane: item.lane,
          state: item.state,
          title: item.title,
          body: item.body,
          summary: item.summary,
          tags_json: JSON.stringify(item.tags),
          stability_score: item.stabilityScore,
          freshness_score: item.freshnessScore,
          sensitivity: item.sensitivity,
          consent: item.consent,
          confidence: item.confidence,
          confidence_state: item.confidenceState,
          provenance_json: JSON.stringify(item.provenance),
          links_json: JSON.stringify(item.links),
          supersedes_json: JSON.stringify(item.supersedes),
          merged_into: item.mergedInto ?? null,
          last_reviewed_at: item.lastReviewedAt ?? null,
          last_projected_at: item.lastProjectedAt ?? null,
          created_at: item.createdAt,
          updated_at: item.updatedAt
        });
      }
    });
    tx(objects);
  }

  replaceObjectLinks(links: ObjectLink[]): void {
    const insert = this.db.prepare(
      'INSERT INTO object_links (id, from_object_id, to_object_id, relation, created_at) VALUES (@id, @from_object_id, @to_object_id, @relation, @created_at)'
    );
    const tx = this.db.transaction((items: ObjectLink[]) => {
      this.db.exec('DELETE FROM object_links');
      for (const item of items) {
        insert.run({
          id: item.id,
          from_object_id: item.fromObjectId,
          to_object_id: item.toObjectId,
          relation: item.relation,
          created_at: item.createdAt
        });
      }
    });
    tx(links);
  }

  insertSnapshots(snapshots: ObjectSnapshot[]): void {
    const stmt = this.db.prepare(
      'INSERT INTO object_snapshots (id, object_id, command, snapshot_type, snapshot_json, created_at) VALUES (@id, @object_id, @command, @snapshot_type, @snapshot_json, @created_at)'
    );
    const tx = this.db.transaction((items: ObjectSnapshot[]) => {
      for (const item of items) {
        stmt.run({
          id: nanoid(),
          object_id: item.objectId,
          command: item.command,
          snapshot_type: item.snapshotType,
          snapshot_json: JSON.stringify(item.snapshotJson),
          created_at: item.createdAt
        });
      }
    });
    tx(snapshots);
  }

  upsertProjectionBaselines(baselines: ProjectionBaseline[]): void {
    const stmt = this.db.prepare(
      'INSERT INTO projection_baselines (id, target, host_path, object_id, section_key, baseline_content, last_applied_hash, updated_at) VALUES (@id, @target, @host_path, @object_id, @section_key, @baseline_content, @last_applied_hash, @updated_at) ON CONFLICT(host_path, section_key) DO UPDATE SET object_id = excluded.object_id, baseline_content = excluded.baseline_content, last_applied_hash = excluded.last_applied_hash, updated_at = excluded.updated_at'
    );
    const tx = this.db.transaction((items: ProjectionBaseline[]) => {
      for (const item of items) {
        stmt.run({
          id: item.id,
          target: item.target,
          host_path: item.hostPath,
          object_id: item.objectId,
          section_key: item.sectionKey,
          baseline_content: item.baselineContent,
          last_applied_hash: item.lastAppliedHash,
          updated_at: item.updatedAt
        });
      }
    });
    tx(baselines);
  }

  listProjectionBaselines(hostPaths: string[]): ProjectionBaseline[] {
    if (hostPaths.length === 0) return [];
    const placeholders = hostPaths.map(() => '?').join(', ');
    const rows = this.db
      .prepare(
        `SELECT id, target, host_path, object_id, section_key, baseline_content, last_applied_hash, updated_at FROM projection_baselines WHERE host_path IN (${placeholders})`
      )
      .all(...hostPaths) as Array<{
      id: string;
      target: ProjectionBaseline['target'];
      host_path: string;
      object_id: string;
      section_key: string;
      baseline_content: string;
      last_applied_hash: string;
      updated_at: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      target: row.target,
      hostPath: row.host_path,
      objectId: row.object_id,
      sectionKey: row.section_key,
      baselineContent: row.baseline_content,
      lastAppliedHash: row.last_applied_hash,
      updatedAt: row.updated_at
    }));
  }

  insertReviewSession(session: ReviewSession): void {
    this.db
      .prepare(
        'INSERT OR REPLACE INTO review_sessions (id, command, content_hash, current_stage, status, stage_states_json, decision_states_json, mode, cursor_object_id, resume_cursor_json, object_ids_json, created_at, updated_at) VALUES (@id, @command, @content_hash, @current_stage, @status, @stage_states_json, @decision_states_json, @mode, @cursor_object_id, @resume_cursor_json, @object_ids_json, @created_at, @updated_at)'
      )
      .run({
        id: session.id,
        command: session.command,
        content_hash: session.contentHash,
        current_stage: session.currentStage,
        status: session.status,
        stage_states_json: JSON.stringify(session.stageStates),
        decision_states_json: JSON.stringify(session.decisionStates),
        mode: session.mode,
        cursor_object_id: session.cursorObjectId ?? null,
        resume_cursor_json: JSON.stringify(session.resumeCursor ?? null),
        object_ids_json: JSON.stringify(session.objectIds),
        created_at: session.createdAt,
        updated_at: session.updatedAt
      });
  }

  latestReviewSession(command: ReviewSession['command']): ReviewSession | null {
    const row = this.db
      .prepare(
        'SELECT id, command, content_hash, current_stage, status, stage_states_json, decision_states_json, mode, cursor_object_id, resume_cursor_json, object_ids_json, created_at, updated_at FROM review_sessions WHERE command = ? ORDER BY updated_at DESC LIMIT 1'
      )
      .get(command) as
      | {
          id: string;
          command: ReviewSession['command'];
          content_hash: string;
          current_stage: ReviewSession['currentStage'];
          status: ReviewSession['status'];
          stage_states_json: string;
          decision_states_json: string;
          mode: ReviewSession['mode'];
          cursor_object_id: string | null;
          resume_cursor_json: string | null;
          object_ids_json: string;
          created_at: string;
          updated_at: string;
        }
      | undefined;

    if (!row) return null;

    return {
      id: row.id,
      command: row.command,
      contentHash: row.content_hash,
      currentStage: row.current_stage,
      status: row.status,
      stageStates: JSON.parse(row.stage_states_json),
      decisionStates: JSON.parse(row.decision_states_json),
      mode: row.mode,
      cursorObjectId: row.cursor_object_id ?? undefined,
      resumeCursor:
        row.resume_cursor_json && row.resume_cursor_json !== 'null'
          ? JSON.parse(row.resume_cursor_json)
          : undefined,
      objectIds: JSON.parse(row.object_ids_json),
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  hasRawPayload(
    command: string,
    contentHash: string,
    sourceKind?: string
  ): boolean {
    const row = sourceKind
      ? this.db
          .prepare(
            'SELECT 1 FROM raw_payloads WHERE command = ? AND content_hash = ? AND source_kind = ? LIMIT 1'
          )
          .get(command, contentHash, sourceKind)
      : this.db
          .prepare(
            'SELECT 1 FROM raw_payloads WHERE command = ? AND content_hash = ? LIMIT 1'
          )
          .get(command, contentHash);
    return Boolean(row);
  }

  insertTrustLedger(entries: TrustLedgerEntry[]): void {
    const stmt = this.db.prepare(
      'INSERT INTO trust_ledger (id, object_id, target, what_changed, why, approved_by, host_target, revert_pointer, before_content, after_content, baseline_hash, recovery_recipe_json, created_at) VALUES (@id, @object_id, @target, @what_changed, @why, @approved_by, @host_target, @revert_pointer, @before_content, @after_content, @baseline_hash, @recovery_recipe_json, @created_at)'
    );
    const tx = this.db.transaction((items: TrustLedgerEntry[]) => {
      for (const item of items) {
        stmt.run({
          id: item.id,
          object_id: item.objectId,
          target: item.target,
          what_changed: item.whatChanged,
          why: item.why,
          approved_by: item.approvedBy,
          host_target: item.hostTarget,
          revert_pointer: item.revertPointer,
          before_content: item.beforeContent,
          after_content: item.afterContent,
          baseline_hash: item.baselineHash,
          recovery_recipe_json: JSON.stringify(item.recoveryRecipe),
          created_at: item.createdAt
        });
      }
    });
    tx(entries);
  }

  insertWritebackFailures(items: WritebackFailure[]): void {
    const stmt = this.db.prepare(
      'INSERT INTO writeback_failures (id, target, failure_class, affected_target, recovery_action, retryable, details_json, created_at) VALUES (@id, @target, @failure_class, @affected_target, @recovery_action, @retryable, @details_json, @created_at)'
    );
    const tx = this.db.transaction((failures: WritebackFailure[]) => {
      for (const item of failures) {
        stmt.run({
          id: item.id,
          target: item.target,
          failure_class: item.failureClass,
          affected_target: item.affectedTarget,
          recovery_action: item.recoveryAction,
          retryable: item.retryable ? 1 : 0,
          details_json: JSON.stringify(item.details),
          created_at: item.createdAt
        });
      }
    });
    tx(items);
  }

  upsertHostSession(session: HostSessionRecord): void {
    this.db
      .prepare(
        'INSERT INTO host_sessions (session_id, host, transcript_path, status, offset, started_at, last_user_at, updated_at, closed_at) VALUES (@session_id, @host, @transcript_path, @status, @offset, @started_at, @last_user_at, @updated_at, @closed_at) ON CONFLICT(session_id) DO UPDATE SET host = excluded.host, transcript_path = excluded.transcript_path, status = excluded.status, offset = excluded.offset, started_at = excluded.started_at, last_user_at = excluded.last_user_at, updated_at = excluded.updated_at, closed_at = excluded.closed_at'
      )
      .run({
        session_id: session.sessionId,
        host: session.host,
        transcript_path: session.transcriptPath,
        status: session.status,
        offset: session.offset,
        started_at: session.startedAt ?? null,
        last_user_at: session.lastUserAt ?? null,
        updated_at: session.updatedAt,
        closed_at: session.closedAt ?? null
      });
  }

  listHostSessions(host?: HostSessionRecord['host']): HostSessionRecord[] {
    const rows = (
      host
        ? this.db
            .prepare(
              'SELECT session_id, host, transcript_path, status, offset, started_at, last_user_at, updated_at, closed_at FROM host_sessions WHERE host = ? ORDER BY updated_at ASC'
            )
            .all(host)
        : this.db
            .prepare(
              'SELECT session_id, host, transcript_path, status, offset, started_at, last_user_at, updated_at, closed_at FROM host_sessions ORDER BY updated_at ASC'
            )
            .all()
    ) as Array<{
      session_id: string;
      host: HostSessionRecord['host'];
      transcript_path: string;
      status: HostSessionRecord['status'];
      offset: number;
      started_at: string | null;
      last_user_at: string | null;
      updated_at: string;
      closed_at: string | null;
    }>;

    return rows.map((row) => ({
      sessionId: row.session_id,
      host: row.host,
      transcriptPath: row.transcript_path,
      status: row.status,
      offset: Number(row.offset),
      startedAt: row.started_at ?? undefined,
      lastUserAt: row.last_user_at ?? undefined,
      updatedAt: row.updated_at,
      closedAt: row.closed_at ?? undefined
    }));
  }

  insertPassiveReflectDecision(decision: PassiveReflectDecision): void {
    this.db
      .prepare(
        'INSERT OR REPLACE INTO passive_reflect_decisions (id, session_id, host, transcript_path, content_hash, gate_result, matched_signals_json, duplicate_of_ledger, should_run_reflect, write_policy, reason, created_at) VALUES (@id, @session_id, @host, @transcript_path, @content_hash, @gate_result, @matched_signals_json, @duplicate_of_ledger, @should_run_reflect, @write_policy, @reason, @created_at)'
      )
      .run({
        id: decision.id,
        session_id: decision.sessionId,
        host: decision.host,
        transcript_path: decision.transcriptPath,
        content_hash: decision.contentHash,
        gate_result: decision.gateResult,
        matched_signals_json: JSON.stringify(decision.matchedSignals),
        duplicate_of_ledger: decision.duplicateOfLedger ? 1 : 0,
        should_run_reflect: decision.shouldRunReflect ? 1 : 0,
        write_policy: decision.writePolicy,
        reason: decision.reason,
        created_at: decision.createdAt
      });
  }

  enqueueBatchReviewItems(items: BatchReviewQueueItem[]): void {
    const stmt = this.db.prepare(
      'INSERT OR REPLACE INTO batch_review_queue (id, session_id, target, object_id, confidence, confidence_state, why_now, proposed_change, diff_text, digest_key, transcript_path, status, created_at, updated_at) VALUES (@id, @session_id, @target, @object_id, @confidence, @confidence_state, @why_now, @proposed_change, @diff_text, @digest_key, @transcript_path, @status, @created_at, @updated_at)'
    );
    const tx = this.db.transaction((queueItems: BatchReviewQueueItem[]) => {
      for (const item of queueItems) {
        stmt.run({
          id: item.id,
          session_id: item.sessionId,
          target: item.target,
          object_id: item.objectId,
          confidence: item.confidence,
          confidence_state: item.confidenceState,
          why_now: item.whyNow,
          proposed_change: item.proposedChange,
          diff_text: item.diffText,
          digest_key: item.digestKey,
          transcript_path: item.transcriptPath,
          status: item.status,
          created_at: item.createdAt,
          updated_at: item.updatedAt
        });
      }
    });
    tx(items);
  }

  listBatchReviewQueue(
    digestKey?: string,
    status: BatchReviewQueueItem['status'] = 'pending'
  ): BatchReviewQueueItem[] {
    const rows = (
      digestKey
        ? this.db
            .prepare(
              'SELECT id, session_id, target, object_id, confidence, confidence_state, why_now, proposed_change, diff_text, digest_key, transcript_path, status, created_at, updated_at FROM batch_review_queue WHERE digest_key = ? AND status = ? ORDER BY created_at ASC'
            )
            .all(digestKey, status)
        : this.db
            .prepare(
              'SELECT id, session_id, target, object_id, confidence, confidence_state, why_now, proposed_change, diff_text, digest_key, transcript_path, status, created_at, updated_at FROM batch_review_queue WHERE status = ? ORDER BY created_at ASC'
            )
            .all(status)
    ) as Array<{
      id: string;
      session_id: string;
      target: BatchReviewQueueItem['target'];
      object_id: string;
      confidence: number;
      confidence_state: BatchReviewQueueItem['confidenceState'];
      why_now: string;
      proposed_change: string;
      diff_text: string;
      digest_key: string;
      transcript_path: string;
      status: BatchReviewQueueItem['status'];
      created_at: string;
      updated_at: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      sessionId: row.session_id,
      target: row.target,
      objectId: row.object_id,
      confidence: Number(row.confidence),
      confidenceState: row.confidence_state,
      whyNow: row.why_now,
      proposedChange: row.proposed_change,
      diffText: row.diff_text,
      digestKey: row.digest_key,
      transcriptPath: row.transcript_path,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));
  }

  insertPolicyRun(
    command: string,
    policyVersion: string,
    promptVersion: string,
    contentHash: string,
    mode: string,
    result: unknown
  ): void {
    this.db
      .prepare(
        'INSERT INTO policy_runs (id, policy_version, prompt_version, command, content_hash, mode, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        nanoid(),
        policyVersion,
        promptVersion,
        command,
        contentHash,
        mode,
        JSON.stringify(result),
        isoNow(systemClock)
      );
  }

  insertReplayResult(args: {
    fixtureName: string;
    policyVersion: string;
    promptVersion: string;
    command: string;
    contentHash: string;
    result: unknown;
  }): void {
    this.db
      .prepare(
        'INSERT INTO replay_results (id, fixture_name, policy_version, prompt_version, command, content_hash, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        nanoid(),
        args.fixtureName,
        args.policyVersion,
        args.promptVersion,
        args.command,
        args.contentHash,
        JSON.stringify(args.result),
        isoNow(systemClock)
      );
  }

  upsertPromotionStates(states: PromotionState[]): void {
    const stmt = this.db.prepare(
      'INSERT INTO promotion_states (id, object_id, status, destination, blocker, next_step, rationale, score, command, created_at, updated_at) VALUES (@id, @object_id, @status, @destination, @blocker, @next_step, @rationale, @score, @command, @created_at, @updated_at) ON CONFLICT(object_id) DO UPDATE SET status = excluded.status, destination = excluded.destination, blocker = excluded.blocker, next_step = excluded.next_step, rationale = excluded.rationale, score = excluded.score, command = excluded.command, updated_at = excluded.updated_at'
    );
    const tx = this.db.transaction((items: PromotionState[]) => {
      for (const item of items) {
        stmt.run({
          id: item.id,
          object_id: item.objectId,
          status: item.status,
          destination: item.destination ?? null,
          blocker: item.blocker ?? null,
          next_step: item.nextStep ?? null,
          rationale: item.rationale,
          score: item.score,
          command: item.command,
          created_at: item.createdAt,
          updated_at: item.updatedAt
        });
      }
    });
    tx(states);
  }

  loadStageCache<T>(cacheKey: string): T | null {
    const row = this.db
      .prepare('SELECT result_json FROM stage_cache WHERE cache_key = ?')
      .get(cacheKey) as { result_json: string } | undefined;
    return row ? (JSON.parse(row.result_json) as T) : null;
  }

  saveStageCache<T>(cacheKey: string, result: T): void {
    this.db
      .prepare(
        'INSERT OR REPLACE INTO stage_cache (cache_key, result_json, created_at) VALUES (?, ?, ?)'
      )
      .run(cacheKey, JSON.stringify(result), isoNow(systemClock));
  }

  latestTrustLedgerEntry(
    target: string,
    objectId: string
  ): TrustLedgerEntry | null {
    const row = this.db
      .prepare(
        'SELECT id, object_id, target, what_changed, why, approved_by, host_target, revert_pointer, before_content, after_content, baseline_hash, recovery_recipe_json, created_at FROM trust_ledger WHERE target = ? AND object_id = ? ORDER BY created_at DESC LIMIT 1'
      )
      .get(target, objectId) as
      | {
          id: string;
          object_id: string;
          target: TrustLedgerEntry['target'];
          what_changed: string;
          why: string;
          approved_by: string;
          host_target: string;
          revert_pointer: string;
          before_content: string;
          after_content: string;
          baseline_hash: string;
          recovery_recipe_json: string;
          created_at: string;
        }
      | undefined;

    if (!row) return null;

    return {
      id: row.id,
      objectId: row.object_id,
      target: row.target,
      whatChanged: row.what_changed,
      why: row.why,
      approvedBy: row.approved_by,
      hostTarget: row.host_target,
      revertPointer: row.revert_pointer,
      beforeContent: row.before_content,
      afterContent: row.after_content,
      baselineHash: row.baseline_hash,
      recoveryRecipe: JSON.parse(row.recovery_recipe_json),
      createdAt: row.created_at
    };
  }

  listObjects(): CanonicalObject[] {
    const rows = this.db
      .prepare(
        'SELECT id, identity_key, lane, state, title, body, summary, tags_json, stability_score, freshness_score, sensitivity, consent, confidence, confidence_state, provenance_json, links_json, supersedes_json, merged_into, last_reviewed_at, last_projected_at, created_at, updated_at FROM objects ORDER BY created_at ASC'
      )
      .all() as Array<Record<string, string | number | null>>;

    return rows.map((row) => ({
      id: row.id as string,
      identityKey: row.identity_key as string,
      lane: row.lane as CanonicalObject['lane'],
      state: row.state as CanonicalObject['state'],
      title: row.title as string,
      body: row.body as string,
      summary: row.summary as string,
      tags: JSON.parse(row.tags_json as string),
      stabilityScore: Number(row.stability_score),
      freshnessScore: Number(row.freshness_score),
      sensitivity: row.sensitivity as CanonicalObject['sensitivity'],
      consent: row.consent as CanonicalObject['consent'],
      confidence: Number(row.confidence),
      confidenceState:
        row.confidence_state as CanonicalObject['confidenceState'],
      provenance: JSON.parse(row.provenance_json as string),
      links: JSON.parse(row.links_json as string),
      supersedes: JSON.parse(row.supersedes_json as string),
      mergedInto: (row.merged_into as string | null) ?? undefined,
      lastReviewedAt: (row.last_reviewed_at as string | null) ?? undefined,
      lastProjectedAt: (row.last_projected_at as string | null) ?? undefined,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string
    }));
  }

  listObjectsByIds(objectIds: string[]): CanonicalObject[] {
    if (objectIds.length === 0) return [];
    const placeholders = objectIds.map(() => '?').join(', ');
    const rows = this.db
      .prepare(
        `SELECT id, identity_key, lane, state, title, body, summary, tags_json, stability_score, freshness_score, sensitivity, consent, confidence, confidence_state, provenance_json, links_json, supersedes_json, merged_into, last_reviewed_at, last_projected_at, created_at, updated_at FROM objects WHERE id IN (${placeholders}) ORDER BY created_at ASC`
      )
      .all(...objectIds) as Array<Record<string, string | number | null>>;
    return rows.map((row) => ({
      id: row.id as string,
      identityKey: row.identity_key as string,
      lane: row.lane as CanonicalObject['lane'],
      state: row.state as CanonicalObject['state'],
      title: row.title as string,
      body: row.body as string,
      summary: row.summary as string,
      tags: JSON.parse(row.tags_json as string),
      stabilityScore: Number(row.stability_score),
      freshnessScore: Number(row.freshness_score),
      sensitivity: row.sensitivity as CanonicalObject['sensitivity'],
      consent: row.consent as CanonicalObject['consent'],
      confidence: Number(row.confidence),
      confidenceState:
        row.confidence_state as CanonicalObject['confidenceState'],
      provenance: JSON.parse(row.provenance_json as string),
      links: JSON.parse(row.links_json as string),
      supersedes: JSON.parse(row.supersedes_json as string),
      mergedInto: (row.merged_into as string | null) ?? undefined,
      lastReviewedAt: (row.last_reviewed_at as string | null) ?? undefined,
      lastProjectedAt: (row.last_projected_at as string | null) ?? undefined,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string
    }));
  }

  makeBaselineHash(value: string): string {
    return stableHash(value);
  }

  metricsSummary(): {
    reviewSessions: Array<{
      command: string;
      status: string;
      count: number;
    }>;
    trustLedgerCount: number;
    writebackFailures: Array<{
      failureClass: string;
      count: number;
    }>;
    promotionStates: Array<{
      status: string;
      count: number;
    }>;
    quarantineCount: number;
    replayResultCount: number;
    operationKeys: Array<{
      operation: string;
      count: number;
    }>;
    passiveDecisions: Array<{
      gateResult: string;
      count: number;
    }>;
    passiveWritePolicies: Array<{
      writePolicy: string;
      count: number;
    }>;
    hostSessionCount: number;
    batchReviewPendingCount: number;
    duplicateSkipCount: number;
    passiveSilentWriteCount: number;
  } {
    const reviewSessions = this.db
      .prepare(
        'SELECT command, status, COUNT(*) AS count FROM review_sessions GROUP BY command, status ORDER BY command, status'
      )
      .all() as Array<{
      command: string;
      status: string;
      count: number;
    }>;
    const trustLedger = this.db
      .prepare('SELECT COUNT(*) AS count FROM trust_ledger')
      .get() as { count: number };
    const writebackFailures = this.db
      .prepare(
        'SELECT failure_class AS failureClass, COUNT(*) AS count FROM writeback_failures GROUP BY failure_class ORDER BY failure_class'
      )
      .all() as Array<{
      failureClass: string;
      count: number;
    }>;
    const promotionStates = this.db
      .prepare(
        'SELECT status, COUNT(*) AS count FROM promotion_states GROUP BY status ORDER BY status'
      )
      .all() as Array<{
      status: string;
      count: number;
    }>;
    const quarantine = this.db
      .prepare('SELECT COUNT(*) AS count FROM quarantine_records')
      .get() as { count: number };
    const replayResults = this.db
      .prepare('SELECT COUNT(*) AS count FROM replay_results')
      .get() as { count: number };
    const operationKeys = this.db
      .prepare(
        'SELECT operation, COUNT(*) AS count FROM operation_keys GROUP BY operation ORDER BY operation'
      )
      .all() as Array<{
      operation: string;
      count: number;
    }>;
    const passiveDecisions = this.db
      .prepare(
        'SELECT gate_result AS gateResult, COUNT(*) AS count FROM passive_reflect_decisions GROUP BY gate_result ORDER BY gate_result'
      )
      .all() as Array<{
      gateResult: string;
      count: number;
    }>;
    const passiveWritePolicies = this.db
      .prepare(
        'SELECT write_policy AS writePolicy, COUNT(*) AS count FROM passive_reflect_decisions GROUP BY write_policy ORDER BY write_policy'
      )
      .all() as Array<{
      writePolicy: string;
      count: number;
    }>;
    const hostSessions = this.db
      .prepare('SELECT COUNT(*) AS count FROM host_sessions')
      .get() as { count: number };
    const batchReviewPending = this.db
      .prepare(
        "SELECT COUNT(*) AS count FROM batch_review_queue WHERE status = 'pending'"
      )
      .get() as { count: number };
    const duplicateSkips = this.db
      .prepare(
        "SELECT COUNT(*) AS count FROM passive_reflect_decisions WHERE gate_result = 'gated_out' AND duplicate_of_ledger = 1"
      )
      .get() as { count: number };
    const passiveSilentWrites = this.db
      .prepare(
        "SELECT COUNT(*) AS count FROM trust_ledger WHERE approved_by = 'passive watch-host' AND target IN ('MEMORY.md', 'IDEA_LANE')"
      )
      .get() as { count: number };

    return {
      reviewSessions,
      trustLedgerCount: trustLedger.count,
      writebackFailures,
      promotionStates,
      quarantineCount: quarantine.count,
      replayResultCount: replayResults.count,
      operationKeys,
      passiveDecisions,
      passiveWritePolicies,
      hostSessionCount: hostSessions.count,
      batchReviewPendingCount: batchReviewPending.count,
      duplicateSkipCount: duplicateSkips.count,
      passiveSilentWriteCount: passiveSilentWrites.count
    };
  }
}
