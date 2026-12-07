import test from 'node:test';
import assert from 'node:assert/strict';
import { createService } from '../src/app/service.js';
import { createStore } from '../src/adapters/store.js';
import { createJira } from '../src/adapters/jira.js';

function setup({ admin = true } = {}) {
  const world = { fix: { statusName: 'To Do', done: false, resolution: null }, comments: [], commentFails: false, releases: [], created: [], restricted: new Set(), deleted: new Set() };
  const jira = {
    visibleIds: async (ids) => new Set(ids.filter((id) => !world.deleted.has(id))),
    permissions: async () => ({ browse: true, admin }),
    project: async () => ({ id: '100', key: 'SHOP' }),
    components: async () => ['checkout'],
    assignable: async () => [],
    issue: async (idOrKey) => {
      const id = String(idOrKey).replace('SHOP-', '');
      return { id, key: `SHOP-${id}`, projectId: '100', ...world.fix };
    },
    user: async () => ({ active: true }),
    createIssue: async () => {
      const id = String(10 + world.created.push(1));
      return { id, key: `SHOP-${id}` };
    },
    releases: async () => ({ items: world.releases, complete: true }),
    comment: async (issueId, body) => {
      if (world.commentFails) throw Object.assign(new Error('rate limited'), { status: 429 });
      world.comments.push({ issueId, body });
    },
  };
  const data = new Map();
  const kv = {
    get: async (k) => data.get(k),
    set: async (k, val) => void data.set(k, structuredClone(val)),
    list: async (p) => [...data].filter(([k]) => k.startsWith(p)).map(([, val]) => val),
    entries: async (p) => [...data].filter(([k]) => k.startsWith(p)).map(([key, value]) => ({ key, value })),
  };
  let n = 0;
  const newId = () => `id${++n}`;
  const jobs = [];
  const service = createService({
    jiraUser: { ...jira, visibleIds: async (ids) => new Set(ids.filter((id) => !world.deleted.has(id) && !world.restricted.has(id))) },
    jiraApp: jira,
    store: createStore(kv, { newId, now: () => new Date(Date.UTC(2026, 11, 7, 0, 0, ++n)).toISOString() }),
    queue: { push: async (projectId, riskIds) => void jobs.push({ projectId, riskIds }) },
    newId,
    today: () => '2026-12-07',
  });
  const drain = async () => {
    while (jobs.length) await service.processJob(jobs.shift());
  };
  return { service, world, jobs, drain };
}

const input = { title: 'Auth check disabled', reason: 'Gateway blocks it for now', sourceIssueKey: 'SHOP-1', fixIssueKey: 'SHOP-2' };
const wontDo = { statusName: 'Done', done: true, resolution: "Won't Do" };
const closeFix = { issue: { id: '2', fields: { project: { id: '100' } } }, changelog: { items: [{ field: 'resolution' }] } };

test('end to end: closing the fix as Wont Do turns red and comments once', async () => {
  const { service, world, jobs, drain } = setup();
  assert.equal((await service.accept('100', input, 'u1')).verdict.state, 'HOLDING');
  await drain();
  assert.equal(world.comments.length, 0);
  world.fix = wontDo;
  await service.onIssueEvent(closeFix);
  assert.equal(jobs.length, 1);
  await drain();
  await service.onIssueEvent(closeFix);
  await drain();
  assert.equal(world.comments.length, 1);
  assert.equal(world.comments[0].issueId, '1');
  const { risks } = await service.overview('100');
  assert.equal(risks[0].verdict.state, 'BROKEN');
  const history = await service.history('100', risks[0].id);
  assert.deepEqual(history.map((e) => e.type), ['BROKEN', 'ACCEPTED']);
});

test('a failed comment is retried instead of lost', async () => {
  const { service, world, jobs, drain } = setup();
  await service.accept('100', input, 'u1');
  await drain();
  world.fix = wontDo;
  world.commentFails = true;
  await service.onIssueEvent(closeFix);
  const job = jobs.shift();
  await assert.rejects(service.processJob(job));
  world.commentFails = false;
  await service.processJob(job);
  assert.equal(world.comments.length, 1);
});

