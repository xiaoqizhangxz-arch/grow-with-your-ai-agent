# Privacy and Local Storage

- All durable state stays in the target workspace or its local `.grow-agent-skill/` directory.
- SQLite data is stored at `.grow-agent-skill/skill.db` unless overridden.
- Raw payloads, canonical objects, review sessions, promotion states, replay results, and trust ledger entries remain local.
- No hosted backend is required for bootstrap, reflect, refresh, replay, or review resume.
