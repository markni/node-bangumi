/**
 * Bangumi API client library for node.js.
 * @module bangumi
 */
const VERSION = require('../package.json').version;
const protocols = {
  http: require('http'),
  https: require('https'),
};
const querystring = require('querystring');
const searchPath = '/search/subject/';
const utils = require('./utils');
const PromiseProvider = require('./promise_provider');
const nodeBangumiAppId = 'bgm2305af4de0f06a38'; //for debug


/**
 * @typedef {Object} ClientOptions
 * @property {string} [access_token] - OAuth bearer token for authenticated requests.
 * @property {string} [app_id] - Legacy application ID sent as source.
 * @property {'http'|'https'} [protocol=https] - Use HTTPS when sending credentials.
 * @property {string} [user_agent] - Custom User-Agent. See the {@link https://github.com/bangumi/api/blob/master/docs-raw/user%20agent.md|Bangumi guidelines}.
 * @property {string} [rest_base=api.bgm.tv] - API host without a protocol.
 * @property {Object.<string, string>} [headers] - Custom HTTP headers replacing the default headers.
 */

/**
 * @typedef {string|number|boolean} RequestScalar
 */

/**
 * Flat query or form fields. Arrays produce repeated keys.
 * @typedef {Object.<string, (RequestScalar|RequestScalar[])>} RequestParams
 */

/**
 * JSON returned by an arbitrary API path. Use a dedicated endpoint method for a known response shape.
 * @typedef {string|number|boolean|null|unknown[]|Object.<string, unknown>} JsonValue
 */

/**
 * Represents the Bangumi API client.
 * @class Bangumi
 * @param {ClientOptions} [options] - {@link module:bangumi~ClientOptions|Client configuration}.
 * @example
 * const Bangumi = require('bangumi');
 * const bgm = new Bangumi({
 *   access_token: "123456"
 * });
 */

function Bangumi(options){
  if (!(this instanceof Bangumi)) return new Bangumi(options);
  const defaults = {
    headers: {
      'Accept': '*/*',
      'Content-Type': 'application/x-www-form-urlencoded',
      'Connection': 'close',
      'User-Agent': 'markni/node-bangumi/' + VERSION + ' (https://github.com/markni/node-bangumi)'
    },

    callback_url: null,
    rest_base: 'api.bgm.tv',
    cookie_options: {},
    cookie_secret: null
  };
  this.options = utils.merge(defaults, options);

  if (this.options.user_agent) {
    this.options.headers['User-Agent'] = this.options.user_agent;
  }
}

Bangumi.VERSION = VERSION;
module.exports = Bangumi;

/**
 * Sets a custom promise provider. By default, the Node.js ES6 promise provider is used.
 * @param {function} provider - Custom promise provider.
 * @example
 * // Use Bluebird as the promise provider, so you can use features like .finally()
 * bgm.setPromiseProvider(require('bluebird'));
 */
Bangumi.prototype.setPromiseProvider = function(provider) {
  PromiseProvider.set(provider);
};

/**
 * Updates the access token in case it's refreshed.
 * @param {string} access_token - The new access token.
 * @example
 * bgm.setAccessToken('123456');
 */
Bangumi.prototype.setAccessToken = function(access_token) {
  this.options['access_token'] = access_token;
};

// Either stream can report a connection failure, sometimes both.
function once(callback) {
  let finished = false;
  return function(error, data) {
    if (finished) return;
    finished = true;
    callback(error, data);
  };
}

Bangumi.prototype._get = function(url, params, callback) {
  if ( typeof callback !== 'function' ) {
    throw 'FAIL: INVALID CALLBACK.';
  }

  if (url.charAt(0) !== '/')        {
    throw 'FAIL: INVALID URL.';
  }

  if (Object.prototype.hasOwnProperty.call(this.options, 'app_id')) params = utils.merge({source:this.options.app_id}, params);


  const protocolName = this.options.protocol || 'https';


  const query = querystring.stringify(params);
  const options = {
    host: this.options.rest_base,
    path: query ? url + '?' + query : url,
    method: 'GET',
    headers: this.options.headers
  };

  if (Object.prototype.hasOwnProperty.call(this.options, 'access_token')) options.headers['Authorization'] = 'Bearer ' + this.options.access_token;

  callback = once(callback);
  const req = protocols[protocolName].request(options, function (res) {
    let data = '';
    res.setEncoding('utf8');

    res.on('data', function (chunk) {
      data += chunk;
    });

    res.on('end', function () {
      let json;
      try {
        json = JSON.parse(data);
      } catch (err) {
        return callback(err, {});
      }
      if (res.statusCode >= 400) return callback(json || new Error('HTTP ' + res.statusCode), {});
      if (json !== null && Object.prototype.hasOwnProperty.call(json, 'error')) return callback(json, {});
      callback(null, json);
    });

    res.on('error', function (err) {
      callback(err, {});
    });
  });

  req.on('error', err => callback(err, {}));
  req.end();
};

function getEncodedPath(client, buildPath, params, callback) {
  if (typeof params === 'function') {
    callback = params;
    params = {};
  }
  return utils.promiseOrCallback(callback, function(cb){
    let path;
    try {
      path = buildPath();
    } catch (error) {
      return cb(error, {});
    }
    client._get(path, params, cb);
  });
}

/**
 * @template [T=JsonValue]
 * @overload
 * @param {string} url
 * @param {RequestParams} [params]
 * @returns {Promise<T>}
 * @template [T=JsonValue]
 * @overload
 * @param {string} url
 * @param {function} callback
 * @returns {undefined}
 * @template [T=JsonValue]
 * @overload
 * @param {string} url
 * @param {RequestParams|undefined} params
 * @param {function} callback
 * @returns {undefined}
 * @template [T=JsonValue]
 * @overload
 * @param {string} url
 * @param {RequestParams|function} [params]
 * @param {function} [callback]
 * @param {function} [encodePath]
 * @returns {Promise<T>|undefined}
 */
