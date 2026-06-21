---
name: weekly-report
description: Create weekly Sprint/assignment report READMEs by reading the previous-week format as a template, auto-filling from local repo files, and explicitly listing missing items for the user. User prefers starting with an empty placeholder file and filling incrementally.
source: auto-skill
extracted_at: '2026-06-21T18:53:59.761Z'
---

## Procedure

1. **Read the previous week's README as a template.**
   - Locate `reports/week(N-1)/README.md` and note its section structure, heading style, link format, and screenshot embedding pattern.
   - This is the authoritative format reference — follow it closely.

2. **Read all source files in the current week's folder.**
   - `reports/week(N)/` — transcripts, summaries, retrospectives, reflections, LLM reports, images.
   - Absorb their content so you can summarize accurately without duplicating full text.

3. **Read all project docs that the report references.**
   - `docs/user-stories.md` — current PBI scope, priorities, statuses, sprint assignments.
   - `docs/roadmap.md` — sprint goals, planned items, dates.
   - `docs/definition-of-done.md` — DoD criteria (referenced in PBI tracking section).
   - `docs/release-process.md` — SemVer and changelog conventions.
   - `docs/repository-workflow.md` — branch naming, MR rules (referenced in workflow section).
   - `docs/deployment.md` — deployment URLs and instructions.
   - `CHANGELOG.md` — current release status and unreleased entries.
   - Root `README.md` — local setup instructions, project status description.
   - `.gitlab/issue_templates/` and `.gitlab/merge_request_templates/` — template links.
   - Root `LICENSE` — for project header.

4. **Fill every section you can from local files.**
   - Use real data: user story IDs, statuses, sprint assignments, MoSCoW priorities from `docs/user-stories.md`.
   - Summarize customer feedback points and map them to specific PBIs.
   - Embed screenshots that already exist in `reports/week(N)/Images/`.
   - Link to docs using relative paths from the report folder (e.g. `../../docs/...`).

5. **Mark everything you cannot fill with ❓ and a brief description.**
   - GitLab UI links (boards, milestones, MRs, releases) — the repo doesn't store these.
   - Numerical aggregates (Story Points totals) — require manual calculation or GitLab API.
   - Screenshots not yet captured (MVP v1 view, SemVer release, delivered product).
   - External resources (video demo links, deployment URLs, Process_Requirements.md if not in repo).
   - Traceability tables (per-member issue/MR/review mapping).

6. **Return a categorized numbered list of missing items to the user.**
   - Group by type: GitLab links → numerical data → screenshots → videos → deployment → traceability.
   - This lets the user respond in batches and makes it easy to fill in incrementally.

7. **When the user supplies missing items, update the README incrementally.**
   - Use the `edit` tool to replace specific ❓ markers with the provided data.
   - Do not rewrite the entire file for each update.

## Why

Weekly reports must follow a consistent format across assignments. The previous week's README is the best template. Much of the content can be auto-filled from local project files, but GitLab-specific links, screenshots, and team traceability always require user input. Marking gaps explicitly (❓) and listing them prevents ambiguity about what's missing and avoids the user having to scan the whole file to find placeholders.

## How to apply

Whenever the user asks for a weekly/assignment report README:
- **If the user says "create an empty file first" or similar, create a blank placeholder file before filling it.** Don't immediately write the full content — the user wants to review the structure or send content specifications separately.
- Start from the template (previous week), not from scratch.
- Fill aggressively from local files — don't leave sections empty that could be populated.
- Mark unfillable items clearly with ❓ and a brief description, then give the user an actionable numbered list of all missing items.
- **When the user sends data, update incrementally using the `edit` tool** — replace specific ❓ markers, not rewrite the entire file.
- **When the user asks "what's left?", re-list only the remaining ❓ items** as a concise numbered list. Don't re-list already-filled items.
- **Don't guess or auto-fill external data** (GitLab links, deployment URLs, team traceability). Always mark with ❓ and ask.
- **Explain where missing data comes from** when the user asks (e.g., "GitLab → Deployments → Releases" for SemVer release, "Moodle course page" for Process_Requirements.md).
- **When the user asks about an item they don't understand (e.g., "where do I find X?"), explain what it is and where to get it in plain language.** Don't assume they know GitLab UI paths — describe them step by step.
- **For SemVer release screenshots:** If the release hasn't been created yet (CHANGELOG shows TBD), don't push the user to create it — mark as TBD and offer to skip. The user may prefer to defer releases.
- **For contribution traceability tables:** Ask the user for MR assignee/reviewer mapping in a compact format (e.g., "MR # → assignee → reviewer"). Build the table from that data, aggregating per team member.
- **For screenshots:** Always check what already exists in `reports/week(N)/Images/` before asking for new ones. The user may already have a relevant screenshot (e.g., Product_backlog_view.jpg can double as MVP v1 scope screenshot).
- **Process_Requirements.md is an external course document** (on Moodle or a course GitLab repo), not in the project repo. Link to the external source; don't try to find it locally.
- **Let the user commit and push themselves** when they say "I'll push myself." Don't force-push or auto-commit after they express that preference.
- **Keep all report content in English** — even if the conversation is in Russian, the report files should be English (matching the previous-week template language).
