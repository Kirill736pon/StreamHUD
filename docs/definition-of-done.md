# Definition of Done

A PBI may be marked `Done` only when both:
- Its issue-specific acceptance criteria are satisfied
- The team Definition of Done is satisfied

## Minimum Requirements
- [ ] All issue acceptance criteria are satisfied
- [ ] The work is reviewed by another team member (different from the implementer)
- [ ] For user stories, the linked supporting PBIs provide the required implementation, review, and verification evidence
- [ ] Required tests or checks pass
- [ ] Verification evidence is preserved in the normal workflow artifacts
- [ ] For supporting or implementation PBIs, the issue-linked PR/MR is merged into the protected default branch

## CI and Quality Gates
- [ ] All required CI checks pass (lint, build, tests, coverage, QRTs, Lychee)
- [ ] Relevant automated tests pass (unit, integration, or QRTs as applicable)
- [ ] Relevant automated quality requirement tests (QRTs) pass
- [ ] Coverage expectations are met for critical modules (≥30% line coverage)
- [ ] CI evidence is preserved in the PR/MR or linked documentation

## Architecture and Documentation (Assignment 5+)
- [ ] Relevant architecture documentation and ADRs are up to date or explicitly documented as not applicable

## Additional Quality Criteria
- [ ] Code follows project style guide
- [ ] No console errors or warnings
- [ ] Documentation updated if applicable
- [ ] Changelog entry added if user-visible

## Changelog Requirements
- [ ] For every user-visible change, an entry is added to `CHANGELOG.md` under `[Unreleased]` with the appropriate category (Added, Changed, Fixed, etc.)
- [ ] The `CHANGELOG.md` entry is linked to the corresponding issue number
- [ ] If the change is not user-visible, the "Not applicable" checkbox in the MR template must be checked

## Testing Evidence
Testing evidence must be preserved in one of the following forms:
- [ ] PR/MR description includes test results or screenshots
- [ ] CI pipeline run link showing passing checks
- [ ] Coverage report link or screenshot
- [ ] Linked documentation with test evidence (e.g., `docs/testing.md`, `docs/quality-requirement-tests.md`)

## Notes
This Definition of Done applies to all PBIs in the Assignment 4 Sprint and later project work. If later project work changes the product stack, architecture, quality requirements, critical modules, or CI configuration, update this Definition of Done and testing evidence according to the shared requirements instead of leaving Assignment 4 gates stale.