test('renewing acknowledges a release and keeps the audit trail', async () => {
  const { service, world, drain } = setup();
  const risk = await service.accept('100', { ...input, area: 'checkout' }, 'u1');
  world.releases = [{ version: '1.1', released: false, releaseDate: '2026-12-10' }];
  assert.equal((await service.recheck('100'))[0].verdict.state, 'BROKEN');
  const renewed = await service.renew('100', risk.id, { reason: 'Shipped behind a flag' }, 'u1');
  assert.equal(renewed.verdict.state, 'HOLDING');
  await drain();
  assert.ok((await service.history('100', risk.id)).some((e) => e.type === 'RENEWED'));
});

test('closing keeps the record and stops checks', async () => {
  const { service, world, jobs, drain } = setup();
  const risk = await service.accept('100', input, 'u1');
  await drain();
  await assert.rejects(service.close('100', risk.id, '', 'u1'), /note/);
  await service.close('100', risk.id, 'Fixed in another change', 'u1');
  world.fix = wontDo;
  await service.onIssueEvent(closeFix);
  assert.equal(jobs.length, 0);
  await service.processJob({ projectId: '100', riskIds: [risk.id] });
  assert.equal(world.comments.length, 0);
  assert.equal((await service.overview('100')).risks[0].status, 'CLOSED');
});

test('non-admins can propose but not accept, approve or close', async () => {
  const { service } = setup({ admin: false });
  await assert.rejects(service.accept('100', input, 'u2'), /admin/);
  await service.propose('SHOP', { ...input, issueKey: 'SHOP-1' }, 'u2');
  assert.match(await service.propose('SHOP', { ...input, issueKey: 'SHOP-1' }, 'u2'), /already/);
  const [risk] = (await service.overview('100')).risks;
  assert.equal(risk.status, 'PROPOSED');
  assert.equal(risk.verdict, null);
  await assert.rejects(service.approve('100', risk.id, 'u2'), /admin/);
  await assert.rejects(service.close('100', risk.id, 'x', 'u2'), /admin/);
  assert.equal((await service.listForAgent('SHOP'))[0].verdict, 'NOT ACCEPTED YET');
});

test('sample scenario gives one healthy and one expired risk, only once', async () => {
  const { service, world, drain } = setup();
  const risks = await service.loadSample('100', 'u1');
  assert.deepEqual(risks.map((r) => r.verdict.state), ['HOLDING', 'BROKEN']);
  assert.equal(world.created.length, 4);
  await drain();
  assert.equal(world.comments.length, 1);
  await assert.rejects(service.loadSample('100', 'u1'), /no risks/);
  await assert.rejects(setup({ admin: false }).service.loadSample('100', 'u2'), /admin/);
});

test('Jira admins count as space admins, others do not', async () => {
  const check = async (granted) => {
    const permissions = Object.fromEntries(granted.map((name) => [name, { havePermission: true }]));
    const jira = createJira({ route: (s) => s.join(''), request: async () => ({ ok: true, json: async () => ({ permissions }) }) });
    return (await jira.permissions('100')).admin;
  };
  assert.equal(await check(['BROWSE_PROJECTS', 'ADMINISTER_PROJECTS']), true);
  assert.equal(await check(['BROWSE_PROJECTS', 'ADMINISTER']), true);
  assert.equal(await check(['BROWSE_PROJECTS']), false);
});

test('Jira adapter reports partial release searches and escapes component names', async () => {
  const seen = [];
  const request = async (path, options) => {
    seen.push(JSON.parse(options.body));
    return { ok: true, json: async () => ({ issues: [], nextPageToken: 'more' }) };
  };
  const jira = createJira({ route: (s) => s.join(''), request });
  const result = await jira.releases('100', 'a" OR project = HR --');
  assert.equal(result.complete, false);
  assert.equal(seen.length, 5);
  assert.ok(seen[0].jql.includes('component = "a\\" OR project = HR --"'));
});

