"""Load test for GSI ingestion throughput (QRT-002).

QR-002: When Dota 2 sends Game State Integration payloads at a rate of 10
payloads per second under normal tournament broadcast conditions, the backend
shall process and merge each GSI payload without exceeding 256 MB of memory
and without dropping more than 1% of payloads over a 10-minute match window.
"""
import asyncio
import time

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_gsi_ingestion_throughput(seeded_client: AsyncClient):
    """Simulate Dota 2 GSI payload stream and measure throughput.

    Sends 600 payloads at ~10/sec (compressed timeframe for CI) and verifies:
    - ≥99% of payloads return HTTP 200
    - Final state is available via GET /api/dota/gsi/state
    - No HTTP 500 errors
    """
    total_payloads = 600
    rate_per_second = 10
    min_acceptance_ratio = 0.99

    success_count = 0
    error_count = 0
    server_error_count = 0

    interval = 1.0 / rate_per_second

    for i in range(total_payloads):
        payload = {
            "provider": {"name": "TestPlayer", "steamid": "76561198000000000"},
            "map": {
                "game_state": "playing" if i % 2 == 0 else "paused",
                "round": i,
                "num_players": 10,
            },
            "player": {
                "steamid": "76561198000000000",
                "name": f"Player_{i % 5}",
                "activity": "playing",
            },
            "hero": {
                "id": 1,
                "name": "npc_dota_hero_antimage",
                "level": min(1 + i // 60, 25),
                "kills": i // 30,
                "deaths": i // 60,
                "assists": i // 20,
            },
        }

        try:
            response = await seeded_client.post("/api/dota/gsi", json=payload)
            if response.status_code == 200:
                success_count += 1
            elif response.status_code >= 500:
                server_error_count += 1
                error_count += 1
            else:
                error_count += 1
        except Exception:
            error_count += 1

        await asyncio.sleep(interval)

    acceptance_ratio = success_count / total_payloads
    assert acceptance_ratio >= min_acceptance_ratio, (
        f"Only {success_count}/{total_payloads} ({acceptance_ratio:.0%}) payloads "
        f"accepted. {server_error_count} server errors."
    )

    assert server_error_count == 0, (
        f"{server_error_count} HTTP 500 errors during GSI ingestion"
    )

    state_response = await seeded_client.get("/api/dota/gsi/state")
    assert state_response.status_code == 200
    state = state_response.json()
    assert "provider" in state
    assert "map" in state
    assert "player" in state
    assert "hero" in state

    status_response = await seeded_client.get("/api/dota/gsi/status")
    assert status_response.status_code == 200
    status = status_response.json()
    assert status["connected"] is True


@pytest.mark.asyncio
async def test_gsi_burst_throughput(seeded_client: AsyncClient):
    """Test GSI ingestion under burst load (no delay between payloads)."""
    total_payloads = 100
    success_count = 0

    for i in range(total_payloads):
        payload = {
            "provider": {"name": "BurstTest"},
            "map": {"round": i},
            "player": {"name": f"BurstPlayer_{i}"},
        }
        response = await seeded_client.post("/api/dota/gsi", json=payload)
        if response.status_code == 200:
            success_count += 1

    acceptance_ratio = success_count / total_payloads
    assert acceptance_ratio >= 0.95, (
        f"Burst test: only {success_count}/{total_payloads} ({acceptance_ratio:.0%}) accepted"
    )
