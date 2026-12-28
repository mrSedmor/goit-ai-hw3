## Agent skills

### Issue tracker

Issues and specs are local markdown files under `.scratch/<feature-slug>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels, recorded as a `Status:` line in each issue file. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Completed features

Do not read `.scratch/<feature-slug>/spec.md` of a completed feature, unless the user asks for it: the code, `GLOSSARY.md` and `docs/adr/` are the current source of truth.

Check completion by searching for the `Status:` and `Tickets:` lines, without opening the spec:

- A feature with tickets in `issues/` is completed when the `Status:` of every ticket is `done` or `wontfix`. Ignore the `Status:` line of its spec: it is not updated when the work ends.
- A feature without tickets is completed only when its spec has both `Tickets: none` and `Status: done`.

## Ticket workflow

After `implement`, the ticket waits for the user's review. Do not commit the ticket's changes before that review, even though the `implement` skill says to commit. Mark the ticket done only when the user says the review has passed. Then, in this order:

1. Commit all uncommitted changes of the ticket.
2. Set the ticket's status to `done` in its Markdown file and commit that change.
3. Push the commits.

Write commit messages in English, in Conventional Commits format. In a ticket's commits, include its number and name, for example `01-register`.
