from backend.agents.nodes._base import make_activity_callback, run_section_agent
from backend.models.state import ResearchState
from backend.prompts.templates import KEY_INSIGHTS_PROMPT


async def key_insights_agent(state: ResearchState) -> dict:
    """Generate the Key Insights & Risks section."""
    on_activity = make_activity_callback(state.get("session_id"), "key_insights")
    return await run_section_agent(
        state=state,
        section_id="key_insights",
        section_title="Key Insights & Risks",
        prompt_template=KEY_INSIGHTS_PROMPT,
        on_activity=on_activity,
    )
