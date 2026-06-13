# Repository Workflow

This repository uses a protected-default-branch workflow.

## Default branch

The default branch is `main`.

After the initial repository setup commit, direct pushes to `main` should be disabled. All later changes should go through merge requests.

## Branch naming

For Assignment 2, use short descriptive branch names:

```text
add-login-page
update-readme
fix-score-update
```

Starting from Assignment 3, use issue-linked branch names:

```text
<issue-number>-short-description
```

Example:

```text
42-add-login-form
```

## Standard workflow

```bash
git checkout main
git pull
git checkout -b 42-add-login-form
```

After making changes:

```bash
git add .
git commit -m "Add login form"
git push -u origin 42-add-login-form
```

Then create a merge request in GitLab.

## Merge request rules

Each non-automated change should:

- be made in a separate branch;
- have a focused merge request;
- be reviewed by at least one other team member;
- include testing information;
- link the related issue when applicable;
- avoid secrets, credentials, unnecessary personal data, private recordings, and confidential customer materials.

## GitLab project settings checklist

These settings cannot be fully enforced by files alone and should be checked in GitLab UI.

### Members

- [ ] All team members are added before collaborative work starts.
- [ ] Regular contributors have Developer access.
- [ ] Repository maintainers have Maintainer access.

### Protected branch

Path:

```text
Settings -> Repository -> Protected branches
```

Recommended configuration for `main`:

```text
Allowed to merge: Developers + Maintainers
Allowed to push: No one
```

### Merge request approvals

If the platform/plan supports approvals:

- [ ] require at least one approval;
- [ ] do not allow authors to approve their own merge requests.

If approvals cannot be enforced automatically, another team member must still approve the MR visibly in the MR history before merge.

### Merge method

Starting from Assignment 3:

- [ ] disable squash merging where supported;
- [ ] disable rebase merging where supported;
- [ ] use merge commits.

## Do not rewrite history

Do not rewrite repository history or delete merge requests, reviews, or other assignment evidence until the relevant assignment has been graded.

History rewriting is allowed only for sensitive-data incident response, for example when a credential was accidentally committed.
