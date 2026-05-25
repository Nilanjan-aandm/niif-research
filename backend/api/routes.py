import logging
import time

from fastapi import APIRouter, BackgroundTasks, HTTPException, UploadFile
from fastapi.responses import HTMLResponse, Response

from backend.agents.graph import SECTION_NODE_NAMES, get_graph_state, graph, stream_research
from backend.api.websocket import (
    send_agent_activity,
    send_complete,
    send_error,
    send_follow_up_response,
    send_section_update,
    send_status,
)
from backend.config.source_registry import get_default_registry
from backend.config.template_registry import list_templates as list_all_templates
from backend.models.schemas import (
    RefineRequest,
    ReportMetadata,
    ReportResponse,
    ResearchRequest,
    ResearchResponse,
    SectionEditRequest,
    TemplateInfo,
)
from backend.services.export_service import export_html, export_pdf
from backend.services.session_service import (
    add_uploaded_doc,
    create_session,
    get_session,
    get_uploaded_docs,
    update_session_status,
)
from backend.tools.document_parser import parse_document, validate_upload

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1")


@router.get("/health")
async def health_check():
    return {"status": "healthy", "version": "0.1.0"}


@router.get("/templates")
async def list_templates():
    return [
        TemplateInfo(id=t["id"], name=t["name"], description=t["description"], sections=t["sections"])
        for t in list_all_templates()
    ]


@router.get("/sources/defaults")
async def get_source_defaults():
    """Return the default source registry for frontend pre-population."""
    return get_default_registry()


@router.post("/research", response_model=ResearchResponse)
async def start_research(request: ResearchRequest, background_tasks: BackgroundTasks):
    """Start a new research session."""
    # Resolve source config: use user-provided or fall back to defaults
    source_config = None
    if request.source_config:
        source_config = request.source_config.model_dump()

    session_id = create_session(
        company_name=request.company_name,
        ticker=request.ticker,
        template_id=request.template_id,
        source_config=source_config,
    )

    # Run research in background
    background_tasks.add_task(
        _execute_research,
        session_id=session_id,
        company_name=request.company_name,
        ticker=request.ticker,
        template_id=request.template_id,
        time_period_months=request.time_period_months,
    )

    return ResearchResponse(
        session_id=session_id,
        status="processing",
        message=f"Research started for {request.company_name} ({request.ticker})",
    )


async def _execute_research(
    session_id: str,
    company_name: str,
    ticker: str,
    template_id: str,
    time_period_months: int,
):
    """Execute the research graph and stream section updates via WebSocket as each agent completes."""
    start_time = time.time()
    update_session_status(session_id, "running")

    try:
        await send_status(session_id, "router", "running", "Analyzing request...")

        # Get source config from session (may be None for defaults)
        session = get_session(session_id)
        source_config = session.get("source_config") if session else None

        input_state = {
            "session_id": session_id,
            "company_name": company_name,
            "ticker": ticker,
            "template_id": template_id,
            "time_period_months": time_period_months,
            "source_config": source_config,
            "messages": [{"role": "user", "content": f"Generate a research report for {company_name} ({ticker})"}],
            "uploaded_docs": get_uploaded_docs(session_id),
            "sections": {},
            "search_results_cache": {},
            "search_metrics": {},
        }

        # Stream the graph — send section updates as each agent node completes
        total_sources = 0
        assembler_metadata = {}

        async for node_name, node_output in stream_research(session_id, input_state):
            if node_name == "router":
                await send_status(session_id, "router", "completed", "Request analyzed")
                req_type = node_output.get("current_request_type", "initial")
                target = node_output.get("target_section")

                # Emit router activity for Behind the Scenes panel
                _INTENT_LABELS = {
                    "initial": "New Research Report",
                    "regenerate": "Re-researching",
                    "refine": "Revising based on your feedback",
                    "follow_up": "Answering your question",
                }
                display_label = _INTENT_LABELS.get(req_type, req_type)
                if req_type == "regenerate" and target:
                    section_label = target.replace("_", " ").title()
                    display_label = f"Re-researching {section_label}"
                elif req_type == "refine" and target:
                    section_label = target.replace("_", " ").title()
                    display_label = f"Revising {section_label} based on your feedback"

                # Count how many sections will be processed
                active_sections = []
                if req_type in ("initial",):
                    active_sections = [n.replace("_agent", "") for n in SECTION_NODE_NAMES]
                elif target:
                    active_sections = [target]

                await send_agent_activity(
                    session_id, "router", "intent_classified", data={
                        "request_type": req_type,
                        "display_label": display_label,
                        "target_section": target,
                        "active_sections": active_sections,
                    },
                )

                # Signal which agents are about to run
                if req_type in ("initial", "regenerate", "refine"):
                    for agent_name in SECTION_NODE_NAMES:
                        if not target or agent_name == f"{target}_agent":
                            label = agent_name.replace("_agent", "").replace("_", " ")
                            await send_status(session_id, agent_name, "running", f"Researching {label}...")

            elif node_name in SECTION_NODE_NAMES:
                # Section agent finished — push its section to the UI immediately
                sections = node_output.get("sections", {})
                for section_id, section in sections.items():
                    await send_section_update(session_id, section)
                    total_sources += len(section.get("sources", []))
                label = node_name.replace("_agent", "").replace("_", " ")
                await send_status(session_id, node_name, "completed", f"Completed {label}")

            elif node_name == "assembler":
                assembler_metadata = node_output.get("metadata", {})

        elapsed = time.time() - start_time
        await send_complete(
            session_id,
            elapsed,
            total_sources,
            ai_confidence_score=assembler_metadata.get("ai_confidence_score"),
            confidence_breakdown=assembler_metadata.get("confidence_breakdown"),
        )
        update_session_status(session_id, "completed")

    except Exception as e:
        logger.error(f"Research failed for session {session_id}: {e}", exc_info=True)
        await send_error(session_id, str(e))
        update_session_status(session_id, "error")


