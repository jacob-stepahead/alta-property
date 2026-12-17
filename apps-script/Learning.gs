// StepAhead: the filer learns from corrections.
//
// DRY RUN (now): a reviewer picks the right answer in Results column Q ("Correct project") and, if needed, R ("Correct folder").
//   learnFromResults() moves those answers to the "Corrections" sheet and rebuilds "Learned":
//     - that exact file always goes where the reviewer said
//     - the email THREAD goes there next time
//     - the SENDER goes there next time, but only if all of that sender's corrections agree (suppliers who work on
//       several jobs never become a sender rule)
//   analyze() applies Corrections and Learned automatically.
// GO-LIVE (later, needs write access): every file the filer moves is logged; a daily check sees if Emi moved it
//   somewhere else (or out of "To review") and records that as a correction the same way. See docs/10-learning-and-project-list.md.

const CORRECTION_EXTRA = ['Not Alta business', 'Company paperwork', 'Skip (not worth keeping)'];

function setupCorrectionColumns() {
  const ss = dryRunSpreadsheet_(); const sh = ss.getSheetByName('Results'); const n = sh.getLastRow() - 1;
  sh.getRange(1, 17, 1, 2).setValues([['Correct project (fill only if wrong)', 'Correct folder (optional)']]).setFontWeight('bold').setBackground('#fff2cc');
  if (n < 1) return;
  const projects = PROJECTS.filter(function (p) { return p.status !== 'Not a job'; }).map(function (p) { return p.name; }).concat(CORRECTION_EXTRA);
  sh.getRange(2, 17, n, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(projects, true).setAllowInvalid(true).build());
  sh.getRange(2, 18, n, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(AI_FOLDERS, true).setAllowInvalid(true).build());
}

function learnFromResults() {
  const ss = dryRunSpreadsheet_(); const res = ss.getSheetByName('Results'); const data = res.getDataRange().getValues();
  const raw = ss.getSheetByName('Raw').getDataRange().getValues(); raw.shift();
  const threadOf = {}; raw.forEach(function (r) { threadOf[r[1]] = r[2]; });
  let cor = ss.getSheetByName('Corrections');
  if (!cor) { cor = ss.insertSheet('Corrections'); cor.appendRow(['Date', 'Inbox', 'Message ID', 'Thread ID', 'From', 'Subject', 'Attachment', 'Filer said', 'Correct project', 'Correct folder']); cor.setFrozenRows(1); }
  const add = [];
  for (let i = 1; i < data.length; i++) {
    const want = String(data[i][16] || '').trim(), folder = String(data[i][17] || '').trim();
    if (!want && !folder) continue;
    const said = data[i][7] || data[i][13] || data[i][0];
    add.push([new Date(), data[i][1], data[i][11], threadOf[data[i][11]] || '', data[i][3], data[i][4], data[i][5], said, want || data[i][7], folder]);
    res.getRange(i + 1, 17, 1, 2).clearContent();
  }
  if (add.length) cor.getRange(cor.getLastRow() + 1, 1, add.length, add[0].length).setValues(add);
  rebuildLearned_(ss);
  Logger.log('Corrections added: ' + add.length);
}

function rebuildLearned_(ss) {
  const cor = ss.getSheetByName('Corrections'); if (!cor) return;
  const rows = cor.getDataRange().getValues().slice(1);
  const bySender = {}, byThread = {};
  rows.forEach(function (r) {
    const p = r[8]; if (!p) return;
    const t = r[1] + '|' + r[3]; (byThread[t] = byThread[t] || []).push(p);
    const s = senderOf_(r[4]);
    if (!/altaproperty\.com$/.test(s) && !AUTOMATED_SENDER_RE.test(s)) (bySender[s] = bySender[s] || []).push(p);
  });
  const out = [];
  Object.keys(byThread).forEach(function (k) { const v = byThread[k]; out.push(['thread', k, v[v.length - 1], v.length, '']); });
  Object.keys(bySender).forEach(function (k) {
    const v = bySender[k]; const uniq = v.filter(function (x, i, a) { return a.indexOf(x) === i; });
    out.push(['sender', k, uniq.length === 1 ? v[0] : '', v.length, uniq.length > 1 ? 'conflict: ' + uniq.join(' / ') + ' (not used)' : '']);
  });
  let sh = ss.getSheetByName('Learned'); if (sh) sh.clear(); else sh = ss.insertSheet('Learned');
  const head = ['Kind', 'Key', 'Goes to', 'Times corrected', 'Note'];
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  if (out.length) sh.getRange(2, 1, out.length, head.length).setValues(out);
}

