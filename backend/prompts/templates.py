from datetime import datetime

SEARCH_QUERIES = {
    "company_overview": [
        "{company_name} {ticker} business model overview",
        "{company_name} segment revenue breakdown {year}",
        "{company_name} recent news developments {year}",
        "{company_name} management commentary earnings call {year}",
        "{company_name} annual report highlights {year}",
    ],
    "financial_snapshot": [
        "{company_name} {ticker} financial results revenue profit {year}",
        "{company_name} quarterly results {year}",
        "{company_name} debt leverage ratio",
        "{company_name} {ticker} valuation PE EV EBITDA",
        "{company_name} consensus estimates analyst forecast",
    ],
    "key_insights": [
        "{company_name} investment thesis bull case",
        "{company_name} key risks challenges {year}",
        "{company_name} credit rating CRISIL ICRA {year}",
        "{company_name} regulatory risk",
        "{company_name} upcoming catalysts events {year}",
    ],
    "peer_comparison": [
        "{company_name} {ticker} competitors peers industry comparison",
        "{company_name} peer valuation PE EV EBITDA comparison {year}",
        "{company_name} sector peers revenue margin comparison {year}",
        "{company_name} vs competitors financial benchmarking India",
        "{company_name} industry landscape market share peers {year}",
    ],
}

COMPANY_OVERVIEW_PROMPT = """Generate a comprehensive Company Overview section for {company_name} ({ticker}).

Cover the following subsections:
1. **Business Summary** — What the company does, its industry, and market position
2. **Revenue Drivers** — Key products/services driving revenue
3. **Segment Mix** — Business segment breakdown and contribution
4. **Geographic Exposure** — Markets and regions of operation
5. **Recent Developments** — Key news from the past {time_period} months
6. **Management Commentary** — Key quotes or themes from recent earnings calls

{refinement_context}

Use the following search results as your primary data source:

{search_context}

{document_context}

IMPORTANT:
- Cite every factual claim using [Source Title](URL) format
- Use markdown formatting with clear headings (##, ###)
- Include specific numbers, percentages, and dates where available
- If data is not available for a subsection, state this clearly
- End with a "Sources" list containing all cited sources

Respond with ONLY the section content in markdown format."""

FINANCIAL_SNAPSHOT_PROMPT = """Generate a comprehensive Financial Snapshot section for {company_name} ({ticker}).

Cover the following subsections:
1. **Revenue Trend** — Revenue growth trajectory over recent quarters/years
2. **Margin Profile** — Operating margins, EBITDA margins, net margins and trends
3. **Leverage** — Debt-to-equity, net debt, interest coverage
4. **Key Ratios** — PE, EV/EBITDA, ROE, ROCE and peer comparison where available
5. **Consensus vs Actual** — Analyst estimates vs reported numbers

{refinement_context}

Use the following search results as your primary data source:

{search_context}

{document_context}

IMPORTANT:
- Cite every factual claim using [Source Title](URL) format
- Use markdown tables where appropriate for financial data
- Include specific numbers with units (Rs Cr, %, x)
- Compare metrics across time periods where possible
- End with a "Sources" list containing all cited sources

Respond with ONLY the section content in markdown format."""

KEY_INSIGHTS_PROMPT = """Generate a comprehensive Key Insights & Risks section for {company_name} ({ticker}).

Cover the following subsections:
1. **Investment Positives** — Bull case arguments and competitive advantages
2. **Key Risks** — Major risks facing the company (operational, financial, regulatory)
3. **Watch Items** — Issues to monitor over the next {time_period} months
4. **Outlook** — Near-term and medium-term outlook based on available data

{refinement_context}

Use the following search results as your primary data source:

{search_context}

{document_context}

IMPORTANT:
- Cite every factual claim using [Source Title](URL) format
- Use bullet points for clear risk/positive enumeration
- Include credit ratings if available
- Balance positive and negative factors objectively
- End with a "Sources" list containing all cited sources

Respond with ONLY the section content in markdown format."""

PEER_COMPARISON_PROMPT = """Generate a comprehensive Peer Comparison section for {company_name} ({ticker}).

Cover the following subsections:
1. **Peer Set Identification** — Identify the 4-6 most relevant listed peers/competitors in the same sector or industry. Justify why each peer is comparable (similar business model, market cap range, geographic overlap, or product/service overlap).
2. **Relative Valuation** — Compare valuation multiples: trailing PE, forward PE, EV/EBITDA, Price/Book (P/B). Present as a markdown table with the company and each peer as rows. Highlight whether the company trades at a premium or discount and explain why.
3. **Margin Comparison** — Compare profitability metrics: Gross Margin, EBITDA Margin, Net Margin. Present as a markdown table. Note which company leads on each metric and discuss structural reasons for differences.
4. **Growth Comparison** — Compare revenue growth (YoY %), earnings growth (YoY %), and any forward growth estimates. Present as a markdown table. Highlight the company's growth positioning relative to the peer median.
5. **Positioning Summary** — Synthesize the above into a clear 3-5 bullet assessment of where {company_name} stands relative to its peer group: is it a premium/discount name, a growth leader/laggard, and what are its key competitive differentiators?

{refinement_context}

Use the following search results as your primary data source:

{search_context}

{document_context}

IMPORTANT:
- Cite every factual claim using [Source Title](URL) format
- Use markdown tables for all comparative data (valuation, margins, growth)
- Include specific numbers with units (Rs Cr, %, x)
- If peer data is unavailable for a metric, state "N/A" in the table cell
- Always clarify the time period for each data point (e.g., FY24, Q3 FY25, TTM)
- End with a "Sources" list containing all cited sources

Respond with ONLY the section content in markdown format."""

