// StepAhead: read-only access to Alta users' Gmail, Calendar and Drive.
// How it works: the admin account asks Google (IAM signJwt) to sign a short-lived request as the
// keyless service account "alta-reader", then swaps it for a 1-hour token that acts as one user.
// Domain-wide delegation in the Admin console only allows the three READ-ONLY scopes below.
// No key file exists anywhere. To revoke everything: delete the delegation entry in the Admin console.

const SA_EMAIL = 'alta-reader@stepahead-alta-build.iam.gserviceaccount.com';
// ap@ added Dec 17: Emi confirmed supplier invoices go to meaghan@ and ap@.
const USERS = ['meaghan@altaproperty.com', 'emi@altaproperty.com', 'ap@altaproperty.com'];
const SCOPES = {
  gmail: 'https://www.googleapis.com/auth/gmail.readonly',
  calendar: 'https://www.googleapis.com/auth/calendar.readonly',
  drive: 'https://www.googleapis.com/auth/drive.readonly',
};

/** Returns a read-only access token that acts as `user` for one scope. Cached ~50 min. */
function tokenFor(user, scope) {
  const cache = CacheService.getScriptCache();
  const key = 'tok:' + user + ':' + scope;
  const hit = cache.get(key);
  if (hit) return hit;
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: SA_EMAIL, sub: user, scope: scope,
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 };
  const signed = UrlFetchApp.fetch(
    'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/' + SA_EMAIL + ':signJwt', {
      method: 'post', contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      payload: JSON.stringify({ payload: JSON.stringify(claims) }),
      muteHttpExceptions: true });
  if (signed.getResponseCode() !== 200) throw new Error('signJwt failed: ' + signed.getContentText());
  const jwt = JSON.parse(signed.getContentText()).signedJwt;
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post', muteHttpExceptions: true,
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt } });
  if (res.getResponseCode() !== 200) throw new Error('token exchange failed for ' + user + ': ' + res.getContentText());
  const tok = JSON.parse(res.getContentText()).access_token;
  cache.put(key, tok, 3000);
  return tok;
}

/** GET a Google API as `user`. Read-only by design: the scopes cannot write. */
function apiGet(user, scopeName, url) {
  const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + tokenFor(user, SCOPES[scopeName]) } });
  if (res.getResponseCode() !== 200) throw new Error(scopeName + ' ' + res.getResponseCode() + ': ' + res.getContentText());
  return JSON.parse(res.getContentText());
}

/** Smoke test: proves read access for each user. Logs counts only, no email content. */
function testAccess() {
  const in7 = new Date(Date.now() + 7 * 864e5).toISOString();
  USERS.forEach(function (u) {
    const p = apiGet(u, 'gmail', 'https://gmail.googleapis.com/gmail/v1/users/me/profile');
    const last90 = apiGet(u, 'gmail', 'https://gmail.googleapis.com/gmail/v1/users/me/messages?q=newer_than:90d+has:attachment&maxResults=500');
    const cal = apiGet(u, 'calendar', 'https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&timeMin='
      + encodeURIComponent(new Date().toISOString()) + '&timeMax=' + encodeURIComponent(in7));
    Logger.log(u + ' | mailbox: ' + p.messagesTotal + ' messages | with attachments, last 90 days: '
      + (last90.resultSizeEstimate || 0) + ' | calendar events next 7 days: ' + (cal.items || []).length);
  });
}

/** UrlFetchApp.fetchAll with retries: Gmail rate-limits bursts (HTTP 429), so failed ones are retried with a pause. */
function fetchAllRetry_(reqs) {
  const out = new Array(reqs.length);
  let todo = reqs.map(function (r, i) { return i; });
  for (let attempt = 0; attempt < 4 && todo.length; attempt++) {
    if (attempt) Utilities.sleep(1000 * attempt * attempt);
    const res = UrlFetchApp.fetchAll(todo.map(function (i) { return reqs[i]; }));
    const again = [];
    res.forEach(function (r, k) { const c = r.getResponseCode(); if (c === 429 || c >= 500) again.push(todo[k]); else out[todo[k]] = r; });
    todo = again;
  }
  return out.filter(function (r) { return r; });
}
