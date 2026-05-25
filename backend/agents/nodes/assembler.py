import logging
import re
from datetime import datetime, timezone

from backend.models.state import ResearchState

logger = logging.getLogger(__name__)

# Confidence score weights
WEIGHT_SECTION_CONFIDENCE = 0.40
WEIGHT_CITATION_DENSITY = 0.20
WEIGHT_PRIMARY_SOURCE_RATIO = 0.15
WEIGHT_SEARCH_COVERAGE = 0.15
WEIGHT_GAP_RESOLUTION = 0.10

# Domains considered "primary" (high-trust) sources
PRIMARY_SOURCE_DOMAINS = {
    "nseindia.com", "bseindia.com", "sec.gov",
    "crisil.com", "icra.in", "careedge.in", "indiaratings.co.in",
}

# Citation density target: at least 1 citation per ~500 chars of content
CITATION_DENSITY_TARGET = 500


def _compute_section_confidence_avg(search_metrics: dict) -> float:
    """Average of per-section evaluation_confidence from the search pipeline."""
    confidences = []
    for metrics in search_metrics.values():
        conf = metrics.get("evaluation_confidence")
        if conf is not None:
            confidences.append(conf)
    return sum(confidences) / len(confidences) if confidences else 0.5


def _compute_citation_density(sections: dict) -> float:
    """Ratio of citation count to content length, normalized against target."""
    total_chars = 0
    total_citations = 0
    url_pattern = re.compile(r'\[[^\]]+\]\([^)]+\)')

    for section in sections.values():
        content = section.get("content", "")
        total_chars += len(content)
        total_citations += len(url_pattern.findall(content))

    if total_chars == 0:
        return 0.0

    expected_citations = total_chars / CITATION_DENSITY_TARGET
    if expected_citations == 0:
        return 1.0

    return min(total_citations / expected_citations, 1.0)


def _compute_primary_source_ratio(sections: dict) -> float:
    """Fraction of sources from high-trust domains, normalized so 30% = 1.0."""
    total_sources = 0
    primary_count = 0

    for section in sections.values():
        for source in section.get("sources", []):
            total_sources += 1
            url = source.get("url", "")
            for domain in PRIMARY_SOURCE_DOMAINS:
                if domain in url:
                    primary_count += 1
                    break

    if total_sources == 0:
        return 0.0

    ratio = primary_count / total_sources
    return min(ratio / 0.30, 1.0)


def _compute_search_coverage(search_metrics: dict) -> float:
    """Fraction of sections where the search pipeline deemed results sufficient."""
    if not search_metrics:
        return 0.5

    sufficient_count = 0
    total = 0

    for metrics in search_metrics.values():
        sufficient = metrics.get("evaluation_sufficient")
        if sufficient is not None:
            total += 1
            if sufficient:
                sufficient_count += 1

    return sufficient_count / total if total > 0 else 0.5


def _compute_gap_resolution(search_metrics: dict) -> float:
    """Fraction of sections where identified gaps were addressed."""
    if not search_metrics:
        return 0.5

    scores = []
    for metrics in search_metrics.values():
        gaps = metrics.get("gaps_identified", [])
        gap_queries = metrics.get("gap_queries", 0)

        if not gaps:
            scores.append(1.0)
        elif gap_queries > 0:
            scores.append(0.7)
        else:
            scores.append(0.0)

    return sum(scores) / len(scores) if scores else 0.5


def compute_confidence_score(sections: dict, search_metrics: dict) -> tuple[float, dict]:
    """Compute the overall AI confidence score and its breakdown.

    Returns (overall_score, breakdown_dict) where overall_score is 0.0-1.0.
    """
    section_confidence_avg = _compute_section_confidence_avg(search_metrics)
    citation_density = _compute_citation_density(sections)
    primary_source_ratio = _compute_primary_source_ratio(sections)
    search_coverage = _compute_search_coverage(search_metrics)
    gap_resolution = _compute_gap_resolution(search_metrics)

    overall = (
        WEIGHT_SECTION_CONFIDENCE * section_confidence_avg
        + WEIGHT_CITATION_DENSITY * citation_density
        + WEIGHT_PRIMARY_SOURCE_RATIO * primary_source_ratio
        + WEIGHT_SEARCH_COVERAGE * search_coverage
        + WEIGHT_GAP_RESOLUTION * gap_resolution
    )

    overall = max(0.0, min(1.0, overall))

    breakdown = {
        "section_confidence_avg": round(section_confidence_avg, 3),
        "citation_density": round(citation_density, 3),
        "primary_source_ratio": round(primary_source_ratio, 3),
        "search_coverage": round(search_coverage, 3),
        "gap_resolution": round(gap_resolution, 3),
    }

    return round(overall, 3), breakdown


async def assembler_node(state: ResearchState) -> dict:
    """Validate all sections, compute confidence score, and add metadata."""
    from backend.api.websocket import send_agent_activity

    session_id = state.get("session_id")
    sections = state.get("sections", {})
    search_metrics = state.get("search_metrics", {})
    total_sources = 0
    warnings = []

    for section_id, section in sections.items():
        if not section.get("content"):
            warnings.append(f"Section '{section_id}' has empty content")

        sources = section.get("sources", [])
        if not sources:
            warnings.append(f"Section '{section_id}' has no citations")
        total_sources += len(sources)

    for w in warnings:
        logger.warning(f"[assembler] {w}")

    if not warnings:
        logger.info(f"[assembler] All sections validated. Total sources: {total_sources}")

    if session_id:
        await send_agent_activity(
            session_id, "assembler", "validation_complete", data={
                "warnings_count": len(warnings),
                "total_sources": total_sources,
            },
        )

    # Compute confidence score
    confidence_score, confidence_breakdown = compute_confidence_score(sections, search_metrics)
    logger.info(f"[assembler] AI Confidence Score: {confidence_score} | Breakdown: {confidence_breakdown}")

    if session_id:
        await send_agent_activity(
            session_id, "assembler", "confidence_computed", data={
                "score": confidence_score,
                "breakdown": confidence_breakdown,
            },
        )

    return {
        "metadata": {
            "company_name": state.get("company_name", ""),
            "ticker": state.get("ticker", ""),
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "total_sources": total_sources,
            "template_id": state.get("template_id", "default_research"),
            "ai_confidence_score": confidence_score,
            "confidence_breakdown": confidence_breakdown,
        }
    }
