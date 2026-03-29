export type CommandName = 'bootstrap-self' | 'reflect' | 'refresh-self';
export type HostName = 'codex' | 'generic_agents' | 'openclaw';
export type InputSourceKind = 'command' | 'host_context' | 'manual_text';
export type ProcessingMode =
  | 'task'
  | 'mixed'
  | 'reflect_light'
  | 'reflect_deep'
  | 'reflect_off';
export type Lane =
  | 'stable_profile'
  | 'agent_rules'
  | 'self_memory'
  | 'idea_fragments';
export type ObjectState =
  | 'draft'
  | 'candidate'
  | 'accepted'
  | 'blocked'
  | 'superseded'
  | 'quarantined'
  | 'failed';
export type Sensitivity = 'low' | 'medium' | 'high';
export type ConsentLevel = 'allowed' | 'needs_review' | 'denied';
export type ConfidenceState = 'high' | 'medium' | 'low';
export type ReviewStage =
  | 'what_changed'
  | 'candidate_updates'
  | 'needs_judgment'
  | 'low_weight_memory';
export type ReviewStageState = 'idle' | 'ready' | 'blocked' | 'completed';
export type ReviewDecisionState =
  | 'pending'
  | 'approved'
  | 'stored'
  | 'skipped'
  | 'applied'
  | 'blocked';
export type ProjectionTarget =
  | 'USER.md'
  | 'AGENTS.md'
  | 'MEMORY.md'
  | 'IDEA_LANE';
export type ReviewBlockKind =
  | 'orientation'
  | 'candidate_update'
  | 'conflict'
  | 'uncertainty'
  | 'blocked_promotion'
  | 'compare'
  | 'low_weight'
  | 'completion'
  | 'error'
  | 'empty';
export type CanonicalEventType =
  | 'input_received'
  | 'object_derived'
  | 'projection_prepared'
  | 'review_rendered'
  | 'writeback_recorded'
  | 'promotion_blocked'
  | 'quarantine_recorded';
export type FailureClass =
  | 'missing_path'
  | 'permission_denied'
  | 'conflict'
  | 'unsupported_host'
  | 'policy_error'
  | 'unknown';
export type OperationKind =
  | 'event_append'
  | 'object_upsert'
  | 'projection_prepare'
  | 'writeback_apply'
  | 'promotion_prepare'
  | 'review_queue_enqueue';
export type MergeState =
  | 'clean'
  | 'unchanged'
  | 'auto_merged'
  | 'manual_review_required'
  | 'blocked';
export type CliMode = 'dry-run' | 'review-only' | 'apply-approved';

export interface InputEnvelope {
  id: string;
  command: CommandName;
  rawText: string;
  normalizedText: string;
  source: {
    kind: InputSourceKind;
    host: HostName;
    hostPath?: string;
  };
  createdAt: string;
  contentHash: string;
  metadata: Record<string, string>;
}

export interface CanonicalEvent {
  id: string;
  type: CanonicalEventType;
  source: string;
  timestamp: string;
  contentHash: string;
  command: CommandName;
  policyVersion: string;
  promptVersion: string;
  rawPayloadPointer: string;
  payload: Record<string, unknown>;
}

export interface RawPayloadRecord {
  pointer: string;
  contentHash: string;
  command: CommandName;
  sourceKind: InputSourceKind;
  sourceHost: HostName;
  rawText: string;
  normalizedText: string;
  metadata: Record<string, string>;
  createdAt: string;
}

export interface QuarantineRecord {
  id: string;
  command: CommandName;
  contentHash: string;
  reason: string;
  rawPayloadPointer: string;
  status: 'quarantined' | 'rejected';
  details: Record<string, unknown>;
  createdAt: string;
}

export interface Provenance {
  sourceKind: InputSourceKind;
  sourceHost: HostName;
  sourceCommand: CommandName;
  observedAt: string;
  rawPayloadPointer: string;
  sourceOffsets?: [number, number];
}

