# Week 2 Report - StreamHUD

## Project

**Project name:** StreamHUD

**Short description:**
StreamHUD is a web-based platform for managing local tournaments and preparing broadcast HUD/overlay elements for student sports and esports events.

**License:** [MIT License](../../LICENSE)

## Assignment 2 artifacts

### User stories and MVP v1 scope

* [User stories and MoSCoW priorities](user-stories.md)

### Product interface prototype

* Interactive prototype: https://www.figma.com/design/hS9ABmiqx4QGof0nSse6vD/Untitled?node-id=177-3069&t=a2OPClEwjPmCfNLj-0
* Prototype screenshot: [Selected prototype](images/prototype.png)

### MVP v0

* [MVP v0 report](mvp-v0-report.md)
* Deployment URL: http://10.93.26.177:5173
* Public video demonstration: https://drive.google.com/file/d/1gv4yX7IIEk2TOWu084xaIhHBN41aljR9/view?usp=sharing
* Local setup instructions: [Root README](../../README.md)

### Repository workflow

* Merge Request template: [Default MR template](../../.gitlab/merge_request_templates/default.md)
* Example reviewed Merge Request: [Merge Request #4](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/merge_requests/4)
* Lychee configuration: [GitLab CI configuration](../../.gitlab-ci.yml)
* Latest successful Lychee pipeline: [add successful pipeline link before submission](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/pipelines/45925)
* Link-check exclusions: No links were excluded.

### Customer review

* [Customer meeting transcript](customer-meeting-transcript.md)
* [Customer meeting notes](customer-meeting-notes.md)
* [Customer meeting summary](customer-meeting-summary.md)

### Weekly analysis and LLM usage

* [Week 2 analysis](analysis.md)
* [LLM usage report](llm-report.md)

## Coverage

The proposed MVP v1 scope is based on the user stories validated during the customer review.

Covered stable IDs:

* US-03 - Game overlay
* US-04 - Design customization
* US-06 - Player profiles
* US-08 - Manual match result entry

The prototype represents the main organizer workflow: creating or selecting a tournament, configuring teams and players, managing match data, and displaying a broadcast overlay.

MVP v0 is a technical foundation and does not need to implement a complete business workflow. It demonstrates that the product can be opened, run, and checked through a repeatable smoke-check scenario.

## Screenshots

![Protected default branch settings](images/protected-branch.png)

![Example reviewed Merge Request](images/reviewed-mr.png)

![Selected prototype](images/prototype.png)

![Deployed MVP v0](images/mvp-v0.png)
