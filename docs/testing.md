# Testing Strategy

This document describes the automated testing strategy for StreamHUD, including unit tests, integration tests, load tests, and quality requirement tests (QRTs).

For manual smoke checks, see the [MVP v0 demo flow](#mvp-v0-demo-flow) section at the end of this document.

## Automated Test Structure

Tests are organized into three categories:

| Category | Location | Purpose |
|---|---|---|
| Unit tests | `backend/tests/unit/` | Isolated testing of individual services and components |
| Integration tests | `backend/tests/integration/` | Testing interactions between components (API + WebSocket + database) |
| Load/Benchmark tests | `backend/tests/benchmark/`, `backend/tests/load/` | Performance and throughput verification |

## Quality Requirement Tests (QRTs)

Automated QRTs verify the measurable quality requirements defined in [quality-requirements.md](quality-requirements.md). Each QRT is linked to a specific quality requirement and runs in CI.

| QRT ID | Linked QR | Test File | Metric |
|---|---|---|---|
| [QRT-001](quality-requirement-tests.md#qrt-001-overlay-update-latency-test) | [QR-001](quality-requirements.md#qr-001-overlay-update-latency) | `tests/integration/test_overlay_latency.py` | ≥95% of updates within 2s |
| [QRT-002](quality-requirement-tests.md#qrt-002-gsi-ingestion-throughput-test) | [QR-002](quality-requirements.md#qr-002-gsi-ingestion-throughput) | `tests/load/test_gsi_throughput.py` | ≥99% payloads accepted |
| [QRT-003](quality-requirement-tests.md#qrt-003-websocket-reconnect-availability-test) | [QR-003](quality-requirements.md#qr-003-websocket-connection-availability) | `tests/integration/test_ws_reconnect.py` | Reconnect within 5s |
| [QRT-004](quality-requirement-tests.md#qrt-004-api-data-integrity-test) | [QR-004](quality-requirements.md#qr-004-api-data-integrity) | `tests/integration/test_data_integrity.py` | No data corruption |
| [QRT-005](quality-requirement-tests.md#qrt-005-backend-api-response-time-test) | [QR-005](quality-requirements.md#qr-005-backend-api-response-time) | `tests/benchmark/test_api_response_time.py` | ≥95% within 500ms |
| [QRT-006](quality-requirement-tests.md#qrt-006-type-check-gate-test) | [QR-006](quality-requirements.md#qr-006-type-check-gate-for-merge-safety) | `.gitlab-ci.yml` (frontend-typecheck) | Type-check passes |
| [QRT-007](quality-requirement-tests.md#qrt-007-critical-module-unit-coverage-test) | [QR-007](quality-requirements.md#qr-007-critical-module-unit-test-coverage) | `tests/unit/` + coverage gate | ≥30% module coverage |

## Unit Tests

Unit tests verify isolated product logic without external dependencies.

### Critical Modules

The following critical modules are covered by unit tests:

- **GSI Service** (`app/services/gsi_service.py`): State merging, provider fallback, connection status
- **WebSocket Manager** (`app/ws_manager.py`): Client management, subscriptions, channel broadcasting

### Running Unit Tests

```bash
cd backend
pytest tests/unit/ -v --tb=short
```

### Coverage Requirements

Critical modules must achieve at least 30% line coverage:

```bash
cd backend
pytest tests/unit/ \
  --cov=app/services/gsi_service \
  --cov=app/ws_manager \
  --cov=app/routers/score_timer_router \
  --cov-fail-under=30
```

## Integration Tests

Integration tests verify interactions between product components under realistic conditions.

| Test | Purpose |
|---|---|
| `test_overlay_latency.py` | Measures latency between PATCH score and WebSocket event |
| `test_ws_reconnect.py` | Verifies auto-reconnect after disconnect |
| `test_data_integrity.py` | Verifies data consistency under concurrent writes |

### Running Integration Tests

```bash
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8002 &
sleep 3
pytest tests/integration/ -v --tb=short
kill %1 2>/dev/null || true
```

## Load and Benchmark Tests

Load tests verify performance under sustained or burst load.

| Test | Purpose |
|---|---|
| `test_gsi_throughput.py` | 600 payloads at 10/sec, verifies ≥99% acceptance |
| `test_api_response_time.py` | 100 requests, verifies ≥95% within 500ms |

### Running Load Tests

```bash
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8002 &
sleep 3
pytest tests/load/ tests/benchmark/ -v --tb=short
kill %1 2>/dev/null || true
```

## CI Integration

All automated tests and QRTs run in GitLab CI on every merge request and protected branch update:

```yaml
# .gitlab-ci.yml jobs
frontend-typecheck    # QRT-006: TypeScript type-check gate
backend-pytest        # QRT-007: Unit tests with coverage gate
backend-integration   # QRT-001, QRT-003, QRT-004, QRT-005: Integration + benchmark tests
lychee                # Link checking (not counted as additional QA check)
```

CI pipeline: [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/pipelines](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/pipelines)

## Additional QA Check

**Selected QA Check:** Docker build smoke test

**Objective:** Verify that the Docker image builds successfully and the application starts without runtime errors.

**Why this matters:** StreamHUD is deployed via Docker Compose. A broken Docker build blocks deployment and prevents the customer from accessing the product. This check catches dependency issues, missing files, or configuration errors before they reach production.

**Where it runs:** Manual verification before release (can be added to CI as a future enhancement).

**How to run:**

```bash
docker-compose build
docker-compose up -d
docker-compose logs backend
docker-compose logs frontend
```

**Expected result:** Both services start without errors; `GET /api/health` returns `{"status":"ok"}`.

**Limitations / Deferred work:**
- Docker build is not yet automated in CI (planned for future Sprint)
- No automated health-check in CI after container startup
- Frontend E2E tests not yet implemented (planned)

---

## Manual Smoke Checks (MVP v0)

### Backend smoke check

Start backend:

```bash
cd backend
source venv/bin/activate
python -m uvicorn app.main:app --reload --port 8002
```

Open:

```text
http://127.0.0.1:8002/api/health
```

Expected response:

```json
{"status":"ok"}
```

## Frontend smoke check

Start frontend:

```bash
cd frontend
npm run dev
```

Open:

```text
http://localhost:5173/login
```

Use demo credentials:

```text
admin / admin123
```

## MVP v0 demo flow

1. Login as admin.
2. Open tournament list.
3. Open a tournament.
4. Open match list.
5. Open match control.
6. Change the score for one team.
7. Check that UI shows updated score.
8. Open overlay preview.
9. Check that overlay preview displays the same match data.
10. Refresh the page and check that saved backend state is still available where supported.

## API manual check

Use Swagger UI:

```text
http://127.0.0.1:8002/docs
```

Recommended checks:

- `GET /api/health`
- `POST /api/auth/login`
- `GET /api/tournaments`
- `POST /api/tournaments`
- `GET /api/matches`
- `PATCH /api/matches/{match_id}/game/score`
- `GET /api/matches/{match_id}/overlay`

## Merge request testing note

Every merge request should document what was tested. If a change is documentation-only, write that no runtime testing was needed and explain why.

Minimum MR testing format:

```text
Testing performed:
- Frontend: npm run dev, checked login page
- Backend: uvicorn started, /api/health returned {"status":"ok"}
- Manual flow: login -> tournament -> match control -> score update -> overlay preview
```
