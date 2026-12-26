const assert = require('node:assert/strict');
const Bangumi = require('../');

new Bangumi().fetchSubject(8).then(subject => {
  assert.equal(subject.id, 8);
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
