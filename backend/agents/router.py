import json
import logging

from backend.agents.nodes._base import get_llm
from backend.models.state import ResearchState
from backend.prompts.system import ROUTER_SYSTEM_PROMPT
from backend.prompts.templates import ROUTER_PROMPT

logger = logging.getLogger(__name__)


async def router_node(state: ResearchState) -> dict:
    """Classify user intent and route to appropriate agent(s)."""
    # If intent was explicitly set by the API layer, respect it (skip LLM classification)
    explicit_type = state.get("current_request_type")
    valid_explicit = {"regenerate", "refine"}
    if explicit_type in valid_explicit:
        logger.info(f"[router] Explicit intent: type={explicit_type}, target={state.get('target_section')}")
        return {
            "current_request_type": explicit_type,
            "target_section": state.get("target_section"),
            "refinement_instructions": state.get("refinement_instructions"),
        }

    messages = state.get("messages", [])
    sections = state.get("sections", {})

    # If no messages and no sections, this is an initial request
    if not sections:
        logger.info("[router] No sections exist — classifying as initial")
        return {
            "current_request_type": "initial",
            "target_section": None,
            "refinement_instructions": None,
        }

    # Get the latest user message
    user_message = ""
    for msg in reversed(messages):
        if hasattr(msg, "type") and msg.type == "human":
            user_message = msg.content
            break
        elif isinstance(msg, dict) and msg.get("role") == "user":
            user_message = msg.get("content", "")
            break

    if not user_message:
        logger.info("[router] No user message found — classifying as initial")
        return {
            "current_request_type": "initial",
            "target_section": None,
            "refinement_instructions": None,
        }

    available_sections = list(sections.keys()) if sections else []

    # Call LLM for intent classification
    prompt = ROUTER_PROMPT.format(
        user_message=user_message,
        available_sections=", ".join(available_sections) if available_sections else "none",
    )

    llm = get_llm(temperature=0.1)
    llm_messages = [
        {"role": "system", "content": ROUTER_SYSTEM_PROMPT},
        {"role": "user", "content": prompt},
    ]

    logger.info(f"[router] Classifying intent for: {user_message[:100]}...")
    response = await llm.ainvoke(llm_messages)
    response_text = response.content.strip()

    # Parse JSON response
    try:
        # Handle potential markdown code blocks
        if response_text.startswith("```"):
            response_text = response_text.split("```")[1]
            if response_text.startswith("json"):
                response_text = response_text[4:]
            response_text = response_text.strip()

        result = json.loads(response_text)
    except json.JSONDecodeError:
        logger.warning(f"[router] Failed to parse LLM response: {response_text}")
        # Default to follow_up if we can't parse
        result = {
            "request_type": "follow_up",
            "target_section": None,
            "refinement_instructions": None,
        }

    request_type = result.get("request_type", "follow_up")
    target_section = result.get("target_section")
    refinement_instructions = result.get("refinement_instructions")

    # Validate target_section
    valid_sections = {"company_overview", "financial_snapshot", "key_insights", "peer_comparison"}
    if target_section and target_section not in valid_sections:
        target_section = None

    logger.info(f"[router] Classified: type={request_type}, target={target_section}")

    return {
        "current_request_type": request_type,
        "target_section": target_section,
        "refinement_instructions": refinement_instructions,
    }
