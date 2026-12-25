/**
 * Bangumi API client library for node.js.
 * @module bangumi
 * @version 1.2.0
 */
const VERSION = '1.2.0';
const protocols = {
  http: require('http'),
  https: require('https'),
};
const querystring = require('querystring');
const utils = require('./utils');
const PromiseProvider = require('./promise_provider');
const nodeBangumiAppId = 'bgm2305af4de0f06a38'; //for debug


/**
 * Represents the Bangumi API client.
 * @class Bangumi
 * @param {Object} [options] - Configuration options.
 * @param {string} [options.app_id] - App ID used to identify the source (deprecated).
 * @param {string} [options.access_token] - Access token used to identify the user.
 * @param {string} [options.protocol] - HTTP protocol used for the API (e.g., 'http' or 'https').
 * @param {string} [options.user_agent] - Custom user agent. See {@link https://github.com/bangumi/api/blob/master/docs-raw/user%20agent.md} for more information.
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


Bangumi.prototype._get = function(url, params, callback) {
  if ( typeof callback !== 'function' ) {
    throw 'FAIL: INVALID CALLBACK.';
  }

  if (url.charAt(0) !== '/')        {
    throw 'FAIL: INVALID URL.';
  }

  if (Object.prototype.hasOwnProperty.call(this.options, 'app_id')) params = utils.merge({source:this.options.app_id}, params);


  const protocolName = this.options.protocol || 'https';


  const options = {
    host: this.options.rest_base,
    path: encodeURI(url + (querystring.stringify(params) ? '?' : '') + querystring.stringify(params)),
    method: 'GET',
    headers: this.options.headers
  };

  if (Object.prototype.hasOwnProperty.call(this.options, 'access_token')) options.headers['Authorization'] = 'Bearer ' + this.options.access_token;

  const req = protocols[protocolName].request(options, function (res) {
    let data = '';
    res.setEncoding('utf8');

    res.on('data', function (chunk) {
      data += chunk;
    });

    res.on('end', function () {
      try {
        const json = JSON.parse(data);
        if (Object.prototype.hasOwnProperty.call(json, 'error')) callback(json, {});
        else callback(null, json);
      } catch (err) {
        callback(err, {});
      }
    });

    res.on('error', function (err) {
      callback(err, {});
    });
  });

  req.end();
};

/**
 * A general GET request method for Bangumi API
 * @param {string} url - Base GET request path
 * @param {object} params - Parameters used for GET query string
 * @param {function} [callback] - Optional callback function
 * @returns {Promise|undefined} - Returns a promise if no callback is provided, otherwise undefined
 */
Bangumi.prototype.get = function(url, params, callback) {
  if (typeof params === 'function') {
    callback = params;
    params = {};
  }
  const self = this;
  return utils.promiseOrCallback(callback, function(cb){
    self._get(url, params, cb);
  });
};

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

  const req = protocols[protocolName].request(options, function (res) {
    let data = '';
    res.on('data', function (chunk) {
      data += chunk;
    });

    res.on('end', function () {
      try {
        const json = JSON.parse(data);
        if (Object.prototype.hasOwnProperty.call(json, 'error')) callback(json, {});
        else callback(null, json);
      } catch (err) {
        callback(err, {});
      }
    });

    res.on('error', function (err) {
      callback(err, {});
    });
  });

  req.write(post_data);
  req.end();
};

/**
 * A general POST request method for Bangumi API
 * @param {string} url - Base POST request path
 * @param {object} params - Parameters used for POST body
 * @param {function} [callback] - Optional callback function
 * @returns {Promise|undefined} - Returns a promise if no callback is provided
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
 * @typedef {Object} CalendarSubject
 * @property {number} id - Subject ID.
 * @property {string} url - Subject page URL.
 * @property {number} type - Subject type ID.
 * @property {string} name - Original title.
 * @property {string} name_cn - Chinese title.
 * @property {string} summary - Subject description.
 * @property {string} air_date - First broadcast date.
 * @property {number} air_weekday - Broadcast weekday.
 * @property {?Object} images - Cover URLs by size, or null when unavailable.
 * @property {Object} [rating] - Community rating, when available.
 * @property {number} rating.total - Number of ratings.
 * @property {Object} rating.count - Number of votes for each score.
 * @property {number} rating.score - Average score.
 * @property {number} [rank] - Community ranking.
 * @property {Object} [collection] - Available collection counts.
 * @property {number} collection.doing - Number of users currently watching.
 */

