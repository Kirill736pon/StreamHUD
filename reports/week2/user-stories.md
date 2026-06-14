# User Stories and MoSCoW Priorities

## Personas

* **Organizer** - creates tournaments, teams, matches, schedules, and enters match results.
* **Broadcast operator** - prepares and controls the HUD/overlay during the broadcast.
* **Viewer** - watches the broadcast and needs clear match and tournament information.
* **Streamer** - runs or supports the broadcast and may use additional interaction features.

## Initial proposed MVP v1 scope

Selected stable IDs:

* US-03 - Game overlay
* US-04 - Design customization
* US-06 - Player profiles
* US-08 - Manual match result entry

This initial scope focuses on the core HUD workflow: showing match information on the broadcast, preparing player/team data, customizing the overlay, and updating match results manually.

---

## US-01: Tournament tables

**Requirement Status:** Active
**MoSCoW priority:** Must Have

As a organizer,
I want to customize the tournament grid,
so that i can create tournaments tables with different numbers of participants, graphics and game conditions.

### Notes and constraints

The customer said that tournament tables are useful, but for the first test event the team should focus more on the HUD/overlay. Tournament tables may start with a simple manual setup. More advanced formats, such as Swiss system, group stage, playoffs, random seeding, and manual drag-and-drop editing, can be refined later.

---

## US-02: Player and match statistics

**Requirement Status:** Active
**MoSCoW priority:** Must Have

As a user,
I want to archive players and match statistics after they've finished,
so that I can analyze them faster.

### Notes and constraints

The customer moved player and match statistics to Must Have. For MVP v1, the team can start with a small set of statistics. The exact statistics depend on the selected game or sport. For the first version, manually entered or mocked statistics are acceptable if automatic game integration is not ready.

---

## US-03: Game overlay

**Requirement Status:** Active
**MoSCoW priority:** Must Have

As a user,
I want to see an overlay on top of the broadcast,
so that viewers can get basic information about the match.

### Notes and constraints

The customer confirmed that the game overlay is the most important part of the product. For MVP v1, the overlay should show basic match information such as teams, score, timer, and selected player or match data. The overlay should be suitable for broadcast tools such as OBS and should support a transparent background if possible.

---

## US-04: Design customization

**Requirement Status:** Active
**MoSCoW priority:** Must Have

As a user,
I want to customize the match and overlay,
so that different matches can have specific designs in terms of colors, icons, and placement on the screen.

### Notes and constraints

The customer said that design customization is important for the HUD. For MVP v1, customization should stay simple: one template, basic colors, team names, and team logos. Full layout editing, multiple themes, and advanced visual effects can be moved to later versions.

---

## US-05: Real-time tournament updates

**Requirement Status:** Active
**MoSCoW priority:** Could Have

As a viewer,
I want tournament standings and match results to update in real time,
so that I can follow the progress of the tournament without refreshing the page.

### Notes and constraints

The customer explained that real-time behavior is important for the overlay during a live match, but real-time updates for the tournament bracket can be postponed. For MVP v1, it is acceptable if tournament data updates after the organizer saves the result.

---

## US-06: Player profiles

**Requirement Status:** Active
**MoSCoW priority:** Must Have

As a user,
I want to view player profiles with information such as nickname, team, statistics, and achievements,
so that I can learn more about the participants and compare their performance.

### Notes and constraints

The customer said that player profiles are part of the core HUD setup because the overlay is formed from team and player data. For MVP v1, a player profile can include nickname, team, position or role, age if relevant, avatar or placeholder image, and basic statistics.

---

## US-07: Audience polls

**Requirement Status:** Removed
**Previous MoSCoW priority:** Could Have

As a streamer,
I want to create polls during broadcasts,
so that viewers can interact with the tournament and share their opinions.

**Reason:** The customer said that audience polls are not needed for the course MVP. This feature is more related to streaming platform bots and entertainment mechanics than to the core HUD workflow.

### Notes and constraints

This story is preserved because it was a legitimate candidate requirement before being removed. The team may revisit it later as an optional entertainment feature.

---

## US-08: Manual match result entry

**Requirement Status:** Active
**MoSCoW priority:** Must Have

As an organizer,
I want to manually enter match scores and select the winning team,
so that I can update the bracket without needing automatic integration from the game.

### Notes and constraints

The customer confirmed that manual match result entry is required for the first version. This is important because automatic game integration may not be ready or available for every tournament. The organizer should be able to change score, winner, match status, and correct mistakes if needed.

---

## US-09: Match schedule with date and time

**Requirement Status:** Active
**MoSCoW priority:** Should Have

As an organizer,
I want to assign a date and time to each match and display the schedule to viewers,
so that everyone knows when the next match starts.

### Notes and constraints

The customer moved match schedule to Should Have. It is useful, but it is not part of the smallest HUD-focused MVP v1 scope. For the first version, scheduling can be basic and may appear only in the tournament table or overlay if it is easy to implement.

---

## US-10: Match history with pagination

**Requirement Status:** Active
**MoSCoW priority:** Could Have

As a viewer,
I want to see a paginated list of past matches with scores and winners,
so that I can easily browse through tournament history without scrolling forever.

### Notes and constraints

The customer said that match history is useful but can be moved to a later version. For MVP v1, the team can keep only basic completed match data. A full paginated match history can be implemented later after the core HUD workflow is stable.