/**
 * A general GET request method for Bangumi API
 * @template [T=JsonValue]
 * @param {string} url - Base GET request path
 * @param {RequestParams|function} [params] - {@link module:bangumi~RequestParams|Query fields}, or the callback when omitted.
 * @param {function} [callback] - Optional callback function
 * @param {function} [encodePath] - Path encoder used by search to keep keywords in one segment.
 * @returns {Promise<T>|undefined} Resolves to the requested type (default {@link module:bangumi~JsonValue|JSON value}) without a callback, otherwise returns undefined.
 */
Bangumi.prototype.get = function(url, params, callback, encodePath = encodeURI) {
  return getEncodedPath(this, () => encodePath(url), params, callback);
};

// Only a legacy status envelope gives "code" HTTP-like semantics.
function postFailed(json) {
  if (!json || typeof json !== 'object') return false;
  const hasMessage = Object.prototype.hasOwnProperty.call(json, 'error');
  const code = json.code;
  if (typeof code !== 'number' && typeof code !== 'string') return hasMessage;
  if (!/^[1-5]\d{2}$/.test(String(code))) return hasMessage;
  if (!hasMessage && typeof json.request !== 'string' && Object.keys(json).length !== 1) return false;
  return Number(code) < 200 || Number(code) >= 300;
}

Bangumi.prototype._post = function(url, params, callback) {

  if ( typeof callback !== 'function' ) {
    throw 'FAIL: INVALID CALLBACK.';
  }

  if (url.charAt(0) !== '/')        {
    throw 'FAIL: INVALID URL.';
  }

  const protocolName = this.options.protocol || 'https';

  const post_data = querystring.stringify(params);

  const headers = utils.merge({'Content-Length': post_data.length}, this.options.headers);

  const options = {
    host: this.options.rest_base,
    path: encodeURI(url),
    method: 'POST',
    headers: headers
  };

  if (Object.prototype.hasOwnProperty.call(this.options, 'access_token')) options.headers['Authorization'] = 'Bearer ' + this.options.access_token;
  if (Object.prototype.hasOwnProperty.call(this.options, 'app_id')) options.path += '?' + querystring.stringify({source: this.options.app_id});

  callback = once(callback);
  const req = protocols[protocolName].request(options, function (res) {
    let data = '';
    res.setEncoding('utf8');
    res.on('data', function (chunk) {
      data += chunk;
    });

    res.on('end', function () {
      let json;
      try {
        json = JSON.parse(data);
      } catch (err) {
        return callback(err, {});
      }

      // Legacy status envelopes use "error" for the message even on success.
      if (postFailed(json) || res.statusCode >= 400) {
        return callback(json || new Error('HTTP ' + res.statusCode), {});
      }
      callback(null, json);
    });

    res.on('error', function (err) {
      callback(err, {});
    });
  });

  req.on('error', err => callback(err, {}));
  req.write(post_data);
  req.end();
};

/**
 * @template [T=JsonValue]
 * @overload
 * @param {string} url
 * @param {RequestParams} [params]
 * @returns {Promise<T>}
 * @template [T=JsonValue]
 * @overload
 * @param {string} url
 * @param {function} callback
 * @returns {undefined}
 * @template [T=JsonValue]
 * @overload
 * @param {string} url
 * @param {RequestParams|undefined} params
 * @param {function} callback
 * @returns {undefined}
 * @template [T=JsonValue]
 * @overload
 * @param {string} url
 * @param {RequestParams|function} [params]
 * @param {function} [callback]
 * @returns {Promise<T>|undefined}
 */
/**
 * A general POST request method for Bangumi API
 * @template [T=JsonValue]
 * @param {string} url - Base POST request path
 * @param {RequestParams|function} [params] - {@link module:bangumi~RequestParams|Form fields}, or the callback when omitted.
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<T>|undefined} Resolves to the requested type (default {@link module:bangumi~JsonValue|JSON value}) without a callback, otherwise returns undefined.
 */

Bangumi.prototype.post = function(url, params, callback) {
  if (typeof params === 'function') {
    callback = params;
    params = {};
  }
  const self = this;
  return utils.promiseOrCallback(callback, function(cb){
    self._post(url, params, cb);
  });
};


/**
 * @typedef {Object} CoverImages
 * @property {string} large - Large cover URL.
 * @property {string} common - Standard cover URL.
 * @property {string} medium - Medium cover URL.
 * @property {string} small - Small cover URL.
 * @property {string} grid - Grid thumbnail URL.
 */

/**
 * @typedef {Object} PortraitImages
 * @property {string} large - Large portrait URL.
 * @property {string} medium - Medium portrait URL.
 * @property {string} small - Small portrait URL.
 * @property {string} grid - Grid thumbnail URL.
 */

/**
 * @typedef {Object} AvatarImages
 * @property {string} large - Large avatar URL.
 * @property {string} medium - Medium avatar URL.
 * @property {string} small - Small avatar URL.
 */

/**
 * @typedef {Object} SubjectRating
 * @property {number} total - Number of ratings.
 * @property {Object.<string, number>} count - Vote counts keyed by score from 1 through 10.
 * @property {number} score - Average score.
 */

/**
 * @typedef {Object} CollectionCounts
 * @property {number} [wish] - Users planning to start.
 * @property {number} [collect] - Users who completed the subject.
 * @property {number} [doing] - Users currently watching, reading, listening or playing.
 * @property {number} [on_hold] - Users who paused.
 * @property {number} [dropped] - Users who dropped the subject.
 */