/**
 * @typedef {Object} CalendarDay
 * @property {Object} weekday - Day of the week.
 * @property {number} weekday.id - Monday (1) through Sunday (7).
 * @property {string} weekday.en - English abbreviation.
 * @property {string} weekday.cn - Chinese name.
 * @property {string} weekday.ja - Japanese name.
 * @property {CalendarSubject[]} items - {@link module:bangumi~CalendarSubject|Subjects} airing that day.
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
 * @property {Object} avatar - Avatar URLs by size.
 * @property {string} avatar.large - Large avatar URL.
 * @property {string} avatar.medium - Medium avatar URL.
 * @property {string} avatar.small - Small avatar URL.
 * @property {string} sign - Profile signature.
 * @property {UserGroup} usergroup - {@link module:bangumi~UserGroup|User group ID}.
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
 * @property {Object} images - Character images
 * @property {number} comment - Number of comments
 * @property {number} collects - Number of collections
 * @property {Object} info - Additional character information
 * @property {Array<Object>} actors - List of voice actors
 */

/**
 * @typedef {Object} SubjectStaff
 * @property {number} id - Staff ID
 * @property {string} url - Staff URL
 * @property {string} name - Staff name
 * @property {string} name_cn - Staff Chinese name
 * @property {string} role_name - Staff role name
 * @property {Object} images - Staff images
 * @property {number} comment - Number of comments
 * @property {number} collects - Number of collections
 * @property {Object} info - Additional staff information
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
 * @property {Object} user - User who created the topic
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
 * @property {Object} user - User who created the blog
 */

/**
 * @typedef {Object} Subject
 * @property {number} id - ID of the subject
 * @property {string} url - URL of the subject page
 * @property {number} type - Type of the subject
 * @property {string} name - Name of the subject
 * @property {string} name_cn - Chinese name of the subject
 * @property {string} summary - Summary or description of the subject
 * @property {number} eps - Number of episodes
 * @property {number} eps_count - Count of episodes
 * @property {string} air_date - Air date of the subject
 * @property {number} air_weekday - Air weekday of the subject
 * @property {Object} rating - Rating information
 * @property {number} rating.total - Total number of ratings
 * @property {Object} rating.count - Count of ratings for each score
 * @property {number} rating.score - Average score
 * @property {number} rank - Rank of the subject
 * @property {Object} images - Image URLs for different sizes
 * @property {string} images.large - URL for large image
 * @property {string} images.common - URL for common image
 * @property {string} images.medium - URL for medium image
 * @property {string} images.small - URL for small image
 * @property {string} images.grid - URL for grid image
 * @property {Object} collection - Collection statistics
 * @property {number} collection.wish - Number of users who wish to watch
 * @property {number} collection.collect - Number of users who have collected
 * @property {number} collection.doing - Number of users currently watching
 * @property {number} collection.on_hold - Number of users who have put on hold
 * @property {number} collection.dropped - Number of users who have dropped
 * @property {Array<SubjectEp>} [eps] - Array of episode objects
 * @property {Array<SubjectCrt>} [crt] - Array of character objects
 * @property {Array<SubjectStaff>} [staff] - Array of staff objects
 * @property {Array<SubjectTopic>} [topic] - Array of topic objects
 * @property {Array<SubjectBlog>} [blog] - Array of blog objects
 */

/**
 * A GET method that gets details of a subject by id
 * @param {number} subject_id - ID of the target subject
 * @param {Object} [params] - Optional parameters for the request
 * @param {string} [params.responseGroup] - Accepts [small|medium|large]
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<Subject>|undefined} Resolves to the subject details without a callback, otherwise returns undefined.
 */
Bangumi.prototype.fetchSubject = function(subject_id, params, callback) {
  const url = '/subject/' + subject_id;
  return this.get(url, params, callback);
};

/**
 * A GET method that gets a list of episodes of a subject by subject id
 * @param {number} subject_id - ID of the target subject
 * @param {function} [callback] - Optional callback function
 * @returns {Promise|undefined} Returns a Promise without a callback, otherwise undefined.
 * @deprecated use fetchSubjectEps
 */

Bangumi.prototype.fetchEps = function(subject_id, callback){
  return this.fetchSubjectEps(subject_id, callback);
};

