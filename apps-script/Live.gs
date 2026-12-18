// StepAhead: LIVE filer. Copies email attachments into Drive with the agreed names.
// It only ADDS copies. It never moves, renames or deletes anything that is already in Drive, and never touches email.
//
// Two modes (Script Property LIVE_MODE):
//   'test' (default): files into a private copy of the folder tree in admin@'s own Drive. Alta sees nothing.
//   'live':           files into the Alta Property shared drive. Switch only after go-live is approved (goLive()).
//
// runFiler() does one full pass and is safe to run any time (the hourly trigger calls it):
//   1. collectRecent_()   new emails with attachments from the last few days -> Raw sheet (old rows pruned after 90 days)
//   2. analyze()          rules decide project / folder / name -> Results sheet
//   3. aiReview()         AI looks at what the rules could not place (answers are cached, so each email is paid for once)
//   4. fileNew_()         copies each new file to its folder, or to the review folder, and logs it in the "Filed" sheet
//   5. learnFromMoves_()  if Emi moved a file (out of review, or from where we put it), that becomes a correction
//   6. reviewAlert_()     emails Emi when the review folder holds REVIEW_ALERT_AT files or more (once a day at most)

const REVIEW_FOLDER = '00 - TO REVIEW';
const REVIEW_ALERT_AT = 10;
const ALERT_TO = 'emi@altaproperty.com';
const COLLECT_DAYS = 3;                              // each run looks back this far; duplicates are ignored
const NEVER_FILE_INTO_RE = /^0[57] - /;              // 05 INSPO / 07 DESIGN DETAILS are shared outside Alta: those go to review
const FILED_HEADER = ['Filed at', 'Inbox', 'Message ID', 'Attachment', 'Decision', 'Folder path', 'Drive file ID', 'File name', 'Learned'];

function runFiler() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) { Logger.log('Another run is in progress.'); return; }
  try {
    const t0 = Date.now();
    collectRecent_();
    analyze();
    if (PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY')) aiReview();
    fileNew_(t0);
    learnFromMoves_();
    reviewAlert_();
  } finally { lock.releaseLock(); }
}

// ---------- 1. collect ----------
function collectRecent_() {
  const ss = dryRunSpreadsheet_();
  let raw = ss.getSheetByName('Raw');
  if (!raw) { raw = ss.insertSheet('Raw'); raw.appendRow(RAW_HEADER); raw.setFrozenRows(1); }
  let rows = raw.getDataRange().getValues(); rows.shift();
  const cutoff = Date.now() - DRY_DAYS * 864e5;
  const kept = rows.filter(function (r) { return new Date(r[3]).getTime() >= cutoff; });
  if (kept.length < rows.length) {                    // prune rows older than 90 days
    raw.getRange(2, 1, Math.max(rows.length, 1), RAW_HEADER.length).clearContent();
    if (kept.length) raw.getRange(2, 1, kept.length, RAW_HEADER.length).setValues(kept);
  }
  const have = {}; kept.forEach(function (r) { have[r[0] + '|' + r[1]] = true; });
  const add = [];
  USERS.forEach(function (user) {
    const inbox = user.split('@')[0];
    const q = encodeURIComponent('newer_than:' + COLLECT_DAYS + 'd has:attachment -in:chats -in:spam -in:trash');
    let page = '', ids = [];
    do {
      const list = apiGet(user, 'gmail', 'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=100&q=' + q + (page ? '&pageToken=' + page : ''));
      (list.messages || []).forEach(function (m) { if (!have[inbox + '|' + m.id]) ids.push(m.id); });
      page = list.nextPageToken || '';
    } while (page);
    const tok = tokenFor(user, SCOPES.gmail);
    for (let i = 0; i < ids.length; i += 25) {
      const reqs = ids.slice(i, i + 25).map(function (id) {
        return { url: 'https://gmail.googleapis.com/gmail/v1/users/me/messages/' + id + '?format=full', headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true };
      });
      fetchAllRetry_(reqs).forEach(function (res) {
        if (res.getResponseCode() === 200) messageRows_(user, JSON.parse(res.getContentText())).forEach(function (r) { add.push(r); });
      });
    }
  });
  if (add.length) raw.getRange(raw.getLastRow() + 1, 1, add.length, RAW_HEADER.length).setValues(add);
  Logger.log('Collected ' + add.length + ' new attachments.');
}

