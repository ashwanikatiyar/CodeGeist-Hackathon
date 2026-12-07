// Composition root: wires Forge to the service. No logic here.
import Resolver from '@forge/resolver';
import api, { privacy, route } from '@forge/api';
import { kvs, WhereConditions } from '@forge/kvs';
import { Queue } from '@forge/events';
import { createService } from './app/service.js';
import { createJira } from './adapters/jira.js';
import { createStore } from './adapters/store.js';

const kv = {
  get: (key) => kvs.get(key),
  set: (key, value) => kvs.set(key, value),
  list: async (prefix) => (await kv.entries(prefix)).map((e) => e.value),
  async entries(prefix) {
    const items = [];
    let cursor;
    do {
      let query = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
      if (cursor) query = query.cursor(cursor);
      const page = await query.getMany();
      items.push(...page.results.map(({ key, value }) => ({ key, value })));
      cursor = page.nextCursor;
    } while (cursor);
    return items;
  },
};

const events = new Queue({ key: 'stillsafe-checks' });
const CHUNK = 20;
const queue = {
  async push(projectId, riskIds) {
    const concurrency = { key: `project-${projectId}`, limit: 1 };
    const jobs = [];
    for (let i = 0; i < riskIds.length; i += CHUNK) jobs.push({ body: { projectId, riskIds: riskIds.slice(i, i + CHUNK) }, concurrency });
    for (let i = 0; i < jobs.length; i += 50) await events.push(jobs.slice(i, i + 50));
  },
};

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const service = createService({
  jiraUser: createJira({ route, request: (...args) => api.asUser().requestJira(...args) }),
  jiraApp: createJira({ route, request: (...args) => api.asApp().requestJira(...args) }),
  store: createStore(kv, { newId, now: () => new Date().toISOString() }),
  queue,
  newId,
});

// Forge asks the user for consent when this error reaches it, so never turn it into a message.
const needsConsent = (e) => e?.name === 'NeedsAuthenticationError' || /NEEDS_AUTHENTICATION/.test(e?.message || '');

const resolver = new Resolver();
// Project and issue always come from Forge context, never from the browser payload.
const projectId = (req) => String(req.context.extension.project.id);
const actor = (req) => req.context.accountId;
const define = (name, fn) =>
  resolver.define(name, async (req) => {
    try {
      return { ok: true, data: await fn(req) };
    } catch (e) {
      if (needsConsent(e)) throw e;
      console.error(`${name}: ${e.message}`);
      return { ok: false, error: e.message };
    }
  });

define('overview', (req) => service.overview(projectId(req)));
define('issueRisks', (req) => service.issueRisks(projectId(req), String(req.context.extension.issue.id)));
define('history', (req) => service.history(projectId(req), req.payload.id));
define('accept', (req) => service.accept(projectId(req), req.payload, actor(req)));
define('loadSample', (req) => service.loadSample(projectId(req), actor(req)));
define('approve', (req) => service.approve(projectId(req), req.payload.id, actor(req)));
define('reject', (req) => service.reject(projectId(req), req.payload.id, actor(req)));
define('renew', (req) => service.renew(projectId(req), req.payload.id, req.payload, actor(req)));
define('close', (req) => service.close(projectId(req), req.payload.id, req.payload.note, actor(req)));
define('recheck', (req) => service.recheck(projectId(req)));

export const handler = resolver.getDefinitions();

export const onIssueEvent = (event) => service.onIssueEvent(event);
export const onVersionEvent = (event) => service.onVersionEvent(event);
export const onSchedule = () => service.dailySweep();
export const consume = (event) => service.processJob(event.body);
export const onPrivacyReport = () => service.reportPersonalData(privacy.reportPersonalData);

const action = (fn) => async (payload, context) => {
  try {
    return await fn(payload, context?.accountId || context?.principal?.accountId);
  } catch (e) {
    if (needsConsent(e)) throw e;
    return { error: e.message };
  }
};
export const listRisksAction = action((p) => service.listForAgent(p.projectKey));
export const findExceptionsAction = action((p) => service.findExceptions(p.projectKey));
export const proposeRiskAction = action((p, accountId) => service.propose(p.projectKey, p, accountId));
