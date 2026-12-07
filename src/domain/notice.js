// Decides whether a verdict is news. Each distinct breakage is announced once.
const codes = (verdict) =>
  verdict.reasons.flatMap((r) => {
    if (r.severity !== 'broken') return [];
    return r.versions ? r.versions.map((v) => `${r.code}@${v}`) : [r.code];
  });

export function decideNotice(previous, verdict) {
  const current = verdict.state === 'FIXED' ? ['FIXED'] : codes(verdict);
  const announce = current.some((c) => !previous.includes(c));
  // While any check is failing, remember old breakages so a flaky API cannot repeat a comment.
  const incomplete = verdict.reasons.some((r) => r.severity === 'unknown');
  const next = incomplete ? [...new Set([...previous, ...current])] : current;
  // Something was wrong before and nothing is now: worth a line in the history, not a comment.
  const recovered = previous.length > 0 && next.length === 0;
  return { announce, next, recovered };
}
