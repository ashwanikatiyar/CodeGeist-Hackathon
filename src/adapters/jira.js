// Every Jira REST call. `route` and `request` are injected (asUser or asApp).
const PAGE_LIMIT = 5;
export const quote = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const TERMS = ['for now', 'temporarily', 'temporary', 'workaround', 'bypass', 'disabled', 'skip', 'accept the risk', 'hardcoded'];

export function createJira({ route, request }) {
  async function json(path, body) {
    const res = await request(
      path,
      body && { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
    );
    if (!res.ok) {
      const error = new Error(`Jira request failed (${res.status})`);
      error.status = res.status;
      throw error;
    }
    return res.json();
  }

  return {
    async permissions(projectId) {
      const data = await json(route`/rest/api/3/mypermissions?projectId=${projectId}&permissions=BROWSE_PROJECTS,ADMINISTER_PROJECTS,ADMINISTER`);
      const has = (name) => !!data.permissions?.[name]?.havePermission;
      // A Jira admin can grant themselves any space role, so treat them as an admin of the space.
      const permissions = { browse: has('BROWSE_PROJECTS'), admin: has('ADMINISTER_PROJECTS') || has('ADMINISTER') };
      if (!permissions.admin) console.log(`No admin permission for project ${projectId}: ${JSON.stringify(permissions)}`);
      return permissions;
    },
    async project(idOrKey) {
      const p = await json(route`/rest/api/3/project/${idOrKey}`);
      return { id: String(p.id), key: p.key };
    },
    async components(projectId) {
      return (await json(route`/rest/api/3/project/${projectId}/components`)).map((c) => c.name);
    },
    async assignable(projectId) {
      const users = await json(route`/rest/api/3/user/assignable/search?project=${projectId}&maxResults=100`);
      return users.map((u) => ({ accountId: u.accountId, name: u.displayName }));
    },
    async issue(idOrKey) {
      const i = await json(route`/rest/api/3/issue/${idOrKey}?fields=status,resolution,project`);
      return {
        id: String(i.id),
        key: i.key,
        projectId: String(i.fields.project?.id || ''),
        statusName: i.fields.status?.name || '',
        done: i.fields.status?.statusCategory?.key === 'done',
        resolution: i.fields.resolution?.name || null,
      };
    },
    // Which of these issues exist and can be read by this caller (user or app).
    async visibleIds(ids) {
      const found = new Set();
      for (let i = 0; i < ids.length; i += 100) {
        const data = await json(route`/rest/api/3/issue/bulkfetch`, { issueIdsOrKeys: ids.slice(i, i + 100), fields: ['project'] });
        for (const issue of data.issues || []) found.add(String(issue.id));
      }
      return found;
    },
    async createIssue(projectId, { summary, description }) {
      const p = await json(route`/rest/api/3/project/${projectId}`);
      const types = (p.issueTypes || []).filter((t) => !t.subtask && (t.hierarchyLevel ?? 0) === 0);
      const type = types.find((t) => t.name === 'Task') || types[0];
      if (!type) throw new Error('This project has no issue type that can be used for sample issues.');
      const created = await json(route`/rest/api/3/issue`, {
        fields: {
          project: { id: projectId },
          issuetype: { id: type.id },
          summary,
          description: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: description }] }] },
          labels: ['stillsafe-sample'],
        },
      });
      return { id: String(created.id), key: created.key };
    },
    async user(accountId) {
      const u = await json(route`/rest/api/3/user?accountId=${accountId}`);
      return { active: u.active !== false };
    },
    async releases(projectId, area, areaType) {
      const field = areaType === 'label' ? 'labels' : 'component';
      const jql = `project = ${Number(projectId)} AND ${field} = ${quote(area)} AND fixVersion is not EMPTY ORDER BY updated DESC`;
      const items = [];
      let nextPageToken;
      for (let page = 0; page < PAGE_LIMIT; page++) {
        const data = await json(route`/rest/api/3/search/jql`, { jql, fields: ['fixVersions'], maxResults: 100, nextPageToken });
        for (const issue of data.issues || []) {
          for (const v of issue.fields.fixVersions || []) items.push({ version: v.name, released: !!v.released, releaseDate: v.releaseDate });
        }
        nextPageToken = data.nextPageToken;
        if (!nextPageToken) return { items, complete: true };
      }
      return { items, complete: false };
    },
    async candidateIssues(projectId) {
      const jql = `project = ${Number(projectId)} AND (${TERMS.map((t) => `text ~ ${quote(`"${t}"`)}`).join(' OR ')}) ORDER BY updated DESC`;
      const data = await json(route`/rest/api/3/search/jql`, { jql, fields: ['summary', 'description', 'comment'], maxResults: 40 });
      return data.issues || [];
    },
    async comment(issueId, paragraphs) {
      const body = { type: 'doc', version: 1, content: paragraphs.map((content) => ({ type: 'paragraph', content })) };
      await json(route`/rest/api/3/issue/${issueId}/comment`, { body });
    },
  };
}
