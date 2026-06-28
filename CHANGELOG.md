# Changelog

All user-visible changes should be documented in this file.

The project follows Semantic Versioning for releases starting from Assignment 3. Keep new entries under `[Unreleased]` during development. When a release is created, move included entries into a dated version section.

## [Unreleased]

No unreleased user-visible changes yet.

## [0.2.0] - 2026-06-28

Assignment 4 Sprint increment focused on Dota 2 broadcast support, release evidence, quality automation, and customer feedback follow-up.

### Added

- Added Dota 2 API/GSI integration work for automatic player and hero switching.
- Added webcam feed integration flow for OBS/NDI-based broadcast setup.
- Added tournament-specific broadcast overlays for the Week 4 tournament workflow.
- Added automated quality requirement tests for overlay latency, GSI throughput, WebSocket reconnect behavior, data integrity, API response time, frontend type checking, and critical-module coverage expectations.
- Added CI evidence for tests, coverage, dependency audit, and protected default-branch checks.
- Added Week 4 public report files for Sprint Review evidence, reflection, retrospective, LLM usage, and assignment evidence indexing.

### Changed

- Completed real-time tournament update work for the current Sprint scope.
- Completed match history with pagination for tournament operations.
- Updated public report evidence to separate public sanitized artifacts from Moodle-only private recording links.
- Updated testing and Definition of Done expectations to keep Assignment 4 quality gates active for later project work.

### Known issues

- Webcam/Dota connection still needs follow-up after a 400 error observed during customer review.
- Configuration persistence still needs follow-up because Docker restart can wipe setup data.
- Team name overlays and Dota in-game statistics are planned follow-up work.

## [0.1.0] - 2026-06-21

MVP v1 release mapped to the Assignment 3 increment.

### Added

- Added working HUD overlay suitable for use as an OBS browser source.
- Added transparent and resizable overlay behavior for broadcast use.
- Added manual match control for score, timer, match status, and player information.
- Added player profiles with names and roles.
- Added tournament and team management functionality.
- Added player and match statistics display.
- Added match schedule with date and time.
- Added deployed MVP v1 evidence and public video demonstration.

### Changed

- Expanded the product backlog based on customer feedback from the Week 3 Sprint Review.
- Updated roadmap direction toward webcam integration, Dota 2 camera switching, and tournament broadcast overlays.
- Updated repository workflow evidence with issue-linked merge requests and reviewed MR examples.

## [0.0.1] - 2026-06-14

Initial MVP v0 and repository foundation created before SemVer release evidence became mandatory.

### Added

- Added initial StreamHUD web application foundation.
- Added interactive product prototype and MVP v0 report.
- Added repository documentation for setup, architecture, API overview, workflow, testing, deployment, link checking, and public repository rules.
- Added GitLab issue templates and merge request template.
- Added Lychee link-checking CI configuration.
- Added public repository policy, deployment notes, and basic setup instructions.

### Changed

- Updated environment examples and repository ignore rules.

### Fixed

- Removed generated Vite cache from the repository archive.
