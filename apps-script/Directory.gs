// StepAhead: project directory, built from email (read-only).
// For each project, search both inboxes (last 12 months) for emails that name it, then record:
//   - which email THREADS belong to which project        -> sheet "Threads"
//   - which PEOPLE (email addresses) work on which project -> sheet "Contacts"
//   - an AI profile per project: client names, architect, key people, keywords -> sheet "Profiles"
// analyze() and aiReview() then use these. Nothing in Gmail or Drive is changed.
//
// Run buildDirectory() until the log says DONE (it pauses at the time limit), then buildProfiles().

const DIR_DAYS = 365;
const DIR_MAX_PER_SEARCH = 300;
const PROJECT_SEARCH = {
  // 40 Payne is also Meaghan's home address (it appears in personal email), so match the subject only.
  '40 Payne Ave': 'subject:("40 Payne") OR subject:("Payne Ave") OR subject:("Payne Lane")',
  '10 S Harbor Dr': '"10 South Harbor" OR "10 S Harbor" OR "South Harbor Dr" OR "South Harbor Drive" OR 2604',
  '37 E 67th - Basement & 1A': '"37 East 67th" OR "37 E 67th" OR "37E67" OR "37 E 67" OR "35 E 67" OR "35 East 67th" OR P2025-128 OR M01281081',
  '37 E 67th St - 5AB/6AB': '5AB OR 6AB',
  '333 CPW': '"333 CPW" OR "333 Central Park West"',
  '25 CPW': '"25 CPW" OR "25 Central Park West" OR SC24-0200',
  '258 Riverside Drive': '"258 Riverside"',
  '515 Park Ave': '"515 Park"',
  '180 E 75th St': '"180 East 75th" OR "180 E 75th"',
  '59 E 64th St': '"59 East 64th" OR "59 E 64th"',
  '48 1/2 East 7th St': '"48 1/2 East 7th" OR "48.5 E 7th" OR "48 1/2 E 7th"',
  '72 Georgica Close': '"72 Georgica" OR "Georgica Close" OR Wisch',
  '25 CPW - 20G': '("25 CPW" OR "25 Central Park West") 20G',
  '44 W 12th St': '"44 West 12th" OR "44 W 12th" OR "44 W12" OR "44 W. 12th"',
  '24 E 81st St': '"24 East 81st" OR "24 E 81st"',
};

