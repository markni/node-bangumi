const assert = require('node:assert/strict');
const Bangumi = require('../');

async function check() {
  const client = new Bangumi();
  assert.equal((await client.fetchSubject(8)).id, 8);
  const search = await client.search('Cowboy Bebop', {type: 2, max_results: 3});
  assert.ok(Array.isArray(search.list) && search.list.length > 0, 'Expected search results');
  const calendar = await client.fetchCalendar();
  assert.ok(Array.isArray(calendar) && calendar.every(day => Array.isArray(day.items)), 'Expected daily calendar');
}

check().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
