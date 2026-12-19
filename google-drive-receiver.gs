/**
 * Lore Manager -> Google Drive receiver
 * Deploy as: Web app | Execute as: Me | Who has access: Anyone
 * Files are saved in a Drive folder named "Lore Manager Files".
 */
const FOLDER_NAME = 'Lore Manager Files';
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_UPLOADS_PER_DAY = 100;

function doGet() {
  return json_({ ok: true, service: 'Lore Manager Drive receiver' });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const name = cleanName_(data.name || 'lore-file');
    const mimeType = String(data.mimeType || '');
    const base64 = String(data.data || '');

    if (!/^(image|audio)\//.test(mimeType)) {
      return json_({ ok: false, error: 'Only image and audio files are allowed.' });
    }
    if (!base64 || base64.length > Math.ceil(MAX_BYTES * 4 / 3) + 8) {
      return json_({ ok: false, error: 'File is empty or over 2 MB.' });
    }

    const bytes = Utilities.base64Decode(base64);
    if (bytes.length > MAX_BYTES) {
      return json_({ ok: false, error: 'File is over 2 MB.' });
    }

    checkDailyLimit_();

    const folder = getOrCreateFolder_();
    const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss');
    const blob = Utilities.newBlob(bytes, mimeType, stamp + '-' + name);
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    file.setDescription('Uploaded through Lore Manager' + (data.loreId ? ' for lore ' + data.loreId : ''));

    const id = file.getId();
    return json_({
      ok: true,
      id: id,
      name: file.getName(),
      mimeType: mimeType,
      size: bytes.length,
      url: mimeType.indexOf('image/') === 0
        ? 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1600'
        : 'https://drive.google.com/uc?export=download&id=' + id,
      viewUrl: 'https://drive.google.com/file/d/' + id + '/view'
    });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function getOrCreateFolder_() {
  const folders = DriveApp.getFoldersByName(FOLDER_NAME);
  return folders.hasNext() ? folders.next() : DriveApp.createFolder(FOLDER_NAME);
}

function checkDailyLimit_() {
  const props = PropertiesService.getScriptProperties();
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const savedDay = props.getProperty('uploadDay');
  let count = savedDay === today ? Number(props.getProperty('uploadCount') || 0) : 0;
  if (count >= MAX_UPLOADS_PER_DAY) throw new Error('Daily upload limit reached. Try again tomorrow.');
  props.setProperties({ uploadDay: today, uploadCount: String(count + 1) });
}

function cleanName_(name) {
  return String(name).replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120) || 'lore-file';
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