function buildDirectory() {
  const t0 = Date.now();
  const props = PropertiesService.getScriptProperties();
  const ss = dryRunSpreadsheet_();
  let hits = ss.getSheetByName('DirHits');
  if (!hits) { hits = ss.insertSheet('DirHits'); hits.appendRow(['Project', 'Inbox', 'Message ID', 'Thread ID', 'Date', 'From', 'To', 'Cc', 'Subject', 'Snippet']); }
  const names = Object.keys(PROJECT_SEARCH);
  let st = JSON.parse(props.getProperty('DIR_STATE') || '{"p":0,"u":0}');
  while (st.p < names.length) {
    if (Date.now() - t0 > 4.5 * 60 * 1000) { props.setProperty('DIR_STATE', JSON.stringify(st)); Logger.log('Paused. Run buildDirectory again.'); return; }
    const project = names[st.p], user = USERS[st.u];
    const q = encodeURIComponent('(' + PROJECT_SEARCH[project] + ') newer_than:' + DIR_DAYS + 'd -in:spam -in:trash -in:chats');
    let ids = [], page = '';
    do {
      const list = apiGet(user, 'gmail', 'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=100&q=' + q + (page ? '&pageToken=' + page : ''));
      (list.messages || []).forEach(function (m) { ids.push(m.id); });
      page = list.nextPageToken || '';
    } while (page && ids.length < DIR_MAX_PER_SEARCH);
    ids = ids.slice(0, DIR_MAX_PER_SEARCH);
    const tok = tokenFor(user, SCOPES.gmail), rows = [];
    for (let i = 0; i < ids.length; i += 25) {
      const reqs = ids.slice(i, i + 25).map(function (id) {
        return { url: 'https://gmail.googleapis.com/gmail/v1/users/me/messages/' + id +
          '?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Cc&metadataHeaders=Subject',
          headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true };
      });
      fetchAllRetry_(reqs).forEach(function (r) {
        if (r.getResponseCode() !== 200) return;
        const m = JSON.parse(r.getContentText()); const h = {};
        (m.payload.headers || []).forEach(function (x) { h[x.name.toLowerCase()] = x.value; });
        rows.push([project, user.split('@')[0], m.id, m.threadId, new Date(Number(m.internalDate)), h.from || '', (h.to || '').slice(0, 500), (h.cc || '').slice(0, 500), h.subject || '', (m.snippet || '').slice(0, 300)]);
      });
    }
    if (rows.length) hits.getRange(hits.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    Logger.log(project + ' / ' + user + ': ' + rows.length + ' emails');
    st.u++; if (st.u >= USERS.length) { st.u = 0; st.p++; }
    props.setProperty('DIR_STATE', JSON.stringify(st));
  }
  summarizeDirectory_(ss);
  Logger.log('DONE. See sheets Threads and Contacts.');
}

function resetDirectory() {
  PropertiesService.getScriptProperties().deleteProperty('DIR_STATE');
  const ss = dryRunSpreadsheet_(); ['DirHits', 'Threads', 'Contacts'].forEach(function (n) { const s = ss.getSheetByName(n); if (s) ss.deleteSheet(s); });
}

// Turns raw hits into Threads (thread -> one project) and Contacts (address -> project counts).
function summarizeDirectory_(ss) {
  const hits = ss.getSheetByName('DirHits').getDataRange().getValues(); hits.shift();
  const thread = {}, contact = {}, nameOf = {}, adminHits = {};
  hits.forEach(function (r) {
    const tkey = r[1] + '|' + r[3];
    (thread[tkey] = thread[tkey] || {})[r[0]] = 1;
    [r[5], r[6], r[7]].join(',').split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).forEach(function (part) {
      const email = senderOf_(part); if (!/@/.test(email) || /altaproperty\.com$/.test(email) || AUTOMATED_SENDER_RE.test(email)) return;
      const nm = String(part).replace(/<[^>]*>/, '').replace(/"/g, '').trim(); if (nm && !/@/.test(nm)) nameOf[email] = nm;
      const c = (contact[email] = contact[email] || {}); (c[r[0]] = c[r[0]] || {})[r[2]] = 1;
      if (ADMIN_RE.test(norm(r[8]))) adminHits[email] = (adminHits[email] || 0) + 1;
    });
  });
  const tRows = [];
  Object.keys(thread).forEach(function (k) { const ps = Object.keys(thread[k]); if (ps.length === 1) { const p = k.split('|'); tRows.push([p[0], p[1], ps[0]]); } });
  const cRows = [];
  Object.keys(contact).forEach(function (email) {
    const per = contact[email]; const ps = Object.keys(per).map(function (p) { return [p, Object.keys(per[p]).length]; }).sort(function (a, b) { return b[1] - a[1]; });
    const total = ps.reduce(function (s, x) { return s + x[1]; }, 0);
    const top = ps[0]; const share = top[1] / total;
    // Not usable if mostly insurance/licensing mail (e.g. the broker), or if spread across projects.
    const usable = top[1] >= 2 && share >= 0.8 && (adminHits[email] || 0) / total < 0.3 ? 'yes' : 'no';
    cRows.push([email, nameOf[email] || '', top[0], top[1], total, Math.round(share * 100) + '%', usable, ps.map(function (x) { return x[0] + ' (' + x[1] + ')'; }).join('; ')]);
  });
  cRows.sort(function (a, b) { return a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : b[3] - a[3]; });
  [['Threads', ['Inbox', 'Thread ID', 'Project'], tRows], ['Contacts', ['Email', 'Name', 'Main project', 'Emails on main project', 'Emails on any project', 'Share', 'Use for filing', 'All projects'], cRows]].forEach(function (x) {
    let sh = ss.getSheetByName(x[0]); if (sh) sh.clear(); else sh = ss.insertSheet(x[0]);
    sh.getRange(1, 1, 1, x[1].length).setValues([x[1]]).setFontWeight('bold');
    if (x[2].length) sh.getRange(2, 1, x[2].length, x[1].length).setValues(x[2]);
    sh.setFrozenRows(1);
  });
  Logger.log('Threads: ' + tRows.length + ', contacts: ' + cRows.length + ', usable contacts: ' + cRows.filter(function (r) { return r[6] === 'yes'; }).length);
}

// AI profile per project from its email subjects/snippets: client names, architect, key people, keywords.
function buildProfiles() {
  const key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  const ss = dryRunSpreadsheet_();
  const hits = ss.getSheetByName('DirHits').getDataRange().getValues(); hits.shift();
  const by = {}; hits.forEach(function (r) { (by[r[0]] = by[r[0]] || []).push('- ' + r[8] + ' | ' + String(r[5]).replace(/<.*/, '').trim() + ' | ' + r[9]); });
  const names = Object.keys(by);
  const reqs = names.map(function (p) {
    const lines = by[p].filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 80).join('\n');
    return { url: 'https://api.anthropic.com/v1/messages', method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify({ model: AI_MODEL, max_tokens: 2000,
        system: 'You read email subjects/senders/snippets about ONE construction project of Alta Property (NYC luxury residential GC). Reply with JSON only: {"client_names":[],"architect_or_designer":[],"key_vendors":[],"keywords":[],"one_line":""}. client_names = homeowners/clients (first and last names as written). keywords = distinctive words that identify this job in emails (e.g. residence nickname, building name, job numbers). Max 6 per list. Only what the text supports.',
        messages: [{ role: 'user', content: 'Project: ' + p + '\nEmails:\n' + lines }] }) };
  });
  const rows = [];
  reqs.forEach(function (req, i) {
    let r;
    for (let a = 0; a < 4; a++) { r = UrlFetchApp.fetch(req.url, req); if ([429, 500, 529].indexOf(r.getResponseCode()) === -1) break; Utilities.sleep(2000 * (a + 1)); }
    if (r.getResponseCode() !== 200) Logger.log(names[i] + ': API ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
    let j = {};
    try { const t = JSON.parse(r.getContentText()).content.map(function (c) { return c.text || ''; }).join(''); j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { Logger.log(names[i] + ': could not read reply: ' + r.getContentText().slice(0, 400)); }
    rows.push([names[i], (j.client_names || []).join(', '), (j.architect_or_designer || []).join(', '), (j.key_vendors || []).join(', '), (j.keywords || []).join(', '), j.one_line || '', by[names[i]].length]);
  });
  let sh = ss.getSheetByName('Profiles'); if (sh) sh.clear(); else sh = ss.insertSheet('Profiles');
  const head = ['Project', 'Client names', 'Architect / designer', 'Key vendors', 'Keywords', 'Summary', 'Emails found'];
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  sh.getRange(2, 1, rows.length, head.length).setValues(rows);
  Logger.log(JSON.stringify(rows));
}

// Loaders used by analyze() and aiReview()
function loadThreadMap_(ss) {
  const sh = ss.getSheetByName('Threads'); const map = {}; if (!sh) return map;
  sh.getDataRange().getValues().slice(1).forEach(function (r) { map[r[0] + '|' + r[1]] = r[2]; });
  return map;
}
function loadContactMap_(ss) {
  const sh = ss.getSheetByName('Contacts'); const map = {}; if (!sh) return map;
  sh.getDataRange().getValues().slice(1).forEach(function (r) { if (r[6] === 'yes') map[r[0]] = r[2]; });
  return map;
}
function profilesText_(ss) {
  const sh = ss.getSheetByName('Profiles'); if (!sh) return '';
  return sh.getDataRange().getValues().slice(1).map(function (r) {
    return '- ' + r[0] + ': clients ' + (r[1] || '?') + '; architect/designer ' + (r[2] || '?') + '; vendors ' + (r[3] || '?') + '; keywords ' + (r[4] || '-') + '. ' + (r[5] || '');
  }).join('\n');
}
