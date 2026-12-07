# StillSafe

Teams accept a security risk "for now" and forget it. StillSafe records **why** it was accepted and turns it red when that reason stops being true.

| A risk turns red when | |
|---|---|
| The promised fix is closed without being done, or deleted | on issue update |
| The affected component or label shipped, or ships within 14 days | on issue and version changes |
| The risk owner's account is deactivated | daily check |
| The review date passes | daily check |

Rules decide the verdict. The Rovo agent only finds, explains and proposes; a project admin approves.
If a check fails, the verdict is "Could not check", never "Still safe".

## Run it

Needs Node `^22.23.4`, `^24.22.1` or `>=26.12.1` and the Forge CLI (`npm install -g @forge/cli`).

```sh
npm install
npm test
forge login        # first time only; type the token into the terminal
forge register     # only for a new copy of the app
forge lint
forge deploy -e development
forge install --demo-site --product jira -e development
```

After changing scopes or modules: `forge deploy`, then `forge install --upgrade`. The `report:personal-data` scope was added after the first install, so an existing install needs that upgrade. Logs: `forge logs -e development`.

See [Architecture](docs/ARCHITECTURE.md) and [Progress](progress.md).

## Try it

In a software space, add the tab first: **+** in the space navigation, **Apps**, **StillSafe**, **Add to navigation**.

1. Open a project's **StillSafe** tab and press **Load sample risks** (project admin). It creates 4 issues labelled `stillsafe-sample`.
2. You see one risk **Still safe** and one **Not safe** (its review date passed).
3. Delete the issue "Add rate limiting to the admin API". Within a minute the first risk turns **Not safe** and its source issue gets a comment. Closing it with a **Won't Do** resolution or status does the same.
4. In Rovo, ask the StillSafe agent to find buried exceptions. It should surface the webhook signature issue.

To see the release rule, give one issue a fix version whose release date is within 14 days (check that the date was saved), then record a risk with that issue's component or label (team-managed spaces have no components).

## Known limits

- Records are visible to anyone who can browse the project, including linked issue keys and titles of risks.
- Release detection uses issues that have both the component (or label) and a fix version.
- Released versions without a release date are not counted.
- Privacy and stored data: see [docs/PRIVACY.md](docs/PRIVACY.md).
