// StepAhead: email-attachment filer, DRY RUN ONLY.
// Reads email (read-only) and writes a review spreadsheet in admin@'s own Drive. Moves, renames and labels nothing.
//
// Step 1  collectAttachments()  -> fills sheet "Raw" (one row per attachment). Resumable: run again until log says DONE.
// Step 2  analyze()             -> fills sheet "Results" (project, folder, proposed name, status). Re-run any time after tuning rules.
// resetDryRun() clears progress so step 1 starts over.

const DRY_DAYS = 90;
const INVENTORY_SHEET_ID = '1yeywgcNuFKJTduOroFWqY6G4APpo9oMJqe6eUSRnGDM';
const RAW_HEADER = ['Inbox', 'Message ID', 'Thread ID', 'Date', 'From', 'To', 'Subject', 'Body (first 1500 chars)', 'Attachment', 'Type', 'Size (KB)'];

// ---------- Projects and the words that identify them ----------
// Aliases are written in NORMALIZED form (see norm()): lower case, "east"->"e", "south"->"s",
// "street"->"st", "avenue"->"ave", "drive"->"dr", "central park west"->"cpw", ordinals dropped (67th -> 67),
// punctuation -> spaces.
const PROJECTS = [
  { name: '40 Payne Ave', short: '40 Payne Ave', status: 'Active', aliases: ['40 payne'], weak: ['payne ave', 'payne ln'], strip: '40\\s*payne\\s*(avenue|ave|lane|ln)?' },
  { name: '10 S Harbor Dr', short: '10 S Harbor Dr', status: 'Active', aliases: ['10 s harbor', 's harbor dr', '10 harbor dr'], weak: ['2604', 'harbor dr'], strip: '(10\\s*)?(s\\.?|south)\\s*harbou?r(\\s*(drive|dr\\.?))?' },
  { name: '37 E 67th - Basement & 1A', short: '37 E 67th Basement & 1A', status: 'Active', aliases: ['37 e 67', 'p2025 128', 'm01281081'], weak: ['35 e 67'], strip: '3[57]\\s*(e\\.?|east)?\\s*67(th)?(\\s*(street|st\\.?))?' },
  { name: '37 E 67th St - 5AB/6AB', short: '37 E 67th 5AB/6AB', status: 'Completed', aliases: ['5ab', '6ab', '5ab 6ab'], strip: '37\\s*(e\\.?|east)?\\s*67(th)?(\\s*(street|st\\.?))?' },
  { name: '333 CPW', short: '333 CPW', status: 'Completed', aliases: ['333 cpw'], strip: '333\\s*(cpw|central park west)' },
  // Emi (Dec 17): 25 CPW is two jobs. The existing "25 CPW" folder is apt 20H; 20G was a small job with no folder.
  { name: '25 CPW', aka: ['25 CPW - 20H'], short: '25 CPW 20H', status: 'Completed', aliases: ['25 cpw', 'sc24 0200'], strip: '25\\s*(cpw|central park west)' },
  // Emi (Dec 18 call): 20G gets its own folder, separate from 20H. Small job, little new mail expected.
  { name: '25 CPW - 20G', short: '25 CPW 20G', status: 'Completed', aliases: ['20g'], strip: '25\\s*(cpw|central park west)(\\s*(apt\\.?\\s*)?20g)?' },
  { name: '258 Riverside Drive', short: '258 Riverside', status: 'Completed', aliases: ['258 riverside'], strip: '258\\s*riverside(\\s*(drive|dr\\.?))?' },
  { name: '515 Park Ave', short: '515 Park Ave', status: 'Completed', aliases: ['515 park'], strip: '515\\s*park(\\s*(avenue|ave\\.?))?' },
  { name: '180 E 75th St', short: '180 E 75th', status: 'Completed', aliases: ['180 e 75'], strip: '180\\s*(e\\.?|east)?\\s*75(th)?(\\s*(street|st\\.?))?' },
  { name: '59 E 64th St', short: '59 E 64th', status: 'Completed', aliases: ['59 e 64'], strip: '59\\s*(e\\.?|east)?\\s*64(th)?(\\s*(street|st\\.?))?' },
  { name: '48 1/2 East 7th St', short: '48.5 E 7th', status: 'Completed', aliases: ['48 1 2 e 7', '48 5 e 7', '48 e 7'], strip: '48(\\.5|\\s*1/2)?\\s*(e\\.?|east)?\\s*7(th)?(\\s*(street|st\\.?))?' },
  { name: '72 Georgica Close', short: '72 Georgica', status: 'Completed', aliases: ['72 georgica', 'georgica close'], weak: ['georgica'], strip: '(72\\s*)?georgica(\\s*(close|road|rd))?' },
  // Added Dec 17 from Emi's project list
  { name: '44 W 12th St', short: '44 W 12th St', status: 'Active', aliases: ['44 w 12'], strip: '44\\s*(w\\.?|west)?\\s*12(th)?(\\s*(street|st\\.?))?' },
  // Emi (Dec 18 call): 24 E 81st is not a project.
  { name: '24 E 81st St', short: '24 E 81st St', status: 'Not a job', aliases: ['24 e 81'], strip: '24\\s*(e\\.?|east)?\\s*81(st)?(\\s*(street|st\\.?))?' },
  // Not Alta jobs (Emi, Dec 17): recognized so their emails are skipped instead of sent to review
  { name: '80 Wyandanch Ln', status: 'Not a job', aliases: ['80 wyandanch', 'wyandanch'] },
  { name: '164 E 71st St', status: 'Not a job', aliases: ['164 e 71'] },
  { name: '167 E 65th St', status: 'Not a job', aliases: ['167 e 65'] },
  { name: '1016 Madison Ave', status: 'Not a job', aliases: ['1016 madison'] },
  { name: '1 CPW', status: 'Not a job', aliases: ['1 cpw'] },
  { name: '3200 Harrison St', status: 'Not a job', aliases: ['3200 harrison'] },
];

