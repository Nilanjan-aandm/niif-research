import logging

from langchain_core.messages import AIMessage

from backend.agents.nodes._base import get_llm
from backend.models.state import ResearchState
from backend.prompts.system import RESEARCH_SYSTEM_PROMPT
from backend.prompts.templates import FOLLOW_UP_PROMPT

logger = logging.getLogger(__name__)


async def follow_up_responder(state: ResearchState) -> dict:
    """Answer follow-up questions using existing report context. Does NOT modify sections."""
    # Build report context
    sections = state.get("sections", {})
    report_parts = []
    for section_id, section in sections.items():
        report_parts.append(f"## {section['title']}\n{section['content']}")
    report_context = "\n\n---\n\n".join(report_parts)

    # Get user message
    messages = state.get("messages", [])
    user_message = ""
    for msg in reversed(messages):
        if hasattr(msg, "type") and msg.type == "human":
            user_message = msg.content
            break
        elif isinstance(msg, dict) and msg.get("role") == "user":
            user_message = msg.get("content", "")
            break

    if not user_message:
        return {"messages": [AIMessage(content="I don't see a question. How can I help?")]}

    # Build prompt
    prompt = FOLLOW_UP_PROMPT.format(
        report_context=report_context,
        user_message=user_message,
    )

    llm = get_llm()
    llm_messages = [
        {"role": "system", "content": RESEARCH_SYSTEM_PROMPT},
        {"role": "user", "content": prompt},
    ]

    logger.info(f"[follow_up] Answering: {user_message[:100]}...")
    response = await llm.ainvoke(llm_messages)
    logger.info(f"[follow_up] Response generated ({len(response.content)} chars)")

    return {"messages": [AIMessage(content=response.content)]}