// ---------- 4. file ----------
function fileNew_(t0) {
  const props = PropertiesService.getScriptProperties();
  const ss = dryRunSpreadsheet_();
  const data = ss.getSheetByName('Results').getDataRange().getValues(); data.shift();
  const raw = ss.getSheetByName('Raw').getDataRange().getValues(); raw.shift();
  const rawOf = {}; raw.forEach(function (r) { rawOf[r[0] + '|' + r[1] + '|' + r[8]] = r; });
  const log = filedSheet_(ss);
  const done = {}; log.getDataRange().getValues().slice(1).forEach(function (r) { done[r[1] + '|' + r[2] + '|' + r[3]] = true; });
  const start = new Date(props.getProperty('LIVE_START') || Date.now() - 14 * 864e5);
  const goLive = new Date(props.getProperty('GO_LIVE_DATE') || 0);
  const backfillReview = props.getProperty('BACKFILL_REVIEW') === 'yes';
  const folders = {}; const msgCache = {};
  let n = 0;
  for (let i = 0; i < data.length; i++) {
    if (Date.now() - t0 > 5 * 60 * 1000) { Logger.log('Paused (time limit). The next run continues.'); break; }
    const r = data[i];
    const status = String(r[0]), inbox = r[1], att = r[5], msg = r[11];
    const key = inbox + '|' + msg + '|' + att;
    if (done[key]) continue;
    const src = rawOf[key]; if (!src) continue;
    const date = new Date(src[3]); if (date < start) continue;
    const d = decide_(r, date);
    if (!d) continue;                                                  // skip, duplicate, already in Drive
    if (d.decision === 'review' && date < goLive && !backfillReview) continue;   // old unsure mail is not dumped into review
    if (d.decision === 'not Alta') { log.appendRow([new Date(), inbox, msg, att, 'not Alta (AI)', '', '', '', '']); done[key] = true; continue; }
    try {
      const blob = attachmentBlob_(inbox, msg, att, msgCache);
      const folder = ensureFolder_(d.path, folders);
      const ext = (String(att).match(/\.[a-z0-9]{2,5}$/i) || [''])[0];
      const name = d.name.replace(/[\\/:*?"<>|]/g, '-') + ext;
      const f = folder.createFile(blob.setName(name));
      log.appendRow([new Date(), inbox, msg, att, d.decision, d.path, f.getId(), name, '']);
      done[key] = true; n++;
    } catch (e) {
      log.appendRow([new Date(), inbox, msg, att, 'error', d.path, '', String(e).slice(0, 200), '']);
      done[key] = true;
    }
  }
  Logger.log('Filed ' + n + ' files (' + modeName_() + ').');
}

// What to do with one Results row. Returns null to leave it alone.
function decide_(r, date) {
  const status = String(r[0]), att = r[5], dstr = Utilities.formatDate(date, 'America/New_York', 'MM-dd-yyyy');
  const review = function () { return { decision: 'review', path: REVIEW_FOLDER, name: dstr + ' - ' + String(att).replace(/\.[a-z0-9]{2,5}$/i, '') }; };
  let path = '', name = r[10];
  if (status === 'Would file' || status === 'Company paperwork') path = cleanPath_(r[9]);
  else if (/^To review/.test(status)) {
    const ai = String(r[12] || ''), aiProject = String(r[13] || ''), aiFolder = String(r[14] || '');
    if (ai === 'not_alta') return { decision: 'not Alta' };
    if (ai === 'company_paperwork') {
      path = INSURANCE_RE.test(norm(att) + ' ' + norm(r[4])) ? INSURANCE_FOLDER : ADMIN_FOLDER;
      name = dstr + ' - ' + describe_(att, null) + ' - Alta Property';
    } else if (ai === 'project' && aiProject && aiFolder) {
      const p = PROJECTS.filter(function (x) { return x.name === aiProject && x.status !== 'Not a job'; })[0];
      if (!p) return review();
      path = projectBase_(p) + ' / ' + aiFolder;
      name = dstr + ' - ' + describe_(att, p) + ' - ' + (p.short || p.name);
    } else return review();
  } else return null;
  if (!path) return review();
  const sub = path.split(' / ').pop();
  if (NEVER_FILE_INTO_RE.test(sub)) return review();
  return { decision: 'filed', path: path, name: name };
}

function projectBase_(p) {
  return (p.status === 'Completed' ? '02 - Completed Projects / ' : '01 - Active Projects / ') + (p.folder || p.name);
}
function cleanPath_(s) {
  return String(s).replace(/ \[new folder\]/g, '').replace(/ \((check[^)]*|folder\?)\)/g, '').trim();
}

function attachmentBlob_(inbox, msgId, att, cache) {
  const user = USERS.filter(function (u) { return u.split('@')[0] === inbox; })[0];
  const base = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/' + msgId;
  const m = cache[msgId] || (cache[msgId] = apiGet(user, 'gmail', base + '?format=full'));
  let part = null;
  (function walk(p) { if (!part && p.filename === att) part = p; (p.parts || []).forEach(walk); })(m.payload);
  if (!part) throw new Error('attachment not found in email');
  const b64 = part.body.attachmentId ? apiGet(user, 'gmail', base + '/attachments/' + part.body.attachmentId).data : part.body.data;
  return Utilities.newBlob(Utilities.base64DecodeWebSafe(b64), part.mimeType, att);
}

// ---------- folders ----------
function liveRootFolder_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('LIVE_MODE') === 'live') return DriveApp.getFolderById(SHARED_DRIVE_ID);
  let id = props.getProperty('TEST_ROOT_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder('StepAhead - Filer TEST (private)');
  props.setProperty('TEST_ROOT_ID', f.getId());
  return f;
}
function modeName_() { return PropertiesService.getScriptProperties().getProperty('LIVE_MODE') === 'live' ? 'LIVE' : 'test'; }

