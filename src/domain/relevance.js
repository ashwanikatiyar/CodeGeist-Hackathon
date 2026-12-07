// Which accepted risks can a Jira issue event change? Avoids re-checking everything on every edit.
export function affectedBy(risk, { issueId, changedFields }) {
  if (risk.fixIssueId === issueId) return true;
  if (!risk.area) return false;
  if (!changedFields) return true; // created or deleted: no changelog to inspect
  return changedFields.some((f) => /component|labels|fix ?version/i.test(f));
}

export function readIssueEvent(event) {
  const items = event.changelog?.items;
  return {
    projectId: String(event.issue?.fields?.project?.id || ''),
    issueId: String(event.issue?.id || ''),
    changedFields: items ? items.map((i) => i.fieldId || i.field || '') : null,
  };
}
