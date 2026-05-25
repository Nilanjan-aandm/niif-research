from typing import Annotated, TypedDict, Optional
from langgraph.graph import MessagesState


def merge_dicts(existing: dict, new: dict) -> dict:
    """Reducer that merges two dicts. Allows parallel nodes to update the same dict key."""
    merged = {**existing} if existing else {}
    merged.update(new)
    return merged


class Source(TypedDict):
    title: str
    url: str
    date: str
    snippet: str


class ResearchSection(TypedDict):
    section_id: str
    title: str
    content: str
    sources: list[Source]
    version: int
    previous_content: Optional[str]
    is_user_edited: bool
    last_updated: str


class UploadedDoc(TypedDict):
    filename: str
    content: str
    doc_type: str


class ResearchState(MessagesState):
    # Session tracking (for activity broadcasting)
    session_id: Optional[str]

    # Input
    company_name: str
    ticker: str
    template_id: str
    time_period_months: int

    # Documents
    uploaded_docs: list[UploadedDoc]

    # Report (independently updatable sections)
    sections: Annotated[dict[str, ResearchSection], merge_dicts]

    # Routing
    current_request_type: str  # initial | regenerate | follow_up | refine
    target_section: Optional[str]
    refinement_instructions: Optional[str]

    # Metadata (set by assembler)
    metadata: Optional[dict]

    # Source configuration (from UI or defaults)
    source_config: Optional[dict]

    # Search metrics (per-section query counts, set by agents)
    search_metrics: Annotated[dict[str, dict], merge_dicts]

    # Cache
    search_results_cache: dict[str, list[dict]]