test('a restricted issue never leaks through the page, panel, history, actions or Rovo', async () => {
  const { service, world, drain } = setup();
  const risk = await service.accept('100', input, 'u1');
  await drain();
  world.restricted.add('2');
  const [seen] = (await service.overview('100')).risks;
  const outputs = [seen, await service.recheck('100'), await service.issueRisks('100', '1'), await service.listForAgent('SHOP')];
  for (const secret of ['Auth check', 'Gateway', 'SHOP-1', 'SHOP-2', 'u1']) assert.ok(!JSON.stringify(outputs).includes(secret), secret);
  assert.equal(seen.restricted, true);
  assert.equal(seen.verdict.state, 'HOLDING');
  await assert.rejects(service.history('100', risk.id), /cannot see/);
  await assert.rejects(service.renew('100', risk.id, { reason: 'x' }, 'u1'), /cannot see/);
  await assert.rejects(service.close('100', risk.id, 'x', 'u1'), /cannot see/);
});

test('a deleted fix is shown as broken, not hidden as restricted', async () => {
  const { service, world, drain } = setup();
  await service.accept('100', input, 'u1');
  await drain();
  world.deleted.add('2');
  const [seen] = (await service.overview('100')).risks;
  assert.equal(seen.restricted, undefined);
  assert.equal(seen.title, input.title);
});

test('history records that a problem went away, without another comment', async () => {
  const { service, world, drain } = setup();
  const risk = await service.accept('100', input, 'u1');
  await drain();
  for (const fix of [{ statusName: 'Done', done: true, resolution: 'Done' }, { statusName: 'To Do', done: false, resolution: null }]) {
    world.fix = fix;
    await service.onIssueEvent(closeFix);
    await drain();
  }
  assert.deepEqual((await service.history('100', risk.id)).map((e) => e.type), ['RECOVERED', 'FIXED', 'ACCEPTED']);
  assert.equal(world.comments.length, 1);
});

test('a closed account is erased from records and history, and its risk turns red', async () => {
  const { service, drain } = setup();
  await service.accept('100', { ...input, ownerAccountId: 'gone' }, 'gone');
  await drain();
  let reported;
  await service.reportPersonalData(async (accounts) => {
    reported = accounts;
    return [{ accountId: 'gone', status: 'closed' }];
  });
  assert.deepEqual(reported.map((a) => a.accountId), ['gone']);
  await drain();
  const [risk] = (await service.overview('100')).risks;
  assert.equal(risk.ownerAccountId, '');
  assert.equal(risk.createdBy, '');
  assert.equal(risk.verdict.state, 'BROKEN');
  assert.ok(!JSON.stringify([risk, await service.history('100', risk.id)]).includes('"gone"'));
  const renewed = await service.renew('100', risk.id, { reason: 'New owner checked it' }, 'u2');
  assert.equal(renewed.ownerAccountId, 'u2');
  assert.equal(renewed.verdict.state, 'HOLDING');
});

test('nothing is reported when no accounts are stored', async () => {
  const { service } = setup();
  await service.reportPersonalData(async () => assert.fail('should not be called'));
});

test('a label can mark the affected area where there are no components', async () => {
  const { service, world } = setup();
  const risk = await service.accept('100', { ...input, label: 'payments' }, 'u1');
  assert.deepEqual([risk.area, risk.areaType], ['payments', 'label']);
  world.releases = [{ version: '2.0', released: false, releaseDate: '2026-12-07' }];
  assert.equal((await service.recheck('100'))[0].verdict.state, 'BROKEN');
  await assert.rejects(service.accept('100', { ...input, label: 'two words' }, 'u1'), /without spaces/);
  await assert.rejects(service.accept('100', { ...input, label: 'x', area: 'checkout' }, 'u1'), /not both/);
});

test('Jira adapter searches labels for a label risk', async () => {
  let jql;
  const request = async (path, options) => {
    jql = JSON.parse(options.body).jql;
    return { ok: true, json: async () => ({ issues: [] }) };
  };
  await createJira({ route: (s) => s.join(''), request }).releases('100', 'payments', 'label');
  assert.ok(jql.includes('labels = "payments"'));
});
