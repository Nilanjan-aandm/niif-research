import logging

from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Send

from backend.agents.nodes.assembler import assembler_node
from backend.agents.nodes.company_overview import company_overview_agent
from backend.agents.nodes.financial_snapshot import financial_snapshot_agent
from backend.agents.nodes.follow_up import follow_up_responder
from backend.agents.nodes.key_insights import key_insights_agent
from backend.agents.nodes.peer_comparison import peer_comparison_agent
from backend.agents.router import router_node
from backend.config.template_registry import get_template_sections
from backend.models.state import ResearchState

logger = logging.getLogger(__name__)

SECTION_AGENTS = {
    "company_overview": "company_overview_agent",
    "financial_snapshot": "financial_snapshot_agent",
    "key_insights": "key_insights_agent",
    "peer_comparison": "peer_comparison_agent",
}

SECTION_NODE_NAMES = set(SECTION_AGENTS.values())


def _send_all_template_agents(state: ResearchState):
    """Build Send() calls for all sections in the active template."""
    template_id = state.get("template_id", "default_research")
    template_sections = get_template_sections(template_id)
    return [
        Send(SECTION_AGENTS[sid], state)
        for sid in template_sections
        if sid in SECTION_AGENTS
    ]


def route_after_router(state: ResearchState):
    """Conditional routing based on classified intent."""
    req_type = state.get("current_request_type", "initial")

    if req_type == "initial":
        # Fan out to section agents defined by the template
        return _send_all_template_agents(state)

    elif req_type == "regenerate":
        target = state.get("target_section")
        if target and target in SECTION_AGENTS:
            return [Send(SECTION_AGENTS[target], state)]
        # If no valid target, regenerate all template sections
        return _send_all_template_agents(state)

    elif req_type == "follow_up":
        return "follow_up_responder"

    elif req_type == "refine":
        target = state.get("target_section")
        if target and target in SECTION_AGENTS:
            return [Send(SECTION_AGENTS[target], state)]
        # Refine all template sections if no specific target
        return _send_all_template_agents(state)

    # Fallback
    return "follow_up_responder"


def build_graph() -> StateGraph:
    """Build and compile the research agent graph."""
    builder = StateGraph(ResearchState)

    # Add nodes
    builder.add_node("router", router_node)
    builder.add_node("company_overview_agent", company_overview_agent)
    builder.add_node("financial_snapshot_agent", financial_snapshot_agent)
    builder.add_node("key_insights_agent", key_insights_agent)
    builder.add_node("peer_comparison_agent", peer_comparison_agent)
    builder.add_node("assembler", assembler_node)
    builder.add_node("follow_up_responder", follow_up_responder)

    # Entry
    builder.add_edge(START, "router")

    # Conditional routing from router
    builder.add_conditional_edges("router", route_after_router)

    # Section agents → assembler
    builder.add_edge("company_overview_agent", "assembler")
    builder.add_edge("financial_snapshot_agent", "assembler")
    builder.add_edge("key_insights_agent", "assembler")
    builder.add_edge("peer_comparison_agent", "assembler")

    # Terminal edges
    builder.add_edge("assembler", END)
    builder.add_edge("follow_up_responder", END)

    return builder


# Global graph instance with checkpointing
memory = MemorySaver()
graph = build_graph().compile(checkpointer=memory)


async def run_research(session_id: str, input_state: dict) -> dict:
    """Invoke the research graph for a session (blocking, waits for full completion)."""
    config = {"configurable": {"thread_id": session_id}}
    logger.info(f"Invoking graph for session {session_id}")
    result = await graph.ainvoke(input_state, config=config)
    logger.info(f"Graph completed for session {session_id}")
    return result


async def stream_research(session_id: str, input_state: dict):
    """Stream the research graph, yielding (node_name, node_output) as each node completes."""
    config = {"configurable": {"thread_id": session_id}}
    logger.info(f"Streaming graph for session {session_id}")
    async for chunk in graph.astream(input_state, config=config):
        for node_name, node_output in chunk.items():
            yield node_name, node_output
    logger.info(f"Graph stream completed for session {session_id}")


async def get_graph_state(session_id: str) -> dict | None:
    """Get the current graph state for a session."""
    config = {"configurable": {"thread_id": session_id}}
    try:
        snapshot = graph.get_state(config)
        if snapshot and snapshot.values:
            return snapshot.values
    except Exception as e:
        logger.error(f"Failed to get state for session {session_id}: {e}")
    return None
