---
name: quality-requirements
description: Define ISO/IEC 25010 quality requirements and quality requirement tests for a project, following the SWP Process_Requirements format with stable IDs, measurable scenarios, and QRT linkage
source: auto-skill
extracted_at: '2026-06-24T09:10:52.863Z'
---

# Quality Requirements Definition (SWP Course)

## Context

This skill defines quality requirements (QR) and quality requirement tests (QRT) following the SWP Process_Requirements.md format. The format mandates stable IDs, ISO/IEC 25010 sub-characteristics, measurable scenarios in SEI format, rationale, traceability, and linked QRTs.

## Step 1 — Gather reference materials

Fetch or read the two key references before drafting anything:

1. **Quality attributes reference** — e.g., https://github.com/Alexey-Popov/awesome-ai-architect/blob/main/solution-architecture/quality-attributes.md — for ISO/IEC 25010 categories, sub-characteristics, and SEI scenario format
2. **Process_Requirements.md** — for exact required structure, stable ID format (QR-NNN / QRT-NNN), scenario template, and grading criteria. This file may be in the project repo if the user copied it locally, or at the GitLab course repo URL

If a URL returns 404, try the `-raw` URL variant or ask the user to copy the file locally (they may have already done this).

## Step 2 — Explore the project thoroughly

Read and understand:
- **Architecture docs** (`docs/architecture.md`) — components, data flow, external integrations
- **Tech stack** — backend framework, frontend framework, database, WebSocket, CI setup
- **Existing CI** — `.gitlab-ci.yml` or equivalent — know what automated checks already exist
- **Existing tests** — find any pytest, unit tests, integration tests, coverage config
- **User stories** (`docs/user-stories.md`) — understand what the product does for stakeholders
- **Key modules** — identify critical backend routers, services, and frontend components that affect broadcast/real-time behavior

This grounds every QR in real project characteristics rather than generic boilerplate.

## Step 3 — Map project concerns to ISO/IEC 25010 sub-characteristics

For a real-time broadcast/streaming platform like StreamHUD, prioritize these sub-characteristics:

| Project concern | ISO/IEC 25010 sub-characteristic | Example QR focus |
|----------------|--------------------------------|------------------|
| Overlay latency during live broadcast | Time behaviour | Score update → overlay display within X seconds |
| High-frequency data ingestion (GSI) | Resource utilization | Process N payloads/sec without memory overflow |
| Connection stability during broadcast | Availability | Auto-reconnect within X seconds |
| Concurrent writes to same match | Integrity | No data corruption under concurrent updates |
| REST API responsiveness | Time behaviour | API responses within X ms |
| Preventing broken merges | Analysability | Type-check / static analysis gate in CI |
| Core logic verification | Testability | Unit coverage ≥X% on critical modules |

Choose 5–7 quality requirements that cover distinct sub-characteristics and are genuinely important for THIS project's stakeholders. Avoid vague or generic QRs that don't connect to real project risks.

## Step 4 — Write each quality requirement

Follow the exact Process_Requirements template:

```markdown
## QR-NNN: <Descriptive title>

**ISO/IEC 25010 sub-characteristic:** <sub-characteristic name>

**Scenario:** When <source> <stimulus> under <environment>, the <artifact> shall <response> within <response measure>.

**Why this matters:** <Stakeholder-relevant rationale connecting to real product risk>

**Linked quality requirement tests:** [QRT-NNN](quality-requirement-tests.md#qrt-NNN-<slug>)
```

Key rules:
- Stable IDs start at QR-001, sequential, never reused
- Scenario MUST be measurable — no vague terms like "fast", "secure", "reliable"
- Response measure must include concrete numbers (seconds, MB, percentage, ms)
- Rationale must explain why THIS quality matters for THIS product
- Every QR links to at least one QRT

## Step 5 — Write each quality requirement test

Follow the exact Process_Requirements template:

```markdown
## QRT-NNN: <Descriptive title>

**Linked quality requirement:** QR-NNN

**Verification method:** Automated CI check / Automated integration test / Automated load test / Automated coverage check

**Test data, setup, or environment:** <Specific description of what's needed>

**Automated command or CI check:** <Exact pytest command, CI job name, or CLI command>

**Expected measurable result:** <Concrete pass/fail criteria matching the QR scenario measure>

**Evidence link:** ❓ <or actual CI pipeline URL after infrastructure is set up>
```

Key rules:
- QRT IDs start at QRT-001, sequential
- Must be automated (manual evidence does NOT count as QRT per Process_Requirements)
- Unit tests, coverage checks, type checks only count as QRT when they directly verify a measurable QR scenario
- If CI infrastructure doesn't exist yet, mark evidence links as ❓ and list them in a checklist for the user to fill after setup

## Step 6 — Deliver to user

Per user preference (feedback memory), deliver content as text in chat first, then create files only when explicitly requested. Two separate files:

- `docs/quality-requirements.md` — all QRs
- `docs/quality-requirement-tests.md` — all QRTs

After creating files, provide a checklist of:
1. ❓ Evidence links that need filling after CI setup
2. Technical prerequisites (e.g., add pytest to dependencies, extend .gitlab-ci.yml, write test files)
3. Any QRs the user might want to adjust, add, or remove

## Common pitfalls to avoid

- Don't write vague scenarios ("system should be fast") — always include concrete measurable thresholds
- Don't create QRs for sub-characteristics that aren't relevant to the project (e.g., Accessibility for an internal admin tool)
- Don't count manual tests, UATs, or screenshots as QRTs — Process_Requirements explicitly excludes them
- Don't forget traceability: every QR → QRT link must be bidirectional
- Don't skip the "Why this matters" rationale — it's required by Process_Requirements and helps during reviews
- Don't assume CI infrastructure exists — check .gitlab-ci.yml and test files before writing QRT commands
