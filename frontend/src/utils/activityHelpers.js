/**
 * Activity Helpers — transforms a flat array of agent_activity events
 * into structured state for the Behind the Scenes panel.
 */

// Human-friendly labels for confidence breakdown keys
const BREAKDOWN_LABELS = {
  section_confidence_avg: 'Research Depth',
  citation_density: 'Citation Quality',
  primary_source_ratio: 'Source Authority',
  search_coverage: 'Coverage Completeness',
  gap_resolution: 'Gap Resolution',
};

/**
 * Maps a confidence breakdown key to a human-friendly label.
 */
export function getBreakdownLabel(key) {
  return BREAKDOWN_LABELS[key] || key;
}

/**
 * Phase ordering for progress calculation.
 */
const PHASE_ORDER = ['seed_search', 'evaluation', 'gap_search', 'generation', 'complete'];

/**
 * Derive structured activity state from a flat event array.
 *
 * Returns:
 * {
 *   router: { requestType, displayLabel, activeSections, completed },
 *   sections: { [sectionId]: { currentPhase, phases: { seed, eval, gap, gen }, completed } },
 *   assembler: { validation, confidence },
 *   overallProgress: 0-100,
 *   isComplete: boolean,
 * }
 */
export function deriveActivityState(activityLog) {
  const state = {
    router: null,
    sections: {},
    assembler: { validation: null, confidence: null },
    overallProgress: 0,
    isComplete: false,
  };

  if (!activityLog || activityLog.length === 0) return state;

  for (const event of activityLog) {
    const { stage, event: eventName, section_id, data } = event;

    if (stage === 'router' && eventName === 'intent_classified') {
      state.router = {
        requestType: data.request_type,
        displayLabel: data.display_label,
        targetSection: data.target_section,
        activeSections: data.active_sections || [],
        completed: true,
      };
    }

    if (stage === 'section_agent' && section_id) {
      if (!state.sections[section_id]) {
        state.sections[section_id] = {
          currentPhase: 'waiting',
          phases: {
            seed: { status: 'pending', data: null },
            eval: { status: 'pending', data: null },
            gap: { status: 'pending', data: null },
            gen: { status: 'pending', data: null },
          },
          completed: false,
        };
      }

      const sec = state.sections[section_id];

      switch (eventName) {
        case 'seed_search_start':
          sec.currentPhase = 'seed_search';
          sec.phases.seed = { status: 'active', data };
          break;
        case 'seed_search_complete':
          sec.phases.seed = { status: 'complete', data };
          break;
        case 'evaluation_complete':
          sec.currentPhase = 'evaluation';
          sec.phases.eval = { status: 'complete', data };
          break;
        case 'evaluation_skipped':
          sec.currentPhase = 'evaluation';
          sec.phases.eval = { status: 'skipped', data };
          break;
        case 'gap_search_start':
          sec.currentPhase = 'gap_search';
          sec.phases.gap = { status: 'active', data };
          break;
        case 'gap_search_complete':
          sec.phases.gap = { status: 'complete', data };
          break;
        case 'generation_start':
          sec.currentPhase = 'generation';
          sec.phases.gen = { status: 'active', data };
          break;
        case 'section_complete':
          sec.currentPhase = 'complete';
          sec.phases.gen = { status: 'complete', data: sec.phases.gen.data };
          sec.completed = true;
          break;
      }
    }

    if (stage === 'assembler') {
      if (eventName === 'validation_complete') {
        state.assembler.validation = data;
      }
      if (eventName === 'confidence_computed') {
        state.assembler.confidence = data;
        state.isComplete = true;
      }
    }
  }

  // Calculate overall progress
  state.overallProgress = computeProgress(state);

  return state;
}

/**
 * Compute overall progress percentage (0-100).
 *
 * Breakdown:
 *   - Router: 5%
 *   - Sections: 85% (divided equally among active sections, each with 4 phases)
 *   - Assembler: 10%
 */
function computeProgress(state) {
  let progress = 0;

  // Router contribution (5%)
  if (state.router?.completed) {
    progress += 5;
  }

  // Section contribution (85% total)
  const activeSections = state.router?.activeSections || [];
  const sectionCount = Math.max(activeSections.length, 1);
  const perSection = 85 / sectionCount;

  for (const sectionId of activeSections) {
    const sec = state.sections[sectionId];
    if (!sec) continue;

    const phaseWeights = { seed: 0.25, eval: 0.2, gap: 0.2, gen: 0.35 };
    let sectionProgress = 0;

    for (const [phase, weight] of Object.entries(phaseWeights)) {
      const phaseState = sec.phases[phase];
      if (phaseState.status === 'complete' || phaseState.status === 'skipped') {
        sectionProgress += weight;
      } else if (phaseState.status === 'active') {
        sectionProgress += weight * 0.5;
      }
    }

    progress += perSection * sectionProgress;
  }

  // Assembler contribution (10%)
  if (state.assembler.validation) {
    progress += 5;
  }
  if (state.assembler.confidence) {
    progress += 5;
  }

  return Math.min(Math.round(progress), 100);
}

/**
 * Get the total search count across all sections.
 */
export function getTotalSearches(activityState) {
  let total = 0;
  for (const sec of Object.values(activityState.sections)) {
    if (sec.phases.seed.data?.query_count) {
      total += sec.phases.seed.data.query_count;
    }
    if (sec.phases.gap.data?.query_count) {
      total += sec.phases.gap.data.query_count;
    }
  }
  return total;
}

/**
 * Get the total results evaluated across all sections.
 */
export function getTotalResultsEvaluated(activityState) {
  let total = 0;
  for (const sec of Object.values(activityState.sections)) {
    if (sec.phases.seed.data?.results_count) {
      total += sec.phases.seed.data.results_count;
    }
    if (sec.phases.gap.data?.additional_results) {
      total += sec.phases.gap.data.additional_results;
    }
  }
  return total;
}
