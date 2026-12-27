const assert = require('node:assert/strict');
const https = require('node:https');
const EventEmitter = require('node:events');
const Bangumi = require('../');

const client = new Bangumi();
const request = https.request;
const paths = [];
const entry = {
  subject_id: 8,
  eps: [{id: 1, status: {id: 2, css_name: 'Watched', url_name: 'watched', cn_name: '看过'}}]
};
const progress = new Map([
  ['/user/1/progress', [entry]],
  ['/user/1/progress?subject_id=8', entry],
  ['/user/1/progress?subject_id=9', null],
  ['/user/1/progress?subject_id=10', {code: 401, error: 'Unauthorized'}],
  ['/user/1/progress?subject_id=11', {message: 'Not Found'}],
  ['/user/1/progress?subject_id=12', null]
]);
const httpStatuses = new Map([
  ['/user/1/progress?subject_id=11', 404],
  ['/user/1/progress?subject_id=12', 503]
]);
const checks = [];
try {
  https.request = (options, respond) => {
    const path = options.path;
    if (!progress.has(path)) paths.push(path);
    const req = new EventEmitter();
    req.end = () => {
      const res = new EventEmitter();
      res.statusCode = httpStatuses.get(path) || 200;
      res.setEncoding = () => {};
      respond(res);
      res.emit('data', JSON.stringify(progress.has(path) ? progress.get(path) : {results: 0, list: []}));
      res.emit('end');
    };
    return req;
  };
  client.search('A/B?C#D', {type: 2});
  client.search('天元 突破');
  client.search('100% & %2F', {start: 1});
  client.get('/search/subject/example?type=2');
  client.get('/custom/A/B', {type: 2}, undefined, path => path.replace('A/B', 'A%2FB'));
  const malformed = String.fromCharCode(0xd800);
  checks.push(assert.rejects(client.search(malformed), URIError));
  checks.push(assert.rejects(client.get('/' + malformed), URIError));
  client.fetchUserCollection('sai', {cat: 'watching', ids: '8,9'});
  client.fetchUserCollections('sai', 'anime', {app_id: 'test', max_results: 2});
  client.fetchUserCollectionsStatus('sai', {app_id: 'test'});
  checks.push(client.fetchProgress(1).then(data => assert.deepEqual(data, [entry])));
  checks.push(client.fetchProgress(1, {subject_id: 8}).then(data => assert.deepEqual(data, entry)));
  checks.push(client.fetchProgress(1, {subject_id: 9}).then(data => assert.equal(data, null)));
  checks.push(assert.rejects(client.fetchProgress(1, {subject_id: 10}), {code: 401, error: 'Unauthorized'}));
  checks.push(assert.rejects(client.fetchProgress(1, {subject_id: 11}), {message: 'Not Found'}));
  checks.push(assert.rejects(client.fetchProgress(1, {subject_id: 12}), /HTTP 503/));
  const calls = [];
  client.fetchProgress(1, {subject_id: 9}, (err, data) => calls.push([err, data]));
  client.fetchProgress(1, {subject_id: 11}, (err, data) => calls.push([err, data]));
  client.fetchProgress(1, {subject_id: 12}, (err, data) => calls.push([err, data]));
  checks.push(Promise.resolve().then(() => assert.deepEqual(calls, [
    [null, null], [{message: 'Not Found'}, {}], [new Error('HTTP 503'), {}]
  ])));

  const custom = new Bangumi();
  const expected = {results: 0, list: []};
  const callback = () => {};
  custom.get = (path, params, cb) => {
    assert.equal(path, '/search/subject/天元 A/B?C#D');
    assert.deepEqual(params, {type: 2});
    assert.equal(cb, callback);
    return expected;
  };
  assert.equal(custom.search('天元 A/B?C#D', {type: 2}, callback), expected);

  const disconnected = new Error('connection refused');
  const interrupted = new Error('response interrupted');
  https.request = (options, respond) => {
    const req = new EventEmitter();
    req.write = () => {};
    req.end = () => {
      if (options.path === '/offline') {
        req.emit('error', disconnected);
        return;
      }
      const res = new EventEmitter();
      res.setEncoding = () => {};
      respond(res);
      // A broken connection can signal failure on both streams.
      res.emit('error', interrupted);
      req.emit('error', disconnected);
    };
    return req;
  };
  for (const method of ['get', 'post']) {
    checks.push(assert.rejects(client[method]('/offline', {}), err => err === disconnected));
    for (const [path, firstError] of [['/offline', disconnected], ['/interrupted', interrupted]]) {
      const failures = [];
      client[method](path, {}, err => failures.push(err));
      checks.push(Promise.resolve().then(() => assert.deepEqual(failures, [firstError])));
    }
  }
} finally {
  https.request = request;
}
Promise.all(checks).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
assert.deepEqual(paths, [
  '/search/subject/A%2FB%3FC%23D?type=2',
  '/search/subject/%E5%A4%A9%E5%85%83%20%E7%AA%81%E7%A0%B4',
  '/search/subject/100%25%20%26%20%252F?start=1',
  '/search/subject/example?type=2',
  '/custom/A%2FB?type=2',
  '/user/sai/collection?cat=watching&ids=8%2C9',
  '/user/sai/collections/anime?app_id=test&max_results=2',
  '/user/sai/collections/status?app_id=test'
]);
