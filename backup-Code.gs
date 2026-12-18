/* 우지커피 백업 — 구글 드라이브 '백업' 폴더에 근무관리 백업 파일(백업YYMMDD.json)을 저장하고 5개까지 남김
 *
 * 설치 (한 번만)
 *  1. https://script.google.com → 새 프로젝트 → 이 내용을 Code.gs 에 통째로 붙여 넣기
 *  2. 아래 KEY 를 남이 모르는 긴 문자열로 바꾸기 (Cloudflare 변수 BACKUP_KEY 와 같게)
 *  3. 배포 → 새 배포 → 유형: 웹 앱 → 실행: 나 · 액세스 권한: 모든 사용자 → 배포 → 권한 허용
 *  4. 웹 앱 주소(…/exec)를 Cloudflare oozy-work 변수 BACKUP_URL 에 넣기
 *
 * 이 스크립트는 Cloudflare 서버(oozy-work)만 부릅니다. 앱 화면에는 주소·비밀번호가 들어가지 않습니다.
 */
const KEY = '여기에-남이-모르는-긴-비밀번호를-넣으세요';
const FOLDER = '백업';
const NAME_RE = /^백업\d{6}(-\d+)?\.json$/;

function doPost(e) {
  let b = {};
  try { b = JSON.parse(e.postData.contents); } catch (x) { }
  if (!KEY || KEY.indexOf('여기에') === 0) return out({ ok: false, error: '백업 스크립트의 KEY 를 먼저 바꿔 주세요.' });
  if (b.key !== KEY) return out({ ok: false, error: '백업 비밀번호(BACKUP_KEY)가 맞지 않습니다.' });
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const f = folder();
    if (b.action === 'list') return out({ ok: true, folder: FOLDER, list: files(f) });
    if (b.action === 'get') {
      const x = find(f, b.name);
      if (!x) return out({ ok: false, error: '드라이브 백업 폴더에서 ' + b.name + ' 파일을 찾지 못했습니다.' });
      return out({ ok: true, name: b.name, data: x.getBlob().getDataAsString('UTF-8') });
    }
    if (b.action === 'save') {
      const base = String(b.base || '');
      if (!/^백업\d{6}$/.test(base)) return out({ ok: false, error: '백업 이름이 올바르지 않습니다.' });
      if (!b.data) return out({ ok: false, error: '백업 내용이 없습니다.' });
      let name = base, n = 2;
      while (find(f, name)) name = base + '-' + (n++);
      const file = f.createFile(Utilities.newBlob(String(b.data), 'application/json', name + '.json'));
      file.setDescription(String(b.desc || ''));
      // 5개(keep)가 넘으면 오래 전에 만든 것부터 휴지통으로. keepName 은 남김
      const keepN = Math.max(1, +b.keep || 5), all = files(f), removed = [];
      let kept = all.some(x => x.name === b.keepName) ? 1 : 0;
      all.forEach(x => {
        if (x.name === b.keepName) return;
        if (kept < keepN) { kept++; return; }
        DriveApp.getFileById(x.id).setTrashed(true); removed.push(x.name);
      });
      return out({ ok: true, name: name, removed: removed });
    }
    return out({ ok: false, error: '알 수 없는 요청입니다.' });
  } catch (x) {
    return out({ ok: false, error: String(x && x.message || x) });
  } finally {
    lock.releaseLock();
  }
}
function doGet() { return out({ ok: true, app: '우지커피 백업' }); }

function folder() {
  const it = DriveApp.getFoldersByName(FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER);
}
function files(f) {                       // 최근에 만든 것부터
  const a = [], it = f.getFiles();
  while (it.hasNext()) {
    const x = it.next(), nm = x.getName();
    if (x.isTrashed() || !NAME_RE.test(nm)) continue;
    a.push({ name: nm.replace(/\.json$/, ''), id: x.getId(), at: x.getDateCreated().getTime(), size: x.getSize(), desc: x.getDescription() || '' });
  }
  a.sort((p, q) => q.at - p.at || (q.name > p.name ? 1 : -1));
  return a;
}
function find(f, name) {
  const it = f.getFilesByName(String(name || '') + '.json');
  while (it.hasNext()) { const x = it.next(); if (!x.isTrashed()) return x; }
  return null;
}
function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
