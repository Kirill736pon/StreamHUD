# Customer Review Transcript (Sanitized)

**Date:** June 27, 2026  
**Duration:** ~25 minutes  
**Participants:**  
- TECH (Customer)  
- Ruslan Gimazov (Lead Interviewer & Researcher)  
- Abubakr Safarzoda (Developer)  

Recording link and exact timecodes: shared through Moodle only as private instructor-accessible evidence.

---

**TECH:**  
Hello everyone.

**Ruslan Gimazov:**  
Hello. Can you hear us?

**TECH:**  
Yes, hello everyone.

**Abubakr Safarzoda:**  
Hello.

**Ruslan Gimazov:**  
We'll keep this brief — around 20 minutes.

**TECH:**  
We can go through everything we have. That would be good.

**Ruslan Gimazov:**  
For reporting purposes, we need confirmation of the recording and permission to create a transcript.

**TECH:**  
Yes, I confirm.

**Ruslan Gimazov:**  
The basic features worked — tournament bracket, overlay, match management. Overall, the core functionality is stable.

**Ruslan Gimazov:**  
The tournament bracket and overlay are functional. We did encounter some configuration issues during the live event, but the core mechanics are in place.

**TECH:**  
The bracket is working well — no issues there, everything displayed correctly. We lost some match data after a restart, but that was a deployment issue rather than a product problem.

**TECH:**  
Regarding the Dota HUD — there was a connection issue with the GSI integration. The timeline was tight, and the requirements were not fully clear from the start.

**Ruslan Gimazov:**  
Understood.

**TECH:**  
The fixes we discussed previously — those are working. No issues there.

**Ruslan Gimazov:**  
Let's talk about future directions. Where are we heading next?

**TECH:**  
Let me go through the main points. First — what we learned from the event, then what can be added.

**TECH:**  
One challenge is configuration synchronization between OBS servers. We need a way to sync tournament data across multiple machines.

**TECH:**  
The key requirement is to have a single source of truth for tournament data — teams, players, match schedule — that both OBS servers can access.

**TECH:**  
We need to think about how to solve this. Ideally, organizers should be able to enter data once and have it available everywhere.

**TECH:**  
For the next steps, I'm thinking of adding CS2 tournaments as well.

**TECH:**  
The synchronization feature is needed for any esports event — CS2 or Dota. It's a core mechanism.

**TECH:**  
The goal is to reduce manual configuration work. Organizers should be able to manage tournament data without touching OBS settings directly.

**Abubakr Safarzoda:**  
So our next priority is CS2, or continue working on Dota?

**TECH:**  
Let's focus on both. We need to define what the final version looks like.

**Ruslan Gimazov:**  
We're still aligning with the course schedule. But we discussed early on that we wanted to integrate multiple games. Based on the Dota experience, that should become easier.

**TECH:**  
I want to avoid scope creep — we should define clear priorities. From my side, CS2 and Dota are the main focus.

**TECH:**  
Let's focus on Dota and CS2. Based on my conversations, these are the priorities.

**TECH:**  
I'd like to have this tool as a reliable solution — and a team that can maintain it. There's potential here beyond the course.

**TECH:**  
For the next sprint, the main challenges are:
1. Configuration synchronization between OBS servers
2. Organizer access to enter tournament data
3. Team name overlays in Dota
4. In-game statistics for the analyst studio

**TECH:**  
For Dota — add team name overlays on the left and right during matches.

**Ruslan Gimazov:**  
Wasn't that already in the overlay?

**TECH:**  
No, that was added manually. It wasn't in the original HUD.

**TECH:**  
Additionally — in-game statistics. Dota already provides a lot of data (creeps, gold, player efficiency). Between BO3 matches, analysts should be able to review this data in our HUD format.

**Ruslan Gimazov:**  
Understood.

**TECH:**  
So the main priorities:
1. Configuration synchronization
2. Team name overlays
3. In-game statistics for analysts

**Ruslan Gimazov:**  
Okay. We'll have another call next week to discuss this in more detail.

**TECH:**  
Yes. We also need to decide on the development approach — parallel or sequential for CS2 and Dota.

**Ruslan Gimazov:**  
I think we'll finish the current Dota work first and start CS2 in parallel.

**TECH:**  
Understood. If you need a VPS or infrastructure support for configuration sync, let me know.

**TECH:**  
Let's schedule the next call.

**Ruslan Gimazov:**  
We'll coordinate in the chat.

**TECH:**  
I'll ping you on Monday to confirm the time.

**TECH:**  
Thank you everyone.

**Ruslan Gimazov:**  
Thank you. Goodbye.

**Abubakr Safarzoda:**  
Thank you. Goodbye.