/**
 * @typedef {Object} Weekday
 * @property {number} id - Monday (1) through Sunday (7).
 * @property {string} en - English abbreviation.
 * @property {string} cn - Chinese name.
 * @property {string} ja - Japanese name.
 */

/**
 * @typedef {Object} PostAuthor
 * @property {number} id - User ID.
 * @property {string} url - Profile URL.
 * @property {string} username - Username.
 * @property {string} nickname - Display name.
 * @property {AvatarImages} avatar - Avatar URLs.
 * @property {?string} sign - Profile signature, if supplied.
 */

/**
 * @typedef {Object} VoiceActor
 * @property {number} id - Person ID.
 * @property {string} url - Profile URL.
 * @property {string} name - Actor name.
 * @property {?PortraitImages} images - Portrait URLs.
 */

/**
 * @typedef {Object} ProfileValue
 * @property {string} [key] - Label of the profile entry.
 * @property {string} [value] - Entry value.
 * @property {string} [text] - Display text.
 */

/**
 * @typedef {Object} ProfileInfo
 * @property {string} [name_cn] - Chinese name.
 * @property {Array<string|ProfileValue>} [alias] - Alternative names.
 * @property {string} [gender] - Gender.
 * @property {string} [birth] - Birth date.
 * @property {string} [bloodtype] - Blood type.
 * @property {string} [height] - Height.
 * @property {string} [weight] - Weight.
 * @property {string|Array<string|ProfileValue>} [source] - Sources. Additional profile keys vary by entry.
 */

/**
 * @typedef {Object} CalendarSubject
 * @property {number} id - Subject ID.
 * @property {string} url - Subject page URL.
 * @property {number} type - Subject type ID.
 * @property {string} name - Original title.
 * @property {string} name_cn - Chinese title.
 * @property {string} summary - Subject description.
 * @property {string} air_date - First broadcast date.
 * @property {number} air_weekday - Broadcast weekday.
 * @property {?CoverImages} images - Cover URLs by size, or null when unavailable.
 * @property {SubjectRating} [rating] - Community rating, when available.
 * @property {number} [rank] - Community ranking.
 * @property {CollectionCounts} [collection] - Usually only the doing count.
 */

/**
 * @typedef {Object} CalendarDay
 * @property {Weekday} weekday - Day of the week.
 * @property {CalendarSubject[]} items - {@link module:bangumi~CalendarSubject|Subjects} airing that day.
 */

/**
 * @overload
 * @returns {Promise<CalendarDay[]>}
 * @overload
 * @param {function} callback
 * @returns {undefined}
 */
/**
 * Retrieves the weekly broadcast schedule grouped by weekday. No access token is required.
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<CalendarDay[]>|undefined} Resolves to an array of {@link module:bangumi~CalendarDay|calendar days}.
 *   With a callback, returns undefined and passes (error, days) to the callback.
 */
Bangumi.prototype.fetchCalendar = function(callback) {
  const url = '/calendar';
  return this.get(url, {}, callback);
};

/**
 * User group IDs from the June 2018 Bangumi API specification.
 * @typedef {1|2|3|4|5|8|9|10|11} UserGroup
 * @description 1 = 管理员, 2 = Bangumi 管理猿, 3 = 天窗管理猿, 4 = 禁言用户,
 *   5 = 禁止访问用户, 8 = 人物管理猿, 9 = 维基条目管理猿, 10 = 用户, 11 = 维基人.
 */

/**
 * @typedef {Object} User
 * @property {number} id - Numeric user ID.
 * @property {string} url - Profile URL.
 * @property {string} username - Username.
 * @property {string} nickname - Display name.
 * @property {AvatarImages} avatar - Avatar URLs by size.
 * @property {string} sign - Profile signature.
 * @property {UserGroup} usergroup - {@link module:bangumi~UserGroup|User group ID}.
 */

/**
 * @overload
 * @param {string|number} username
 * @returns {Promise<User>}
 * @overload
 * @param {string|number} username
 * @param {function} callback
 * @returns {undefined}
 */
/**
 * Retrieves a public user profile without an access token.
 * @param {string|number} username - Username or numeric user ID.
 * @param {function} [callback] - Receives (error, user).
 * @returns {Promise<User>|undefined} Resolves to the {@link module:bangumi~User|user profile}.
 *   Returns undefined when a callback is provided.
 * @example
 * bgm.fetchUser('sai').then(user => console.log(user.nickname)).catch(console.error);
 */
Bangumi.prototype.fetchUser = function(username, callback){
  const url = '/user/' + username;
  return this.get(url, callback);
};

/**
 * @typedef {Object} SubjectEp
 * @property {number} id - Episode ID
 * @property {string} url - Episode URL
 * @property {number} type - Episode type
 * @property {number} sort - Episode sort order
 * @property {string} name - Episode name
 * @property {string} name_cn - Episode Chinese name
 * @property {string} duration - Episode duration
 * @property {string} airdate - Episode air date
 * @property {number} comment - Number of comments
 * @property {string} desc - Episode description
 * @property {string} status - Episode status
 */

/**
 * @typedef {Object} SubjectCrt
 * @property {number} id - Character ID
 * @property {string} url - Character URL
 * @property {string} name - Character name
 * @property {string} name_cn - Character Chinese name
 * @property {string} role_name - Character role name
 * @property {?PortraitImages} images - Character images
 * @property {number} comment - Number of comments
 * @property {number} collects - Number of collections
 * @property {ProfileInfo} info - Additional character information
 * @property {VoiceActor[]} actors - List of voice actors
 */

