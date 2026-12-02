// 학교·학과 공지: 서버(server.js → /api/notices)가 학교 홈페이지에서 가져온 최신 공지로 공지 카드를 채웁니다.
// 서버에 연결하지 못하면 HTML에 적어 둔 예시 공지를 그대로 보여줍니다.
(function () {
  const REFRESH_MS = 30 * 60 * 1000; // 서버도 30분마다 홈페이지를 다시 읽음
  const NEW_DAYS = 3; // 작성일이 3일 이내면 NEW 표시
  let currentDept = null;

  const escapeText = (text) =>
    String(text ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

  function isNew(dateStr) {
    if (!dateStr) return false;
    const [y, m, d] = dateStr.split('-').map(Number);
    const days = (Date.now() - new Date(y, m - 1, d).getTime()) / 86400000;
    return days >= 0 && days < NEW_DAYS;
  }

  function itemHTML(item) {
    const right = isNew(item.date)
      ? '<span class="badge badge-new">NEW</span>'
      : `<span class="notice-date">${escapeText(item.date ? item.date.slice(5).replace('-', '/') : '')}</span>`;
    return `<li><a href="${escapeText(item.url)}" target="_blank" rel="noopener noreferrer" class="notice-row-link">
      <span class="notice-tag">${escapeText(item.tag || '일반')}</span>
      <span class="notice-title">${escapeText(item.title)}</span>${right}</a></li>`;
  }

  function fill(listId, items, count) {
    const el = document.getElementById(listId);
    if (!el || !items.length) return; // 받아온 공지가 없으면 기존 예시 유지
    el.innerHTML = items.slice(0, count).map(itemHTML).join('');
  }

  const timeText = (ms) => (ms ? new Date(ms).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : '');

  function subText(board, label) {
    if (board.items.length && board.ok) return `${label} · ${timeText(board.fetchedAt)} 기준 · 홈페이지에서 자동으로 가져옴`;
    if (board.items.length) return `${label} · 홈페이지에 연결하지 못해 ${timeText(board.fetchedAt)}에 받은 공지를 보여줘요`;
    return `${label} · 홈페이지에 연결하지 못해 예시 공지를 보여줘요`;
  }

  async function load() {
    const dept = window.CampusFeatures?.getScheduleProfile?.()?.dept || '스마트소프트웨어학과';
    currentDept = dept;
    let data;
    try {
      const res = await fetch(`/api/notices?dept=${encodeURIComponent(dept)}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = await res.json();
    } catch (e) {
      console.warn('공지를 불러오지 못했습니다:', e);
      return;
    }
    if (dept !== currentDept) return; // 그 사이 학과가 바뀌었으면 무시

    const { school, dept: deptBoard } = data;
    fill('schoolNoticeMini', school.items, 3);
    fill('schoolNoticeList', school.items, 8);
    fill('deptNoticeMini', deptBoard.items, 3);
    fill('deptNoticeList', deptBoard.items, 8);

    const schoolSub = document.getElementById('schoolNoticeSub');
    if (schoolSub) schoolSub.textContent = subText(school, '연암공과대학교 전체 공지');
    const deptSub = document.getElementById('deptNoticeSub');
    if (deptSub) deptSub.textContent = subText(deptBoard, deptBoard.name);

    // 학과 공지 '바로가기' 링크를 내 학과 게시판으로
    ['deptNoticeHeading', 'deptNoticeMoreBtn'].forEach((id) => {
      const link = document.getElementById(id);
      if (link) link.href = deptBoard.url;
    });

    // 3일 안에 올라온 공지가 있으면 '공지' 탭에 점 표시
    const dot = document.getElementById('noticeNavDot');
    if (dot) dot.hidden = ![...school.items, ...deptBoard.items].some((item) => isNew(item.date));

    // 공지 탭 검색어가 입력돼 있으면 새 목록에도 다시 적용
    document.getElementById('noticeSearch')?.dispatchEvent(new Event('input'));
  }

  // ---------- 공지 요약창 ----------
  // 공지를 누르면 원문을 바로 열지 않고 요약창을 먼저 띄웁니다. (Ctrl/가운데 클릭은 기존처럼 새 탭)
  let lastFocus = null;
  let requestSeq = 0;

  function closeSheet() {
    const sheet = document.getElementById('noticeSheet');
    if (!sheet || sheet.hidden) return;
    sheet.hidden = true;
    document.body.classList.remove('sheet-open');
    requestSeq += 1; // 진행 중이던 요약 응답은 무시
    lastFocus?.focus?.();
  }

  function renderSummary(body, data) {
    if (data.status === 'ok') {
      const facts = [
        data.deadline ? `<div class="ai-fact"><span>기간·마감</span><strong>${escapeText(data.deadline)}</strong></div>` : '',
        data.target ? `<div class="ai-fact"><span>대상</span><strong>${escapeText(data.target)}</strong></div>` : ''
      ].join('');
      body.innerHTML = `
        <span class="ai-label">AI 요약</span>
        <ul class="ai-bullets">${data.bullets.map((b) => `<li>${escapeText(b)}</li>`).join('')}</ul>
        ${facts ? `<div class="ai-facts">${facts}</div>` : ''}
        ${data.attachments?.length ? `<p class="ai-files">첨부파일: ${data.attachments.map(escapeText).join(', ')}</p>` : ''}
        <p class="ai-note">AI 요약은 틀릴 수 있어요. 신청 기간·서류 같은 중요한 내용은 꼭 원문에서 확인하세요.</p>`;
      return;
    }
    body.innerHTML = `<p class="ai-message">${escapeText(data.message || '요약을 불러오지 못했어요. 원문을 확인해 주세요.')}</p>`;
  }

  async function openSheet(link) {
    const sheet = document.getElementById('noticeSheet');
    if (!sheet) return false;
    const title = link.querySelector('.notice-title')?.textContent.trim() || link.textContent.trim();
    const tag = link.querySelector('.notice-tag')?.textContent.trim() || '공지';
    const dateEl = link.querySelector('.notice-date');
    const date = dateEl ? dateEl.textContent.trim() : link.querySelector('.badge-new') ? 'NEW' : '';
    const url = link.href;

    document.getElementById('sheetTitle').textContent = title;
    document.getElementById('sheetTag').textContent = tag;
    document.getElementById('sheetDate').textContent = date;
    document.getElementById('sheetOriginal').href = url;
    const body = document.getElementById('sheetBody');
    body.innerHTML = '<span class="ai-label">AI 요약 중…</span><div class="ai-loading"><div class="ai-skeleton"></div><div class="ai-skeleton"></div><div class="ai-skeleton"></div></div>';

    lastFocus = link;
    sheet.hidden = false;
    document.body.classList.add('sheet-open');
    document.getElementById('sheetClose')?.focus();

    const seq = ++requestSeq;
    let data;
    try {
      const res = await fetch(`/api/notices/summary?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`);
      data = res.ok ? await res.json() : { status: 'error' };
    } catch (e) {
      data = { status: 'error', message: '서버에 연결하지 못했어요. 원문을 확인해 주세요.' };
    }
    if (seq === requestSeq) renderSummary(body, data);
    return true;
  }

  document.addEventListener('click', (e) => {
    const link = e.target.closest('.notice-row-link');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    openSheet(link);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSheet();
  });
  document.addEventListener('click', (e) => {
    if (e.target.id === 'noticeSheet' || e.target.closest('#sheetClose')) closeSheet();
  });

  document.addEventListener('DOMContentLoaded', () => {
    load();
    setInterval(load, REFRESH_MS);
    // 소속(학과)을 바꾸면 그 학과 공지로 다시 불러오기
    document.addEventListener('campus:rendered', () => {
      const dept = window.CampusFeatures?.getScheduleProfile?.()?.dept;
      if (dept && dept !== currentDept) load();
    });
  });
})();
