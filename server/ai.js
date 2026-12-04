// 공지 AI 요약 (server.js에서 사용)
// - Gemini API 키는 프로젝트 폴더의 .env 파일(GEMINI_API_KEY=...)에서 읽습니다. 브라우저로는 절대 보내지 않습니다.
// - 공지 하나는 처음 한 번만 요약하고 data/notice-summaries.json에 저장해 두었다가 다시 씁니다. (크레딧 절약)
// - 하루에 새로 요약하는 공지 수를 제한해서 크레딧이 갑자기 많이 나가지 않게 합니다.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const ENV_FILE = path.join(ROOT, '.env');
const CACHE_FILE = path.join(ROOT, 'data', 'notice-summaries.json');
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODEL = 'gemini-flash-lite-latest'; // 요약처럼 간단한 일에는 빠르고 저렴한 Flash-Lite 모델
const DAILY_LIMIT_DEFAULT = 10; // 하루 새 요약 최대 개수 (.env의 AI_DAILY_LIMIT으로 변경 가능)
const MAX_INPUT_CHARS = 6000; // 원문이 너무 길면 앞부분만 보냄

// .env 파일 읽기 (KEY=VALUE 형식, # 주석 허용)
function readEnv() {
  const env = {};
  try {
    fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/).forEach((line) => {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !line.trim().startsWith('#')) env[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
    });
  } catch {
    /* .env 없음 */
  }
  return env;
}

function getConfig() {
  const env = readEnv(); // 서버를 끄지 않고 .env를 고쳐도 바로 반영되도록 매번 읽음
  return {
    key: (process.env.GEMINI_API_KEY || env.GEMINI_API_KEY || '').trim(),
    model: (process.env.GEMINI_MODEL || env.GEMINI_MODEL || DEFAULT_MODEL).trim(),
    dailyLimit: Number(process.env.AI_DAILY_LIMIT || env.AI_DAILY_LIMIT) || DAILY_LIMIT_DEFAULT
  };
}

// ---------- 요약 저장소 ----------
let store = { summaries: {}, usage: {} };
try {
  store = { summaries: {}, usage: {}, ...JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')) };
} catch {
  /* 처음 실행 */
}
function saveStore() {
  try {
    fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
    fs.writeFileSync(CACHE_FILE, JSON.stringify(store, null, 2));
  } catch (e) {
    console.warn('요약 저장 실패:', e.message);
  }
}
const todayKey = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });

// ---------- 원문 읽기 ----------
const decode = (t) =>
  String(t)
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

