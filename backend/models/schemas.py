from typing import Any, Literal
from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Source configuration models
# ---------------------------------------------------------------------------

class SourceCategoryConfig(BaseModel):
    """A single source category (e.g. 'filings', 'credit_ratings')."""
    id: str
    name: str
    enabled: bool = True
    domains: list[str] = Field(default_factory=list)
    priority: int = 5
    trust_level: str = "medium"


class SourceRegistryConfig(BaseModel):
    """Full source configuration sent from the frontend."""
    categories: list[SourceCategoryConfig] = Field(default_factory=list)
    blocklist: list[str] = Field(default_factory=list)


class SearchEvaluation(BaseModel):
    """LLM's assessment of whether seed search results are sufficient."""
    sufficient: bool = Field(
        description="True if the available data is enough to write a comprehensive section"
    )
    confidence: float = Field(
        ge=0.0, le=1.0,
        description="Confidence in data sufficiency (0.0-1.0)"
    )
    gaps: list[str] = Field(
        default_factory=list,
        description="Specific information gaps identified"
    )
    additional_queries: list[str] = Field(
        default_factory=list,
        description="Specific search queries to fill identified gaps (max 5)"
    )
    reasoning: str = Field(
        default="",
        description="Brief explanation of what is missing and why"
    )


# ---------------------------------------------------------------------------
# Research request / response models
# ---------------------------------------------------------------------------

class ResearchRequest(BaseModel):
    company_name: str
    ticker: str
    template_id: str = "default_research"
    time_period_months: int = 12
    source_config: SourceRegistryConfig | None = None


class ResearchResponse(BaseModel):
    session_id: str
    status: str
    message: str


class RefineRequest(BaseModel):
    message: str
    target_section: str | None = None
    action: Literal["follow_up", "regenerate", "refine"] = "follow_up"


class ConfidenceBreakdown(BaseModel):
    """Breakdown of the AI confidence score components."""
    section_confidence_avg: float = Field(ge=0.0, le=1.0, description="Average of per-section evaluation confidence scores")
    citation_density: float = Field(ge=0.0, le=1.0, description="Ratio of cited sources to content length")
    primary_source_ratio: float = Field(ge=0.0, le=1.0, description="Ratio of high-trust sources to total sources")
    search_coverage: float = Field(ge=0.0, le=1.0, description="Fraction of sections with sufficient search results")
    gap_resolution: float = Field(ge=0.0, le=1.0, description="Fraction of identified gaps that were resolved")


class ReportMetadata(BaseModel):
    company_name: str
    ticker: str
    generated_at: str
    total_sources: int
    template_id: str
    ai_confidence_score: float | None = None
    confidence_breakdown: ConfidenceBreakdown | None = None


class ReportResponse(BaseModel):
    sections: dict[str, Any]
    metadata: ReportMetadata


class SectionEditRequest(BaseModel):
    """Request to manually edit a section's content."""
    content: str = Field(min_length=1, description="The edited markdown content")


class TemplateInfo(BaseModel):
    id: str
    name: str
    description: str
    sections: list[str]
