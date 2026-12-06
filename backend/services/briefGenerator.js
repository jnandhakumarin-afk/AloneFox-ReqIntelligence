/**
 * Structured 15-Section Project Brief Generator.
 * Strictly preserves separation between verified/confirmed requirements
 * and unverified assumptions or unresolved missing decisions.
 */

/**
 * Generates the 15-section structured project brief from an analysis record.
 * @param {object} analysis
 * @returns {object}
 */
function generateProjectBrief(analysis) {
  const projectName = analysis.project_name || 'Untitled Project';
  const originalRequest = analysis.original_request || '';
  const projectDescription = analysis.project_description || '';

  const confirmed = (analysis.confirmed || []).filter((r) => r.validation_status !== 'rejected');
  const unclear = (analysis.unclear || []).filter((u) => u.validation_status !== 'rejected');
  const missing = (analysis.missing || []).filter((m) => m.validation_status !== 'rejected');
  const conflicts = (analysis.conflicts || []).filter((c) => c.validation_status !== 'rejected');
  const questions = analysis.clarification_questions || [];

  const confirmedCount = confirmed.filter((r) => r.validation_status === 'confirmed').length;
  const pendingCount = confirmed.filter((r) => r.validation_status !== 'confirmed').length;

  const reviewStatus =
    unclear.length === 0 && missing.length === 0 && conflicts.length === 0 && pendingCount === 0
      ? 'Reviewed & Ready for Sign-Off'
      : 'Draft — Pending Client Clarification & Human Review';

  const sections = [
    {
      id: 'project_title',
      title: '1. Project Title',
      content: projectName,
      editable: true,
      custom: false,
    },
    {
      id: 'project_overview',
      title: '2. Project Overview',
      content:
        projectDescription ||
        `Brief review generated from original client submission (${originalRequest.length} characters) via ${analysis.mode_label || 'ALONE FOX Analysis'}.`,
      editable: true,
      custom: false,
    },
    {
      id: 'problem_statement',
      title: '3. Problem Statement (Original Client Request)',
      content: originalRequest,
      editable: false,
      custom: false,
    },
    {
      id: 'project_objectives',
      title: '4. Project Objectives',
      content:
        confirmed.length > 0
          ? confirmed.slice(0, 5).map((r) => `• Deliver: ${r.description}`).join('\n')
          : '• Clarify primary business objectives and MVP deliverables with the client before architecture lock-in.',
      editable: true,
      custom: false,
    },
    {
      id: 'target_users',
      title: '5. Target Users',
      content: extractTargetUsersSummary(originalRequest, missing),
      editable: true,
      custom: false,
    },
    {
      id: 'confirmed_requirements',
      title: '6. Confirmed Requirements',
      content:
        confirmed.length > 0
          ? confirmed
              .map(
                (r) =>
                  `• [${r.id}] (${r.validation_status.toUpperCase()}) ${r.description}\n  Evidence: "${r.evidence}"`
              )
              .join('\n')
          : 'No explicitly confirmed requirements have been verified yet.',
      editable: true,
      custom: false,
    },
    {
      id: 'unclear_requirements',
      title: '7. Unclear Requirements',
      content:
        unclear.length > 0
          ? unclear
              .map(
                (u) =>
                  `• [${u.id}] "${u.original_statement}"\n  Ambiguity: ${u.explanation}\n  Needs: ${u.clarification_needed}`
              )
              .join('\n')
          : 'No unclear or ambiguous statements flagged.',
      editable: true,
      custom: false,
    },
    {
      id: 'missing_decisions',
      title: '8. Missing Decisions',
      content:
        missing.length > 0
          ? missing
              .map(
                (m) =>
                  `• [${m.id}] (${m.priority}) ${m.missing_decision} — ${m.why_it_matters}\n  Evidence: No supporting statement exists in the supplied request.`
              )
              .join('\n')
          : 'All tracked project decision areas appear addressed.',
      editable: true,
      custom: false,
    },
    {
      id: 'potential_conflicts',
      title: '9. Potential Conflicts',
      content:
        conflicts.length > 0
          ? conflicts
              .map(
                (c) =>
                  `• [${c.id}] Potential Conflict:\n  Statement 1: "${c.first_statement}"\n  Statement 2: "${c.second_statement}"\n  Explanation: ${c.explanation}`
              )
              .join('\n')
          : 'No potential conflicts detected.',
      editable: true,
      custom: false,
    },
    {
      id: 'clarification_questions',
      title: '10. Clarification Questions',
      content:
        questions.length > 0
          ? questions.map((q) => `• [${q.id}] (${q.priority}) ${q.question}`).join('\n')
          : 'No outstanding clarification questions.',
      editable: true,
      custom: false,
    },
    {
      id: 'deliverables_checklist',
      title: '11. Deliverables Checklist',
      content: [
        '[ ] Client sign-off on clarification questions',
        '[ ] Confirmed functional & non-functional specification',
        '[ ] Technical architecture & data model approval',
        '[ ] Working application & QA verification',
        '[ ] Deployment & handover documentation',
      ].join('\n'),
      editable: true,
      custom: false,
    },
    {
      id: 'technical_considerations',
      title: '12. Technical Considerations',
      content: buildTechnicalConsiderations(analysis),
      editable: true,
      custom: false,
    },
    {
      id: 'assumptions_requiring_approval',
      title: '13. Assumptions Requiring Approval',
      content:
        unclear.length > 0 || missing.length > 0
          ? [
              'IMPORTANT: The items below are NOT confirmed client requirements and require explicit client approval before implementation:',
              ...unclear.map((u) => `• Clarify "${u.original_statement}" before assuming technical parameters.`),
              ...missing.slice(0, 6).map((m) => `• Pending decision on ${m.area}: ${m.missing_decision}.`),
            ].join('\n')
          : 'No unverified assumptions outstanding.',
      editable: true,
      custom: false,
    },
    {
      id: 'unresolved_decisions',
      title: '14. Unresolved Decisions',
      content:
        missing.length + conflicts.length > 0
          ? [
              ...conflicts.map((c) => `• [${c.id}] Resolve potential conflict: ${c.suggested_question}`),
              ...missing.map((m) => `• [${m.id}] Decide ${m.area}: ${m.suggested_question}`),
            ].join('\n')
          : 'No unresolved decisions.',
      editable: true,
      custom: false,
    },
    {
      id: 'final_review_status',
      title: '15. Final Review Status',
      content: `${reviewStatus}\nHuman Validation Summary: ${confirmedCount} confirmed, ${pendingCount} pending review, ${unclear.length} unclear, ${missing.length} missing decisions, ${conflicts.length} potential conflicts.`,
      editable: true,
      custom: false,
    },
  ];

  return {
    project_name: projectName,
    generated_at: new Date().toISOString(),
    analysis_mode: analysis.analysis_mode || 'ai',
    mode_label: analysis.mode_label || 'ALONE FOX AI Analysis',
    review_status: reviewStatus,
    sections,
  };
}

