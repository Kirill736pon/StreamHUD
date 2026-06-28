# Week 4 Report - StreamHUD

## Project

**Project name:** StreamHUD

**Short description:**
StreamHUD is a web-based platform for managing local tournaments and preparing broadcast HUD/overlay elements for student sports and esports events.

**License:** [MIT License](../../LICENSE)

## 2-4. Product Backlog board and Milestone

The user-story scope has evolved since Assignment 2. The original six *Must Have* stories were expanded with additional stories based on customer feedback from the Sprint Review on June 20.
* Product Backlog board/view (choose Product Backlog board): [GitLab Issue Board](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/boards) 
* Sprint Backlog board/view (choose Current Sprint Backlog board): [GitLab Issue Board](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/boards) 
* Sprint milestone [Sprint 4 Milestone](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/milestones/2#tab-issues)

## 5. Sprint Goal, Dates, and Scope

| Поле | Значение |
|------|----------|
| **Sprint Goal** | Prepare a product version with sufficient functionality for the client to use in a Dota 2 tournament on June 24; prepare the tournament setup and a broadcast overlay displaying the current player, their webcam feed, and match statistics. |
| **Start Date** | 22.06.2026 |
| **End Date** | 28.06.2026 |
| **Scope Summary** | This sprint focuses on Dota 2 integration, automatic webcam switching, tournament broadcast overlays, and completing real-time updates and match history features. |

---

### 6. Backlog sizes

| Metric | Value |
|--------|-------|
| Total Product Backlog size (Story Points) | 108 |
| Current Sprint size (Story Points) | 31 |

## 7. Summary of Delivered Product Changes

- Dota 2 API integration for automatic player/hero switching

- Webcam feed integration via OBS NDI

- Tournament-specific broadcast overlays

- Real-time tournament updates completion

- Match history with pagination completion

### 8-9. Deployment and access

* Sprint 4 deployment: http://10.93.26.177 (university network)
* Local setup instructions: [Root README.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/README.md?ref_type=heads)

## 10. Customer Feedback Response Table

| Feedback Point | Resulting PBI / Issue | Status |
|----------------|-----------------------|--------|
| Tournament bracket is working well | — | ✅ Confirmed |
| Previously requested fixes were implemented correctly | — | ✅ Confirmed |
| Webcam integration failed (400 error connecting to Dota) | PBI-#27: Fix Dota GSI/webcam connection | ❌ Open / In Progress |
| Docker restart caused loss of all configuration settings | PBI-#26: Persistent configuration storage | ❌ Open / In Progress |
| Need team name overlays on left/right during matches | PBI-#28: Dota team name overlays | 📋 Planned |
| Need in-game statistics (creeps, gold, efficiency) for analyst studio | PBI-#29: Dota in-game statistics collection and display | 📋 Planned |
| Allow organizers to enter tournament data without OBS | PBI-#30: Configuration synchronization between OBS servers | 📋 Planned |
| Need configuration sync between multiple OBS servers | PBI-#30: Configuration synchronization between OBS servers | 📋 Planned |

## 11. Explanation of Feedback Not Addressed

The following feedback points were identified during the Sprint Review but will not be addressed in this sprint due to time constraints and priority:

| Feedback | Reason Not Addressed |
|----------|---------------------|
| Dota in-game statistics (creeps, gold, efficiency) | Requires significant design and implementation work. Moved to backlog for future sprint. |
| Configuration synchronization between OBS servers | Infrastructure-level change requiring additional research. Moved to backlog. |
| CS2 integration planning | Out of scope for current project phase. Noted as future opportunity. |

**Critical items that WILL be addressed immediately:**
- Webcam integration (400 error) — must be fixed for the product to work
- Persistent configuration storage — necessary to prevent data loss
- Team name overlays — simple implementation, can be done quickly


## 12. Link to `docs/quality-requirements.md`

[docs/quality-requirements.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/quality-requirements.md)

## 13. Link to `docs/quality-requirement-tests.md`

[docs/quality-requirement-tests.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/quality-requirement-tests.md)

## 14. Link to `docs/testing.md`

[docs/testing.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/testing.md)

## 15. Link to `docs/user-acceptance-tests.md`

[docs/user-acceptance-tests.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/user-acceptance-tests.md)

## 16. Summary of the quality model used and selected ISO/IEC 25010 sub-characteristics

The product quality model is based on ISO/IEC 25010. The following sub-characteristics were selected as critical for the broadcast HUD use case:

| ISO/IEC 25010 Sub-characteristic | Quality Requirement | Description |
|----------------------------------|---------------------|-------------|
| Time behaviour | QR-001, QR-005 | Overlay update latency ≤2s for 95% of updates; API response time ≤500ms for 95% of requests |
| Resource utilization | QR-002 | GSI ingestion of 10 payloads/sec without exceeding 256 MB memory and <1% dropped payloads |
| Availability | QR-003 | WebSocket auto-reconnect within 5 seconds after interruption |
| Integrity | QR-004 | Consistent final state after concurrent writes |
| Analysability | QR-006 | Type-check gate completes within 60 seconds, fails on type errors |
| Testability | QR-007 | Critical modules (GSI service, WebSocket manager, score/timer router) have ≥30% unit test coverage |

Each quality requirement is verified by an automated quality requirement test (QRT-001 to QRT-007) defined in `docs/quality-requirement-tests.md`. The tests are executed in CI pipeline as part of merge request validation.

## 17. Testing status summary, including critical modules and per-module line coverage status

The testing strategy includes unit tests, integration tests, load tests, benchmark tests, and automated quality requirement tests (QRTs). The CI pipeline runs these tests on every commit and merge request to the protected default branch.

**Current status:**
- **Unit tests:** Located in `backend/tests/unit/`. Cover critical modules: GSI service, WebSocket manager, score/timer router, player profiles, and tournament logic.
- **Integration tests:** Located in `backend/tests/integration/`. Verify overlay latency, WebSocket reconnect, data integrity, and API–database interactions.
- **Load/benchmark tests:** Located in `backend/tests/load/` and `backend/tests/benchmark/`. Verify GSI ingestion throughput and API response time under load.
- **Quality requirement tests (QRTs):** Defined in `docs/quality-requirement-tests.md` and implemented as automated tests. Each QRT links to a specific quality requirement (QR-001 to QR-007).
- **Type-check gate:** Runs TypeScript compilation in CI (`npx tsc -b --noEmit`) to enforce type safety in the frontend.

**Coverage status (per QR-007):**
Critical modules are required to have ≥30% line coverage before merge:
- `app/services/gsi_service` — ≥30% (check CI for current value)
- `app/ws_manager` — ≥30% (check CI for current value)
- `app/routers/score_timer_router` — ≥30% (check CI for current value)

The CI pipeline runs all tests and reports coverage. The coverage gate fails the build if any critical module falls below 30%.

## 18. Links to unit tests

[backend/tests/unit/](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/tree/main/backend/tests/unit)

## 19. Links to integration tests

[backend/tests/integration/](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/tree/main/backend/tests/integration)

## 20. Links to automated quality requirement tests

[backend/tests/integration/test_overlay_latency.py](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/backend/tests/integration/test_overlay_latency.py)

[backend/tests/load/test_gsi_throughput.py](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/backend/tests/load/test_gsi_throughput.py)

[backend/tests/integration/test_ws_reconnect.py](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/backend/tests/integration/test_ws_reconnect.py)

[backend/tests/integration/test_data_integrity.py](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/backend/tests/integration/test_data_integrity.py)

[backend/tests/benchmark/test_api_response_time.py](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/backend/tests/benchmark/test_api_response_time.py)

## 21. Link to the CI pipeline

[CI Pipeline](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/pipelines)

## 22. Link to the latest protected-default-branch CI run

[Latest CI Run on main](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/pipelines/latest)

## 23. Branch protection or rules evidence for the protected default branch

**Protected Branch:** `main`

**Rules:**
- Require merge request approvals (1 reviewer)
- Require all threads to be resolved
- Require CI/CD pipeline to pass before merging (if configured)
- Allowed to merge: Developers + Maintainers
- Force push: Disabled

**Screenshot:** ![Branch Protection](images/branch_protection.png)

## 24. Screenshots or report links for linting, coverage, tests, and the additional QA check

| Check | Screenshot |
|-------|------------|
| CI Pipeline | ![CI Pipeline](images/ci_pipeline.png) |
| Coverage Report | ![Coverage Report](images/coverage_report.png) |
| Dependency Audit | ![Dependency Audit](images/dependency_audit.png) |
| Branch Protection | ![Branch Protection](images/branch_protection.png) |

The additional QA check is the frontend runtime dependency audit. It runs in GitLab CI as the `frontend-dependency-audit` job in the `qa_check` stage and executes `npm audit --omit=dev --audit-level=high`.

## 25. Short explanation of how the Assignment 4 tests, CI checks, quality requirement tests, and Definition of Done will continue to govern later project work

The Assignment 4 tests, CI checks, quality requirement tests, and Definition of Done will continue to govern later project work by:

1. **Maintaining CI/CD pipeline** as the gatekeeper for all merges to `main`
2. **Requiring DoD compliance** (AC met, PR reviewed, tests pass, CHANGELOG updated)
3. **Running quality requirement tests** automatically on every commit
4. **Tracking coverage trends** to prevent regression
5. **Enforcing branch protection** rules for all changes (require MR approval, CI passing, threads resolved)

## 26. Link to the SemVer release mapped to the Assignment 4 Sprint increment

[SemVer release v0.2.0](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/releases/v0.2.0)

The release is mapped to the Assignment 4 Sprint increment and must be created from the protected default branch after the final merge.

## 27. Link to `CHANGELOG.md`

[CHANGELOG.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/CHANGELOG.md)

## 28. Public sanitized demo video shorter than two minutes

[Public sanitized demo video](https://drive.google.com/file/d/1gl0ORLghQ6xAtCn4GrfJWpBor3201Eqz/view?usp=sharing)

## 29. Optional link to `reports/week4/presentation.pdf`

[Sanitized public presentation PDF](presentation.pdf)

## 30. Public sanitized UAT results summary

The customer executed or validated three UAT scenarios during the Sprint Review recording. The private recording link and exact recording access details are provided through Moodle only.

| Scenario | Status | Notes |
|----------|--------|-------|
| Tournament bracket display | Pass | Customer confirmed that the bracket displayed correctly |
| Match data entry and overlay update | Partial | Data was lost after Docker restart, so the scenario could not be fully accepted |
| Webcam integration via OBS | Fail | Dota/GSI connection returned a 400 error during review |

## 31. Link to the published customer review transcript

[Sanitized customer review transcript](customer-review-transcript.md)

The private recording link and exact Moodle-only recording access details are not committed to the public repository.

## 32. Link to `reports/week4/customer-review-summary.md`

[reports/week4/customer-review-summary.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/reports/week4/customer-review-summary.md)

## 33. Link to `reports/week4/reflection.md`

[reports/week4/reflection.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/reports/week4/reflection.md)

## 34. Link to `reports/week4/retrospective.md`

[reports/week4/retrospective.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/reports/week4/retrospective.md)

## 35. Link to `reports/week4/llm-report.md`

[reports/week4/llm-report.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/reports/week4/llm-report.md)

## 36. Summary of the current product status

Core HUD functionality, tournament bracket, and match management work. Previously requested fixes are confirmed working. Critical issues remain: webcams don't connect to Dota (400 error), and Docker restart wipes all configuration. These block full tournament readiness.

## 37. Summary of the next steps

Fix Dota GSI/webcam connection and implement persistent config storage as highest priority. Add team name overlays and design statistics collection for analyst studio in the following sprint. CS2 integration can wait.

## 38. Contribution traceability table

| Team member | Issues authored | MRs authored | Reviewed |
|-------------|-----------------|--------------|----------|
| Ruslan Gimazov | #27, #28, #29, #30, #31 | #36 | — |
| Zakhar Zaitcev | #32 | #44, #45, #46 | — |
| Abubakr Safarzoda | #33 | #45 | — |
| Aidar Alpysov | — | #37, #38, #39, #40, #41, #42, #43 | — |
| Kirill Nikonov | No confirmed public Assignment 4 issue evidence before submission | No confirmed public Assignment 4 MR evidence before submission | — |

## 39. Embedded screenshots

| Screenshot | Description |
|------------|-------------|
| ![Branch Protection](images/branch_protection.png) | Branch protection settings |
| ![CI Pipeline](images/ci_pipeline.png) | Latest CI run on default branch |
| ![Coverage Report](images/coverage_report.png) | Coverage report |
| ![Dependency Audit](images/dependency_audit.png) | Dependency audit results |

## 40. Additional links

| Item | Link |
|------|------|
| Product Backlog Board | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/boards](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/boards) |
| Sprint Backlog Board | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/boards?milestone_title=Sprint%204%20-%20Assignment%204](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/boards?milestone_title=Sprint%204%20-%20Assignment%204) |
| Sprint Milestone | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/milestones/2#tab-issues](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/milestones/2#tab-issues) |
| `docs/roadmap.md` | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/roadmap.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/roadmap.md) |
| `docs/definition-of-done.md` | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/definition-of-done.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/definition-of-done.md) |
| `docs/quality-requirements.md` | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/quality-requirements.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/quality-requirements.md) |
| `docs/quality-requirement-tests.md` | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/quality-requirement-tests.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/quality-requirement-tests.md) |
| `docs/testing.md` | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/testing.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/testing.md) |
| `docs/user-acceptance-tests.md` | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/user-acceptance-tests.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/docs/user-acceptance-tests.md) |
| CI Pipeline | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/pipelines](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/pipelines) |
| Latest CI Run | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/pipelines/latest](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/pipelines/latest) |
| SemVer Release | [v0.2.0](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/releases/v0.2.0) |
| `CHANGELOG.md` | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/CHANGELOG.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/CHANGELOG.md) |
| Demo Video | [Public sanitized demo video](https://drive.google.com/file/d/1gl0ORLghQ6xAtCn4GrfJWpBor3201Eqz/view?usp=sharing) |
| Presentation PDF | [reports/week4/presentation.pdf](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/reports/week4/presentation.pdf) |
| Presentation deck | [reports/week4/presentation.pptx](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/reports/week4/presentation.pptx) |
| `reports/week4/reflection.md` | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/reports/week4/reflection.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/reports/week4/reflection.md) |
| `reports/week4/retrospective.md` | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/reports/week4/retrospective.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/reports/week4/retrospective.md) |
| `reports/week4/llm-report.md` | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/reports/week4/llm-report.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/reports/week4/llm-report.md) |
| `reports/week4/customer-review-summary.md` | [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/reports/week4/customer-review-summary.md](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/blob/main/reports/week4/customer-review-summary.md) |
