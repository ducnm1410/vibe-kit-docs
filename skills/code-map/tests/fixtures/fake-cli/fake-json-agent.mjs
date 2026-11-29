// Stands in for Gemini CLI, Qwen Code or Cursor's CLI ($FAKE_KIND): logs its arguments and stdin to $FAKE_LOG,
// then prints the one JSON document each prints with its json output format.
import fs from 'node:fs';

const args = process.argv.slice(2);
if (args[0] === '--version') { console.log('0.0.0-test'); process.exit(0); }
let input = '';
process.stdin.on('data', (d) => { input += d; });
process.stdin.on('end', () => {
  fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ args, input }) + '\n');
  const text = JSON.stringify({ title: 'Refunds', answer: 'See [[f:shop-api/routes/orders.js]].', items: [{ id: 'f:shop-api/routes/orders.js', note: 'Refund endpoint.' }], steps: [], followups: [] });
  const kind = process.env.FAKE_KIND;
  if (kind === 'gemini') console.log(JSON.stringify({ response: text, stats: {} }));
  if (kind === 'qwen') console.log(JSON.stringify([{ type: 'system' }, { type: 'result', result: text }]));
  if (kind === 'cursor') console.log(JSON.stringify({ type: 'result', is_error: false, result: text }));
});
