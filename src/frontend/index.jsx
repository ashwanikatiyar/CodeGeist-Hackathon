import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, ButtonGroup, DynamicTable, EmptyState, Heading, Inline,
  LoadingButton, ModalTransition, SectionMessage, Spinner, Stack, Tab, TabList, TabPanel, Tabs, Text, useProductContext, xcss,
} from '@forge/react';
import { byUrgency, call, day, IssueLink, STATES, stateOf, Verdict, keepDates } from './shared.jsx';
import { CloseDialog, HistoryDialog, RecordDialog, RenewDialog } from './dialogs.jsx';

const tile = (backgroundColor) => xcss({ backgroundColor, padding: 'space.200', minWidth: '140px' });
const TILES = [
  { label: 'Not safe', states: ['BROKEN'], style: tile('color.background.danger') },
  { label: 'Needs attention', states: ['WARNING', 'UNKNOWN'], style: tile('color.background.warning') },
  { label: 'Still safe', states: ['HOLDING'], style: tile('color.background.success') },
  { label: 'Fixed, ready to close', states: ['FIXED'], style: tile('color.background.information') },
];

const Summary = ({ risks }) => (
  <Inline space="space.150" shouldWrap>
    {TILES.map((t) => (
      <Box key={t.label} xcss={t.style}>
        <Heading size="xlarge">{String(risks.filter((r) => t.states.includes(stateOf(r))).length)}</Heading>
        <Text>{t.label}</Text>
      </Box>
    ))}
  </Inline>
);

// Few columns with the risk text widest, so the table stays readable beside Jira's sidebar.
const table = (columns, rows, empty) => (
  <DynamicTable
    head={{ cells: columns.map(([content, width], i) => ({ key: `h${i}`, content, width })) }}
    rows={rows.map(({ key, cells }) => ({ key, cells: cells.map((content, i) => ({ key: `c${i}`, content })) }))}
    emptyView={empty}
    rowsPerPage={20}
  />
);

const Details = ({ risk }) => (
  <Stack space="space.050">
    <Text weight="bold">{risk.title}</Text>
    {!risk.restricted && <Text>Accepted because: {risk.reason}</Text>}
    {(risk.verdict?.reasons || []).map((r) => <Text key={r.code}>{`→ ${keepDates(r.text)}`}</Text>)}
    {(risk.sourceIssueKey || risk.fixIssueKey) && (
      <Text>
        {risk.sourceIssueKey && <>Raised in <IssueLink id={risk.sourceIssueKey} /></>}
        {risk.sourceIssueKey && risk.fixIssueKey && ' · '}
        {risk.fixIssueKey && <>Fix <IssueLink id={risk.fixIssueKey} /></>}
      </Text>
    )}
    {risk.area && <Text>{`Watching releases of ${risk.areaType === 'label' ? 'label' : 'component'} "${risk.area}"`}</Text>}
    {risk.restricted && <Text>Linked to an issue you cannot see, so its details are hidden.</Text>}
  </Stack>
);

