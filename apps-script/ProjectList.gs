// StepAhead: the project list Emi confirms once. The filer reads it, so her answers change filing directly.
// buildProjectChecklist() creates "Alta Property - Project list (please check)" in admin@'s My Drive.
// Pre-filled columns are our guesses from email; the filer only USES a row's extra names after Emi marks it "Yes"
// or types corrections. New jobs she marks Active are added as projects. "Not a job" rows are ignored.

// Town and city names describe many jobs, so they never count as a job's name.
const PLACE_WORDS_RE = /^(north haven|sag harbor|east hampton|southampton|bridgehampton|the hamptons|hamptons|new york|nyc|ny|manhattan|brooklyn|upper east side|ues|uws)$/;
const PL_HEAD = ['Project', 'Status (Active / Completed / Not a job)', 'Drive folder', 'Other names, nicknames, job numbers (our guess)',
  'Client (our guess)', 'Architect or designer (our guess)', 'Main suppliers (our guess)', 'Is this right? (Yes / Fix)', 'Corrections or extra names (comma separated)'];

function buildProjectChecklist() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('PROJECT_LIST_ID')) { Logger.log('Already exists: ' + SpreadsheetApp.openById(props.getProperty('PROJECT_LIST_ID')).getUrl()); return; }
  const dry = dryRunSpreadsheet_();
  const prof = {}; const ps = dry.getSheetByName('Profiles');
  if (ps) ps.getDataRange().getValues().slice(1).forEach(function (r) { prof[r[0]] = r; });
  const rows = PROJECTS.map(function (p) {
    const r = prof[p.name] || [];
    const folder = p.status === 'Completed' ? '02 - Completed Projects / ' + p.name : p.status === 'Active' ? '01 - Active Projects / ' + p.name : '(no folder yet)';
    return [p.name, p.status === 'No Drive folder' ? 'Active?' : p.status, folder, ownWords_(r[4] || '', p.name), r[1] || '', r[2] || '', r[3] || '', '', ''];
  });
  ['44 W 12th St', '164 E 71st St', '167 E 65th St', '24 E 81st St', '1016 Madison Ave', '1 CPW'].forEach(function (a) {
    rows.push([a, 'Possible new job? (found in email)', '(no folder yet)', '', '', '', '', '', '']);
  });
  const ss = SpreadsheetApp.create('Alta Property - Project list (please check)');
  const sh = ss.getActiveSheet().setName('Projects');
  sh.getRange(1, 1, 1, PL_HEAD.length).setValues([PL_HEAD]).setFontWeight('bold').setWrap(true).setBackground('#efefef');
  sh.getRange(2, 1, rows.length, PL_HEAD.length).setValues(rows).setWrap(true).setVerticalAlignment('top');
  sh.getRange(2, 2, rows.length, 1).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Active', 'Completed', 'Not a job'], true).setAllowInvalid(true).build());
  sh.getRange(2, 8, rows.length, 1).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Yes', 'Fix'], true).setAllowInvalid(true).build());
  sh.getRange(2, 8, rows.length, 2).setBackground('#fff2cc');
  sh.setFrozenRows(1); sh.setColumnWidths(1, 1, 170); sh.setColumnWidths(2, 1, 150); sh.setColumnWidths(3, 1, 220); sh.setColumnWidths(4, 4, 230); sh.setColumnWidths(8, 1, 110); sh.setColumnWidths(9, 1, 260);
  const q = ss.insertSheet('Questions');
  const qs = [['Question', 'Your answer'],
    ['1. On the Projects tab, is each job\'s status right? Mark "Yes" or "Fix" in the yellow column.', ''],
    ['2. Are any of the "Possible new job?" addresses real jobs? If yes, set them to Active.', ''],
    ['3. 40 Payne Ave looks like Meaghan\'s own house. Should the filer file those emails, or leave them alone?', ''],
    ['4. Do supplier orders (Prince Lumber, Trade Supply Group, Riverhead) include a job name or PO number? If so, what does it look like?', ''],
    ['5. Do supplier invoices go to ap@altaproperty.com? Should the filer read that inbox too?', ''],
    ['6. Insurance and license paperwork: OK to file it in 03 - Alta Property Resources / Licensing & Compliance?', '']];
  q.getRange(1, 1, qs.length, 2).setValues(qs).setWrap(true).setVerticalAlignment('top');
  q.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground('#efefef'); q.getRange(2, 2, qs.length - 1, 1).setBackground('#fff2cc');
  q.setColumnWidth(1, 520); q.setColumnWidth(2, 380);
  props.setProperty('PROJECT_LIST_ID', ss.getId());
  Logger.log('Created: ' + ss.getUrl());
}

