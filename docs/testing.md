
```markdown
# Testing Strategy

This document describes the automated testing strategy for StreamHUD, including unit tests, integration tests, load tests, and quality requirement tests (QRTs).

For manual smoke checks, see the [MVP v0 demo flow](#mvp-v0-demo-flow) section at the end of this document.

---

## Table of Contents

- [Automated Test Structure](#automated-test-structure)
- [Quality Requirement Tests (QRTs)](#quality-requirement-tests-qrts)
- [Unit Tests](#unit-tests)
- [Integration Tests](#integration-tests)
- [Load and Benchmark Tests](#load-and-benchmark-tests)
- [CI Integration](#ci-integration)
- [Additional QA Check](#additional-qa-check)
- [Manual Smoke Checks (MVP v0)](#manual-smoke-checks-mvp-v0)

---

## Automated Test Structure

Tests are organized into three categories:

| Category | Location | Purpose |
| --- | --- | --- |
| Unit tests | `backend/tests/unit/` | Isolated testing of individual services and components |
| Integration tests | `backend/tests/integration/` | Testing interactions between components (API + WebSocket + database) |
| Load/Benchmark tests | `backend/tests/benchmark/`, `backend/tests/load/` | Performance and throughput verification |

## Quality Requirement Tests (QRTs)

Automated QRTs verify the measurable quality requirements defined in [quality-requirements.md](quality-requirements.md). Each QRT is linked to a specific quality requirement and runs in CI.

| QRT ID | Linked QR | Test File | Metric |
| --- | --- | --- | --- |
| [QRT-001](quality-requirement-tests.md#qrt-001-overlay-update-latency-test) | [QR-001](quality-requirements.md#qr-001-overlay-update-latency) | `tests/integration/test_overlay_latency.py` | ≥95% of updates within 2s |
| [QRT-002](quality-requirement-tests.md#qrt-002-gsi-ingestion-throughput-test) | [QR-002](quality-requirements.md#qr-002-gsi-ingestion-throughput) | `tests/load/test_gsi_throughput.py` | ≥99% payloads accepted |
| [QRT-003](quality-requirement-tests.md#qrt-003-websocket-reconnect-availability-test) | [QR-003](quality-requirements.md#qr-003-websocket-connection-availability) | `tests/integration/test_ws_reconnect.py` | Reconnect within 5s |
| [QRT-004](quality-requirement-tests.md#qrt-004-api-data-integrity-test) | [QR-004](quality-requirements.md#qr-004-api-data-integrity) | `tests/integration/test_data_integrity.py` | No data corruption |
| [QRT-005](quality-requirement-tests.md#qrt-005-backend-api-response-time-test) | [QR-005](quality-requirements.md#qr-005-backend-api-response-time) | `tests/benchmark/test_api_response_time.py` | ≥95% within 500ms |
| [QRT-006](quality-requirement-tests.md#qrt-006-type-check-gate-test) | [QR-006](quality-requirements.md#qr-006-type-check-gate-for-merge-safety) | `.gitlab-ci.yml` (frontend-typecheck) | Type-check passes |
| [QRT-007](quality-requirement-tests.md#qrt-007-critical-module-unit-test-coverage-test) | [QR-007](quality-requirements.md#qr-007-critical-module-unit-test-coverage) | `tests/unit/` + coverage gate | ≥30% module coverage |

## Unit Tests

Unit tests verify isolated product logic without external dependencies.

### Critical Modules

The following critical modules are covered by unit tests:

- **GSI Service** (`app/services/gsi_service.py`): State merging, provider fallback, connection status
- **WebSocket Manager** (`app/ws_manager.py`): Client management, subscriptions, channel broadcasting
- **Score/Timer Router** (`app/routers/score_timer_router.py`): REST API score and timer endpoints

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
  --cov=app.services.gsi_service \
  --cov=app.ws_manager \
  --cov=app.routers.score_timer_router \
  --cov-fail-under=30
```

## Integration Tests

Integration tests verify interactions between product components under realistic conditions.

| Test | Purpose |
| --- | --- |
| `test_overlay_latency.py` | Measures latency between PATCH score and WebSocket event |
| `test_ws_reconnect.py` | Verifies auto-reconnect after disconnect |
| `test_data_integrity.py` | Verifies data consistency under concurrent writes |

