# Internal Release Channel

Use a pinned internal release for dogfood and pilot-readiness work.

## Required fields

- repo commit or branch pin
- known-good `policyVersion`
- known-good `promptVersion`
- starter workspace snapshot path
- active known limitations

## Release rule

- no dogfood or pilot run should use an unpinned local state
- record the commit/branch and policy version in every retrospective or incident report
