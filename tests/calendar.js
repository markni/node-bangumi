const assert = require('node:assert/strict');
const Bangumi = require('../');

function testCalendar() {
  const client = new Bangumi();
  const schedule = [{weekday: {id: 1}, items: []}];
  client._get = function(url, params, callback) {
    assert.equal(url, '/calendar');
    if (typeof params === 'function') callback = params;
    process.nextTick(callback, null, schedule);
  };

  const result = client.fetchCalendar();
  assert.ok(result instanceof Promise);

  let calls = 0;
  const returned = client.fetchCalendar((error, data) => {
    assert.ifError(error);
    assert.equal(data, schedule);
    calls++;
  });
  assert.equal(returned, undefined);
  return result.then(data => {
    assert.equal(data, schedule);
    assert.equal(calls, 1);
  });
}

testCalendar().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
