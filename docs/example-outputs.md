# Example Outputs

Trust-critical review blocks follow this field order:

1. `state`
2. `decision`
3. `item`
4. `proposed change`
5. `why now`
6. `source or provenance`
7. `confidence/state`
8. `compare` (when present)
9. `user options`
10. `consequence of skipping`

Example:

```text
## candidate_updates :: USER.md
state: success
decision: pending
item: USER.md
proposed change: - I prefer concise collaborators.
why now: This affects how the agent should understand the user on future tasks.
source or provenance: object_123
confidence/state: high
compare: --- before
[empty]
+++ after
...
user options: approve | skip
consequence of skipping: The agent may continue using stale assumptions about the user.
```
