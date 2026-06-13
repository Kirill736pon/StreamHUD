# Link Checking Exclusions

The repository uses Lychee CI to check Markdown links.

Configuration:

```text
.gitlab-ci.yml
.lycheeignore
```

## Excluded links

The exclusions are intentionally narrow.

| Pattern | Reason | Manual verification |
|---------|--------|---------------------|
| `http://localhost.*` | Local development URL. It is not expected to be available in CI. | Checked during local smoke testing. |
| `http://127.0.0.1.*` | Local development URL. It is not expected to be available in CI. | Checked during local smoke testing. |
| `http://10.93.26.177.*` | Demo/network-specific local address. It may not be available in CI. | Checked manually only when the demo environment is active. |
| `https://gitlab.pg.innopolis.university/.*` | University GitLab may require VPN/authentication depending on environment. | Checked manually by team members with access. |
| `git@gitlab.pg.innopolis.university:.*` | SSH clone URL cannot be checked as a normal HTTP link. | Checked manually through Git/SSH access. |

Do not broadly exclude all external links. Add a new exclusion only when there is a clear reason and document it here.
