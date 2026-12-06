/**
 * Requirement Completeness Checker.
 * Produces transparent, non-fabricated completeness indicators across 13 core areas.
 * Explicitly labels any numeric indicator as an indicative heuristic score.
 */

const { COMPLETENESS_AREAS } = require('./missingDecisionDetector');

/**
 * Computes area-level completeness breakdown and an indicative heuristic score.
 * Formula: ((completed_count * 1.0) + (unclear_count * 0.4)) / total_areas * 100
 * @param {Array<{ key: string, label: string, status: 'completed'|'unclear'|'missing' }>} areaResults
 * @returns {object}
 */
function evaluateCompleteness(areaResults) {
  const safeAreas = Array.isArray(areaResults) && areaResults.length > 0
    ? areaResults
    : COMPLETENESS_AREAS.map((a) => ({ key: a.key, label: a.label, status: 'missing' }));

  const completedAreas = safeAreas.filter((a) => a.status === 'completed').map((a) => a.label);
  const unclearAreas = safeAreas.filter((a) => a.status === 'unclear').map((a) => a.label);
  const missingAreas = safeAreas.filter((a) => a.status === 'missing').map((a) => a.label);

  const total = safeAreas.length;
  const weighted = completedAreas.length * 1.0 + unclearAreas.length * 0.4;
  const heuristicScore = total > 0 ? Math.round((weighted / total) * 100) : 0;

  let indicator = 'Low Completeness — Major Clarification Needed';
  if (heuristicScore >= 75) {
    indicator = 'High Completeness — Ready for Final Sign-Off';
  } else if (heuristicScore >= 45) {
    indicator = 'Moderate Completeness — Key Decisions Still Needed';
  }

  return {
    score: heuristicScore,
    is_heuristic: true,
    label: 'Indicative Heuristic Score (Not Scientifically Validated)',
    method: 'Weighted 13-area coverage heuristic: (completed * 1.0 + unclear * 0.4) / 13 * 100',
    indicator,
    total_areas: total,
    completed_areas: completedAreas,
    unclear_areas: unclearAreas,
    missing_areas: missingAreas,
    breakdown: safeAreas,
  };
}

module.exports = {
  evaluateCompleteness,
};
