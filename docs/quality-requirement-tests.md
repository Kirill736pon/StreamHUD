# Quality Requirement Tests

This document defines the automated quality requirement tests (QRTs) that verify the measurable scenarios defined in [quality-requirements.md](quality-requirements.md).

Each QRT links to a specific quality requirement, describes the verification method, and points to the automated test implementation in the repository.

---

## QRT-001: Overlay update latency test

**Linked quality requirement:** [QR-001](quality-requirements.md#qr-001-overlay-update-latency)

**Verification method:** Automated integration test using WebSocket client + HTTP client.

**Test data, setup, or environment:** Start backend with test database; connect a WebSocket client subscribed to `match:<id>`; send a PATCH score request via HTTP; measure the elapsed time between the HTTP response and the WebSocket `score_updated` event arrival. Repeat 20 times.

**Automated command or CI check:**
```bash
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8000 &
sleep 3
pytest tests/integration/test_overlay_latency.py -v --tb=short
```

**Expected measurable result:** ≥95% of 20 runs deliver the WebSocket event within 2 seconds of the HTTP request.

**Test implementation:** [`backend/tests/integration/test_overlay_latency.py`](../backend/tests/integration/test_overlay_latency.py)

**Evidence link:** ❓ CI pipeline run showing test results (to be added after first successful CI run)

---

## QRT-002: GSI ingestion throughput test

**Linked quality requirement:** [QR-002](quality-requirements.md#qr-002-gsi-ingestion-throughput)

**Verification method:** Automated load test simulating Dota 2 GSI payload stream.

**Test data, setup, or environment:** Start backend with test database; simulate GSI payloads at 10 payloads/second for 60 seconds (600 payloads total, compressed timeframe for CI) using a test script that POSTs to `/api/dota/gsi`; count accepted vs. rejected payloads via response status codes; verify final state availability.

**Automated command or CI check:**
```bash
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8000 &
sleep 3
pytest tests/load/test_gsi_throughput.py -v --tb=short
```

**Expected measurable result:** ≥99% of 600 payloads return HTTP 200; no HTTP 500 errors; merged state available via `/api/dota/gsi/state` after the run.

**Test implementation:** [`backend/tests/load/test_gsi_throughput.py`](../backend/tests/load/test_gsi_throughput.py)

**Evidence link:** ❓ CI pipeline run showing throughput metrics (to be added after first successful CI run)

---

## QRT-003: WebSocket reconnect availability test

**Linked quality requirement:** [QR-003](quality-requirements.md#qr-003-websocket-connection-availability)

**Verification method:** Automated integration test with simulated disconnect.

**Test data, setup, or environment:** Start backend; connect WebSocket client to `/ws` and subscribe to `match:<id>`; force disconnect by closing the socket; reconnect and re-subscribe; measure time from disconnect to successful re-subscription; verify post-reconnect events arrive.

**Automated command or CI check:**
```bash
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8000 &
sleep 3
pytest tests/integration/test_ws_reconnect.py -v --tb=short
```

**Expected measurable result:** Client reconnects and re-subscribes within 5 seconds in ≥95% of 20 test runs; receives at least one `score_updated` event after reconnect.

**Test implementation:** [`backend/tests/integration/test_ws_reconnect.py`](../backend/tests/integration/test_ws_reconnect.py)

**Evidence link:** ❓ CI pipeline run showing reconnect timing (to be added after first successful CI run)

---

## QRT-004: API data integrity test

**Linked quality requirement:** [QR-004](quality-requirements.md#qr-004-api-data-integrity)

**Verification method:** Automated integration test with concurrent writes.

**Test data, setup, or environment:** Start backend with test database; create a match; send 20 concurrent PATCH score requests and 20 concurrent GSI POST payloads for the same match_id simultaneously using `asyncio.gather`; after all requests complete, GET the match state and verify consistency.

**Automated command or CI check:**
```bash
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8000 &
sleep 3
pytest tests/integration/test_data_integrity.py -v --tb=short
```

**Expected measurable result:** Final GET response reflects the last-committed state with no missing fields; no HTTP 500 errors across all concurrent requests; database row for the match has consistent, non-corrupted values.

**Test implementation:** [`backend/tests/integration/test_data_integrity.py`](../backend/tests/integration/test_data_integrity.py)

**Evidence link:** ❓ CI pipeline run showing integrity test results (to be added after first successful CI run)

---

## QRT-005: Backend API response time test

**Linked quality requirement:** [QR-005](quality-requirements.md#qr-005-backend-api-response-time)

**Verification method:** Automated benchmark test measuring REST API response times.

**Test data, setup, or environment:** Start backend with seeded test database; send 100 sequential authenticated API requests (PATCH score, GET match, GET overlay) with mixed endpoints; record per-request response time using `time.perf_counter`.

**Automated command or CI check:**
```bash
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8000 &
sleep 3
pytest tests/benchmark/test_api_response_time.py -v --tb=short
```

**Expected measurable result:** ≥95 out of 100 requests respond within 500 ms; mean response time ≤300 ms.

**Test implementation:** [`backend/tests/benchmark/test_api_response_time.py`](../backend/tests/benchmark/test_api_response_time.py)

**Evidence link:** ❓ CI pipeline run showing response time distribution (to be added after first successful CI run)

---

## QRT-006: Type-check gate test

**Linked quality requirement:** [QR-006](quality-requirements.md#qr-006-type-check-gate-for-merge-safety)

**Verification method:** Automated CI check.

**Test data, setup, or environment:** Standard CI build environment for merge requests and protected default-branch updates.

**Automated command or CI check:**
```bash
cd frontend
npm ci
npx tsc -b --noEmit
```

**Expected measurable result:** The type-check gate completes within 60 seconds and fails when type or interface errors are detected; CI job exits with non-zero code on type errors.

**CI job definition:** [`.gitlab-ci.yml`](../.gitlab-ci.yml) — `frontend-typecheck` job in `build` stage.

**Evidence link:** ❓ Latest protected default-branch CI run showing the tsc job result and duration (to be added after first successful CI run)

---

## QRT-007: Critical module unit-coverage test

**Linked quality requirement:** [QR-007](quality-requirements.md#qr-007-critical-module-unit-test-coverage)

**Verification method:** Automated CI coverage check.

**Test data, setup, or environment:** Standard CI build environment with pytest-cov installed.

**Automated command or CI check:**
```bash
cd backend
pip install -e ".[test]"
pytest tests/unit/ \
  --cov=app.services.gsi_service \
  --cov=app.ws_manager \
  --cov=app.routers.score_timer_router \
  --cov-fail-under=30 \
  -v --tb=short
```

**Expected measurable result:** Each of the three critical modules (GSI service, WebSocket manager, score/timer router) achieves ≥30% line coverage; the coverage gate fails the CI build if any module falls below 30%.

**Test implementations:**
- [`backend/tests/unit/test_gsi_service.py`](../backend/tests/unit/test_gsi_service.py)
- [`backend/tests/unit/test_ws_manager.py`](../backend/tests/unit/test_ws_manager.py)

**CI job definition:** [`.gitlab-ci.yml`](../.gitlab-ci.yml) — `backend-pytest` job in `test` stage.

**Evidence link:** ❓ Latest protected default-branch CI run showing coverage report per module (to be added after first successful CI run)

---

## Evidence type summary

| Evidence type | What it means | Can it count as QRT? |
|---|---|---|
| Quality requirement | Measurable non-functional product requirement with `QR-NNN` ID. | No; it is the requirement being verified. |
| QRT | Automated test or CI check with `QRT-NNN` ID that directly verifies a measurable QR scenario. | Yes. |
| Unit test | Automated test for isolated product logic or a small module. | Only if linked to a measurable QR scenario. |
| Integration test | Automated test for interaction between product components, such as API plus persistence or UI component plus state/API boundary. | Only if linked to a measurable QR scenario. |
| UAT | Customer-executed end-user scenario. | No. |
| Manual evidence | Observation, review, screenshot, or exploratory check. | No. |

---

## Architecture Decision Record Links

> **Note:** After ADRs are created (Assignment 5), each QRT should also link to the relevant architecture decisions that support the tested quality requirement. Update this section once ADRs are available.

| QRT | Related ADR(s) |
|-----|---------------|
| QRT-001 | TBD |
| QRT-002 | TBD |
| QRT-003 | TBD |
| QRT-004 | TBD |
| QRT-005 | TBD |
| QRT-006 | TBD |
| QRT-007 | TBD |