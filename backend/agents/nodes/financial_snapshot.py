from backend.agents.nodes._base import make_activity_callback, run_section_agent
from backend.models.state import ResearchState
from backend.prompts.templates import FINANCIAL_SNAPSHOT_PROMPT


async def financial_snapshot_agent(state: ResearchState) -> dict:
    """Generate the Financial Snapshot section."""
    on_activity = make_activity_callback(state.get("session_id"), "financial_snapshot")
    return await run_section_agent(
        state=state,
        section_id="financial_snapshot",
        section_title="Financial Snapshot",
        prompt_template=FINANCIAL_SNAPSHOT_PROMPT,
        on_activity=on_activity,
    )