// Company paperwork (insurance, licenses, COIs) goes to Resources, not a project, unless the FILE NAME names a project.
const ADMIN_RE = /\b(coi|cois|certificate of insurance|insurance|policy|binder|liability|workers comp|wc|nysif|disability|dbl|pfl|db120|licensing|w ?9|broker|cg ?20\d\d|endorsement|hold harmless|bor|cgl|umbrella|premium|underwriting|loss control|nyll|excess|carrier|premium audit)\b/;
// Delivery/shipping notifications: Gmail threads these by subject across different jobs, so never trust thread or contact history for them.
const DELIVERY_RE = /\b(delivery|delivered|out for delivery|shipment|shipping|tracking|order|orders|pickup)\b/i;
const ADMIN_FOLDER = '03 - Alta Property Resources / Licensing & Compliance';
// Emi (Dec 18 call): insurance gets one subfolder called "Insurance". Licenses, W-9s and the rest stay in Licensing & Compliance.
const INSURANCE_FOLDER = ADMIN_FOLDER + ' / Insurance';
const INSURANCE_RE = /\b(coi|cois|certificate of insurance|insurance|policy|binder|liability|workers comp|wc|nysif|disability|dbl|pfl|db120|broker|cg ?20\d\d|endorsement|hold harmless|cgl|umbrella|premium|underwriting|loss control|nyll|excess|carrier|premium audit)\b/;
// Emi (Dec 18 call): invoices go to an Invoices subfolder inside each project.
const INVOICE_FOLDER = '09 - INVOICES';
const INVOICE_RE = /\b(invoice|invoices|inv\d*|statement|statements|receipt|receipts|payment|proforma|bill)\b/;
// Statuses decided on the Dec 18 call. These win over the project list sheet.
const FINAL_STATUS = { '24 E 81st St': 'Not a job', '44 W 12th St': 'Active' };
const BILLING_RE = /\b(invoice|inv\d*|statement|statements|receipt|payment|proforma|order ?ack|ordack|acknowledgement|wire|bill|balance)\b/;
const AUTOMATED_SENDER_RE = /(noreply|no-reply|donotreply|do-not-reply|notification|notifications|invoice\+statements|billing|payments|informeddelivery|reply@timetopet|docusign|quickbooks|stripe|intuit|order\.homedepot|fedex|ups\.com|usps)/;

