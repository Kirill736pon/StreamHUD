# Sprint Retrospective

## What went well

1. The team delivered a visible Sprint increment with tournament bracket, match management, and HUD functionality that the customer could review.
2. Customer feedback was concrete and actionable. The review clarified which issues are critical for real broadcast use: Dota/GSI connectivity, webcam reliability, and persistent configuration.
3. The team improved quality discipline by adding automated tests, CI evidence, coverage expectations, and quality requirement tests.
4. The Week 4 report now collects public evidence in one place, which makes the assignment easier to inspect and reduces last-minute searching.

## What did not go well

1. Webcam integration was not stable during the customer review, so the most broadcast-specific feature still needs follow-up work.
2. Configuration data was lost after Docker restart, which exposed a reliability gap in the deployment flow.
3. Some evidence was prepared late, making it harder to verify all public and private links before submission.
4. Public and private artifact boundaries need stricter handling, especially for recording links and instructor-only access details.

## What changed compared to the previous Sprint

1. The team moved from feature delivery only toward quality-gated delivery with CI, tests, coverage expectations, QRTs, and Definition of Done updates.
2. Customer feedback was converted into explicit follow-up PBIs instead of staying only in meeting notes.
3. The team started preserving more assignment evidence directly in `reports/week4/` and linking it from the public report.

## Process improvements for the next Sprint

1. Assign one owner for evidence routing before the Sprint Review: public repository links, Moodle-only links, screenshots, and recordings should be checked against the privacy rules before merge.
2. Run deployment restart and smoke-test checks before customer review so operational failures like configuration loss are caught before the meeting.
