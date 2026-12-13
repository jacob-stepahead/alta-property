// StepAhead: read-only inventory of the Alta Property shared drive.
// Lists every file and folder into a new spreadsheet in this account's own Drive. Changes nothing.
const SHARED_DRIVE_ID = '0AC4zcWWir-LaUk9PVA';
function inventory() {
  const rows = [];
  walk(DriveApp.getFolderById(SHARED_DRIVE_ID), 'Alta Property', 0, rows);
  const ss = SpreadsheetApp.create('StepAhead - Alta Drive inventory (private)');
  const sh = ss.getActiveSheet();
  const header = ['Depth','Folder path','Name','Type','Size (KB)','Created','Last modified','URL','ID'];
  sh.getRange(1,1,1,header.length).setValues([header]).setFontWeight('bold');
  if (rows.length) sh.getRange(2,1,rows.length,header.length).setValues(rows);
  sh.setFrozenRows(1);
  Logger.log('Rows: ' + rows.length + '  Sheet: ' + ss.getUrl());
}
function walk(folder, path, depth, rows) {
  const subs = folder.getFolders();
  while (subs.hasNext()) { const s = subs.next();
    rows.push([depth, path, s.getName(), 'folder', '', s.getDateCreated(), s.getLastUpdated(), s.getUrl(), s.getId()]);
    walk(s, path + ' / ' + s.getName(), depth + 1, rows); }
  const files = folder.getFiles();
  while (files.hasNext()) { const f = files.next();
    rows.push([depth, path, f.getName(), f.getMimeType(), Math.round(f.getSize()/1024), f.getDateCreated(), f.getLastUpdated(), f.getUrl(), f.getId()]); }
}