function norm(s) {
  return (' ' + String(s || '').toLowerCase() + ' ')
    .replace(/(\d+)\s*(st|nd|rd|th)\b/g, '$1')
    .replace(/\b(\d+)(e|w|s|n)(\d*)\b/g, '$1 $2 $3')
    .replace(/\b(e|w)(\d+)\b/g, '$1 $2')
    .replace(/\bcentral park west\b/g, 'cpw')
    .replace(/\beast\b/g, 'e').replace(/\bwest\b/g, 'w').replace(/\bsouth\b/g, 's').replace(/\bnorth\b/g, 'n')
    .replace(/\bstreet\b/g, 'st').replace(/\bavenue\b/g, 'ave').replace(/\bdrive\b/g, 'dr').replace(/\blane\b/g, 'ln')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ');
}
function has(normText, alias) { return normText.indexOf(' ' + alias + ' ') !== -1; }

// ---------- Step 1: collect ----------
function collectAttachments() {
  const t0 = Date.now();
  const props = PropertiesService.getScriptProperties();
  const ss = dryRunSpreadsheet_();
  let raw = ss.getSheetByName('Raw');
  if (!raw) { raw = ss.insertSheet('Raw'); raw.appendRow(RAW_HEADER); raw.setFrozenRows(1); }
  let state = JSON.parse(props.getProperty('DRY_STATE') || '{"u":0,"page":""}');
  while (state.u < USERS.length) {
    if (Date.now() - t0 > 4.5 * 60 * 1000) { props.setProperty('DRY_STATE', JSON.stringify(state)); Logger.log('Paused (time limit). Run collectAttachments again.'); return; }
    const user = USERS[state.u];
    const q = encodeURIComponent('newer_than:' + DRY_DAYS + 'd has:attachment -in:chats -in:spam -in:trash');
    const list = apiGet(user, 'gmail', 'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=100&q=' + q + (state.page ? '&pageToken=' + state.page : ''));
    const ids = (list.messages || []).map(function (m) { return m.id; });
    const rows = [];
    const tok = tokenFor(user, SCOPES.gmail);
    for (let i = 0; i < ids.length; i += 25) {
      const reqs = ids.slice(i, i + 25).map(function (id) {
        return { url: 'https://gmail.googleapis.com/gmail/v1/users/me/messages/' + id + '?format=full', headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true };
      });
      fetchAllRetry_(reqs).forEach(function (res) {
        if (res.getResponseCode() !== 200) return;
        messageRows_(user, JSON.parse(res.getContentText())).forEach(function (r) { rows.push(r); });
      });
    }
    if (rows.length) raw.getRange(raw.getLastRow() + 1, 1, rows.length, RAW_HEADER.length).setValues(rows);
    Logger.log(user + ': +' + ids.length + ' emails, +' + rows.length + ' attachments');
    if (list.nextPageToken) { state.page = list.nextPageToken; } else { state = { u: state.u + 1, page: '' }; }
    props.setProperty('DRY_STATE', JSON.stringify(state));
  }
  Logger.log('DONE. Raw rows: ' + (raw.getLastRow() - 1) + '  Sheet: ' + ss.getUrl());
}

function messageRows_(user, m) {
  const h = {}; (m.payload.headers || []).forEach(function (x) { h[x.name.toLowerCase()] = x.value; });
  const atts = []; let body = '';
  (function walk(p) {
    if (p.filename) atts.push({ name: p.filename, type: p.mimeType, kb: Math.round((p.body && p.body.size || 0) / 1024) });
    else if (p.mimeType === 'text/plain' && p.body && p.body.data && !body) {
      try { body = Utilities.newBlob(Utilities.base64DecodeWebSafe(p.body.data)).getDataAsString(); } catch (e) {}
    }
    (p.parts || []).forEach(walk);
  })(m.payload);
  body = body.split(/\n(?:On .{0,200}wrote:|From: .*\nSent:|-----Original Message-----)/)[0].replace(/^>.*$/gm, '').replace(/\s+/g, ' ').slice(0, 1500);
  const date = new Date(Number(m.internalDate));
  return atts.map(function (a) {
    return [user.split('@')[0], m.id, m.threadId, date, h.from || '', (h.to || '').slice(0, 300), h.subject || '', body, a.name, a.type, a.kb];
  });
}

