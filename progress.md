# StillSafe progress

Deadline: **Dec 22, 2026, 12:00 PM PT** (Codegeist 2026, Apps for Software Teams).

## Status (Dec 7)

| Area | State |
|---|---|
| App registered with Forge | done |
| Demo site | done (one-atlas-rily.atlassian.net) |
| Deployed to development | done (version 2.1.0, `forge lint` clean) |
| Installed on the demo site | done, at the latest version |
| Tried in a real Jira site | tab loads in space CS; sample load, queue comment with mention, issue panel, auto re-check on status change, renew, close, history and Rovo all work in space CS; Won't Do and deleting the fix work in space SD |

## Verified without Jira

- 29 unit and service tests (`npm test`), with Jira, storage and queue faked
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
- [x] Weekly personal data report; closed accounts erased (not yet run on a real site)
- [x] App icon for the project page and agent

## Required to submit

From the [official rules](https://codegeist2026.devpost.com/rules), read Dec 7:

- [x] Installation link for judges (Atlassian "start sharing your app" steps)
- [x] Setup instructions that work on a judge's own site
- [ ] Public YouTube video under 5 minutes, showing the app running
- [ ] Text description: features and how it uses Forge, Jira and Rovo
- [ ] Category: Apps for Software Teams. Bonus: Best Agents (Rovo)

Judged equally on: technical implementation, design, impact, idea, presentation.

## Next

- [x] Dec 7-9: deploy, install, run the checklist below, fix what breaks (second-user checks still open)
- [x] One-click sample scenario (built Dec 7, not yet tried in Jira)
- [x] Dec 13-15: confirm the Rovo agent works on the demo site; tune its prompt
- [x] Dec 15-17: UI polish from real screenshots; app and agent icons
- [x] Dec 18-19: personal data reporting, privacy notes, Marketplace listing if time
- [ ] Dec 20-21: video under 5 minutes (a risk turns red in the first 30 seconds), submit

## Real-site checklist

- [x] StillSafe tab opens in a project (Dec 7)
- [x] Load sample risks: 4 issues created, one risk safe and one not (Dec 7)
- [x] Record a risk: shows "Still safe" (Dec 7)
- [x] Close the fix as Won't Do: turns "Not safe" without pressing Check now (Dec 7)
- [x] Delete the fix: stays "Not safe", reason says it was deleted (Dec 7)
- [x] One comment on the source issue, mentioning the owner (Dec 7)
- [x] Issue panel shows the risk (Dec 7)
- [x] Release rule with a label: setting the release date turned the risk "Not safe" without Check now (Dec 7). Component path not tried on a real site
- [x] Renew clears the release warning; History lists every step, including recovery (Dec 7)
- [ ] A non-admin sees no Record / Renew / Close buttons
- [x] Rovo: find exceptions, propose, approve on the page (Dec 7)
- [ ] A second user without access to a restricted issue sees "Restricted risk"

## Log

- **Dec 7:** First version. Then rebuilt in layers: queue, audit trail instead of delete, targeted re-checks, issue panel, renew flow. Fixed an invalid layout value in the first UI.
- **Dec 7:** Deployed and installed. StillSafe tab not yet located on the site. Added the sample scenario.
- **Dec 7:** First real run: page loads, but no admin buttons. Jira admins now count as space admins; the app logs the permission result when it denies.
- **Dec 7:** Confirmed the cause of the missing buttons from Jira's own permission answer. Closed a leak: risk titles and reasons were visible to anyone who could browse the space, even for restricted issues. Forge consent errors are no longer swallowed.
- **Dec 7:** Real-site run in space CS. Also confirmed: fix marked Done turns the risk "Fixed" with a comment, reopening turns it back. Not testable in this space: delete (no permission), Won't Do (no such status), release rule (business space, no releases), non-admin and restricted views (one user). Fixed from the run: history now records recovery, dates no longer wrap, date field placeholder, panel layout, Rovo drafts title and reason itself.
- **Dec 7:** Demo space SD (team-managed software). Won't Do and deleting the fix both turn the risk "Not safe" with the right reason; the Won't Do comment mentions the owner. Put the code under git. The deployed version still predates the last UI fixes.
- **Dec 7:** Added account erasure, the icon, privacy notes and drafts of the submission material. Both new features need a deploy and `forge install --upgrade`.
- **Dec 7:** Version 3.0.0 deployed. Found that team-managed spaces have no components, so the release rule could not be used there. A risk can now watch a label instead (needs a deploy).
- **Dec 7:** Verified the label release rule, renewal and history on the demo site. A release only counts once it has a release date.
- **Dec 7:** Narrow-screen table fix committed (not yet seen on the site). Rovo re-tested on the demo space: it listed the two broken risks with correct reasons. Open: the agent still shows a generic avatar instead of the StillSafe icon.
- **Dec 7:** New table layout verified on the site. Rovo still shows the generic avatar in development with both SVG and PNG; check again on the production install.
- **Dec 7:** Production deployed and installed; installation link created (kept in the submission notes). Judge steps on an empty space (JT): sample load, Rovo find/propose/approve and the label release rule all pass. The Rovo agent shows the StillSafe icon on production. Deleting the promised fix turns the risk Not safe and posts one comment mentioning the owner. All judge steps pass.
