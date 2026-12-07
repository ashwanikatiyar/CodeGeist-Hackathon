// Pure verdict logic: no Forge calls, so it can be unit tested.
export const RELEASE_WINDOW_DAYS = 14;
export const EXPIRY_WARNING_DAYS = 7;

const ABANDONED = ["won't do", "won't fix", 'wont do', 'wont fix', 'declined', 'rejected', 'abandoned', 'duplicate', 'cannot reproduce'];

const normalise = (s) => (s || '').toLowerCase().replace(/’/g, "'").trim();
export const isAbandoned = (name) => ABANDONED.includes(normalise(name));

export function daysBetween(from, to) {
  return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000);
}

export function evaluate(risk, facts, today) {
  const reasons = [];
  const add = (severity, code, text, extra) => reasons.push({ severity, code, text, ...extra });
  const fix = facts.fix;
  const fixName = fix?.key || risk.fixIssueKey;
  const abandoned = fix?.status === 'ok' && (isAbandoned(fix.resolution) || isAbandoned(fix.statusName));

  // A completed fix removes the risk, whatever else is true.
  if (fix?.status === 'ok' && fix.done && !abandoned) {
    return { state: 'FIXED', reasons: [{ severity: 'info', code: 'FIX_DONE', text: `${fixName} is done. This risk can be closed.` }] };
  }

  if (abandoned) add('broken', 'FIX_ABANDONED', `The promised fix ${fixName} was closed without being done.`);
  if (fix?.status === 'missing') add('broken', 'FIX_MISSING', `The promised fix ${fixName} was deleted or is no longer visible.`);
  if (fix?.status === 'error') add('unknown', 'FIX_UNKNOWN', `Could not check ${fixName}.`);

  const left = daysBetween(today, risk.expiresOn);
  if (left < 0) add('broken', 'EXPIRED', `The acceptance expired on ${risk.expiresOn}.`);
  else if (left <= EXPIRY_WARNING_DAYS) add('warning', 'EXPIRING', `The acceptance expires on ${risk.expiresOn}.`);

  if (risk.ownerClosed) add('broken', 'OWNER_INACTIVE', "The risk owner's account was closed.");
  if (facts.owner?.status === 'ok' && !facts.owner.active) add('broken', 'OWNER_INACTIVE', "The risk owner's account is deactivated.");
  if (facts.owner?.status === 'error') add('unknown', 'OWNER_UNKNOWN', 'Could not check the risk owner.');

  const releases = facts.releases;
  if (releases) {
    // Releases an admin has already reviewed and re-accepted do not count again.
    const seen = new Set(risk.acknowledgedReleases || []);
    const shipped = new Set();
    const shipping = new Set();
    for (const r of releases.items || []) {
      if (!r.releaseDate || seen.has(r.version)) continue;
      if (r.released && r.releaseDate >= risk.acceptedOn) shipped.add(r.version);
      if (!r.released && daysBetween(today, r.releaseDate) <= RELEASE_WINDOW_DAYS) shipping.add(r.version);
    }
    const list = (set) => [...set].sort();
    if (shipped.size) add('broken', 'SHIPPED_UNFIXED', `"${risk.area}" shipped in ${list(shipped).join(', ')} with the risk still open.`, { versions: list(shipped) });
    if (shipping.size) add('broken', 'SHIPPING_UNFIXED', `"${risk.area}" is due to ship in ${list(shipping).join(', ')} with the risk still open.`, { versions: list(shipping) });
    // Never report a clean result from a partial or failed search.
    if (releases.status === 'error') add('unknown', 'RELEASES_UNKNOWN', 'Could not check every release.');
  }

  const has = (severity) => reasons.some((r) => r.severity === severity);
  const state = has('broken') ? 'BROKEN' : has('unknown') ? 'UNKNOWN' : has('warning') ? 'WARNING' : 'HOLDING';
  const rank = { broken: 0, unknown: 1, warning: 2 };
  return { state, reasons: reasons.sort((a, b) => rank[a.severity] - rank[b.severity]) };
}
