# MVP v0 Report

## Purpose and description

MVP v0 is a runnable foundation of StreamHUD.

It demonstrates that the web application can be opened and used as a base for tournament and broadcast HUD management.

## Deployment or runnable artifact

deployed on the university virtual machine: http://10.93.26.177:5173

## Public video demonstration

Video demonstration: https://drive.google.com/file/d/1gv4yX7IIEk2TOWu084xaIhHBN41aljR9/view?usp=sharing

## Relationship to prototype and MVP v1 stories

MVP v0 supports the technical foundation for the proposed MVP v1 scope:

* US-03 - Game overlay
* US-04 - Design customization
* US-06 - Player profiles
* US-08 - Manual match result entry

MVP v0 does not need to fully implement these stories.

## Current limitations, placeholders, and mocks

* Some data may be mocked.
* Full tournament workflow is not complete.
* Game API integration is not implemented.
* Real-time updates are not fully implemented.
* The overlay is not production-ready yet.

## Local setup instructions

Local setup instructions are available in the root README:

[Root README](../../README.md)

## Smoke-check scenario

### Access instructions

Open the deployment URL or run the project locally using the root README.

### Steps

1. Open the application.
2. Check that the main page loads.
3. Open the tournament/admin page.
4. Open tournament details, match control, or overlay preview.
5. Check that navigation works without a critical error.

### Expected results

* The application opens successfully.
* Main navigation works.
* The MVP v0 interface is accessible.
* No real credentials or private data are exposed.
