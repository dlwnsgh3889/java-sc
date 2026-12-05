// 캠퍼스 라이프 어시스턴트 서버
// - 사이트 파일(html/css/js)을 그대로 보여주고
// - 교수님 랭킹(별점·한줄 의견)을 SQLite 데이터베이스(data/campus.db)에 저장해 모든 사용자가 공유합니다.
// - 교수님 명단은 data/professors.json 에서 관리하며, 서버를 켤 때 DB에 반영됩니다.
// 실행: node server.js  →  http://localhost:3000
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { DatabaseSync } = require('node:sqlite');
const { getNotices } = require('./server/notices'); // 학교·학과 공지 자동 수집
const { summarizeNotice, aiStatus } = require('./server/ai'); // 공지 AI 요약 (.env의 Gemini API 키 사용)
const { createClassStore } = require('./server/class'); // 반 공통 과제·반 공지 (반별 관리자 코드)

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0'; // 같은 와이파이의 다른 사람도 접속 가능
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public'); // 브라우저에 보여줄 파일은 이 폴더 안에만 둡니다.
const DB_FILE = path.join(ROOT, 'data', 'campus.db');
const PROFESSOR_LIST_FILE = path.join(ROOT, 'data', 'professors.json');
const START_PAGE = '/index.html';
const REVIEWS_PER_DEPT = 100; // 화면에 보내는 학과별 최근 의견 수

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// ---------- SQLite 데이터베이스 ----------
const db = new DatabaseSync(DB_FILE);
db.exec(`
  CREATE TABLE IF NOT EXISTS professors (
    dept        TEXT    NOT NULL,              -- 학과
    id          TEXT    NOT NULL,              -- 교수님 id (예: sw1, custom-이승익)
    name        TEXT    NOT NULL,              -- 이름 (예: 이승익 교수님)
    subject     TEXT    NOT NULL DEFAULT '',   -- 관심분야/담당과목
    star_total  INTEGER NOT NULL DEFAULT 0,    -- 받은 별점 합계
    votes       INTEGER NOT NULL DEFAULT 0,    -- 평가 수
    PRIMARY KEY (dept, id)
  );
  CREATE TABLE IF NOT EXISTS reviews (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    dept        TEXT    NOT NULL,
    prof_id     TEXT    NOT NULL,
    prof_name   TEXT    NOT NULL,
    subject     TEXT    NOT NULL DEFAULT '',
    star        INTEGER NOT NULL CHECK (star BETWEEN 1 AND 5),
    comment     TEXT    NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
  );
  CREATE INDEX IF NOT EXISTS idx_reviews_dept ON reviews (dept, id DESC);
`);
// 예전 DB에는 해시태그 칸이 없으므로 없을 때만 추가 (쉼표로 구분해 저장, 예: '꿀강,질문환영')
if (!db.prepare('PRAGMA table_info(reviews)').all().some((c) => c.name === 'tags')) {
  db.exec("ALTER TABLE reviews ADD COLUMN tags TEXT NOT NULL DEFAULT ''");
}

// 평가 기록 (조작 방지): 같은 기기는 교수님 한 명당 하루 1번만 평가할 수 있음
// device = 브라우저가 처음 접속할 때 만든 무작위 번호 (학번·이름·IP는 저장하지 않음)
db.exec(`
  CREATE TABLE IF NOT EXISTS vote_log (
    device TEXT NOT NULL,
    dept TEXT NOT NULL,
    prof_id TEXT NOT NULL,
    day TEXT NOT NULL,
    PRIMARY KEY (device, dept, prof_id, day)
  );
`);

// 평가할 때 고를 수 있는 해시태그 (화면의 feedback.js 목록과 같아야 함)
const PROF_TAGS = ['꿀강', '설명맛집', '질문환영', '열정가득', '학점잘줌', '과제폭탄', '팀플많음', '출석체크빡셈', '시험어려움', 'PPT그대로'];

