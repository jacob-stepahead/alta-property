// StepAhead: AI pass over the filer's "To review" items. Writes suggestions into the Results sheet (columns M-P).
// Moves nothing itself; Live.gs reads these columns when it files. Uses Claude Haiku via the key in Script Properties
// (ANTHROPIC_API_KEY). Sends only: subject, sender, first 1,500 characters of the email, file names.

const AI_MODEL = 'claude-haiku-5-5';
const AI_FOLDERS = ['01 - DRAWINGS', '02 - SCHEDULES', '03 - PROGRESS PHOTOS', '04 - FINAL PHOTOS', '05 - INSPO PHOTOS',
  '06 - RENDERINGS', '07 - DESIGN DETAILS', '08 - DOCUMENTS', '09 - INVOICES'];

function aiReview() {
  const key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) throw new Error('Add ANTHROPIC_API_KEY in Project Settings > Script Properties first.');
  const ss = dryRunSpreadsheet_();
  const res = ss.getSheetByName('Results'); const data = res.getDataRange().getValues();
  const raw = ss.getSheetByName('Raw').getDataRange().getValues(); raw.shift();
  const bodyOf = {}; raw.forEach(function (r) { if (!bodyOf[r[1]]) bodyOf[r[1]] = r[7]; });

  // Answers already given are reused, so each email is sent to the AI only once (matters once this runs every hour).
  let cache = ss.getSheetByName('AiCache');
  if (!cache) { cache = ss.insertSheet('AiCache'); cache.appendRow(['Key (inbox|message|file)', 'AI says', 'AI project', 'AI folder', 'AI reason']); cache.setFrozenRows(1); }
  const cached = {}; cache.getDataRange().getValues().slice(1).forEach(function (c) { cached[c[0]] = c.slice(1, 5); });
  const keyOf = {};
  const out = {};
  // Group "To review" rows by email so one request covers all of an email's attachments.
  const emails = {}, order = [];
  for (let i = 1; i < data.length; i++) {
    if (!/^To review/.test(data[i][0])) continue;
    const k = data[i][1] + '|' + data[i][11] + '|' + data[i][5]; keyOf[i + 1] = k;
    if (cached[k] && cached[k][0] !== 'error') { out[i + 1] = cached[k]; continue; }
    const id = data[i][11];
    if (!emails[id]) { emails[id] = { id: id, from: data[i][3], subject: data[i][4], rows: [] }; order.push(id); }
    emails[id].rows.push({ row: i + 1, att: data[i][5], kb: data[i][6] });
  }
  Logger.log('Emails to review: ' + order.length);
  const projects = PROJECTS.filter(function (p) { return p.status !== 'Not a job'; }).map(function (p) { return p.name; });
  const system = 'You sort email attachments for Alta Property, a small luxury residential general contractor and interior design firm in New York City and the Hamptons. ' +
    'Their Google Drive has one folder per project. Decide for each attachment where it belongs. Reply with JSON only, no prose.\n' +
    'Projects (use the exact name): ' + projects.join(' | ') + '\n' +
    'What we know about each project (from past emails):\n' + profilesText_(ss) + '\n' +
    'Project subfolders: ' + AI_FOLDERS.join(' | ') + '\n' +
    'Categories:\n- "project": belongs to one of the projects above (give project and folder).\n' +
    '- "new_project": clearly about a construction/design job at an address NOT in the list (give the address in "project").\n' +
    '- "company_paperwork": Alta company records not tied to one job (insurance, licenses, tax, HR, company contracts).\n' +
    '- "not_alta": personal or unrelated to Alta\'s business (family, school, pets, personal purchases, clubs, newsletters, marketing).\n' +
    '- "unsure": not enough information. Prefer "unsure" over guessing.\n' +
    'Strict rules: choose "project" ONLY if this email itself names the project address, its client, or one of its keywords. ' +
    'A vendor or architect that appears on a project is NOT enough (they work on many jobs). Delivery notices with no address are "unsure". ' +
    'Insurance, COIs, loss runs, policies, licenses and entity records are always "company_paperwork".\n' +
    'Format: {"items":[{"file":"<exact file name>","category":"...","project":"...","folder":"...","reason":"<max 12 words>"}]}';

  for (let i = 0; i < order.length; i += 10) {
    const batch = order.slice(i, i + 10).map(function (id) { return emails[id]; });
    const reqs = batch.map(function (e) {
      const user = 'From: ' + e.from + '\nSubject: ' + e.subject + '\nEmail text: ' + String(bodyOf[e.id] || '').slice(0, 1500) +
        '\nAttachments:\n' + e.rows.map(function (r) { return '- ' + r.att + ' (' + r.kb + ' KB)'; }).join('\n');
      return { url: 'https://api.anthropic.com/v1/messages', method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        payload: JSON.stringify({ model: AI_MODEL, max_tokens: 2000, system: system, messages: [{ role: 'user', content: user }] }) };
    });
    UrlFetchApp.fetchAll(reqs).forEach(function (r, j) {
      const e = batch[j];
      if (r.getResponseCode() !== 200) { e.rows.forEach(function (x) { out[x.row] = ['error', '', '', 'API ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 120)]; }); return; }
      let items = [];
      try {
        const text = JSON.parse(r.getContentText()).content.map(function (c) { return c.text || ''; }).join('');
        items = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)).items || [];
      } catch (err) { items = []; }
      e.rows.forEach(function (x, k) {
        const it = items.filter(function (y) { return y.file === x.att; })[0] || items[k] || {};
        let project = it.project || '';
        if (it.category === 'project' && projects.indexOf(project) === -1) { it.category = 'unsure'; it.reason = 'named unknown project: ' + project; project = ''; }
        out[x.row] = [it.category || 'unsure', project, it.category === 'project' ? (it.folder || '') : '', it.reason || ''];
      });
    });
  }
  const fresh = [];
  order.forEach(function (id) { emails[id].rows.forEach(function (x) { if (out[x.row] && out[x.row][0] !== 'error') fresh.push([keyOf[x.row]].concat(out[x.row])); }); });
  if (fresh.length) cache.getRange(cache.getLastRow() + 1, 1, fresh.length, 5).setValues(fresh);
  // Write suggestions next to each row
  res.getRange(1, 13, 1, 4).setValues([['AI says', 'AI project', 'AI folder', 'AI reason']]).setFontWeight('bold');
  const col = []; const counts = {};
  for (let i = 2; i <= data.length; i++) {
    const v = out[i] || ['', '', '', ''];
    col.push(v); if (v[0]) counts[v[0]] = (counts[v[0]] || 0) + 1;
  }
  if (col.length) res.getRange(2, 13, col.length, 4).setValues(col);
  const sum = ss.getSheetByName('Summary'); const last = sum.getLastRow() + 2;
  const rows = [['AI pass on "To review" (' + AI_MODEL + ')', 'Attachments']];
  Object.keys(counts).sort().forEach(function (k) { rows.push([k, counts[k]]); });
  sum.getRange(last, 1, rows.length, 2).setValues(rows);
  Logger.log(JSON.stringify(counts));
}
