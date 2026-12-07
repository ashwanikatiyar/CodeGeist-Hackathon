import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Spinner, Stack, Text } from '@forge/react';
import { byUrgency, call, day, IssueLink, Verdict, keepDates } from './shared.jsx';

function IssuePanel() {
  const [risks, setRisks] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    call('issueRisks').then(setRisks, (e) => setError(e.message));
  }, []);

  if (error) return <Text>{error}</Text>;
  if (!risks) return <Spinner label="Loading risks" />;
  if (!risks.length) return <Text>No accepted risks are linked to this issue.</Text>;

  return (
    <Stack space="space.200">
      {[...risks].sort(byUrgency).map((r) => (
        <Stack key={r.id} space="space.050">
          <Verdict risk={r} />
          <Text weight="bold">{r.title}</Text>
          <Text>{r.restricted ? 'Linked to an issue you cannot see.' : `Accepted because: ${r.reason}`}</Text>
          {(r.verdict?.reasons || []).map((x) => <Text key={x.code}>{`→ ${keepDates(x.text)}`}</Text>)}
          <Text>Review by {day(r.expiresOn)}.</Text>
          {r.fixIssueKey ? <Text>Fix: <IssueLink id={r.fixIssueKey} /></Text> : !r.restricted && <Text>No fix issue linked.</Text>}
        </Stack>
      ))}
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><IssuePanel /></React.StrictMode>);
