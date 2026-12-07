const KEY = /^[A-Z][A-Z0-9_]{1,19}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_ACCEPTANCE_DAYS = 365;
export const DEFAULT_ACCEPTANCE_DAYS = 90;

export const today = () => new Date().toISOString().slice(0, 10);
export const plusDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);

export function projectKey(value) {
  const k = String(value || '').trim().toUpperCase();
  if (!KEY.test(k)) throw new Error('That is not a valid project key.');
  return k;
}

// Issue keys must belong to the same project, so nothing leaks across projects.
export function issueKey(value, project, { required = false } = {}) {
  const k = String(value || '').trim().toUpperCase();
  if (!k && !required) return '';
  if (!k.startsWith(project + '-') || !/^\d+$/.test(k.slice(project.length + 1))) {
    throw new Error(`Issue keys must look like ${project}-123.`);
  }
  return k;
}

export function text(value, name, max) {
  const v = String(value || '').trim();
  if (!v) throw new Error(`${name} is required.`);
  if (v.length > max) throw new Error(`${name} must be ${max} characters or fewer.`);
  return v;
}

// Jira labels cannot contain spaces.
export function label(value) {
  const v = String(value || '').trim();
  if (/\s/.test(v) || v.length > 255) throw new Error('A label is one word without spaces.');
  return v;
}

export function date(value) {
  const v = String(value || '').slice(0, 10);
  const parsed = Date.parse(v + 'T00:00:00Z');
  // Round-trip so that dates like 2027-02-31 are rejected.
  if (!DATE.test(v) || Number.isNaN(parsed) || new Date(parsed).toISOString().slice(0, 10) !== v) {
    throw new Error('Use a real date like 2027-01-31.');
  }
  return v;
}

// A risk acceptance must end, and must not be backdated.
export function expiry(value, now) {
  if (!value) return plusDays(now, DEFAULT_ACCEPTANCE_DAYS);
  const v = date(value);
  if (v < now) throw new Error('The review date cannot be in the past.');
  if (v > plusDays(now, MAX_ACCEPTANCE_DAYS)) throw new Error('A risk can be accepted for at most one year.');
  return v;
}

export function numericId(value) {
  const v = String(value || '');
  if (!/^\d+$/.test(v)) throw new Error('Missing project or issue.');
  return v;
}