function resetDryRun() {
  PropertiesService.getScriptProperties().deleteProperty('DRY_STATE');
  const ss = dryRunSpreadsheet_(); const raw = ss.getSheetByName('Raw');
  if (raw) raw.clear();
  Logger.log('Reset. Next collectAttachments starts from scratch.');
}

function dryRunSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('DRY_SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  const ss = SpreadsheetApp.create('StepAhead - Filer dry run (private)');
  props.setProperty('DRY_SHEET_ID', ss.getId());
  return ss;
}

// ---------- Step 2: analyze ----------
function analyze() {
  const ss = dryRunSpreadsheet_();
  const raw = ss.getSheetByName('Raw').getDataRange().getValues(); raw.shift();
  const inv = SpreadsheetApp.openById(INVENTORY_SHEET_ID).getSheets()[0].getDataRange().getValues(); inv.shift();
  const inDrive = {}; inv.forEach(function (r) { if (r[3] !== 'folder') inDrive[normFile_(r[2])] = r[1]; });
  const folders = {}; inv.forEach(function (r) { if (r[3] === 'folder') folders[r[1] + ' / ' + r[2]] = true; });
  const plChanges = applyProjectList_();          // Emi's confirmed project list (ProjectList.gs)
  const L = loadLearned_(ss);                      // reviewer corrections (Learning.gs)

  // Pass 1: rules on each attachment
  const items = raw.map(function (r) {
    const it = { inbox: r[0], msg: r[1], thread: r[2], date: r[3], from: r[4], to: r[5], subject: r[6], body: r[7], att: r[8], type: r[9], kb: r[10] };
    it.skip = skipReason_(it);
    const m = matchProject_(it);
    it.project = m.project; it.how = m.how; it.alts = m.alts;
    const fileText = norm(it.att) + ' ' + norm(it.subject);
    // Company paperwork: unless the file name itself names the project, send it to Resources.
    if (!it.skip && ADMIN_RE.test(fileText) && !/license agreement/.test(fileText) && it.how !== 'file name') { it.admin = true; it.project = ''; it.how = ''; }
    // Billing with no project: goes to review (Emi, Dec 18: she knows which job a PO-only invoice belongs to, and the system learns from her answer).
    if (!it.skip && !it.admin && !it.project && BILLING_RE.test(fileText)) it.billing = true;
    it.newAddr = newAddress_(it.subject + ' ' + it.att);
    const pj = PROJECTS.filter(function (x) { return x.name === it.project; })[0];
    if (pj && pj.status === 'Not a job') { it.skip = 'not an Alta job (' + pj.name + ')'; it.project = ''; }
    applyExactCorrection_(it, L);                  // a reviewer's answer for this exact file always wins
    return it;
  });
  // Pass 2: same email thread; then same sender, but only if that sender's emails point to ONE project at least twice
  const byThread = {}, bySender = {};
  items.forEach(function (it) {
    if (!it.project || it.skip || it.how === 'sender history') return;
    (byThread[it.inbox + it.thread] = byThread[it.inbox + it.thread] || {})[it.project] = 1;
    const s = senderOf_(it.from);
    if (/altaproperty\.com$/.test(s)) return;
    const b = (bySender[s] = bySender[s] || {}); (b[it.project] = b[it.project] || {})[it.msg] = 1;
  });
  const threadMap = loadThreadMap_(ss), contactMap = loadContactMap_(ss);
  items.forEach(function (it) {
    if (it.project || it.skip || it.admin) return;
    if (applyLearned_(it, L)) return;              // learned from earlier corrections
    const t = Object.keys(byThread[it.inbox + it.thread] || {});
    if (t.length === 1) { it.project = t[0]; it.how = 'same email thread'; return; }
    // History-based guesses are unsafe for delivery notices and for emails that name an address we don't know.
    if (DELIVERY_RE.test(it.subject) || it.newAddr) return;
    // Directory: an earlier email in this thread (up to 12 months back) named the project
    if (threadMap[it.inbox + '|' + it.thread]) { it.project = threadMap[it.inbox + '|' + it.thread]; it.how = 'thread history'; return; }
    // Directory: the sender (or, for emails Alta sent, a recipient) works on exactly one project
    const people = [senderOf_(it.from)].concat(/altaproperty\.com/.test(senderOf_(it.from)) ? String(it.to || '').split(',').map(senderOf_) : []);
    const known = people.map(function (e) { return contactMap[e]; }).filter(function (x) { return x; });
    const uniq = known.filter(function (x, i, a) { return a.indexOf(x) === i; });
    if (uniq.length === 1) { it.project = uniq[0]; it.how = 'known contact'; return; }
    const b = bySender[senderOf_(it.from)] || {}; const ps = Object.keys(b);
    if (ps.length === 1 && Object.keys(b[ps[0]]).length >= 2) { it.project = ps[0]; it.how = 'sender history'; }
  });
  // Pass 3: folder, name, duplicates, already in Drive
  const firstRow = {}, newAddrs = {};
  const out = items.map(function (it, i) {
    const p = PROJECTS.filter(function (x) { return x.name === it.project; })[0];
    const key = normFile_(it.att) + '|' + it.kb;
    let status;
    if (it.skip) status = 'Skip: ' + it.skip;
    else if (inDrive[normFile_(it.att)]) status = 'Already in Drive';
    else if (firstRow[key]) status = 'Duplicate of row ' + firstRow[key];
    else if (it.admin) status = 'Company paperwork';
    else if (!p) status = 'To review' + (it.newAddr ? ' (new address? ' + it.newAddr + ')' : it.alts ? ' (could be: ' + it.alts + ')' : '');
    else status = 'Would file';
    if (!it.skip && !firstRow[key]) firstRow[key] = i + 2;
    if (/^To review \(new address/.test(status)) newAddrs[it.newAddr] = (newAddrs[it.newAddr] || 0) + 1;
    let folderPath = '', proposed = '';
    const d = Utilities.formatDate(new Date(it.date), 'America/New_York', 'MM-dd-yyyy');
    if (!it.skip && it.admin) { folderPath = INSURANCE_RE.test(norm(it.att) + ' ' + norm(it.subject)) ? INSURANCE_FOLDER : ADMIN_FOLDER; proposed = d + ' - ' + describe_(it.att, null) + ' - Alta Property'; }
    if (!it.skip && p) {
      const folder = it.folderOverride || folderFor_(it);
      const base = (p.status === 'Completed' ? '02 - Completed Projects / ' : '01 - Active Projects / ') + (p.folder || p.name);
      const real = folder.replace(/ \(.*\)$/, '');
      folderPath = folder ? base + ' / ' + folder + (folders['Alta Property / ' + base + ' / ' + real] ? '' : ' [new folder]') : base + ' (folder?)';
      proposed = d + ' - ' + describe_(it.att, p) + ' - ' + (p.short || p.name);
    }
    return [status, it.inbox, Utilities.formatDate(new Date(it.date), 'America/New_York', 'yyyy-MM-dd'), it.from, it.subject, it.att, it.kb,
      it.project || '', it.how || '', folderPath, proposed, it.msg];
  });
  let sh = ss.getSheetByName('Results'); if (sh) sh.clear(); else sh = ss.insertSheet('Results', 0);
  const header = ['Status', 'Inbox', 'Email date', 'From', 'Subject', 'Attachment', 'Size (KB)', 'Project', 'Matched by', 'Would go to folder', 'Proposed name', 'Message ID'];
  sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
  if (out.length) sh.getRange(2, 1, out.length, header.length).setValues(out);
  sh.setFrozenRows(1);
  summary_(ss, out, newAddrs);
  setupCorrectionColumns();                       // yellow "Correct project" column for reviewers
  Logger.log('Project list changes applied: ' + plChanges + '; corrections on file: ' + Object.keys(L.exact).length);
}

function summary_(ss, out, newAddrs) {
  const count = {}, how = {}, proj = {};
  out.forEach(function (r) {
    const s = r[0].replace(/ \(.*| of row \d+/, ''); count[s] = (count[s] || 0) + 1;
    if (s === 'Would file') { how[r[8]] = (how[r[8]] || 0) + 1; proj[r[7]] = (proj[r[7]] || 0) + 1; }
  });
  let sh = ss.getSheetByName('Summary'); if (sh) sh.clear(); else sh = ss.insertSheet('Summary', 0);
  const rows = [['Dry run: last ' + DRY_DAYS + ' days, both inboxes. Nothing was moved.', ''], ['', ''], ['Status', 'Attachments']];
  Object.keys(count).sort().forEach(function (k) { rows.push([k, count[k]]); });
  rows.push(['', ''], ['Matched by (Would file)', 'Attachments']);
  Object.keys(how).sort().forEach(function (k) { rows.push([k, how[k]]); });
  rows.push(['', ''], ['Project (Would file)', 'Attachments']);
  Object.keys(proj).sort().forEach(function (k) { rows.push([k, proj[k]]); });
  rows.push(['', ''], ['Addresses in emails that are not in the project list', 'Attachments']);
  Object.keys(newAddrs || {}).sort(function (a, b) { return newAddrs[b] - newAddrs[a]; }).forEach(function (k) { rows.push([k, newAddrs[k]]); });
  sh.getRange(1, 1, rows.length, 2).setValues(rows);
  Logger.log(JSON.stringify({ status: count, how: how, projects: proj, newAddresses: newAddrs }));
}

function skipReason_(it) {
  const n = String(it.att).toLowerCase(), t = String(it.type).toLowerCase();
  if (/\.(ics|vcf|p7s|asc)$/.test(n) || /calendar|pgp|pkcs7|x-pkcs/.test(t) || n === 'winmail.dat') return 'invite or signature file';
  if (/^image/.test(t) && it.kb < 40) return 'small image (logo/signature)';
  if (/^(image|outlook|logo|signature|banner)[-_ ]?\d*\.(png|jpe?g|gif)$/.test(n) && it.kb < 300) return 'email image';
  if (AUTOMATED_SENDER_RE.test(senderOf_(it.from)) || /package has been delivered|your order|order confirmation|shipping confirmation/i.test(it.subject)) return 'automated email (receipts, deliveries)';
  return '';
}

function matchProject_(it) {
  const parts = [[norm(it.att), 3, 'file name'], [norm(it.subject), 2, 'subject'], [norm(it.body), 1, 'email text']];
  const score = {}, why = {};
  PROJECTS.forEach(function (p) {
    parts.forEach(function (part) {
      p.aliases.forEach(function (a) { if (has(part[0], a)) { score[p.name] = (score[p.name] || 0) + part[1] * 2; why[p.name] = why[p.name] || part[2]; } });
      (p.weak || []).forEach(function (a) { if (has(part[0], a)) { score[p.name] = (score[p.name] || 0) + part[1]; why[p.name] = why[p.name] || part[2]; } });
    });
  });
  // 37 E 67th: units 5AB/6AB mean the completed job; otherwise the active one
  if (score['37 E 67th St - 5AB/6AB'] && !score['37 E 67th - Basement & 1A']) {
    const all = parts.map(function (x) { return x[0]; }).join(' ');
    if (!has(all, '67')) delete score['37 E 67th St - 5AB/6AB'];
  }
  if (score['37 E 67th St - 5AB/6AB'] && score['37 E 67th - Basement & 1A']) delete score['37 E 67th - Basement & 1A'];
  // 25 CPW: "20G" means the 20G job, but only if 25 CPW / Central Park West is also mentioned
  if (score['25 CPW - 20G'] && !score['25 CPW']) delete score['25 CPW - 20G'];
  if (score['25 CPW - 20G'] && score['25 CPW']) delete score['25 CPW'];
  const ranked = Object.keys(score).sort(function (a, b) { return score[b] - score[a]; });
  if (!ranked.length) return {};
  if (ranked.length > 1 && score[ranked[0]] === score[ranked[1]]) return { alts: ranked.join(', ') };
  return { project: ranked[0], how: why[ranked[0]] };
}

// Folder: decide from the FILE NAME first; only if that says nothing, use the subject.
function folderFor_(it) {
  const t = String(it.type).toLowerCase(), f = String(it.att).toLowerCase();
  const byText = function (n) {
    if (/\b(rendering|renderings|render)\b/.test(n)) return '06 - RENDERINGS';
    if (INVOICE_RE.test(n)) return INVOICE_FOLDER;
    if (/\b(contract|agreement|proposal|coi|insurance|w ?9|permit application|articles|llc|change order|estimate|quote|aia|license agreement)\b/.test(n)) return '08 - DOCUMENTS';
    if (/\b(schedule|specification|specifications|selection|worksheet|appliance|appliances|spec|specs|finish|finishes|hardware|load calculation)\b/.test(n)) return '02 - SCHEDULES';
    if (/\b(plan|plans|elevation|elevations|section|sections|drawing|drawings|dwg|dwgs|set|survey|rcp|layout|detail|details|a ?\d{3}|s ?\d{3}|m ?\d{3}|e ?\d{3}|sk ?\d+|permit|dob|paa|structural|mep|shop|mark ?up|markup|stamped)\b/.test(n)) return '01 - DRAWINGS';
    return '';
  };
  const fromName = byText(norm(it.att));
  if (fromName) return fromName;
  if (/^image|heic|heif/.test(t) || /\.(heic|heif|jpe?g|png)$/.test(f)) {
    if (/^screenshot/.test(f)) return '05 - INSPO PHOTOS (check: screenshot)';
    return /^(img|image|photo)[_ ]?\d+/.test(f) ? '03 - PROGRESS PHOTOS (check: could be inspo)' : '05 - INSPO PHOTOS (check)';
  }
  const fromSubject = byText(norm(it.subject));
  if (fromSubject) return fromSubject;
  if (/sheet|excel/.test(t)) return '02 - SCHEDULES';
  if (/pdf|dwg|cad/.test(t)) return '01 - DRAWINGS (check)';
  return '';
}

function describe_(att, p) {
  let d = String(att).replace(/\.[a-z0-9]{2,5}$/i, '');
  if (/^screenshot/i.test(d)) return 'Screenshot';
  d = d.replace(/\b\d{4}[.\-_]\d{1,2}[.\-_]\d{1,2}\b|\b\d{1,2}[.\-_]\d{1,2}[.\-_]\d{2,4}\b/g, ' ');
  d = d.replace(/[_]+/g, ' ');
  if (p && p.strip) d = d.replace(new RegExp(p.strip, 'ig'), ' ');
  d = d.replace(/\s*-\s*(-\s*)+/g, ' - ').replace(/\s+/g, ' ').replace(/^[\s\-.,]+|[\s\-.,]+$/g, '');
  return d || 'Attachment';
}

// Spots street addresses that are not one of our projects (e.g. "44 W12", "151 East 85th Street").
function newAddress_(text) {
  const t = ' ' + String(text) + ' ';
  const m = t.match(/\b(\d{1,4})\s*(e|w|east|west)\.?\s*(\d{1,3})(st|nd|rd|th)?\b/i) ||
            t.match(/\b(\d{1,5})\s+([A-Z][a-z]+)\s+(St|Street|Ave|Avenue|Dr|Drive|Rd|Road|Ln|Lane|Close|Pl|Place|Blvd)\b/);
  if (!m) return '';
  const a = norm(m[0]).trim().replace(/\s+/g, ' ');
  const known = PROJECTS.some(function (p) { return p.aliases.concat(p.weak || []).some(function (x) { return (' ' + a + ' ').indexOf(' ' + x + ' ') !== -1 || (' ' + x + ' ').indexOf(' ' + a + ' ') !== -1; }); });
  if (known || /^151 e 85/.test(a)) return '';   // 151 E 85th = Alta's office address
  return m[0].trim();
}
function normFile_(s) { return String(s || '').toLowerCase().replace(/\.[a-z0-9]{2,5}$/, '').replace(/[^a-z0-9]+/g, ''); }
function senderOf_(from) { const m = String(from).match(/<([^>]+)>/); return (m ? m[1] : String(from)).toLowerCase().trim(); }
