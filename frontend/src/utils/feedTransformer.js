/**
 * Feed Transformer — converts a flat array of agent_activity WebSocket events
 * into a chronological feed of narrated agent actions with handoff dividers.
 */

import { AGENT_IDENTITY } from './sectionMeta';

/**
 * Map stage + section_id to an agent identity key.
 */
function resolveAgentId(stage, sectionId) {
  if (stage === 'router') return 'orchestrator';
  if (stage === 'assembler') return 'qa';
  if (stage === 'section_agent' && sectionId) return sectionId;
  return 'orchestrator';
}

/**
 * Generate a natural language message for a given event.
 * Uses **bold** markers that FeedEntry will render as <strong>.
 */
function generateMessage(event, data, companyName) {
  const name = companyName || 'the company';

  switch (event) {
    case 'intent_classified': {
      if (data.request_type === 'initial') {
        return `Received your request. Assembling the research team for **${name}**.`;
      }
      if (data.request_type === 'regenerate') {
        const section = data.target_section?.replace(/_/g, ' ') || 'the section';
        return `Understood — re-deploying the team to rebuild the **${section}** section.`;
      }
      if (data.request_type === 'refine') {
        const section = data.target_section?.replace(/_/g, ' ') || 'the section';
        return `Passing your feedback along for targeted revisions to **${section}**.`;
      }
      return data.display_label || 'Processing your request.';
    }

    case 'seed_search_start': {
      const n = data.query_count || 0;
      return `Starting research — running **${n} targeted searches** across the web.`;
    }

    case 'seed_search_complete': {
      const n = data.results_count || 0;
      return `Initial sweep complete. Found **${n} sources** to analyze.`;
    }

    case 'evaluation_complete': {
      if (data.sufficient) {
        return 'Reviewed the sources — data quality looks solid. Ready to write.';
      }
      const gaps = data.gaps?.join(', ') || 'some areas';
      return `Reviewed the sources — found gaps in **${gaps}**. Running follow-up searches.`;
    }

    case 'evaluation_skipped':
      return 'Switching to backup search strategy for broader coverage.';

    case 'gap_search_start': {
      const n = data.query_count || 0;
      return `Running **${n} additional searches** to fill the gaps.`;
    }

    case 'gap_search_complete': {
      const total = data.total_results || 0;
      const additional = data.additional_results || 0;
      return `Gap-fill complete. Now working with **${total} sources** total (+${additional} new).`;
    }

    case 'generation_start': {
      const n = data.total_sources_used || 0;
      return `Writing the section, synthesizing insights from **${n} sources**...`;
    }

    case 'section_complete': {
      const sources = data.total_sources || 0;
      const queries = data.total_queries || 0;
      return `Section complete. Cited **${sources} sources** from ${queries} search queries.`;
    }

    case 'validation_complete': {
      const n = data.total_sources || 0;
      const w = data.warnings_count || 0;
      if (w === 0) {
        return `Cross-checking all sections... **${n} sources** verified across the report.`;
      }
      return `Validation complete with ${w} warning(s). ${n} sources verified.`;
    }

    case 'confidence_computed':
      return 'Quality review complete. Report is ready for your review.';

    default:
      return `Processing: ${event}`;
  }
}

/**
 * Extract detail chips from event data.
 */
function extractDetails(event, data) {
  switch (event) {
    case 'seed_search_start':
      return data.query_descriptions || [];
    case 'evaluation_complete':
      return (!data.sufficient && data.gaps?.length) ? data.gaps : [];
    case 'gap_search_start':
      return data.gaps_identified || [];
    default:
      return [];
  }
}

/**
 * Check if a _start event has a matching _complete later in the log.
 */
function hasMatchingComplete(log, startIdx, stage, sectionId, startEvent) {
  const completeEvent = startEvent.replace('_start', '_complete');
  for (let j = startIdx + 1; j < log.length; j++) {
    if (
      log[j].stage === stage &&
      log[j].section_id === sectionId &&
      log[j].event === completeEvent
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Build the complete feed entry array from the activity log.
 *
 * Returns an array of:
 *   { id, agentId, type: 'message'|'handoff'|'completion', message, details[], isActive, timestamp }
 */
export function buildFeedEntries(activityLog, companyName = '') {
  if (!activityLog?.length) return [];

  const entries = [];
  let insertedDispatch = false;
  let insertedQAHandoff = false;
  let routerActiveSections = 0;

  for (let i = 0; i < activityLog.length; i++) {
    const evt = activityLog[i];
    const { stage, event: eventName, section_id, data = {}, timestamp } = evt;
    const agentId = resolveAgentId(stage, section_id);

    // Capture router's active_sections count for the handoff message
    if (eventName === 'intent_classified') {
      routerActiveSections = data.active_sections?.length || 0;
    }

    // Insert handoff divider: Router → Section Agents
    if (stage === 'section_agent' && !insertedDispatch) {
      insertedDispatch = true;
      entries.push({
        id: `handoff-dispatch-${i}`,
        agentId: null,
        type: 'handoff',
        message: routerActiveSections > 1
          ? `Dispatching to ${routerActiveSections} research agents in parallel`
          : 'Dispatching to research agent',
        details: [],
        isActive: false,
        timestamp,
      });
    }

    // Insert handoff divider: Section Agents → QA
    if (stage === 'assembler' && !insertedQAHandoff) {
      insertedQAHandoff = true;
      entries.push({
        id: `handoff-qa-${i}`,
        agentId: null,
        type: 'handoff',
        message: 'Handing off to Quality Assurance',
        details: [],
        isActive: false,
        timestamp,
      });
    }

    // Determine active state: _start events without a matching _complete
    const isStartEvent = eventName.endsWith('_start') || eventName === 'generation_start';
    const isActive = isStartEvent && !hasMatchingComplete(activityLog, i, stage, section_id, eventName);

    // Build the feed entry
    entries.push({
      id: `${agentId}-${eventName}-${i}`,
      agentId,
      type: 'message',
      message: generateMessage(eventName, data, companyName),
      details: extractDetails(eventName, data),
      isActive,
      timestamp: timestamp || Date.now() / 1000,
    });

    // After confidence_computed, add completion marker
    if (eventName === 'confidence_computed') {
      entries.push({
        id: `completion-${i}`,
        agentId: null,
        type: 'completion',
        message: 'All done — your report is ready.',
        details: [],
        isActive: false,
        timestamp,
      });
    }
  }

  return entries;
}

/**
 * Derive current status of each agent from the activity log.
 * Returns { [agentId]: 'idle' | 'active' | 'complete' }
 */
export function deriveAgentStatuses(activityLog) {
  if (!activityLog?.length) return {};

  const statuses = {};

  for (const evt of activityLog) {
    const agentId = resolveAgentId(evt.stage, evt.section_id);
    const eventName = evt.event;

    if (eventName === 'section_complete' || eventName === 'confidence_computed' || eventName === 'intent_classified') {
      statuses[agentId] = 'complete';
    } else if (eventName.endsWith('_start')) {
      statuses[agentId] = 'active';
    } else if (eventName.endsWith('_complete') || eventName.endsWith('_skipped')) {
      // Intermediate completion — still active unless section_complete overrides
      if (statuses[agentId] !== 'complete') {
        statuses[agentId] = 'active';
      }
    }
  }

  return statuses;
}
