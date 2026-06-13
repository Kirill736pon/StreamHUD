# HTTP Examples

These examples assume the backend is running locally on port `8002`.

## Health check

```bash
curl http://127.0.0.1:8002/api/health
```

Expected response:

```json
{"status":"ok"}
```

## Login

```bash
curl -X POST http://127.0.0.1:8002/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

## List tournaments

```bash
curl http://127.0.0.1:8002/api/tournaments
```

## Create tournament

```bash
curl -X POST http://127.0.0.1:8002/api/tournaments \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Spring Cup",
    "team_names": ["Team Alpha", "Team Beta", "Team Gamma", "Team Delta"],
    "sport": "football",
    "season": "Season 2025/2026",
    "stage": "Draft",
    "status": "draft",
    "date_range": "March 2026"
  }'
```

## Get tournament bracket

```bash
curl http://127.0.0.1:8002/api/tournaments/<tournament_id>/bracket
```

## List matches

```bash
curl http://127.0.0.1:8002/api/matches
```

## Create match

```bash
curl -X POST http://127.0.0.1:8002/api/matches \
  -H "Content-Type: application/json" \
  -d '{"home_team":"Team Alpha","away_team":"Team Beta","sport":"football"}'
```

## Update match score

```bash
curl -X PATCH http://127.0.0.1:8002/api/matches/<match_id>/game/score \
  -H "Content-Type: application/json" \
  -d '{"home_score":1,"away_score":0}'
```

## Get overlay data

```bash
curl http://127.0.0.1:8002/api/matches/<match_id>/overlay
```
