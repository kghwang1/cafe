// 우지커피 근무관리 Worker (Cloudflare Workers + D1)
// 2026-10-22 : 매장관리 오픈·마감 확인 기록(/store/*) 추가
// 2026-10-27 : 주휴수당·계약시간·휴게 정리·연습 가져오기·추가근무(시급/체크) 합침
// 2026-10-29 : 근무 구분(교육·행사·기타) 저장 — punch.tag, 교육·행사 시급 따로
// 2026-11-02 : 재고관리 기준량(/stock/item/base)·필요량(buy) 저장
// 2026-11-04 : 직원 연락처(staff.phone, staff.email) 저장
// 2026-11-04 : 직원 계약날짜(staff.contract_date) 저장
// 2026-11-05 : 종이 계약서 사진 보관(contract_img, /admin/contract/*)
// 2026-11-06 : 재고 품목 정리 — 32oz 아이스컵, 아이스컵·컵홀더 크기별, 빨대 대/소, 유산지 (기존 매장은 한 번만 자동 반영)
// 2026-11-07 : 유산지를 각대봉투 다음으로 이동
// 2026-11-07 : 재고 품목 이동(/stock/item/move, to=끌어서 옮긴 자리)
// 2026-12-31 : 지출분석 사업주 몫에 산재보험 — 도소매·음식·숙박업 0.8% + 출퇴근재해 0.06% = 월 지급액의 0.86% (pay.acc)
// 2026-12-31 : 보험료율을 달마다 — INS_RATES. 2027-01분부터 국민연금 5% · 장기요양 0.4997%(건보료의 13.90%) · 고용 1.0% (사업주 고용 1.25%) 자동 적용. 건강 3.595% 그대로, 산재 0.86% 잠정
// 2026-12-31 : 지출분석 퇴직금 적립 — 주 15시간 이상 직원 월급여 ÷ 12 (pay.sev, 직원별 staff[].sev). 저장값 sev (비우면 자동)
// 2027-01-01 : 지출분석 보험료 보험별 — 직원별 근로자 몫 dk · 사업주 몫 ek, 사용자(사장) 본인 보험료 own 저장
// 2027-01-01 : 사장 본인 보험료 own 에 고용·산재(임의가입)도 저장
// 2026-12-31 : 장기요양보험을 공제·직원 보험 설정에서 따로 (ded.ltc, ins.ltc). 그 전에 저장한 공제는 건강보험에 장기요양 포함
// 2026-12-30 : 직원별 4대보험 가입·금액(staff.ins) — 미가입 0원, 금액을 정하면 그 금액, 비우면 자동 계산 (급여 탭에서 그 달 공제를 저장하면 그 값이 먼저)
// 2026-12-21 : 수도요금 달마다 납부 완료 표시(paid·paidAt) — 화면에서 잠금
// 2026-12-21 : 수도요금 고지서 사진(/water/img, settings 'wimg:YYYY-MM') — 납부 완료한 달은 바꿀 수 없음
// 2026-11-24 : 전기요금(/elec) 고지서 기록, 지출분석 전기세·수도세 비우면 null(자동)
// 2026-11-21 : 수도요금 나누기(/water) — 달마다 교촌 계기값(읽은 날짜 rd)·고지서 사용기간·사용량·금액 저장
// 2026-11-10 : 근무 구분 '식사' (휴게를 명세서에 '식사시간 N분'으로 표시)
// 2026-12-10 : 계약날짜 이전 주는 주휴수당 없음 (계약날짜가 있는 직원만)
// 2026-12-10 : 주휴 기준 = 계약시간과 그 주 실근무 중 적은 쪽 (실근무가 계약보다 적은 주는 실근무로)
// 2026-12-10 : 공제(보험료) 달마다 직원별 저장 (/admin/deduct) — 명세서 세부내역의 공제 행·실지급액
// 2026-12-13 : 직원 기록하기에서 근무 종류(기본·추가·교육·기타) 선택 — /my/punch kind, /week 에 tag
// 2026-12-18 : 관리자 비밀번호 힌트 — /admin/pinhint (settings 'admin_pin_hint', 관리자만, 비밀번호 그대로는 못 넣음)
// 2026-12-20 : 지출분석 보험료 = 사업주가 공단에 내는 총액 (근로자 몫 + 사업주 몫) — /cost pay.ins · pay.er
// 2026-12-20 : 지출분석 보험료 — /cost pay.ded(그 달 보험료 공제 합계), data.ins(직접 입력, null이면 자동)
// 2026-12-20 : 지출분석 급여(/cost pay) = 실지급액 (지급 계 − 보험료 공제)
// 2026-12-20 : 공제(보험료) 기본 자동 계산 — 12월분부터 직원별로 저장한 공제가 없으면 월 지급액으로 어림값을 계산해 씀(dedAuto). 저장하면 그 값, 모두 비워 저장하면 다시 자동
// 2026-12-19 : 백업 — 구글 드라이브 '백업' 폴더에 백업YYMMDD.json 으로 5개까지 보관(오래된 것부터 휴지통, 백업 전용 앱스 스크립트를 서버에서 부름: 변수 BACKUP_URL·BACKUP_KEY), 백업 보기(X-View 헤더 → v_ 표 읽기 전용), 백업 불러오기(지금 자료를 먼저 백업으로 남김), 내려받은 파일을 백업 목록에 넣기
// 2026-12-18 : 관리자 비밀번호 바꾸기 — /admin/pin (settings 'admin_pin' 해시. Cloudflare ADMIN_PIN 을 바꾸면 그 값으로 되돌아감)
// 2026-12-18 : 직원 근무확인은 자기 기록만 — /week 가 직원에게는 본인 예정·근무기록·이름만 보냄
// 2026-12-13 : 시간 명칭 통일 — 출퇴근시간(출근~퇴근) · 휴게시간 · 근로시간(= 출퇴근시간 - 휴게시간)
// 2026-12-13 : 시급 % 입력(기본시급의 %), 이름을 정해 쓰는 시급 종류(settings 'wtypes', 기록 tag 'w:c1'), 12월부터 행사 시급 화면에서 뺌 (지난 달 계산은 그대로)
// 2026-12-12 : 근무 확인(punch.confirmed) — 직원이 입력한 기록은 관리자가 확인(/admin/punch/confirm)해야 급여에 들어감. 관리자가 넣거나 고친 기록은 바로 확인됨. 예전 기록은 확인된 것으로 봄(confirmed 비어 있음)
// 2026-11-09 : 지출분석 월세(rent)·부가가치세(vat) 저장
// 2026-11-08 : 지출분석(/cost) — 달마다 본사 주문·전기세·수도세·추가 항목 저장, 그 달 급여 합계
// 필요한 설정
//   D1 바인딩: 변수명 DB
//   환경변수: ADMIN_PIN (필수, 6자리 이상 권장), BACKUP_URL · BACKUP_KEY (구글 드라이브 백업용 앱스 스크립트 주소·비밀번호)
//            STORE_LAT, STORE_LNG, RADIUS (선택: 넣으면 매장 근처에서만 출퇴근 가능, RADIUS 기본 150m)

const KST = 9 * 3600e3, DAY = 864e5, HOUR = 3600e3, MIN = 60e3;
// 요일별 영업시간 [시작, 끝]  일 월 화 수 목 금 토 (getUTCDay 순서)
const OPEN_HOURS = [[7, 22], [7, 22], [7, 22], [7, 22], [7, 22], [7, 22], [7, 22]];
const GRACE_MIN = 30;          // 오픈 전/마감 후 준비시간 허용(분)
const STALE_H = 12;            // 이 시간 넘게 퇴근 안 찍으면 '퇴근누락'
const LONG_SHIFT_H = 8;        // 이보다 길면 경고
const SCHEDULE_DIFF_MIN = 30;  // 스케줄과 이만큼 차이나면 경고
const WEEK_LIMIT_MIN = 15 * 60;// 주 15시간
const LATE_GRACE_MIN = 5;      // 이 분 이내 지각은 예정 시각으로 기록
const EXTRA_WINDOW_H = 12;     // 예정 퇴근으로 자동 처리된 뒤 이 시간 안에는 '추가근무' 가능

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,X-Pin,X-Token,X-View',
};
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
const err = (m, s = 400) => json({ error: m }, s);

const k = ts => { const d = new Date(ts + KST); return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), dow: d.getUTCDay(), h: d.getUTCHours(), mi: d.getUTCMinutes() }; };
const hm = ts => { const x = k(ts); return String(x.h).padStart(2, '0') + ':' + String(x.mi).padStart(2, '0'); };
const fmtH = m => `${Math.floor(m / 60)}시간${m % 60 ? ' ' + Math.round(m % 60) + '분' : ''}`;
const dayStart = ts => Math.floor((ts + KST) / DAY) * DAY - KST;
const weekStart = ts => dayStart(ts) - ((k(ts).dow + 6) % 7) * DAY;
const num = v => (typeof v === 'number' && Number.isFinite(v)) ? v : NaN;

function outside(ts) {
  const x = k(ts);
  const [o, c] = OPEN_HOURS[x.dow];
  const t = x.h * 60 + x.mi;
  return t < o * 60 - GRACE_MIN || t > c * 60 + GRACE_MIN;
}
// 휴게시간 차감 (출퇴근시간 m분 기준). 근로시간 = 출퇴근시간 - 휴게시간. 출퇴근시간 4시간 이상 30분, 8시간 이상 1시간
// 출퇴근시간 8시간 이상이면 1시간(30분×2) — 2026-11-25 기준 변경 (예전: 8시간 30분 이상)
const breakMin = (m, use = 1) => !use ? 0 : m >= 480 ? 60 : m >= 240 ? 30 : 0; // use=0: 휴게시간 없이 출퇴근시간 = 근로시간
// 직원별 '휴게 적용 시작일'(staff.break_from, YYYY-MM-DD): 그 날짜 이전 근무에는 자동 휴게를 적용하지 않음. 비우면 처음부터 적용
const useBrkAt = (s, ts) => (s.use_break === 0 || (s.break_from && new Date(ts + KST).toISOString().slice(0, 10) < s.break_from)) ? 0 : 1;
function dist(a, b, c, d) {
  const R = 6371e3, r = Math.PI / 180;
  const x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
function checkGps(env, b) {
  if (!env.STORE_LAT || !env.STORE_LNG) return null;
  if (b.lat == null || b.lng == null) return '위치 정보를 허용해 주세요. 매장에서만 출퇴근할 수 있습니다.';
  const d = dist(+env.STORE_LAT, +env.STORE_LNG, +b.lat, +b.lng);
  const r = +(env.RADIUS || 150);
  if (d - Math.min(+b.acc || 0, 100) > r) return `매장에서 약 ${Math.round(d)}m 떨어져 있습니다. 매장에서 눌러주세요.`;
  return null;
}

// 같은 사람의 기록끼리 겹치는지
async function overlap(env, table, staffId, s, e, exclude = 0) {
  if (table === 'punch') {
    return env.DB.prepare("SELECT id,start,end FROM punch WHERE staff_id=? AND id!=? AND status!='missing' AND start<? AND COALESCE(end,?)>?")
      .bind(staffId, exclude || 0, e, Date.now(), s).first();
  }
  return env.DB.prepare('SELECT id,start,end FROM schedule WHERE staff_id=? AND id!=? AND start<? AND end>?')
    .bind(staffId, exclude || 0, e, s).first();
}
// 퇴근을 안 누르면 예정 퇴근 시각으로 자동 기록, 예정이 없는 근무는 오래되면 '퇴근누락'
const closeStale = env => env.DB.batch([
  env.DB.prepare("UPDATE punch SET end=plan_end, status='done', end_type='auto' WHERE status='open' AND plan_end IS NOT NULL AND plan_end<=?").bind(Date.now()),
  env.DB.prepare("UPDATE punch SET status='missing' WHERE status='open' AND plan_end IS NULL AND start<?").bind(Date.now() - STALE_H * HOUR),
]);
const log = (env, id, action, before, after) => env.DB.prepare('INSERT INTO punch_log(punch_id,action,before,after,at) VALUES(?,?,?,?,?)')
  .bind(id, action, before ? JSON.stringify(before) : null, after ? JSON.stringify(after) : null, Date.now()).run();

// ===== 로그인: 이름 + 비밀번호, 한 번 로그인한 기기는 토큰으로 바로 들어감 =====
const ADMIN_NAME_DEFAULT = '황승유';                 // 관리자 이름 (Cloudflare 변수 ADMIN_NAME 이 있으면 그 값)
const APP_KEYS = ['work', 'store', 'recipe', 'ledger', 'coffee', 'stock'];   // 근무급여, 매장관리, 레시피, 카페운영, 커피회사, 재고관리
const STAFF_DEFAULT_APPS = ['work', 'store', 'recipe', 'stock'];
const appsOf = s => s.apps == null ? STAFF_DEFAULT_APPS.slice() : String(s.apps).split(',').filter(k => APP_KEYS.includes(k));
const adminName = env => String(env.ADMIN_NAME || ADMIN_NAME_DEFAULT).trim();
// 관리자 비밀번호: 앱에서 바꾼 번호(settings 'admin_pin', 해시로만 보관)가 있으면 그것, 없으면 Cloudflare 변수 ADMIN_PIN.
// Cloudflare 의 ADMIN_PIN 을 다른 값으로 바꾸면 앱에서 바꾼 번호는 무시되고 새 ADMIN_PIN 으로 들어감 (비밀번호를 잊었을 때 되살리는 방법)
const pinHash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('oozy-admin:' + s)))].map(x => x.toString(16).padStart(2, '0')).join('');
async function adminPinOk(env, pin) {
  pin = String(pin || '').trim();
  if (!env.ADMIN_PIN || !pin) return false;
  const base = String(env.ADMIN_PIN);
  let o = null;
  try { const r = await env.DB.prepare("SELECT v FROM settings WHERE k='admin_pin'").first(); o = r ? JSON.parse(r.v) : null; } catch (e) { }
  if (o && o.pin && o.base === await pinHash(base)) return (await pinHash(pin)) === o.pin;
  return pin === base;
}
// ===== 서버 백업 (최근 5개 보관) · 백업 보기 · 백업 불러오기 =====
const SNAP_TABLES = ['staff', 'schedule', 'punch', 'edit_request', 'punch_log', 'payslip', 'settings', 'contract', 'store_check', 'stock_item', 'stock_log'];
const SNAP_KEEP = 5;                                  // 드라이브 '백업' 폴더에 남겨 둘 개수
const SNAP_SKIP_SET = ['admin_pin', 'admin_pin_hint', 'view_loaded'];   // 백업에 넣지도, 되돌리지도 않는 설정 (+ 연습 계획 plan:, planmeta:)
const snapSetOk = k => !SNAP_SKIP_SET.includes(k) && !/^plan(meta)?:/.test(String(k));
async function dumpAll(env) {                       // 지금 자료 전체 (백업 파일과 같은 모양)
  const res = await env.DB.batch(SNAP_TABLES.map(t => env.DB.prepare('SELECT * FROM ' + t)));
  const out = { app: 'oozy-work', version: 1, at: Date.now() };
  SNAP_TABLES.forEach((t, i) => { out[t] = t === 'settings' ? res[i].results.filter(r => snapSetOk(r.k)) : res[i].results; });
  return out;
}
const yymmdd = t => { const d = new Date(t + KST); return String(d.getUTCFullYear()).slice(2) + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0'); };
// 구글 드라이브 '백업' 폴더: 백업 전용 앱스 스크립트(backup-Code.gs)를 서버에서만 부름. 주소·비밀번호는 Cloudflare 변수 BACKUP_URL, BACKUP_KEY
async function gas(env, action, body) {
  if (!env.BACKUP_URL || !env.BACKUP_KEY) throw Object.assign(new Error('구글 드라이브 백업이 아직 연결되지 않았습니다. Cloudflare 변수 BACKUP_URL·BACKUP_KEY 를 넣어 주세요.'), { user: 1 });
  const r = await fetch(env.BACKUP_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ key: env.BACKUP_KEY, action, keep: SNAP_KEEP }, body || {})) });
  let j = null; try { j = await r.json(); } catch (e) { }
  if (!j) throw Object.assign(new Error('구글 드라이브 백업 서버가 응답하지 않습니다 (' + r.status + '). 앱스 스크립트 배포를 확인해 주세요.'), { user: 1 });
  if (!j.ok) throw Object.assign(new Error(j.error || '구글 드라이브 백업 오류'), { user: 1 });
  return j;
}
const snapCounts = d => { const c = {}; SNAP_TABLES.forEach(t => { c[t] = (d[t] || []).length; }); return c; };
// 드라이브에 저장: 이름 백업YYMMDD (같은 날 또 만들면 -2, -3), 5개가 넘으면 오래 전에 만든 것부터 휴지통으로 (keep 은 남김)
async function saveSnap(env, data, opt) {
  opt = opt || {};
  const at = +opt.at || +data.at || Date.now();
  const j = await gas(env, 'save', { base: '백업' + yymmdd(at), data: JSON.stringify(data), desc: JSON.stringify({ kind: opt.kind || 'make', at, note: opt.note || '', counts: snapCounts(data) }), keepName: opt.keep || '' });
  return { name: j.name, removed: j.removed || [] };
}
async function loadSnap(env, name) {
  const j = await gas(env, 'get', { name: String(name || '') });
  return j.data ? JSON.parse(j.data) : null;
}
// 백업 내용을 표에 넣는 문장들. prefix 'v_' = 백업 보기용 복사본, '' = 실제 표 (불러오기)
async function fillStmts(env, data, prefix) {
  const st = [];
  for (const t of SNAP_TABLES) {
    let rows = Array.isArray(data[t]) ? data[t] : [];
    if (t === 'settings') rows = rows.filter(r => r && snapSetOk(r.k));
    if (!prefix) st.push(env.DB.prepare(t === 'settings'
      ? "DELETE FROM settings WHERE k NOT IN ('admin_pin','admin_pin_hint','view_loaded') AND k NOT LIKE 'plan:%' AND k NOT LIKE 'planmeta:%'"
      : 'DELETE FROM ' + t));
    if (!rows.length) continue;
    let cols = [];
    try { cols = (await env.DB.prepare('PRAGMA table_info(' + t + ')').all()).results.map(r => r.name); } catch (e) { }
    if (!cols.length) cols = Object.keys(rows[0]);
    cols = cols.filter(c => /^[a-z_]+$/.test(c) && rows.some(r => r[c] !== undefined));
    if (!cols.length) continue;
    const per = Math.max(1, Math.floor(100 / cols.length));      // D1: 한 문장에 값 100개까지
    for (let i = 0; i < rows.length; i += per) {
      const chunk = rows.slice(i, i + per);
      st.push(env.DB.prepare(`INSERT ${prefix ? '' : 'OR REPLACE '}INTO ${prefix}${t}(${cols.join(',')}) VALUES ${chunk.map(() => '(' + cols.map(() => '?').join(',') + ')').join(',')}`)
        .bind(...chunk.flatMap(r => cols.map(c => r[c] === undefined ? null : r[c]))));
    }
  }
  return st;
}
// 백업 보기: 표 이름을 v_ 복사본으로 바꿔 읽기만 함 (고치는 문장은 아무것도 하지 않음)
const VIEW_RE = new RegExp('\\b(' + SNAP_TABLES.join('|') + ')\\b', 'g');
function viewEnv(env) {
  const db = env.DB, noop = { bind() { return noop; }, async run() { return { meta: {}, results: [] }; }, async all() { return { results: [] }; }, async first() { return null; }, async raw() { return []; } };
  return Object.assign({}, env, { VIEW: 1, DB: {
    prepare(q) { return /^\s*(INSERT|UPDATE|DELETE|REPLACE|CREATE|ALTER|DROP)\b/i.test(q) ? noop : db.prepare(String(q).replace(VIEW_RE, 'v_$1')); },
    async batch(list) { const real = list.filter(s => s !== noop), r = real.length ? await db.batch(real) : []; let i = 0; return list.map(s => s === noop ? { results: [], meta: {} } : r[i++]); },
  } });
}
async function auth(req, env) {
  const tok = (req.headers.get('X-Token') || '').trim();
  if (tok) {
    const d = await env.DB.prepare('SELECT * FROM device WHERE token=?').bind(tok).first();
    if (!d) return null;
    if (d.role === 'admin') return { role: 'admin', token: tok };
    const s = await env.DB.prepare('SELECT id,name,wage,color,apps FROM staff WHERE id=? AND active=1 AND deleted=0').bind(d.staff_id).first();
    return s ? { role: 'staff', staff: s, token: tok } : null;
  }
  const pin = (req.headers.get('X-Pin') || '').trim();
  if (!pin) return null;
  if (await adminPinOk(env, pin)) return { role: 'admin' };
  const s = await env.DB.prepare('SELECT id,name,wage,color,apps FROM staff WHERE pin=? AND active=1 AND deleted=0').bind(pin).first();
  return s ? { role: 'staff', staff: s } : null;
}

