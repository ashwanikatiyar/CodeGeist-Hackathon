// Key layout. Each kind of data has its own writer, so a check can never overwrite a person's change:
//   risk:{project}:{id}              the record      (written by people)
//   verdict:{project}:{id}           latest check    (written by checks, can always be recomputed)
//   notice:{project}:{id}            announced codes (written only by the queue consumer)
//   event:{project}:{id}:{time-rand} audit trail     (append only, except privacy erasure)
export function createStore(kv, { newId, now }) {
  const key = (kind, projectId, id) => `${kind}:${projectId}:${id}`;
  return {
    getRisk: (projectId, id) => kv.get(key('risk', projectId, id)),
    saveRisk: (risk) => kv.set(key('risk', risk.projectId, risk.id), risk),
    listRisks: (projectId) => kv.list(projectId ? `risk:${projectId}:` : 'risk:'),
    saveVerdict: (risk, verdict) => kv.set(key('verdict', risk.projectId, risk.id), { riskId: risk.id, ...verdict }),
    getVerdict: (projectId, id) => kv.get(key('verdict', projectId, id)),
    async getNotice(risk) {
      return (await kv.get(key('notice', risk.projectId, risk.id)))?.codes || [];
    },
    saveNotice: (risk, codes) => kv.set(key('notice', risk.projectId, risk.id), { codes }),
    appendEvent(risk, event) {
      const at = now();
      return kv.set(`${key('event', risk.projectId, risk.id)}:${at}-${newId()}`, { ...event, riskId: risk.id, at });
    },
    // For privacy erasure only, the one case where the audit trail is rewritten.
    allEvents: () => kv.entries('event:'),
    replaceEvent: (eventKey, event) => kv.set(eventKey, event),
    async listEvents(projectId, id) {
      return (await kv.list(`${key('event', projectId, id)}:`)).sort((a, b) => b.at.localeCompare(a.at));
    },
  };
}
