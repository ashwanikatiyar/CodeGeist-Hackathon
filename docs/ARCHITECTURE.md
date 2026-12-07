# Architecture

```mermaid
flowchart LR
  UI[Project page / issue panel] --> R[Resolver]
  Rovo[Rovo agent] --> A[Actions]
  Jira[Issue and version events] --> T[Triggers]
  Cron[Daily schedule] --> T
  R --> S[Service]
  A --> S
  T --> S
  S -->|jobs, one at a time per project| Q[(Queue)]
  Q --> C[Consumer] --> S
  S --> D[Domain rules]
  S --> K[(Key-value store)]
  S --> API[Jira REST]
```

## Layers

| Folder | Holds | Depends on |
|---|---|---|
| `src/domain` | verdicts, state changes, notices, validation | nothing |
| `src/app` | use cases | domain; Jira, store and queue are passed in |
| `src/adapters` | Jira REST, key layout | injected `request` / key-value client |
| `src/index.js` | wiring to Forge | everything |
| `src/frontend` | UI Kit screens | resolvers only |

## Decisions

1. **Rules decide, AI proposes.** A verdict is reproducible and explainable. The agent cannot accept or change a risk.
2. **Fail closed.** A failed or partial check gives "Could not check", never "Still safe".
3. **One writer per kind of data.** People write records, checks write verdicts, the consumer writes notices, the audit trail is append only (privacy erasure is the one exception). A background check cannot overwrite an admin's change.
4. **Queued notifications.** Jobs for a project run one at a time, so concurrent events do not duplicate comments. A failed comment is retried.
5. **Targeted re-checks.** An issue edit only re-checks risks it can affect.
6. **IDs, not keys.** Records link issues and projects by ID, so renames and moves do not break them.
7. **Least trust.** Project and issue come from Forge context; permissions are checked as the user; ticket text given to the agent is marked untrusted.

## Delivery guarantees and limits

- The queue delivers at least once. A crash between posting a comment and saving the notice can repeat that comment.
- Two admins acting on the same risk at the same instant: the last write wins; both actions stay in the audit trail.
- The daily sweep reads every risk record. Fine for thousands; beyond that, index by project.
- Release search reads up to 500 issues per component, then reports "Could not check".
- Visibility: a risk quotes its linked issues, so the service redacts it for anyone who cannot see one of them (`domain/visibility.js`). An issue only the app can read counts as restricted; one neither can read counts as deleted. So if a restricted issue is later deleted, its risk becomes visible to everyone in the space.
