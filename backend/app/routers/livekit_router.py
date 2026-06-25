import os
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from livekit.api import AccessToken, VideoGrants

router = APIRouter(prefix="/api/livekit", tags=["livekit"])

LIVEKIT_API_KEY = os.environ.get("LIVEKIT_API_KEY", "devkey")
LIVEKIT_API_SECRET = os.environ.get("LIVEKIT_API_SECRET", "devsecret")
LIVEKIT_CLIENT_URL = os.environ.get("LIVEKIT_CLIENT_URL", "ws://127.0.0.1:7880")


class TokenRequest(BaseModel):
    room: str
    identity: str
    can_publish: bool = True
    can_subscribe: bool = True


class TokenResponse(BaseModel):
    token: str
    url: str
    identity: str
    room: str


@router.post("/token", response_model=TokenResponse)
async def create_token(data: TokenRequest):
    """Generate a LiveKit access token for a given room and identity.

    - **publisher** (camera-client): can_publish=True, can_subscribe=False
    - **subscriber** (overlay/hud): can_publish=False, can_subscribe=True
    - **operator** (match-control): can_publish=False, can_subscribe=True
    """
    if not data.room or not data.identity:
        raise HTTPException(status_code=400, detail="room and identity are required")

    grants = VideoGrants(
        room_join=True,
        room=data.room,
        can_publish=data.can_publish,
        can_subscribe=data.can_subscribe,
    )

    at = AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, identity=data.identity)
    at.add_grant(grants)

    token = at.to_jwt()

    return TokenResponse(
        token=token,
        url=LIVEKIT_CLIENT_URL,
        identity=data.identity,
        room=data.room,
    )
