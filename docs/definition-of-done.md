# Definition of Done

A PBI may be marked `Done` only when both:
- Its issue-specific acceptance criteria are satisfied
- The team Definition of Done is satisfied

## Minimum Requirements

- [ ] All issue acceptance criteria are satisfied
- [ ] The work is reviewed by another team member
- [ ] For user stories, the linked supporting PBIs provide the required implementation, review, and verification evidence
- [ ] Required tests or checks pass
- [ ] Verification evidence is preserved in the normal workflow artifacts
- [ ] For supporting or implementation PBIs, the issue-linked PR/MR is merged into the protected default branch

## Additional Quality Criteria

- [ ] Code follows project style guide
- [ ] No console errors or warnings
- [ ] Documentation updated if applicable
- [ ] Changelog entry added if user-visible

## Changelog Requirements

- [ ] For every user-visible change, an entry is added to `CHANGELOG.md` under `[Unreleased]` with the appropriate category (Added, Changed, Fixed, etc.)
- [ ] The `CHANGELOG.md` entry is linked to the corresponding issue number
- [ ] If the change is not user-visible, the "Not applicable" checkbox in the MR template must be checked
