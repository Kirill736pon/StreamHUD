"""Integration test for WebSocket reconnect availability (QRT-003).

QR-003: When a broadcast operator's WebSocket connection is interrupted under
normal network conditions (single client, ≤3-second disconnect), the frontend
shall automatically reconnect and re-subscribe to the match channel within
5 seconds, restoring real-time updates without requiring manual page refresh.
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
            "home_team": "Reconnect Alpha",
            "away_team": "Reconnect Beta",
            "sport": "dota2",
        },
    )
    assert response.status_code == 201
    return response.json()["id"]


@pytest.mark.asyncio
async def test_websocket_reconnect_and_resubscribe():
    """Verify that after disconnect + reconnect, events are received again.

    Simulates the frontend WebSocketContext auto-reconnect behavior:
    1. Connect and subscribe to match channel
    2. Force disconnect
    3. Reconnect and re-subscribe within 5 seconds
    4. Verify post-reconnect events arrive
    """
    base_url = "http://127.0.0.1:8000"
    ws_url = "ws://127.0.0.1:8000/ws"
    reconnect_deadline = 5.0
    runs = 20
    min_pass_ratio = 0.95

    successes = 0

    async with AsyncClient(base_url=base_url, timeout=10.0) as live_client:
        match_id = await _create_live_match(live_client)

        for i in range(runs):
            try:
                # Phase 1: Connect and subscribe
                ws1 = await ws_connect(ws_url)
                await ws1.send(json.dumps({
                    "action": "subscribe",
                    "channel": f"match:{match_id}"
                }))
                await asyncio.sleep(0.05)

                # Phase 2: Force disconnect
                await ws1.close()
                await asyncio.sleep(0.1)

                # Phase 3: Reconnect and re-subscribe
                start = time.perf_counter()
                ws2 = await ws_connect(ws_url)
                await ws2.send(json.dumps({
                    "action": "subscribe",
                    "channel": f"match:{match_id}"
                }))
                reconnect_time = time.perf_counter() - start

                assert reconnect_time <= reconnect_deadline, (
                    f"Reconnect took {reconnect_time:.3f}s, exceeds {reconnect_deadline}s"
                )

                # Phase 4: Trigger an event and verify it arrives
                await asyncio.sleep(0.05)
                response = await live_client.patch(
                    f"/api/matches/{match_id}/game/score",
                    json={"home_score": 100 + i, "away_score": 0}
                )
                assert response.status_code == 200

                event = await asyncio.wait_for(ws2.recv(), timeout=5.0)
                event_data = json.loads(event)
                assert event_data["type"] == "score_updated"
                assert event_data["data"]["home_score"] == 100 + i

                await ws2.close()
                successes += 1

            except Exception:
                continue

    pass_ratio = successes / runs
    assert pass_ratio >= min_pass_ratio, (
        f"Only {successes}/{runs} ({pass_ratio:.0%}) reconnect attempts succeeded"
    )
