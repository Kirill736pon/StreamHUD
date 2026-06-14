# Customer Meeting Transcript

**Date:** 13 June 2026
**Project:** StreamHUD
**Format:** Online meeting
**Transcript type:** Sanitized English transcript
**Publication:** Approved by the customer

---

00:00:00

**Customer:** The recording is started.

00:00:16

**Team member:** We prepared user stories to clarify what the product is needed for. We would like to review them and get your feedback on what is correct, what should be changed, and what should not be included.

00:00:43

**Team member:** The first user story is about the organizer creating and configuring a tournament bracket. We considered it important for the first MVP.

00:01:05

**Customer:** The tournament bracket can probably be moved to the second stage. Let us first look at what you already have and decide the priorities.

00:01:40

**Customer:** Is the application already deployed somewhere?

00:01:43

**Team member:** Yes, it is deployed on the university virtual machine.

00:02:09

**Team member:** This is the current website. The backend stores login data and tournament data. Here users can create and delete tournaments, create teams, and add team names.

00:02:40

**Team member:** Matches are currently generated automatically. Later we plan to improve this logic. If there are groups, they will appear first, and then the tournament bracket will be shown.

00:03:08

**Team member:** Matches can be managed. Scores and players can be entered. The data is stored in the backend.

00:03:24

**Customer:** So teams can be created and they do not need to be entered again every time?

00:03:30

**Team member:** Yes.

00:03:55

**Team member:** The overlay is not fully launched yet. Currently, the system displays score and statistics.

00:03:59

**Customer:** This is already good. It is good that the score is already available.

00:04:23

**Customer:** The current direction looks good. There may be a possible test event for Dota around the 20th or 21st. For this event, the main task would be to prepare a HUD.

00:05:43

**Customer:** It would be useful to consult someone who understands Dota or esports broadcasts. I can share contacts of people who can explain what should and should not be shown in the HUD.

00:06:21

**Customer:** One of the main things we would like to implement is adding webcams into the HUD. A simple option could be to gather players in Discord or another call tool and capture webcams from there.

00:07:57

**Customer:** More complex options may involve OBS, SRT, WebRTC, or NDI. This needs additional technical research. The main question is how to connect player webcams with the HUD and selected player data.

00:10:34

**Team member:** We will research possible approaches and suggest an option. If needed, we will ask for technical feedback from an expert.

00:10:53

**Customer:** That works.

00:10:56

**Team member:** For the assignment, can you confirm that what we showed is moving in the right direction?

00:11:04

**Customer:** Yes, everything looks good. Please show the overlay again.

00:11:19

**Customer:** I can see the tournaments page with football, season, stage, and dates.

00:11:43

**Team member:** How should switching between players work in Dota? Should we clarify this with an expert?

00:12:14

**Customer:** I can explain how it works in CS. Observers connect to the game server. Their game screen has the HUD overlaid on top. OBS captures the game and the HUD. When the observer switches to another player, the game API sends information about the selected player, and the HUD updates the displayed player information.

00:14:39

**Team member:** Thank you. Please share expert contacts so we can clarify this.

00:14:50

**Customer:** Yes, I can do that.

00:15:02

**Team member:** Should webcams be part of the overlay?

00:15:16

**Customer:** Yes. Usually the webcam is embedded directly into the HUD.

00:16:32

**Customer:** In CS, game data comes from the server into the HUD, and the HUD displays it in the overlay. For Dota, it is better to clarify the exact approach with an expert.

00:17:17

**Team member:** We also need to confirm the user stories and priorities for the assignment.

00:18:39

**Customer:** Let us go through them.

00:18:46

**Customer:** Tournament brackets are not mandatory for the first version. If the goal is to prepare for the upcoming test event, it is better to focus on a stable HUD first. Brackets can be done through a specialized website or added later.

00:19:36

**Customer:** In the future, it would be useful to support different bracket formats, such as Swiss system, groups, and playoffs. Random seeding and manual rearrangement would also be useful.

00:20:42

**Customer:** Showing the bracket as an overlay would be a strong plus.

00:20:42

**Customer:** For match statistics, sports may need goals, assists, cards, shots, and saves. For CS, useful statistics may include opening kills, duels, damage, and similar indicators.

00:25:33

**Customer:** It would be good to collect and show some statistics during the match, not only after it. This gives viewers useful context during the broadcast.

00:26:51

**Customer:** Full seasonal statistics are not required for MVP 1 if they take too much time. For MVP 1, it is enough to have a HUD with some basic statistics that can be used during a tournament.

00:28:17

**Customer:** I confirm that the overlay is required. The exact data depends on what game or sport is being streamed. For sports, teams, score, and timer are enough for the first MVP.

00:29:13

**Customer:** A separate overlay for player cards is needed. A separate overlay for the tournament bracket would also be useful. The OBS overlay should support a transparent background, or alpha channel.

00:30:04

**Customer:** One ready template is enough for MVP 1 if basic customization is available. It would be good to support simple color changes.

00:30:51

**Customer:** Team logos would be very useful in the first version. It would also be good to upload player photos or use default placeholders.

00:31:42

**Customer:** Light and dark themes can be postponed if they take too much time.

00:32:47

**Customer:** Full customization is not the main requirement for MVP 1, but it will be important later because customers may ask for specific HUD changes.

00:34:28

**Customer:** Real-time updates are important for the overlay during a live match. For the tournament bracket, it is acceptable to update data after saving the result.

00:36:55

**Customer:** Player profiles are needed for MVP 1. The basic fields can include first name, last name, nickname, age, and position or role.

00:37:50

**Customer:** It would be good to show player profiles in a separate overlay and also have a simple list of players with avatars.

00:38:57

**Customer:** Audience polls are not needed for MVP 1. They are more related to Twitch or streaming platform bots and entertainment features.

00:41:28

**Customer:** Manual match result entry is required for the first version.

00:41:28

**Customer:** The winner should automatically move forward in the bracket, but the organizer should still be able to manually adjust it if needed.

00:42:19

**Customer:** The organizer should be able to change the score, participant status, and winner if something goes wrong.

00:43:16

**Customer:** Match date and time are not required for MVP 1. They can be shown in the bracket if it is easy to implement.

00:44:48

**Customer:** A physical location is not needed for MVP 1. It can be added in a later version.

00:45:41

**Customer:** Match history is useful, but it can be moved to MVP 2. For MVP 1, score and winner may be enough.

00:48:10

**Customer:** Player and match statistics should be moved to Must Have. Design customization should also be moved higher. Match history can be Could Have.

00:50:25

**Customer:** Audience polls are not needed for the course MVP.

00:50:42

**Customer:** Match schedule should be Should Have. Player profiles are closer to Must Have because they are part of team and HUD setup.

00:52:03

**Customer:** Real-time tournament bracket updates can be Could Have. The main value of the product is the HUD, overlay, statistics, and what the viewer sees during the broadcast.

00:55:54

**Team member:** To confirm, everything we discussed before is correct, and there are no major issues with the prototype shown?

00:56:03

**Customer:** Yes.

00:56:17

**Customer:** Everything I saw looks good. I may need to use the university network or VPN to open the deployed version.

00:59:47

**Customer:** I have no further questions.

01:00:08

**Team member:** Thank you everyone.

01:00:15

**Customer:** Thank you. I will send the recording.
