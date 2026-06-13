# Public Repository and Data Policy

StreamHUD is a public course repository. Team-created source code and public documentation are licensed under the MIT License unless a specific redistributable item has its own documented license.

## Allowed in the public repository

- Team-created source code
- Public documentation
- Public reports
- Sanitized API examples
- Sanitized demo data
- Setup instructions
- Public interface/API artifacts
- Dependency manifests and lock files

## Not allowed in the public repository

- Real credentials, tokens, API keys, or passwords
- `.env` files with real values
- Raw recordings or private recording links
- Confidential customer materials
- Customer-owned code/assets without explicit redistribution permission
- Third-party assets without compatible public redistribution rights
- Unnecessary personal data
- Large videos, datasets, binaries, or model files in normal Git history

## Customer-owned and third-party materials

Do not commit customer-owned code, datasets, media, trademarks, or other assets unless the customer explicitly permits public redistribution.

Do not commit copied third-party code or assets unless the license allows the intended use and public redistribution.

If redistributable customer-owned or third-party assets are added, document them in `ATTRIBUTION.md`.

## Sensitive-data incident response

If credentials, personal data, confidential information, or other sensitive data are accidentally committed:

1. Revoke or rotate exposed credentials immediately.
2. Temporarily make the repository private if necessary.
3. Notify the TA as soon as possible.
4. Remove sensitive data from current files and Git history.
5. Privately document what was exposed, when it was exposed, and how it was remediated.