// professors.json 명단을 DB에 반영 (새 교수님 추가, 이름·분야 수정 / 기존 평가는 유지)
function syncProfessorList() {
  const list = JSON.parse(fs.readFileSync(PROFESSOR_LIST_FILE, 'utf8'));
  const upsert = db.prepare(`
    INSERT INTO professors (dept, id, name, subject) VALUES (?, ?, ?, ?)
    ON CONFLICT (dept, id) DO UPDATE SET name = excluded.name, subject = excluded.subject
  `);
  db.exec('BEGIN');
  try {
    Object.entries(list).forEach(([dept, { professors }]) => {
      professors.forEach((p) => upsert.run(dept, p.id, p.name, p.subject || ''));
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return Object.keys(list);
}

const DEPARTMENTS = new Set(syncProfessorList());
const classStore = createClassStore(db, { departments: DEPARTMENTS, readBody, sendJSON });

const selectProfessors = db.prepare('SELECT id, name, subject, star_total, votes FROM professors WHERE dept = ? ORDER BY rowid');
const selectReviews = db.prepare(
  'SELECT prof_name, subject, star, comment, tags, created_at FROM reviews WHERE dept = ? ORDER BY id DESC LIMIT ?'
);
const selectTagRows = db.prepare("SELECT prof_id, tags FROM reviews WHERE dept = ? AND tags != ''");

// 교수님별 해시태그 개수 모으기 → { profId: { 꿀강: 3, 질문환영: 1 } }
function countTags(dept) {
  const result = {};
  selectTagRows.all(dept).forEach(({ prof_id, tags }) => {
    const counts = (result[prof_id] = result[prof_id] || {});
    tags.split(',').filter(Boolean).forEach((tag) => {
      counts[tag] = (counts[tag] || 0) + 1;
    });
  });
  return result;
}

// 학과 하나의 랭킹 데이터 (화면에서 쓰는 형태로 변환)
function getDeptStore(dept) {
  const tagCounts = countTags(dept);
  return {
    professors: selectProfessors.all(dept).map((p) => ({
      id: p.id,
      name: p.name,
      subject: p.subject,
      rating: p.votes ? Math.round((p.star_total / p.votes) * 10) / 10 : 0,
      votes: p.votes,
      tags: tagCounts[p.id] || {}
    })),
    reviews: selectReviews.all(dept, REVIEWS_PER_DEPT).map((r) => ({
      profName: r.prof_name,
      subject: r.subject,
      star: r.star,
      comment: r.comment,
      tags: r.tags ? r.tags.split(',') : [],
      createdAt: r.created_at
    }))
  };
}

function getAllStores() {
  const result = {};
  DEPARTMENTS.forEach((dept) => {
    result[dept] = getDeptStore(dept);
  });
  return result;
}

const findProfessor = db.prepare('SELECT id, name, subject FROM professors WHERE dept = ? AND id = ?');
const insertProfessor = db.prepare('INSERT INTO professors (dept, id, name, subject) VALUES (?, ?, ?, ?)');
const addVote = db.prepare('UPDATE professors SET star_total = star_total + ?, votes = votes + 1 WHERE dept = ? AND id = ?');
const insertReview = db.prepare(
  'INSERT INTO reviews (dept, prof_id, prof_name, subject, star, comment, tags) VALUES (?, ?, ?, ?, ?, ?, ?)'
);

// 평가 1건 저장 (교수님 별점 갱신 + 의견 추가를 한 번에 처리)
function saveRating({ dept, profId, profName, subject, star, comment, tags = [] }) {
  db.exec('BEGIN');
  try {
    let prof = findProfessor.get(dept, profId);
    if (!prof) {
      // 시간표에서 직접 추가한 교수님(custom-이름)은 처음 평가될 때 명단에 등록
      insertProfessor.run(dept, profId, profName, subject);
      prof = { id: profId, name: profName, subject };
    }
    addVote.run(star, dept, profId);
    insertReview.run(dept, profId, prof.name, subject || prof.subject, star, comment, tags.join(','));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// ---------- 응답 도우미 ----------
function sendJSON(res, status, body) {
  res.writeHead(status, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 10_000) {
        reject(new Error('요청이 너무 큽니다.'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

const cleanText = (value, maxLength) => String(value ?? '').trim().slice(0, maxLength);

// ---------- 평가 조작·도배 방지 ----------
// 1) 같은 기기: 교수님 한 명당 하루 1번
// 2) 같은 IP: 1분에 5번, 하루에 같은 교수님 10번까지 (학교 와이파이처럼 여럿이 IP를 같이 쓰는 경우를 고려해 넉넉하게)
// 3) 금칙어가 들어간 의견은 저장하지 않음
const todayKey = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }); // 예: 2026-12-05
const hasVotedToday = db.prepare('SELECT 1 FROM vote_log WHERE device = ? AND dept = ? AND prof_id = ? AND day = ?');
const insertVote = db.prepare('INSERT OR IGNORE INTO vote_log (device, dept, prof_id, day) VALUES (?, ?, ?, ?)');
db.prepare('DELETE FROM vote_log WHERE day < ?').run(new Date(Date.now() - 7 * 86400000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })); // 일주일 지난 기록 정리

const RATE_PER_MINUTE = 5;
const RATE_SAME_PROF_PER_DAY = 10;
const ipMinute = new Map(); // ip → [시각들]
const ipProfDay = new Map(); // ip|학과|교수|날짜 → 횟수 (서버를 끄면 초기화)

function clientIp(req) {
  // cloudflared 등으로 외부 공개할 때는 실제 접속자 IP가 이 헤더로 옴
  const forwarded = req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0];
  return String(forwarded || req.socket.remoteAddress || '').trim();
}

function checkIpLimit(ip, dept, profId) {
  const now = Date.now();
  const recent = (ipMinute.get(ip) || []).filter((t) => now - t < 60_000);
  if (recent.length >= RATE_PER_MINUTE) return '평가를 너무 빠르게 보내고 있어요. 1분 뒤에 다시 시도해 주세요.';
  const key = `${ip}|${dept}|${profId}|${todayKey()}`;
  if ((ipProfDay.get(key) || 0) >= RATE_SAME_PROF_PER_DAY) return '오늘 이 네트워크에서 이 교수님 평가가 너무 많아요. 내일 다시 시도해 주세요.';
  return '';
}

function recordIp(ip, dept, profId) {
  const now = Date.now();
  ipMinute.set(ip, [...(ipMinute.get(ip) || []).filter((t) => now - t < 60_000), now]);
  const key = `${ip}|${dept}|${profId}|${todayKey()}`;
  ipProfDay.set(key, (ipProfDay.get(key) || 0) + 1);
  if (ipProfDay.size > 5000) ipProfDay.clear(); // 메모리 보호
}

// 금칙어: 띄어쓰기·특수문자·숫자를 끼워 넣어 피하는 경우까지 잡도록 글자만 남겨서 비교
const BANNED_WORDS = ['씨발', '시발', '씨바', '시바', 'ㅅㅂ', 'ㅆㅂ', '병신', '븅신', 'ㅂㅅ', '좆', '존나', '졸라', '개새', '새끼', 'ㅅㄲ', '지랄', 'ㅈㄹ', '닥쳐', '꺼져', '엿먹', '느금', '니애미', '느개비', '애미', '애비', '창녀', '걸레', '한남', '한녀', '틀딱', 'fuck', 'shit', 'bitch'];
function hasBannedWord(text) {
  const plain = String(text).toLowerCase().replace(/[^가-힣ㄱ-ㅎa-z]/g, '');
  return BANNED_WORDS.some((w) => plain.includes(w));
}

const isDeviceId = (v) => typeof v === 'string' && /^[A-Za-z0-9-]{16,64}$/.test(v);

// ---------- API ----------
// GET  /api/notices?dept=학과  → 학교·학과 최신 공지 (홈페이지에서 30분마다 갱신)
// GET  /api/notices/summary?url=원문주소&title=제목 → 공지 AI 요약 (한 번 요약하면 저장해서 재사용)
// GET  /api/ai-status         → AI 요약 사용 가능 여부
// /api/class...               → 반 공통 과제·반 공지 (server/class.js 참고)
// GET  /api/professors        → 전체 학과 랭킹 데이터
// POST /api/professors/rate   → { dept, profId, profName, subject, star, comment, tags?, deviceId } 평가 1건 저장 (해시태그 최대 3개)
//                                 같은 기기는 교수님당 하루 1번, IP당 1분 5번, 금칙어 거절
// 요청 본문 크기와 입력값을 확인한 뒤 JSON 응답으로 결과를 돌려줍니다.
async function handleApi(req, res, pathname) {
  if (pathname === '/api/class' || pathname.startsWith('/api/class/')) {
    const handled = await classStore.handle(req, res, pathname);
    if (handled !== false) return;
  }

  if (req.method === 'GET' && pathname === '/api/notices/summary') {
    const params = new URL(req.url, 'http://localhost').searchParams;
    return sendJSON(res, 200, await summarizeNotice(params.get('url') || '', params.get('title') || ''));
  }

  if (req.method === 'GET' && pathname === '/api/ai-status') {
    return sendJSON(res, 200, aiStatus());
  }

  if (req.method === 'GET' && pathname === '/api/notices') {
    const dept = new URL(req.url, 'http://localhost').searchParams.get('dept') || '';
    return sendJSON(res, 200, await getNotices(dept));
  }

  if (req.method === 'GET' && pathname === '/api/professors') {
    return sendJSON(res, 200, getAllStores());
  }

  if (req.method === 'POST' && pathname === '/api/professors/rate') {
    let input;
    try {
      input = JSON.parse(await readBody(req));
    } catch {
      return sendJSON(res, 400, { error: '잘못된 요청 형식입니다.' });
    }

    const dept = cleanText(input.dept, 30);
    const profId = cleanText(input.profId, 40);
    const profName = cleanText(input.profName, 25);
    const subject = cleanText(input.subject, 80);
    const comment = cleanText(input.comment, 200);
    const star = Number(input.star);
    // 정해진 목록에 있는 해시태그만, 중복 없이 최대 3개
    const tags = [...new Set(Array.isArray(input.tags) ? input.tags.map((t) => String(t).replace(/^#/, '')) : [])]
      .filter((t) => PROF_TAGS.includes(t))
      .slice(0, 3);

    if (!Number.isInteger(star) || star < 1 || star > 5) return sendJSON(res, 400, { error: '별점은 1~5점이어야 합니다.' });
    if (!comment) return sendJSON(res, 400, { error: '한줄 의견을 입력해 주세요.' });
    if (hasBannedWord(comment)) return sendJSON(res, 400, { error: '부적절한 표현이 들어 있어요. 의견을 고쳐서 다시 보내 주세요.' });
    if (!isDeviceId(input.deviceId)) return sendJSON(res, 400, { error: '페이지를 새로고침한 뒤 다시 시도해 주세요.' });

    if (!DEPARTMENTS.has(dept)) return sendJSON(res, 400, { error: '없는 학과입니다.' });
    if (!findProfessor.get(dept, profId) && (!profId.startsWith('custom-') || !profName)) {
      return sendJSON(res, 400, { error: '없는 교수님입니다.' });
    }

    const ip = clientIp(req);
    const ipError = checkIpLimit(ip, dept, profId);
    if (ipError) return sendJSON(res, 429, { error: ipError });
    const day = todayKey();
    if (hasVotedToday.get(input.deviceId, dept, profId, day)) {
      return sendJSON(res, 429, { error: '이 교수님은 오늘 이미 평가했어요. 내일 다시 남길 수 있어요.' });
    }

    saveRating({ dept, profId, profName, subject, star, comment, tags });
    insertVote.run(input.deviceId, dept, profId, day);
    recordIp(ip, dept, profId);
    return sendJSON(res, 200, { dept, store: getDeptStore(dept) });
  }

  return sendJSON(res, 404, { error: '없는 API입니다.' });
}

// ---------- 정적 파일 ----------
// public 폴더의 파일만 제공하고, 폴더 밖(데이터·서버 코드)과 숨김 파일 접근은 차단합니다.
function serveStatic(res, pathname) {
  // 예전 주소(복사본.html)로 들어오면 새 메인 주소로 이동
  if (pathname === '/복사본.html') {
    res.writeHead(301, { Location: '/' });
    return res.end();
  }
  if (pathname === '/') pathname = START_PAGE;
  const filePath = path.normalize(path.join(PUBLIC_DIR, pathname));
  const relative = path.relative(PUBLIC_DIR, filePath);
  // 폴더 밖 접근·숨김 파일 차단
  const parts = relative.split(path.sep);
  if (
    relative.startsWith('..') ||
    path.isAbsolute(relative) ||
    parts.some((part) => part.startsWith('.'))
  ) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('파일을 찾을 수 없습니다.');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  // URL 디코딩 오류는 400으로 처리하고, 요청 중 예외는 로그와 500 응답으로 기록합니다.
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400);
    return res.end('Bad Request');
  }

  try {
    if (pathname.startsWith('/api/')) return await handleApi(req, res, pathname);
    return serveStatic(res, pathname);
  } catch (err) {
    console.error(err);
    return sendJSON(res, 500, { error: '서버 오류가 발생했습니다.' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`✅ 서버 실행 중: http://localhost:${PORT}`);
  Object.values(os.networkInterfaces())
    .flat()
    .filter((net) => net && net.family === 'IPv4' && !net.internal)
    .forEach((net) => console.log(`같은 와이파이에서 접속: http://${net.address}:${PORT}`));
  console.log(`랭킹 데이터베이스: ${DB_FILE}`);
  console.log(`교수님 명단 파일: ${PROFESSOR_LIST_FILE}`);
});
