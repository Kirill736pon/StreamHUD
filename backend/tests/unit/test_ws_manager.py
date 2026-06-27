"""Unit tests for WebSocket manager (QRT-007 coverage target)."""
import json
import pytest
from unittest.mock import AsyncMock, MagicMock

from app.ws_manager import WebSocketManager


class TestWebSocketManager:
    """Tests for WebSocketManager class."""

    @pytest.mark.asyncio
    async def test_connect(self):
        """Test client connection."""
        manager = WebSocketManager()
        mock_ws = AsyncMock()
        await manager.connect("client-1", mock_ws)
        mock_ws.accept.assert_called_once()
        assert "client-1" in manager._clients

    @pytest.mark.asyncio
    async def test_disconnect(self):
        """Test client disconnection."""
        manager = WebSocketManager()
        mock_ws = AsyncMock()
        await manager.connect("client-1", mock_ws)
        await manager.disconnect("client-1")
        assert "client-1" not in manager._clients

    @pytest.mark.asyncio
    async def test_disconnect_with_subscriptions(self):
        """Test disconnection cleans up subscriptions."""
        manager = WebSocketManager()
        mock_ws = AsyncMock()
        await manager.connect("client-1", mock_ws)
        await manager.subscribe("client-1", "match:123")
        await manager.disconnect("client-1")
        assert "match:123" not in manager._channel_subscribers

    @pytest.mark.asyncio
    async def test_subscribe(self):
        """Test channel subscription."""
        manager = WebSocketManager()
        mock_ws = AsyncMock()
        await manager.connect("client-1", mock_ws)
        await manager.subscribe("client-1", "match:123")
        assert "client-1" in manager._channel_subscribers["match:123"]

    @pytest.mark.asyncio
    async def test_unsubscribe(self):
        """Test channel unsubscription."""
        manager = WebSocketManager()
        mock_ws = AsyncMock()
        await manager.connect("client-1", mock_ws)
        await manager.subscribe("client-1", "match:123")
        await manager.unsubscribe("client-1", "match:123")
        assert "client-1" not in manager._channel_subscribers.get("match:123", set())

    @pytest.mark.asyncio
    async def test_broadcast_to_channel(self):
        """Test broadcasting to a channel."""
        manager = WebSocketManager()
        mock_ws = AsyncMock()
        await manager.connect("client-1", mock_ws)
        await manager.subscribe("client-1", "match:123")

        await manager.broadcast_to_channel("match:123", "score_updated", {"score": "1-0"})

        mock_ws.send_text.assert_called_once()
        sent_message = json.loads(mock_ws.send_text.call_args[0][0])
        assert sent_message["type"] == "score_updated"
        assert sent_message["channel"] == "match:123"
        assert sent_message["data"]["score"] == "1-0"

    @pytest.mark.asyncio
    async def test_broadcast_to_channel_multiple_clients(self):
        """Test broadcasting to multiple clients in a channel."""
        manager = WebSocketManager()
        mock_ws1 = AsyncMock()
        mock_ws2 = AsyncMock()

        await manager.connect("client-1", mock_ws1)
        await manager.connect("client-2", mock_ws2)
        await manager.subscribe("client-1", "match:123")
        await manager.subscribe("client-2", "match:123")

        await manager.broadcast_to_channel("match:123", "score_updated", {"score": "2-1"})

        assert mock_ws1.send_text.call_count == 1
        assert mock_ws2.send_text.call_count == 1

    @pytest.mark.asyncio
    async def test_broadcast_to_channel_no_subscribers(self):
        """Test broadcasting to channel with no subscribers."""
        manager = WebSocketManager()
        # Should not raise
        await manager.broadcast_to_channel("empty:channel", "event", {})

    @pytest.mark.asyncio
    async def test_broadcast_to_channel_failed_send(self):
        """Test that failed sends disconnect the client."""
        manager = WebSocketManager()
        mock_ws = AsyncMock()
        mock_ws.send_text.side_effect = Exception("Connection lost")

        await manager.connect("client-1", mock_ws)
        await manager.subscribe("client-1", "match:123")
        await manager.broadcast_to_channel("match:123", "event", {})

        # Client should be disconnected after failed send
        assert "client-1" not in manager._clients

    @pytest.mark.asyncio
    async def test_broadcast_global(self):
        """Test global broadcast to all clients."""
        manager = WebSocketManager()
        mock_ws1 = AsyncMock()
        mock_ws2 = AsyncMock()

        await manager.connect("client-1", mock_ws1)
        await manager.connect("client-2", mock_ws2)

        await manager.broadcast("global_event", {"data": "test"})

        assert mock_ws1.send_text.call_count == 1
        assert mock_ws2.send_text.call_count == 1

        sent_message = json.loads(mock_ws1.send_text.call_args[0][0])
        assert sent_message["type"] == "global_event"
        assert sent_message["channel"] == "global"
