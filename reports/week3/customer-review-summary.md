# Sprint Review Summary

**Date:** June 20, 15:00, 2026
**Participants:**
- Amal TECH1 (Customer)
- Andrey Kharashavin (Customer)
- Ruslan Gimazov (Researcher & Designer)
- Zakhar Zaitcev (Developer)
- Abubakr Safarzoda (Developer)

**Artifacts demonstrated:**
- Current HUD (Overlay) for Dota 2
- Match management interface (score, timer, player list)
- OBS integration via browser source URL
- Admin panel for match control

## Scope reviewed

The following MVP v1 features were demonstrated and discussed:

1. **HUD/Overlay** — working browser-source overlay with transparent background, score display, timer, and player slots
2. **Match control** — real-time score updates, timer start/pause/reset
3. **Player management** — adding players to the overlay with names and roles
4. **OBS integration** — overlay accessible via URL for broadcast use

## Implemented increment

The team demonstrated a functional HUD that can be embedded in OBS as a browser source. Key implemented features:

- Overlay displays match score and timer
- Players can be added dynamically with roles
- Overlay updates in real time
- OBS integration works (resizable, transparent background)
- Admin panel allows manual match control

## Customer feedback

**Positive feedback:**
- The customer approved the proposed HUD design concept
- The overlay mechanics (URL-based integration) were confirmed as correct
- Additional graphics (tournament banners, match schedule overlays) were well received
- The customer confirmed that the approach aligns with their expectations for Dota 2 broadcasts

**Improvement requests:**
1. Add tournament bracket / match schedule overlay for Dota 2
2. Integrate webcams via OBS with individual URLs for each player/team
3. Connect Dota 2 API for automatic camera switching when observing players

**Clarifications:**
- The customer confirmed they will provide webcam URLs from OBS NDI
- HUD should accept webcam URLs via admin panel configuration
- The team should test Dota 2 API integration to automatically switch player cameras

## Approvals

**Status:** ✅ Approved with conditions

The customer approved the current HUD implementation as a foundation. Additional features (bracket overlay, webcam integration, Dota 2 API) are required for full MVP v1 completion and will be implemented before the tournament date (June 24).

## Requested changes

| Item | Priority | Status |
|------|----------|--------|
| Implement webcam URL configuration in admin panel | High | To Do |
| Test Dota 2 API integration for camera switching | High | To Do |

## Action points

1. Conduct full testing session with customer on **June 23**:
   - Test webcam integration via OBS NDI
   - Test Dota 2 API camera switching
   - Review bracket and match schedule overlays
   - Stress-test resource consumption
2. **June 24 (tournament date):** Deploy final version for live use

## Links

- Transcript: streamhud\reports\week3\customer-review-transcript.md
- Recording: https://ithelp.ktalk.ru/recordings/1y2JLTG64oNWpaviGRN2