/**
 * A GET method that gets a list of episodes of a subject by subject id
 * @param {number} subject_id - ID of the target subject
 * @param {function} [callback] - Optional callback function
 * @returns {Promise|undefined} Returns a Promise without a callback, otherwise undefined.
 * @example
 * bgm.fetchSubjectEps(211567);
 */
Bangumi.prototype.fetchSubjectEps = function(subject_id, callback){
  const url = '/subject/' + subject_id + '/ep';
  return this.get(url, callback);
};

/**
 * A GET method that gets details of user's collection by user id
 * @param {string|number} username - Username or UID of the target user
 * @param {object} params - Parameters for the request
 * @param {string} params.cat - Type of the collections, accepts [watching|all_watching]
 * @param {string} [params.responseGroup] - Type of the collections, accepts [medium|small]
 * @param {string} [params.ids] - IDs of subjects the user wants to fetch, this is very poorly implemented at the moment
 * @param {function} [callback] - Optional callback function
 * @returns {Promise|undefined} Returns a Promise without a callback, otherwise undefined.
 * @example
 * bgm.fetchUserCollection(1, {cat:'all_watching', responseGroup: 'small'}).then(console.log)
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
 * @property {Object} user - Owner of the collection entry.
 * @property {number} user.id - User ID.
 * @property {string} user.username - Username.
 */

/**
 * @typedef {Object} CollectionGroup
 * @property {CollectionStatus} status - {@link module:bangumi~CollectionStatus|Status} shared by the entries in this group.
 * @property {number} count - Total number of subjects with this status.
 * @property {Object[]} list - Subjects returned for this group, limited by max_results.
 * @property {number} list[].subject_id - Subject ID.
 * @property {Object} list[].subject - Subject summary, including id, type, name and name_cn.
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
 * Retrieves a user's collection grouped by subject type and collection status.
 * @param {string|number} username - Username or UID of the target user
 * @param {'book'|'anime'|'music'|'game'|'real'} subject_type - Use real for live action.
 * @param {object} [params] - Optional parameters for the request
 * @param {number} [params.max_results] - Upper limit of the amount of subjects the client can fetch (max 25)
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
 * A GET method that gets overview of user's collection statics by username
 * @param {string|number} username - Username or UID of the target user
 * @param {object} [params] - Optional parameters for the request
 * @param {function} [callback] - Optional callback function
 * @returns {Promise|undefined} Returns a Promise without a callback, otherwise undefined.
 * @example
 * bgm.fetchUserCollectionsStatus('sai').then(console.log).catch(console.error)
 */
Bangumi.prototype.fetchUserCollectionsStatus = function(username, params, callback){
  const url = '/user/' + username + '/collections/status';
  return getCollectionOverview(this, url, params, callback);
};


/**
 * A GET method that searches and returns a list of subjects by keywords
 * @param {string} keywords - Query string for search
 * @param {object} [params] - Optional parameters for the request
 * @param {string} [params.responseGroup] - Accepts [small|medium|large]
 * @param {number} [params.type] - Accepts [1|2|3|4|6] (1.book 2.anime 3.music 4.game 5.live action)
 * @param {number} [params.start] - Result start index, used for paging
 * @param {number} [params.max_results] - The number of entries to return, max 25
 * @param {function} [callback] - Optional callback function
 * @returns {Promise|undefined} Returns a Promise without a callback, otherwise undefined.
 * @example
 * bgm.search('天元突破');
 */
Bangumi.prototype.search = function(keywords, params, callback){
  const url =  '/search/subject/' + keywords;
  return this.get(url, params, callback);
};



/**
 * Retrieves watched episodes for a user, grouped by subject.
 * Requires a valid access token. Pass access_token to the constructor or call setAccessToken().
 * @param {string|number} username - Username or UID of the target user
 * @param {object} [params] - Optional parameters for the request
 * @param {number} [params.subject_id] - The ID of the subject the user wants to fetch progress for
 * @param {function} [callback] - Optional callback function
 * @returns {Promise|undefined} Returns a Promise without a callback, otherwise undefined.
 * @example
 * const bgm = new Bangumi({ access_token: process.env.BANGUMI_ACCESS_TOKEN });
 * bgm.fetchProgress(1, {subject_id:899}).then(console.log);
 */
Bangumi.prototype.fetchProgress = function(username, params, callback){
  const url = '/user/' + username + '/progress';
  return this.get(url, params, callback);
};

