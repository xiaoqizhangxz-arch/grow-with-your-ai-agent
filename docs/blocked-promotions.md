# Blocked Promotions

Idea fragments do not promote automatically.

- If confidence is below the promotion threshold, they stay in `blocked` promotion state
- They can still appear in the review shell
- They do not silently write into durable profile or rules surfaces
- Refresh can revisit them later

Promotion candidates are currently emitted for review, not auto-converted into plans/specs.
