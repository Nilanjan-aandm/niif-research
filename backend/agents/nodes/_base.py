import logging
import re
from datetime import datetime, timezone

from langchain_openai import AzureChatOpenAI

from backend.config import settings
from backend.models.schemas import SearchEvaluation
from backend.models.state import ResearchSection, ResearchState, Source
from backend.prompts.system import REFINEMENT_SYSTEM_PROMPT, RESEARCH_SYSTEM_PROMPT
from backend.prompts.templates import (
    SEARCH_EVALUATION_PROMPT,
    SECTION_REQUIRED_SUBSECTIONS,
    build_search_queries,
)
from backend.tools.search_planner import build_seed_queries, get_seed_query_descriptions
from backend.tools.web_search import batch_search, deduplicate_results

logger = logging.getLogger(__name__)

# Adaptive search settings
MAX_TOTAL_QUERIES_PER_SECTION = 8
SUFFICIENCY_THRESHOLD = 0.75


def get_llm(temperature: float = 0.2) -> AzureChatOpenAI:
    """Create an Azure OpenAI LLM instance."""
    return AzureChatOpenAI(
        azure_deployment=settings.AZURE_OPENAI_DEPLOYMENT_NAME,
        azure_endpoint=settings.AZURE_OPENAI_ENDPOINT,
        api_key=settings.AZURE_OPENAI_API_KEY,
        api_version=settings.AZURE_OPENAI_API_VERSION,
        temperature=temperature,
        max_tokens=4096,
    )


def format_search_context(results: list[dict]) -> str:
    """Format search results into a context string for the LLM."""
    if not results:
        return "No search results available."

    parts = []
    for i, r in enumerate(results, 1):
        parts.append(
            f"[{i}] {r['title']}\n"
            f"    URL: {r['url']}\n"
            f"    Date: {r.get('date', 'N/A')}\n"
            f"    Snippet: {r.get('snippet', 'N/A')}"
        )
    return "\n\n".join(parts)


def format_document_context(state: ResearchState) -> str:
    """Format uploaded documents into a context string."""
    docs = state.get("uploaded_docs", [])
    if not docs:
        return ""

    parts = ["## Uploaded Document Context"]
    for doc in docs:
        parts.append(f"\n### {doc['filename']} ({doc['doc_type'].upper()})\n{doc['content']}")
    return "\n".join(parts)


def extract_sources(content: str, search_results: list[dict]) -> list[Source]:
    """Extract cited sources from the content by matching URLs against search results."""
    sources = []
    seen_urls = set()

    # Find all markdown links in content
    url_pattern = re.compile(r'\[([^\]]+)\]\(([^)]+)\)')
    matches = url_pattern.findall(content)

    # Build URL lookup from search results
    url_lookup = {r["url"]: r for r in search_results}

    for title, url in matches:
        if url in seen_urls:
            continue
        seen_urls.add(url)

        if url in url_lookup:
            r = url_lookup[url]
            sources.append(Source(
                title=r.get("title", title),
                url=url,
                date=r.get("date", ""),
                snippet=r.get("snippet", ""),
            ))
        else:
            sources.append(Source(
                title=title,
                url=url,
                date="",
                snippet="",
            ))

    return sources


async def evaluate_search_sufficiency(
    section_id: str,
    section_title: str,
    company_name: str,
    ticker: str,
    search_context: str,
    document_context: str,
) -> SearchEvaluation:
    """Ask the LLM to evaluate whether seed search results are sufficient.

    Returns a SearchEvaluation with sufficiency assessment and optional gap-fill queries.
    """
    required = SECTION_REQUIRED_SUBSECTIONS.get(section_id, [])
    prompt = SEARCH_EVALUATION_PROMPT.format(
        section_title=section_title,
        company_name=company_name,
        ticker=ticker,
        required_subsections="\n".join(f"- {s}" for s in required),
        search_context=search_context,
        document_context=document_context if document_context else "No uploaded documents.",
    )

    llm = get_llm(temperature=0.1)
    structured_llm = llm.with_structured_output(SearchEvaluation)
    result = await structured_llm.ainvoke([
        {"role": "system", "content": "You are a search quality evaluator for investment research."},
        {"role": "user", "content": prompt},
    ])
    return result


