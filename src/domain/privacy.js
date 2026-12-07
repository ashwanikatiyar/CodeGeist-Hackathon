// StillSafe stores account IDs and no other profile data. Atlassian asks apps to report
// the IDs they hold and to erase the ones whose accounts have been closed.

// One entry per account, dated from the first time it was stored.
export function heldAccounts(risks, events, now) {
  const since = new Map();
  const hold = (accountId, at) => {
    if (accountId && !(since.get(accountId) <= at)) since.set(accountId, at);
  };
  const created = new Map();
  for (const { value } of events) {
    hold(value.actor, value.at);
    if (value.riskId && !(created.get(value.riskId) <= value.at)) created.set(value.riskId, value.at);
  }
  for (const risk of risks) {
    const at = created.get(risk.id) || now;
    hold(risk.createdBy, at);
    hold(risk.ownerAccountId, at);
  }
  return [...since].map(([accountId, updatedAt]) => ({ accountId, updatedAt }));
}

// Returns the record without closed accounts, or null if it holds none of them.
export function eraseFromRisk(risk, closed) {
  const owner = closed.has(risk.ownerAccountId);
  const creator = closed.has(risk.createdBy);
  if (!owner && !creator) return null;
  return { ...risk, ...(owner && { ownerAccountId: '', ownerClosed: true }), ...(creator && { createdBy: '' }) };
}

export const eraseFromEvent = (event, closed) => (closed.has(event.actor) ? { ...event, actor: '', actorClosed: true } : null);