export interface CanonicalObject {
  id: string;
  identityKey: string;
  lane: Lane;
  state: ObjectState;
  title: string;
  body: string;
  summary: string;
  tags: Array<Lane | 'work' | 'planning' | 'recurring_theme' | 'tension'>;
  stabilityScore: number;
  freshnessScore: number;
  sensitivity: Sensitivity;
  consent: ConsentLevel;
  confidence: number;
  confidenceState: ConfidenceState;
  provenance: Provenance;
  links: string[];
  supersedes: string[];
  mergedInto?: string;
  lastReviewedAt?: string;
  lastProjectedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ObjectSnapshot {
  objectId: string;
  command: CommandName;
  snapshotType: 'object' | 'review' | 'projection';
  snapshotJson: Record<string, unknown>;
  createdAt: string;
}

export interface ObjectLink {
  id: string;
  fromObjectId: string;
  toObjectId: string;
  relation: 'supersedes' | 'derived_from' | 'related_to' | 'promotion_source';
  createdAt: string;
}

export interface ProjectionCandidate {
  id: string;
  objectId: string;
  sectionKey: string;
  target: ProjectionTarget;
  proposedChange: string;
  renderedContent: string;
  currentContent: string;
  baselineContent: string;
  diffText: string;
  whyNow: string;
  confidence: number;
  confidenceState: ConfidenceState;
  consequenceOfSkipping: string;
  sensitivity: Sensitivity;
  consent: ConsentLevel;
  requiresApproval: boolean;
  grouped: boolean;
  status: 'ready' | 'conflict' | 'blocked';
  mergeState: MergeState;
  operationKeyScope: string;
}

export interface ProjectionBaseline {
  id: string;
  target: ProjectionTarget;
  hostPath: string;
  objectId: string;
  sectionKey: string;
  baselineContent: string;
  lastAppliedHash: string;
  updatedAt: string;
}

export interface ReviewBlock {
  id: string;
  itemKey: string;
  kind: ReviewBlockKind;
  stage: ReviewStage;
  state: 'success' | 'partial' | 'empty' | 'error';
  decisionState: ReviewDecisionState;
  riskRank: number;
  item: string;
  proposedChange: string;
  whyNow: string;
  provenance: string;
  confidenceState: ConfidenceState;
  userOptions: string[];
  consequenceOfSkipping: string;
  compareText?: string;
}

export interface TrustLedgerEntry {
  id: string;
  objectId: string;
  target: ProjectionTarget;
  whatChanged: string;
  why: string;
  approvedBy: string;
  hostTarget: string;
  revertPointer: string;
  beforeContent: string;
  afterContent: string;
  baselineHash: string;
  recoveryRecipe: {
    hostTarget: string;
    sectionKey: string;
    restoreContent: string;
  };
  createdAt: string;
}

export interface WritebackFailure {
  id: string;
  target: ProjectionTarget;
  failureClass: FailureClass;
  affectedTarget: string;
  recoveryAction: string;
  retryable: boolean;
  mergeState?: MergeState;
  operationKeyScope?: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface PromotionCandidate {
  id: string;
  objectId: string;
  destination: 'brief' | 'plan' | 'spec';
  rationale: string;
  score: number;
}

export interface PromotionState {
  id: string;
  objectId: string;
  status: 'blocked' | 'candidate';
  destination?: 'brief' | 'plan' | 'spec';
  blocker?: string;
  nextStep?: string;
  rationale: string;
  score: number;
  command: CommandName;
  createdAt: string;
  updatedAt: string;
}

export interface BlockedPromotion {
  id: string;
  objectId: string;
  blocker: string;
  nextStep: string;
  score: number;
}

export interface ReviewSession {
  id: string;
  command: CommandName;
  contentHash: string;
  currentStage: ReviewStage;
  status: 'in_progress' | 'completed';
  stageStates: Record<ReviewStage, ReviewStageState>;
  decisionStates: Record<string, ReviewDecisionState>;
  mode: ProcessingMode;
  cursorObjectId?: string;
  resumeCursor?: {
    stage: ReviewStage;
    itemIndex: number;
    itemKey?: string;
  };
  objectIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface HostProjectionSurface {
  userPath?: string;
  agentsPath?: string;
  memoryPath?: string;
  ideaPath?: string;
}

export interface CommandResult {
  command: CommandName;
  sessionId: string;
  resumedFromSessionId?: string;
  cliMode: CliMode;
  mode: ProcessingMode;
  summary: string;
  reviewBlocks: ReviewBlock[];
  projections: ProjectionCandidate[];
  objects: CanonicalObject[];
  blockedPromotions: BlockedPromotion[];
  promotionCandidates: PromotionCandidate[];
  trustLedgerEntries: TrustLedgerEntry[];
  writebackFailures: WritebackFailure[];
  quarantineRecords: QuarantineRecord[];
  replayTrace: Record<string, unknown>;
  commandDetails?: {
    bootstrap?: {
      setupRationale: string;
      initializationSummary: string[];
    };
    reflect?: {
      tensions: string[];
      goals: string[];
      constraints: string[];
      themeSummary: string;
    };
    refresh?: {
      freshnessWindow: {
        cadenceDays: number;
        freshnessWindowDays: number;
      };
      recurringSummary: string;
      resumeSummary: string;
    };
  };
}

export interface HostAdapter {
  name: HostName;
  describeCapabilities(): string[];
  discoverPaths(cwd: string): HostProjectionSurface;
  readProjectionSurfaces(
    paths: HostProjectionSurface
  ): Promise<Record<string, string>>;
  renderReviewBlocks(blocks: ReviewBlock[]): string;
  renderPatches(candidates: ProjectionCandidate[]): string;
  writeApprovedProjection(
    paths: HostProjectionSurface,
    candidates: ProjectionCandidate[],
    baselines: ProjectionBaseline[],
    approvedBy?: string
  ): Promise<{
    entries: TrustLedgerEntry[];
    failures: WritebackFailure[];
    appliedCandidates: ProjectionCandidate[];
  }>;
  persistHostMetadata(cwd: string): Promise<Record<string, string>>;
}

export interface HostConversationTurn {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
}

export interface HostConversationSession {
  sessionId: string;
  transcriptPath: string;
}

export interface HostConversationDelta {
  sessionId: string;
  transcriptPath: string;
  allTurns: HostConversationTurn[];
  newTurns: HostConversationTurn[];
  nextOffset: number;
  authoritativeText: string;
  debugTranscript: string;
  startedAt?: string;
  lastUserAt?: string;
}

export interface HostConversationProvider {
  discoverSessions(): Promise<HostConversationSession[]>;
  readSessionDelta(sessionId: string): Promise<HostConversationDelta>;
  checkpoint(sessionId: string, offset: number): Promise<void>;
  closeSession(sessionId: string): Promise<void>;
}

export interface PolicyPack {
  version: string;
  name: string;
  promptModuleVersion: string;
  thresholds: {
    uncertainty: number;
    promotion: number;
  };
  laneRules: Record<Lane, string[]>;
  modeRules: Record<ProcessingMode, string[]>;
  reviewRules: {
    highImpactTargets: ProjectionTarget[];
  };
}

export interface PromptModule {
  version: string;
  policyVersion: string;
  templates: Record<string, string>;
}

export interface OperationKey {
  id: string;
  operation: OperationKind;
  command: CommandName;
  contentHash: string;
  targetKey: string;
  createdAt: string;
}

export interface ExtractionEnvelope {
  mode: ProcessingMode;
  recurringThemes: string[];
  tensions: string[];
  goals: string[];
  constraints: string[];
  objects: Array<{
    lane: Lane;
    title: string;
    body: string;
    confidence: number;
    sourceOffsets?: [number, number];
  }>;
}

export interface HostSessionRecord {
  sessionId: string;
  host: HostName;
  transcriptPath: string;
  status: 'open' | 'closed';
  offset: number;
  startedAt?: string;
  lastUserAt?: string;
  updatedAt: string;
  closedAt?: string;
}

export interface BatchReviewQueueItem {
  id: string;
  sessionId: string;
  target: ProjectionTarget;
  objectId: string;
  confidence: number;
  confidenceState: ConfidenceState;
  whyNow: string;
  proposedChange: string;
  diffText: string;
  digestKey: string;
  transcriptPath: string;
  createdAt: string;
  updatedAt: string;
  status: 'pending' | 'digested' | 'applied' | 'skipped';
}

export interface PassiveReflectDecision {
  id: string;
  sessionId: string;
  host: HostName;
  transcriptPath: string;
  contentHash: string;
  gateResult: 'gated_in' | 'gated_out';
  matchedSignals: string[];
  duplicateOfLedger: boolean;
  shouldRunReflect: boolean;
  writePolicy: 'silent_memory' | 'queue_high_impact' | 'skip' | 'quarantine';
  reason: string;
  createdAt: string;
}
