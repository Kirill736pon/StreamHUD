# Customer Review Transcript (Sanitized)

**Date:** June 27, 2026  
**Duration:** ~25 minutes  
**Participants:**  
- TECH (Customer)  
- Ruslan Gimazov (Lead Interviewer & Researcher)  
- Abubakr Safarzoda (Developer)  

Recording: https://ithelp.ktalk.ru/recordings/3fXgdLCfl7aYYxZVzqGo

---

**[00:02:47] TECH:**  
Hello everyone.

**[00:02:51] Ruslan Gimazov:**  
Hello. Can you hear us?

**[00:02:54] TECH:**  
Yes, hello everyone.

**[00:02:56] Abubakr Safarzoda:**  
Hello.

**[00:03:01] Ruslan Gimazov:**  
We'll keep this brief — around 20 minutes.

**[00:03:08] TECH:**  
We can go through everything we have. That would be good.

**[00:03:12] Ruslan Gimazov:**  
For reporting purposes, we need confirmation of the recording and permission to create a transcript.

**[00:03:21] TECH:**  
Yes, I confirm.

**[00:03:27] Ruslan Gimazov:**  
The basic features worked — tournament bracket, overlay, match management. Overall, the core functionality is stable.

**[00:05:46] Ruslan Gimazov:**  
The tournament bracket and overlay are functional. We did encounter some configuration issues during the live event, but the core mechanics are in place.

**[00:06:01] TECH:**  
The bracket is working well — no issues there, everything displayed correctly. We lost some match data after a restart, but that was a deployment issue rather than a product problem.

**[00:07:01] TECH:**  
Regarding the Dota HUD — there was a connection issue with the GSI integration. The timeline was tight, and the requirements were not fully clear from the start.

**[00:07:34] Ruslan Gimazov:**  
Understood.

**[00:08:19] TECH:**  
The fixes we discussed previously — those are working. No issues there.

**[00:08:34] Ruslan Gimazov:**  
Let's talk about future directions. Where are we heading next?

**[00:09:55] TECH:**  
Let me go through the main points. First — what we learned from the event, then what can be added.

**[00:10:01] TECH:**  
One challenge is configuration synchronization between OBS servers. We need a way to sync tournament data across multiple machines.

**[00:10:46] TECH:**  
The key requirement is to have a single source of truth for tournament data — teams, players, match schedule — that both OBS servers can access.

**[00:11:42] TECH:**  
We need to think about how to solve this. Ideally, organizers should be able to enter data once and have it available everywhere.

**[00:12:04] TECH:**  
For the next steps, I'm thinking of adding CS2 tournaments as well.

**[00:12:18] TECH:**  
The synchronization feature is needed for any esports event — CS2 or Dota. It's a core mechanism.

**[00:13:27] TECH:**  
The goal is to reduce manual configuration work. Organizers should be able to manage tournament data without touching OBS settings directly.

**[00:14:13] Abubakr Safarzoda:**  
So our next priority is CS2, or continue working on Dota?

**[00:14:29] TECH:**  
Let's focus on both. We need to define what the final version looks like.

**[00:14:43] Ruslan Gimazov:**  
We're still aligning with the course schedule. But we discussed early on that we wanted to integrate multiple games. Based on the Dota experience, that should become easier.

**[00:15:42] TECH:**  
I want to avoid scope creep — we should define clear priorities. From my side, CS2 and Dota are the main focus.

**[00:17:09] TECH:**  
Let's focus on Dota and CS2. Based on my conversations, these are the priorities.

**[00:18:06] TECH:**  
I'd like to have this tool as a reliable solution — and a team that can maintain it. There's potential here beyond the course.

**[00:19:37] TECH:**  
For the next sprint, the main challenges are:
1. Configuration synchronization between OBS servers
2. Organizer access to enter tournament data
3. Team name overlays in Dota
4. In-game statistics for the analyst studio

**[00:20:48] TECH:**  
For Dota — add team name overlays on the left and right during matches.

**[00:21:09] Ruslan Gimazov:**  
Wasn't that already in the overlay?

**[00:21:13] TECH:**  
No, that was added manually. It wasn't in the original HUD.

**[00:21:36] TECH:**  
Additionally — in-game statistics. Dota already provides a lot of data (creeps, gold, player efficiency). Between BO3 matches, analysts should be able to review this data in our HUD format.

**[00:23:18] Ruslan Gimazov:**  
Understood.

**[00:23:44] TECH:**  
So the main priorities:
1. Configuration synchronization
2. Team name overlays
3. In-game statistics for analysts

**[00:24:32] Ruslan Gimazov:**  
Okay. We'll have another call next week to discuss this in more detail.

**[00:24:45] TECH:**  
Yes. We also need to decide on the development approach — parallel or sequential for CS2 and Dota.

**[00:25:41] Ruslan Gimazov:**  
I think we'll finish the current Dota work first and start CS2 in parallel.

**[00:25:47] TECH:**  
Understood. If you need a VPS or infrastructure support for configuration sync, let me know.

**[00:26:38] TECH:**  
Let's schedule the next call.

**[00:26:45] Ruslan Gimazov:**  
We'll coordinate in the chat.

**[00:27:05] TECH:**  
I'll ping you on Monday to confirm the time.

**[00:27:11] TECH:**  
Thank you everyone.

**[00:27:16] Ruslan Gimazov:**  
Thank you. Goodbye.

**[00:27:19] Abubakr Safarzoda:**  
Thank you. Goodbye.