// 반 공통 과제 · 반 공지 (server.js에서 사용)
// - 반은 '학과|학년|반' (예: 스마트소프트웨어학과|1|A) 으로 구분합니다.
// - 읽기는 누구나, 추가·수정·삭제는 그 반의 관리자 코드를 아는 사람만 할 수 있습니다.
// - 관리자 코드는 data/admin-codes.json 에 반마다 적습니다. (data 폴더는 웹으로 열 수 없고, 이 파일은 GitHub에 올리지 않음)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CODES_FILE = path.join(__dirname, '..', 'data', 'admin-codes.json');
const GRADES = new Set(['1', '2', '3', '심화']);
const MAX_WRONG = 8; // 10분 동안 틀린 코드 입력 허용 횟수 (IP별)
const WRONG_WINDOW_MS = 10 * 60 * 1000;

function createClassStore(db, { departments, readBody, sendJSON }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS class_assignments (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      class_key   TEXT    NOT NULL,              -- 학과|학년|반
      title       TEXT    NOT NULL,
      due_date    TEXT    NOT NULL,              -- YYYY-MM-DD
      created_at  TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at  TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
    );
    CREATE INDEX IF NOT EXISTS idx_class_assignments ON class_assignments (class_key, due_date);
    CREATE TABLE IF NOT EXISTS class_notices (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      class_key   TEXT    NOT NULL,
      text        TEXT    NOT NULL,
      created_at  TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
    );
    CREATE INDEX IF NOT EXISTS idx_class_notices ON class_notices (class_key, id DESC);
  `);

  // 기존 DB의 과제 행에도 빈 상세 필드를 부여합니다.
  db.exec('BEGIN IMMEDIATE');
  try {
    const columns = db.prepare('PRAGMA table_info(class_assignments)').all();
    for (const field of ['subject', 'description']) {
      if (!columns.some(column => column.name === field)) db.exec("ALTER TABLE class_assignments ADD COLUMN " + field + " TEXT NOT NULL DEFAULT ''");
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  const q = {
    listAssignments: db.prepare('SELECT id, title, subject, description, due_date AS dueDate, created_at AS createdAt FROM class_assignments WHERE class_key = ? AND due_date >= ? ORDER BY due_date, id'),
    getAssignment: db.prepare('SELECT id, class_key AS classKey FROM class_assignments WHERE id = ?'),
    addAssignment: db.prepare('INSERT INTO class_assignments (class_key, title, due_date, subject, description) VALUES (?, ?, ?, ?, ?)'),
    updateAssignment: db.prepare("UPDATE class_assignments SET title = ?, due_date = ?, subject = COALESCE(?, subject), description = COALESCE(?, description), updated_at = datetime('now', 'localtime') WHERE id = ?"),
    deleteAssignment: db.prepare('DELETE FROM class_assignments WHERE id = ?'),
    purgeOld: db.prepare('DELETE FROM class_assignments WHERE due_date < ?'),
    listNotices: db.prepare('SELECT id, text, created_at AS createdAt FROM class_notices WHERE class_key = ? ORDER BY id DESC LIMIT 5'),
    getNotice: db.prepare('SELECT id, class_key AS classKey FROM class_notices WHERE id = ?'),
    addNotice: db.prepare('INSERT INTO class_notices (class_key, text) VALUES (?, ?)'),
    deleteNotice: db.prepare('DELETE FROM class_notices WHERE id = ?')
  };

  const todayKST = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });

  // 반 키 만들기 + 값 확인
  function classKeyOf(dept, grade, cls) {
    dept = String(dept || '').trim();
    grade = String(grade || '').trim();
    cls = String(cls || '').trim();
    if (!departments.has(dept) || !GRADES.has(grade) || !/^[0-9A-Za-z가-힣]{1,10}$/.test(cls)) return null;
    return `${dept}|${grade}|${cls}`;
  }

  // 관리자 코드 파일 (서버를 끄지 않고 고쳐도 바로 반영되도록 매번 읽음)
  function readCodes() {
    try {
      return JSON.parse(fs.readFileSync(CODES_FILE, 'utf8'));
    } catch {
      return {};
    }
  }
  const codeFor = (classKey) => String(readCodes()[classKey] || '').trim();

  function sameCode(a, b) {
    const x = Buffer.from(String(a));
    const y = Buffer.from(String(b));
    return x.length === y.length && crypto.timingSafeEqual(x, y);
  }

  // 틀린 코드 반복 입력 막기
  const wrong = new Map(); // ip → [시각...]
  const clientIp = (req) => String(req.headers['cf-connecting-ip'] || req.socket.remoteAddress || '');
  function tooManyWrong(req) {
    const now = Date.now();
    const list = (wrong.get(clientIp(req)) || []).filter((t) => now - t < WRONG_WINDOW_MS);
    wrong.set(clientIp(req), list);
    return list.length >= MAX_WRONG;
  }
  const noteWrong = (req) => wrong.set(clientIp(req), [...(wrong.get(clientIp(req)) || []), Date.now()]);

  // 관리자 확인: 성공하면 null, 실패하면 보낼 오류 응답
  function checkAdmin(req, classKey) {
    if (tooManyWrong(req)) return [429, { error: '코드를 너무 많이 틀렸어요. 10분 뒤에 다시 시도해 주세요.' }];
    const expected = codeFor(classKey);
    if (!expected) return [403, { error: '이 반은 관리자 코드가 설정되지 않았어요.' }];
    const given = String(req.headers['x-admin-code'] || '').trim();
    if (!given || !sameCode(given, expected)) {
      noteWrong(req);
      return [403, { error: '관리자 코드가 맞지 않아요.' }];
    }
    return null;
  }

  const cleanText = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const validDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(new Date(`${d}T00:00:00`).getTime());

  async function readJSON(req) {
    try {
      return JSON.parse(await readBody(req));
    } catch {
      return null;
    }
  }

  // ---------- API ----------
  // GET    /api/class?dept=&grade=&class=          → { assignments, notices, adminConfigured }
  // POST   /api/class/verify      { dept, grade, class }            (헤더 x-admin-code)
  // POST   /api/class/assignments { dept, grade, class, title, dueDate }
  // PUT    /api/class/assignments/:id { title, dueDate }
  // DELETE /api/class/assignments/:id
  // POST   /api/class/notices     { dept, grade, class, text }
  // DELETE /api/class/notices/:id
  async function handle(req, res, pathname) {
    const url = new URL(req.url, 'http://localhost');

    if (req.method === 'GET' && pathname === '/api/class') {
      const classKey = classKeyOf(url.searchParams.get('dept'), url.searchParams.get('grade'), url.searchParams.get('class'));
      if (!classKey) return sendJSON(res, 400, { error: '반 정보가 올바르지 않아요.' });
      const today = todayKST();
      q.purgeOld.run(new Date(Date.now() - 7 * 86400000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }));
      return sendJSON(res, 200, {
        classKey,
        adminConfigured: Boolean(codeFor(classKey)),
        assignments: q.listAssignments.all(classKey, today),
        notices: q.listNotices.all(classKey)
      });
    }

    if (req.method === 'POST' && pathname === '/api/class/verify') {
      const body = await readJSON(req);
      const classKey = body && classKeyOf(body.dept, body.grade, body.class);
      if (!classKey) return sendJSON(res, 400, { error: '반 정보가 올바르지 않아요.' });
      const fail = checkAdmin(req, classKey);
      return fail ? sendJSON(res, ...fail) : sendJSON(res, 200, { ok: true, classKey });
    }

    if (req.method === 'POST' && pathname === '/api/class/assignments') {
      const body = await readJSON(req);
      const classKey = body && classKeyOf(body.dept, body.grade, body.class);
      if (!classKey) return sendJSON(res, 400, { error: '반 정보가 올바르지 않아요.' });
      const fail = checkAdmin(req, classKey);
      if (fail) return sendJSON(res, ...fail);
      const title = cleanText(body.title, 80);
      const dueDate = String(body.dueDate || '');
      if (!title) return sendJSON(res, 400, { error: '과제 이름을 입력해 주세요.' });
      if (!validDate(dueDate) || dueDate < todayKST()) return sendJSON(res, 400, { error: '마감일은 오늘 이후 날짜여야 해요.' });
      q.addAssignment.run(classKey, title, dueDate, cleanText(body.subject, 80), String(body.description ?? '').trim().slice(0, 1500));
      return sendJSON(res, 200, { ok: true });
    }

    const assignMatch = pathname.match(/^\/api\/class\/assignments\/(\d+)$/);
    if (assignMatch && (req.method === 'PUT' || req.method === 'DELETE')) {
      const row = q.getAssignment.get(Number(assignMatch[1]));
      if (!row) return sendJSON(res, 404, { error: '이미 삭제된 과제예요.' });
      const fail = checkAdmin(req, row.classKey);
      if (fail) return sendJSON(res, ...fail);
      if (req.method === 'DELETE') {
        q.deleteAssignment.run(row.id);
        return sendJSON(res, 200, { ok: true });
      }
      const body = (await readJSON(req)) || {};
      const title = cleanText(body.title, 80);
      const dueDate = String(body.dueDate || '');
      if (!title) return sendJSON(res, 400, { error: '과제 이름을 입력해 주세요.' });
      if (!validDate(dueDate) || dueDate < todayKST()) return sendJSON(res, 400, { error: '마감일은 오늘 이후 날짜여야 해요.' });
      q.updateAssignment.run(title, dueDate, body.subject == null ? null : cleanText(body.subject, 80), body.description == null ? null : String(body.description).trim().slice(0, 1500), row.id);
      return sendJSON(res, 200, { ok: true });
    }

    if (req.method === 'POST' && pathname === '/api/class/notices') {
      const body = await readJSON(req);
      const classKey = body && classKeyOf(body.dept, body.grade, body.class);
      if (!classKey) return sendJSON(res, 400, { error: '반 정보가 올바르지 않아요.' });
      const fail = checkAdmin(req, classKey);
      if (fail) return sendJSON(res, ...fail);
      const text = cleanText(body.text, 120);
      if (!text) return sendJSON(res, 400, { error: '공지 내용을 입력해 주세요.' });
      q.addNotice.run(classKey, text);
      return sendJSON(res, 200, { ok: true });
    }

    const noticeMatch = pathname.match(/^\/api\/class\/notices\/(\d+)$/);
    if (noticeMatch && req.method === 'DELETE') {
      const row = q.getNotice.get(Number(noticeMatch[1]));
      if (!row) return sendJSON(res, 404, { error: '이미 삭제된 공지예요.' });
      const fail = checkAdmin(req, row.classKey);
      if (fail) return sendJSON(res, ...fail);
      q.deleteNotice.run(row.id);
      return sendJSON(res, 200, { ok: true });
    }

    return false; // 이 모듈이 처리하지 않는 주소
  }

  return { handle };
}

module.exports = { createClassStore };
