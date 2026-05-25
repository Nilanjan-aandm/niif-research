import json
import logging
import time
from collections import defaultdict

from fastapi import WebSocket, WebSocketDisconnect

logger = logging.getLogger(__name__)

# Active WebSocket connections per session
_connections: dict[str, set[WebSocket]] = defaultdict(set)

# Buffer for messages sent before any WebSocket client connects.
# Once the first client connects, buffered messages are replayed in order
# and the buffer is discarded.  This fixes the race condition where the
# backend BackgroundTask emits early events (router intent_classified,
# seed_search_start, status updates) before the frontend WebSocket has
# finished its handshake.
_event_buffer: dict[str, list[dict]] = defaultdict(list)


async def websocket_endpoint(websocket: WebSocket, session_id: str):
    """Handle WebSocket connections for real-time progress updates."""
    await websocket.accept()
    _connections[session_id].add(websocket)
    logger.info(f"WebSocket connected for session {session_id}")

    # Replay any messages that were buffered before this client connected
    buffered = _event_buffer.pop(session_id, [])
    if buffered:
        logger.info(f"Replaying {len(buffered)} buffered messages for session {session_id}")
        for msg in buffered:
            try:
                await websocket.send_text(json.dumps(msg))
            except Exception:
                break

    try:
        # Keep connection alive and handle incoming messages
        while True:
            data = await websocket.receive_text()
            # Client messages are not expected in current design,
            # but we keep the loop to maintain the connection
            logger.debug(f"WS message from client ({session_id}): {data}")
    except WebSocketDisconnect:
        _connections[session_id].discard(websocket)
        if not _connections[session_id]:
            del _connections[session_id]
        logger.info(f"WebSocket disconnected for session {session_id}")
    except Exception as e:
        _connections[session_id].discard(websocket)
        if not _connections[session_id]:
            del _connections[session_id]
        logger.error(f"WebSocket error for session {session_id}: {e}")


async def broadcast(session_id: str, message: dict):
    """Send a message to all WebSocket clients for a session."""
    connections = _connections.get(session_id, set())
    if not connections:
        _event_buffer[session_id].append(message)
        return

    data = json.dumps(message)
    disconnected = set()

    for ws in connections:
        try:
            await ws.send_text(data)
        except Exception:
            disconnected.add(ws)

    # Clean up disconnected clients
    for ws in disconnected:
        _connections[session_id].discard(ws)


async def send_status(session_id: str, node: str, status: str, message: str):
    """Send a status update."""
    await broadcast(session_id, {
        "type": "status",
        "node": node,
        "status": status,
        "message": message,
    })


async def send_section_update(session_id: str, section: dict):
    """Send a section update."""
    await broadcast(session_id, {
        "type": "section_update",
        "section_id": section["section_id"],
        "title": section["title"],
        "content": section["content"],
        "sources": section["sources"],
        "version": section["version"],
        "previous_content": section.get("previous_content"),
        "is_user_edited": section.get("is_user_edited", False),
    })


async def send_follow_up_response(session_id: str, message: str):
    """Send a follow-up response."""
    await broadcast(session_id, {
        "type": "follow_up_response",
        "message": message,
    })


async def send_complete(
    session_id: str,
    total_time_seconds: float,
    total_sources: int,
    ai_confidence_score: float | None = None,
    confidence_breakdown: dict | None = None,
):
    """Send research completion message."""
    message = {
        "type": "complete",
        "total_time_seconds": round(total_time_seconds, 1),
        "total_sources": total_sources,
    }
    if ai_confidence_score is not None:
        message["ai_confidence_score"] = ai_confidence_score
        message["confidence_breakdown"] = confidence_breakdown
    await broadcast(session_id, message)
    _event_buffer.pop(session_id, None)  # terminal event — discard buffer


async def send_agent_activity(
    session_id: str,
    stage: str,
    event: str,
    section_id: str | None = None,
    data: dict | None = None,
):
    """Send an agent activity event for the Behind the Scenes panel."""
    await broadcast(session_id, {
        "type": "agent_activity",
        "stage": stage,
        "event": event,
        "section_id": section_id,
        "timestamp": time.time(),
        "data": data or {},
    })


async def send_error(session_id: str, error: str, details: str = ""):
    """Send an error message."""
    await broadcast(session_id, {
        "type": "error",
        "error": error,
        "details": details,
    })
    _event_buffer.pop(session_id, None)  # terminal event — discard buffer
