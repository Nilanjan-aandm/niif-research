"""In-memory template registry for research report templates."""

TEMPLATES: dict[str, dict] = {
    "default_research": {
        "id": "default_research",
        "name": "Full Research Report",
        "description": "Comprehensive 4-section report: Company Overview, Financial Snapshot, Key Insights & Risks, Peer Comparison",
        "sections": [
            "company_overview",
            "financial_snapshot",
            "key_insights",
            "peer_comparison",
        ],
    },
    "quick_analysis": {
        "id": "quick_analysis",
        "name": "Quick Analysis",
        "description": "Focused 2-section report: Company Overview and Key Insights & Risks",
        "sections": [
            "company_overview",
            "key_insights",
        ],
    },
    "financial_deep_dive": {
        "id": "financial_deep_dive",
        "name": "Financial Deep Dive",
        "description": "Finance-focused 3-section report: Company Overview, Financial Snapshot, Peer Comparison",
        "sections": [
            "company_overview",
            "financial_snapshot",
            "peer_comparison",
        ],
    },
}


def get_template(template_id: str) -> dict | None:
    """Get a template by ID."""
    return TEMPLATES.get(template_id)


def list_templates() -> list[dict]:
    """Return all available templates."""
    return list(TEMPLATES.values())


def get_template_sections(template_id: str) -> list[str]:
    """Return the section IDs for a template, falling back to default."""
    t = TEMPLATES.get(template_id)
    return t["sections"] if t else TEMPLATES["default_research"]["sections"]