function htmlToText(html) {
  return decode(
    String(html)
      .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|tr|h\d)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

// 게시판 본문 영역 찾기: 흔한 본문 클래스 위치부터 읽고 '이전글/다음글/목록' 앞에서 자름 → 못 찾으면 페이지 전체 글자
function cutTail(text) {
  const marks = ['이전글', '다음글', '목록으로', '목록 보기'];
  let end = text.length;
  marks.forEach((mark) => {
    const i = text.indexOf(mark, 40);
    if (i > 0 && i < end) end = i;
  });
  return text.slice(0, end).trim();
}

function extractBody(html) {
  const source = String(html);
  const candidates = ['b-content-box', 'b-con-box', 'fr-view', 'view-con', 'view_con', 'board-view', 'bbs-view', 'view-content', 'content-box'];
  for (const cls of candidates) {
    const idx = source.search(new RegExp(`class=["'][^"']*\\b${cls}\\b`, 'i'));
    if (idx < 0) continue;
    const text = cutTail(htmlToText(`<div ${source.slice(idx, idx + 30000)}`));
    if (text.length > 40) return text;
  }
  const body = source.match(/<body[\s\S]*<\/body>/i);
  return htmlToText(body ? body[0] : source);
}

// 첨부파일 이름 (pdf, hwp 등)
function extractAttachments(html) {
  const names = new Set();
  const re = /<a[^>]*>([^<]{1,120}\.(?:pdf|hwp|hwpx|docx?|xlsx?|pptx?|zip|jpg|png))\s*<\/a>/gi;
  let m;
  while ((m = re.exec(html)) && names.size < 5) names.add(decode(m[1]).trim());
  return [...names];
}

// 학교 공지 원문 주소만 허용 (다른 사이트 요청 방지)
function parseNoticeUrl(raw) {
  try {
    const url = new URL(raw);
    const articleNo = url.searchParams.get('articleNo');
    if (url.protocol !== 'https:' || url.hostname !== 'www.yc.ac.kr' || url.searchParams.get('mode') !== 'view' || !/^\d+$/.test(articleNo || '')) return null;
    return { url: url.toString(), articleNo };
  } catch {
    return null;
  }
}

const inFlight = new Map();

async function callGemini(config, title, bodyText, attachments) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(`${API_BASE}/${encodeURIComponent(config.model)}:generateContent`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': config.key
      },
      body: JSON.stringify({
        generationConfig: { maxOutputTokens: 2048, responseMimeType: 'application/json' },
        systemInstruction: {
          parts: [
            {
              text:
          '너는 대학교 공지를 학생에게 짧게 요약해 주는 도우미야. 아래 공지 원문에 적힌 내용만 사용하고, 없는 내용은 지어내지 마. ' +
          '홈페이지 메뉴·저작권 문구처럼 공지와 상관없는 글자는 무시해. ' +
          '반드시 JSON 하나만 출력해: {"bullets": ["…", "…", "…"], "deadline": "마감·기간(없으면 빈 문자열)", "target": "대상(없으면 빈 문자열)"}. ' +
          'bullets는 2~4개, 각 60자 이내의 한국어 문장으로, 학생이 해야 할 일·기간·대상·방법을 우선해.'
            }
          ]
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: `공지 제목: ${title}\n첨부파일: ${attachments.join(', ') || '없음'}\n\n공지 원문:\n${bodyText.slice(0, MAX_INPUT_CHARS)}` }]
          }
        ]
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || `HTTP ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('\n').trim();
    const jsonText = (text.match(/\{[\s\S]*\}/) || [text])[0];
    try {
      const parsed = JSON.parse(jsonText);
      return {
        bullets: (Array.isArray(parsed.bullets) ? parsed.bullets : []).map((b) => String(b).trim()).filter(Boolean).slice(0, 4),
        deadline: String(parsed.deadline || '').trim(),
        target: String(parsed.target || '').trim()
      };
    } catch {
      return { bullets: text.split(/\n+/).map((l) => l.replace(/^[-•*\d.\s]+/, '').trim()).filter(Boolean).slice(0, 4), deadline: '', target: '' };
    }
  } finally {
    clearTimeout(timer);
  }
}

function friendlyError(err) {
  const msg = String(err.message || '');
  if (err.status === 401 || err.status === 403 || /API key/i.test(msg)) return 'Gemini API 키가 올바르지 않아요. .env의 GEMINI_API_KEY를 확인해 주세요.';
  if (err.status === 429) return '요청이 많거나 무료 사용량을 다 썼어요. 조금 뒤에 다시 눌러 주세요.';
  if (err.status === 503 || /high demand|overloaded/i.test(msg)) return 'Gemini 서버가 지금 붐벼요. 잠시 뒤에 다시 눌러 주세요.';
  if (err.status === 404) return '요약 모델 이름을 확인해 주세요 (.env의 GEMINI_MODEL).';
  if (err.name === 'AbortError') return '요약이 너무 오래 걸려서 멈췄어요. 다시 시도해 주세요.';
  return '요약하지 못했어요. 원문을 확인해 주세요.';
}

// GET /api/notices/summary?url=...&title=...
async function summarizeNotice(rawUrl, title) {
  const target = parseNoticeUrl(rawUrl);
  if (!target) return { status: 'unsupported', message: '이 공지는 요약할 수 없어요. 원문을 확인해 주세요.' };

  const cached = store.summaries[target.articleNo];
  if (cached) return { status: 'ok', cached: true, ...cached };

  const config = getConfig();
  if (!config.key) return { status: 'no-key', message: 'AI 요약이 꺼져 있어요. (.env에 Gemini API 키를 넣으면 켜져요)' };

  const today = todayKey();
  const used = store.usage[today] || 0;
  if (used >= config.dailyLimit) return { status: 'limit', message: '오늘 AI 요약 한도를 다 썼어요. 내일 다시 요약돼요.' };

  if (inFlight.has(target.articleNo)) return inFlight.get(target.articleNo);

  const job = (async () => {
    try {
      const page = await fetch(target.url, { headers: { 'User-Agent': 'CampusLifeAssistant/1.0 (student project)' } });
      if (!page.ok) throw new Error(`원문 HTTP ${page.status}`);
      const html = await page.text();
      const bodyText = extractBody(html);
      const attachments = extractAttachments(html);
      const shortTitle = String(title || '').slice(0, 200);
      let result;
      try {
        result = await callGemini(config, shortTitle, bodyText, attachments);
      } catch (err) {
        if (err.status !== 503 && err.status !== 500) throw err;
        await new Promise((r) => setTimeout(r, 2000)); // 일시적인 서버 혼잡이면 2초 뒤 한 번 더
        result = await callGemini(config, shortTitle, bodyText, attachments);
      }
      if (!result.bullets.length) throw new Error('빈 요약');
      const entry = { ...result, attachments, model: config.model, summarizedAt: new Date().toISOString() };
      store.summaries[target.articleNo] = entry;
      store.usage = { [today]: (store.usage[today] || 0) + 1 }; // 오늘 사용량만 보관
      saveStore();
      return { status: 'ok', cached: false, ...entry };
    } catch (err) {
      console.warn('공지 요약 실패:', err.message);
      return { status: 'error', message: friendlyError(err) };
    } finally {
      inFlight.delete(target.articleNo);
    }
  })();
  inFlight.set(target.articleNo, job);
  return job;
}

function aiStatus() {
  const config = getConfig();
  return { enabled: Boolean(config.key), model: config.model };
}

module.exports = { summarizeNotice, aiStatus, extractBody, parseNoticeUrl };