function App() {
  const context = useProductContext();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [dialog, setDialog] = useState(null);

  // Storage queries can lag a moment behind writes, so apply what the server returned.
  const merge = (...changed) =>
    setData((d) => {
      const byId = new Map(d.risks.map((r) => [r.id, r]));
      changed.forEach((r) => byId.set(r.id, r));
      return { ...d, risks: [...byId.values()] };
    });
  const save = async (name, payload) => merge(await call(name, payload));
  const act = async (label, work) => {
    setBusy(label);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(e.message);
    }
    setBusy('');
  };

  useEffect(() => {
    act('load', async () => setData(await call('overview')));
  }, []);

  if (!context || (!data && !error)) return <Spinner label="Loading risks" />;
  if (!data) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;

  const accepted = data.risks.filter((r) => r.status === 'ACCEPTED').sort(byUrgency);
  const proposed = data.risks.filter((r) => r.status === 'PROPOSED');
  const archived = data.risks.filter((r) => r.status === 'CLOSED' || r.status === 'REJECTED');
  const broken = accepted.filter((r) => stateOf(r) === 'BROKEN').length;
  const nameOf = (id) => data.people.find((p) => p.accountId === id)?.name || 'Unknown user';
  const close = () => setDialog(null);
  const open = (type, risk) => () => setDialog({ type, risk });
  const history = (risk) =>
    risk.restricted ? <Text>Restricted</Text> : <Button appearance="subtle" onClick={open('history', risk)}>History</Button>;
  // Stacked, so the three actions cost one narrow column.
  const actions = (risk) => (
    <Stack space="space.050" alignInline="start">
      {data.isAdmin && !risk.restricted && <Button appearance="subtle" onClick={open('renew', risk)}>Renew</Button>}
      {data.isAdmin && !risk.restricted && <Button appearance="subtle" onClick={open('close', risk)}>Close</Button>}
      {history(risk)}
    </Stack>
  );

  const activeRows = accepted.map((r) => ({
    key: r.id,
    cells: [
      <Verdict risk={r} />,
      <Details risk={r} />,
      <Stack space="space.050">
        <Text>{r.restricted ? 'Hidden' : r.ownerClosed ? 'Account closed' : nameOf(r.ownerAccountId)}</Text>
        <Text>{`Review ${day(r.expiresOn)}`}</Text>
      </Stack>,
      actions(r),
    ],
  }));

  return (
    <Stack space="space.200">
      <Inline spread="space-between" alignBlock="center">
        <Heading size="large">{broken ? `${broken} accepted ${broken === 1 ? 'risk is' : 'risks are'} no longer safe` : 'Accepted security risks'}</Heading>
        <ButtonGroup>
          <LoadingButton isLoading={busy === 'recheck'} onClick={() => act('recheck', async () => merge(...(await call('recheck'))))}>Check now</LoadingButton>
          {data.isAdmin && <Button appearance="primary" onClick={() => setDialog({ type: 'record' })}>Record a risk</Button>}
        </ButtonGroup>
      </Inline>

      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}

      {data.risks.length === 0 ? (
        <EmptyState
          header="No accepted risks yet"
          description={
            data.isAdmin
              ? 'Record one, or load a sample: it creates 4 issues labelled stillsafe-sample in this project and records 2 risks.'
              : 'Only someone with the Administer permission for this space (or a Jira admin) can record risks. Ask them to add you under Space settings.'
          }
          primaryAction={
            data.isAdmin ? (
              <LoadingButton isLoading={busy === 'sample'} onClick={() => act('sample', async () => merge(...(await call('loadSample'))))}>
                Load sample risks
              </LoadingButton>
            ) : undefined
          }
        />
      ) : (
        <Stack space="space.200">
          <Summary risks={accepted} />
          <Tabs id="stillsafe-tabs">
            <TabList>
              <Tab>{`Accepted (${accepted.length})`}</Tab>
              <Tab>{`Waiting for approval (${proposed.length})`}</Tab>
              <Tab>{`Archive (${archived.length})`}</Tab>
            </TabList>
            <TabPanel>
              <Box xcss={xcss({ width: '100%' })}>
                {table([['Verdict', 14], ['Risk', 52], ['Owner', 20], ['', 14]], activeRows, 'Nothing accepted right now.')}
              </Box>
            </TabPanel>
            <TabPanel>
              <Box xcss={xcss({ width: '100%' })}>
                {table(
                  [['Proposal', 65], ['Decision', 35]],
                  proposed.map((r) => ({
                    key: r.id,
                    cells: [
                      <Details risk={r} />,
                      data.isAdmin && !r.restricted ? (
                        <ButtonGroup>
                          <LoadingButton appearance="primary" isLoading={busy === r.id} onClick={() => act(r.id, () => save('approve', { id: r.id }))}>Accept</LoadingButton>
                          <Button onClick={() => act(r.id, () => save('reject', { id: r.id }))}>Reject</Button>
                          {history(r)}
                        </ButtonGroup>
                      ) : history(r),
                    ],
                  })),
                  'No proposals waiting.',
                )}
              </Box>
            </TabPanel>
            <TabPanel>
              <Box xcss={xcss({ width: '100%' })}>
                {table(
                  [['Outcome', 15], ['Risk', 50], ['Raised in', 20], ['', 15]],
                  archived.map((r) => ({
                    key: r.id,
                    cells: [<Text>{r.status === 'CLOSED' ? 'Closed' : 'Rejected'}</Text>, <Text>{r.title}</Text>, <IssueLink id={r.sourceIssueKey} />, history(r)],
                  })),
                  'Nothing archived yet.',
                )}
              </Box>
            </TabPanel>
          </Tabs>
        </Stack>
      )}

      <ModalTransition>
        {dialog?.type === 'record' && <RecordDialog components={data.components} people={data.people} onClose={close} onSave={(p) => save('accept', p)} />}
        {dialog?.type === 'renew' && <RenewDialog risk={dialog.risk} people={data.people} onClose={close} onSave={(p) => save('renew', p)} />}
        {dialog?.type === 'close' && <CloseDialog risk={dialog.risk} onClose={close} onSave={(p) => save('close', p)} />}
        {dialog?.type === 'history' && <HistoryDialog risk={dialog.risk} nameOf={nameOf} onClose={close} />}
      </ModalTransition>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