// ---------- 근무표(주간 템플릿) ----------
// grid: { "요일-시": [직원id..] 또는 ["O"](사장) }  요일 0=월 … 6=일, 시 0~23 (그 시각부터 1시간)
const READY = {}; // 실제 DB / 연습 DB 각각 한 번만 준비
const BASE_SCHEMA = [
  "CREATE TABLE IF NOT EXISTS staff (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, pin TEXT NOT NULL UNIQUE, wage INTEGER NOT NULL DEFAULT 10320, color TEXT NOT NULL DEFAULT '#4f7cff', active INTEGER NOT NULL DEFAULT 1)",
  'CREATE TABLE IF NOT EXISTS schedule (id INTEGER PRIMARY KEY AUTOINCREMENT, staff_id INTEGER NOT NULL, start INTEGER NOT NULL, end INTEGER NOT NULL)',
  "CREATE TABLE IF NOT EXISTS punch (id INTEGER PRIMARY KEY AUTOINCREMENT, staff_id INTEGER NOT NULL, start INTEGER NOT NULL, end INTEGER, status TEXT NOT NULL DEFAULT 'open', note TEXT, edited INTEGER NOT NULL DEFAULT 0, created INTEGER)",
  "CREATE TABLE IF NOT EXISTS edit_request (id INTEGER PRIMARY KEY AUTOINCREMENT, punch_id INTEGER, staff_id INTEGER NOT NULL, start INTEGER NOT NULL, end INTEGER NOT NULL, reason TEXT, status TEXT NOT NULL DEFAULT 'pending', created INTEGER)",
  'CREATE TABLE IF NOT EXISTS punch_log (id INTEGER PRIMARY KEY AUTOINCREMENT, punch_id INTEGER, action TEXT, before TEXT, after TEXT, at INTEGER)',
];
async function ensureSettings(env) {
  const key = env.PRACTICE ? 'p' : 'r';
  if (READY[key]) return;
  if (env.PRACTICE) await env.DB.batch(BASE_SCHEMA.map(q => env.DB.prepare(q)));   // 연습 DB는 표도 자동 생성
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT)').run();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS payslip (staff_id INTEGER NOT NULL, month TEXT NOT NULL, data TEXT, at INTEGER, PRIMARY KEY(staff_id, month))').run();
  // 출퇴근 방식 변경으로 추가된 칸 (이미 있으면 무시)
  for (const col of ['plan_start INTEGER', 'plan_end INTEGER', 'raw_start INTEGER', 'raw_end INTEGER', 'end_type TEXT', 'brk_min INTEGER', 'memo TEXT', 'ot INTEGER', 'tag TEXT', 'confirmed INTEGER']) {   // brk_min: 기록한 휴게(분), 비어 있으면 자동 계산
    try { await env.DB.prepare('ALTER TABLE punch ADD COLUMN ' + col).run(); } catch (e) { }
  }
  try { await env.DB.prepare('ALTER TABLE staff ADD COLUMN use_break INTEGER NOT NULL DEFAULT 1').run(); } catch (e) { } // 휴게시간 사용 여부
  try { await env.DB.prepare('ALTER TABLE staff ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0').run(); } catch (e) { } // 삭제한 직원 (지난 기록만 남김)
  try { await env.DB.prepare('ALTER TABLE staff ADD COLUMN apps TEXT').run(); } catch (e) { }   // 쓸 수 있는 앱 (비어 있으면 기본)
  try { await env.DB.prepare('ALTER TABLE staff ADD COLUMN phone TEXT').run(); } catch (e) { }   // 직원 연락처 (명세서 보내기용)
  try { await env.DB.prepare('ALTER TABLE staff ADD COLUMN email TEXT').run(); } catch (e) { }
  try { await env.DB.prepare('ALTER TABLE staff ADD COLUMN contract_date TEXT').run(); } catch (e) { }   // 직원 계약날짜 (YYYY-MM-DD)
  try { await env.DB.prepare('ALTER TABLE staff ADD COLUMN break_from TEXT').run(); } catch (e) { }   // 휴게 적용 시작일 (YYYY-MM-DD, 비우면 처음부터)
  try { await env.DB.prepare('ALTER TABLE staff ADD COLUMN ins TEXT').run(); } catch (e) { }   // 4대보험 가입·금액 (JSON, 비우면 모두 가입·자동 계산)
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS contract_img (id INTEGER PRIMARY KEY AUTOINCREMENT, staff_id INTEGER NOT NULL, data TEXT NOT NULL, at INTEGER NOT NULL)').run();   // 종이 계약서 사진 (직원마다 여러 장)
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS contract (staff_id INTEGER NOT NULL, month TEXT NOT NULL, weekly_min INTEGER NOT NULL, PRIMARY KEY(staff_id, month))').run();   // 주 계약시간 (그 달부터 적용)
  // 매장관리: 오픈·마감 확인 기록
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS store_check (date TEXT NOT NULL, kind TEXT NOT NULL, item TEXT NOT NULL, title TEXT,
    staff_id INTEGER, name TEXT NOT NULL, color TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(date, kind, item))`).run();
  // 재고관리: 품목 목록 + 날짜별 수량 기록
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS stock_item (id INTEGER PRIMARY KEY AUTOINCREMENT, cat TEXT NOT NULL,
    name TEXT NOT NULL, spec TEXT, base TEXT, sort INTEGER NOT NULL DEFAULT 0, deleted INTEGER NOT NULL DEFAULT 0)`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS stock_log (date TEXT NOT NULL, item INTEGER NOT NULL, qty TEXT, buy TEXT, note TEXT,
    staff_id INTEGER, name TEXT NOT NULL, color TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(date, item))`).run();
  // 기준량·구매량 칸 (예전에 만든 표에는 없으므로 뒤에 붙임, 이미 있으면 무시)
  try { await env.DB.prepare('ALTER TABLE stock_item ADD COLUMN base TEXT').run(); } catch (e) { }
  try { await env.DB.prepare('ALTER TABLE stock_log ADD COLUMN buy TEXT').run(); } catch (e) { }
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS device (token TEXT PRIMARY KEY, role TEXT NOT NULL, staff_id INTEGER, ua TEXT, created INTEGER, seen INTEGER)').run();
  if (!(await env.DB.prepare("SELECT v FROM settings WHERE k='punch_conf_mig'").first())) {   // 한 번만: 직원 '기록하기'로 넣은 기록은 미확인으로 시작
    await env.DB.batch([env.DB.prepare("UPDATE punch SET confirmed=0 WHERE confirmed IS NULL AND note='직원 기록'"),
      env.DB.prepare("INSERT OR REPLACE INTO settings(k,v) VALUES('punch_conf_mig','1')")]);
  }
  READY[key] = true;
  if (env.PRACTICE && !(await env.DB.prepare('SELECT COUNT(*) c FROM staff').first()).c) await seedPractice(env);
}

// ---------- 연습 모드 ----------
// 연습 때는 이 파일을 휴대폰 브라우저가 직접 불러와 실행하고, 기록은 그 휴대폰 안에만 저장됨 (서버와 무관)
// 연습용 데이터: 사장 PIN 0000, 알바 연습A 1111 / 연습B 2222 / 연습C 3333
async function seedPractice(env) {
  await env.DB.batch(['staff', 'schedule', 'punch', 'edit_request', 'punch_log', 'payslip', 'settings'].map(t => env.DB.prepare('DELETE FROM ' + t)));
  const ids = [];
  for (const [n, pin, c] of [['연습A', '1111', '#e4572e'], ['연습B', '2222', '#1d8a4b'], ['연습C', '3333', '#3a6ea5']]) {
    const r = await env.DB.prepare('INSERT INTO staff(name,pin,wage,color) VALUES(?,?,10320,?)').bind(n, pin, c).run();
    ids.push(r.meta.last_row_id);
  }
  const [A, B, C] = ids, g = defaultTemplate().grid, put = (d, a, z, id) => { for (let h = a; h < z; h++) (g[d + '-' + h] = g[d + '-' + h] || []).push(id); };
  for (let d = 0; d < 5; d++) { put(d, 7, 13, A); put(d, 16, 19, B); }
  for (const d of [5, 6]) { put(d, 9, 15, C); put(d, 15, 21, B); }
  await env.DB.prepare("INSERT INTO settings(k,v) VALUES('template',?)").bind(JSON.stringify({ grid: g, updated: Date.now() })).run();
  const now = Date.now(), ws = weekStart(now), today = Math.floor((dayStart(now) - ws) / DAY);
  const stmts = [];
  for (let d = 0; d < 7; d++) for (const id of ids) {
    let s = -1;
    for (let h = 0; h <= 24; h++) {
      const on = h < 24 && (g[d + '-' + h] || []).includes(id);
      if (on && s < 0) s = h;
      if (!on && s >= 0) {
        const st = ws + d * DAY + s * HOUR, en = ws + d * DAY + h * HOUR;
        if (d !== today) stmts.push(env.DB.prepare('INSERT INTO schedule(staff_id,start,end) VALUES(?,?,?)').bind(id, st, en));
        if (d < today) { // 지난 날은 실제 근무 기록도 만들어 둠 (출근 0~7분 차이, 예정 퇴근 자동)
          const late = ((id * 7 + d * 3) % 8) * MIN, rs = late > 5 * MIN ? st + late : st;
          stmts.push(env.DB.prepare("INSERT INTO punch(staff_id,start,end,status,created,plan_start,plan_end,raw_start,end_type) VALUES(?,?,?,'done',?,?,?,?,'auto')").bind(id, rs, en, st + late, st, en, st + late));
        }
        s = -1;
      }
    }
  }
  // 오늘은 지금 바로 출퇴근 연습이 되도록: 연습A 지금 시작(정시 출근), 연습B 20분 뒤 시작(일찍 출근), 연습C는 예정 없음
  const t0 = Math.floor(now / (5 * MIN)) * 5 * MIN;
  stmts.push(env.DB.prepare('INSERT INTO schedule(staff_id,start,end) VALUES(?,?,?)').bind(A, t0, t0 + 3 * HOUR));
  stmts.push(env.DB.prepare('INSERT INTO schedule(staff_id,start,end) VALUES(?,?,?)').bind(B, t0 + 20 * MIN, t0 + 20 * MIN + 4 * HOUR));
  await env.DB.batch(stmts);
}
function defaultTemplate() { // 엑셀 근무표의 사장님 칸
  const g = {}, add = (d, hs) => hs.forEach(h => g[d + '-' + h] = ['O']);
  add(0, [13, 14, 15, 19, 20]); add(1, [13, 14, 15, 19, 20]);
  for (const d of [2, 3, 4]) add(d, [14, 15, 19, 20]);
  return { grid: g, saved: false };
}
function parseTemplate(row) {
  if (!row || !row.v) return defaultTemplate();
  try { const t = JSON.parse(row.v); return { grid: t.grid || {}, saved: true, updated: t.updated }; } catch { return defaultTemplate(); }
}
function cleanGrid(g) {
  const out = {};
  if (!g || typeof g !== 'object') return out;
  for (const [key, val] of Object.entries(g)) {
    if (!/^[0-6]-(\d|1\d|2[0-3])(\.5|\.b)?$/.test(key) || !Array.isArray(val)) continue;
    const v = [...new Set(val.map(x => x === 'O' ? 'O' : Number(x)).filter(n => n === 'O' || (Number.isInteger(n) && n > 0)))].slice(0, 7);   // 사장('O')과 직원이 한 칸에 함께 가능
    if (v.length) out[key] = v;
  }
  return out;
}
const ownerKeys = grid => Object.keys(grid).filter(k => grid[k].includes('O'));
// 주간근무표에서 퇴사한 직원(재직 아님·삭제) 칸을 지움. 바뀌었으면 저장하고 true
async function pruneTemplate(env) {
  const row = await env.DB.prepare("SELECT v FROM settings WHERE k='template'").first();
  if (!row || !row.v) return false;
  let o; try { o = JSON.parse(row.v); } catch (e) { return false; }
  const g = o.grid || {}, act = new Set((await env.DB.prepare('SELECT id FROM staff WHERE active=1 AND deleted=0').all()).results.map(r => r.id));
  let ch = false;
  for (const key of Object.keys(g)) {
    const v = (g[key] || []).filter(x => x === 'O' || act.has(x));
    if (v.length !== (g[key] || []).length) ch = true;
    if (v.length) g[key] = v; else delete g[key];
  }
  if (ch) await env.DB.prepare("UPDATE settings SET v=? WHERE k='template'").bind(JSON.stringify(Object.assign(o, { grid: g, updated: Date.now() }))).run();
  return ch;
}

// 퇴근을 안 눌러 예정 퇴근으로 자동 처리된 마지막 근무 — 추가근무·나가기 대상
async function lastExtendable(env, id, now) {
  const r = await env.DB.prepare("SELECT * FROM punch WHERE staff_id=? AND status='done' ORDER BY start DESC LIMIT 1").bind(id).first();
  if (!r || !r.plan_end || r.end_type !== 'auto' || r.end > now || now - r.end > EXTRA_WINDOW_H * HOUR) return null;
  return r;
}

// 월 급여 계산 (onlyId가 있으면 그 직원만)
// 출근하기 버튼: 관리자가 켜기 전까지 잠김 (연습 모드는 켜짐)
async function punchEnabled(env) {
  const r = await env.DB.prepare("SELECT v FROM settings WHERE k='punch_on'").first();
  return r ? r.v === '1' : !!env.PRACTICE;
}
const MIN_WAGE = 10320;   // 법정 최저시급 (2026년) — 직원 시급의 기본값
async function baseWageOf(env) { const r = await env.DB.prepare("SELECT v FROM settings WHERE k='base_wage'").first(); return r && +r.v ? +r.v : MIN_WAGE; }
async function wageSet(env, k) { const r = await env.DB.prepare('SELECT v FROM settings WHERE k=?').bind(k).first(); return r && +r.v ? +r.v : null; }
// 시급 값: '90%' → 기본시급(직원 시급)의 90% (원 단위 반올림), '9500' → 9,500원, 비우면 null(기본 시급)
const rateOf = (v, base) => { const s = String(v == null ? '' : v).trim(); const m = /^(\d+(?:\.\d+)?)\s*%$/.exec(s);
  if (m) return +m[1] > 0 ? Math.round(base * +m[1] / 100) : null; return +s >= 1000 ? Math.round(+s) : null; };
const cleanRate = v => { const s = String(v == null ? '' : v).replace(/[,원\s]/g, ''); if (s === '') return '';   // 저장 형식 확인: '' · '90%' · '9500'
  const m = /^(\d+(?:\.\d+)?)%$/.exec(s); if (m) return +m[1] > 0 && +m[1] <= 300 ? (+m[1]) + '%' : null; return +s >= 1000 && +s <= 1e6 ? String(Math.round(+s)) : null; };
async function rawSet(env, k) { const r = await env.DB.prepare('SELECT v FROM settings WHERE k=?').bind(k).first(); return r && r.v != null && r.v !== '' ? String(r.v) : null; }
async function wtypesOf(env) { const r = await env.DB.prepare("SELECT v FROM settings WHERE k='wtypes'").first(); let a = []; try { a = r ? JSON.parse(r.v) : []; } catch (e) { }
  return (Array.isArray(a) ? a : []).filter(t => t && /^c\d{1,3}$/.test(t.k)).map(t => ({ k: t.k, n: String(t.n || '').slice(0, 10), v: String(t.v == null ? '' : t.v) })); }
// 시급 구분: 추가 > 교육 > 행사 > 이름 정한 시급 종류(tag 'w:c1') > 기본. wt = 지금 있는 시급 종류 (지운 종류의 기록은 기본 시급)
const KIND = (r, wt) => { if (r.ot) return 'ot'; const t = r.tag || ''; if (/(^|,)교육(,|$)/.test(t)) return 'edu'; if (/(^|,)행사(,|$)/.test(t)) return 'evt';
  const c = (wt || []).find(x => new RegExp('(^|,)w:' + x.k + '(,|$)').test(t)); return c ? 'w:' + c.k : 'base'; };
async function otWageOf(env) { const r = await env.DB.prepare("SELECT v FROM settings WHERE k='ot_wage'").first(); return r && +r.v ? +r.v : null; }
// 직원별 4대보험 설정 (staff.ins JSON): { pension:{on,amt}, health:{on,amt}, employ:{on,amt}, accident:{on} } — on 0 = 미가입, amt = 직접 정한 근로자 몫(원), 없으면 자동 계산
// 보험료율 (근로자 몫) — from 달부터 적용. 새 해 요율이 나오면 한 줄 더하기만 하면 됨. 앱(oozy-work.html)의 INS_RATES 와 같게
//   acc = 산재보험 (사업주만, 도소매·음식·숙박업 + 출퇴근재해). 고용안정·직업능력개발 0.25% 는 ER_STABLE (150인 미만, 사업주만)
const INS_RATES = [
  { from: '2026-01', pension: 0.0475, health: 0.03595, ltc: 0.004724, employ: 0.009, acc: 0.008 + 0.0006 },   // 2026: 국민연금 9.5% · 건강 7.19% · 장기요양 0.9448%(건보료의 13.14%) · 실업급여 1.8% · 산재 0.8%+0.06% (고시 제2025-91호)
  { from: '2027-01', pension: 0.05, health: 0.03595, ltc: 0.004997, employ: 0.01, acc: 0.008 + 0.0006 }        // 2027: 국민연금 10% · 건강 7.19% 동결 · 장기요양 0.9994%(건보료의 13.90%) · 실업급여 2.0% · 산재는 고시 전이라 2026년 값(잠정)
];
const insRateOf = ym => { let r = INS_RATES[0]; INS_RATES.forEach(x => { if (String(ym) >= x.from) r = x; }); return r; };
const ER_STABLE = 0.0025;
const INS_KEYS = ['pension', 'health', 'ltc', 'employ', 'accident'];   // ltc = 장기요양보험 (건강보험에 딸림: 건강보험 미가입이면 장기요양도 0원)
const insCfgOf = s => { let o = {}; try { o = s && s.ins ? JSON.parse(s.ins) || {} : {}; } catch (e) { }
  const out = {}; INS_KEYS.forEach(k => { const c = o[k] || {}; out[k] = { on: c.on === 0 || c.on === false ? 0 : 1, amt: k !== 'accident' && c.amt != null && c.amt !== '' && Number.isFinite(+c.amt) ? Math.max(0, Math.round(+c.amt)) : null }; }); return out; };
const cleanIns = v => { if (!v || typeof v !== 'object') return null; const out = {};
  for (const k of INS_KEYS) { const c = v[k] || {}, a = c.amt === '' || c.amt == null ? null : Math.round(+String(c.amt).replace(/[^\d]/g, ''));
    if (a != null && !(a >= 0 && a <= 1e7)) return null; out[k] = { on: c.on === 0 || c.on === false ? 0 : 1 }; if (k !== 'accident' && a != null) out[k].amt = a; }
  return JSON.stringify(out); };
async function computePay(env, month, onlyId) {
  const mm = /^(\d{4})-(\d{2})$/.exec(month || '');
  if (!mm) return { error: 'month=YYYY-MM 형식이 필요합니다.' };
  const y = +mm[1], mo = +mm[2];
  const from = Date.UTC(y, mo - 1, 1) - KST, to = Date.UTC(y, mo, 1) - KST;
  const wFrom = weekStart(from), wTo = weekStart(to - 1) + 7 * DAY;
  const one = onlyId ? ' AND staff_id=' + (+onlyId) : '';
  const staff = (await env.DB.prepare('SELECT * FROM staff' + (onlyId ? ' WHERE id=' + (+onlyId) : '')).all()).results;
  const rows = (await env.DB.prepare("SELECT * FROM punch WHERE status='done' AND start>=? AND start<?" + one + " ORDER BY start").bind(wFrom, wTo).all()).results;
  const pending = (await env.DB.prepare("SELECT staff_id, COUNT(*) c FROM punch WHERE status IN ('open','missing') AND start>=? AND start<?" + one + " GROUP BY staff_id").bind(from, to).all()).results;
  const sched = (await env.DB.prepare('SELECT staff_id,start FROM schedule WHERE start>=? AND start<?' + one).bind(wFrom, wTo).all()).results;
  const lastWork = (await env.DB.prepare("SELECT staff_id, MAX(start) t FROM punch WHERE status='done'" + one + " GROUP BY staff_id").all()).results;
  const nowT = Date.now(), otW = await otWageOf(env), eduRaw = await rawSet(env, 'edu_wage'), evtRaw = await rawSet(env, 'evt_wage'), WT = await wtypesOf(env);
  const DED_KEYS = ['pension', 'health', 'ltc', 'employ', 'accident'];                // 공제 항목: 국민연금 · 건강보험 · 장기요양보험 · 고용보험 · 산재보험 (2026-12-31 장기요양을 따로. 그 전에 저장한 값은 건강보험에 장기요양 포함, ltc 없음)
  const dedRows = (await env.DB.prepare('SELECT k, v FROM settings WHERE k LIKE ?').bind('ded:' + y + '-' + String(mo).padStart(2, '0') + ':%').all()).results;
  const dedOf = sid => { const r = dedRows.find(x => x.k === 'ded:' + y + '-' + String(mo).padStart(2, '0') + ':' + sid); if (!r) return null;   // 저장한 공제가 없으면 null (→ 자동 계산)
    let d = {}; try { d = JSON.parse(r.v) || {}; } catch (e) { }
    const o = {}; DED_KEYS.forEach(k => { if (k === 'ltc' && !('ltc' in d)) return; o[k] = d[k] != null && Number.isFinite(+d[k]) ? Math.max(0, Math.round(+d[k])) : null; }); return o; };   // 예전 값(ltc 없음)은 ltc 를 비워 둠 → 화면에서 '건강보험(장기요양 포함)'
  // 보험료 자동 계산 (그 달 요율 INS_RATES 로 근로자 부담 어림값, 월 지급액 기준) — 앱(oozy-work.html)의 insAuto 와 같게. 장기요양은 따로, 산재는 근로자 부담 없음(0)
  const INS_RATE = insRateOf(y + '-' + String(mo).padStart(2, '0'));
  const insAuto = base => { const t = n => Math.floor(n / 10) * 10; return { pension: t(Math.floor(base / 1000) * 1000 * INS_RATE.pension), health: t(base * INS_RATE.health), ltc: t(base * INS_RATE.ltc), employ: t(base * INS_RATE.employ), accident: 0 }; };
  const DED_AUTO_FROM = '2026-12', ymNow = y + '-' + String(mo).padStart(2, '0');   // 공제 양식이 생긴 달부터 저장한 값이 없으면 자동 계산 값을 씀
  const contracts = (await env.DB.prepare('SELECT * FROM contract' + (onlyId ? ' WHERE staff_id=' + (+onlyId) : '') + ' ORDER BY month').all()).results;
  const contractAt = (sid, ym) => { let c = null; contracts.forEach(r => { if (r.staff_id === sid && r.month <= ym) c = r; }); return c; };
  const out = staff.map(s => {
    const mine = rows.filter(r => r.staff_id === s.id);
    const weeks = {}, shifts = [], unconfShifts = [], uncW = {};
    for (const r of mine) {
      const min = Math.round((r.end - r.start) / MIN), brk = r.brk_min != null ? Math.min(+r.brk_min, min) : breakMin(min, r.ot ? 0 : useBrkAt(s, r.start)), paid = min - brk;   // 순서: 직원 설정(기본) → 기록에 적은 휴게가 있으면 그 값
      const w = weekStart(r.start), ot = r.ot ? 1 : 0;
      if (r.confirmed === 0) {                                     // 관리자가 아직 확인하지 않은 기록: 급여·주휴에 넣지 않고 목록만 따로
        uncW[w] = (uncW[w] || 0) + 1; if (weeks[w] == null) weeks[w] = 0;
        if (r.start >= from && r.start < to) unconfShifts.push({ id: r.id, start: r.start, end: r.end, min, brk, paid, ot, tag: r.tag || null, kind: KIND(r, WT), unconf: 1 });
        continue;
      }
      if (!ot) weeks[w] = (weeks[w] || 0) + paid;                 // 추가근무는 주휴 기준 시간(소정근로)에서 뺀다
      if (r.start >= from && r.start < to) shifts.push({ id: r.id, start: r.start, end: r.end, min, brk, paid, ot, tag: r.tag || null, kind: KIND(r, WT), edited: r.edited, end_type: r.end_type, memo: r.memo || null });
    }
    const total = shifts.reduce((a, x) => a + x.min, 0), brk = shifts.reduce((a, x) => a + x.brk, 0), paid = total - brk;
    const sumK = kd => shifts.filter(x => x.kind === kd).reduce((a, x) => a + x.paid, 0);
    const cust = WT.map(t => { const cp = sumK('w:' + t.k), cw = rateOf(t.v, s.wage) || s.wage; return { k: t.k, n: t.n, v: t.v, paid: cp, wage: cw, pay: Math.floor(cp * cw / 60) }; });   // 이름 정한 시급 종류
    const custPaid = cust.reduce((a, c) => a + c.paid, 0), custPay = cust.reduce((a, c) => a + c.pay, 0);
    const otPaid = sumK('ot'), eduPaid = sumK('edu'), evtPaid = sumK('evt'), basePaid = paid - otPaid - eduPaid - evtPaid - custPaid;
    const otWage = otW || s.wage, eduWage = rateOf(eduRaw, s.wage) || s.wage, evtWage = rateOf(evtRaw, s.wage) || s.wage;
    const basePay = Math.floor(basePaid * s.wage / 60), otPay = Math.floor(otPaid * otWage / 60);
    const eduPay = Math.floor(eduPaid * eduWage / 60), evtPay = Math.floor(evtPaid * evtWage / 60);
    // 주휴수당: 그 주 일요일이 이달에 속한 주만. 주 15시간 이상 + 예정일 개근 + 주가 끝났고 다음 주에도 근로관계가 이어질 때
    const juhuWeeks = []; let juhu = 0;
    const lw = (lastWork.find(x => x.staff_id === s.id) || {}).t || 0;
    for (const [wk, mins] of Object.entries(weeks)) {
      const w = +wk, we = w + 7 * DAY, sun = we - DAY;
      if (sun < from || sun >= to) continue;
      const cdTs = s.contract_date && /^\d{4}-\d{2}-\d{2}$/.test(s.contract_date) ? Date.UTC(+s.contract_date.slice(0, 4), +s.contract_date.slice(5, 7) - 1, +s.contract_date.slice(8, 10)) - KST : 0;   // 계약날짜: 이 날짜보다 앞선 주(주 전체가 계약 전)는 주휴수당 없음
      if (cdTs && we <= cdTs) { juhuWeeks.push({ week: w, minutes: weeks[wk], base: weeks[wk], basis: 'actual', ok: false, reason: `계약일(${+s.contract_date.slice(5, 7)}/${+s.contract_date.slice(8, 10)}) 이전 주`, amount: 0 }); continue; }
      const worked = new Set(mine.filter(r => r.start >= w && r.start < we).map(r => dayStart(r.start)));
      const planned = [...new Set(sched.filter(r => r.staff_id === s.id && r.start >= w && r.start < we).map(r => dayStart(r.start)))];
      const missed = planned.filter(d => d < nowT && !worked.has(d)).length;
      // 주휴 기준 시간: 그 주의 주 계약시간과 근로시간(추가근무 제외) 중 적은 쪽. 계약시간이 없으면 근로시간
      const c = contractAt(s.id, new Date(sun + KST).toISOString().slice(0, 7));
      const useAct = !c || mins < c.weekly_min;
      const base = useAct ? mins : c.weekly_min, basis = useAct ? 'actual' : 'contract';
      let reason = '';
      if (we > nowT) reason = '이번 주 진행 중 (주가 끝나면 계산)';
      else if (uncW[w]) reason = `미확인 근무 ${uncW[w]}건 (확인/수정에서 확인하면 계산)`;
      else if (base < WEEK_LIMIT_MIN) reason = !useAct ? `주 15시간 미만 계약 (계약 주 ${+(base / 60).toFixed(1)}시간)` : `주 15시간 미만 (근로시간 ${+(mins / 60).toFixed(1)}시간)`;
      else if (missed) reason = `예정일 결근 ${missed}일`;
      else if ((!s.active || s.deleted) && lw < we) reason = '퇴사 (다음 주 근로 없음)';
      const ok = !reason, amount = ok ? Math.floor(Math.min(base, 40 * 60) / (40 * 60) * 8 * s.wage) : 0;
      juhuWeeks.push({ week: w, minutes: mins, base, basis, contract: c ? c.weekly_min : null, ok, reason, amount }); juhu += amount;
    }
    juhuWeeks.sort((a, b) => a.week - b.week);
    const days = new Set(shifts.map(x => dayStart(x.start))).size;
    const overWeeks = Object.entries(weeks).filter(([, v]) => v >= WEEK_LIMIT_MIN).map(([w, v]) => ({ week: +w, minutes: v }));
    const pc = pending.find(x => x.staff_id === s.id);
    const saved = dedOf(s.id), dedAuto = !saved && ymNow >= DED_AUTO_FROM, cfg = insCfgOf(s);
    // 공제: 급여 탭에서 그 달 값을 저장했으면 그 값 → 아니면 직원 보험 설정 (미가입 0원 · 금액을 적었으면 그 금액 · 비우면 자동 계산)
    const ded = saved || (dedAuto ? (a => { const o = {}; DED_KEYS.forEach(k => { const c = cfg[k]; o[k] = k === 'accident' ? 0 : !c.on || (k === 'ltc' && !cfg.health.on) ? 0 : c.amt != null ? c.amt : a[k]; }); return o; })(insAuto(basePay + otPay + eduPay + evtPay + custPay + juhu)) : { pension: null, health: null, ltc: null, employ: null, accident: null });
    const dedTotal = DED_KEYS.reduce((a, k) => a + (ded[k] || 0), 0);
    return { id: s.id, name: s.name, wage: s.wage, color: s.color, active: s.active, useBreak: s.use_break !== 0, breakFrom: s.break_from || null, days, total, brk, paid, basePaid, otPaid, otWage, basePay, otPay, eduPaid, eduWage, eduPay, evtPaid, evtWage, evtPay, cust, custPay, pay: basePay + otPay + eduPay + evtPay + custPay, juhu, juhuWeeks, payTotal: basePay + otPay + eduPay + evtPay + custPay + juhu, ded, dedTotal, dedAuto, insCfg: cfg, shifts, unconfShifts, unconfN: unconfShifts.length, overWeeks, unresolved: pc ? pc.c : 0 };
  }).filter(x => onlyId || x.shifts.length || x.unconfShifts.length || x.unresolved || x.active || x.juhu);
  return { month: `${y}-${String(mo).padStart(2, '0')}`, staff: out };
}

// 확정된 급여는 설정(휴게·시급 등)이나 기록을 나중에 바꿔도 변하지 않는다.
// 확정 때 저장한 명세서(payslip)를 그대로 돌려주고, 확정하지 않은 직원만 지금 기록으로 계산한다.
// liveTotal / changed: 확정 뒤에 현재 계산값이 달라졌는지 알려 주기 위한 값 (금액에는 영향 없음)
const slipTotal = s => s.payTotal != null ? s.payTotal : s.pay;      // 예전 확정본은 payTotal 없이 기본급(pay)만 있음
async function payFixed(env, month, onlyId) {
  const r = await computePay(env, month, onlyId);
  if (r.error) return r;
  const rows = (await env.DB.prepare('SELECT staff_id, data, at FROM payslip WHERE month=?' + (onlyId ? ' AND staff_id=' + (+onlyId) : '')).bind(r.month).all()).results;
  const snaps = {};
  rows.forEach(c => { try { const d = JSON.parse(c.data); if (d && typeof d === 'object') snaps[c.staff_id] = { d, at: c.at }; } catch (e) { } });
  const out = r.staff.map(live => {
    const c = snaps[live.id]; if (!c) return live;
    const same = c.d.payTotal != null ? live.payTotal : live.pay;
    return Object.assign({}, c.d, { id: live.id, name: live.name, color: live.color, active: live.active, confirmedAt: c.at, fixed: true, liveTotal: same, liveDed: live.ded, liveDedTotal: live.dedTotal, liveDedAuto: live.dedAuto, unconfShifts: live.unconfShifts, unconfN: live.unconfN, changed: same !== slipTotal(c.d) || (live.dedTotal || 0) !== (c.d.dedTotal || 0), unresolved: live.unresolved });
  });
  Object.keys(snaps).forEach(sid => { if (!out.some(x => x.id === +sid)) out.push(Object.assign({}, snaps[sid].d, { id: +sid, confirmedAt: snaps[sid].at, fixed: true, changed: false })); });   // 확정 뒤 기록이 지워져 계산 대상에서 빠진 직원도 확정본은 보여 줌
  r.staff = out;
  return r;
}

function validRange(s, e) {
  if (!Number.isFinite(s) || !Number.isFinite(e)) return '시간 값이 올바르지 않습니다.';
  if (e <= s) return '퇴근 시간이 출근 시간보다 늦어야 합니다.';
  if (e - s > 16 * HOUR) return '한 번 근무가 16시간을 넘을 수 없습니다.';
  return null;
}

async function route(req, env) {
  const url = new URL(req.url), p = url.pathname, m = req.method;
  const b = m === 'POST' ? await req.json().catch(() => ({})) : {};
  await ensureSettings(env);
  // 관리자 연습: 실제 자료(백업 형식)를 연습장에 그대로 옮겨 담음 — 연습 모드에서만
  if (p === '/practice/import' && m === 'POST') {
    if (!env.PRACTICE) return err('연습 모드에서만 됩니다.', 403);
    const tables = ['staff', 'schedule', 'punch', 'edit_request', 'punch_log', 'payslip', 'settings', 'contract'];
    const stmts = tables.map(t => env.DB.prepare('DELETE FROM ' + t));
    for (const t of tables) for (const row of (b[t] || [])) {
      const cols = Object.keys(row).filter(c => /^[a-z_]+$/.test(c));
      if (cols.length) stmts.push(env.DB.prepare(`INSERT INTO ${t}(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`).bind(...cols.map(c => row[c])));
    }
    await env.DB.batch(stmts);
    return json({ ok: true, staff: (b.staff || []).length, punch: (b.punch || []).length });
  }
  if (p === '/practice/reset' && m === 'POST') {
    if (!env.PRACTICE) return err('연습 모드에서만 됩니다.', 403);
    await seedPractice(env);
    return json({ ok: true });
  }
  if (p === '/auth/login' && m === 'POST') {             // 이름 + 비밀번호 → 이 기기 토큰
    const name = String(b.name || '').trim(), pin = String(b.pin || '').trim();
    if (!name || !pin) return err('이름과 비밀번호를 넣으세요.');
    let row = null;
    if (name === adminName(env) && await adminPinOk(env, pin)) row = { role: 'admin', staff_id: null, name, apps: APP_KEYS.concat('admin') };
    else {
      const s = await env.DB.prepare('SELECT * FROM staff WHERE name=? AND pin=? AND active=1 AND deleted=0').bind(name, pin).first();
      if (s) row = { role: 'staff', staff_id: s.id, name: s.name, apps: appsOf(s) };
    }
    if (!row) return err('이름 또는 비밀번호가 맞지 않습니다.', 401);
    const token = crypto.randomUUID() + '-' + crypto.randomUUID();
    const t = Date.now();
    await env.DB.prepare('INSERT INTO device(token,role,staff_id,ua,created,seen) VALUES(?,?,?,?,?,?)')
      .bind(token, row.role, row.staff_id, String(req.headers.get('User-Agent') || '').slice(0, 200), t, t).run();
    return json({ token, role: row.role, name: row.name, apps: row.apps });
  }
  const me = await auth(req, env);
  if (!me) return err('PIN이 올바르지 않습니다.', 401);
  if (p === '/auth/me') {
    if (me.token) await env.DB.prepare('UPDATE device SET seen=? WHERE token=?').bind(Date.now(), me.token).run();
    return json(me.role === 'admin' ? { role: 'admin', name: adminName(env), apps: APP_KEYS.concat('admin') }
                                    : { role: 'staff', name: me.staff.name, apps: appsOf(me.staff) });
  }
  if (p === '/auth/logout' && m === 'POST') {
    if (me.token) await env.DB.prepare('DELETE FROM device WHERE token=?').bind(me.token).run();
    return json({ ok: true });
  }
  // 백업 보기 중인 관리자 기기: 그 백업 복사본(v_ 표)을 읽기만 (백업 메뉴 /backup/ 는 실제 자료로)
  const viewName = decodeURIComponent(req.headers.get('X-View') || '').trim();
  if (viewName && !p.startsWith('/backup/')) {
    if (me.role !== 'admin') return err('백업 보기는 관리자만 됩니다. 홈에서 다시 로그인해 주세요.', 403);
    if ((await rawSet(env, 'view_loaded')) !== viewName) return err('보고 있던 백업(' + viewName + ')이 바뀌었습니다. 자료 → 백업에서 다시 고르세요.', 409);
    if (m !== 'GET') return err('백업 자료를 보는 중에는 고칠 수 없습니다. 위의 [백업 보기 끝내기]를 누른 뒤 고치세요.', 403);
    env = viewEnv(env);
  }
  // 퇴근누락 정리는 기록을 다루는 요청에서만 (조회 속도 위해 /week, /login 제외)
  if (p !== '/week' && p !== '/login' && !p.startsWith('/store/') && !p.startsWith('/stock/')) await closeStale(env);
  const now = Date.now();

  if (p === '/login') return json(me.role === 'admin' ? { role: 'admin', name: adminName(env) } : { role: 'staff', id: me.staff.id, name: me.staff.name });

  // ---------- 공통: 주간표 ----------
  if (p === '/week') {
    const from = +url.searchParams.get('from'), to = from + 7 * DAY;
    if (!Number.isFinite(from)) return err('from 값이 필요합니다.');
    // 3개 조회를 한 번에 보내서 왕복 횟수 줄이기
    const [a, b2, c, t] = await env.DB.batch([
      env.DB.prepare('SELECT id,name,color,active,use_break,break_from FROM staff'),   // 휴게 계산용 (근무확인 칸에 급여 시간 표시)
      env.DB.prepare('SELECT * FROM schedule WHERE start<? AND end>? ORDER BY start').bind(to, from),
      env.DB.prepare(`SELECT id,staff_id,start,
          CASE WHEN status='open' AND plan_end IS NOT NULL AND plan_end<=? THEN plan_end ELSE end END AS end,
          CASE WHEN status='open' AND plan_end IS NOT NULL AND plan_end<=? THEN 'done'
               WHEN status='open' AND plan_end IS NULL AND start<? THEN 'missing' ELSE status END AS status,
          end_type, plan_end, brk_min, ot, tag
        FROM punch WHERE start<? AND COALESCE(end,plan_end,?)>? ORDER BY start`)
        .bind(now, now, now - STALE_H * HOUR, to, now, from),
      env.DB.prepare("SELECT v FROM settings WHERE k='template'"),
    ]);
    const owner = ownerKeys(parseTemplate(t.results[0]).grid);
    if (me.role === 'staff') {                       // 직원은 자기 예정·근무기록만 (다른 직원 기록은 보내지 않음)
      const sid = me.staff.id;
      return json({ staff: a.results.filter(s => s.id === sid), schedules: b2.results.filter(r => r.staff_id === sid), punches: c.results.filter(r => r.staff_id === sid), owner });
    }
    return json({ staff: a.results, schedules: b2.results, punches: c.results, owner });
  }

  // ---------- 매장관리: 오픈·마감 확인 (모든 직원이 함께 봄) ----------
  if (p.startsWith('/store/')) {
    if (me.role !== 'admin' && !appsOf(me.staff).includes('store')) return err('매장관리를 쓸 권한이 없습니다. 관리자에게 문의하세요.', 403);
    const OWNER_COLOR = '#5b3a29';                                  // 사장 색 (원하면 바꾸세요)
    const ymdK = ts => { const x = k(ts); return `${x.y}-${String(x.mo).padStart(2, '0')}-${String(x.d).padStart(2, '0')}`; };
    const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
    const who = me.role === 'admin'
      ? { id: null, name: adminName(env), color: OWNER_COLOR }
      : { id: me.staff.id, name: me.staff.name, color: me.staff.color || '#4f7cff' };

    // 그날 체크 상태 + 직원 색 목록
    if (p === '/store/check' && m === 'GET') {
      const date = url.searchParams.get('date') || ymdK(now);
      if (!okDate(date)) return err('날짜 형식(YYYY-MM-DD)이 올바르지 않습니다.');
      const [rows, st] = await env.DB.batch([
        env.DB.prepare('SELECT kind,item,title,name,color,at FROM store_check WHERE date=?').bind(date),
        env.DB.prepare('SELECT id,name,color,apps FROM staff WHERE active=1 AND deleted=0 ORDER BY id'),
      ]);
      const items = {};
      for (const r of rows.results) items[r.kind + ':' + r.item] = { title: r.title, name: r.name, color: r.color, at: r.at };
      const staff = [{ id: null, name: adminName(env), color: OWNER_COLOR, owner: 1 }]
        .concat(st.results.filter(s => appsOf(s).includes('store')).map(s => ({ id: s.id, name: s.name, color: s.color })));
      return json({ date, today: ymdK(now), items, staff, me: who });
    }

    // 체크 / 체크 해제
    if (p === '/store/check' && m === 'POST') {
      const date = String(b.date || '').trim();
      const kind = b.kind === 'open' ? 'open' : 'close';
      const item = String(b.item || '').trim().slice(0, 40);
      if (!okDate(date) || !item) return err('잘못된 요청입니다.');
      if (date !== ymdK(now) && date !== ymdK(now - DAY)) return err('오늘 또는 어제 날짜만 체크할 수 있습니다.', 403);
      if (b.on) {
        await env.DB.prepare(`INSERT INTO store_check(date,kind,item,title,staff_id,name,color,at) VALUES(?,?,?,?,?,?,?,?)
          ON CONFLICT(date,kind,item) DO UPDATE SET title=excluded.title, staff_id=excluded.staff_id,
            name=excluded.name, color=excluded.color, at=excluded.at`)
          .bind(date, kind, item, String(b.title || '').slice(0, 80), who.id, who.name, who.color, now).run();
      } else {
        await env.DB.prepare('DELETE FROM store_check WHERE date=? AND kind=? AND item=?').bind(date, kind, item).run();
      }
      return json({ ok: true, on: !!b.on, by: who, at: now });
    }

    // 달력용: 그 달에 기록이 있는 날짜와 참여한 사람
    if (p === '/store/days' && m === 'GET') {
      const mo = String(url.searchParams.get('month') || '').trim();
      if (!/^\d{4}-\d{2}$/.test(mo)) return err('month=YYYY-MM 형식이 필요합니다.');
      const rows = (await env.DB.prepare('SELECT date,kind,name,color,COUNT(*) c FROM store_check WHERE date LIKE ? GROUP BY date,kind,name,color')
        .bind(mo + '-%').all()).results;
      const days = {};
      for (const r of rows) {
        const d = days[r.date] || (days[r.date] = { open: 0, close: 0, who: [] });
        d[r.kind] += r.c;
        if (!d.who.some(w => w.name === r.name)) d.who.push({ name: r.name, color: r.color });
      }
      return json({ month: mo, days });
    }
    return err('매장관리: 알 수 없는 요청입니다.', 404);
  }

  // ---------- 재고관리: 품목 목록 + 날짜별 수량 (모든 직원이 함께 봄) ----------
  if (p.startsWith('/stock/')) {
    if (me.role !== 'admin' && !appsOf(me.staff).includes('stock')) return err('재고관리를 쓸 권한이 없습니다. 관리자에게 문의하세요.', 403);
    const OWNER_COLOR = '#5b3a29';
    const ymdK = ts => { const x = k(ts); return `${x.y}-${String(x.mo).padStart(2, '0')}-${String(x.d).padStart(2, '0')}`; };
    // 모양도 맞고 실제로 있는 날짜인지까지 확인 (2026-13-99 같은 값 막기)
    const okDate = s => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false;
      const [y, mo, d] = s.split('-').map(Number);
      const t = new Date(Date.UTC(y, mo - 1, d));
      return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
    };
    const who = me.role === 'admin'
      ? { id: null, name: adminName(env), color: OWNER_COLOR }
      : { id: me.staff.id, name: me.staff.name, color: me.staff.color || '#4f7cff' };
    const itemsOf = async () => (await env.DB.prepare(
      'SELECT id,cat,name,spec,base,sort FROM stock_item WHERE deleted=0 ORDER BY sort, id').all()).results;
    // 처음 한 번만: 기본 품목 넣기 (레시피 기준 · 앱에서 추가·삭제할 수 있음)
    const seedStock = async () => {
      if (globalThis.__stockSeeded) return;
      const c = (await env.DB.prepare('SELECT COUNT(*) c FROM stock_item').first()).c;
      if (c) {
        // 이미 품목이 있는 매장: 「케이크 3종」 한 줄을 초코·버터·밀크 세 줄로 나눠 준다 (한 번만)
        const old = await env.DB.prepare("SELECT id,cat,sort FROM stock_item WHERE deleted=0 AND name='케이크 3종'").first();
        if (old) await env.DB.batch([
          env.DB.prepare('UPDATE stock_item SET name=? WHERE id=?').bind('초코케이크', old.id),
          env.DB.prepare('INSERT INTO stock_item(cat,name,spec,sort) VALUES(?,?,?,?)').bind(old.cat, '버터케이크', '', old.sort + 1),
          env.DB.prepare('INSERT INTO stock_item(cat,name,spec,sort) VALUES(?,?,?,?)').bind(old.cat, '밀크케이크', '', old.sort + 2),
        ]);
        // 2026-11-06: 「컵 · 포장재」 품목 정리 (한 번만). 이미 있는 이름은 건너뛰고, 지운 품목을 되살리지 않는다.
        //   32oz 아이스컵 · 아이스컵 크기별 뚜껑 · 컵홀더 크기별 · 빨대 → 빨대 (대)/(소) · 유산지
        if (!(await env.DB.prepare("SELECT v FROM settings WHERE k='stock_mig_1106'").first())) {
          const CUP = '컵 · 포장재', mig = [];
          let tail = (await env.DB.prepare('SELECT COALESCE(MAX(sort),0) s FROM stock_item WHERE cat=?').bind(CUP).first()).s;
          const find = n => env.DB.prepare('SELECT id,sort FROM stock_item WHERE cat=? AND name=? ORDER BY deleted, id LIMIT 1').bind(CUP, n).first();
          const addAfter = async (anchor, names) => {
            const a = anchor ? await find(anchor) : null;
            let s = a ? a.sort : null;
            for (const nm of names) {
              if (await find(nm)) continue;
              s = s == null ? ++tail : s + 1;
              mig.push(env.DB.prepare('INSERT INTO stock_item(cat,name,spec,sort) VALUES(?,?,?,?)').bind(CUP, nm, '', s));
            }
          };
          await addAfter('24oz 아이스컵', ['32oz 아이스컵']);
          await addAfter('컵 뚜껑', ['10oz 아이스컵 뚜껑', '20oz 아이스컵 뚜껑', '24oz 아이스컵 뚜껑', '32oz 아이스컵 뚜껑']);
          await addAfter('컵홀더', ['10oz 컵홀더', '20oz 컵홀더', '24oz 컵홀더', '32oz 컵홀더']);
          const old = await find('빨대');                      // 기존 「빨대」는 이름만 바꿔 지난 기록을 그대로 잇는다
          if (old && !(await find('빨대 (대)'))) mig.push(env.DB.prepare('UPDATE stock_item SET name=? WHERE id=?').bind('빨대 (대)', old.id));
          await addAfter(old ? '빨대' : null, old ? ['빨대 (소)'] : ['빨대 (대)', '빨대 (소)']);
          await addAfter('각대봉투', ['유산지']);
          mig.push(env.DB.prepare("INSERT OR REPLACE INTO settings(k,v) VALUES('stock_mig_1106','1')"));
          for (let i = 0; i < mig.length; i += 40) await env.DB.batch(mig.slice(i, i + 40));
        }
        // 2026-11-07: 「유산지」를 각대봉투 바로 다음으로 옮김 (한 번만)
        if (!(await env.DB.prepare("SELECT v FROM settings WHERE k='stock_mig_1107'").first())) {
          const ga = await env.DB.prepare("SELECT sort FROM stock_item WHERE cat='컵 · 포장재' AND name='각대봉투' AND deleted=0 LIMIT 1").first();
          if (ga) await env.DB.prepare("UPDATE stock_item SET sort=? WHERE cat='컵 · 포장재' AND name='유산지'").bind(ga.sort + 1).run();
          await env.DB.prepare("INSERT OR REPLACE INTO settings(k,v) VALUES('stock_mig_1107','1')").run();
        }
        globalThis.__stockSeeded = true;
        return;
      }
      const SEED = [
        ['베이커리', [['화이트롤슈', ''], ['초코케이크', ''], ['버터케이크', ''], ['밀크케이크', ''], ['글레이즈도넛', ''], ['빅 글레이즈도넛', ''], ['흑임자 빅 글레이즈도넛', ''],
          ['클래식도넛', ''], ['츄러스', ''], ['바삭츄러스 호두과자', ''], ['소금빵', ''], ['에그듬뿍모닝빵', ''],
          ['더블치즈베이글', ''], ['딥 미니버거', ''], ['클래식 프렌치토스트', ''], ['에그포테이토샐러드', '샐러드믹스용'], ['마카로니샐러드', '샐러드믹스용']]],
        ['커피 · 원두', [['원두', '상온 · 개봉 후 3일'], ['디카페인 원두', '상온 · 개봉 후 7일'], ['콜드브루 원액', '냉장 · 개봉 후 7일']]],
        ['유제품 · 냉장', [['우유', '개봉 후 24시간'], ['오트밀크', '냉장 · 7일'], ['연유', '냉장 · 5일'], ['에버휩', ''],
          ['휘핑스프레이', '냉장 · 3일'], ['체다치즈', '냉장 · 30일'], ['홍체리', '냉장 · 7일'], ['포션버터', '']]],
        ['파우더 · 베이스', [['초코파우더', ''], ['녹차파우더', ''], ['말차파우더', ''], ['아이스크림파우더', ''], ['프라페파우더', ''],
          ['요거트파우더', ''], ['바닐라파우더', ''], ['홍차파우더', ''], ['율무파우더', ''], ['체리파우더', ''],
          ['프림커피파우더', ''], ['코코아파우더', ''], ['우지밸런스베이스', '딥베이스용'], ['우지곡물베이스', ''], ['아이스티', '']]],
        ['시럽 · 소스', [['슈가시럽', ''], ['제로시럽', ''], ['바닐라시럽', ''], ['헤이즐넛시럽', ''], ['카라멜시럽', ''],
          ['카라멜소스', ''], ['초코쉘', ''], ['초코드리즐', ''], ['피넛소스', ''], ['케이크시럽', ''], ['치폴레소스', ''], ['꿀', '']]],
        ['냉동 · 과일', [['냉동딸기', ''], ['냉동딸기다이스', ''], ['냉동블루베리', ''], ['딸기퓨레', ''], ['망고퓨레', ''],
          ['블루베리베이스', ''], ['냉동 타피오카 펄', '해동 금지'], ['오렌지주스', '']]],
        ['토핑', [['쿠키분태', ''], ['오레오', ''], ['핑거쿠키', ''], ['아몬드슬라이스', ''], ['그래놀라', ''],
          ['초코크런치볼', ''], ['다크블라썸', ''], ['메이플팝콘', ''], ['카라멜팝콘', ''], ['시나몬', ''], ['황설탕', ''], ['맛소금', '']]],
        ['컵 · 포장재', [['10oz 아이스컵', ''], ['20oz 아이스컵', ''], ['24oz 아이스컵', ''], ['32oz 아이스컵', ''], ['핫컵', ''], ['컵 뚜껑', ''],
          ['10oz 아이스컵 뚜껑', ''], ['20oz 아이스컵 뚜껑', ''], ['24oz 아이스컵 뚜껑', ''], ['32oz 아이스컵 뚜껑', ''],
          ['컵홀더', ''], ['10oz 컵홀더', ''], ['20oz 컵홀더', ''], ['24oz 컵홀더', ''], ['32oz 컵홀더', ''],
          ['빨대 (대)', ''], ['빨대 (소)', ''], ['파우치봉투', ''], ['각대봉투', ''], ['유산지', ''], ['포장박스(소)', ''], ['포장박스(대)', ''],
          ['소스용기', ''], ['캐리어', ''], ['냅킨', ''], ['물티슈', '']]],
      ];
      const st = [];
      let n = 0;
      for (const [cat, list] of SEED) for (const [name, spec] of list)
        st.push(env.DB.prepare('INSERT INTO stock_item(cat,name,spec,sort) VALUES(?,?,?,?)').bind(cat, name, spec, n += 10));
      for (let i = 0; i < st.length; i += 40) await env.DB.batch(st.slice(i, i + 40));   // 한 번에 너무 많이 넣지 않도록
      globalThis.__stockSeeded = true;
    };

    // 품목 목록
    if (p === '/stock/items' && m === 'GET') {
      await seedStock();
      return json({ items: await itemsOf() });
    }

    // 품목 추가
    if (p === '/stock/item' && m === 'POST') {
      const cat = String(b.cat || '').trim().slice(0, 30), name = String(b.name || '').trim().slice(0, 40);
      const spec = String(b.spec || '').trim().slice(0, 60), base = String(b.base == null ? '' : b.base).trim().slice(0, 20);
      if (!cat || !name) return err('분류와 품목 이름을 넣어주세요.');
      const dup = await env.DB.prepare('SELECT id FROM stock_item WHERE deleted=0 AND cat=? AND name=?').bind(cat, name).first();
      if (dup) return err('같은 분류에 같은 이름의 품목이 이미 있습니다.');
      const mx = (await env.DB.prepare('SELECT COALESCE(MAX(sort),0) s FROM stock_item WHERE cat=?').bind(cat).first()).s;
      const r = await env.DB.prepare('INSERT INTO stock_item(cat,name,spec,base,sort) VALUES(?,?,?,?,?)').bind(cat, name, spec, base || null, mx + 1).run();
      return json({ ok: true, id: r.meta.last_row_id, items: await itemsOf() });
    }

    // 품목별 기준량 저장 (여러 줄을 한 번에)
    if (p === '/stock/item/base' && m === 'POST') {
      const list = (Array.isArray(b.rows) ? b.rows : []).slice(0, 300);
      const st = list.filter(r => Number(r.id) > 0).map(r => {
        const v = String(r.base == null ? '' : r.base).trim().slice(0, 20);
        return env.DB.prepare('UPDATE stock_item SET base=? WHERE id=?').bind(v || null, Number(r.id));
      });
      if (!st.length) return err('저장할 내용이 없습니다.');
      for (let i = 0; i < st.length; i += 40) await env.DB.batch(st.slice(i, i + 40));
      return json({ ok: true, n: st.length });
    }

    // 품목 위/아래로 옮기기 (같은 분류 안에서 한 칸씩)
    if (p === '/stock/item/move' && m === 'POST') {
      const id = Number(b.id || 0), dir = Number(b.dir) < 0 ? -1 : 1;
      const it = id ? await env.DB.prepare('SELECT id,cat FROM stock_item WHERE id=? AND deleted=0').bind(id).first() : null;
      if (!it) return err('품목을 찾을 수 없습니다.', 404);
      const list = (await env.DB.prepare('SELECT id,sort FROM stock_item WHERE cat=? AND deleted=0 ORDER BY sort, id').bind(it.cat).all()).results;
      const i = list.findIndex(x => x.id === id);
      const j = b.to !== undefined && b.to !== null ? Math.max(0, Math.min(list.length - 1, Math.floor(Number(b.to)) || 0)) : i + dir;   // to=끌어서 옮긴 자리, 없으면 한 칸씩
      if (i >= 0 && j >= 0 && j < list.length && j !== i) {
        const [x0] = list.splice(i, 1); list.splice(j, 0, x0);
        const base = Math.min(...list.map(x => x.sort));      // 분류 안 순서를 base + 0.01씩으로 다시 매김 (다른 분류와 섞이지 않음)
        const st = list.map((x, n) => env.DB.prepare('UPDATE stock_item SET sort=? WHERE id=?').bind(Math.round((base + n * 0.01) * 100) / 100, x.id));
        for (let k2 = 0; k2 < st.length; k2 += 40) await env.DB.batch(st.slice(k2, k2 + 40));
      }
      return json({ ok: true, items: await itemsOf() });
    }

    // 품목 삭제 (지난 기록은 그대로 남음)
    if (p === '/stock/item/del' && m === 'POST') {
      const id = Number(b.id || 0);
      if (!id) return err('잘못된 요청입니다.');
      await env.DB.prepare('UPDATE stock_item SET deleted=1 WHERE id=?').bind(id).run();
      return json({ ok: true, items: await itemsOf() });
    }

    // 그날 수량 + 직원 색 목록
    if (p === '/stock/day' && m === 'GET') {
      await seedStock();
      const date = url.searchParams.get('date') || ymdK(now);
      if (!okDate(date)) return err('날짜 형식(YYYY-MM-DD)이 올바르지 않습니다.');
      const [rows, st] = await env.DB.batch([
        env.DB.prepare('SELECT item,qty,buy,note,name,color,at FROM stock_log WHERE date=?').bind(date),
        env.DB.prepare('SELECT id,name,color,apps FROM staff WHERE active=1 AND deleted=0 ORDER BY id'),
      ]);
      const rec = {};
      for (const r of rows.results) rec[r.item] = { qty: r.qty, buy: r.buy, note: r.note, name: r.name, color: r.color, at: r.at };
      const staff = [{ id: null, name: adminName(env), color: OWNER_COLOR, owner: 1 }]
        .concat(st.results.filter(s => appsOf(s).includes('stock')).map(s => ({ id: s.id, name: s.name, color: s.color })));
      return json({ date, today: ymdK(now), items: await itemsOf(), rec, staff, me: who });
    }

    // 수량 · 비고 저장 (여러 줄을 한 번에)
    if (p === '/stock/day' && m === 'POST') {
      const date = String(b.date || '').trim();
      if (!okDate(date)) return err('날짜 형식(YYYY-MM-DD)이 올바르지 않습니다.');
      const list = (Array.isArray(b.rows) ? b.rows : [b]).slice(0, 200);
      const st = [];
      for (const r of list) {
        const id = Number(r.item || 0);
        if (!id) continue;
        const qty = String(r.qty == null ? '' : r.qty).trim().slice(0, 20);
        const buy = String(r.buy == null ? '' : r.buy).trim().slice(0, 20);   // 필요량(구매량)
        const note = String(r.note == null ? '' : r.note).trim().slice(0, 80);
        if (!qty && !buy && !note) st.push(env.DB.prepare('DELETE FROM stock_log WHERE date=? AND item=?').bind(date, id));
        else st.push(env.DB.prepare(`INSERT INTO stock_log(date,item,qty,buy,note,staff_id,name,color,at) VALUES(?,?,?,?,?,?,?,?,?)
          ON CONFLICT(date,item) DO UPDATE SET qty=excluded.qty, buy=excluded.buy, note=excluded.note, staff_id=excluded.staff_id,
            name=excluded.name, color=excluded.color, at=excluded.at`)
          .bind(date, id, qty, buy || null, note, who.id, who.name, who.color, now));
      }
      if (!st.length) return err('저장할 내용이 없습니다.');
      for (let i = 0; i < st.length; i += 40) await env.DB.batch(st.slice(i, i + 40));
      return json({ ok: true, n: st.length, by: who, at: now });
    }

    // 달력용: 그 달에 기록이 있는 날짜와 적은 사람
    if (p === '/stock/days' && m === 'GET') {
      const mo = String(url.searchParams.get('month') || '').trim();
      if (!/^\d{4}-\d{2}$/.test(mo)) return err('month=YYYY-MM 형식이 필요합니다.');
      const rows = (await env.DB.prepare('SELECT date,name,color,COUNT(*) c FROM stock_log WHERE date LIKE ? GROUP BY date,name,color')
        .bind(mo + '-%').all()).results;
      const days = {};
      for (const r of rows) {
        const d = days[r.date] || (days[r.date] = { n: 0, who: [] });
        d.n += r.c;
        if (!d.who.some(w => w.name === r.name)) d.who.push({ name: r.name, color: r.color });
      }
      return json({ month: mo, days });
    }
    return err('재고관리: 알 수 없는 요청입니다.', 404);
  }

  // ---------- 지출분석: 달마다 본사 주문(주별)·전기세·수도세·추가 항목 + 그 달 급여 합계 (사장·'카페운영' 권한) ----------
  if (p.startsWith('/cost')) {
    if (me.role !== 'admin' && !appsOf(me.staff).includes('ledger')) return err('지출분석을 쓸 권한이 없습니다. 관리자에게 문의하세요.', 403);
    const month = String((m === 'POST' ? b.month : url.searchParams.get('month')) || '').trim();
    if (!/^\d{4}-\d{2}$/.test(month)) return err('month=YYYY-MM 형식이 필요합니다.');
    const key = 'cost:' + month;
    const amt = v => { const n = Math.round(+String(v == null ? '' : v).replace(/[^\d.-]/g, '')); return Number.isFinite(n) && n > 0 ? Math.min(n, 1e10) : 0; };
    const txt = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
    if (p === '/cost' && m === 'GET') {
      const r = await env.DB.prepare('SELECT v FROM settings WHERE k=?').bind(key).first();
      let data = {}; try { data = r ? JSON.parse(r.v) : {}; } catch (e) { }
      const pay = await payFixed(env, month);                         // 급여: 근무관리에서 계산한 그 달 급여 (주휴 포함). 확정한 달은 확정 금액 그대로
      // 사업주 몫 보험료 (그 달 요율 INS_RATES 어림값) — 급여 탭의 근로자 몫(자동 계산 값, 고쳐 저장했으면 그 값)을 기준으로 계산:
      //   국민연금·건강보험·장기요양 = 근로자 몫과 같은 금액, 고용보험 = 근로자 몫 × (실업급여 + 0.25%) ÷ 실업급여 (2026년 1.15÷0.9, 2027년 1.25÷1.0 · 고용안정·직업능력개발 0.25%, 150인 미만)
      //   산재보험 = 월 지급액 × ER_ACCIDENT (사업주만 냄). 2026년 고용노동부 고시 제2025-91호: 도소매·음식·숙박업 8/1,000 + 출퇴근재해 0.6/1,000 = 0.86%
      //   (요율이 바뀌거나 업종이 다르면 INS_RATES 의 acc 만 고치세요. 직원 보험 설정에서 산재를 해제한 직원은 0원). 근로자 몫을 0원으로 저장한 보험은 사업주 몫도 0원
      const RT = insRateOf(month), ER_EMPLOY = (RT.employ + ER_STABLE) / RT.employ, ER_ACCIDENT = RT.acc, t10 = n => Math.floor(n / 10) * 10;
      const accOf = s => { const g = slipTotal(s), on = !s.insCfg || !s.insCfg.accident || s.insCfg.accident.on; return g > 0 && on && String(month) >= '2026-12' ? t10(g * ER_ACCIDENT) : 0; };   // 12월분부터 (보험료 자동 계산을 시작한 달)
      const erOf = s => { const d = s.ded || {}; return (d.pension || 0) + (d.health || 0) + (d.ltc || 0) + t10((d.employ || 0) * ER_EMPLOY) + accOf(s); };
      // 퇴직금 적립 (사업주 몫 어림값) — 4주 평균 주 15시간 이상 직원: 그 달 월급여(지급 계, 주휴 포함) ÷ 12
      //   (퇴직금 = 1년마다 30일분 평균임금 ≈ 1년 임금 ÷ 12). 주 15시간은 그 달 주 계약시간으로 보고, 계약이 없으면 그 달 주 평균 근로시간으로 봄
      //   1년 미만에 그만두면 퇴직금은 주지 않아도 되지만, 1년을 채우면 처음부터 계산되므로 입사한 달부터 적립
      const SEV_MIN = 15 * 60;
      const sevOn = s => { const ws = s.juhuWeeks || [], cs = ws.map(w => w.contract).filter(v => v != null);
        if (cs.length) return Math.max(...cs) >= SEV_MIN;
        return ws.length ? ws.reduce((a, w) => a + (+w.minutes || 0), 0) / ws.length >= SEV_MIN : false; };
      const sevOf = s => sevOn(s) ? t10(slipTotal(s) / 12) : 0;
      const st = (pay.staff || []).map(s => ({ name: s.name, pay: slipTotal(s) - (s.dedTotal || 0), gross: slipTotal(s), ded: s.dedTotal || 0, er: erOf(s), acc: accOf(s), sev: sevOf(s),
        dk: (d => ({ pension: d.pension || 0, health: d.health || 0, ltc: d.ltc || 0, employ: d.employ || 0, accident: 0 }))(s.ded || {}),   // 보험별 근로자 몫
        ek: (d => ({ pension: d.pension || 0, health: d.health || 0, ltc: d.ltc || 0, employ: t10((d.employ || 0) * ER_EMPLOY), accident: accOf(s) }))(s.ded || {}) }))   // 보험별 사업주 몫.filter(s => s.gross > 0);   // 급여 = 실지급액 (지급 계 − 보험료 공제). 공제 없는 달(11월 이전)은 지급 계 그대로
      const cf = (await env.DB.prepare('SELECT COUNT(*) c FROM payslip WHERE month=?').bind(month).first()).c;
      const dedT = st.reduce((a, s) => a + s.ded, 0), erT = st.reduce((a, s) => a + s.er, 0), accT = st.reduce((a, s) => a + s.acc, 0), sevT = st.reduce((a, s) => a + s.sev, 0);
      return json({ month, data, pay: { total: st.reduce((a, s) => a + s.pay, 0), ded: dedT, er: erT, acc: accT, ins: dedT + erT, sev: sevT, staff: st, confirmed: cf > 0 } });   // ded 근로자 몫 합계 · er 사업주 몫 · ins = 공단에 내는 보험료 총액 (지출분석 보험료 자동값)
    }
    if (p === '/cost' && m === 'POST') {
      const d = b.data || {}, hq = {};
      for (const [wk, v] of Object.entries(d.hq || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(wk) && (amt(v && v.amt) || txt(v && v.memo, 60)))
        hq[wk] = { amt: amt(v.amt), memo: txt(v.memo, 60) };
      const extra = (Array.isArray(d.extra) ? d.extra : []).slice(0, 30).map(x => ({ name: txt(x && x.name, 30), amt: amt(x && x.amt) })).filter(x => x.name || x.amt);
      const opt = v => v === '' || v == null ? null : amt(v);          // 비우면 null → 화면에서 기본값(월세 110만 원, 부가세 매출의 10%)
      const data = { hq, elec: opt(d.elec), water: opt(d.water), rent: opt(d.rent), vat: opt(d.vat), ins: opt(d.ins), sev: opt(d.sev), own: (o => o && typeof o === 'object' ? { pension: opt(o.pension), health: opt(o.health), ltc: opt(o.ltc), employ: opt(o.employ), accident: opt(o.accident) } : null)(d.own), extra, at: now };   // own: 사용자(사장) 본인 보험료 (고지서 금액)   // sev: 퇴직금 적립 (비우면 null → 자동)   // ins: 보험료 (비우면 null → 급여 공제 합계 자동)   // 전기·수도 비우면 null → 화면에서 전기요금·수도요금 탭 기록으로 자동
      await env.DB.prepare('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind(key, JSON.stringify(data)).run();
      return json({ ok: true, data });
    }
    return err('지출분석: 알 수 없는 요청입니다.', 404);
  }

  // ---------- 수도요금 나누기 (교촌·우지): 달마다 교촌 계기값·읽은 날짜 + 그 기간 고지서(사용기간·사용량·금액·정액요금) (사장·'카페운영' 권한) ----------
  if (p.startsWith('/water')) {
    if (me.role !== 'admin' && !appsOf(me.staff).includes('ledger')) return err('수도요금을 쓸 권한이 없습니다. 관리자에게 문의하세요.', 403);
    if (p === '/water' && m === 'GET') {
      const rs = (await env.DB.prepare("SELECT k, v FROM settings WHERE k LIKE 'water:%'").all()).results || [];
      const list = {}; for (const r of rs) { try { list[r.k.slice(6)] = JSON.parse(r.v); } catch (e) { } }
      const imgs = ((await env.DB.prepare("SELECT k FROM settings WHERE k LIKE 'wimg:%'").all()).results || []).map(r => r.k.slice(5));   // 고지서 사진이 있는 달
      return json({ list, imgs });
    }
    if (p === '/water/img' && m === 'GET') {                       // 고지서 사진 한 장 (달마다)
      const month = String(url.searchParams.get('month') || '').trim();
      if (!/^\d{4}-\d{2}$/.test(month)) return err('month=YYYY-MM 형식이 필요합니다.');
      const r = await env.DB.prepare('SELECT v FROM settings WHERE k=?').bind('wimg:' + month).first();
      return r ? json({ month, data: r.v }) : err('사진이 없습니다.', 404);
    }
    if (p === '/water/img' && m === 'POST') {                      // 사진 올리기 / 지우기 (b.del)
      const month = String(b.month || '').trim();
      if (!/^\d{4}-\d{2}$/.test(month)) return err('month=YYYY-MM 형식이 필요합니다.');
      const key = 'wimg:' + month;
      const rec = await env.DB.prepare('SELECT v FROM settings WHERE k=?').bind('water:' + month).first();
      let o = {}; try { o = rec ? JSON.parse(rec.v) : {}; } catch (e) { }
      if (o.paid) return err('납부 완료된 달은 사진을 바꿀 수 없습니다. 납부 완료 체크를 먼저 푸세요.', 409);
      if (b.del) { await env.DB.prepare('DELETE FROM settings WHERE k=?').bind(key).run(); return json({ ok: true }); }
      const d = String(b.data || '');
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(d)) return err('사진 형식이 올바르지 않습니다.');
      if (d.length > 1500000) return err('사진이 너무 큽니다. 다시 찍어 올려 주세요.');
      await env.DB.prepare('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind(key, d).run();
      return json({ ok: true, at: now });
    }
    if (p === '/water' && m === 'POST') {
      const month = String(b.month || '').trim();
      if (!/^\d{4}-\d{2}$/.test(month)) return err('month=YYYY-MM 형식이 필요합니다.');
      const key = 'water:' + month;
      if (b.del) { await env.DB.batch([env.DB.prepare('DELETE FROM settings WHERE k=?').bind(key), env.DB.prepare('DELETE FROM settings WHERE k=?').bind('wimg:' + month)]); return json({ ok: true }); }   // 기록을 지우면 사진도
      const d = b.data || {};
      const num = v => { if (v === '' || v == null) return null; const n = Math.round(+String(v).replace(/[^\d.]/g, '')); return Number.isFinite(n) && n >= 0 ? Math.min(n, 1e10) : null; };
      const day = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
      const f = num(d.f);
      const data = { rd: day(d.rd), d1: day(d.d1), d2: day(d.d2), q: num(d.q) || 0, t: num(d.t) || 0, f: f == null ? 3000 : f, meter: num(d.meter), prev: num(d.prev), paid: d.paid ? 1 : 0, at: now };
      if (data.paid) { const old = await env.DB.prepare('SELECT v FROM settings WHERE k=?').bind(key).first(); let o = {}; try { o = old ? JSON.parse(old.v) : {}; } catch (e) { } data.paidAt = o.paid && o.paidAt ? o.paidAt : now; }   // 납부 완료 표시 (화면에서 잠금)
      await env.DB.prepare('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind(key, JSON.stringify(data)).run();
      return json({ ok: true, data });
    }
    return err('수도요금: 알 수 없는 요청입니다.', 404);
  }

  // ---------- 전기요금: 한전 고지서마다 사용기간·사용량(kWh)·청구금액 (사장·'카페운영' 권한). 열쇠 = 사용기간 시작일 ----------
  if (p.startsWith('/elec')) {
    if (me.role !== 'admin' && !appsOf(me.staff).includes('ledger')) return err('전기요금을 쓸 권한이 없습니다. 관리자에게 문의하세요.', 403);
    const okD = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
    if (p === '/elec' && m === 'GET') {
      const rs = (await env.DB.prepare("SELECT k, v FROM settings WHERE k LIKE 'elec:%'").all()).results || [];
      const list = {}; for (const r of rs) { try { list[r.k.slice(5)] = JSON.parse(r.v); } catch (e) { } }
      return json({ list });
    }
    if (p === '/elec' && m === 'POST') {
      if (b.del) { if (!okD(b.del)) return err('잘못된 요청입니다.'); await env.DB.prepare('DELETE FROM settings WHERE k=?').bind('elec:' + b.del).run(); return json({ ok: true }); }
      const d = b.data || {};
      if (!okD(d.d1) || !okD(d.d2) || d.d2 < d.d1) return err('사용기간을 확인하세요.');
      const num = v => { if (v === '' || v == null) return null; const n = Math.round(+String(v).replace(/[^\d.]/g, '')); return Number.isFinite(n) && n >= 0 ? Math.min(n, 1e10) : null; };
      const data = { d1: d.d1, d2: d.d2, amt: num(d.amt) || 0, kwh: num(d.kwh), memo: String(d.memo == null ? '' : d.memo).trim().slice(0, 60), at: now };
      const st = [env.DB.prepare('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind('elec:' + d.d1, JSON.stringify(data))];
      if (okD(b.old) && b.old !== d.d1) st.unshift(env.DB.prepare('DELETE FROM settings WHERE k=?').bind('elec:' + b.old));
      await env.DB.batch(st);
      return json({ ok: true, key: d.d1, data });
    }
    return err('전기요금: 알 수 없는 요청입니다.', 404);
  }

  // ---------- 직원 ----------
  if (me.role === 'staff') {
    if (!appsOf(me.staff).includes('work') && p !== '/week') return err('근무·급여를 쓸 권한이 없습니다. 관리자에게 문의하세요.', 403);
    const id = me.staff.id;

    if (p === '/status') {
      const punchOn = await punchEnabled(env);
      const open = await env.DB.prepare("SELECT * FROM punch WHERE staff_id=? AND status='open'").bind(id).first();
      const recent = (await env.DB.prepare('SELECT * FROM punch WHERE staff_id=? ORDER BY start DESC LIMIT 20').bind(id).all()).results;
      const requests = (await env.DB.prepare("SELECT * FROM edit_request WHERE staff_id=? AND status='pending' ORDER BY created DESC").bind(id).all()).results;
      const last = open ? null : await lastExtendable(env, id, now);
      return json({ open, recent, requests, last, punchOn });
    }

    if (p === '/punch/in' && m === 'POST') {
      if (!await punchEnabled(env)) return err('지금은 출근하기 버튼이 잠겨 있습니다. 관리자에게 문의하세요.', 403);
      const open = await env.DB.prepare("SELECT id FROM punch WHERE staff_id=? AND status='open'").bind(id).first();
      if (open) return err('이미 출근 상태입니다.', 409);
      const last = await env.DB.prepare('SELECT MAX(COALESCE(raw_end,created)) t FROM punch WHERE staff_id=?').bind(id).first();
      if (last && last.t && now - last.t < MIN) return err('방금 기록되었습니다. 잠시 후 다시 시도하세요.', 409);
      const g = checkGps(env, b); if (g) return err(g, 403);

      // 지금 해당하는 예정 스케줄: 아직 끝나지 않은 것 중 가장 이른 것 (3시간 전부터 인정)
      const sch = await env.DB.prepare('SELECT * FROM schedule WHERE staff_id=? AND end>? AND start<? ORDER BY start LIMIT 1').bind(id, now, now + 3 * HOUR).first();
      const warns = [];
      let start = now;
      if (sch) {
        const late = (now - sch.start) / MIN;
        if (late <= LATE_GRACE_MIN) start = sch.start;               // 일찍 오거나 5분 이내 → 예정 시각
        else warns.push(`예정 출근(${hm(sch.start)})보다 ${Math.round(late)}분 늦어 실제 시각 ${hm(now)}로 기록됩니다.`);
        if (late < -SCHEDULE_DIFF_MIN) warns.push(`예정 출근(${hm(sch.start)})보다 ${Math.round(-late)}분 일찍 눌렀습니다. ${hm(sch.start)}부터 기록됩니다.`);
      } else {
        warns.push('지금 시간에 예정된 스케줄이 없습니다. 실제 시각으로 기록되고, 퇴근 버튼을 꼭 눌러야 합니다.');
        if (outside(now)) warns.push('지금은 영업시간 밖입니다.');
      }
      if (await overlap(env, 'punch', id, start, start + 1)) return err('이 시간에 이미 근무 기록이 있습니다. 사장님께 문의하세요.', 409);
      if (warns.length && !b.confirm) return json({ needConfirm: true, warns });
      const r = await env.DB.prepare("INSERT INTO punch(staff_id,start,status,note,created,plan_start,plan_end,raw_start,confirmed) VALUES(?,?, 'open', ?, ?, ?, ?, ?, 0)")
        .bind(id, start, warns.join(' / ') || null, now, sch ? sch.start : null, sch ? sch.end : null, now).run();
      await log(env, r.meta.last_row_id, 'in', null, { start, raw: now });
      return json({ ok: true, at: start, raw: now, planEnd: sch ? sch.end : null });
    }

    // 퇴근: type = normal(나가기·정시) / early(조기퇴근) / extra(추가근무)
    if (p === '/punch/out' && m === 'POST') {
      const type = ['normal', 'early', 'extra'].includes(b.type) ? b.type : 'normal';
      let row = await env.DB.prepare("SELECT * FROM punch WHERE staff_id=? AND status='open'").bind(id).first();
      if (!row && type !== 'early') row = await lastExtendable(env, id, now);   // 예정 퇴근으로 자동 처리된 뒤 추가근무·나가기
      if (!row) return err(type === 'early' ? '근무 중인 기록이 없습니다. 이미 예정 퇴근 시각으로 기록되었을 수 있습니다.' : '출근 기록이 없습니다. 출근을 안 찍었다면 "누락 기록 추가 요청"을 해주세요.', 409);
      if (now - (row.raw_start || row.start) < MIN) return err('방금 출근했습니다. 잠시 후 다시 시도하세요.', 409);
      const g = checkGps(env, b); if (g) return err(g, 403);
      const pe = row.plan_end, warns = [];
      let end = now;
      if (type === 'normal') {
        if (pe) {
          end = pe;
          if (now < pe - 10 * MIN) warns.push(`예정 퇴근(${hm(pe)})보다 ${Math.round((pe - now) / MIN)}분 이릅니다. 일찍 가는 거라면 '조기퇴근'을 눌러주세요. 그래도 ${hm(pe)} 정시퇴근으로 기록할까요?`);
          if (now > pe + 10 * MIN) warns.push(`예정 퇴근(${hm(pe)})보다 ${Math.round((now - pe) / MIN)}분 늦었습니다. 더 일했다면 '추가근무'를 눌러주세요. 그래도 ${hm(pe)}로 기록할까요?`);
        }
      } else if (type === 'early') {
        if (pe && now >= pe) return err(`예정 퇴근(${hm(pe)})이 지났습니다. '나가기'를 누르세요.`, 409);
      } else {
        if (pe && now <= pe) return err(`아직 예정 퇴근(${hm(pe)}) 전입니다. 예정 시간이 지난 뒤 눌러주세요.`, 409);
      }
      if (end <= row.start) return err(`출근 기록(${hm(row.start)})보다 이른 시각으로는 퇴근할 수 없습니다.`, 409);
      const len = (end - row.start) / MIN;
      if (len > LONG_SHIFT_H * 60) warns.push(`이번 출퇴근시간이 ${fmtH(Math.round(len))}입니다. 맞나요?`);
      if (warns.length && !b.confirm) return json({ needConfirm: true, warns });
      const note = [row.note, ...(type === 'normal' ? warns : [])].filter(Boolean).join(' / ') || null;
      await env.DB.prepare("UPDATE punch SET end=?, status='done', end_type=?, raw_end=?, note=? WHERE id=?").bind(end, type, now, note, row.id).run();
      await log(env, row.id, 'out_' + type, { end: row.end }, { end, raw: now });
      return json({ ok: true, at: end, type, minutes: Math.round(len) });
    }

    // 내 급여: 현재까지(실시간) / 확정 명세서 목록 / 확정 명세서 하나
    if (p === '/my/pay') {
      const r = await payFixed(env, url.searchParams.get('month'), id);   // 확정된 달이면 확정 명세서 그대로
      if (r.error) return err(r.error);
      return json({ month: r.month, slip: r.staff[0] || null });
    }
    if (p === '/my/payslips') {
      const rows = (await env.DB.prepare('SELECT month, at, data FROM payslip WHERE staff_id=? ORDER BY month DESC').bind(id).all()).results;
      return json(rows.map(r => { let d = {}; try { d = JSON.parse(r.data); } catch (e) { } return { month: r.month, at: r.at, slip: d }; }));
    }

    // ----- 기록하기: 그 달의 내 예정(관리자 주간근무표) · 오늘 기록 저장 -----
    // 예정 = 관리자 주간근무표(템플릿)의 내 시간. 그날 주간근무표에 내 칸이 없으면 예정 스케줄(schedule)
    if (p === '/my/plans' && m === 'GET') {
      const mo = String(url.searchParams.get('month') || '');
      if (!/^\d{4}-\d{2}$/.test(mo)) return err('month 값이 필요합니다.');
      const [yy, mm] = mo.split('-').map(Number);
      const from = Date.parse(mo + '-01T00:00:00+09:00');
      const to = Date.parse(`${mm === 12 ? yy + 1 : yy}-${String(mm === 12 ? 1 : mm + 1).padStart(2, '0')}-01T00:00:00+09:00`);
      const ws = weekStart(from);
      const [mine, t] = await env.DB.batch([
        env.DB.prepare('SELECT start,end FROM schedule WHERE staff_id=? AND start<? AND end>? ORDER BY start').bind(id, to, from),
        env.DB.prepare("SELECT v FROM settings WHERE k='template'"),
      ]);
      const grid = parseTemplate(t.results[0]).grid || {}, tpl = [];
      for (let w = ws; w < to; w += 7 * DAY) for (let d = 0; d < 7; d++) {
        let s = -1;
        for (let q = 0; q <= 48; q++) {
          const hh = q >> 1, on = q < 48 && ((grid[d + '-' + hh] || []).includes(id) || (grid[d + '-' + hh + (q & 1 ? '.b' : '.5')] || []).includes(id));
          if (on && s < 0) s = q;
          if (!on && s >= 0) { const st = w + d * DAY + s * 30 * MIN; if (st >= from && st < to) tpl.push({ start: st, end: w + d * DAY + q * 30 * MIN, src: 'tpl' }); s = -1; }
        }
      }
      const tplDays = new Set(tpl.map(x => dayStart(x.start)));
      const plans = tpl.concat(mine.results.filter(r => !tplDays.has(dayStart(r.start))).map(r => ({ start: r.start, end: r.end, src: 'schedule' })));
      plans.sort((a, b) => a.start - b.start);
      const sb = (await env.DB.prepare('SELECT use_break, break_from FROM staff WHERE id=?').bind(id).first()) || {};
      return json({ month: mo, plans, today: dayStart(now), brkUse: useBrkAt(sb, now) });   // brkUse: 휴게 자동 적용 여부 (직원은 보기만)   // brkUse: 휴게 자동 적용 여부 (직원은 보기만)
    }
    // 직원이 기록·수정·삭제할 수 있는 날: 오늘부터 2일 전까지(3일, 예: 수요일이면 월요일까지), 단 같은 달 안에서만.
    // 예외: 다음 날 오전 9시까지는 전날 근무 (달이 바뀐 새벽에도). 관리자가 확인한 기록은 고칠 수 없음 (아래에서 따로 막음)
    const REC_DAYS = 3, REC_UNTIL_H = 9;
    const todayOnly = ts => { const d = dayStart(ts), t = dayStart(now);
      if (d > t) return false;
      const a = k(d), b2 = k(t);
      if (a.y === b2.y && a.mo === b2.mo && d > t - REC_DAYS * DAY) return true;
      return d === t - DAY && now < t + REC_UNTIL_H * HOUR; };
    const monthLocked = async ts => { const x = k(ts); return !!(await env.DB.prepare('SELECT 1 FROM payslip WHERE staff_id=? AND month=?').bind(id, `${x.y}-${String(x.mo).padStart(2, '0')}`).first()); };
    if (p === '/my/punch' && m === 'POST') {
      const s = num(b.start), e = num(b.end), pid = b.id ? +b.id : 0;
      const v = validRange(s, e); if (v) return err(v);
      if (!todayOnly(s)) return err('이 날은 기록할 수 없습니다. 직원은 같은 달 안에서 최근 3일(오늘 포함, 예: 수요일이면 월요일까지)만 기록·수정할 수 있습니다. 그 전 기록은 관리자에게 수정을 요청하세요.', 403);
      let before = null;
      if (pid) {
        before = await env.DB.prepare('SELECT * FROM punch WHERE id=? AND staff_id=?').bind(pid, id).first();
        if (!before) return err('본인 기록만 고칠 수 있습니다.', 403);
        if (!todayOnly(before.start)) return err('지난 기록은 고칠 수 없습니다. 관리자에게 수정을 요청하세요.', 403);
        if (before.confirmed !== 0) return err('관리자가 확인한 기록은 고칠 수 없습니다. 관리자에게 수정을 요청하세요.', 403);
      }
      if (await monthLocked(s)) return err('급여가 확정된 달이라 기록할 수 없습니다. 관리자에게 문의하세요.', 409);
      if (await overlap(env, 'punch', id, s, e, pid)) return err('본인의 다른 근무 기록과 시간이 겹칩니다.', 409);
      // 근무 종류: base(기본) · ot(추가) · edu(교육) · etc(기타 — 급여 탭에 '기타' 시급 종류가 있으면 그 시급, 없으면 표시만)
      const kd = ['base', 'ot', 'edu', 'etc'].includes(b.kind) ? b.kind : null;
      let ot = before ? (before.ot ? 1 : 0) : 0, tag = before ? before.tag || null : null;
      if (kd) {
        const keep = String(tag || '').split(',').filter(t => t && !/^(교육|행사|기타(:.*)?|w:c\d+)$/.test(t));   // 종류와 상관없는 표시(식사 등)는 그대로
        const etc = kd === 'etc' ? ((await wtypesOf(env)).find(t => t.n === '기타') ? 'w:' + (await wtypesOf(env)).find(t => t.n === '기타').k : '기타') : null;
        ot = kd === 'ot' ? 1 : 0;
        tag = keep.concat(kd === 'edu' ? ['교육'] : etc ? [etc] : []).join(',') || null;
      }
      if (pid) {
        await env.DB.prepare("UPDATE punch SET start=?,end=?,ot=?,tag=?,status='done',edited=1,confirmed=0 WHERE id=?").bind(s, e, ot, tag, pid).run();   // 직원이 고치면 다시 미확인
        await log(env, pid, 'staff_edit', before, { start: s, end: e, ot, tag });
      } else {
        const r = await env.DB.prepare("INSERT INTO punch(staff_id,start,end,ot,tag,status,edited,created,note,confirmed) VALUES(?,?,?,?,?,'done',0,?,'직원 기록',0)").bind(id, s, e, ot, tag, now).run();
        await log(env, r.meta.last_row_id, 'staff_add', null, { start: s, end: e, ot, tag });
      }
      return json({ ok: true });
    }
    if (p === '/my/punch/delete' && m === 'POST') {
      const before = await env.DB.prepare('SELECT * FROM punch WHERE id=? AND staff_id=?').bind(+b.id, id).first();
      if (!before) return err('본인 기록만 지울 수 있습니다.', 403);
      if (!todayOnly(before.start)) return err('지난 기록은 지울 수 없습니다. 관리자에게 수정을 요청하세요.', 403);
      if (before.confirmed !== 0) return err('관리자가 확인한 기록은 지울 수 없습니다. 관리자에게 수정을 요청하세요.', 403);
      if (await monthLocked(before.start)) return err('급여가 확정된 달이라 지울 수 없습니다.', 409);
      await env.DB.prepare('DELETE FROM punch WHERE id=?').bind(+b.id).run();
      await log(env, +b.id, 'staff_delete', before, null);
      return json({ ok: true });
    }

    if (p === '/request' && m === 'POST') {
      const s = num(b.start), e = num(b.end);
      const v = validRange(s, e); if (v) return err(v);
      if (e > now + 10 * MIN) return err('아직 지나지 않은 시간은 요청할 수 없습니다.');
      const pid = b.punch_id ? +b.punch_id : 0;
      if (pid) {
        const own = await env.DB.prepare('SELECT id FROM punch WHERE id=? AND staff_id=?').bind(pid, id).first();
        if (!own) return err('본인 기록만 수정 요청할 수 있습니다.', 403);
      }
      if (await overlap(env, 'punch', id, s, e, pid)) return err('본인의 다른 근무 기록과 시간이 겹칩니다. 시간을 확인해 주세요.', 409);
      const dup = await env.DB.prepare("SELECT id FROM edit_request WHERE staff_id=? AND status='pending' AND start<? AND end>?").bind(id, e, s).first();
      if (dup) return err('같은 시간대에 이미 보낸 요청이 있습니다.', 409);
      await env.DB.prepare('INSERT INTO edit_request(punch_id,staff_id,start,end,reason,created) VALUES(?,?,?,?,?,?)')
        .bind(pid || null, id, s, e, String(b.reason || '').slice(0, 200), now).run();
      return json({ ok: true });
    }
    return err('권한이 없습니다.', 403);
  }

  // ---------- 관리자 ----------
  if (p === '/admin/staff' && m === 'GET') {
    const st = (await env.DB.prepare('SELECT * FROM staff WHERE deleted=0 ORDER BY active DESC, id').all()).results;
    const ct = (await env.DB.prepare('SELECT * FROM contract ORDER BY month').all()).results;
    const ci = (await env.DB.prepare('SELECT staff_id, COUNT(*) c FROM contract_img GROUP BY staff_id').all()).results;
    st.forEach(s => { s.contract_n = (ci.find(x => x.staff_id === s.id) || {}).c || 0; });
    st.forEach(s => { s.contracts = ct.filter(c => c.staff_id === s.id).map(c => ({ month: c.month, min: c.weekly_min })); });
    return json(st);
  }
  // 종이 계약서 사진: 목록(사진 내용 제외) / 한 장 / 추가 / 삭제
  if (p === '/admin/contract/list' && m === 'GET') {
    const rows = (await env.DB.prepare('SELECT id, at FROM contract_img WHERE staff_id=? ORDER BY at, id').bind(+url.searchParams.get('staff_id')).all()).results;
    return json(rows);
  }
  if (p === '/admin/contract/img' && m === 'GET') {
    const r = await env.DB.prepare('SELECT id, data, at FROM contract_img WHERE id=?').bind(+url.searchParams.get('id')).first();
    return r ? json(r) : err('사진을 찾을 수 없습니다.', 404);
  }
  if (p === '/admin/contract/add' && m === 'POST') {
    const sid = +b.staff_id, d = String(b.data || '');
    if (!sid || !/^data:image\/(jpeg|png|webp);base64,/.test(d)) return err('사진 형식이 올바르지 않습니다.');
    if (d.length > 1500000) return err('사진이 너무 큽니다. 다시 찍어 올려 주세요.');
    if (!(await env.DB.prepare('SELECT id FROM staff WHERE id=?').bind(sid).first())) return err('직원을 찾을 수 없습니다.', 404);
    const n = (await env.DB.prepare('SELECT COUNT(*) c FROM contract_img WHERE staff_id=?').bind(sid).first()).c;
    if (n >= 10) return err('계약서 사진은 직원마다 10장까지 올릴 수 있습니다.');
    const r = await env.DB.prepare('INSERT INTO contract_img(staff_id,data,at) VALUES(?,?,?)').bind(sid, d, now).run();
    return json({ ok: true, id: r.meta.last_row_id, at: now });
  }
  if (p === '/admin/contract/delete' && m === 'POST') {
    await env.DB.prepare('DELETE FROM contract_img WHERE id=?').bind(+b.id).run();
    return json({ ok: true });
  }
  // 직원 삭제: 기록이 없으면 완전히 지우고, 출퇴근·급여 기록이 있으면 기록은 남기고 목록에서만 뺀다
  if (p === '/admin/staff/delete' && m === 'POST') {
    const sid = +b.id;
    const s = await env.DB.prepare('SELECT * FROM staff WHERE id=?').bind(sid).first();
    if (!s) return err('직원을 찾을 수 없습니다.', 404);
    const np = (await env.DB.prepare('SELECT COUNT(*) c FROM punch WHERE staff_id=?').bind(sid).first()).c;
    const ns = (await env.DB.prepare('SELECT COUNT(*) c FROM payslip WHERE staff_id=?').bind(sid).first()).c;
    const keep = np + ns > 0;
    // 근무표에서 이 직원 빼기
    const t = await env.DB.prepare("SELECT v FROM settings WHERE k='template'").first();
    const stmts = [];
    if (t && t.v) { try { const o = JSON.parse(t.v), g = o.grid || {};
      for (const k of Object.keys(g)) { g[k] = (g[k] || []).filter(x => x !== sid); if (!g[k].length) delete g[k]; }
      stmts.push(env.DB.prepare("UPDATE settings SET v=? WHERE k='template'").bind(JSON.stringify({ grid: g, updated: now }))); } catch (e) { } }
    stmts.push(env.DB.prepare("DELETE FROM edit_request WHERE staff_id=? AND status='pending'").bind(sid));
    if (keep) {
      stmts.push(env.DB.prepare('DELETE FROM schedule WHERE staff_id=? AND start>=?').bind(sid, now));   // 앞으로의 예정만 지움
      stmts.push(env.DB.prepare('UPDATE staff SET active=0, deleted=1, pin=? WHERE id=?').bind('del-' + sid + '-' + now, sid));
    } else {
      stmts.push(env.DB.prepare('DELETE FROM schedule WHERE staff_id=?').bind(sid));
      stmts.push(env.DB.prepare('DELETE FROM edit_request WHERE staff_id=?').bind(sid));
      stmts.push(env.DB.prepare('DELETE FROM contract_img WHERE staff_id=?').bind(sid));
      stmts.push(env.DB.prepare('DELETE FROM staff WHERE id=?').bind(sid));
    }
    await env.DB.batch(stmts);
    return json({ ok: true, kept: keep, punches: np });
  }
  if (p === '/admin/staff' && m === 'POST') {
    const name = String(b.name || '').trim(), pin = String(b.pin || '').trim();
    const wage = Math.round(+b.wage || 0);
    if (!name) return err('이름을 입력하세요.');
    if (!/^\d{4,6}$/.test(pin)) return err('PIN은 숫자 4~6자리입니다.');
    if (await adminPinOk(env, pin)) return err('관리자 PIN과 같은 번호는 쓸 수 없습니다.');
    if (wage < 1000) return err('시급을 확인하세요.');
    const dup = await env.DB.prepare('SELECT id FROM staff WHERE pin=? AND id!=?').bind(pin, +b.id || 0).first();
    if (dup) return err('다른 직원이 쓰는 PIN입니다.');
    const color = /^#[0-9a-fA-F]{6}$/.test(b.color || '') ? b.color : '#4f7cff';
    const active = b.active === false || b.active === 0 ? 0 : 1;
    const ub = b.use_break === false || b.use_break === 0 ? 0 : 1;
    const ph = String(b.phone == null ? '' : b.phone).replace(/[^\d+\- ]/g, '').trim().slice(0, 20), em = String(b.email == null ? '' : b.email).trim().slice(0, 80);   // 연락처 (비워도 됨)
    if (em && !/^\S+@\S+\.\S+$/.test(em)) return err('이메일 주소를 확인하세요.');
    if (b.id) await env.DB.prepare('UPDATE staff SET name=?,pin=?,wage=?,color=?,active=?,use_break=? WHERE id=?').bind(name, pin, wage, color, active, ub, +b.id).run();
    let sid = +b.id;
    if (!sid) sid = (await env.DB.prepare('INSERT INTO staff(name,pin,wage,color,active,use_break) VALUES(?,?,?,?,?,?)').bind(name, pin, wage, color, active, ub).run()).meta.last_row_id;
    if (b.phone !== undefined || b.email !== undefined) await env.DB.prepare('UPDATE staff SET phone=?,email=? WHERE id=?').bind(ph || null, em || null, sid).run();
    if (b.contract_date !== undefined) {                                    // 계약날짜 (비워도 됨)
      const cd = String(b.contract_date || '').trim();
      if (cd && !/^\d{4}-\d{2}-\d{2}$/.test(cd)) return err('계약날짜 형식을 확인하세요.');
      await env.DB.prepare('UPDATE staff SET contract_date=? WHERE id=?').bind(cd || null, sid).run();
    }
    if (b.ins !== undefined) {                                              // 4대보험 가입·금액
      const iv = cleanIns(b.ins); if (b.ins && iv == null) return err('보험료 금액을 확인하세요 (0원 이상).');
      await env.DB.prepare('UPDATE staff SET ins=? WHERE id=?').bind(iv, sid).run();
    }
    if (b.break_from !== undefined) {                                       // 휴게 적용 시작일 (비워도 됨)
      const bf = String(b.break_from || '').trim();
      if (bf && !/^\d{4}-\d{2}-\d{2}$/.test(bf)) return err('휴게 적용 시작일 형식을 확인하세요.');
      await env.DB.prepare('UPDATE staff SET break_from=? WHERE id=?').bind(bf || null, sid).run();
    }
    // 주 계약시간: 적용 월부터 (빈칸이면 그 달 기록 지움)
    if (b.contract && /^\d{4}-\d{2}$/.test(b.contract.month || '')) {
      const hrs = b.contract.hours;
      if (hrs === '' || hrs == null) await env.DB.prepare('DELETE FROM contract WHERE staff_id=? AND month=?').bind(sid, b.contract.month).run();
      else {
        const mins = Math.round(+hrs * 60);
        if (!(mins >= 0 && mins <= 52 * 60)) return err('주 계약시간을 확인하세요 (0~52시간).');
        await env.DB.prepare('INSERT INTO contract(staff_id,month,weekly_min) VALUES(?,?,?) ON CONFLICT(staff_id,month) DO UPDATE SET weekly_min=excluded.weekly_min').bind(sid, b.contract.month, mins).run();
      }
    }
    if (!active && b.id) {                                                 // 퇴사(재직 아님): 주간근무표 칸과 앞으로의 예정 스케줄을 지움
      await env.DB.prepare('DELETE FROM schedule WHERE staff_id=? AND start>=?').bind(sid, dayStart(now) + DAY).run();
      await pruneTemplate(env);
    }
    return json({ ok: true, id: sid });
  }

  if (p === '/admin/schedule' && m === 'POST') {
    const sid = +b.staff_id, s = num(b.start), e = num(b.end), myId = +b.id || 0;
    const v = validRange(s, e); if (v) return err(v);
    const warns = [];
    // 다른 알바와 겹치는 건 그대로 허용. 같은 사람이 겹치면 하나로 합침
    const same = (await env.DB.prepare('SELECT * FROM schedule WHERE staff_id=? AND id!=? AND start<? AND end>?').bind(sid, myId, e, s).all()).results;
    let ms = s, me = e;
    same.forEach(r => { ms = Math.min(ms, r.start); me = Math.max(me, r.end); });
    if (same.length) {
      const v2 = validRange(ms, me); if (v2) return err('같은 직원의 스케줄과 합치면 ' + v2);
      const nm = (await env.DB.prepare('SELECT name FROM staff WHERE id=?').bind(sid).first() || {}).name || '이 직원';
      warns.push(`${nm}은(는) 이미 ${same.map(r => hm(r.start) + '~' + hm(r.end)).join(', ')} 스케줄이 있어 겹칩니다. 저장하면 ${hm(ms)}~${hm(me)} 하나로 합쳐집니다.`);
    }
    if (outside(ms) || outside(me)) warns.push('영업시간 밖이 포함되어 있습니다.');
    const ws = weekStart(ms), skip = new Set([myId, ...same.map(r => r.id)]);
    const rows = (await env.DB.prepare('SELECT id,start,end FROM schedule WHERE staff_id=? AND start>=? AND start<?').bind(sid, ws, ws + 7 * DAY).all()).results.filter(r => !skip.has(r.id));
    rows.push({ start: ms, end: me });
    const sb = (await env.DB.prepare('SELECT use_break, break_from FROM staff WHERE id=?').bind(sid).first()) || {}, ub = sb.use_break;
    const total = rows.reduce((a, r) => { const mm = (r.end - r.start) / MIN; return a + mm - breakMin(mm, useBrkAt(sb, r.start)); }, 0);
    if (total >= WEEK_LIMIT_MIN) warns.push(`이 직원의 이번 주 스케줄이 ${ub === 0 ? '' : '근로시간 '}${fmtH(Math.round(total))}이 됩니다. 주 15시간 이상이면 주휴수당이 발생합니다.`);
    if (warns.length && !b.confirm) return json({ needConfirm: true, warns });
    const stmts = same.map(r => env.DB.prepare('DELETE FROM schedule WHERE id=?').bind(r.id));
    stmts.push(myId ? env.DB.prepare('UPDATE schedule SET staff_id=?,start=?,end=? WHERE id=?').bind(sid, ms, me, myId)
                    : env.DB.prepare('INSERT INTO schedule(staff_id,start,end) VALUES(?,?,?)').bind(sid, ms, me));
    await env.DB.batch(stmts);
    return json({ ok: true, merged: same.length });
  }
  if (p === '/admin/template' && m === 'GET') {
    await pruneTemplate(env);                                         // 퇴사한 직원 칸은 지우고 보여 줌
    return json(parseTemplate(await env.DB.prepare("SELECT v FROM settings WHERE k='template'").first()));
  }
  if (p === '/admin/template' && m === 'POST') {
    const grid = cleanGrid(b.grid);
    await env.DB.prepare("INSERT INTO settings(k,v) VALUES('template',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v")
      .bind(JSON.stringify({ grid, updated: now })).run();
    if (!b.apply) return json({ ok: true });
    // 근무표 → 선택한 주들의 예정 스케줄로 변환 (기존 예정 스케줄은 교체)
    const from = num(b.apply.from);
    if (!Number.isFinite(from)) return err('적용할 시작 주가 필요합니다.');
    const weeks = Math.min(12, Math.max(1, Math.round(+b.apply.weeks || 1)));
    const ws0 = weekStart(from);
    const ids = (await env.DB.prepare('SELECT id FROM staff WHERE active=1').all()).results.map(r => r.id);
    const stmts = []; let count = 0;
    for (let w = 0; w < weeks; w++) {
      const base = ws0 + w * 7 * DAY;
      stmts.push(env.DB.prepare('DELETE FROM schedule WHERE start>=? AND start<?').bind(base, base + 7 * DAY));
      for (let d = 0; d < 7; d++) for (const id of ids) {
        // 30분 단위: "요일-시" = 그 시간 전체(1시간), "요일-시.5" = 앞 30분만, "요일-시.b" = 뒤 30분만
        let s = -1;
        for (let q = 0; q <= 48; q++) {
          const hh = q >> 1, on = q < 48 && ((grid[d + '-' + hh] || []).includes(id) || (grid[d + '-' + hh + (q & 1 ? '.b' : '.5')] || []).includes(id));
          if (on && s < 0) s = q;
          if (!on && s >= 0) {
            stmts.push(env.DB.prepare('INSERT INTO schedule(staff_id,start,end) VALUES(?,?,?)').bind(id, base + d * DAY + s * 30 * MIN, base + d * DAY + q * 30 * MIN));
            count++; s = -1;
          }
        }
      }
    }
    await env.DB.batch(stmts);
    return json({ ok: true, from: ws0, weeks, count });
  }
  if (p === '/admin/schedule/delete' && m === 'POST') {
    await env.DB.prepare('DELETE FROM schedule WHERE id=?').bind(+b.id).run();
    return json({ ok: true });
  }
  if (p === '/admin/schedule/copy' && m === 'POST') {
    const from = num(b.from); if (!Number.isFinite(from)) return err('from 값이 필요합니다.');
    const rows = (await env.DB.prepare('SELECT * FROM schedule WHERE start>=? AND start<?').bind(from, from + 7 * DAY).all()).results;
    let copied = 0, skipped = 0;
    for (const r of rows) {
      const s = r.start + 7 * DAY, e = r.end + 7 * DAY;
      if (await overlap(env, 'schedule', r.staff_id, s, e)) { skipped++; continue; }
      await env.DB.prepare('INSERT INTO schedule(staff_id,start,end) VALUES(?,?,?)').bind(r.staff_id, s, e).run();
      copied++;
    }
    return json({ ok: true, copied, skipped });
  }

  // 직원의 기록에 적어 둔 휴게를 지움 → 직원 설정(휴게 사용/없음)을 따름
  if (p === '/admin/staff/clearbrk' && m === 'POST') {
    const r = await env.DB.prepare('UPDATE punch SET brk_min=NULL WHERE staff_id=? AND brk_min IS NOT NULL').bind(+b.id).run();
    return json({ ok: true });
  }
  // 직원별 쓸 수 있는 앱
  if (p === '/admin/staff/apps' && m === 'POST') {
    const list = (Array.isArray(b.apps) ? b.apps : []).filter(k => APP_KEYS.includes(k));
    await env.DB.prepare('UPDATE staff SET apps=? WHERE id=?').bind(list.join(','), +b.id).run();
    return json({ ok: true, apps: list });
  }
  // 관리자 비밀번호 힌트 (관리자만 보고 고침 — 비밀번호 자체는 Cloudflare 변수 ADMIN_PIN)
  if (p === '/admin/pinhint' && m === 'GET') return json({ hint: (await rawSet(env, 'admin_pin_hint')) || '' });
  if (p === '/admin/pinhint' && m === 'POST') {
    const hint = String(b.hint || '').trim().slice(0, 100);
    if (hint && (await adminPinOk(env, hint.replace(/\s/g, '')) || (env.ADMIN_PIN && hint.replace(/\s/g, '').includes(String(env.ADMIN_PIN))))) return err('힌트에 비밀번호를 그대로 적을 수 없습니다.');
    await env.DB.prepare("INSERT OR REPLACE INTO settings(k,v) VALUES('admin_pin_hint',?)").bind(hint).run();
    return json({ ok: true, hint });
  }
  // 관리자 비밀번호 바꾸기: 지금 비밀번호 확인 후 새 번호를 해시로 저장 (이미 로그인한 기기는 그대로)
  if (p === '/admin/pin' && m === 'POST') {
    const cur = String(b.cur || '').trim(), pin = String(b.pin || '').trim();
    if (!env.ADMIN_PIN) return err('Cloudflare 에 ADMIN_PIN 변수가 없어 바꿀 수 없습니다.');
    if (!(await adminPinOk(env, cur))) return err('지금 비밀번호가 맞지 않습니다.');
    if (!/^[0-9]{6,12}$/.test(pin)) return err('새 비밀번호는 숫자 6~12자리로 정하세요.');
    if (pin === cur) return err('지금 비밀번호와 다른 번호로 정하세요.');
    if (await env.DB.prepare('SELECT id FROM staff WHERE pin=? AND deleted=0').bind(pin).first()) return err('직원 비밀번호와 같은 번호는 쓸 수 없습니다.');
    const hint = await rawSet(env, 'admin_pin_hint');
    if (hint && hint.replace(/\s/g, '').includes(pin)) return err('힌트에 새 비밀번호가 들어 있습니다. 힌트를 먼저 바꾸세요.');
    await env.DB.prepare("INSERT OR REPLACE INTO settings(k,v) VALUES('admin_pin',?)").bind(JSON.stringify({ pin: await pinHash(pin), base: await pinHash(String(env.ADMIN_PIN)), at: Date.now() })).run();
    return json({ ok: true });
  }
  // 직원 출근하기 버튼 사용 여부
  // 전체 백업: 모든 표를 한 번에 (로그인 기기 목록은 빼고)
  // 연습 계획: 이름을 붙여 서버에 보관 (settings 에 plan:<이름> = 내용, planmeta:<이름> = 목록용 요약)
  if (p === '/admin/plans' && m === 'GET') {
    const rs = (await env.DB.prepare("SELECT k, v FROM settings WHERE k LIKE 'planmeta:%'").all()).results;
    return json(rs.map(r => { let o = {}; try { o = JSON.parse(r.v); } catch (e) { } return { name: r.k.slice(9), at: o.at || 0, staff: o.staff || 0 }; }));
  }
  if (p === '/admin/plan' && m === 'GET') {
    const name = String(url.searchParams.get('name') || '').trim().slice(0, 30);
    const r = await env.DB.prepare('SELECT v FROM settings WHERE k=?').bind('plan:' + name).first();
    if (!r) return err('저장된 계획을 찾지 못했습니다.', 404);
    return new Response(r.v, { headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
  }
  if (p === '/admin/plan' && m === 'POST') {
    const name = String(b.name || '').trim().slice(0, 30);
    if (!name || !b.data || typeof b.data !== 'object') return err('계획 이름과 내용이 필요합니다.');
    const v = JSON.stringify(b.data);
    if (v.length > 1900000) return err('계획이 너무 커서 저장할 수 없습니다. 안 쓰는 계획을 지워 주세요.');
    const at = Date.now(), staff = (b.data.staff || []).filter(s => s.active && !s.deleted).length;
    const up = "INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v";
    await env.DB.batch([env.DB.prepare(up).bind('plan:' + name, v), env.DB.prepare(up).bind('planmeta:' + name, JSON.stringify({ at, staff }))]);
    return json({ ok: true, at });
  }
  if (p === '/admin/plan/delete' && m === 'POST') {
    const name = String(b.name || '').trim().slice(0, 30);
    await env.DB.batch([env.DB.prepare('DELETE FROM settings WHERE k=?').bind('plan:' + name), env.DB.prepare('DELETE FROM settings WHERE k=?').bind('planmeta:' + name)]);
    return json({ ok: true });
  }
  if (p === '/admin/backup' && m === 'GET') return json(await dumpAll(env));   // 연습 계획·관리자 비밀번호는 백업에 넣지 않음 (백업 보기 중이면 그 백업 내용)
  // 백업: 구글 드라이브 '백업' 폴더 (목록 · 만들기 · 보기 · 불러오기 · 기기 파일 넣기). 만든 파일은 화면에서 기기 다운로드 폴더에도 저장
  if (p.startsWith('/backup/')) {
    if (env.PRACTICE) return err('연습 모드에서는 드라이브 백업을 쓸 수 없습니다.', 403);
    try {
      if (p === '/backup/list' && m === 'GET') {
        const j = await gas(env, 'list');
        return json({ keep: SNAP_KEEP, view: await rawSet(env, 'view_loaded'), folder: j.folder || '백업', list: (j.list || []).map(x => { let d = {}; try { d = JSON.parse(x.desc || '{}'); } catch (e) { } return { name: x.name, at: x.at, size: x.size, data_at: d.at || x.at, kind: d.kind || '', note: d.note || '', counts: d.counts || {} }; }) });
      }
      if (p === '/backup/make' && m === 'POST') {
        const data = await dumpAll(env), s = await saveSnap(env, data, { kind: 'make' });
        return json(Object.assign({ ok: true, data }, s));
      }
      if (p === '/backup/upload' && m === 'POST') {
        const d = b.data;
        if (!d || d.app !== 'oozy-work' || !Array.isArray(d.staff) || !Array.isArray(d.punch)) return err('우지커피 근무관리 백업 파일(.json)이 아닙니다.');
        const clean = { app: 'oozy-work', version: 1, at: +d.at || Date.now() };
        SNAP_TABLES.forEach(t => { clean[t] = Array.isArray(d[t]) ? (t === 'settings' ? d[t].filter(r => r && snapSetOk(r.k)) : d[t]) : []; });
        return json(Object.assign({ ok: true }, await saveSnap(env, clean, { kind: 'file', at: clean.at, note: String(b.file || '').slice(0, 80) })));
      }
      if (p === '/backup/view' && m === 'POST') {
        const name = String(b.name || ''), data = await loadSnap(env, name);
        if (!data) return err('백업을 찾지 못했습니다. 목록을 새로 불러오세요.', 404);
        await env.DB.batch(SNAP_TABLES.flatMap(t => [env.DB.prepare('DROP TABLE IF EXISTS v_' + t), env.DB.prepare(`CREATE TABLE v_${t} AS SELECT * FROM ${t} WHERE 0`)]));
        const st = await fillStmts(env, data, 'v_');
        if (st.length) await env.DB.batch(st);
        await env.DB.prepare("INSERT OR REPLACE INTO settings(k,v) VALUES('view_loaded',?)").bind(name).run();
        return json({ ok: true, name });
      }
      if (p === '/backup/restore' && m === 'POST') {
        const name = String(b.name || ''), data = await loadSnap(env, name);
        if (!data) return err('백업을 찾지 못했습니다. 목록을 새로 불러오세요.', 404);
        const cur = await dumpAll(env), saved = await saveSnap(env, cur, { kind: 'auto', keep: name, note: name + ' 불러오기 전 자료' });   // 지금 자료를 먼저 백업으로
        await env.DB.batch(await fillStmts(env, data, ''));
        return json({ ok: true, name, saved: saved.name, removed: saved.removed, data: cur });
      }
    } catch (e) { if (e && e.user) return err(e.message, 502); throw e; }
    return err('알 수 없는 백업 요청입니다.', 404);
  }
  const setOut = async () => ({ punchOn: await punchEnabled(env), otWage: await otWageOf(env), eduWage: await rawSet(env, 'edu_wage'), evtWage: await rawSet(env, 'evt_wage'), wtypes: await wtypesOf(env), baseWage: await baseWageOf(env), minWage: MIN_WAGE });   // eduWage·evtWage: '90%' 또는 '9500'
  if (p === '/admin/settings' && m === 'GET') return json(await setOut());
  if (p === '/admin/settings' && m === 'POST') {
    if (b.punchOn !== undefined) await env.DB.prepare("INSERT INTO settings(k,v) VALUES('punch_on',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(b.punchOn ? '1' : '0').run();
    if (b.baseWage !== undefined) {                     // 기본근무 시급: 저장하면 모든 직원 시급을 이 금액으로 맞춤
      const w = Math.round(+b.baseWage);
      if (!(w >= 1000)) return err('기본근무 시급을 확인하세요.');
      await env.DB.batch([env.DB.prepare("INSERT INTO settings(k,v) VALUES('base_wage',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(String(w)),
        env.DB.prepare('UPDATE staff SET wage=? WHERE deleted=0').bind(w)]);
    }
    if (b.otWage !== undefined) {                       // 추가근무 시급 (비우면 기본 시급과 같게)
      const w = b.otWage === '' || b.otWage == null ? null : Math.round(+b.otWage);
      if (w != null && !(w >= 1000)) return err('추가근무 시급을 확인하세요.');
      if (w == null) await env.DB.prepare("DELETE FROM settings WHERE k='ot_wage'").run();
      else await env.DB.prepare("INSERT INTO settings(k,v) VALUES('ot_wage',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(String(w)).run();
    }
    for (const [f, key, nm] of [['eduWage', 'edu_wage', '교육'], ['evtWage', 'evt_wage', '행사']]) {   // 교육·행사 시급: 금액(원) 또는 % (기본시급의 %), 비우면 기본 시급
      if (b[f] === undefined) continue;
      const w = cleanRate(b[f]);
      if (w == null) return err(nm + ' 시급을 확인하세요. 금액(1,000원 이상) 또는 90% 처럼 넣으세요.');
      if (w === '') await env.DB.prepare('DELETE FROM settings WHERE k=?').bind(key).run();
      else await env.DB.prepare('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind(key, w).run();
    }
    if (b.wtypes !== undefined) {                       // 이름 정한 시급 종류 [{k:'c1', n:'기타', v:'80%'}]
      const list = [], seen = new Set();
      for (const t of (Array.isArray(b.wtypes) ? b.wtypes : []).slice(0, 10)) {
        const k = String(t && t.k || ''), n = String(t && t.n || '').trim().slice(0, 10), v = cleanRate(t && t.v);
        if (!/^c\d{1,3}$/.test(k) || seen.has(k)) return err('시급 종류를 확인하세요.');
        if (!n) return err('시급 종류의 이름을 넣으세요.');
        if (/^(기본|추가|교육|행사)$/.test(n)) return err(`'${n}'은(는) 이미 있는 시급 이름입니다. 다른 이름을 쓰세요.`);
        if (v == null) return err(`${n} 시급을 확인하세요. 금액(1,000원 이상) 또는 80% 처럼 넣으세요.`);
        seen.add(k); list.push({ k, n, v });
      }
      await env.DB.prepare("INSERT INTO settings(k,v) VALUES('wtypes',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(JSON.stringify(list)).run();
    }
    return json(Object.assign({ ok: true }, await setOut()));
  }
  if (p === '/admin/punches' && m === 'GET') {
    const from = +url.searchParams.get('from'), to = +url.searchParams.get('to');
    const rows = (await env.DB.prepare(`SELECT p.*, s.name FROM punch p JOIN staff s ON s.id=p.staff_id
      WHERE (p.start<? AND COALESCE(p.end,?)>?) OR p.status IN ('missing','open') ORDER BY p.start DESC`).bind(to, now, from).all()).results;
    return json(rows);
  }
  if (p === '/admin/punch' && m === 'POST') {
    const sid = +b.staff_id, s = num(b.start), e = num(b.end);
    const bm = b.brk_min === '' || b.brk_min == null ? null : Math.max(0, Math.round(+b.brk_min) || 0);   // 휴게(분)
    const ot = b.ot ? 1 : 0;                                                                             // 추가근무 체크
    const tag = String(b.tag || '').split(',').map(x => x.trim()).filter(x => /^(교육|행사|식사|기타(:.{0,30})?|w:c\d{1,3})$/.test(x)).join(',') || null;   // 근무 구분 (표시용)
    const v = validRange(s, e); if (v) return err(v);
    if (bm != null && bm >= (e - s) / MIN) return err('휴게시간이 출퇴근시간보다 깁니다.');
    if (await overlap(env, 'punch', sid, s, e, +b.id || 0)) return err('이 직원의 다른 근무 기록과 시간이 겹칩니다.', 409);
    if (b.id) {
      const before = await env.DB.prepare('SELECT * FROM punch WHERE id=?').bind(+b.id).first();
      await env.DB.prepare("UPDATE punch SET staff_id=?,start=?,end=?,brk_min=?,ot=?,tag=?,status='done',edited=1,confirmed=1 WHERE id=?").bind(sid, s, e, bm, ot, tag, +b.id).run();
      await log(env, +b.id, 'admin_edit', before, { staff_id: sid, start: s, end: e, brk_min: bm, ot, tag });
    } else {
      const r = await env.DB.prepare("INSERT INTO punch(staff_id,start,end,brk_min,ot,tag,status,edited,created,note,confirmed) VALUES(?,?,?,?,?,?,'done',1,?, '관리자 추가',1)").bind(sid, s, e, bm, ot, tag, now).run();
      await log(env, r.meta.last_row_id, 'admin_add', null, { staff_id: sid, start: s, end: e, brk_min: bm, ot, tag });
    }
    return json({ ok: true });
  }
  if (p === '/admin/punch/confirm' && m === 'POST') {       // 근무 확인 체크: ids(여러 개) 또는 id, on=true/false
    const ids = (Array.isArray(b.ids) ? b.ids : [b.id]).map(Number).filter(n => n > 0).slice(0, 200);
    if (!ids.length) return err('잘못된 요청입니다.');
    const on = b.on ? 1 : 0;
    await env.DB.batch(ids.map(i => env.DB.prepare("UPDATE punch SET confirmed=? WHERE id=? AND status='done'").bind(on, i)));
    for (const i of ids) await log(env, i, on ? 'admin_confirm' : 'admin_unconfirm', null, { confirmed: on });
    return json({ ok: true, n: ids.length, on });
  }
  if (p === '/admin/punch/memo' && m === 'POST') {          // 관리자 기록(메모)
    const memo = String(b.memo || '').trim().slice(0, 300);
    await env.DB.prepare('UPDATE punch SET memo=? WHERE id=?').bind(memo || null, +b.id).run();
    return json({ ok: true, memo });
  }
  if (p === '/admin/punch/delete' && m === 'POST') {
    const before = await env.DB.prepare('SELECT * FROM punch WHERE id=?').bind(+b.id).first();
    await env.DB.prepare('DELETE FROM punch WHERE id=?').bind(+b.id).run();
    await log(env, +b.id, 'admin_delete', before, null);
    return json({ ok: true });
  }

  if (p === '/admin/requests' && m === 'GET') {
    const rows = (await env.DB.prepare(`SELECT r.*, s.name, p.start AS old_start, p.end AS old_end FROM edit_request r
      JOIN staff s ON s.id=r.staff_id LEFT JOIN punch p ON p.id=r.punch_id WHERE r.status='pending' ORDER BY r.created`).all()).results;
    return json(rows);
  }
  if (p === '/admin/requests/resolve' && m === 'POST') {
    const r = await env.DB.prepare("SELECT * FROM edit_request WHERE id=? AND status='pending'").bind(+b.id).first();
    if (!r) return err('이미 처리된 요청입니다.');
    if (b.approve) {
      if (await overlap(env, 'punch', r.staff_id, r.start, r.end, r.punch_id || 0)) return err('승인하면 다른 기록과 겹칩니다. 기록 탭에서 직접 수정하세요.', 409);
      if (r.punch_id) {
        const before = await env.DB.prepare('SELECT * FROM punch WHERE id=?').bind(r.punch_id).first();
        await env.DB.prepare("UPDATE punch SET start=?,end=?,status='done',edited=1,confirmed=1 WHERE id=?").bind(r.start, r.end, r.punch_id).run();
        await log(env, r.punch_id, 'request_approve', before, { start: r.start, end: r.end, reason: r.reason });
      } else {
        const ins = await env.DB.prepare("INSERT INTO punch(staff_id,start,end,status,edited,created,note,confirmed) VALUES(?,?,?,'done',1,?,?,1)")
          .bind(r.staff_id, r.start, r.end, now, '요청 승인: ' + (r.reason || '')).run();
        await log(env, ins.meta.last_row_id, 'request_add', null, { start: r.start, end: r.end, reason: r.reason });
      }
    }
    await env.DB.prepare('UPDATE edit_request SET status=? WHERE id=?').bind(b.approve ? 'approved' : 'rejected', r.id).run();
    return json({ ok: true });
  }

  // 공제(보험료): 달마다 직원별로 저장. 모두 비우면 지움. 확정한 달은 '다시 확정'을 눌러야 명세서에 반영됨
  if (p === '/admin/deduct' && m === 'POST') {
    const month = String(b.month || '').trim(), sid = +b.staff_id;
    if (!/^\d{4}-\d{2}$/.test(month) || !sid) return err('잘못된 요청입니다.');
    const d = {};
    for (const k of ['pension', 'health', 'ltc', 'employ', 'accident']) {
      const v = (b.ded || {})[k];
      if (v === '' || v == null) { d[k] = null; continue; }
      const n = Math.round(+v);
      if (!(n >= 0 && n <= 1e8)) return err('공제 금액을 확인하세요 (0원 이상).');
      d[k] = n;
    }
    const key = 'ded:' + month + ':' + sid;
    if (Object.values(d).every(v => v == null)) await env.DB.prepare('DELETE FROM settings WHERE k=?').bind(key).run();
    else await env.DB.prepare('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind(key, JSON.stringify(d)).run();
    return json({ ok: true, ded: d });
  }
  if (p === '/admin/pay' && m === 'GET') {
    const r = await payFixed(env, url.searchParams.get('month'));      // 확정된 직원은 확정 때 저장한 금액 그대로, 나머지는 현재 기록으로 계산
    if (r.error) return err(r.error);
    r.staff.forEach(s => { if (!s.confirmedAt) s.confirmedAt = null; });
    return json(r);
  }
  // 급여 확정: 그 달 명세서를 그대로 저장 → 알바가 '확정급여'에서 봄
  if (p === '/admin/pay/confirm' && m === 'POST') {
    const r = await computePay(env, b.month);
    if (r.error) return err(r.error);
    const list = r.staff.filter(s => s.shifts.length);
    if (!list.length) return err('이 달에 근무 기록이 있는 직원이 없습니다.');
    await env.DB.batch(list.map(s => env.DB.prepare('INSERT INTO payslip(staff_id,month,data,at) VALUES(?,?,?,?) ON CONFLICT(staff_id,month) DO UPDATE SET data=excluded.data, at=excluded.at')
      .bind(s.id, r.month, JSON.stringify(s), now)));
    return json({ ok: true, count: list.length, month: r.month });
  }
  if (p === '/admin/pay/unconfirm' && m === 'POST') {
    await env.DB.prepare('DELETE FROM payslip WHERE month=?').bind(String(b.month || '')).run();
    return json({ ok: true });
  }

  return err('알 수 없는 요청입니다.', 404);
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    try { return await route(req, env); }
    catch (e) { return err('서버 오류: ' + (e && e.message || e), 500); }
  },
};
