const assert = require('node:assert/strict');
const Bangumi = require('../');
const {version} = require('../package.json');

const bgm = new Bangumi();
assert.equal(Bangumi.VERSION, version);
assert.ok(bgm.options.headers['User-Agent'].includes('node-bangumi/' + version + ' '));
