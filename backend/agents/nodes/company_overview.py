from backend.agents.nodes._base import make_activity_callback, run_section_agent
from backend.models.state import ResearchState
from backend.prompts.templates import COMPANY_OVERVIEW_PROMPT


async def company_overview_agent(state: ResearchState) -> dict:
    """Generate the Company Overview section."""
    on_activity = make_activity_callback(state.get("session_id"), "company_overview")
    return await run_section_agent(
        state=state,
        section_id="company_overview",
        section_title="Company Overview",
        prompt_template=COMPANY_OVERVIEW_PROMPT,
        on_activity=on_activity,
    )