/**
 * @typedef {Object} SubjectStaff
 * @property {number} id - Staff ID
 * @property {string} url - Staff URL
 * @property {string} name - Staff name
 * @property {string} name_cn - Staff Chinese name
 * @property {string} role_name - Staff role name
 * @property {?PortraitImages} images - Staff images
 * @property {number} comment - Number of comments
 * @property {number} collects - Number of collections
 * @property {ProfileInfo} info - Additional staff information
 * @property {Array<string>} jobs - List of jobs
 */

/**
 * @typedef {Object} SubjectTopic
 * @property {number} id - Topic ID
 * @property {string} url - Topic URL
 * @property {string} title - Topic title
 * @property {number} main_id - Main subject ID
 * @property {number} timestamp - Topic creation timestamp
 * @property {number} lastpost - Last post timestamp
 * @property {number} replies - Number of replies
 * @property {PostAuthor} user - User who created the topic
 */

/**
 * @typedef {Object} SubjectBlog
 * @property {number} id - Blog ID
 * @property {string} url - Blog URL
 * @property {string} title - Blog title
 * @property {string} summary - Blog summary
 * @property {string} image - Blog image URL
 * @property {number} replies - Number of replies
 * @property {number} timestamp - Blog creation timestamp
 * @property {string} dateline - Formatted date
 * @property {PostAuthor} user - User who created the blog
 */

/**
 * @typedef {Object} Subject
 * @property {number} id - ID of the subject
 * @property {string} url - URL of the subject page
 * @property {number} type - Type of the subject
 * @property {string} name - Name of the subject
 * @property {string} name_cn - Chinese name of the subject
 * @property {string} summary - Summary or description of the subject
 * @property {number|SubjectEp[]} eps - Episode count for small (default) and medium responses,
 *   or an array of {@link module:bangumi~SubjectEp|episodes} for large responses.
 * @property {number} eps_count - Total episode count for all response groups.
 * @property {string} air_date - Air date of the subject
 * @property {number} air_weekday - Air weekday of the subject
 * @property {SubjectRating} [rating] - Rating information
 * @property {number} [rank] - Rank of the subject
 * @property {?CoverImages} images - Image URLs for different sizes
 * @property {CollectionCounts} [collection] - Collection statistics
 * @property {Array<SubjectCrt>} [crt] - Array of character objects
 * @property {Array<SubjectStaff>} [staff] - Array of staff objects
 * @property {Array<SubjectTopic>} [topic] - Array of topic objects
 * @property {Array<SubjectBlog>} [blog] - Array of blog objects
 */

/**
 * @typedef {Object} SubjectParams
 * @property {'small'|'medium'|'large'} [responseGroup=small] - Level of detail to return.
 */

/**
 * @overload
 * @param {number} subject_id
 * @param {SubjectParams} [params]
 * @returns {Promise<Subject>}
 * @overload
 * @param {number} subject_id
 * @param {function} callback
 * @returns {undefined}
 * @overload
 * @param {number} subject_id
 * @param {SubjectParams|undefined} params
 * @param {function} callback
 * @returns {undefined}
 */
/**
 * A GET method that gets details of a subject by id
 * @param {number} subject_id - ID of the target subject
 * @param {SubjectParams|function} [params] - {@link module:bangumi~SubjectParams|Request options}, or the callback when omitted.
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<Subject>|undefined} Resolves to the subject details without a callback, otherwise returns undefined.
 */
Bangumi.prototype.fetchSubject = function(subject_id, params, callback) {
  const url = '/subject/' + subject_id;
  return this.get(url, params, callback);
};

/**
 * @overload
 * @param {number} subject_id
 * @returns {Promise<SubjectEpisodes>}
 * @overload
 * @param {number} subject_id
 * @param {function} callback
 * @returns {undefined}
 */
/**
 * Retrieves a subject and its episode list.
 * @param {number} subject_id - ID of the target subject
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<SubjectEpisodes>|undefined} Resolves to the same subject as fetchSubjectEps unless a callback is supplied.
 * @deprecated use fetchSubjectEps
 */

Bangumi.prototype.fetchEps = function(subject_id, callback){
  return this.fetchSubjectEps(subject_id, callback);
};

/**
 * @typedef {Object} SubjectEpisodes
 * @property {number} id - Subject ID.
 * @property {string} url - Subject page URL.
 * @property {number} type - Subject type ID.
 * @property {string} name - Original title.
 * @property {string} name_cn - Chinese title.
 * @property {string} summary - Subject description.
 * @property {string} air_date - First broadcast date.
 * @property {number} air_weekday - Broadcast weekday.
 * @property {?CoverImages} images - Cover URLs by size.
 * @property {SubjectEp[]} eps - {@link module:bangumi~SubjectEp|Episodes} belonging to this subject.
 */

/**
 * @overload
 * @param {number} subject_id
 * @returns {Promise<SubjectEpisodes>}
 * @overload
 * @param {number} subject_id
 * @param {function} callback
 * @returns {undefined}
 * @overload
 * @param {number} subject_id
 * @param {function} [callback]
 * @returns {Promise<SubjectEpisodes>|undefined}
 */
/**
 * Retrieves a subject with its episodes in the eps array.
 * @param {number} subject_id - ID of the target subject
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<SubjectEpisodes>|undefined} Resolves to a {@link module:bangumi~SubjectEpisodes|subject with episodes} unless a callback is supplied.
 * @example
 * bgm.fetchSubjectEps(8).then(subject => console.log(subject.eps)).catch(console.error);
 */
Bangumi.prototype.fetchSubjectEps = function(subject_id, callback){
  const url = '/subject/' + subject_id + '/ep';
  return this.get(url, callback);
};

