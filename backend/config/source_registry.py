"""
Source Registry — default source categories, domains, priorities, and blocklist.

This is the single source of truth for which domains are trusted, which are blocked,
and how search results are categorized and prioritized. The frontend can override
these defaults per research session.
"""

from __future__ import annotations

# ---------------------------------------------------------------------------
# Default source categories (pre-populated in UI, user can toggle/edit)
# ---------------------------------------------------------------------------
SOURCE_CATEGORIES: list[dict] = [
    {
        "id": "filings",
        "name": "Regulatory Filings",
        "enabled": True,
        "priority": 1,
        "domains": [
            "nseindia.com",
            "bseindia.com",
            "sec.gov",
        ],
        "trust_level": "high",
    },
    {
        "id": "credit_ratings",
        "name": "Credit Ratings",
        "enabled": True,
        "priority": 2,
        "domains": [
            "crisil.com",
            "icra.in",
            "careedge.in",
            "indiaratings.co.in",
        ],
        "trust_level": "high",
    },
    {
        "id": "news_tier1",
        "name": "Tier 1 News",
        "enabled": True,
        "priority": 3,
        "domains": [
            "economictimes.indiatimes.com",
            "livemint.com",
            "business-standard.com",
            "bloomberg.com",
            "reuters.com",
            "ft.com",
            "moneycontrol.com",
            "ndtvprofit.com",
        ],
        "trust_level": "medium_high",
    },
    {
        "id": "company_official",
        "name": "Company Official",
        "enabled": True,
        "priority": 4,
        "domains": [],  # auto-detected per company at search time
        "trust_level": "high",
    },
    {
        "id": "industry_reports",
        "name": "Industry Reports",
        "enabled": False,
        "priority": 5,
        "domains": [],
        "trust_level": "medium",
    },
]

# ---------------------------------------------------------------------------
# Default blocklist (hard-blocked, never appear in results)
# ---------------------------------------------------------------------------
DEFAULT_BLOCKLIST: list[str] = [
    "wikipedia.org",
    "quora.com",
    "reddit.com",
    "medium.com",
    "investopedia.com",
    "answers.yahoo.com",
    "wikihow.com",
]


# ---------------------------------------------------------------------------
# Helper functions
# ---------------------------------------------------------------------------

def get_default_registry() -> dict:
    """Return the full default source registry (categories + blocklist)."""
    return {
        "categories": [cat.copy() for cat in SOURCE_CATEGORIES],
        "blocklist": list(DEFAULT_BLOCKLIST),
    }


def build_allowlist_from_registry(registry: dict | None) -> list[str]:
    """Flatten enabled categories into a flat allowlist of domains."""
    if not registry:
        # Fallback: build from defaults
        return _flatten_defaults()

    domains: list[str] = []
    for cat in registry.get("categories", []):
        if cat.get("enabled", True):
            domains.extend(cat.get("domains", []))
    return domains


def build_blocklist_from_registry(registry: dict | None) -> list[str]:
    """Get the blocklist from the registry, falling back to defaults."""
    if registry and "blocklist" in registry:
        return registry["blocklist"]
    return list(DEFAULT_BLOCKLIST)


def build_blocklist_exclusion_query(registry: dict | None) -> str:
    """Build a query fragment like '-site:wikipedia.org -site:quora.com ...'."""
    blocklist = build_blocklist_from_registry(registry)
    return " ".join(f"-site:{d}" for d in blocklist)


def get_category_domains(registry: dict | None, category_id: str) -> list[str]:
    """Get domains for a specific enabled category."""
    if not registry:
        registry = get_default_registry()

    for cat in registry.get("categories", []):
        if cat["id"] == category_id and cat.get("enabled", True):
            return cat.get("domains", [])
    return []


def build_site_operator(domains: list[str]) -> str:
    """Build a 'site:a.com OR site:b.com' operator string from a list of domains."""
    if not domains:
        return ""
    if len(domains) == 1:
        return f"site:{domains[0]}"
    return " OR ".join(f"site:{d}" for d in domains)


def _flatten_defaults() -> list[str]:
    """Flatten default categories into a flat allowlist."""
    domains: list[str] = []
    for cat in SOURCE_CATEGORIES:
        if cat.get("enabled", True):
            domains.extend(cat.get("domains", []))
    return domains
