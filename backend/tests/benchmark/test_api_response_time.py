"""Benchmark test for backend API response time (QRT-005).

QR-005: When an authenticated operator submits a REST API request (e.g., PATCH
score, GET match) under normal load (≤10 concurrent HTTP requests), the backend
shall respond within 500 ms for 95% of requests.
"""
import time

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_api_response_time_benchmark(seeded_client: AsyncClient):
    """Measure REST API response times across 100 requests.

    Verifies ≥95% of requests complete within 500ms and mean ≤300ms.
    """
    match_id = "test-match-1"
    num_requests = 100
    threshold_ms = 500
    mean_threshold_ms = 300
    min_pass_ratio = 0.95

    latencies = []

    for i in range(num_requests):
        start = time.perf_counter()

        if i % 3 == 0:
            response = await seeded_client.patch(
                f"/api/matches/{match_id}/game/score",
                json={"home_score": i}
            )
        elif i % 3 == 1:
            response = await seeded_client.get(f"/api/matches/{match_id}/game")
        else:
            response = await seeded_client.get(f"/api/matches/{match_id}/overlay")

        elapsed_ms = (time.perf_counter() - start) * 1000
        latencies.append(elapsed_ms)

        assert response.status_code == 200, (
            f"Request {i} returned status {response.status_code}"
        )

    latencies.sort()
    p95_index = int(len(latencies) * 0.95)
    p95_latency = latencies[min(p95_index, len(latencies) - 1)]
    mean_latency = sum(latencies) / len(latencies)
    within_threshold = sum(1 for l in latencies if l <= threshold_ms)
    pass_ratio = within_threshold / len(latencies)

    assert pass_ratio >= min_pass_ratio, (
        f"Only {within_threshold}/{len(latencies)} ({pass_ratio:.0%}) requests "
        f"completed within {threshold_ms}ms. P95: {p95_latency:.1f}ms"
    )

    assert mean_latency <= mean_threshold_ms, (
        f"Mean latency {mean_latency:.1f}ms exceeds {mean_threshold_ms}ms threshold"
    )