/**
 * @typedef {Object} SubjectSummary
 * @property {number} id - Subject ID.
 * @property {string} url - Subject page URL.
 * @property {number} type - Subject type ID.
 * @property {string} name - Original title.
 * @property {string} name_cn - Chinese title.
 * @property {string} summary - Subject description.
 * @property {string} air_date - First release date.
 * @property {number} air_weekday - Broadcast weekday.
 * @property {?CoverImages} images - Cover URLs by size.
 */

/**
 * @typedef {Object} SearchItem
 * @property {number} id - Subject ID.
 * @property {string} url - Subject page URL.
 * @property {number} type - Subject type ID.
 * @property {string} name - Original title.
 * @property {string} name_cn - Chinese title.
 * @property {string} summary - Subject description.
 * @property {string} air_date - First release date.
 * @property {number} air_weekday - Broadcast weekday.
 * @property {?CoverImages} images - Cover URLs by size.
 * @property {number} [eps] - Episode count in medium and large results.
 * @property {number} [eps_count] - Total episode count, when supplied.
 * @property {number} [vols_count] - Volume count for books, when supplied.
 * @property {CollectionCounts} [collection] - Available counts in medium and large results.
 * @property {SubjectRating} [rating] - Community rating in large results.
 * @property {number} [rank] - Community ranking in large results.
 */

/**
 * @typedef {Object} SearchResult
 * @property {number} results - Total reported matches across pages.
 * @property {SearchItem[]} list - {@link module:bangumi~SearchItem|Subjects} on this page.
 */

/**
 * @typedef {Object} WatchingSubject
 * @property {number} id - Subject ID.
 * @property {string} url - Subject page URL.
 * @property {number} type - Subject type ID.
 * @property {string} name - Original title.
 * @property {string} name_cn - Chinese title.
 * @property {string} summary - Subject description.
 * @property {string} air_date - First release date.
 * @property {number} air_weekday - Broadcast weekday.
 * @property {?CoverImages} images - Cover URLs by size.
 * @property {number} [eps] - Episode count.
 * @property {number} [eps_count] - Total episode count.
 * @property {number} [vols_count] - Volume count for books.
 * @property {CollectionCounts} [collection] - Available counts, usually only doing.
 */

/**
 * @typedef {Object} CollectionItem
 * @property {number} subject_id - Subject ID.
 * @property {SubjectSummary} subject - {@link module:bangumi~SubjectSummary|Subject summary}.
 */

/**
 * @typedef {Object} CollectionTotal
 * @property {CollectionStatus} status - {@link module:bangumi~CollectionStatus|Collection status}.
 * @property {number} count - Number of subjects with this status.
 */

/**
 * @typedef {Object} WatchingEntry
 * @property {string} name - Subject title.
 * @property {number} subject_id - Subject ID.
 * @property {number} ep_status - Episodes or chapters completed.
 * @property {number} vol_status - Volumes completed.
 * @property {number} lasttouch - Unix timestamp of the last update.
 * @property {WatchingSubject} [subject] - {@link module:bangumi~WatchingSubject|Subject details} included in medium responses and omitted in small responses.
 */

/**
 * @typedef {Object} WatchingParams
 * @property {'watching'|'all_watching'} cat - watching includes anime and live action. all_watching also includes books.
 * @property {'medium'|'small'} [responseGroup=medium] - Use small to omit nested subject details.
 * @property {string} [ids] - Comma-separated subject IDs. The server may return unfiltered entries.
 */

/**
 * @overload
 * @param {string|number} username
 * @param {WatchingParams} params
 * @returns {Promise<WatchingEntry[]>}
 * @overload
 * @param {string|number} username
 * @param {WatchingParams} params
 * @param {function} callback
 * @returns {undefined}
 */
/**
 * Lists subjects a user is watching or reading.
 * @param {string|number} username - Username or UID of the target user
 * @param {WatchingParams} params - {@link module:bangumi~WatchingParams|Request options}.
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<WatchingEntry[]>|undefined} Resolves to {@link module:bangumi~WatchingEntry|collection entries} unless a callback is supplied.
 * @example
 * bgm.fetchUserCollection(1, {cat: 'all_watching', responseGroup: 'small'}).then(console.log).catch(console.error);
 */
Bangumi.prototype.fetchUserCollection = function(username, params, callback){
  const url = '/user/' + username + '/collection';
  return this.get(url, params, callback);
};

/**
 * @typedef {Object} CollectionStatus
 * @property {1|2|3|4|5} id - 1 = wish, 2 = collect, 3 = do, 4 = on_hold, 5 = dropped.
 * @property {'wish'|'collect'|'do'|'on_hold'|'dropped'} type - Use this identifier for comparisons.
 * @property {string} name - Display label for the subject type. In wish, collect, do order:
 *   books (想读, 读过, 在读), anime and live action (想看, 看过, 在看),
 *   music (想听, 听过, 在听), games (想玩, 玩过, 在玩).
 *   Other labels include 搁置 (on_hold) and 抛弃 (dropped).
 */

/**
 * @typedef {Object} Collection
 * @property {CollectionStatus} status - The user's {@link module:bangumi~CollectionStatus|status} for this subject.
 * @property {number} rating - The user's rating.
 * @property {string} comment - The user's short review.
 * @property {0|1} private - 0 for public, 1 for private.
 * @property {string[]} tag - User-assigned tags.
 * @property {number} ep_status - Number of episodes or chapters completed.
 * @property {number} [vol_status] - Number of volumes completed.
 * @property {number} lasttouch - Unix timestamp of the last update.
 * @property {User} user - Owner of the collection entry.
 */