@router.post("/research/{session_id}/refine", response_model=ResearchResponse)
async def refine_research(
    session_id: str,
    request: RefineRequest,
    background_tasks: BackgroundTasks,
):
    """Refine, regenerate, or follow up on an existing research session."""
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    background_tasks.add_task(
        _execute_refinement,
        session_id=session_id,
        message=request.message,
        target_section=request.target_section,
        action=request.action,
    )

    return ResearchResponse(
        session_id=session_id,
        status="processing",
        message=f"Processing {request.action} request",
    )


async def _execute_refinement(
    session_id: str,
    message: str,
    target_section: str | None,
    action: str,
):
    """Execute a refinement/follow-up and stream updates as each node completes."""
    start_time = time.time()
    update_session_status(session_id, "running")

    try:
        await send_status(session_id, "router", "running", "Analyzing request...")

        # Build input with new message, uploaded docs, and source config
        session = get_session(session_id)
        source_config = session.get("source_config") if session else None

        input_state = {
            "session_id": session_id,
            "messages": [{"role": "user", "content": message}],
            "uploaded_docs": get_uploaded_docs(session_id),
            "source_config": source_config,
        }

        if target_section:
            input_state["target_section"] = target_section
        if action == "regenerate":
            input_state["current_request_type"] = "regenerate"
            input_state["target_section"] = target_section
        elif action == "refine" and target_section:
            input_state["current_request_type"] = "refine"
            input_state["target_section"] = target_section
            input_state["refinement_instructions"] = message

        # Stream the graph — handle section updates and follow-up responses as they arrive
        total_sources = 0
        is_follow_up = action == "follow_up"
        assembler_metadata = {}

        async for node_name, node_output in stream_research(session_id, input_state):
            if node_name == "router":
                await send_status(session_id, "router", "completed", "Request analyzed")
                req_type = node_output.get("current_request_type", "follow_up")
                is_follow_up = req_type == "follow_up"
                tgt = node_output.get("target_section")

                # Emit router activity for Behind the Scenes panel
                _INTENT_LABELS = {
                    "initial": "New Research Report",
                    "regenerate": "Re-researching",
                    "refine": "Revising based on your feedback",
                    "follow_up": "Answering your question",
                }
                display_label = _INTENT_LABELS.get(req_type, req_type)
                if req_type == "regenerate" and tgt:
                    section_label = tgt.replace("_", " ").title()
                    display_label = f"Re-researching {section_label}"
                elif req_type == "refine" and tgt:
                    section_label = tgt.replace("_", " ").title()
                    display_label = f"Revising {section_label} based on your feedback"

                active_sections = []
                if req_type == "initial":
                    active_sections = [n.replace("_agent", "") for n in SECTION_NODE_NAMES]
                elif tgt:
                    active_sections = [tgt]

                await send_agent_activity(
                    session_id, "router", "intent_classified", data={
                        "request_type": req_type,
                        "display_label": display_label,
                        "target_section": tgt,
                        "active_sections": active_sections,
                    },
                )

                if not is_follow_up:
                    for agent_name in SECTION_NODE_NAMES:
                        if not tgt or agent_name == f"{tgt}_agent":
                            label = agent_name.replace("_agent", "").replace("_", " ")
                            await send_status(session_id, agent_name, "running", f"Researching {label}...")

            elif node_name in SECTION_NODE_NAMES:
                sections = node_output.get("sections", {})
                for section_id, section in sections.items():
                    await send_section_update(session_id, section)
                    total_sources += len(section.get("sources", []))
                label = node_name.replace("_agent", "").replace("_", " ")
                await send_status(session_id, node_name, "completed", f"Completed {label}")

            elif node_name == "follow_up_responder":
                # Extract AI message from the node output
                messages = node_output.get("messages", [])
                for msg in reversed(messages):
                    if hasattr(msg, "type") and msg.type == "ai":
                        await send_follow_up_response(session_id, msg.content)
                        break

            elif node_name == "assembler":
                assembler_metadata = node_output.get("metadata", {})

        if not is_follow_up:
            elapsed = time.time() - start_time
            await send_complete(
                session_id,
                elapsed,
                total_sources,
                ai_confidence_score=assembler_metadata.get("ai_confidence_score"),
                confidence_breakdown=assembler_metadata.get("confidence_breakdown"),
            )

        update_session_status(session_id, "completed")

    except Exception as e:
        logger.error(f"Refinement failed for session {session_id}: {e}", exc_info=True)
        await send_error(session_id, str(e))
        update_session_status(session_id, "error")


