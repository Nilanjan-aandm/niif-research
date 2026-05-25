from backend.agents.nodes._base import make_activity_callback, run_section_agent
from backend.models.state import ResearchState
from backend.prompts.templates import PEER_COMPARISON_PROMPT


async def peer_comparison_agent(state: ResearchState) -> dict:
    """Generate the Peer Comparison section."""
    on_activity = make_activity_callback(state.get("session_id"), "peer_comparison")
    return await run_section_agent(
        state=state,
        section_id="peer_comparison",
        section_title="Peer Comparison",
        prompt_template=PEER_COMPARISON_PROMPT,
        on_activity=on_activity,
    )