/**
 * @typedef {Object} CollectionGroup
 * @property {CollectionStatus} status - {@link module:bangumi~CollectionStatus|Status} shared by the entries in this group.
 * @property {number} count - Total number of subjects with this status.
 * @property {CollectionItem[]} list - {@link module:bangumi~CollectionItem|Subjects} returned for this group, limited by max_results.
 */

/**
 * @typedef {Object} UserCollectionOverview
 * @property {1|2|3|4|6} type - Subject type: 1 book, 2 anime, 3 music, 4 game, 6 live action.
 * @property {string} name - Subject type name.
 * @property {string} name_cn - Chinese subject type name.
 * @property {CollectionGroup[]} collects - {@link module:bangumi~CollectionGroup|Groups} by status. Some statuses may be absent.
 */

function getCollectionOverview(client, url, params, callback) {
  if (typeof params === 'function') {
    callback = params;
    params = {};
  }
  // These endpoints require an app ID. See https://github.com/bangumi/api/issues/24.
  return client.get(url, utils.merge({app_id: nodeBangumiAppId}, params), callback);
}

/**
 * @typedef {Object} CollectionOverviewParams
 * @property {string} [app_id] - Overrides the app ID that the client supplies automatically.
 * @property {number} [max_results=10] - Maximum number of subjects per status group (up to 25).
 */

/**
 * @overload
 * @param {string|number} username
 * @param {'book'|'anime'|'music'|'game'|'real'} subject_type
 * @param {CollectionOverviewParams} [params]
 * @returns {Promise<UserCollectionOverview[]>}
 * @overload
 * @param {string|number} username
 * @param {'book'|'anime'|'music'|'game'|'real'} subject_type
 * @param {function} callback
 * @returns {undefined}
 * @overload
 * @param {string|number} username
 * @param {'book'|'anime'|'music'|'game'|'real'} subject_type
 * @param {CollectionOverviewParams|undefined} params
 * @param {function} callback
 * @returns {undefined}
 */
/**
 * Retrieves a user's collection grouped by subject type and collection status.
 * @param {string|number} username - Username or UID of the target user
 * @param {'book'|'anime'|'music'|'game'|'real'} subject_type - Use real for live action.
 * @param {CollectionOverviewParams|function} [params] - {@link module:bangumi~CollectionOverviewParams|Request options}, or the callback when omitted.
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<UserCollectionOverview[]>|undefined} - Resolves to an array of {@link module:bangumi~UserCollectionOverview|collection overviews} when no callback is provided.
 * @example
 * bgm.fetchUserCollections('sai', 'real', {max_results: 1}).then(console.log).catch(console.error)
 */
Bangumi.prototype.fetchUserCollections = function(username, subject_type, params, callback){
  const url = '/user/' + username + '/collections' + (subject_type ? '/' : '') + subject_type;
  return getCollectionOverview(this, url, params, callback);
};


/**
 * @typedef {Object} CollectionStatistics
 * @property {1|2|3|4|6} type - Subject type ID.
 * @property {'book'|'anime'|'music'|'game'|'real'} name - Subject type name.
 * @property {string} name_cn - Chinese subject type name.
 * @property {CollectionTotal[]} collects - {@link module:bangumi~CollectionTotal|Counts grouped by status}, without subject lists.
 */

/**
 * @typedef {Object} CollectionStatisticsParams
 * @property {string} [app_id] - Overrides the app ID that the client supplies automatically.
 */

/**
 * @overload
 * @param {string|number} username
 * @param {CollectionStatisticsParams} [params]
 * @returns {Promise<CollectionStatistics[]>}
 * @overload
 * @param {string|number} username
 * @param {function} callback
 * @returns {undefined}
 * @overload
 * @param {string|number} username
 * @param {CollectionStatisticsParams|undefined} params
 * @param {function} callback
 * @returns {undefined}
 */
/**
 * Retrieves a user's collection statistics by subject type and status.
 * @param {string|number} username - Username or UID of the target user
 * @param {CollectionStatisticsParams|function} [params] - {@link module:bangumi~CollectionStatisticsParams|Request options}, or the callback when omitted.
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<CollectionStatistics[]>|undefined} Resolves to {@link module:bangumi~CollectionStatistics|statistics by subject type} unless a callback is supplied.
 * @example
 * bgm.fetchUserCollectionsStatus('sai').then(console.log).catch(console.error)
 */
Bangumi.prototype.fetchUserCollectionsStatus = function(username, params, callback){
  const url = '/user/' + username + '/collections/status';
  return getCollectionOverview(this, url, params, callback);
};


/**
 * @typedef {Object} SearchParams
 * @property {'small'|'medium'|'large'} [responseGroup=small] - Small returns summaries.
 *   Medium adds counts. Large can also include ratings and rank.
 * @property {1|2|3|4|6} [type] - 1 book, 2 anime, 3 music, 4 game, 6 live action.
 * @property {number} [start] - Result start index, used for paging
 * @property {number} [max_results] - The number of entries to return, max 25
 */

/**
 * @overload
 * @param {string} keywords
 * @param {SearchParams} [params]
 * @returns {Promise<SearchResult>}
 * @overload
 * @param {string} keywords
 * @param {function} callback
 * @returns {undefined}
 * @overload
 * @param {string} keywords
 * @param {SearchParams|undefined} params
 * @param {function} callback
 * @returns {undefined}
 */
/**
 * Searches for subjects by keyword. When nothing matches, the server can return
 * 404 instead of an empty list. The Promise rejects or the callback receives the error.
 * The legacy endpoint can return 404 for titles containing a slash, even when encoded.
 * For example, try "Fate stay night" if "Fate/stay night" fails.
 * @param {string} keywords - Plain search text. The client URL-encodes it as one path segment.
 * @param {SearchParams|function} [params] - {@link module:bangumi~SearchParams|Request options}, or the callback when omitted.
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<SearchResult>|undefined} Resolves to a {@link module:bangumi~SearchResult|page of results} unless a callback is supplied.
 * @example
 * bgm.search('天元突破').then(console.log).catch(console.error);
 */
