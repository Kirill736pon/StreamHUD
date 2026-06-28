"""Integration test for API data integrity under concurrent writes (QRT-004).

QR-004: When a concurrent score update request and a GSI delta arrive for the
same match under normal tournament conditions, the backend shall persist the
final state consistently so that subsequent GET requests return the
last-committed values without data loss or corruption.
"""
import asyncio
import json

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_concurrent_score_updates_integrity(seeded_client: AsyncClient):
    """Verify data integrity under concurrent PATCH score requests.

    Sends 20 concurrent score updates and verifies the final state is
    consistent (no HTTP 500 errors, all fields present, no corruption).
    """
    match_id = "test-match-1"
    num_requests = 20

    tasks = []
    for i in range(num_requests):
        tasks.append(
            seeded_client.patch(
                f"/api/matches/{match_id}/game/score",
                json={"home_score": i, "away_score": i * 2}
            )
        )

    responses = await asyncio.gather(*tasks, return_exceptions=True)

    errors = [r for r in responses if isinstance(r, Exception)]
    assert len(errors) == 0, f"{len(errors)} requests raised exceptions: {errors[:3]}"

    http_errors = [r for r in responses if r.status_code >= 500]
    assert len(http_errors) == 0, (
        f"{len(http_errors)} requests returned 5xx errors"
    )

    final = await seeded_client.get(f"/api/matches/{match_id}/game")
    assert final.status_code == 200
    data = final.json()

    assert "home_score" in data
    assert "away_score" in data
    assert isinstance(data["home_score"], int)
    assert isinstance(data["away_score"], int)
    assert data["id"] == match_id


@pytest.mark.asyncio
async def test_concurrent_score_and_gsi_integrity(seeded_client: AsyncClient):
    """Verify data integrity when score updates and GSI payloads arrive concurrently."""
    match_id = "test-match-1"
    num_score_updates = 10
    num_gsi_updates = 10

    score_tasks = []
    for i in range(num_score_updates):
        score_tasks.append(
            seeded_client.patch(
                f"/api/matches/{match_id}/game/score",
                json={"home_score": i}
            )
        )

    gsi_tasks = []
    for i in range(num_gsi_updates):
        gsi_tasks.append(
            seeded_client.post(
                "/api/dota/gsi",
                json={"player": {"name": f"Player_{i}"}, "map": {"round": i}}
            )
        )

    all_tasks = score_tasks + gsi_tasks
    responses = await asyncio.gather(*all_tasks, return_exceptions=True)

    errors = [r for r in responses if isinstance(r, Exception)]
    assert len(errors) == 0, f"{len(errors)} requests raised exceptions"

    http_errors = [r for r in responses if hasattr(r, "status_code") and r.status_code >= 500]
    assert len(http_errors) == 0, f"{len(http_errors)} requests returned 5xx errors"

    match_resp = await seeded_client.get(f"/api/matches/{match_id}/game")
    assert match_resp.status_code == 200
    match_data = match_resp.json()
    assert isinstance(match_data["home_score"], int)

    gsi_resp = await seeded_client.get("/api/dota/gsi/state")
    assert gsi_resp.status_code == 200
    gsi_data = gsi_resp.json()
    assert "player" in gsi_data
    assert "map" in gsi_data


@pytest.mark.asyncio
async def test_timer_update_integrity(seeded_client: AsyncClient):
    """Verify timer updates are consistent under concurrent requests."""
    match_id = "test-match-1"
    num_requests = 10

    tasks = []
    for i in range(num_requests):
        tasks.append(
            seeded_client.patch(
                f"/api/matches/{match_id}/game/timer",
                json={"action": "set", "seconds": i * 60}
            )
        )

    responses = await asyncio.gather(*tasks, return_exceptions=True)

    errors = [r for r in responses if isinstance(r, Exception)]
    assert len(errors) == 0

    final = await seeded_client.get(f"/api/matches/{match_id}/game")
    assert final.status_code == 200
    data = final.json()
    assert isinstance(data["timer_seconds"], int)
