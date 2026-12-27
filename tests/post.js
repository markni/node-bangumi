const assert = require('node:assert/strict');
const https = require('node:https');
const EventEmitter = require('node:events');
const Bangumi = require('../');

const client = new Bangumi();
const cases = [
  {
    method: 'updateEpStatus', args: [7, 'watched'],
    path: '/ep/7/status/watched', body: '',
    response: {request: '/ep/7/status/watched', code: 200, error: 'OK'}
  },
  {
    method: 'updateEpStatus', args: [9, 'watched', {ep_id: '7,8,9'}],
    path: '/ep/9/status/watched', body: 'ep_id=7%2C8%2C9',
    response: {code: 202, error: 'Accepted'}
  },
  {
    method: 'updateWatchedEps', args: [8, {watched_eps: 3}],
    path: '/subject/8/update/watched_eps', body: 'watched_eps=3',
    response: {code: 400, error: 'Bad Request'}, failure: true
  },
  {
    method: 'updateWatchedEps', args: [9, {watched_eps: 12, watched_vols: 2}],
    path: '/subject/9/update/watched_eps', body: 'watched_eps=12&watched_vols=2',
    response: {code: 200, error: 'OK'}
  },
  {
    method: 'createCollection', args: [8, {status: 'do', tags: 'A B', rating: 7, privacy: 1}],
    path: '/collection/8/update', body: 'status=do&tags=A%20B&rating=7&privacy=1',
    response: {status: {id: 3, type: 'do', name: '在看'}, tag: ['A', 'B'], rating: 7, private: 1}
  },
  {
    method: 'auth', args: [{}], path: '/auth', body: '', http: 410,
    response: {code: 410, error: 'Gone'}, failure: true
  },
  {
    method: 'post', args: ['/test', {}], path: '/test', body: '',
    response: null
  },
  {
    method: 'post', args: ['/test', {}], path: '/test', body: '',
    response: 0
  },
  {
    method: 'post', args: ['/test', {}], path: '/test', body: '',
    response: {code: 0, data: {ok: true}}
  },
  {
    method: 'post', args: ['/test', {}], path: '/test', body: '',
    response: {code: '12345', data: {name: 'Example'}}
  },
  {
    method: 'post', args: ['/test', {}], path: '/test', body: '',
    response: {code: 404, data: 'record'}
  },
  {
    method: 'post', args: ['/test', {}], path: '/test', body: '',
    response: {code: '200', error: 'OK'}
  },
  {
    method: 'post', args: ['/test', {}], path: '/test', body: '',
    response: {error: 'Unauthorized'}, failure: true
  },
  {
    method: 'post', args: ['/test', {}], path: '/test', body: '',
    response: {code: 400}, failure: true
  },
  {
    method: 'post', args: ['/test', {}], path: '/test', body: '', http: 410,
    response: {message: 'Gone'}, failure: true
  }
];

function verify({method, args, path, body, response, http = 200, failure = false}) {
  const requests = [];
  const original = https.request;
  try {
    https.request = (options, respond) => {
      const req = new EventEmitter();
      let payload = '';
      req.write = chunk => { payload += chunk; };
      req.end = () => {
        requests.push([options.method, options.path, options.headers['Content-Type'], payload]);
        const res = new EventEmitter();
        res.statusCode = http;
        res.setEncoding = () => {};
        respond(res);
        res.emit('data', JSON.stringify(response));
        res.emit('end');
      };
      return req;
    };
    const result = client[method](...args);
    const calls = [];
    const returned = client[method](...args, (err, data) => calls.push([err, data]));
    const expected = ['POST', path, 'application/x-www-form-urlencoded', body];
    const checked = failure ? assert.rejects(result, response) : result.then(data => assert.deepEqual(data, response));
    return checked.then(() => {
      assert.deepEqual(requests, [expected, expected]);
      assert.equal(returned, undefined);
      assert.deepEqual(calls, [failure ? [response, {}] : [null, response]]);
    });
  } finally {
    https.request = original;
  }
}

Promise.all(cases.map(verify)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