Bangumi.prototype.search = function(keywords, params, callback){
  return this.get(searchPath + keywords, params, callback,
    path => searchPath + encodeURIComponent(path.slice(searchPath.length)));
};



/**
 * @typedef {Object} EpisodeProgressStatus
 * @property {number} id - Episode status ID.
 * @property {string} css_name - CSS class name for this status.
 * @property {string} url_name - Status identifier used in episode URLs.
 * @property {string} cn_name - Chinese display label.
 */

/**
 * @typedef {Object} EpisodeProgress
 * @property {number} id - Episode ID.
 * @property {EpisodeProgressStatus} status - Recorded {@link module:bangumi~EpisodeProgressStatus|episode status}.
 */

/**
 * @typedef {Object} SubjectProgress
 * @property {number} subject_id - Subject ID.
 * @property {EpisodeProgress[]} eps - Recorded {@link module:bangumi~EpisodeProgress|episode entries}.
 */

/**
 * @typedef {Object} ProgressParams
 * @property {number} [subject_id] - Limit the result to one subject.
 */

/**
 * @overload
 * @param {string|number} username
 * @returns {Promise<SubjectProgress[]>}
 * @overload
 * @param {string|number} username
 * @param {{subject_id: number}} params
 * @returns {Promise<(SubjectProgress|null)>}
 * @overload
 * @param {string|number} username
 * @param {ProgressParams} [params]
 * @returns {Promise<(SubjectProgress[]|SubjectProgress|null)>}
 * @overload
 * @param {string|number} username
 * @param {function} callback
 * @returns {undefined}
 * @overload
 * @param {string|number} username
 * @param {ProgressParams|undefined} params
 * @param {function} callback
 * @returns {undefined}
 */
/**
 * Retrieves a user's episode progress. Without a subject filter the result is an array.
 * With subject_id the result is one progress record or null if no progress is recorded.
 * Requires a valid access token. Pass access_token to the constructor or call setAccessToken().
 * @param {string|number} username - Username or UID of the target user
 * @param {ProgressParams|function} [params] - {@link module:bangumi~ProgressParams|Request options}, or the callback when omitted.
 * @param {function} [callback] - Receives (error, result), including (null, null) for missing progress.
 * @returns {Promise<(SubjectProgress[]|SubjectProgress|null)>|undefined} Resolves to the requested
 *   {@link module:bangumi~SubjectProgress|progress} or returns undefined when a callback is supplied.
 * @example
 * const bgm = new Bangumi({ access_token: process.env.BANGUMI_ACCESS_TOKEN });
 * const subjectId = Number(process.env.BANGUMI_SUBJECT_ID);
 * bgm.fetchCollection(subjectId).then(entry => {
 *   return bgm.fetchProgress(entry.user.id, {subject_id: subjectId});
 * }).then(progress => {
 *   console.log(progress === null ? 'No progress recorded' : progress.eps);
 * }).catch(console.error);
 */
Bangumi.prototype.fetchProgress = function(username, params, callback){
  const url = '/user/' + username + '/progress';
  return this.get(url, params, callback);
};

/**
 * @typedef {Object} LegacyCredentials
 * @property {string} username - Username or UID of the target user
 * @property {string} password - Password for the target user
 */

/**
 * @overload
 * @param {LegacyCredentials} params
 * @returns {Promise<JsonValue>}
 * @overload
 * @param {LegacyCredentials} params
 * @param {function} callback
 * @returns {undefined}
 */
/**
 * Calls the retired password login endpoint. Bangumi can return HTTP 410 Gone.
 * @param {LegacyCredentials} params - {@link module:bangumi~LegacyCredentials|Deprecated login credentials}.
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<JsonValue>|undefined} Resolves to the {@link module:bangumi~JsonValue|JSON response} without a callback, otherwise returns undefined.
 * @deprecated Since 1.0.0. Supply an OAuth access_token to the constructor or call setAccessToken().
 */

Bangumi.prototype.auth = function(params, callback){
  console.warn('auth() is deprecated. Bangumi retired password login. Use access_token or setAccessToken() instead.');
  const url = '/auth';
  return this.post(url, params, callback);
};

/**
 * @overload
 * @param {number} subject_id
 * @param {RequestParams} [params]
 * @returns {Promise<Collection>}
 * @overload
 * @param {number} subject_id
 * @param {function} callback
 * @returns {undefined}
 * @overload
 * @param {number} subject_id
 * @param {RequestParams|undefined} params
 * @param {function} callback
 * @returns {undefined}
 */
/**
 * Retrieves the authenticated user's collection entry for a subject.
 * Requires a valid access token. Pass access_token to the constructor or call setAccessToken().
 * @param {number} subject_id - ID of the target subject
 * @param {RequestParams|function} [params] - {@link module:bangumi~RequestParams|Optional query fields (none required by the legacy endpoint)}, or the callback when omitted.
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<Collection>|undefined} - Resolves to the user's {@link module:bangumi~Collection|collection entry} when no callback is provided.
 * @example
 * const bgm = new Bangumi({ access_token: process.env.BANGUMI_ACCESS_TOKEN });
 * // Choose a subject already in your collection.
 * bgm.fetchCollection(Number(process.env.BANGUMI_SUBJECT_ID)).then(console.log).catch(console.error);
 */
Bangumi.prototype.fetchCollection = function(subject_id, params, callback){
  const url =  '/collection/' + subject_id;
  return this.get(url, params, callback);
};

