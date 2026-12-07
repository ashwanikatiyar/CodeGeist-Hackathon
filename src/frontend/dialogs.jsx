import React, { useEffect, useState } from 'react';
import {
  Box, Button, DatePicker, Form, Label, LoadingButton, Modal, ModalBody, ModalFooter, ModalHeader, ModalTitle,
  Select, SectionMessage, Spinner, Stack, Text, TextArea, Textfield, useForm,
} from '@forge/react';
import { call, day } from './shared.jsx';

const option = (value, label = value) => ({ label, value });

// One modal form: shows server errors inside the dialog and stays open until the save works.
function FormDialog({ title, submitLabel, fields, onSubmit, onClose }) {
  const { register, handleSubmit, getFieldId, formState } = useForm();
  const [error, setError] = useState('');
  const submit = async (values) => {
    setError('');
    try {
      await onSubmit(values);
      onClose();
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <Modal onClose={onClose} width="medium">
      <Form onSubmit={handleSubmit(submit)}>
        <ModalHeader><ModalTitle>{title}</ModalTitle></ModalHeader>
        <ModalBody>
          <Stack space="space.150">
            {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}
            {fields.map(({ name, label, kind, required, options, placeholder }) => {
              const props = register(name, { required: !!required });
              return (
                <Box key={name}>
                  <Label labelFor={getFieldId(name)}>{required ? `${label} *` : label}</Label>
                  {kind === 'area' && <TextArea {...props} />}
                  {kind === 'date' && <DatePicker {...props} placeholder={placeholder} />}
                  {kind === 'select' && <Select {...props} isClearable options={options} />}
                  {!kind && <Textfield {...props} placeholder={placeholder} />}
                </Box>
              );
            })}
          </Stack>
        </ModalBody>
        <ModalFooter>
          <Button appearance="subtle" onClick={onClose}>Cancel</Button>
          <LoadingButton appearance="primary" type="submit" isLoading={formState.isSubmitting}>{submitLabel}</LoadingButton>
        </ModalFooter>
      </Form>
    </Modal>
  );
}

const ownerField = (people) => ({ name: 'owner', label: 'Risk owner', kind: 'select', options: people.map((p) => option(p.accountId, p.name)) });

export const RecordDialog = ({ components, people, onSave, onClose }) => (
  <FormDialog
    title="Record an accepted risk"
    submitLabel="Accept risk"
    onClose={onClose}
    onSubmit={(values) => onSave({ ...values, area: values.area?.value, ownerAccountId: values.owner?.value })}
    fields={[
      { name: 'title', label: 'What risk are you accepting?', required: true },
      { name: 'reason', label: 'Why is it acceptable for now?', kind: 'area', required: true },
      { name: 'sourceIssueKey', label: 'Issue where it was raised', placeholder: 'SHOP-1' },
      { name: 'fixIssueKey', label: 'Issue that will fix it', placeholder: 'SHOP-2' },
      ...(components.length ? [{ name: 'area', label: 'Affected component', kind: 'select', options: components.map((c) => option(c)) }] : []),
      { name: 'label', label: components.length ? 'Or a label on the affected work' : 'Label on the affected work (watched for releases)', placeholder: 'payments' },
      ownerField(people),
      { name: 'expiresOn', label: 'Review by (default 90 days, at most one year)', kind: 'date', placeholder: 'Leave empty for 90 days' },
    ]}
  />
);

export const RenewDialog = ({ risk, people, onSave, onClose }) => (
  <FormDialog
    title={`Renew: ${risk.title}`}
    submitLabel="Accept again"
    onClose={onClose}
    onSubmit={(values) => onSave({ ...values, id: risk.id, ownerAccountId: values.owner?.value })}
    fields={[
      { name: 'reason', label: 'Why is it still acceptable?', kind: 'area', required: true },
      { name: 'fixIssueKey', label: 'New fix issue (leave empty to keep the current one)', placeholder: risk.fixIssueKey },
      ownerField(people),
      { name: 'expiresOn', label: 'Review by (default 90 days, at most one year)', kind: 'date', placeholder: 'Leave empty for 90 days' },
    ]}
  />
);

export const CloseDialog = ({ risk, onSave, onClose }) => (
  <FormDialog
    title={`Close: ${risk.title}`}
    submitLabel="Close risk"
    onClose={onClose}
    onSubmit={(values) => onSave({ id: risk.id, note: values.note })}
    fields={[{ name: 'note', label: 'Why is this risk gone?', kind: 'area', required: true }]}
  />
);

const EVENT_LABELS = {
  ACCEPTED: 'Accepted', PROPOSED: 'Proposed', APPROVED: 'Approved', REJECTED: 'Rejected', RENEWED: 'Renewed', CLOSED: 'Closed',
  BROKEN: 'Became unsafe', FIXED: 'Fix completed', RECOVERED: 'Back to safe',
};

export function HistoryDialog({ risk, nameOf, onClose }) {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    call('history', { id: risk.id }).then(setEvents, (e) => setError(e.message));
  }, [risk.id]);
  return (
    <Modal onClose={onClose} width="medium">
      <ModalHeader><ModalTitle>History: {risk.title}</ModalTitle></ModalHeader>
      <ModalBody>
        {error && <Text>{error}</Text>}
        {!events && !error && <Spinner label="Loading history" />}
        <Stack space="space.200">
          {(events || []).map((e) => (
            <Box key={e.at + e.type}>
              <Text weight="bold">{`${EVENT_LABELS[e.type] || e.type} · ${day(e.at.slice(0, 10))} · ${e.actor ? nameOf(e.actor) : e.actorClosed ? 'Closed account' : 'StillSafe'}`}</Text>
              {e.note ? <Text>{e.note}</Text> : null}
            </Box>
          ))}
        </Stack>
      </ModalBody>
      <ModalFooter><Button onClick={onClose}>Done</Button></ModalFooter>
    </Modal>
  );
}
