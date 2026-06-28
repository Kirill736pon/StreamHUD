# Week 4 Reflection

## Learning points

- Responding to customer feedback showed that a working tournament HUD must be reliable under real broadcast conditions, not only functional in a local demo. The tournament bracket and base overlay were accepted, but the Dota GSI/webcam connection and configuration persistence became the main risks.
- Defining and automating quality checks made the team treat latency, reconnect behavior, data integrity, and coverage as maintained product requirements rather than one-time submission evidence.
- CI and testing evidence helped separate confirmed product behavior from assumptions. The team can now point to automated checks for selected quality requirements and keep them as merge gates for later work.
- UAT and Sprint Review made the next product direction clearer: persistent configuration, stable Dota integration, team name overlays, and better statistics support matter more than adding unrelated interface features.
- Preparing release evidence showed that the final submission needs both public artifacts and private Moodle-only evidence. Recording links, credentials, and customer-identifying details must stay out of the public repository.

## Validated assumptions

- The customer still considers StreamHUD useful for tournament broadcast workflows and approved the current implementation as a foundation.
- The tournament bracket and core match-management flow are understandable and useful for the customer.
- The OBS/browser-source overlay approach remains valid for the product.
- The team confirmed that deployment and run instructions must stay current because the customer and TA need access to the increment without relying on local developer context.
- The quality automation work is relevant to the product because broadcast failures are visible immediately during a live event.

## Friction and gaps

- Webcam integration through the Dota/GSI flow failed during customer review with a 400 error, so the feature is not yet reliable enough for live use.
- Docker restart caused loss of configuration data, which creates a high operational risk before real tournament usage.
- Some Week 4 evidence still depends on external artifacts: the public demo video, SemVer release link, final CI run, and Moodle-only private recording/access links.
- The public Week 4 report currently depends on several team-owned files and links that must be completed before submission, especially quality requirement documentation and final release evidence.
- The product needs clearer separation between public sanitized evidence and private instructor-only material.

## Planned response

- Fix the Dota GSI/webcam connection issue as a high-priority backlog item before treating webcam switching as release-ready.
- Implement persistent configuration storage so deployment restarts do not wipe tournament setup data.
- Add team name overlays and plan in-game statistics support for analyst-studio workflows in the next Sprint.
- Keep the Assignment 4 CI checks, QRTs, and Definition of Done as maintained gates for future merge requests.
- Complete the SemVer release, public sanitized demo video, and Moodle PDF after the final protected-default-branch commit is ready.
