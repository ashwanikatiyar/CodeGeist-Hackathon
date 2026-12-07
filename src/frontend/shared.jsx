import React from 'react';
import { Inline, Link, Lozenge, Text } from '@forge/react';
import { invoke } from '@forge/bridge';

export const STATES = {
  BROKEN: { label: 'Not safe', look: 'removed', order: 0 },
  UNKNOWN: { label: 'Could not check', look: 'moved', order: 1 },
  WARNING: { label: 'Expiring', look: 'moved', order: 2 },
  HOLDING: { label: 'Still safe', look: 'success', order: 3 },
  FIXED: { label: 'Fixed', look: 'new', order: 4 },
};
export const stateOf = (risk) => risk.verdict?.state || 'UNKNOWN';
export const byUrgency = (a, b) => STATES[stateOf(a)].order - STATES[stateOf(b)].order || a.expiresOn.localeCompare(b.expiresOn);

export async function call(name, payload) {
  const res = /** @type {any} */ (await invoke(name, payload));
  if (!res.ok) throw new Error(res.error);
  return res.data;
}

// Inline keeps the lozenge its own width instead of stretching across a narrow panel.
export const Verdict = ({ risk }) => (
  <Inline>
    {risk.status === 'PROPOSED' ? (
      <Lozenge appearance="new">Proposed</Lozenge>
    ) : (
      <Lozenge isBold appearance={STATES[stateOf(risk)].look}>{STATES[stateOf(risk)].label}</Lozenge>
    )}
  </Inline>
);

// Non-breaking hyphens, so a date never wraps in a narrow column.
export const day = (date) => String(date || '').replaceAll('-', '\u2011');
export const keepDates = (text) => text.replace(/\d{4}-\d{2}-\d{2}/g, day);

export const IssueLink = ({ id }) => (id ? <Link href={`/browse/${id}`}>{id}</Link> : <Text>None</Text>);
