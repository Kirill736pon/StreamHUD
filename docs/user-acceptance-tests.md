# User Acceptance Tests

## UAT-01: Organizer sets up tournament and matches

**Status:** Active

**User goal:** As an organizer, I want to create a tournament with teams and matches, so that the broadcast operator can manage the tournament during the live event.

**Preconditions:**
- Organizer is logged in as admin
- Team names are known

**Steps:**
1. Navigate to Tournament List
2. Click "Create Tournament"
3. Enter tournament title (e.g., "Innopolis Dota 2 Cup")
4. Add team names (at least 2 teams)
5. Select sport: "Dota 2"
6. Click "Save"
7. Verify the tournament appears in the list
8. Open the tournament
9. Create at least one match between two teams
10. Verify the match appears in the match list

**Expected results:**
- Tournament is created and displayed in the list
- Match is created and displayed with correct teams
- Match status is "Scheduled"

**Execution history:**

| Date | Executed by | Result | Notes |
|------|-------------|--------|-------|
| 2026-06-26 | Customer | Pass | Tournament and matches created successfully before the broadcast |

---

## UAT-02: Broadcast operator controls match and overlay during live broadcast

**User goal:** As a broadcast operator, I want to control the match score, timer, and overlay during the live broadcast, so that viewers see accurate match information.

**Preconditions:**
- Organizer is logged in as admin
- A match is in progress
- OBS is running with the overlay URL as a Browser Source

**Steps:**
1. Open the match management page
2. Verify the overlay displays:
   - Team names
   - Current score
   - Timer
   - Player names
3. Update the score using "+1" buttons
4. Verify the score updates on the overlay within 2 seconds
5. Start the timer
6. Verify the timer runs on the overlay
7. Add a player to the match
8. Verify the player appears in the overlay

**Expected results:**
- Overlay displays team names, score, timer, and players
- Score updates in real time on the overlay
- Timer runs and displays correctly
- Players can be added and appear on the overlay

**Execution history:**

| Date | Executed by | Result | Notes |
|------|-------------|--------|-------|
| 2026-06-26 | Customer | Partial | Match data entry and overlay update were reviewed, but data loss after Docker restart prevented full acceptance |

---

## UAT-03: Dota 2 player switching updates the HUD and webcam feed

**User goal:** As a broadcast operator, I want the HUD to automatically update when the Dota 2 observer switches players, so that the correct player's name and webcam are displayed during the broadcast.

**Preconditions:**
- Organizer is logged in as admin
- Dota 2 match is running with GSI enabled
- Webcam URLs are configured in the admin panel
- OBS is running with the overlay URL as a Browser Source

**Steps:**
1. Open the match management page
2. Verify the Dota 2 GSI connection status is "Connected"
3. In Dota 2, switch the observer camera to a different player
4. Verify the HUD updates to show the new player's:
   - Name
   - Team
   - Hero
5. Verify the webcam feed switches to the new player's webcam
6. Switch to another player
7. Verify the HUD and webcam update again

**Expected results:**
- Dota 2 GSI connection is established
- HUD updates automatically when observer switches players
- The correct webcam feed appears for the active player
- The HUD displays the correct name, team, and hero

**Execution history:**

| Date | Executed by | Result | Notes |
|------|-------------|--------|-------|
| 2026-06-26 | Customer | Fail | Dota/GSI webcam integration returned a 400 error during the customer review, so automatic player/webcam switching was not accepted |