### Running Integration Tests

```bash
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8000 &
sleep 3
pytest tests/integration/ -v --tb=short
kill %1 2>/dev/null || true
```

## Load and Benchmark Tests

Load tests verify performance under sustained or burst load.

| Test | Purpose |
| --- | --- |
| `test_gsi_throughput.py` | 600 payloads at 10/sec, verifies ≥99% acceptance |
| `test_api_response_time.py` | 100 requests, verifies ≥95% within 500ms |

### Running Load Tests

```bash
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8000 &
sleep 3
pytest tests/load/ tests/benchmark/ -v --tb=short
kill %1 2>/dev/null || true
```

## CI Integration

All automated tests and QRTs run in GitLab CI on every merge request and protected branch update:

| CI Job | Stage | Purpose |
| --- | --- | --- |
| `frontend-lint` | lint | Static code analysis for frontend |
| `frontend-build` | build | Verifies frontend assets compile successfully |
| `frontend-typecheck` | build | QRT-006: TypeScript type-check gate |
| `backend-pytest` | test | QRT-007: Unit tests with ≥30% coverage gate |
| `backend-integration` | test | QRT-001, QRT-003, QRT-004, QRT-005: Integration, benchmark, and load tests |
| `frontend-dependency-audit` | qa_check | Additional QA: runtime dependency vulnerability audit |
| `lychee` | docs | Markdown link checking across all `.md` files |

CI pipeline: [https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/pipelines](https://gitlab.pg.innopolis.university/a.alpysov/streamhud/-/pipelines)

## Additional QA Check

**Selected QA Check:** Frontend runtime dependency audit

**Objective:** Detect high-severity or critical vulnerabilities in runtime frontend dependencies before merge.

**Why this matters:** StreamHUD is used as a browser-based broadcast control and overlay tool. Vulnerable runtime packages can expose the operator UI, deployed demo, or customer-facing artifact to avoidable security risk.

**Where it runs:** GitLab CI, `frontend-dependency-audit` job in the `qa_check` stage.

**How to run locally:**

```bash
cd frontend
npm ci
npm audit --omit=dev --audit-level=high
```

**Expected result:** The audit exits successfully with no high-severity or critical runtime dependency vulnerabilities.

**Limitations / Deferred work:**

- The audit focuses on runtime frontend dependencies and omits development-only packages.
- Docker build smoke testing is still planned as a future CI enhancement.
- Frontend E2E tests are not yet implemented.

## Manual Smoke Checks (MVP v0)

### Backend smoke check

1. Start the backend:
   ```bash
   cd backend
   uvicorn app.main:app --reload
   ```
2. Open `http://127.0.0.1:8000/docs` to verify the API is running.
3. Send a test PATCH request to verify score updates work.

### Frontend smoke check

1. Start the frontend:
   ```bash
   cd frontend
   npm run dev
   ```
2. Open `http://localhost:5173` and verify the overlay renders.
3. Check the browser console for errors.

---

## Automated Testing and CI/CD Pipeline

The project uses GitLab CI to automatically run quality gates on every commit and Merge Request. The pipeline ensures that the application is linted, builds successfully, passes all tests, and satisfies security audits.

### Pipeline Structure

Our GitLab CI configuration (`.gitlab-ci.yml`) runs the following stages in order:

1. **Lint** — Static code analysis for the frontend.
2. **Build** — Verifies that frontend assets compile successfully (`frontend-build`) and that TypeScript types are correct (`frontend-typecheck`).
3. **Tests** — Runs automated unit tests with coverage gate (`backend-pytest`) and integration/benchmark/load tests (`backend-integration`).
4. **QA Check** — Scans frontend runtime dependencies for known high-severity or critical vulnerabilities (`frontend-dependency-audit`).
5. **Docs** — Checks all Markdown files for broken links using Lychee (`lychee`).

### Running Tests Locally

**Backend Tests and Coverage:**

```bash
cd backend
source venv/bin/activate
pip install -r requirements-dev.txt
pytest --cov=app --cov-report=term-missing
```

**Frontend Lint and Typecheck:**

```bash
cd frontend
npm ci
npm run lint
npx tsc -b --noEmit
```

**Frontend Build:**

```bash
cd frontend
npm ci
npm run build
```
```