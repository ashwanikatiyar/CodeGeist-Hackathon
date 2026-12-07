// A risk quotes its linked issues, so it must not reveal more than Jira itself would.
const linked = (risk) => [risk.sourceIssueId, risk.fixIssueId].filter(Boolean);
export const linkedIds = (risks) => [...new Set(risks.flatMap(linked))];

// Restricted means: the issue exists (the app reads it) but this person cannot. A deleted issue is
// invisible to both, and must stay visible as a broken promise.
export const hiddenIds = (ids, userSees, appSees) => new Set(ids.filter((id) => appSees.has(id) && !userSees.has(id)));
export const isRestricted = (risk, hidden) => linked(risk).some((id) => hidden.has(id));

// Keep the verdict and the date, drop every detail.
export function redact({ id, projectId, status, expiresOn, verdict }) {
  return {
    id,
    projectId,
    status,
    expiresOn,
    restricted: true,
    title: 'Restricted risk',
    reason: '',
    sourceIssueKey: '',
    fixIssueKey: '',
    ownerAccountId: '',
    verdict: verdict ? { state: verdict.state, reasons: [], checkedAt: verdict.checkedAt } : null,
  };
}
