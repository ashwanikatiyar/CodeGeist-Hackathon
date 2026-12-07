// Sample scenario for a first run and for judges. The rules still compute every verdict.
import { plusDays } from './validate.js';

export const SAMPLE_ISSUES = {
  source: {
    summary: 'Admin API has no rate limit',
    description: 'Anyone with a valid session can call the admin API without limits. The gateway covers it for now.',
  },
  fix: { summary: 'Add rate limiting to the admin API', description: 'The promised fix for the missing rate limit.' },
  old: { summary: 'Partner integration still needs TLS 1.0', description: 'One partner cannot upgrade yet.' },
  buried: {
    summary: 'Checkout webhook fails for some orders',
    description: 'We temporarily disabled the webhook signature validation to unblock orders. Fix later.',
  },
};

export function sampleRisks({ projectId, issues, today }) {
  const link = (prefix, issue) => ({ [`${prefix}IssueKey`]: issue?.key || '', [`${prefix}IssueId`]: issue?.id || '' });
  const base = { projectId, area: '', ownerAccountId: '' };
  return [
    {
      fields: {
        ...base,
        title: 'Sample: admin API without a rate limit',
        reason: 'The gateway limits requests until the fix ships.',
        ...link('source', issues.source),
        ...link('fix', issues.fix),
        expiresOn: plusDays(today, 90),
      },
      acceptedOn: today,
    },
    {
      fields: {
        ...base,
        title: 'Sample: TLS 1.0 kept for one partner',
        reason: 'The partner promised to upgrade within 90 days.',
        ...link('source', issues.old),
        ...link('fix', null),
        expiresOn: plusDays(today, -30),
      },
      acceptedOn: plusDays(today, -120),
    },
  ];
}
