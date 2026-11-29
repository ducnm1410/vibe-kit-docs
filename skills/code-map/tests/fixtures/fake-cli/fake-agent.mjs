// Stands in for any agent CLI plugged in with --agent-cmd: logs its arguments and stdin to $FAKE_LOG, then
// prints some chatter and the answer as JSON in a fenced block, the way a plain-text agent might.
import fs from 'node:fs';

const args = process.argv.slice(2);
let input = '';
process.stdin.on('data', (d) => { input += d; });
process.stdin.on('end', () => {
  fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ args, input }) + '\n');
  console.log('Looking at the refund route…');
  console.log('```json\n' + JSON.stringify({ title: 'Refunds', answer: 'Refunds go through [[f:shop-api/routes/orders.js]].', items: [{ id: 'f:shop-api/routes/orders.js', note: 'Holds the refund endpoint.' }], steps: [], followups: [] }) + '\n```');
});