// Called at the start of analyze(): merges Emi's answers into PROJECTS.
// Rules (after Emi filled it in, Dec 17):
//  - Rows match a project by name, or by an alias name ("aka"), e.g. "25 CPW - 20H" is the existing "25 CPW".
//  - "Not a job": if the job has a Drive folder (e.g. 180 E 75th, kept for its drawings) it keeps filing there;
//    otherwise its emails are skipped. A new "Active"/"Completed" row becomes a project.
//  - Identifying words used: column D (addresses/job numbers), client full names (E) and short names in column I.
//    Free-text notes in column I (sentences) are ignored, never treated as names. Alta staff names are never used.
const STAFF_RE = /\b(meaghan|egan|emi|girardi|mobolaji|aturu|alta property)\b/;
const NOTE_WORDS_RE = /\b(didn t|did not|we|this|that|there|have|has|but|not|job|jobs|folder|drive|note|small|future|year|until|maybe|may|should|kept|keep|end up|projects)\b/;
function applyProjectList_() {
  const id = PropertiesService.getScriptProperties().getProperty('PROJECT_LIST_ID'); if (!id) return 0;
  const rows = SpreadsheetApp.openById(id).getSheetByName('Projects').getDataRange().getValues().slice(1);
  const items = function (r) {
    const out = [];
    String(r[3]).split(',').forEach(function (w) { out.push(w); });
    String(r[4]).split(',').forEach(function (w) { if (w.trim().split(/\s+/).length >= 2) out.push(w); });   // full client names only
    String(r[8]).split(',').forEach(function (w) { const n = norm(w).trim(); if (n && n.split(' ').length <= 4 && !NOTE_WORDS_RE.test(n)) out.push(w); });
    return out.map(function (w) { return norm(w).trim(); }).filter(String);
  };
  // Words listed for more than one job (e.g. a client with two jobs) can't identify a job, so they're never used.
  const seen = {};
  rows.forEach(function (r) { items(r).filter(function (w, i, a) { return a.indexOf(w) === i; }).forEach(function (w) { seen[w] = (seen[w] || 0) + 1; }); });
  let changed = 0;
  rows.forEach(function (r) {
    const name = String(r[0]).trim(), status = String(r[1]).trim(), hasFolder = /^0[12] - /.test(String(r[2]).trim());
    if (!name) return;
    let p = PROJECTS.filter(function (x) { return x.name === name || (x.aka || []).indexOf(name) !== -1; })[0];
    if (status === 'Not a job') {
      if (p && !hasFolder && p.status !== 'Not a job') { p.status = 'Not a job'; changed++; }
      if (!p) { PROJECTS.push({ name: name, status: 'Not a job', aliases: [norm(name).trim()] }); changed++; }
      if (!hasFolder) return;
    }
    if (!p) {
      if (status !== 'Active' && status !== 'Completed') return;           // unconfirmed "possible new job"
      p = { name: name, short: name, status: status === 'Active' ? 'No Drive folder' : 'Completed', aliases: [norm(name).trim()], weak: [] };
      PROJECTS.push(p); changed++;
    }
    items(r).filter(function (w) {
      return w.length >= 4 && !/^(apt|unit|suite|floor|fl)\s*\w+$/.test(w) && p.aliases.indexOf(w) === -1 && !otherProjectWord_(w, p.name) && seen[w] < 2 && !PLACE_WORDS_RE.test(w) && !STAFF_RE.test(w);
    }).forEach(function (w) { p.aliases.push(w); changed++; });
  });
  // Decisions from the Dec 18 call win over the sheet.
  Object.keys(FINAL_STATUS).forEach(function (n) {
    const p = PROJECTS.filter(function (x) { return x.name === n; })[0];
    if (p && p.status !== FINAL_STATUS[n]) { p.status = FINAL_STATUS[n]; changed++; }
  });
  return changed;
}

// A word that names a DIFFERENT project (e.g. "10 S Harbor Drive" guessed for 40 Payne) must never become an alias.
function otherProjectWord_(w, own) {
  const t = ' ' + norm(w).trim() + ' ';
  return PROJECTS.some(function (p) { return p.name !== own && p.aliases.concat(p.weak || []).some(function (a) { return t.indexOf(' ' + a + ' ') !== -1; }); });
}
function ownWords_(csv, own) {
  return String(csv).split(',').map(function (w) { return w.trim(); }).filter(function (w) { return w && !otherProjectWord_(w, own); }).join(', ');
}
