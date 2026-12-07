# StillSafe progress

Deadline: **Dec 22, 2026, 12:00 PM PT** (Codegeist 2026, Apps for Software Teams).

## Status (Dec 7)

| Area | State |
|---|---|
| App registered with Forge | done |
| Demo site | done (one-atlas-rily.atlassian.net) |
| Deployed to development | done (version 2.1.0, `forge lint` clean) |
| Installed on the demo site | done, at the latest version |
| Tried in a real Jira site | tab loads in space CS; sample load, queue comment with mention, issue panel, auto re-check on status change, renew, close, history and Rovo all work in space CS |

## Verified without Jira

- 23 unit and service tests (`npm test`), with Jira, storage and queue faked
- Atlassian's manifest validator: no errors
- Forge UI bundler builds both screens; the backend compiles with `@forge/events` stubbed
- Component props type-checked against the installed UI Kit types

None of this proves the Jira calls, events or UI behave correctly on a real site.

## Built

- [x] Rules: fix abandoned or deleted, component shipped or shipping, owner deactivated, expired
- [x] Lifecycle: propose, approve, reject, renew, close, with an audit trail
- [x] Comment with owner mention, once per new problem
- [x] Project page: summary, tabs, dialogs, history
- [x] Issue panel for linked risks
- [x] Rovo agent: list, find buried exceptions, propose
- [x] Event-driven re-checks through a queue, plus a daily sweep
- [x] Issue security respected: risks linked to issues the viewer cannot see are redacted

## Next

- [ ] Dec 7-9: deploy, install, run the checklist below, fix what breaks
- [x] One-click sample scenario (built Dec 7, not yet tried in Jira)
- [ ] Dec 13-15: confirm the Rovo agent works on the demo site; tune its prompt
- [ ] Dec 15-17: UI polish from real screenshots; app and agent icons
- [ ] Dec 18-19: personal data reporting, privacy notes, Marketplace listing if time
- [ ] Dec 20-21: video under 5 minutes (a risk turns red in the first 30 seconds), submit

## Real-site checklist

- [x] StillSafe tab opens in a project (Dec 7)
- [x] Load sample risks: 4 issues created, one risk safe and one not (Dec 7)
- [ ] Record a risk: shows "Still safe"
- [ ] Close the fix as Won't Do: turns "Not safe" without pressing Check now
- [ ] One comment on the source issue, mentioning the owner
- [x] Issue panel shows the risk (Dec 7)
- [ ] Release rule: component + fix version dated within 14 days
- [ ] Renew clears the release warning; History lists every step
- [ ] A non-admin sees no Record / Renew / Close buttons
- [x] Rovo: find exceptions, propose, approve on the page (Dec 7)
- [ ] A second user without access to a restricted issue sees "Restricted risk"

## Log

- **Dec 7:** First version. Then rebuilt in layers: queue, audit trail instead of delete, targeted re-checks, issue panel, renew flow. Fixed an invalid layout value in the first UI.
- **Dec 7:** Deployed and installed. StillSafe tab not yet located on the site. Added the sample scenario.
- **Dec 7:** First real run: page loads, but no admin buttons. Jira admins now count as space admins; the app logs the permission result when it denies.
- **Dec 7:** Confirmed the cause of the missing buttons from Jira's own permission answer. Closed a leak: risk titles and reasons were visible to anyone who could browse the space, even for restricted issues. Forge consent errors are no longer swallowed.
- **Dec 7:** Real-site run in space CS. Also confirmed: fix marked Done turns the risk "Fixed" with a comment, reopening turns it back. Not testable in this space: delete (no permission), Won't Do (no such status), release rule (business space, no releases), non-admin and restricted views (one user). Fixed from the run: history now records recovery, dates no longer wrap, date field placeholder, panel layout, Rovo drafts title and reason itself.
