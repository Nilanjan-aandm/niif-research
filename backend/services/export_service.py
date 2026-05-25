import logging
import os
import re

import markdown
from jinja2 import Environment, FileSystemLoader

logger = logging.getLogger(__name__)

# Template directory
TEMPLATE_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "templates")


def _convert_links_to_numbered_refs(content_html: str, ref_counter_start: int = 1):
    """Replace <a href="URL">Title</a> with Title<sup>[N]</sup> and collect references.

    Returns (processed_html, references_list, next_counter).
    Each reference is {"number": N, "title": "...", "url": "..."}.
    """
    references = []
    counter = ref_counter_start

    def replacer(match):
        nonlocal counter
        url = match.group(1)
        title = match.group(2)
        ref_num = counter
        references.append({"number": ref_num, "title": title, "url": url})
        counter += 1
        return f'{title}<sup>[{ref_num}]</sup>'

    # Match <a href="URL">Title</a> — handles both single and double quotes
    pattern = r'<a\s+href=["\']([^"\']+)["\'][^>]*>([^<]+)</a>'
    processed = re.sub(pattern, replacer, content_html)
    return processed, references, counter


def _collect_appendix_sources(sections_data: list) -> list:
    """Collect and deduplicate all sources across sections for the appendix.

    Returns list of {"title": "...", "url": "...", "date": "...", "sections": ["..."]}.
    """
    seen_urls = {}
    for section in sections_data:
        section_title = section["title"]
        for source in section.get("sources", []):
            url = source.get("url", "")
            if url in seen_urls:
                seen_urls[url]["sections"].append(section_title)
            else:
                seen_urls[url] = {
                    "title": source.get("title", url),
                    "url": url,
                    "date": source.get("date", ""),
                    "sections": [section_title],
                }
    return list(seen_urls.values())


async def export_html(
    sections: dict,
    company_name: str,
    ticker: str,
    generated_at: str,
    metadata: dict | None = None,
    citation_style: str = "numbered",
    source_placement: str = "appendix",
) -> str:
    """Render report sections as a styled HTML page using Jinja2.

    Args:
        citation_style: "numbered" (superscript [N] refs) or "hyperlinks" (clickable links)
        source_placement: "per_section", "appendix", or "both"
    """
    logger.info(f"[export_html] Starting HTML rendering for {company_name} ({ticker})")
    logger.info(f"[export_html] Sections available: {list(sections.keys())}")

    # Convert markdown content to HTML for each section
    html_sections = []
    ref_counter = 1
    all_numbered_refs = []

    for section_id in ["company_overview", "financial_snapshot", "key_insights", "peer_comparison"]:
        section = sections.get(section_id)
        if not section:
            continue

        content_html = markdown.markdown(
            section["content"],
            extensions=["tables", "fenced_code"],
        )

        # Process citation style
        section_refs = []
        if citation_style == "numbered":
            content_html, section_refs, ref_counter = _convert_links_to_numbered_refs(
                content_html, ref_counter
            )
            all_numbered_refs.extend(section_refs)

        html_sections.append({
            "title": section["title"],
            "content_html": content_html,
            "sources": section.get("sources", []),
            "numbered_refs": section_refs,
        })

    # Build appendix sources (deduplicated)
    appendix_sources = []
    if source_placement in ("appendix", "both"):
        if citation_style == "numbered" and all_numbered_refs:
            appendix_sources = all_numbered_refs
        else:
            appendix_sources = _collect_appendix_sources(html_sections)

    # Load and render Jinja2 template
    logger.info(f"[export_html] Rendering template with {len(html_sections)} sections, {len(appendix_sources)} appendix sources")
    env = Environment(loader=FileSystemLoader(TEMPLATE_DIR))
    template = env.get_template("report_template.html")

    html_content = template.render(
        company_name=company_name,
        ticker=ticker,
        generated_at=generated_at,
        sections=html_sections,
        ai_confidence_score=metadata.get("ai_confidence_score") if metadata else None,
        citation_style=citation_style,
        source_placement=source_placement,
        appendix_sources=appendix_sources,
    )
    logger.info(f"[export_html] HTML rendered ({len(html_content)} chars)")
    return html_content


async def export_pdf(
    sections: dict,
    company_name: str,
    ticker: str,
    generated_at: str,
    metadata: dict | None = None,
    citation_style: str = "numbered",
    source_placement: str = "appendix",
) -> bytes:
    """Generate a PDF from report sections using Jinja2 + xhtml2pdf."""
    html_content = await export_html(
        sections=sections,
        company_name=company_name,
        ticker=ticker,
        generated_at=generated_at,
        metadata=metadata,
        citation_style=citation_style,
        source_placement=source_placement,
    )

    import io
    from xhtml2pdf import pisa

    logger.info("[export_pdf] Converting HTML to PDF via xhtml2pdf...")
    result_buffer = io.BytesIO()
    pisa_status = pisa.CreatePDF(io.StringIO(html_content), dest=result_buffer)

    if pisa_status.err:
        raise RuntimeError(f"PDF generation failed with {pisa_status.err} errors")

    pdf_bytes = result_buffer.getvalue()
    logger.info(f"[export_pdf] PDF generated for {company_name} ({len(pdf_bytes)} bytes)")
    return pdf_bytes