@router.post("/research/{session_id}/upload")
async def upload_document(session_id: str, file: UploadFile):
    """Upload a document to a research session."""
    filename = file.filename or "unknown"
    logger.info(f"[upload] File upload: {filename} for session {session_id}")

    session = get_session(session_id)
    if not session:
        logger.warning(f"[upload] Session {session_id} not found")
        raise HTTPException(status_code=404, detail="Session not found")

    # Read file
    file_bytes = await file.read()
    logger.info(f"[upload] Read {len(file_bytes)} bytes from {filename}")

    # Validate
    is_valid, error_msg = validate_upload(filename, len(file_bytes))
    if not is_valid:
        logger.warning(f"[upload] Validation failed for {filename}: {error_msg}")
        raise HTTPException(status_code=400, detail=error_msg)

    # Parse
    try:
        doc = parse_document(filename, file_bytes)
    except ValueError as e:
        logger.error(f"[upload] Parse failed for {filename}: {e}")
        raise HTTPException(status_code=400, detail=str(e))

    # Persist to session storage so docs are available for research/refinement
    add_uploaded_doc(session_id, doc)
    total = len(get_uploaded_docs(session_id))
    logger.info(f"[upload] {filename} parsed as {doc['doc_type']} ({len(doc['content'])} chars). Total docs: {total}")

    return {
        "status": "uploaded",
        "filename": filename,
        "doc_type": doc["doc_type"],
        "content_length": len(doc["content"]),
        "total_docs": total,
    }


