const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');

const docs = JSON.parse(execFileSync(process.execPath, [
  require.resolve('jsdoc/jsdoc.js'), '-X', require.resolve('../lib/bangumi')
], {encoding: 'utf8', maxBuffer: 4 * 1024 * 1024}));

// JSDoc prints typed maps and promises as Object.<K, V> and Promise.<T>.
// Reject untyped values even when nested inside another type, e.g. Array.<Object>.
function checkType(field, label) {
  assert.ok(field.type && field.type.names.length, label + ' needs a type');
  for (const type of field.type.names) {
    assert.doesNotMatch(type, /\b(?:object|promise)\b(?!\.?<)/i, label + ' has a loose type: ' + type);
  }
}

const methods = docs.filter(doc => (doc.kind === 'class' || (doc.kind === 'function' && doc.scope === 'instance')) &&
  !doc.undocumented && doc.access !== 'private');
assert.ok(methods.length, 'Expected documented public methods');
for (const method of methods) {
  if (method.meta.code.paramnames) {
    assert.deepEqual((method.params || []).map(param => param.name), method.meta.code.paramnames,
      method.name + ' documentation must match its arguments');
  }
  for (const param of method.params || []) checkType(param, method.name + '.' + param.name);
  for (const result of method.returns || []) checkType(result, method.name + ' return');
}

for (const type of docs.filter(doc => doc.kind === 'typedef')) {
  if (!type.properties) checkType(type, type.name);
  const seen = new Set();
  for (const field of type.properties || []) {
    const label = type.name + '.' + field.name;
    assert.ok(!seen.has(field.name), 'Duplicate property: ' + label);
    seen.add(field.name);
    checkType(field, label);
  }
}
