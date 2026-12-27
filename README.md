A simple Node.js client for the legacy [Bangumi](https://bgm.tv) REST API. See the [June 2018 API specification](https://github.com/bangumi/api/blob/c4e53dff354ced0af57cd68c0be931814ca46be2/open-api/api.yml) for the historical endpoint definitions.

Installation
-----------------------

	npm install bangumi --save


Getting Started
-----------------------

### Public requests

You can search, look up public subjects and user profiles, and fetch the calendar without an access token.

```js
const Bangumi = require('bangumi');
const bgm = new Bangumi();
bgm.fetchSubject(8).then(console.log).catch(console.error);
```

### Authenticated requests

The following methods require a valid access token:

- `fetchProgress(username)` resolves to an array of progress records. With a `subject_id` filter, it resolves to one record or `null` if no progress is recorded.
- `fetchCollection(subjectId)` reads the signed-in user's collection entry for a subject.
- `createCollection()`, `updateEpStatus()`, and `updateWatchedEps()` change the signed-in user's collection or progress.

Use care with `updateWatchedEps()`. [Legacy updates can clear existing episode progress](https://github.com/bangumi/api/issues/158). API code 202 confirms acceptance only. Check `fetchProgress(username, {subject_id: subjectId})` before retrying.

Set `BANGUMI_ACCESS_TOKEN` in your environment and choose a `BANGUMI_SUBJECT_ID` already in your collection. This example checks whether that subject has recorded progress.

```js
const Bangumi = require('bangumi');
const bgm = new Bangumi({ access_token: process.env.BANGUMI_ACCESS_TOKEN });
const subjectId = Number(process.env.BANGUMI_SUBJECT_ID);

async function checkProgress() {
  const entry = await bgm.fetchCollection(subjectId);
  const progress = await bgm.fetchProgress(entry.user.id, {subject_id: subjectId});
  console.log(progress === null ? 'No progress recorded' : 'Progress found');
}

checkProgress().catch(() => console.error('Could not read collection or progress.'));
```

### How to get and refresh access token

Bangumi retired password login. The deprecated `auth()` method can return HTTP 410 Gone. Use an OAuth access token instead.

This library does not request or refresh tokens automatically. Follow [Bangumi's authentication guide](https://github.com/bangumi/api/blob/master/docs-raw/How-to-Auth.md) to obtain a token.

To set or replace the token on an existing client, call `setAccessToken()`:

```
bgm.setAccessToken(your_token);
```

### Examples of Usage

#### Set up custom promise library
    bgm.setPromiseProvider(require('bluebird'));

#### Using promise
	bgm.search('天元突破',{
		responseGroup: 'small',
		max_results:2,
		start:1,
		type:2
	}).then(data => console.log(JSON.stringify(data))).catch(console.error);


#### Using callback
	bgm.search('天元突破',{
		responseGroup: 'small',
		max_results:2,
		start:1,
		type:2
	},function(err, data){
		if (err) return console.error(err);
		console.log(JSON.stringify(data));
	});

### Local testing

From a checkout of this repository, run `npm ci` to install the development dependencies.

- `npm test` runs the offline tests without credentials.
- `npm run test:live` checks subject lookup, search, and the calendar without a token.
- `npm run test:auth` reads your collection and progress on the live API. It requires Node.js 20.6 or newer to load `.env`.

For the authenticated test, copy `.env.example` to `.env` in the repository root if you don't already have one. Set `BANGUMI_ACCESS_TOKEN` and choose a `BANGUMI_SUBJECT_ID` already in your collection. Keep the token in the ignored `.env` file and leave `.env.example` free of credentials.

### Changelog

#### 1.3.0

- `get(url, params, callback, encodePath)` accepts an optional path encoder. It receives the path before the client appends query parameters. The default is `encodeURI`.
- API methods return `undefined` when called with a callback, even when optional parameters are omitted. Calls without a callback still return a Promise.
- GET requests report HTTP 4xx and 5xx responses as errors even when the JSON body has no `error` field. A successful filtered `fetchProgress()` request can return `null` when no progress is recorded.
- Episode and progress updates resolve for successful 2xx API codes even when the response includes an `error` message. API failures such as code 400 still reach the caller as errors, even with HTTP 200.
- `search()` encodes reserved characters in plain-text keywords. The legacy endpoint can still return 404 for a slash. Try replacing it with a space.
- GET query parameters are encoded once. Pass comma-separated IDs such as `8,9` to `fetchUserCollection()`. The server can still return entries outside the requested IDs.
- Connection errors reach the callback or reject the Promise once, even if both request and response streams fail.

See [Releases](https://github.com/markni/node-bangumi/releases/)

### Documentation
See the [client documentation](https://markni.github.io/node-bangumi/) and [Bangumi's current API documentation](https://github.com/bangumi/api).