// Finds or creates each folder along the path, e.g. "01 - Active Projects / 44 W 12th St / 01 - DRAWINGS".
function ensureFolder_(path, cache) {
  if (cache[path]) return cache[path];
  let f = cache[''] || (cache[''] = liveRootFolder_()), sofar = '';
  path.split(' / ').forEach(function (part) {
    sofar = sofar ? sofar + ' / ' + part : part;
    if (cache[sofar]) { f = cache[sofar]; return; }
    const it = f.getFoldersByName(part);
    f = it.hasNext() ? it.next() : f.createFolder(part);
    cache[sofar] = f;
  });
  return f;
}

function filedSheet_(ss) {
  let sh = ss.getSheetByName('Filed');
  if (!sh) { sh = ss.insertSheet('Filed'); sh.appendRow(FILED_HEADER); sh.setFrozenRows(1); }
  return sh;
}

// ---------- 5. learn from Emi's moves ----------
// Checks files filed in the last 30 days. If one is no longer where we put it, the folder it is in now is the answer.
function learnFromMoves_() {
  const ss = dryRunSpreadsheet_();
  const log = filedSheet_(ss); const rows = log.getDataRange().getValues();
  const raw = ss.getSheetByName('Raw').getDataRange().getValues(); raw.shift();
  const rawOf = {}; raw.forEach(function (r) { rawOf[r[0] + '|' + r[1] + '|' + r[8]] = r; });
  let cor = ss.getSheetByName('Corrections');
  if (!cor) { cor = ss.insertSheet('Corrections'); cor.appendRow(['Date', 'Inbox', 'Message ID', 'Thread ID', 'From', 'Subject', 'Attachment', 'Filer said', 'Correct project', 'Correct folder']); cor.setFrozenRows(1); }
  const root = liveRootFolder_().getId();
  const since = Date.now() - 30 * 864e5;
  let learned = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[6] || r[8] || new Date(r[0]).getTime() < since) continue;
    let file; try { file = DriveApp.getFileById(r[6]); } catch (e) { continue; }
    let answer = '', folderName = '';
    if (file.isTrashed()) answer = 'Skip (not worth keeping)';
    else {
      const names = pathOf_(file, root);                       // e.g. ["01 - Active Projects","44 W 12th St","01 - DRAWINGS"]
      if (names.join(' / ') === r[5]) continue;                // still where we put it
      if (names[0] === REVIEW_FOLDER) continue;                // still waiting for review
      if (names[0] === '03 - Alta Property Resources') answer = 'Company paperwork';
      else {
        const p = PROJECTS.filter(function (x) { return x.status !== 'Not a job' && names.indexOf(x.folder || x.name) !== -1; })[0];
        if (!p) continue;                                      // moved somewhere we can't read as a project
        answer = p.name; folderName = names[names.indexOf(p.folder || p.name) + 1] || '';
      }
    }
    const s = rawOf[r[1] + '|' + r[2] + '|' + r[3]] || [];
    cor.appendRow([new Date(), r[1], r[2], s[2] || '', s[4] || '', s[6] || '', r[3], r[4] + ': ' + r[5], answer, folderName]);
    log.getRange(i + 1, 9).setValue('yes: ' + answer + (folderName ? ' / ' + folderName : ''));
    learned++;
  }
  if (learned) rebuildLearned_(ss);
  Logger.log('Learned from ' + learned + ' moved files.');
}

