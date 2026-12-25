const assert = require('node:assert/strict');
const Bangumi = require('../');

const token = process.env.BANGUMI_ACCESS_TOKEN;
const subjectId = Number(process.env.BANGUMI_SUBJECT_ID || 8);

async function run() {
  assert.ok(token && token.trim(), 'Set BANGUMI_ACCESS_TOKEN in .env');
  assert.ok(Number.isSafeInteger(subjectId) && subjectId > 0, 'Invalid BANGUMI_SUBJECT_ID');

  const bgm = new Bangumi({ access_token: token });
  const collection = await bgm.fetchCollection(subjectId);
  assert.ok(collection?.status?.type, 'Missing collection status');
  assert.ok(collection.user?.id, 'Missing collection user ID');
  console.log('fetchCollection passed');

  const progress = await bgm.fetchProgress(collection.user.id);
  assert.ok(Array.isArray(progress), 'Expected a list of watched subjects');
  console.log('fetchProgress passed');
}

run().catch(error => {
  if (error instanceof assert.AssertionError) console.error(error.message);
  else if (error?.code === 400) console.error('Choose a BANGUMI_SUBJECT_ID in your collection.');
  else if (error?.code === 401) console.error('Check BANGUMI_ACCESS_TOKEN in .env.');
  else console.error('Authenticated request failed.');
  process.exitCode = 1;
});
