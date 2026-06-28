# Sprint Review Summary

**Date:** June 27, 2026
**Duration:** ~25 minutes
**Participants:**
- TECH (Customer)
- Ruslan Gimazov (Lead Interviewer & Researcher)
- Abubakr Safarzoda (Developer)

**Sprint Goal:** Stabilize the HUD overlay, improve webcam integration, and address customer feedback from the previous sprint.

---

## Delivered Increment

The team demonstrated the following implemented features:

1. **Tournament bracket** — fully functional, displaying correctly.
2. **Match management** — basic controls working.
3. **HUD overlay** — core functionality present, but webcam integration failed during the live event.
4. **Fix for previously requested changes** — the fixes discussed with Abubakr are working.

---

## UAT Results

| Scenario | Status | Notes |
|----------|--------|-------|
| Tournament bracket display | ✅ Pass | Customer confirmed it works correctly |
| Match data entry and overlay update | ⚠️ Partial | Lost data after Docker restart; could not fully test |
| Webcam integration via OBS | ❌ Fail | Could not connect to Dota; 400 error |

---

## Customer Feedback

**Positive:**
- Tournament bracket is working well
- The fixes requested in the previous meeting were implemented correctly
- The team responded well to the tight timeline

**Critical Issues:**
- Webcams did not connect to Dota (400 error)
- Docker restart caused loss of all configuration settings
- Dota API/GSI connection failed during the event

**Feature Requests for Next Sprint:**
1. **Configuration synchronization** — ability to sync tournament data between multiple OBS servers
2. **Team name overlays** — display team names on left/right during matches
3. **In-game statistics** — collect and display all Dota stats (creeps, gold, efficiency) for the analyst studio between matches
4. **Organizer access** — allow organizers to enter tournament data without going through OBS

---

## Approvals

**Status:** ✅ Approved with conditions

The customer approved the current implementation as a foundation, but identified critical issues (webcam integration, Docker configuration loss) that must be resolved. The customer expressed interest in continuing the project beyond the course.

---

## Risks and Gaps

| Risk | Severity | Mitigation |
|------|----------|------------|
| Webcam connection to Dota failing | High | Investigate GSI configuration and Docker networking |
| Configuration loss on restart | High | Implement persistent configuration storage |
| Team name overlays missing | Medium | Add to HUD for next sprint |
| Statistics aggregation not implemented | Medium | Design statistics collection pipeline |

---

## Requested Changes and Action Points

| Action | Priority |
|--------|----------|
| Fix Dota GSI/webcam connection | High |
| Implement persistent configuration storage | High |
| Add team name overlays to Dota HUD | Medium |
| Design statistics collection for analyst studio | Medium |
| Plan CS2 integration | Low |

---

## Resulting Product Backlog Updates

New or updated PBIs identified from this review:

| PBI | Description | Priority |
|-----|-------------|----------|
| PBI-XXX | Configuration synchronization between multiple OBS servers | Must Have |
| PBI-XXX | Dota team name overlays | Should Have |
| PBI-XXX | Dota in-game statistics collection and display | Should Have |
| PBI-XXX | Persistent configuration storage | Must Have |
| PBI-XXX | CS2 integration planning | Could Have |

---

## Links

- Transcript: `reports/week4/customer-review-transcript.md`
- Recording: shared through Moodle only as private instructor-accessible evidence.
