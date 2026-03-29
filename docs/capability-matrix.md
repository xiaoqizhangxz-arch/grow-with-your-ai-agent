# Capability Matrix

| Surface                                        | Codex                  | Generic AGENTS         |
| ---------------------------------------------- | ---------------------- | ---------------------- |
| Discover `USER.md` / `AGENTS.md` / `MEMORY.md` | Yes                    | Yes                    |
| Discover `IDEAS.md`                            | By config/default path | By config/default path |
| Markdown review rendering                      | Yes                    | Yes                    |
| Plain-text fallback                            | Via CLI output         | Via CLI output         |
| Approved writeback                             | Yes                    | Yes                    |
| Replay fixture diff                            | Yes                    | Yes                    |
| Resume review inspection                       | Yes                    | Yes                    |

Fallback rules:

- Missing host path: typed `missing_path` failure
- Drifted section: typed `conflict` failure
- Blocked idea: no durable write to high-impact surfaces
