# Flow docs: how a feature works for the person using it

`docs/flows/<name>.md` answers "I built this, how does it work again?": what runs by itself, what a person clicks, what happens next.
ARCHITECTURE answers a different question (which modules the request passes through) and does not replace it.

## 1. Which flows get a file

Write one when the feature has **several steps and** at least one of: AI, a background job or schedule, an approval, several states, an outside service.
Skip plain create / read / update / delete, internal helpers and refactors. One flow per file; when a file needs a second diagram for a separate goal, it is two flows.

## 2. What goes in

Template: `docs-kit` skill, `templates/docs/flows/_TEMPLATE.md`. Five parts, usually under 100 lines:

1. **Summary**: two sentences, including which part is automatic.
2. **Diagram**: a `flowchart` of 5–15 nodes (the HTML page draws flowcharts only; other kinds show as text). Things a person does are slanted boxes (`[/"You click Add topic"/]`), so they stand out. Quote every label; no quotes inside one, they break Mermaid.
3. **Who does what**: every step with who (system, AI, you) and when (how soon, or which button).
4. **States and limits**: messages as shown, thresholds, waiting times, cost, who is allowed.
5. **Easy to get wrong**: wrong assumptions people make; what an undo takes with it.

Wording:

- **Use the words on screen**, copied from the UI code, in the docs language. No function, table or file names, except the one `Code:` link at the end.
- **Say who, always.** "The topic is added" hides the point; "AI suggests it, you click Add topic" is the point.
- **Thresholds, waits and costs live here.** Where a user would not meet them (batch sizes, retry internals), they stay in SYSTEM_DESIGN or the code.
- Current state only: no dates, ids or "used to".

## 3. Where the facts come from

Read them in the **code**: labels and conditions in the screen, triggers in routes and jobs, limits in constants. An old doc, a spec, a chat or what the user remembers tells you where to look, not what is true.
A fact the code cannot confirm is left out of the file and reported to the user. When the user's own description differs from the code, say exactly where.

## 4. Answering "how does X work?"

1. Read the flow file. None ⇒ trace the code.
2. Check the steps, triggers and limits that matter for the question against the code.
3. Answer from the user's side: what runs by itself, what they click, what is easy to get wrong. Link the file.
4. File wrong ⇒ fix it and say so. File missing and §1 applies ⇒ offer to write it.

## 5. When the code changes

- A step, actor, trigger, limit, state or label changed ⇒ edit the lines and the diagram, then tell the user the flow as it is now and what is different.
- Nothing of that changed ⇒ leave the file alone, its date line included.
- With `flows.page` set in `.docs-kit.json`, an HTML page of all flows is rebuilt after each write. Never edit it. Another tool changed the `.md` files, or the page has a merge conflict ⇒ run `docs-kit page`.
- New flow ⇒ the file, a row in `docs/flows/README.md`, and a rule in `.docs-kit.json`:
  `{ "id": "flow-<name>", "code": ["<the screens, routes and jobs of this flow>"], "docs": ["docs/flows/<name>.md"], "level": "warn" }`.
  One rule per flow. Never add the flow file to another rule's `docs`: a rule passes when **any** of its docs changed, so the flow would be forgotten.
