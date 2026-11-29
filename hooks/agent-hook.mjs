// Session-start hook for agents other than Claude Code (which uses session-start.mjs through the plugin):
// the same notes from context.mjs, printed in the shape each agent reads back into the model's context.
// install.mjs --hooks registers it; usage: node hooks/agent-hook.mjs <agent>
//
//   codex · gemini · qwen · devin   {"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":…}}
//   copilot                         {"additionalContext":…}
//   cursor                          {"additional_context":…}
//   antigravity                     {"injectSteps":[{"systemMessage":{"systemMessage":…}}]}
//
// Prints nothing but that JSON (Gemini CLI rejects anything else), and nothing at all when there is nothing to say.
import { readInput } from './lib.mjs';
import { sessionContext } from './context.mjs';

export const FORMATS = {
  codex: (text) => ({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }),
  gemini: (text) => ({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }),
  qwen: (text) => ({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }),
  devin: (text) => ({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }),
  copilot: (text) => ({ additionalContext: text }),
  cursor: (text) => ({ additional_context: text }),
  antigravity: (text) => ({ injectSteps: [{ systemMessage: { systemMessage: text } }] }),
};

const agent = process.argv[2];
if (FORMATS[agent]) {
  const input = await readInput();
  // where the session runs: most agents send cwd; Cursor sends its workspace folders
  const cwd = input.cwd || input.workspace_roots?.[0] || input.workspaceRoots?.[0] || process.cwd();
  let lines = [];
  try { lines = await sessionContext(cwd, { agent }); } catch { /* never break a session over the notes */ }
  if (lines.length) process.stdout.write(JSON.stringify(FORMATS[agent](lines.join('\n'))) + '\n');
  process.exit(0);
}
