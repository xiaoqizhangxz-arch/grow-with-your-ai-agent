export const migrations = [
  `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS raw_payloads (
    pointer TEXT PRIMARY KEY,
    content_hash TEXT NOT NULL,
    command TEXT NOT NULL,
    source_kind TEXT NOT NULL,
    source_host TEXT NOT NULL,
    raw_text TEXT NOT NULL,
    normalized_text TEXT NOT NULL,
    metadata_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS quarantine_records (
    id TEXT PRIMARY KEY,
    command TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    reason TEXT NOT NULL,
    raw_payload_pointer TEXT NOT NULL,
    status TEXT NOT NULL,
    details_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    source TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    command TEXT NOT NULL,
    policy_version TEXT NOT NULL,
    prompt_version TEXT NOT NULL,
    raw_payload_pointer TEXT NOT NULL,
    payload_json TEXT NOT NULL
  );
  `,
  `
  CREATE UNIQUE INDEX IF NOT EXISTS idx_events_command_hash ON events(command, content_hash, type);
  `,
  `
  CREATE TABLE IF NOT EXISTS operation_keys (
    id TEXT PRIMARY KEY,
    operation TEXT NOT NULL,
    command TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    target_key TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  `
  CREATE UNIQUE INDEX IF NOT EXISTS idx_operation_keys_unique ON operation_keys(operation, command, content_hash, target_key);
  `,
  `
  CREATE TABLE IF NOT EXISTS objects (
    id TEXT PRIMARY KEY,
    identity_key TEXT NOT NULL,
    lane TEXT NOT NULL,
    state TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    summary TEXT NOT NULL,
    tags_json TEXT NOT NULL,
    stability_score REAL NOT NULL,
    freshness_score REAL NOT NULL,
    sensitivity TEXT NOT NULL,
    consent TEXT NOT NULL,
    confidence REAL NOT NULL,
    confidence_state TEXT NOT NULL,
    provenance_json TEXT NOT NULL,
    links_json TEXT NOT NULL,
    supersedes_json TEXT NOT NULL,
    merged_into TEXT,
    last_reviewed_at TEXT,
    last_projected_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  `,
  `
  CREATE INDEX IF NOT EXISTS idx_objects_identity ON objects(identity_key);
  `,
  `
  CREATE TABLE IF NOT EXISTS object_links (
    id TEXT PRIMARY KEY,
    from_object_id TEXT NOT NULL,
    to_object_id TEXT NOT NULL,
    relation TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS object_snapshots (
    id TEXT PRIMARY KEY,
    object_id TEXT NOT NULL,
    command TEXT NOT NULL,
    snapshot_type TEXT NOT NULL,
    snapshot_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS projection_baselines (
    id TEXT PRIMARY KEY,
    target TEXT NOT NULL,
    host_path TEXT NOT NULL,
    object_id TEXT NOT NULL,
    section_key TEXT NOT NULL,
    baseline_content TEXT NOT NULL,
    last_applied_hash TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  `,
  `
  CREATE UNIQUE INDEX IF NOT EXISTS idx_projection_baselines_unique ON projection_baselines(host_path, section_key);
  `,
  `
  CREATE TABLE IF NOT EXISTS trust_ledger (
    id TEXT PRIMARY KEY,
    object_id TEXT NOT NULL,
    target TEXT NOT NULL,
    what_changed TEXT NOT NULL,
    why TEXT NOT NULL,
    approved_by TEXT NOT NULL,
    host_target TEXT NOT NULL,
    revert_pointer TEXT NOT NULL,
    before_content TEXT NOT NULL,
    after_content TEXT NOT NULL,
    baseline_hash TEXT NOT NULL,
    recovery_recipe_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS review_sessions (
    id TEXT PRIMARY KEY,
    command TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    current_stage TEXT NOT NULL,
    status TEXT NOT NULL,
    stage_states_json TEXT NOT NULL,
    decision_states_json TEXT NOT NULL,
    mode TEXT NOT NULL,
    cursor_object_id TEXT,
    resume_cursor_json TEXT,
    object_ids_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS writeback_failures (
    id TEXT PRIMARY KEY,
    target TEXT NOT NULL,
    failure_class TEXT NOT NULL,
    affected_target TEXT NOT NULL,
    recovery_action TEXT NOT NULL,
    retryable INTEGER NOT NULL,
    details_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS policy_runs (
    id TEXT PRIMARY KEY,
    policy_version TEXT NOT NULL,
    prompt_version TEXT NOT NULL,
    command TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    mode TEXT NOT NULL,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS promotion_states (
    id TEXT PRIMARY KEY,
    object_id TEXT NOT NULL,
    status TEXT NOT NULL,
    destination TEXT,
    blocker TEXT,
    next_step TEXT,
    rationale TEXT NOT NULL,
    score REAL NOT NULL,
    command TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  `,
  `
  CREATE UNIQUE INDEX IF NOT EXISTS idx_promotion_states_object ON promotion_states(object_id);
  `,
  `
  CREATE TABLE IF NOT EXISTS replay_results (
    id TEXT PRIMARY KEY,
    fixture_name TEXT NOT NULL,
    policy_version TEXT NOT NULL,
    prompt_version TEXT NOT NULL,
    command TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS stage_cache (
    cache_key TEXT PRIMARY KEY,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS host_sessions (
    session_id TEXT PRIMARY KEY,
    host TEXT NOT NULL,
    transcript_path TEXT NOT NULL,
    status TEXT NOT NULL,
    offset INTEGER NOT NULL,
    started_at TEXT,
    last_user_at TEXT,
    updated_at TEXT NOT NULL,
    closed_at TEXT
  );
  `,
  `
  CREATE TABLE IF NOT EXISTS passive_reflect_decisions (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    host TEXT NOT NULL,
    transcript_path TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    gate_result TEXT NOT NULL,
    matched_signals_json TEXT NOT NULL,
    duplicate_of_ledger INTEGER NOT NULL,
    should_run_reflect INTEGER NOT NULL,
    write_policy TEXT NOT NULL,
    reason TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  `
  CREATE UNIQUE INDEX IF NOT EXISTS idx_passive_reflect_decisions_session ON passive_reflect_decisions(session_id);
  `,
  `
  CREATE TABLE IF NOT EXISTS batch_review_queue (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    target TEXT NOT NULL,
    object_id TEXT NOT NULL,
    confidence REAL NOT NULL,
    confidence_state TEXT NOT NULL,
    why_now TEXT NOT NULL,
    proposed_change TEXT NOT NULL,
    diff_text TEXT NOT NULL,
    digest_key TEXT NOT NULL,
    transcript_path TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  `,
  `
  CREATE INDEX IF NOT EXISTS idx_batch_review_queue_digest ON batch_review_queue(digest_key, status);
  `
] as const;
