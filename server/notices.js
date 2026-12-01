// 학교·학과 공지 자동 수집 (server.js에서 사용)
// - 연암공과대학교 홈페이지 공지 목록 1페이지에서 제목·날짜·링크만 읽어옵니다. (본문은 읽지 않음)
// - 학교 사이트에 부담을 주지 않도록 같은 주소는 30분에 한 번만 요청하고, 그 사이에는 저장해 둔 결과를 돌려줍니다.
// - 학교 사이트에 접속하지 못하면 마지막으로 받아온 결과(없으면 빈 목록)를 돌려줍니다.

const SITE = 'https://www.yc.ac.kr';
const SCHOOL_NOTICE_URL = `${SITE}/www/yc-notice.do`;
const CACHE_MS = 30 * 60 * 1000;
const TIMEOUT_MS = 8000;

// 학과 이름 → 학과 홈페이지 주소 (yc.ac.kr/{코드}/notice.do)
const DEPT_CODES = {
  '전기전자공학과': 'elec',
  '스마트전기전자공학과': 'smart',
  '기계공학과': 'me',
  '스마트기계공학과': 'mech',
  '스마트소프트웨어학과': 'smartsw',
  '자유전공학과': 'ids'
};

const cache = new Map(); // url → { at, items, ok }

function decodeEntities(text) {
  return String(text)
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

const stripTags = (html) => decodeEntities(String(html).replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// '26.12.01' / '2026.12.01' / '2026-12-01' → '2026-12-01'
function normalizeDate(text) {
  const m = String(text).match(/(\d{4}|\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (!m) return '';
  const year = m[1].length === 2 ? `20${m[1]}` : m[1];
  return `${year}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
}

// 공지 목록 HTML에서 글 목록 뽑기 (표의 각 행: 번호 | 제목 | 작성자 | 작성일 | 조회 | 파일)
function parseNoticeList(html, pageUrl) {
  const items = [];
  const seen = new Set();
  const rows = String(html).split(/<tr[\s>]/i).slice(1);
  rows.forEach((row) => {
    const link = row.match(/<a[^>]+href=["']([^"']*mode=view[^"']*articleNo=(\d+)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!link) return;
    const articleNo = link[2];
    if (seen.has(articleNo)) return;
    seen.add(articleNo);

    let title = stripTags(link[3]).replace(/\s*(자세히 보기|NEW|새글|new)\s*$/i, '').trim();
    if (!title) {
      const attr = link[0].match(/title=["']([^"']+)["']/i);
      title = attr ? decodeEntities(attr[1]).replace(/\s*자세히 보기\s*$/, '').trim() : '';
    }
    if (!title) return;

    const cells = row.split(/<td[\s>]/i).slice(1).map(stripTags);
    const pinned = /공지/.test(cells[0] || '') || /class=["'][^"']*notice/i.test(row.slice(0, 200));
    // 작성일 칸은 제목보다 뒤에 있으므로 뒤쪽 칸부터 날짜를 찾음 (제목 속 날짜와 헷갈리지 않게)
    const date = normalizeDate([...cells].reverse().find((c) => normalizeDate(c)) || '');

    // 제목 앞 [장학] 같은 말머리는 태그로 분리
    const tagMatch = title.match(/^\[([^\]]{1,8})\]\s*/);
    const tag = tagMatch ? tagMatch[1] : pinned ? '공지' : '';
    if (tagMatch) title = title.slice(tagMatch[0].length).trim();

    let href = decodeEntities(link[1]);
    try {
      href = new URL(href, pageUrl).toString();
    } catch {
      href = pageUrl;
    }
    items.push({ id: articleNo, title, tag, date, pinned, url: href });
  });
  return items;
}

async function fetchList(url) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'CampusLifeAssistant/1.0 (student project; notice titles only)' }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const items = parseNoticeList(await res.text(), url);
    if (!items.length) throw new Error('공지 목록을 찾지 못함');
    const entry = { at: Date.now(), items, ok: true };
    cache.set(url, entry);
    return entry;
  } catch (err) {
    console.warn(`공지 불러오기 실패 (${url}):`, err.message);
    // 실패하면 마지막으로 받아온 결과 사용, 너무 자주 재시도하지 않도록 5분 뒤 다시 시도
    const fallback = hit ? { ...hit, ok: false } : { at: 0, items: [], ok: false };
    cache.set(url, { ...fallback, at: Date.now() - CACHE_MS + 5 * 60 * 1000 });
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

// 최신순 정렬 (날짜 → 글번호)
const byNewest = (a, b) => (b.date || '').localeCompare(a.date || '') || Number(b.id) - Number(a.id);

async function getNotices(deptName) {
  const deptCode = DEPT_CODES[deptName] || DEPT_CODES['스마트소프트웨어학과'];
  const deptUrl = `${SITE}/${deptCode}/notice.do`;
  const [school, dept] = await Promise.all([fetchList(SCHOOL_NOTICE_URL), fetchList(deptUrl)]);
  return {
    school: { url: SCHOOL_NOTICE_URL, ok: school.ok, fetchedAt: school.at || null, items: [...school.items].sort(byNewest).slice(0, 10) },
    dept: { name: DEPT_CODES[deptName] ? deptName : '스마트소프트웨어학과', url: deptUrl, ok: dept.ok, fetchedAt: dept.at || null, items: [...dept.items].sort(byNewest).slice(0, 10) }
  };
}

module.exports = { getNotices, parseNoticeList, DEPT_CODES };