async def run_section_agent(
    state: ResearchState,
    section_id: str,
    section_title: str,
    prompt_template: str,
    on_activity=None,
) -> dict:
    """Shared logic for running a section research agent.

    Uses a two-pass adaptive search pipeline:
      Phase 1: Run 2-3 targeted seed queries (using site: operators from source config)
      Phase 2: LLM evaluates whether results are sufficient
      Phase 3: If insufficient, run LLM-suggested gap-fill queries (capped)
      Phase 4: Generate the section content with all results

    on_activity: optional async callback(event, data) for real-time progress tracking
    """
    company_name = state["company_name"]
    ticker = state["ticker"]
    time_period = state.get("time_period_months", 12)
    source_config = state.get("source_config")

    # --- User edit preservation ---
    # If the section was manually edited by the user and this is NOT an explicit
    # regeneration, skip agent generation and return the existing section unchanged.
    existing_sections = state.get("sections", {})
    existing = existing_sections.get(section_id)
    request_type = state.get("current_request_type", "initial")

    if existing and existing.get("is_user_edited") and request_type not in ("regenerate", "refine"):
        logger.info(
            f"[{section_id}] Skipping — section has user edits and action is '{request_type}', not 'regenerate'"
        )
        return {
            "sections": {section_id: existing},
            "search_metrics": {section_id: state.get("search_metrics", {}).get(section_id, {})},
        }

    # --- Phase 1: Seed search (2-3 targeted queries) ---
    seed_queries = build_seed_queries(section_id, company_name, ticker, source_config)
    query_descriptions = get_seed_query_descriptions(section_id)

    if on_activity:
        await on_activity("seed_search_start", {
            "query_count": len(seed_queries),
            "query_descriptions": query_descriptions,
        })

    logger.info(
        f"[{section_id}] Phase 1: Executing {len(seed_queries)} seed searches for {company_name}"
    )
    search_results = await batch_search(seed_queries, source_config=source_config)
    total_queries_used = len(seed_queries)
    logger.info(f"[{section_id}] Phase 1: Got {len(search_results)} results")

    if on_activity:
        await on_activity("seed_search_complete", {
            "results_count": len(search_results),
            "query_count": len(seed_queries),
        })

    # --- Phase 2: LLM evaluates sufficiency ---
    search_context = format_search_context(search_results)
    document_context = format_document_context(state)

    evaluation = None
    gap_queries_used = 0

    try:
        evaluation = await evaluate_search_sufficiency(
            section_id=section_id,
            section_title=section_title,
            company_name=company_name,
            ticker=ticker,
            search_context=search_context,
            document_context=document_context,
        )
        logger.info(
            f"[{section_id}] Phase 2: Evaluation — sufficient={evaluation.sufficient}, "
            f"confidence={evaluation.confidence:.2f}, gaps={evaluation.gaps}"
        )

        if on_activity:
            await on_activity("evaluation_complete", {
                "sufficient": evaluation.sufficient,
                "confidence": round(evaluation.confidence, 2),
                "gaps": evaluation.gaps or [],
            })
    except Exception as e:
        logger.warning(
            f"[{section_id}] Phase 2: Evaluation failed ({e}), falling back to legacy queries"
        )

        if on_activity:
            await on_activity("evaluation_skipped", {
                "message": "Switched to backup search strategy",
            })

        # Fallback: run the original 5 hardcoded queries
        fallback_queries = build_search_queries(section_id, company_name, ticker)
        fallback_results = await batch_search(fallback_queries, source_config=source_config)
        search_results = deduplicate_results(search_results, fallback_results)
        total_queries_used += len(fallback_queries)

    # --- Phase 3: Gap-fill search (if needed) ---
    if evaluation and (not evaluation.sufficient or evaluation.confidence < SUFFICIENCY_THRESHOLD):
        remaining_budget = MAX_TOTAL_QUERIES_PER_SECTION - total_queries_used
        gap_queries = evaluation.additional_queries[:remaining_budget]

        if gap_queries:
            if on_activity:
                await on_activity("gap_search_start", {
                    "query_count": len(gap_queries),
                    "gaps_identified": evaluation.gaps or [],
                })

            logger.info(
                f"[{section_id}] Phase 3: Running {len(gap_queries)} gap-fill searches "
                f"(gaps: {evaluation.gaps})"
            )
            gap_results = await batch_search(gap_queries, source_config=source_config)
            search_results = deduplicate_results(search_results, gap_results)
            gap_queries_used = len(gap_queries)
            total_queries_used += gap_queries_used
            logger.info(
                f"[{section_id}] Phase 3: Now have {len(search_results)} total results"
            )

            if on_activity:
                await on_activity("gap_search_complete", {
                    "additional_results": len(gap_results),
                    "total_results": len(search_results),
                })
    elif evaluation:
        logger.info(
            f"[{section_id}] Phase 3: Skipped — sufficient data "
            f"(confidence={evaluation.confidence:.2f})"
        )

    # --- Phase 4: Generate section content ---
    # Refresh context after potential gap-fill
    search_context = format_search_context(search_results)

    # Build refinement context and select system prompt
    refinement_instructions = state.get("refinement_instructions")
    refinement_context = ""
    system_prompt = RESEARCH_SYSTEM_PROMPT

    if request_type == "refine" and refinement_instructions:
        # Switch to revision-focused system prompt
        system_prompt = REFINEMENT_SYSTEM_PROMPT

        parts = []
        # Include existing content so the LLM can actually revise it
        if existing:
            parts.append(
                "## Current Section Content\n"
                "Below is the existing section you must revise. "
                "Preserve what is accurate and well-written. "
                "Make targeted changes based on the revision instructions.\n\n"
                f"{existing['content']}"
            )
        # Include user's revision instructions prominently
        parts.append(
            "## Revision Instructions (PRIORITY)\n"
            f"{refinement_instructions}"
        )
        refinement_context = "\n\n".join(parts)
    elif refinement_instructions:
        # regenerate with instructions (not revise)
        refinement_context = f"## Additional Instructions\n{refinement_instructions}"

    # Build prompt
    prompt = prompt_template.format(
        company_name=company_name,
        ticker=ticker,
        time_period=time_period,
        search_context=search_context,
        document_context=document_context,
        refinement_context=refinement_context,
    )

    # Call LLM
    llm = get_llm()
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": prompt},
    ]

    if on_activity:
        await on_activity("generation_start", {
            "total_sources_used": len(search_results),
        })

    logger.info(f"[{section_id}] Phase 4: Calling LLM for generation...")
    response = await llm.ainvoke(messages)
    content = response.content
    logger.info(f"[{section_id}] Phase 4: LLM response received ({len(content)} chars)")

    # Extract sources from the content
    sources = extract_sources(content, search_results)

    # Get existing section for versioning
    existing_sections = state.get("sections", {})
    existing = existing_sections.get(section_id)
    version = (existing["version"] + 1) if existing else 1
    previous_content = existing["content"] if existing else None

    # Build section
    section = ResearchSection(
        section_id=section_id,
        title=section_title,
        content=content,
        sources=sources,
        version=version,
        previous_content=previous_content,
        is_user_edited=False,
        last_updated=datetime.now(timezone.utc).isoformat(),
    )

    # Build search metrics for observability
    metrics = {
        "seed_queries": len(seed_queries),
        "gap_queries": gap_queries_used,
        "total_queries": total_queries_used,
        "total_results": len(search_results),
        "evaluation_sufficient": evaluation.sufficient if evaluation else None,
        "evaluation_confidence": evaluation.confidence if evaluation else None,
        "gaps_identified": evaluation.gaps if evaluation else [],
    }

    if on_activity:
        await on_activity("section_complete", {
            "total_sources": len(sources),
            "total_queries": total_queries_used,
        })

    # Return section + metrics — the merge_dicts reducer on ResearchState
    # will merge them with data from other parallel agents
    return {
        "sections": {section_id: section},
        "search_metrics": {section_id: metrics},
    }


def make_activity_callback(session_id: str | None, section_id: str):
    """Create an on_activity callback that broadcasts via WebSocket.

    Keeps section agent files free of WebSocket imports.
    """
    if not session_id:
        return None

    async def _callback(event: str, data: dict):
        from backend.api.websocket import send_agent_activity
        await send_agent_activity(
            session_id=session_id,
            stage="section_agent",
            event=event,
            section_id=section_id,
            data=data,
        )

    return _callback