/**
 * @typedef {Object} CollectionUpdate
 * @property {'wish'|'collect'|'do'|'on_hold'|'dropped'} status - Collection status.
 * @property {string} [comment] - Comment on the target subject status update
 * @property {string} [tags] - Space-separated tags.
 * @property {number} [rating] - Integer rating from 1 to 10. Omitting it can clear the rating.
 * @property {0|1} [privacy] - 0 for public, 1 for private.
 */

/**
 * @overload
 * @param {number} subject_id
 * @param {CollectionUpdate} params
 * @returns {Promise<Collection>}
 * @overload
 * @param {number} subject_id
 * @param {CollectionUpdate} params
 * @param {function} callback
 * @returns {undefined}
 */
/**
 * Creates or updates a subject in the authenticated user's collection.
 * Requires a valid access token. Pass access_token to the constructor or call setAccessToken().
 * @param {number} subject_id - ID of the target subject
 * @param {CollectionUpdate} params - {@link module:bangumi~CollectionUpdate|Request options}.
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<Collection>|undefined} Resolves to the updated {@link module:bangumi~Collection|collection entry} unless a callback is supplied.
 * @example
 * const bgm = new Bangumi({ access_token: process.env.BANGUMI_ACCESS_TOKEN });
 * function startWatching(subjectId) {
 *   return bgm.createCollection(subjectId, {status: 'do', rating: 10}).catch(console.error);
 * }
 */
Bangumi.prototype.createCollection = function(subject_id, params, callback){
  const url = '/collection/' + subject_id + '/update';
  return this.post(url, params, callback);
};

/**
 * @typedef {Object} UpdateStatus
 * @property {string} [request] - Requested API path, when supplied.
 * @property {number|string} code - Application status code, preserved as received even with HTTP 200.
 * @property {string} [error] - Status message, also present on successful updates.
 */

/**
 * @typedef {Object} EpisodeUpdate
 * @property {string} [ep_id] - A list of episode IDs for batch processing, separated by comma
 */

/**
 * @overload
 * @param {number} ep_id
 * @param {'watched'|'queue'|'drop'|'remove'} status
 * @param {EpisodeUpdate} [params]
 * @returns {Promise<UpdateStatus>}
 * @overload
 * @param {number} ep_id
 * @param {'watched'|'queue'|'drop'|'remove'} status
 * @param {function} callback
 * @returns {undefined}
 * @overload
 * @param {number} ep_id
 * @param {'watched'|'queue'|'drop'|'remove'} status
 * @param {EpisodeUpdate|undefined} params
 * @param {function} callback
 * @returns {undefined}
 */
/**
 * Updates the authenticated user's status for one or more episodes.
 * Requires a valid access token. Pass access_token to the constructor or call setAccessToken().
 * @param {number} ep_id - Episode ID. For a batch, use the last ID in params.ep_id.
 * @param {'watched'|'queue'|'drop'|'remove'} status - Episode status.
 * @param {EpisodeUpdate|function} [params] - {@link module:bangumi~EpisodeUpdate|Request options}, or the callback when omitted.
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<UpdateStatus>|undefined} Resolves to the {@link module:bangumi~UpdateStatus|update status} unless a callback is supplied.
 * @example
 * const bgm = new Bangumi({ access_token: process.env.BANGUMI_ACCESS_TOKEN });
 * function markWatched(episodeId) {
 *   return bgm.updateEpStatus(episodeId, 'watched').catch(console.error);
 * }
 */
Bangumi.prototype.updateEpStatus = function(ep_id, status, params, callback){
  const url = '/ep/' + ep_id + '/status/' + status;
  return this.post(url, params, callback);
};


/**
 * @typedef {Object} EpisodeCountUpdate
 * @property {number|string} watched_eps - Episodes or chapters completed.
 * @property {number|string} [watched_vols] - Volumes completed (books only).
 */

/**
 * @typedef {Object} VolumeCountUpdate
 * @property {number|string} watched_vols - Volumes completed (books only).
 * @property {number|string} [watched_eps] - Chapters completed.
 */

/**
 * Supply an {@link module:bangumi~EpisodeCountUpdate|episode or chapter count},
 * a {@link module:bangumi~VolumeCountUpdate|volume count} for books, or both.
 * @typedef {EpisodeCountUpdate|VolumeCountUpdate} ProgressUpdate
 */

/**
 * @overload
 * @param {number} subject_id
 * @param {ProgressUpdate} params
 * @returns {Promise<UpdateStatus>}
 * @overload
 * @param {number} subject_id
 * @param {ProgressUpdate} params
 * @param {function} callback
 * @returns {undefined}
 */
/**
 * Updates the authenticated user's episode or volume count for a subject.
 * This legacy operation can reset later episode progress. Verify the resulting progress
 * before retrying. Code 202 confirms acceptance only.
 * Requires a valid access token. Pass access_token to the constructor or call setAccessToken().
 * @param {number} subject_id - ID of the target subject
 * @param {ProgressUpdate} params - {@link module:bangumi~ProgressUpdate|Request options}.
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<UpdateStatus>|undefined} Resolves to the {@link module:bangumi~UpdateStatus|update status} unless a callback is supplied.
 * @example
 * const bgm = new Bangumi({ access_token: process.env.BANGUMI_ACCESS_TOKEN });
 * function setEpisodeCount(subjectId, watchedCount) {
 *   return bgm.updateWatchedEps(subjectId, {watched_eps: watchedCount}).catch(console.error);
 * }
 */
Bangumi.prototype.updateWatchedEps = function(subject_id, params, callback){
  const url = '/subject/' + subject_id + '/update/watched_eps';
  return this.post(url, params, callback);
};