ROUTER_PROMPT = """Analyze the following user message and classify the intent.

User message: {user_message}

Currently available report sections: {available_sections}

Section ID mapping:
- "company_overview" — business summary, revenue drivers, segments, recent news, management
- "financial_snapshot" — revenue, margins, leverage, ratios, consensus
- "key_insights" — investment positives, risks, watch items, outlook
- "peer_comparison" — peer identification, relative valuation, margin/growth comparison

If the user mentions a topic (e.g., "risks", "financials", "peers"), map it to the correct section_id.

Respond with a JSON object:
{{
    "request_type": "initial" | "regenerate" | "follow_up" | "refine",
    "target_section": "company_overview" | "financial_snapshot" | "key_insights" | "peer_comparison" | null,
    "refinement_instructions": "<specific instructions extracted from user message>" | null
}}"""

FOLLOW_UP_PROMPT = """You are an investment research assistant. The user has a question about an existing research report.

Report contents:
{report_context}

User question: {user_message}

Answer the question using information from the report. If the answer requires information not in the report,
state what is available and what is missing. Be specific and cite relevant sections of the report."""

# ---------------------------------------------------------------------------
# Search evaluation: what each section needs to cover
# ---------------------------------------------------------------------------
SECTION_REQUIRED_SUBSECTIONS: dict[str, list[str]] = {
    "company_overview": [
        "Business Summary",
        "Revenue Drivers",
        "Segment Mix",
        "Geographic Exposure",
        "Recent Developments",
        "Management Commentary",
    ],
    "financial_snapshot": [
        "Revenue Trend",
        "Margin Profile",
        "Leverage",
        "Key Ratios",
        "Consensus vs Actual",
    ],
    "key_insights": [
        "Investment Positives",
        "Key Risks",
        "Watch Items",
        "Outlook",
    ],
    "peer_comparison": [
        "Peer Set Identification",
        "Relative Valuation",
        "Margin Comparison",
        "Growth Comparison",
        "Positioning Summary",
    ],
}

SEARCH_EVALUATION_PROMPT = """You are evaluating search results for writing the "{section_title}" section of an investment research report on {company_name} ({ticker}).

The section must cover these subsections:
{required_subsections}

Here are the search results gathered so far:

{search_context}

{document_context}

Evaluate whether these results provide ENOUGH data to write a comprehensive, well-cited section.

Consider:
- Does each required subsection have at least 1-2 concrete data points?
- Are there specific numbers, dates, and metrics available?
- Are there gaps in coverage for key subsections?

If data is insufficient, suggest up to 5 SPECIFIC search queries that would fill the gaps.
Good queries should:
- Target specific missing data points
- Use site: operators for authoritative sources when appropriate
- Be narrow and focused, not broad/generic

Respond as JSON matching this exact schema:
{{
    "sufficient": true or false,
    "confidence": 0.0 to 1.0,
    "gaps": ["list of specific gaps"],
    "additional_queries": ["query1", "query2"],
    "reasoning": "brief explanation"
}}"""


QUICK_PROMPTS = [
    {
        "id": "deeper_risks",
        "label": "Go deeper on risks",
        "action": "refine",
        "target_section": "key_insights",
        "instruction": "Expand the risk analysis with more detail on each risk factor, including potential impact and probability. Add any regulatory or macroeconomic risks not yet covered.",
    },
    {
        "id": "recent_news",
        "label": "Add more recent news",
        "action": "refine",
        "target_section": "company_overview",
        "instruction": "Focus on the most recent 30 days of news and developments. Add any breaking news or recent announcements not yet captured.",
    },
    {
        "id": "concise",
        "label": "Make it more concise",
        "action": "refine",
        "target_section": None,
        "instruction": "Make all sections more concise and focused. Remove redundant information and keep only the most impactful data points.",
    },
    {
        "id": "peer_context",
        "label": "Add peer context",
        "action": "regenerate",
        "target_section": "peer_comparison",
        "instruction": "Regenerate the peer comparison section with the latest peer data and competitive benchmarking.",
    },
    {
        "id": "more_financials",
        "label": "More financial detail",
        "action": "refine",
        "target_section": "financial_snapshot",
        "instruction": "Add more granular financial data including quarterly trends, segment-level financials, and cash flow analysis.",
    },
]


def build_search_queries(section_id: str, company_name: str, ticker: str) -> list[str]:
    """Build search queries for a section, filling in company and year."""
    year = str(datetime.now().year)
    templates = SEARCH_QUERIES.get(section_id, [])
    return [
        t.format(company_name=company_name, ticker=ticker, year=year)
        for t in templates
    ]
