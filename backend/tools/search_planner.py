"""
Search Planner — builds targeted seed queries using site: operators
from the user-configured (or default) source registry.

Instead of 5 generic queries per section, this builds 2-3 targeted queries
that use Google site: operators to restrict results to enabled categories.
"""

from __future__ import annotations

from datetime import datetime

from backend.config.source_registry import (
    build_blocklist_exclusion_query,
    build_site_operator,
    get_category_domains,
    get_default_registry,
)

# ---------------------------------------------------------------------------
# Seed query templates per section
#
# Each template can use:
#   {company}  — company name
#   {ticker}   — stock ticker
#   {year}     — current year
#   {site_op}  — site: operators built from a specific category
#   {block_op} — -site: operators built from the blocklist
# ---------------------------------------------------------------------------

SECTION_SEED_TEMPLATES: dict[str, list[dict]] = {
    "company_overview": [
        {
            "template": "{company} {ticker} annual results filing {site_op}",
            "category": "filings",
            "description": "Company filings from exchanges",
        },
        {
            "template": "{company} {ticker} recent news developments {year} {site_op}",
            "category": "news_tier1",
            "description": "Recent news from tier-1 outlets",
        },
        {
            "template": "{company} {ticker} business model revenue segments overview {year} {block_op}",
            "category": None,  # general search with blocklist exclusion
            "description": "General business overview",
        },
    ],
    "financial_snapshot": [
        {
            "template": "{company} {ticker} quarterly results financial statements {year} {site_op}",
            "category": "filings",
            "description": "Financial filings from exchanges",
        },
        {
            "template": "{company} credit rating rationale {year} {site_op}",
            "category": "credit_ratings",
            "description": "Credit rating rationales",
        },
        {
            "template": "{company} {ticker} revenue profit valuation PE EBITDA {year} {block_op}",
            "category": None,
            "description": "Valuation and financial metrics",
        },
    ],
    "key_insights": [
        {
            "template": "{company} credit rating outlook risks {year} {site_op}",
            "category": "credit_ratings",
            "description": "Risk factors from rating agencies",
        },
        {
            "template": "{company} {ticker} investment thesis risks challenges {year} {site_op}",
            "category": "news_tier1",
            "description": "Investment thesis and risk news",
        },
        {
            "template": "{company} {ticker} upcoming catalysts regulatory risk outlook {year} {block_op}",
            "category": None,
            "description": "Catalysts and outlook",
        },
    ],
    "peer_comparison": [
        {
            "template": "{company} {ticker} competitors peers industry comparison {year} {site_op}",
            "category": "news_tier1",
            "description": "Peer identification from tier-1 news",
        },
        {
            "template": "{company} {ticker} peer valuation multiples PE EV EBITDA comparison {year} {site_op}",
            "category": "filings",
            "description": "Valuation benchmarking from filings/exchanges",
        },
        {
            "template": "{company} sector peers revenue margin growth comparison India {year} {block_op}",
            "category": None,
            "description": "Financial benchmarking across peers",
        },
    ],
}


def get_seed_query_descriptions(section_id: str) -> list[str]:
    """Return plain English descriptions of the seed queries for a section.

    Used by the activity panel to show users what kind of sources are being searched.
    """
    templates = SECTION_SEED_TEMPLATES.get(section_id, [])
    return [tmpl["description"] for tmpl in templates]


def build_seed_queries(
    section_id: str,
    company_name: str,
    ticker: str,
    source_config: dict | None = None,
) -> list[str]:
    """Build 2-3 targeted seed queries for a section using site: operators.

    Each query targets a specific source category (filings, ratings, news)
    via Google site: operators built from the enabled categories in source_config.
    The last query per section is always a general query with -site: blocklist.
    """
    if source_config is None:
        source_config = get_default_registry()

    year = str(datetime.now().year)
    templates = SECTION_SEED_TEMPLATES.get(section_id, [])
    queries: list[str] = []

    for tmpl in templates:
        category_id = tmpl.get("category")

        if category_id:
            # Build site: operator from the enabled domains for this category
            domains = get_category_domains(source_config, category_id)
            if not domains:
                # Category disabled or has no domains — skip this query
                continue
            site_op = build_site_operator(domains)
        else:
            site_op = ""

        block_op = build_blocklist_exclusion_query(source_config)

        query = tmpl["template"].format(
            company=company_name,
            ticker=ticker,
            year=year,
            site_op=site_op,
            block_op=block_op,
        ).strip()

        # Clean up double spaces from empty placeholders
        query = " ".join(query.split())
        queries.append(query)

    # Ensure we always have at least 1 query (general fallback)
    if not queries:
        block_op = build_blocklist_exclusion_query(source_config)
        queries.append(
            f"{company_name} {ticker} overview {year} {block_op}".strip()
        )

    return queries
