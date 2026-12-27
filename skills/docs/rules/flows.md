# Flow docs: how a feature works for the person using it

`docs/flows/<name>.md` answers "I built this, how does it work again?": what runs by itself, what a person clicks, what happens next.
ARCHITECTURE answers a different question (which modules the request passes through) and does not replace it.

## 1. Which flows get a file

Write one when the feature has **several steps and** at least one of: AI, a background job or schedule, an approval, several states, an outside service.
Skip plain create / read / update / delete, internal helpers and refactors. One flow per file; two separate goals are two flows.

## 2. What goes in

**Only the feature.** Someone who uses the app reads it in under a minute and knows what happens and what to click.
Template: `docs-kit` skill, `templates/docs/flows/_TEMPLATE.md`. Two parts, no `##` headings:

1. **Summary**: one or two sentences: what it does for the user, and which part needs them.
2. **Steps**: a numbered list of 3–7 steps, one or two short sentences each. A step a person does starts in bold (`**You click "Add topic"**: …`); the HTML page colors it. Everything else runs by itself.

A condition goes inside the step it decides ("when at least 10 comments say the same thing, …"). A flow with several branches that a list cannot tell may add one Mermaid `flowchart` after the steps; the page folds it.

| Leave out | It goes to |
|---|---|
| Error messages, statuses, quotas, costs, permissions, retry and batch sizes | API, ARCHITECTURE or SYSTEM_DESIGN when a developer needs them, otherwise nowhere |
| Modules, functions, tables, file names, links to code | ARCHITECTURE |
| Why it works this way, what it used to do, plans | DECISIONS, CHANGELOG, specs |
| A second telling of the steps (a "who does what" table, "easy to get wrong") | nowhere |

Wording:

- **Use the words on screen**, copied from the UI code, in the docs language.
- **Say who, always.** "The topic is added" hides the point; "AI suggests it, you click Add topic" is the point.
- **More than 7 steps** ⇒ it is two features, or the steps are too fine.

An older flow doc with more in it: propose the short version and where the rest would go; rewrite after a yes. Until then the page folds everything below its first `##`.

## 3. Where the facts come from

Read them in the **code**: labels and conditions in the screen, triggers in routes and jobs, limits in constants. An old doc, a spec, a chat or what the user remembers tells you where to look, not what is true.
A fact the code cannot confirm is left out of the file and reported to the user. When the user's own description differs from the code, say exactly where.

## 4. Answering "how does X work?"

1. Read the flow file. None ⇒ trace the code.
2. Check the steps that matter for the question against the code.
3. Answer from the user's side: what runs by itself, what they click, what happens next. Add a limit or an exception only when it answers what was asked. Link the file.
4. File wrong ⇒ fix it and say so. File missing and §1 applies ⇒ offer to write it.

## 5. When the code changes

- A step, who does it, what triggers it or a button changed ⇒ rewrite that step (and the diagram, if there is one), then tell the user the flow as it is now and what is different.
- Nothing of that changed (a new limit, message or permission does not count unless it changes a step) ⇒ leave the file alone, its date line included.
- With `flows.page` set in `.docs-kit.json`, an HTML page of all flows is rebuilt after each write. Never edit it. Another tool changed the `.md` files, or the page has a merge conflict ⇒ run `docs-kit page`.
- New flow ⇒ the file, a row in `docs/flows/README.md`, and a rule in `.docs-kit.json`:
  `{ "id": "flow-<name>", "code": ["<the screens, routes and jobs of this flow>"], "docs": ["docs/flows/<name>.md"], "level": "warn" }`.
  One rule per flow. Never add the flow file to another rule's `docs`: a rule passes when **any** of its docs changed, so the flow would be forgotten.