/**
 * A POST method that login user with username and password, and returns auth string
 * @param {object} params - Parameters for the request
 * @param {string} params.username - Username or UID of the target user
 * @param {string} params.password - Password for the target user
 * @param {function} [callback] - Optional callback function
 * @returns {Promise|undefined} Returns a Promise without a callback, otherwise undefined.
 * @deprecated since version 1.0.0, newer version of api will use oauth.
 */

Bangumi.prototype.auth = function(params, callback){
  console.warn('auth() will be deprecated in the near future');
  const url = '/auth';
  return this.post(url, params, callback);
};

/**
 * Retrieves the authenticated user's collection entry for a subject.
 * Requires a valid access token. Pass access_token to the constructor or call setAccessToken().
 * @param {number} subject_id - ID of the target subject
 * @param {object} [params] - Optional parameters for the request
 * @param {function} [callback] - Optional callback function
 * @returns {Promise<Collection>|undefined} - Resolves to the user's {@link module:bangumi~Collection|collection entry} when no callback is provided.
 * @example
 * const bgm = new Bangumi({ access_token: process.env.BANGUMI_ACCESS_TOKEN });
 * bgm.fetchCollection(8).then(console.log).catch(console.error);
 */
Bangumi.prototype.fetchCollection = function(subject_id, params, callback){
  const url =  '/collection/' + subject_id;
  return this.get(url, params, callback);
};

/**
 * Creates or updates a subject in the authenticated user's collection.
 * Requires a valid access token. Pass access_token to the constructor or call setAccessToken().
 * @param {number} subject_id - ID of the target subject
 * @param {object} [params] - Optional parameters for the request
 * @param {string} [params.status=wish] - Accepts [wish|collect|do|on_hold|dropped]
 * @param {string} [params.comment] - Comment on the target subject status update
 * @param {string} [params.tags] - Tags on the target subject status update, separated by comma
 * @param {number} [params.rating] - Star rating on the target subject, accepts [0~10]
 * @param {number} [params.privacy] - Privacy control of this action, accepts [0|1] (0.open, 1.private)
 * @param {function} [callback] - Optional callback function
 * @returns {Promise|undefined} Returns a Promise without a callback, otherwise undefined.
 * @example
 * const bgm = new Bangumi({ access_token: process.env.BANGUMI_ACCESS_TOKEN });
 * bgm.createCollection(211567, {status: 'do', rating: 10});
 */
Bangumi.prototype.createCollection = function(subject_id, params, callback){
  const url = '/collection/' + subject_id + '/update';
  return this.post(url, params, callback);
};

/**
 * Updates the authenticated user's status for one or more episodes.
 * Requires a valid access token. Pass access_token to the constructor or call setAccessToken().
 * @param {number} ep_id - ID of the target episode
 * @param {string} status - Accepts [watched|queue|drop|remove]
 * @param {object} [params] - Optional parameters for the request
 * @param {string} [params.ep_id] - A list of episode IDs for batch processing, separated by comma
 * @param {function} [callback] - Optional callback function
 * @returns {Promise|undefined} Returns a Promise without a callback, otherwise undefined.
 * @example
 * const bgm = new Bangumi({ access_token: process.env.BANGUMI_ACCESS_TOKEN });
 * bgm.updateEpStatus(7036,'drop');
 */
Bangumi.prototype.updateEpStatus = function(ep_id, status, params, callback){
  const url = '/ep/' + ep_id + '/status/' + status;
  return this.post(url, params, callback);
};


/**
 * Updates the authenticated user's episode or volume count for a subject.
 * Requires a valid access token. Pass access_token to the constructor or call setAccessToken().
 * @param {number} subject_id - ID of the target subject
 * @param {object} params - Parameters for the request
 * @param {string} params.watched_eps - The number of episodes the user currently has watched
 * @param {string} [params.watched_vols] - The number of volumes the user currently has watched
 * @param {function} [callback] - Optional callback function
 * @returns {Promise|undefined} Returns a Promise without a callback, otherwise undefined.
 * @example
 * const bgm = new Bangumi({ access_token: process.env.BANGUMI_ACCESS_TOKEN });
 * bgm.updateWatchedEps(18462, {watched_eps: 10, watched_vols: 2});
 */
Bangumi.prototype.updateWatchedEps = function(subject_id, params, callback){
  const url = '/subject/' + subject_id + '/update/watched_eps';
  return this.post(url, params, callback);
};