function pathOf_(file, rootId) {
  const names = []; let parents = file.getParents(), guard = 0;
  while (parents.hasNext() && guard++ < 10) {
    const f = parents.next(); if (f.getId() === rootId) break;
    names.unshift(f.getName()); parents = f.getParents();
  }
  return names;
}

// ---------- 6. alert ----------
function reviewAlert_() {
  const props = PropertiesService.getScriptProperties();
  const it = liveRootFolder_().getFoldersByName(REVIEW_FOLDER); if (!it.hasNext()) return;
  const folder = it.next(); let count = 0; const files = folder.getFiles();
  while (files.hasNext()) { files.next(); count++; }
  const last = Number(props.getProperty('LAST_ALERT') || 0);
  if (count < REVIEW_ALERT_AT || Date.now() - last < 20 * 3600 * 1000) return;
  const body = 'Hi Emi,\n\nThere are ' + count + ' files in the "' + REVIEW_FOLDER + '" folder that the filer could not place.\n\n' +
    'Move each one into the right project folder. The filer learns from each move, so similar files will file themselves next time.\n\n' +
    folder.getUrl() + '\n\nStepAhead';
  if (modeName_() === 'LIVE') MailApp.sendEmail(ALERT_TO, count + ' files to review in Drive', body);
  else Logger.log('TEST mode, alert not sent. It would say:\n' + body);
  props.setProperty('LAST_ALERT', String(Date.now()));
}

// ---------- switches ----------
/** Test run: files the last 14 days into the private test folder. Safe: Alta sees nothing. */
function testFiler() {
  const props = PropertiesService.getScriptProperties();
  props.setProperty('LIVE_MODE', 'test');
  props.setProperty('LIVE_START', new Date(Date.now() - 14 * 864e5).toISOString());
  props.setProperty('GO_LIVE_DATE', new Date(Date.now() - 14 * 864e5).toISOString());
  runFiler();
  Logger.log('Test folder: ' + liveRootFolder_().getUrl());
}

/** GO LIVE: only after approval. Files from LIVE_START into the shared drive and starts the hourly trigger.
 *  Before running, set Script Property LIVE_START (how far back to file, e.g. 90 days ago) and leave the log empty of test rows. */
function goLive() {
  const props = PropertiesService.getScriptProperties();
  props.setProperty('LIVE_MODE', 'live');
  if (!props.getProperty('LIVE_START')) props.setProperty('LIVE_START', new Date(Date.now() - DRY_DAYS * 864e5).toISOString());
  props.setProperty('GO_LIVE_DATE', new Date().toISOString());
  const ss = dryRunSpreadsheet_(); const old = ss.getSheetByName('Filed');
  if (old) old.setName('Filed (test ' + Utilities.formatDate(new Date(), 'America/New_York', 'MM-dd HHmm') + ')');
  installTrigger();
  runFiler();
}

/** Stops automatic runs. Nothing already filed is touched. */
function pauseFiler() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'runFiler') ScriptApp.deleteTrigger(t); });
  Logger.log('Paused. No automatic runs.');
}

function installTrigger() {
  pauseFiler();
  ScriptApp.newTrigger('runFiler').timeBased().everyHours(1).create();
  Logger.log('Runs every hour.');
}
