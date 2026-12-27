const assert = require('node:assert/strict');
const Bangumi = require('../');

function verify(method, args, error, response = {ok: true}) {
  const client = new Bangumi();
  client._get = client._post = function(url, params, callback) {
    if (method === 'fetchCalendar') assert.equal(url, '/calendar');
    if (method === 'fetchUserCollections' || method === 'fetchUserCollectionsStatus') {
      assert.ok(params.app_id);
    }
    assert.notEqual(typeof params, 'function');
    process.nextTick(callback, error, response);
  };

  const result = client[method](...args);
  assert.ok(result instanceof Promise);
  let calls = 0;
  const returned = client[method](...args, (err, data) => {
    assert.equal(err, error);
    assert.equal(data, response);
    calls++;
  });
  assert.equal(returned, undefined, method);
  const checked = error ? assert.rejects(result, error) : result.then(data => assert.equal(data, response));
  return checked.then(() => assert.equal(calls, 1, method));
}

const cases = [
  ['fetchUser', 'sai'], ['fetchCalendar'], ['fetchEps', 8], ['fetchSubjectEps', 8],
  ['get', '/calendar'], ['post', '/test'], ['fetchSubject', 8], ['fetchSubject', 8, {responseGroup: 'small'}],
  ['fetchUserCollection', 'sai', {cat: 'watching'}], ['fetchUserCollections', 'sai', 'anime'],
  ['fetchUserCollectionsStatus', 'sai'], ['search', 'test'], ['fetchProgress', 'sai'],
  ['fetchCollection', 8], ['createCollection', 8, {status: 'wish'}],
  ['updateEpStatus', 1, 'watched'], ['updateWatchedEps', 8, {watched_eps: 1}],
  ['auth', {}]
];

Promise.all(cases.map(([method, ...args]) => verify(method, args, null)).concat([
  verify('search', ['empty'], null, {results: 0, list: []}),
  verify('search', ['example'], null, {results: 1, list: [{id: 8}]}),
  verify('search', ['error'], new Error('Search unavailable'), undefined),
  verify('fetchCalendar', [], null, []),
  verify('fetchCalendar', [], null, [{weekday: {id: 1}, items: [{id: 8}]}]),
  verify('fetchCalendar', [], new Error('Calendar unavailable'), undefined),
  verify('get', ['/test'], new Error('GET failed')),
  verify('post', ['/test'], new Error('POST failed'))
])).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
