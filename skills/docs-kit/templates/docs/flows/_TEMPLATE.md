# {{Feature, as users call it}}

> Last updated: {{YYYY-MM-DD}}

{{Two sentences: what the user gets, and which part is automatic or needs them.}}

## Flow

```mermaid
flowchart TD
  A["{{What starts it}}"] --> B{"{{Decision, as a question}}"}
  B -- Yes --> C["{{Result the user sees}}"]
  B -- No --> D[/"{{You click Button text}}"/]
  D --> E["{{Result}}"]
```

Slanted boxes are things a person does. Everything else runs by itself.

## Who does what

| Step | Who | When |
|---|---|---|
| {{Step}} | {{System / AI / **You**}} | {{Automatically, how soon · or: on clicking "Button text"}} |

## States and limits

| On screen | Means | What to do |
|---|---|---|
| {{Status or message, word for word}} | {{…}} | {{… or nothing}} |

- {{Threshold, waiting time, quota, cost, who is allowed}}

## Easy to get wrong

- {{What people assume, and what really happens. What can be undone, and what the undo takes with it.}}

Code: {{link to the ARCHITECTURE section, or the one file to start reading}}
