from __future__ import annotations

import asyncio
import json
import logging
from collections import defaultdict
from dataclasses import dataclass, field
from typing import Any

from fastapi import WebSocket
from fastapi.encoders import jsonable_encoder

logger = logging.getLogger(__name__)


@dataclass
class ConnectedClient:
    websocket: WebSocket
    subscriptions: set[str] = field(default_factory=set)


class WebSocketManager:
    """Manages WebSocket connections and broadcasts real-time events."""

    def __init__(self) -> None:
        self._clients: dict[str, ConnectedClient] = {}
        self._channel_subscribers: dict[str, set[str]] = defaultdict(set)

    async def connect(self, client_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self._clients[client_id] = ConnectedClient(websocket=websocket)
        logger.info("WS client connected: %s", client_id)

    async def disconnect(self, client_id: str) -> None:
        client = self._clients.pop(client_id, None)
        if client:
            for channel in client.subscriptions:
                self._channel_subscribers[channel].discard(client_id)
                if not self._channel_subscribers[channel]:
                    del self._channel_subscribers[channel]
        logger.info("WS client disconnected: %s", client_id)

    async def subscribe(self, client_id: str, channel: str) -> None:
        client = self._clients.get(client_id)
        if client:
            client.subscriptions.add(channel)
            self._channel_subscribers[channel].add(client_id)

    async def unsubscribe(self, client_id: str, channel: str) -> None:
        client = self._clients.get(client_id)
        if client:
            client.subscriptions.discard(channel)
            self._channel_subscribers[channel].discard(client_id)
            if not self._channel_subscribers[channel]:
                del self._channel_subscribers[channel]

    async def broadcast_to_channel(
        self, channel: str, event_type: str, data: Any
    ) -> None:
        subscriber_ids = self._channel_subscribers.get(channel, set())
        if not subscriber_ids:
            return

        message = json.dumps(
            jsonable_encoder({"type": event_type, "channel": channel, "data": data})
        )
        disconnected: list[str] = []

        for client_id in subscriber_ids:
            client = self._clients.get(client_id)
            if not client:
                disconnected.append(client_id)
                continue
            try:
                await client.websocket.send_text(message)
            except Exception:
                logger.warning("Failed to send to WS client %s", client_id)
                disconnected.append(client_id)

        for client_id in disconnected:
            await self.disconnect(client_id)

    async def broadcast(self, event_type: str, data: Any) -> None:
        message = json.dumps(
            jsonable_encoder({"type": event_type, "channel": "global", "data": data})
        )
        disconnected: list[str] = []

        for client_id, client in self._clients.items():
            try:
                await client.websocket.send_text(message)
            except Exception:
                logger.warning("Failed to send to WS client %s", client_id)
                disconnected.append(client_id)

        for client_id in disconnected:
            await self.disconnect(client_id)


ws_manager = WebSocketManager()