// Used by analyze()
function loadLearned_(ss) {
  const L = { exact: {}, thread: {}, sender: {} };
  const cor = ss.getSheetByName('Corrections');
  if (cor) cor.getDataRange().getValues().slice(1).forEach(function (r) { L.exact[r[2] + '|' + r[6]] = { project: r[8], folder: r[9] }; });
  const sh = ss.getSheetByName('Learned');
  // People the directory has seen on several jobs (e.g. a lumber yard) never become a sender rule: one job's
  // corrections would misfile the others. Their threads and exact files are still learned.
  const multi = {}; const cs = ss.getSheetByName('Contacts');
  if (cs) cs.getDataRange().getValues().slice(1).forEach(function (r) { if (String(r[7]).indexOf(';') !== -1) multi[r[0]] = true; });
  // Senders need 2+ agreeing corrections before they become a rule; threads need one.
  if (sh) sh.getDataRange().getValues().slice(1).forEach(function (r) {
    if (!r[2]) return;
    if (r[0] === 'thread' || (r[3] >= 2 && !multi[r[1]])) L[r[0]][r[1]] = r[2];
  });
  return L;
}

// Applies a reviewer's answer for one exact file. Returns true if it decided the item.
function applyExactCorrection_(it, L) {
  const c = L.exact[it.msg + '|' + it.att]; if (!c) return false;
  it.folderOverride = c.folder || '';
  return applyAnswer_(it, c.project, 'reviewer');
}
// Same, for a learned thread or sender.
function applyLearned_(it, L) {
  const t = L.thread[it.inbox + '|' + it.thread]; if (t) return applyAnswer_(it, t, 'learned (thread)');
  const s = L.sender[senderOf_(it.from)]; if (s) return applyAnswer_(it, s, 'learned (sender)');
  return false;
}
function applyAnswer_(it, v, how) {
  if (v === 'Not Alta business') { it.skip = 'not Alta business (' + how + ')'; it.project = ''; return true; }
  if (/^Skip/.test(v)) { it.skip = 'not worth keeping (' + how + ')'; it.project = ''; return true; }
  if (v === 'Company paperwork') { it.skip = ''; it.admin = true; it.project = ''; it.how = how; return true; }
  it.skip = ''; it.admin = false; it.project = v; it.how = how; return true;
}

// Self-test: corrects 2 files from the busiest unsure sender, checks the filer learns that sender, then removes the test.
function selfTestLearning() {
  const ss = dryRunSpreadsheet_(); const sh = ss.getSheetByName('Results'); const res = sh.getDataRange().getValues();
  const by = {};
  for (let i = 1; i < res.length; i++) {
    if (!/^To review/.test(res[i][0])) continue;
    const s = senderOf_(res[i][3]); if (/altaproperty\.com$/.test(s)) continue;
    const b = (by[s] = by[s] || {}); if (!b[res[i][11]]) b[res[i][11]] = i;
  }
  // Test a sender the directory has NOT seen on several jobs (multi-job senders are blocked on purpose).
  const multi = {}; const cs = ss.getSheetByName('Contacts');
  if (cs) cs.getDataRange().getValues().slice(1).forEach(function (r) { if (String(r[7]).indexOf(';') !== -1) multi[r[0]] = true; });
  const sender = Object.keys(by).filter(function (s) { return !multi[s] && Object.keys(by[s]).length >= 3; })
    .sort(function (a, b) { return Object.keys(by[b]).length - Object.keys(by[a]).length; })[0];
  const rows = Object.keys(by[sender]).slice(0, 2).map(function (m) { return by[sender][m]; });
  const before = Object.keys(by[sender]).length;
  rows.forEach(function (i) { sh.getRange(i + 1, 17).setValue('10 S Harbor Dr'); });
  const cor = ss.getSheetByName('Corrections'); const startRow = cor ? cor.getLastRow() + 1 : 2;
  learnFromResults();
  analyze();
  const after = ss.getSheetByName('Results').getDataRange().getValues();
  const learned = after.filter(function (r) { return r[8] === 'learned (sender)' && senderOf_(r[3]) === sender; }).length;
  const exact = after.filter(function (r) { return r[8] === 'reviewer'; }).length;
  Logger.log('TEST sender ' + sender + ': emails unsure before ' + before + '; after 2 corrections -> exact files fixed: ' + exact + ', other files learned from sender: ' + learned);
  // clean up the test
  const c2 = ss.getSheetByName('Corrections'); c2.deleteRows(startRow, c2.getLastRow() - startRow + 1);
  rebuildLearned_(ss);
  analyze();
  Logger.log('Test removed; Results restored.');
}
