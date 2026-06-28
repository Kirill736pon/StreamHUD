# Quality Requirements

## QR-001: Overlay update latency

**ISO/IEC 25010 sub-characteristic:** Time behaviour

**Scenario:** When a broadcast operator updates a match score under normal production-like load (≤5 concurrent WebSocket clients), the overlay preview shall reflect the updated score within 2 seconds for 95% of updates.

**Why this matters:** The overlay is embedded in OBS as a browser source during live broadcasts. Delayed score visibility on stream directly impacts the broadcast quality perceived by viewers and the operator's ability to run a professional-looking stream.

**Linked quality requirement tests:** [QRT-001](quality-requirement-tests.md#qrt-001-overlay-update-latency-test)

---

## QR-002: GSI ingestion throughput

**ISO/IEC 25010 sub-characteristic:** Resource utilization

**Scenario:** When Dota 2 sends Game State Integration payloads at a rate of 10 payloads per second (the configured `interval` in the GSI config file) under normal tournament broadcast conditions, the backend shall process and merge each GSI payload without exceeding 256 MB of memory and without dropping more than 1% of payloads over a 10-minute match window.

**Why this matters:** Dota 2 GSI sends continuous state deltas during a live match. If the backend cannot handle the ingestion rate, it will miss kill events, gold changes, and hero information that the overlay depends on — making the broadcast overlay unreliable during the most critical moments.

**Linked quality requirement tests:** [QRT-002](quality-requirement-tests.md#qrt-002-gsi-ingestion-throughput-test)

---

## QR-003: WebSocket connection availability

**ISO/IEC 25010 sub-characteristic:** Availability

**Scenario:** When a broadcast operator's WebSocket connection is interrupted under normal network conditions (single client, ≤3-second disconnect), the frontend shall automatically reconnect and re-subscribe to the match channel within 5 seconds, restoring real-time updates without requiring manual page refresh.

**Why this matters:** During a live broadcast the operator cannot afford to manually refresh the page every time a brief network hiccup occurs. Auto-reconnect ensures continuous overlay control throughout the match.

**Linked quality requirement tests:** [QRT-003](quality-requirement-tests.md#qrt-003-websocket-reconnect-availability-test)

---

## QR-004: API data integrity

**ISO/IEC 25010 sub-characteristic:** Integrity

**Scenario:** When a concurrent score update request and a GSI delta arrive for the same match under normal tournament conditions, the backend shall persist the final state consistently so that subsequent GET requests return the last-committed values without data loss or corruption.

**Why this matters:** Match scores and Dota 2 state must be authoritative. If concurrent writes corrupt data, the overlay could show wrong scores on stream — a serious broadcast error.

**Linked quality requirement tests:** [QRT-004](quality-requirement-tests.md#qrt-004-api-data-integrity-test)

---

## QR-005: Backend API response time

**ISO/IEC 25010 sub-characteristic:** Time behaviour

**Scenario:** When an authenticated operator submits a REST API request (e.g., PATCH score, GET match) under normal load (≤10 concurrent HTTP requests), the backend shall respond within 500 ms for 95% of requests.

**Why this matters:** The operator dashboard and overlay both depend on REST API calls for initial data load. Slow responses block the main workflow of setting up and controlling a live broadcast.

**Linked quality requirement tests:** [QRT-005](quality-requirement-tests.md#qrt-005-backend-api-response-time-test)

---

## QR-006: Type-check gate for merge safety

**ISO/IEC 25010 sub-characteristic:** Analysability

**Scenario:** When a developer opens or updates a merge request under the CI build environment, the product type-checking gate shall analyze the changed frontend TypeScript code and complete within 60 seconds, failing the build if type or interface errors are detected.

**Why this matters:** StreamHUD frontend uses React + TypeScript with strict typing. Type errors indicate interface mismatches that could crash the overlay during a live broadcast. Fast type-check feedback prevents merging broken code.

**Linked quality requirement tests:** [QRT-006](quality-requirement-tests.md#qrt-006-type-check-gate-test)

---

## QR-007: Critical module unit-test coverage

**ISO/IEC 25010 sub-characteristic:** Testability

**Scenario:** When a developer changes a critical backend module (score/timer router, GSI service, WebSocket manager) under the standard CI environment, the module shall have automated unit tests that achieve at least 30% line coverage for that module.

**Why this matters:** Score updates, timer control, GSI state merging, and WebSocket broadcasting are the core broadcast-control logic. Defects in these modules directly affect live stream quality, so they must be directly verifiable before merge.

**Linked quality requirement tests:** [QRT-007](quality-requirement-tests.md#qrt-007-critical-module-unit-coverage-test)
