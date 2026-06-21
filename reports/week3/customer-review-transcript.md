# Customer Review Transcript (Sanitized)

**Date:** June 20, 15:00, 2026  
**Duration:** ~40 minutes  
**Participants:**  
- Amal TECH1 (Customer)  
- Andrey Kharashavin (Customer)  
- Ruslan Gimazov (Researcher & Designer)  
- Zakhar Zaitcev (Developer)  
- Abubakr Safarzoda (Developer)  

**Recording:** https://ithelp.ktalk.ru/recordings/1y2JLTG64oNWpaviGRN2

---

**[00:02:32] Amal TECH1:**  
Let me start with an update. The tournament has been moved to June 26. This gives the team extra days to finalize the implementation. We would still like to have a testable version by June 20 so we can verify the critical functionality before the live broadcast.

**[00:03:25] Amal TECH1:**  
That's all from my side. Let's move to the technical review. Please go ahead with the HUD demonstration.

**[00:03:31] Zakhar Zaitcev:**  
We'll begin with a live demo of the current HUD implementation. I'll show the overlay integrated with OBS, then demonstrate the admin panel controls. The overlay is served as a browser source via a dedicated URL.

**[00:05:03] Amal TECH1:**  
Could you share the OBS window directly? That would help us follow the setup more clearly.

**[00:05:19] Zakhar Zaitcev:**  
Sure. The HUD is rendered as a browser source. I'll add a background image and adjust the layout so the score, timer, and webcam slots are clearly visible.

**[00:06:47] Zakhar Zaitcev:**  
Here is the current overlay. The score and timer are functional. The lower section is reserved for webcam feeds. The URL is stable and can be embedded directly into OBS.

**[00:07:17] Ruslan Gimazov:**  
After reviewing several Dota 2 tournament broadcasts, we noticed that most overlays are minimal — typically only webcams, a scoreboard, and a banner. The game itself already provides the majority of in-game statistics. Our HUD is designed to complement the game UI without duplicating information.

**[00:09:28] Amal TECH1:**  
I agree. The built-in Dota UI already covers player stats, items, and net worth. The additional overlay should focus on tournament-specific data — bracket, match schedule, team branding, and webcam feeds.

**[00:13:13] Amal TECH1:**  
For the Dota HUD, I propose we include a tournament bracket overlay, a match schedule panel, and webcam integration via URL. Can the HUD read Dota's API to detect which player is currently being observed?

**[00:13:47] Ruslan Gimazov:**  
Yes, that's the approach we've been planning. The API provides observer data, and we can map it to the appropriate webcam feed. We've already started prototyping the integration.

**[00:15:02] Ruslan Gimazov:**  
I also prepared additional overlay templates for the pre-match and intermission segments — match schedule panels, caster studio overlays, and sponsor placeholders. They can be adapted to the tournament's branding requirements.

**[00:15:57] Amal TECH1:**  
Those look excellent. Having those overlays ready would add significant production value. We can populate them with tournament and sponsor data from our side.

**[00:17:29] Amal TECH1:**  
Now regarding webcams — we plan to use OBS NDI. It generates individual URLs for each webcam feed. Your HUD and admin panel need to support inserting these URLs.

**[00:19:34] Zakhar Zaitcev:**  
To confirm: OBS NDI → webcam URLs → admin panel → HUD. We'll implement URL fields in the admin panel so organizers can assign webcam feeds to players or teams.

**[00:22:08] Amal TECH1:**  
Exactly. Let's schedule a dedicated test session to validate the full chain — webcams, API, and HUD — before the live event.

**[00:23:02] Amal TECH1:**  
Let's plan a full integration test for Tuesday evening. We'll connect webcams, validate the Dota API, and verify that the HUD updates correctly during a simulated match.

**[00:27:49] Amal TECH1:**  
Is this HUD currently tailored for Dota, or is it a generic template?

**[00:27:53] Zakhar Zaitcev:**  
It's a template, but it's designed to be adapted for Dota. The core mechanics — real-time score updates, timer, and player addition — are already functional. The layout can be adjusted easily.

**[00:28:19] Amal TECH1:**  
Good. The mechanics are the most important part. For Dota, we'll remove the upper panel and keep the camera + player name on the left. Once we connect the API, the HUD will be production-ready.

**[00:29:52] Amal TECH1:**  
Testing plan confirmed: Tuesday evening, after 6 PM. We'll set up OBS NDI links, share webcams, apply the additional graphics, and run a live test. If time allows, we can also discuss the CS2 HUD.

**[00:31:31] Amal TECH1:**  
One more thing — is the deployment currently local, or do you have a hosted version?

**[00:31:48] Zakhar Zaitcev:**  
Both. The demo is running locally, but we also have a working deployment on a university-provided virtual machine. It's accessible via the university network.

**[00:32:05] Amal TECH1:**  
Good. We'll test remote access during Tuesday's session. I'll also run a stress test to confirm resource consumption is within acceptable limits.

**[00:34:35] Andrey Kharashavin:**  
One question about camera switching — if the observer is on a different machine, how will the HUD know which player is being observed?

**[00:34:57] Ruslan Gimazov:**  
We plan to use the Dota API to detect the currently observed player. The HUD will then display the corresponding webcam URL. This approach has been validated in similar implementations.

**[00:35:43] Andrey Kharashavin:**  
In our previous work with CS2, the observer data was only available locally. We used a trigger mechanism in OBS to switch webcams. A similar architecture could work here.

**[00:36:40] Amal TECH1:**  
That's a valid fallback. I'd prefer to keep the HUD URL-based and stateless. If the API integration works, it will be cleaner. We'll test both approaches on Tuesday and choose the more reliable one.

**[00:38:21] Amal TECH1:**  
To summarise: finalise the bracket overlay, complete the webcam URL integration, and validate the Dota API integration. The test session on Tuesday will confirm everything is working before the live tournament.

**[00:40:28] Ruslan Gimazov:**  
One final formal question — do we have permission to create a sanitised transcript from this recording for our course submission?

**[00:40:39] Amal TECH1:**  
Yes, confirmed.

**[00:40:47] Ruslan Gimazov:**  
Thank you. We'll proceed with the updates and testing as discussed. Results will be shared after Tuesday's session.