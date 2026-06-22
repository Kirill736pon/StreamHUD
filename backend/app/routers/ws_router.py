import uuid

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.ws_manager import ws_manager

router = APIRouter(tags=["websocket"])


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    client_id = f"client-{uuid.uuid4().hex[:8]}"
    await ws_manager.connect(client_id, websocket)

    try:
        while True:
            raw_text = await websocket.receive_text()

            try:
                import json
                message = json.loads(raw_text)
            except Exception:
                continue

            action = message.get("action")

            if action == "subscribe":
                channel = message.get("channel", "")
                if channel:
                    await ws_manager.subscribe(client_id, channel)

            elif action == "unsubscribe":
                channel = message.get("channel", "")
                if channel:
                    await ws_manager.unsubscribe(client_id, channel)

    except WebSocketDisconnect:
        await ws_manager.disconnect(client_id)
