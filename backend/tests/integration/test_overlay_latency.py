"""Integration test for overlay update latency (QRT-001).

QR-001: When a broadcast operator updates a match score under normal
production-like load (≤5 concurrent WebSocket clients), the overlay preview
shall reflect the updated score within 2 seconds for 95% of updates.
"""
import asyncio
import json
import time

import pytest
from httpx import AsyncClient
from websockets.asyncio.client import connect as ws_connect


async def _create_live_match(client: AsyncClient) -> str:
    response = await client.post(
        "/api/matches",
        json={
            "home_team": "Latency Alpha",
            "away_team": "Latency Beta",
            "sport": "dota2",
        },
    )
    assert response.status_code == 201
    return response.json()["id"]


@pytest.mark.asyncio
async def test_overlay_update_latency():
    """Measure latency between PATCH score and WebSocket score_updated event.

    Runs 20 iterations and verifies ≥95% complete within 2 seconds.
    """
    base_url = "http://127.0.0.1:8000"
    ws_url = "ws://127.0.0.1:8000/ws"
    iterations = 20
    threshold_seconds = 2.0
    min_pass_ratio = 0.95

    latencies = []

    async with AsyncClient(base_url=base_url, timeout=10.0) as live_client:
        match_id = await _create_live_match(live_client)

        for i in range(iterations):
            async with ws_connect(ws_url) as ws:
                await ws.send(json.dumps({
                    "action": "subscribe",
                    "channel": f"match:{match_id}"
                }))
                await asyncio.sleep(0.05)

                start = time.perf_counter()

                response = await live_client.patch(
                    f"/api/matches/{match_id}/game/score",
                    json={"home_score": i, "away_score": i}
                )
                assert response.status_code == 200

                ws_event = await asyncio.wait_for(ws.recv(), timeout=5.0)
                elapsed = time.perf_counter() - start

                event_data = json.loads(ws_event)
                assert event_data["type"] == "score_updated"
                assert event_data["data"]["home_score"] == i

                latencies.append(elapsed)

    latencies.sort()
    p95_index = int(len(latencies) * 0.95)
    p95_latency = latencies[min(p95_index, len(latencies) - 1)]
    within_threshold = sum(1 for l in latencies if l <= threshold_seconds)
    pass_ratio = within_threshold / len(latencies)

    assert pass_ratio >= min_pass_ratio, (
        f"Only {within_threshold}/{len(latencies)} ({pass_ratio:.0%}) updates "
        f"completed within {threshold_seconds}s. P95 latency: {p95_latency:.3f}s"
    )
