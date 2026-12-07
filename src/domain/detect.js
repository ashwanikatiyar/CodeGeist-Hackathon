// Finds sentences that look like an informal security exception.
const SKIPPED = /\b(for now|temporar(y|ily)|workaround|skip(ped|ping)?|disabl(e|ed|ing)|bypass(ed|ing)?|accept(ed|ing)? the risk|hard[- ]?cod(e|ed|ing)|fix (it )?later|allow(ed)? all)\b/i;
const SECURITY = /\b(auth\w*|token|password|secret|credential|encrypt\w*|tls|ssl|certificate|cve-\d+|vulnerab\w*|security|permission|firewall|csrf|cors|rate[- ]?limit\w*|validation|sanitiz\w*|mfa|2fa|api key|risk)\b/i;

export function adfText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  const inner = (node.content || []).map(adfText).join('');
  if (node.type === 'text') return node.text || '';
  return ['paragraph', 'heading', 'hardBreak', 'listItem', 'codeBlock'].includes(node.type) ? inner + '\n' : inner;
}

export function findSentences(text) {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => SKIPPED.test(s) && SECURITY.test(s))
    .map((s) => s.slice(0, 300));
}
