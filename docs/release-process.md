# Release Process

This process becomes important starting from Assignment 3.

## Versioning

Use Semantic Versioning:

```text
MAJOR.MINOR.PATCH
```

Git tags should be prefixed with `v`.

Examples:

```text
v0.1.0
v0.2.0
v1.0.0
```

## Changelog

Maintain `CHANGELOG.md` in the repository root.

During development, add user-visible changes under:

```text
## [Unreleased]
```

Use categories where applicable:

- `Added`
- `Changed`
- `Deprecated`
- `Removed`
- `Fixed`
- `Security`

## Release checklist

Before creating a release:

- [ ] all included changes are merged into protected `main`;
- [ ] latest `main` pipeline passes;
- [ ] `CHANGELOG.md` is updated;
- [ ] local setup instructions are still valid;
- [ ] public demo data is sanitized;
- [ ] no private recordings, credentials, or confidential materials are included;
- [ ] release description identifies the mapped course MVP milestone when required.

## Creating a release

1. Move included changelog entries from `[Unreleased]` into a dated version section.
2. Commit the changelog update through a merge request.
3. Tag the protected `main` commit.
4. Create a GitLab release from the tag.
5. Add runnable artifact/deployment instructions or a link to public sanitized demo where applicable.

Example tag command:

```bash
git checkout main
git pull
git tag v0.1.0
git push origin v0.1.0
```

Do not move, replace, or delete tags/releases mapped to submitted MVP milestones until the course has been graded.
