# Project Overview

## Product name

StreamHUD

## Problem

Student sports broadcasts often rely on manual overlays, unstable score display, fragmented tournament information, and ad-hoc tools. This makes it difficult for organizers and broadcast operators to run matches consistently during a tournament or season.

## Product idea

StreamHUD is a web platform for managing local student sports tournaments and broadcast overlays. It gives an administrator/operator a single interface for tournament data, matches, scores, timers, player statistics, and overlay preview.

## Target users

- Tournament organizers
- Broadcast operators
- Student sports teams
- Viewers who watch the broadcast

## MVP v0 scope

MVP v0 is a runnable technical foundation. It focuses on the minimum flow needed to demonstrate the product direction:

1. Admin logs in.
2. Admin sees tournaments.
3. Admin opens a tournament and match list.
4. Admin opens match control.
5. Admin changes score/timer data.
6. Backend stores the updated match state.
7. Overlay preview displays match data from backend.

## Current MVP features

- Administrator login
- Tournament list
- Match list
- Match control page
- Score update through backend
- Overlay preview
- Player profile page foundation
- FastAPI backend foundation
- SQLite local storage

## Current limitations

- Authentication is simplified for MVP/demo use.
- Real-time synchronization is not implemented yet.
- SQLite is used for local MVP development.
- Some frontend screens may still use mock/demo data.
- Production deployment and access management are not finalized yet.
