import asyncio
import logging
from urllib.parse import urlparse

import requests

from backend.config import settings
from backend.config.source_registry import (
    DEFAULT_BLOCKLIST,
    build_allowlist_from_registry,
    build_blocklist_from_registry,
)

logger = logging.getLogger(__name__)

# Legacy constants kept as fallback (used when no source_config provided)
ALLOWLIST = [
    # News
    "economictimes.indiatimes.com",
    "livemint.com",
    "business-standard.com",
    "bloomberg.com",
    "reuters.com",
    "ft.com",
    "moneycontrol.com",
    "ndtvprofit.com",
    # Filings
    "nseindia.com",
    "bseindia.com",
    "sec.gov",
    # Rating Agencies
    "crisil.com",
    "icra.in",
    "careedge.in",
    "indiaratings.co.in",
]

BLOCKLIST = [
    "wikipedia.org",
    "quora.com",
    "reddit.com",
    "medium.com",
    "investopedia.com",
]


def extract_domain(url: str) -> str:
    """Extract domain from a URL."""
    try:
        parsed = urlparse(url)
        return parsed.netloc.lower()
    except Exception:
        return ""


def filter_search_results(
    results: list[dict],
    source_config: dict | None = None,
) -> list[dict]:
    """Filter search results to only include allowlisted domains.

    Applies strict source filtering:
    1. Blocklisted domains are always dropped (takes precedence over allowlist).
    2. Only results from allowlisted domains are kept.
    3. All non-allowlisted, non-blocklisted results are dropped.

    If source_config is provided, allowlist and blocklist are built dynamically
    from the user's configured categories. Otherwise falls back to hardcoded defaults.
    """
    if source_config:
        allowlist = build_allowlist_from_registry(source_config)
        blocklist = build_blocklist_from_registry(source_config)
    else:
        allowlist = ALLOWLIST
        blocklist = BLOCKLIST

    if not allowlist:
        logger.warning(
            "Allowlist is empty (all source categories may be disabled). "
            "All search results will be filtered out."
        )

    filtered = []
    seen_urls = set()
    blocked_count = 0
    non_allowlisted_count = 0

    for r in results:
        url = r.get("link", "")
        if url in seen_urls:
            continue
        seen_urls.add(url)

        domain = extract_domain(url)

        # Hard block (checked first — blocklist overrides allowlist)
        if any(blocked in domain for blocked in blocklist):
            blocked_count += 1
            logger.debug("Blocked (blocklist): %s", domain)
            continue

        # Strict allowlist: only keep results from allowlisted domains
        is_allowed = any(allowed in domain for allowed in allowlist)
        if not is_allowed:
            non_allowlisted_count += 1
            logger.debug("Dropped (not in allowlist): %s", domain)
            continue

        r["is_primary_source"] = True
        filtered.append(r)

    if blocked_count or non_allowlisted_count:
        logger.info(
            "Source filtering: kept=%d, blocked=%d, dropped_non_allowlisted=%d",
            len(filtered), blocked_count, non_allowlisted_count,
        )

    # Sort by search position (all surviving results are from allowlisted domains)
    return sorted(filtered, key=lambda x: x.get("position", 99))


def deduplicate_results(existing: list[dict], new: list[dict]) -> list[dict]:
    """Merge two result lists, deduplicating by URL. Keeps highest priority version."""
    seen = {r["url"] for r in existing}
    merged = list(existing)
    for r in new:
        if r["url"] not in seen:
            seen.add(r["url"])
            merged.append(r)
    return sorted(
        merged,
        key=lambda x: (not x.get("is_primary_source", False), x.get("position", 99)),
    )


async def search(
    query: str,
    num_results: int | None = None,
    source_config: dict | None = None,
) -> list[dict]:
    """Execute a single Serper.dev search and return filtered results."""
    if num_results is None:
        num_results = settings.MAX_SEARCH_RESULTS_PER_QUERY

    payload = {
        "q": query,
        "gl": "in",
        "hl": "en",
        "num": num_results,
    }
    headers = {
        "X-API-KEY": settings.SERPAPI_API_KEY,
        "Content-Type": "application/json",
    }

    max_retries = 3
    for attempt in range(max_retries):
        try:
            loop = asyncio.get_event_loop()
            resp = await loop.run_in_executor(
                None,
                lambda: requests.post(
                    "https://google.serper.dev/search",
                    headers=headers,
                    json=payload,
                    timeout=30,
                ),
            )
            resp.raise_for_status()
            result = resp.json()
            organic = result.get("organic", [])

            # Normalize Serper response to our internal format
            for i, r in enumerate(organic):
                r["position"] = r.get("position", i + 1)

            filtered = filter_search_results(organic, source_config=source_config)

            return [
                {
                    "title": r.get("title", ""),
                    "url": r.get("link", ""),
                    "snippet": r.get("snippet", ""),
                    "date": r.get("date", ""),
                    "position": r.get("position", 99),
                    "is_primary_source": r.get("is_primary_source", False),
                }
                for r in filtered
            ]
        except Exception as e:
            if attempt < max_retries - 1:
                wait = attempt + 1  # 1s, 2s
                logger.warning(
                    f"Search attempt {attempt + 1} failed for '{query}': {e}. "
                    f"Retrying in {wait}s..."
                )
                await asyncio.sleep(wait)
            else:
                logger.error(
                    f"Search failed after {max_retries} attempts for '{query}': {e}"
                )
                return []


async def batch_search(
    queries: list[str],
    source_config: dict | None = None,
) -> list[dict]:
    """Execute multiple searches in parallel and return deduplicated results."""
    tasks = [search(q, source_config=source_config) for q in queries]
    results_lists = await asyncio.gather(*tasks, return_exceptions=True)

    all_results = []
    seen_urls = set()

    for results in results_lists:
        if isinstance(results, Exception):
            logger.error(f"Batch search error: {results}")
            continue
        for r in results:
            if r["url"] not in seen_urls:
                seen_urls.add(r["url"])
                all_results.append(r)

    # Sort: primary sources first, then by position
    return sorted(
        all_results,
        key=lambda x: (not x.get("is_primary_source", False), x.get("position", 99)),
    )
