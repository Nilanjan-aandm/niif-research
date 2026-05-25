import uuid
from datetime import datetime, timezone


# In-memory session store
_sessions: dict[str, dict] = {}


def create_session(
    company_name: str,
    ticker: str,
    template_id: str = "default_research",
    source_config: dict | None = None,
) -> str:
    """Create a new research session and return its ID."""
    session_id = str(uuid.uuid4())
    _sessions[session_id] = {
        "session_id": session_id,
        "company_name": company_name,
        "ticker": ticker,
        "template_id": template_id,
        "source_config": source_config,
        "status": "created",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "uploaded_docs": [],
    }
    return session_id


def get_session(session_id: str) -> dict | None:
    """Get session metadata."""
    return _sessions.get(session_id)


def update_session_status(session_id: str, status: str) -> None:
    """Update session status."""
    if session_id in _sessions:
        _sessions[session_id]["status"] = status


def list_sessions() -> list[dict]:
    """List all sessions."""
    return list(_sessions.values())


def add_uploaded_doc(session_id: str, doc: dict) -> None:
    """Add an uploaded document to a session."""
    if session_id in _sessions:
        _sessions[session_id]["uploaded_docs"].append(doc)


def get_uploaded_docs(session_id: str) -> list[dict]:
    """Get all uploaded documents for a session."""
    session = _sessions.get(session_id)
    return session["uploaded_docs"] if session else []


def delete_session(session_id: str) -> bool:
    """Delete a session."""
    if session_id in _sessions:
        del _sessions[session_id]
        return True
    return False