function extractTargetUsersSummary(originalRequest, missing) {
  const targetMissing = missing.find((m) => m.area === 'Target Users');
  if (targetMissing) {
    return 'Not explicitly specified in client request. Clarification required before finalizing user journeys and role permissions.';
  }
  const matches = originalRequest.match(/\b(customers|students|patients|doctors|buyers|sellers|admins|employees|merchants|freelancers|teams|vendors|users)\b/gi);
  if (matches && matches.length > 0) {
    const unique = [...new Set(matches.map((m) => m.toLowerCase()))];
    return `Identified user groups from client request: ${unique.join(', ')}.`;
  }
  return 'Refer to confirmed requirements and role definitions.';
}

function buildTechnicalConsiderations(analysis) {
  const completeness = analysis.completeness || {};
  const lines = [];
  if (completeness.label) {
    lines.push(`• Completeness Indicator: ${completeness.score}% (${completeness.label})`);
  }
  if (Array.isArray(completeness.missing_areas) && completeness.missing_areas.length > 0) {
    lines.push(`• Architecture areas lacking detail: ${completeness.missing_areas.join(', ')}`);
  }
  lines.push('• Preserve evidence traceability between approved brief items and downstream engineering tickets.');
  return lines.join('\n');
}

module.exports = {
  generateProjectBrief,
};
