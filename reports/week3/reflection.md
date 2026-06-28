# Week 3 Reflection

## Learning points

- **Product Backlog migration and refinement:** Migrating user stories from the Assignment 2 document into the GitLab issue tracker taught us the importance of maintaining a single source of truth. The DEEP principle (Detailed, Emergent, Estimated, Prioritized) became clearer as we refined the backlog. We learned that stories need to be "Detailed Enough" before they can be reliably estimated and assigned to a Sprint. The team also learned that having a clear definition of `Ready` helps reduce ambiguity during Sprint Planning.

- **Estimation and Sprint Planning:** Estimating user stories using story points revealed that some stories were too large or unclear to estimate confidently. We learned that stories need to be split into smaller, more granular PBIs before they can be reliably estimated. The team discovered that collaborative estimation helps surface different perspectives and leads to more accurate estimates. We also learned that the total Sprint size in story points needs to be realistic — overcommitting leads to unfinished work.

- **MVP v1 delivery and customer review:** Presenting the working HUD to the customer and receiving real-time feedback validated our approach. The customer approved the foundation and provided clear direction for the remaining features (webcam integration, bracket overlay, Dota 2 API). This confirmed that early and frequent customer feedback is essential for staying aligned with expectations. We also learned that the customer values working software over comprehensive documentation.

- **Workflow enforcement and traceability:** Using issue-linked branches, MR templates, and required approvals helped maintain code quality and traceability. The team learned that the workflow requires discipline from all members — missed steps (like forgetting to link an issue to an MR) create additional overhead during review. Maintaining `docs/user-stories.md` as the authoritative registry of stable IDs helped us keep track of what was done and what remains.

## Validated assumptions

- **Confirmed:**
    - The HUD as a browser source URL is the correct technical approach for OBS integration.
    - The customer values tournament bracket and match schedule overlays alongside the in-game HUD.
    - OBS NDI is the chosen tool for webcam integration, and the customer will provide webcam URLs.
    - Manual match result entry is sufficient for MVP v1; automatic integration can be deferred.
    - The Dota API can be used for automatic camera switching, and the customer expects this integration.
    - The core MVP v1 stories (US-03, US-04, US-06, US-08, US-01, US-02) were completed and marked `Done`.

- **Rejected:**
    - We initially assumed the customer wanted a full-screen HUD with extensive in-game statistics. During the review, the customer clarified that Dota already provides most stats, and the HUD should focus on tournament-specific overlays (bracket, schedule, webcams).
    - We assumed the tournament date was fixed, but it was moved to June 26, giving us extra days for integration.

- **Partially validated:**
    - The Dota API integration for camera switching is technically feasible, but we need to validate it in a real testing session. The customer noted that in CS2, observer data was only available locally, which raises questions about remote deployment.

## Friction and gaps

- **Webcam integration complexity:** The team is still unsure how the Dota API will provide observer data in a remote setup. The customer mentioned that in CS2, this data was only available locally. This could impact the architectural decision for the HUD deployment. We need to test this during the June 23 session.

- **Resource consumption monitoring:** The team has not yet measured how much CPU/RAM the HUD and backend consume under load. This needs to be tested before the live tournament to avoid performance issues during the broadcast. Related to US-11 and US-12.

- **Remaining stories for future Sprints:** US-05 (Real-time tournament updates) and US-09 (Match schedule) are marked `In Progress`, while US-10 (Match history) is still `To Do`. These need to be addressed in future Sprints. The team should refine these stories and assign them to specific milestones.

- **Review process friction:** The team had some delays in the review process because not all team members were familiar with the MR workflow. This caused some MRs to sit in `Review` status longer than necessary.

## Planned response

1. **Address webcam and API integration in Sprint 4:** The team will focus on US-11 (Webcam integration), US-12 (Dota 2 API integration), and US-13 (Tournament broadcast overlays) during Sprint 4. We will conduct the integration testing session with the customer on June 23 to validate the full chain.

2. **Refine remaining user stories:** US-05, US-09, and US-10 need to be refined and assigned to future Sprints. We will split these stories if necessary and add acceptance criteria.

3. **Improve workflow knowledge:** The team will conduct a short workshop on the MR review process to ensure all members are comfortable with the workflow. This should reduce review delays in future Sprints.

4. **Performance testing:** The team will run stress tests on the university VM to measure resource consumption and ensure the system can handle the live broadcast.
