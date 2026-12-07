// The only place a risk record changes state. Each change returns an audit event.
const must = (risk, status, action) => {
  if (!risk || risk.status !== status) throw new Error(`This risk can no longer be ${action}. Reload the page.`);
};

export function open(fields, { id, status, actor, today }) {
  const accepted = status === 'ACCEPTED';
  const risk = {
    ...fields,
    id,
    status,
    createdBy: actor,
    ownerAccountId: fields.ownerAccountId || (accepted ? actor : ''),
    acceptedOn: accepted ? today : '',
    acknowledgedReleases: [],
  };
  return { risk, event: { type: status, actor, note: fields.reason } };
}

export function approve(risk, { actor, today }) {
  must(risk, 'PROPOSED', 'approved');
  if (risk.expiresOn < today) throw new Error('This proposal has expired. Reject it and record it again.');
  const next = { ...risk, status: 'ACCEPTED', acceptedOn: today, ownerAccountId: risk.ownerAccountId || actor, ownerClosed: false };
  return { risk: next, event: { type: 'APPROVED', actor, note: risk.reason } };
}

export function reject(risk, { actor }) {
  must(risk, 'PROPOSED', 'rejected');
  return { risk: { ...risk, status: 'REJECTED' }, event: { type: 'REJECTED', actor, note: '' } };
}

export function renew(risk, changes, { actor, today, releasesSeen }) {
  must(risk, 'ACCEPTED', 'renewed');
  const next = {
    ...risk,
    ...changes,
    ownerAccountId: changes.ownerAccountId || risk.ownerAccountId || actor,
    ownerClosed: false,
    acceptedOn: today,
    acknowledgedReleases: [...new Set([...(risk.acknowledgedReleases || []), ...releasesSeen])].slice(-100),
  };
  return { risk: next, event: { type: 'RENEWED', actor, note: changes.reason } };
}

export function close(risk, { actor, note }) {
  must(risk, 'ACCEPTED', 'closed');
  return { risk: { ...risk, status: 'CLOSED' }, event: { type: 'CLOSED', actor, note } };
}
