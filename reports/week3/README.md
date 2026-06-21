# Week 3 Report - StreamHUD

## Project

**Project name:** StreamHUD

**Short description:**
StreamHUD is a web-based platform for managing local tournaments and preparing broadcast HUD/overlay elements for student sports and esports events.

**License:** [MIT License](../../LICENSE)

## User-story and PBI scope (since Assignment 2)

The user-story scope has evolved since Assignment 2. The original six *Must Have* stories were expanded with additional stories based on customer feedback from the Sprint Review on June 20.

* Historical scope (Assignment 2): [Week 2 user stories](../week2/user-stories.md)
* Current scope: [docs/user-stories.md](../../docs/user-stories.md)
* Product Backlog board/view: [GitLab Issue Board](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/boards)
* Sprint Backlog board/view: [GitLab Issue Board](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/boards)
* Sprint milestone (authoritative for Sprint Goal, dates, and scope): [Sprint 1 Milestone](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/milestones/1#tab-issues)

### Backlog sizes

| Metric | Value |
|--------|-------|
| Total Product Backlog size (Story Points) | 77 |
| Current Sprint size (Story Points) | 32 |

### MVP v1 scope

MVP v1 filtered/grouped view: [GitLab — StreamHUD Issues](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/issues)

The MVP v1 scope consists of the following user stories:

| ID | Short title | MoSCoW | Sprint | Work Status |
|----|-------------|--------|--------|-------------|
| US-03 | Game overlay | Must Have | Sprint 1 | Done |
| US-04 | Design customization | Must Have | Sprint 1 (completed in Sprint 2) | Done |
| US-06 | Player profiles | Must Have | Sprint 1 | Done |
| US-08 | Manual match result entry | Must Have | Sprint 1 | Done |
| US-01 | Tournament tables | Must Have | Sprint 2–3 | Done |
| US-02 | Player and match statistics | Must Have | Sprint 2 | Done |
| US-11 | Webcam integration via OBS NDI | Must Have | Sprint 4 | In Progress |
| US-12 | Dota 2 API integration for camera switching | Must Have | Sprint 4 | In Progress |
| US-13 | Tournament broadcast overlays | Must Have | Sprint 4 | In Progress |

Additional stories completed beyond MVP v1 core scope:

| ID | Short title | MoSCoW | Sprint | Work Status |
|----|-------------|--------|--------|-------------|
| US-09 | Match schedule with date and time | Should Have | Sprint 3 | Done |
| US-05 | Real-time tournament updates | Could Have | Sprint 3 | In Progress |
| US-10 | Match history with pagination | Could Have | Sprint 3 | In Progress |

Removed: US-07 (Audience polls) — *Could Have*, removed from backlog.

## Customer feedback from Assignment 2 addressed in MVP v1

The following customer feedback points from the Week 2 review were addressed:

| Feedback point | Addressed by | Status |
|---------------|-------------|--------|
| HUD overlay must work as a browser source in OBS | US-03, US-04 | ✅ Done |
| Real-time score and timer updates needed | US-08 | ✅ Done |
| Player profiles with names and roles | US-06 | ✅ Done |
| Tournament and team management | US-01, US-02 | ✅ Done |
| Overlay should have transparent background and be resizable | US-04 | ✅ Done |

New feedback from the Week 3 Sprint Review (not yet fully addressed):

| Feedback point | Planned PBI | Status |
|---------------|-------------|--------|
| Tournament bracket / match schedule overlay | US-13 | In Progress (Sprint 4) |
| Webcam integration via OBS NDI URLs | US-11 | In Progress (Sprint 4) |
| Dota 2 API integration for automatic camera switching | US-12 | In Progress (Sprint 4) |

## PBI types, statuses, priorities, and tracking approach

The team uses the following PBI tracking conventions, consistent with the definitions in [Process_Requirements.md](https://gitlab.pg.innopolis.university/swp_26/swp_26/-/blob/main/Process_Requirements.md):

* **PBI types:** User Stories (US-*) and supporting PBIs (implementation tasks, technical tasks). Each User Story may have linked supporting PBIs for implementation, review, and verification.
* **Statuses:** `Active`, `In Progress`, `Done`, `Removed`. Status transitions follow the [Definition of Done](../../docs/definition-of-done.md).
* **Priorities:** MoSCoW (*Must Have*, *Should Have*, *Could Have*, *Won't Have this time*).
* **Sprint milestone usage:** Each Sprint has a GitLab milestone that captures the Sprint Goal, start/end dates, and assigned PBIs. The milestone is the authoritative source for Sprint scope.
* **MVP version tracking:** PBIs are tagged with an MVP version field (MVP v1) to distinguish the course milestone scope from later work.
* **Task decomposition:** User Stories are decomposed into supporting PBIs (issues) with issue-linked branches and merge requests. Each supporting PBI links back to its parent User Story.

## Roadmap direction

* **Current Sprint (Sprint 3, 15.06–21.06):** Completing tournament features (schedule, history, real-time updates) and polishing the core HUD.
* **Next Sprint (Sprint 4, 22.06–28.06):** Finalising Dota 2 HUD integration — webcam support (US-11), Dota 2 API camera switching (US-12), tournament broadcast overlays (US-13). Full integration test with customer on June 23. Final deployment for live tournament on June 26.

Full roadmap: [docs/roadmap.md](../../docs/roadmap.md)

## Verification evidence for completed MVP v1 PBIs

Each completed User Story has verification evidence preserved in its issue history, linked supporting PBIs, and merged merge requests:

| ID | Issue | Verification |
|----|-------|-------------|
| US-03 | [#12](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/issues/12) | Merged MRs and working overlay in OBS |
| US-06 | [#15](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/issues/15) | Merged MRs and player profile UI verified |
| US-08 | [#22](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/issues/22) | Merged MRs and score/timer updates verified |
| US-04 | [#21](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/issues/21) | Merged MRs and customisation demonstrated |
| US-01 | [#24](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/issues/24) | Merged MRs and tournament CRUD verified |
| US-02 | [#7](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/issues/7) | Merged MRs and statistics display verified |
| US-09 | [#25](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/issues/25) | Merged MRs and match schedule verified |

## Current product status

The core MVP v1 HUD functionality is **working and stable**:

* Overlay displays match score and timer in real time
* Players can be added dynamically with names and roles
* Overlay updates in real time via backend API
* OBS integration works (browser source, transparent background, resizable)
* Admin panel allows manual match control (score, timer, player management)
* Tournament and team management are functional

The product has been deployed on a university-provided VM and is accessible via the university network.

## Next steps

1. Full integration test with customer on **June 23** (webcam, Dota 2 API, bracket overlay, stress test)
2. Implement US-11 (webcam URL configuration in admin panel)
3. Implement US-12 (Dota 2 API camera switching)
4. Implement US-13 (tournament bracket and match schedule overlay)
5. Final deployment for live tournament on **June 26**

## Contribution traceability

| Team member | Issues authored | MRs authored | Reviewed |
|-------------|----------------|--------|---------|-----------------|
| Ruslan Gimazov | #26 | #25, #26 | #20 |
| Zakhar Zaitcev | #19, #28, #30, #31, #32 | #19, #28 |
| Abubakr Safarzoda | #21 | #21, #23 | #20, #21 |
| Aidar Alpysov | #20, #22, #23, #24, #25, #27, #29 | #25, #26, #20, #25 |
| Kirill | — | #29 | #29 |


## Links

### SemVer release and changelog

* SemVer release mapped to MVP v1: TBD — v0.1.0 not yet created (see [CHANGELOG.md](../../CHANGELOG.md))
* [CHANGELOG.md](../../CHANGELOG.md)

### Process and planning docs

* Process requirements: [Process_Requirements.md](https://gitlab.pg.innopolis.university/swp_26/swp_26/-/blob/main/Process_Requirements.md)
* [docs/roadmap.md](../../docs/roadmap.md)
* [docs/definition-of-done.md](../../docs/definition-of-done.md)

### Templates

* Issue templates:
  * [User Story](../../.gitlab/issue_templates/User_Story.md)
  * [Other PBI](../../.gitlab/issue_templates/Other_PBI.md)
  * [Bug Report](../../.gitlab/issue_templates/Bug_Report.md)
  * [Course Task](../../.gitlab/issue_templates/Course_Task.md)
* Extended MR template: [default.md](../../.gitlab/merge_request_templates/default.md)

### Reviewed issue-linked PRs/MRs (Week 3)

* [#19](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/19)
* [#20](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/20)
* [#21](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/21)
* [#22](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/22)
* [#23](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/23)
* [#24](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/24)
* [#25](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/25)
* [#26](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/26)
* [#27](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/27)
* [#28](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/28)
* [#29](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/29)
* [#30](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/30)
* [#31](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/31)
* [#32](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/32)

### Deployment and access

* MVP v1 deployment: http://10.93.26.177 (university network)
* Local setup instructions: [Root README.md](../../README.md)

### Public video demonstration

* Public video demonstration (< 2 minutes): [Google Drive](https://drive.google.com/file/d/1Rns9tKmHZXXOSIED7DglBpeaY8hTu9bt/view?usp=sharing)

## Screenshots

![Product Backlog view](Images/Product_backlog_view.jpg)

![Sprint Backlog view](Images/Sprint_backlog_view.jpg)

![Sprint milestone](Images/Sprint_milestone.jfif)

![MVP v1 scope — Product Backlog view](Images/Product_backlog_view.jpg)

![SemVer release] — TBD (v0.1.0 not yet created)

![Delivered MVP v1](Images/Delivered_MVP_v1.jpg)

![Example reviewed issue-linked PR/MR](Images/Example_reviewed_issue-linked_PRMR.png)

## Customer review

* [Customer review transcript](customer-review-transcript.md) — shared through Moodle (private instructor-sharing channel) per customer consent
* [Customer review summary](customer-review-summary.md)

## Weekly analysis

* [Reflection](reflection.md)
* [Sprint Retrospective](retrospective.md)
* [LLM usage report](llm-report.md)