@router.patch("/research/{session_id}/sections/{section_id}")
async def edit_section(session_id: str, section_id: str, request: SectionEditRequest):
    """Manually edit a section's content."""
    logger.info(f"[edit] Section edit: {section_id} in session {session_id}")

    session = get_session(session_id)
    if not session:
        logger.warning(f"[edit] Session {session_id} not found")
        raise HTTPException(status_code=404, detail="Session not found")

    state = await get_graph_state(session_id)
    if not state or not state.get("sections", {}).get(section_id):
        logger.warning(f"[edit] Section {section_id} not found in session {session_id}")
        raise HTTPException(status_code=404, detail="Section not found")

    from datetime import datetime, timezone

    existing_section = state["sections"][section_id]
    updated_section = {
        **existing_section,
        "content": request.content,
        "is_user_edited": True,
        "last_updated": datetime.now(timezone.utc).isoformat(),
    }

    # Persist to LangGraph checkpoint state
    config = {"configurable": {"thread_id": session_id}}
    graph.update_state(config, {"sections": {section_id: updated_section}})

    return {"status": "updated", "section_id": section_id, "is_user_edited": True}


@router.get("/research/{session_id}/report", response_model=ReportResponse)
async def get_report(session_id: str):
    """Get the current report state for a session."""
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    state = await get_graph_state(session_id)
    if not state:
        raise HTTPException(status_code=404, detail="No report data available")

    sections = state.get("sections", {})
    metadata_state = state.get("metadata", {})

    total_sources = sum(
        len(s.get("sources", []))
        for s in sections.values()
    )

    metadata = ReportMetadata(
        company_name=metadata_state.get("company_name", session["company_name"]),
        ticker=metadata_state.get("ticker", session["ticker"]),
        generated_at=metadata_state.get("generated_at", session["created_at"]),
        total_sources=total_sources,
        template_id=session["template_id"],
        ai_confidence_score=metadata_state.get("ai_confidence_score"),
        confidence_breakdown=metadata_state.get("confidence_breakdown"),
    )

    return ReportResponse(sections=sections, metadata=metadata)


@router.get("/research/{session_id}/export/pdf")
async def export_report_pdf(
    session_id: str,
    citation_style: str = "numbered",
    source_placement: str = "appendix",
):
    """Export the report as PDF with configurable citation and source options."""
    logger.info(f"[export] PDF export requested for session {session_id} (citation={citation_style}, placement={source_placement})")

    session = get_session(session_id)
    if not session:
        logger.warning(f"[export] Session {session_id} not found")
        raise HTTPException(status_code=404, detail="Session not found")

    state = await get_graph_state(session_id)
    if not state or not state.get("sections"):
        logger.warning(f"[export] No report data for session {session_id}")
        raise HTTPException(status_code=404, detail="No report data available for export")

    sections = state["sections"]
    metadata = state.get("metadata", {})
    company_name = metadata.get("company_name", session["company_name"])
    logger.info(f"[export] Generating PDF for {company_name} — {len(sections)} sections")

    try:
        pdf_bytes = await export_pdf(
            sections=sections,
            company_name=company_name,
            ticker=metadata.get("ticker", session["ticker"]),
            generated_at=metadata.get("generated_at", session["created_at"]),
            metadata=metadata,
            citation_style=citation_style,
            source_placement=source_placement,
        )
    except Exception as e:
        logger.error(f"[export] PDF generation failed for session {session_id}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {e}")

    logger.info(f"[export] PDF ready for {company_name} ({len(pdf_bytes)} bytes)")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{company_name}_Research_Report.pdf"'
        },
    )


@router.get("/research/{session_id}/export/html")
async def export_report_html(
    session_id: str,
    citation_style: str = "numbered",
    source_placement: str = "appendix",
):
    """Export the report as a styled HTML page (for browser print-to-PDF)."""
    logger.info(f"[export] HTML export requested for session {session_id}")

    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    state = await get_graph_state(session_id)
    if not state or not state.get("sections"):
        raise HTTPException(status_code=404, detail="No report data available for export")

    sections = state["sections"]
    metadata = state.get("metadata", {})
    company_name = metadata.get("company_name", session["company_name"])

    try:
        html_content = await export_html(
            sections=sections,
            company_name=company_name,
            ticker=metadata.get("ticker", session["ticker"]),
            generated_at=metadata.get("generated_at", session["created_at"]),
            metadata=metadata,
            citation_style=citation_style,
            source_placement=source_placement,
        )
    except Exception as e:
        logger.error(f"[export] HTML generation failed for session {session_id}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"HTML generation failed: {e}")

    logger.info(f"[export] HTML ready for {company_name} ({len(html_content)} chars)")
    return HTMLResponse(content=html_content)
