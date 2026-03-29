# Known Limitations

- Command differentiation is still CLI-first, not host-native interactive UX
- Merge handling is section-level, not semantic multi-edit merge
- Extraction is heuristic/policy driven, not provider-backed structured inference
- The skill wrapper files are optional helper docs and are not packaged as a standalone public plugin
- Passive v1 assumes OpenClaw can expose stable local transcript/session files
- `qa-skill` is a gate and report generator, not a substitute for real human dogfood
- `dogfood-metrics` summarizes local store state; it is not yet a longitudinal analytics pipeline
- External pilot onboarding, support operations, and retrospective loops still require manual execution
