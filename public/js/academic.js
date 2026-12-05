// 학사일정: 연암공과대학교 홈페이지 학사일정(https://www.yc.ac.kr/www/scheduleList.do)을 옮겨 둔 데이터입니다.
// 학기마다 아래 ACADEMIC_EVENTS만 바꾸면 학사일정 탭과 메인 주말 카드에 함께 반영됩니다.
window.CampusFeatures = window.CampusFeatures || {};

(function () {
  const SEMESTER = {
    label: '2026학년도 2학기',
    start: '2026-09-01', // 개강
    end: '2026-12-22' // 수업 종료일
  };

  // type: exam(시험) · key(주요 학사) · holiday(휴일) · etc(기타)
  const ACADEMIC_EVENTS = [
    { start: '2026-08-10', end: '2026-08-12', title: '수강신청', type: 'key' },
    { start: '2026-09-01', title: '2학기 개강', type: 'key' },
    { start: '2026-09-01', end: '2026-09-07', title: '수강변경', type: 'key' },
    { start: '2026-09-18', title: '체육대회', type: 'etc' },
    { start: '2026-09-24', end: '2026-09-26', title: '추석 연휴', type: 'holiday' },
    { start: '2026-09-30', title: '수업 1/4선', type: 'etc' },
    { start: '2026-10-03', title: '개천절', type: 'holiday' },
    { start: '2026-10-05', title: '대체휴일', type: 'holiday' },
    { start: '2026-10-09', title: '한글날', type: 'holiday' },
    { start: '2026-10-16', end: '2026-10-17', title: '수시 1차 면접', type: 'etc' },
    { start: '2026-10-28', end: '2026-11-03', title: '중간고사', type: 'exam' },
    { start: '2026-11-17', end: '2026-11-19', title: '중간고사 성적열람·이의신청', type: 'key' },
    { start: '2026-11-26', title: '수업 3/4선', type: 'etc' },
    { start: '2026-12-05', title: '수시 2차 면접', type: 'etc' },
    { start: '2026-12-16', end: '2026-12-22', title: '기말고사', type: 'exam' },
    { start: '2026-12-22', title: '수업 종료일', type: 'key' },
    { start: '2026-12-25', title: '성탄절', type: 'holiday' },
    { start: '2027-01-01', title: '신정', type: 'holiday' },
    { start: '2027-01-04', end: '2027-01-08', title: '27-1학기 복학신청', type: 'key' },
    { start: '2027-01-06', end: '2027-01-08', title: '2학기 성적열람·이의신청', type: 'key' },
    { start: '2027-01-12', title: '2학기 성적 및 졸업사정', type: 'key' },
    { start: '2027-02-06', end: '2027-02-08', title: '설 연휴', type: 'holiday' },
    { start: '2027-02-09', title: '대체휴무', type: 'holiday' },
    { start: '2027-02-12', title: '학위수여식', type: 'key' },
    { start: '2027-02-16', end: '2027-02-18', title: '27-1학기 수강신청', type: 'key' },
    { start: '2027-02-25', title: '입학식', type: 'etc' }
  ];

  const SOURCE_URL = 'https://www.yc.ac.kr/www/scheduleList.do';
  const DAY_MS = 86400000;
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  const parse = (s) => {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const today = () => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  };
  const daysBetween = (a, b) => Math.round((b - a) / DAY_MS);
  const fmt = (d) => `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  const fmtDay = (d) => `${fmt(d)} (${WEEK[d.getDay()]})`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // 각 일정의 상태(지남/진행 중/다가옴)와 D-day 계산
  function withStatus(base = today()) {
    return ACADEMIC_EVENTS.map((ev) => {
      const s = parse(ev.start);
      const e = parse(ev.end || ev.start);
      const diff = daysBetween(base, s);
      let status = 'upcoming';
      if (e < base) status = 'past';
      else if (s <= base) status = 'now';
      const dday = status === 'now' ? (ev.end ? '진행 중' : '오늘') : status === 'past' ? '' : `D-${diff}`;
      const range = ev.end ? `${fmtDay(s)} ~ ${fmtDay(e)}` : fmtDay(s);
      const shortRange = ev.end ? `${fmt(s)} ~ ${fmt(e)}` : fmtDay(s);
      return { ...ev, s, e, diff, status, dday, range, shortRange };
    }).sort((a, b) => a.s - b.s);
  }

  // 메인 주말 카드 등에서 쓰는 '다가오는 일정' (휴일·기타 제외)
  function getUpcoming(limit = 3) {
    return withStatus()
      .filter((ev) => ev.status !== 'past' && (ev.type === 'exam' || ev.type === 'key'))
      .slice(0, limit);
  }

  // [학사일정 탭] 월별 목록
  function renderList() {
    const box = document.getElementById('acadList');
    if (!box) return;
    // 지난 일정은 지난달 것까지만 보여 주고, 그보다 오래된 건 숨깁니다.
    const now = today();
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const events = withStatus().filter((ev) => ev.status !== 'past' || ev.s >= lastMonthStart);
    const months = new Map();
    events.forEach((ev) => {
      const key = `${ev.s.getFullYear()}-${ev.s.getMonth()}`;
      if (!months.has(key)) months.set(key, []);
      months.get(key).push(ev);
    });

    const base = today();
    let html = '';
    months.forEach((list, key) => {
      const [y, m] = key.split('-').map(Number);
      const isThisMonth = y === base.getFullYear() && m === base.getMonth();
      html += `
        <section class="acad-month${isThisMonth ? ' is-current' : ''}">
          <h3 class="acad-month-label"><span class="acad-month-num">${m + 1}월</span>${m === 0 || key === [...months.keys()][0] ? `<span class="acad-year">${y}</span>` : ''}</h3>
          <ul class="acad-rows">
            ${list.map((ev) => `
              <li class="acad-row is-${ev.status} type-${ev.type}">
                <span class="acad-date">${ev.range}</span>
                <span class="acad-title">${esc(ev.title)}</span>
                <span class="acad-dday">${ev.dday}</span>
              </li>`).join('')}
          </ul>
        </section>`;
    });
    box.innerHTML = html;
  }

  // [학사일정 탭] 다음 일정 + 학기 진행률
  function renderNext() {
    const box = document.getElementById('acadNext');
    if (!box) return;
    const [next, ...rest] = getUpcoming(4);
    const base = today();
    const semStart = parse(SEMESTER.start);
    const semEnd = parse(SEMESTER.end);
    const total = daysBetween(semStart, semEnd);
    const passed = Math.min(Math.max(daysBetween(semStart, base), 0), total);
    const pct = Math.round((passed / total) * 100);
    const left = daysBetween(base, semEnd);

    const nextHtml = next
      ? `
        <p class="acad-next-dday">${next.dday}</p>
        <p class="acad-next-title">${esc(next.title)}</p>
        <p class="today-sub">${next.range}</p>`
      : '<p class="acad-next-title">남은 학사일정이 없어요</p>';

    box.innerHTML = `
      ${nextHtml}
      <div class="acad-progress">
        <div class="acad-progress-head">
          <span>${SEMESTER.label}</span>
          <span>${left > 0 ? `종강까지 ${left}일` : '종강'}</span>
        </div>
        <div class="acad-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="학기 진행률">
          <span style="width:${pct}%"></span>
        </div>
      </div>
      ${rest.length ? `
      <ul class="acad-mini">
        ${rest.map((ev) => `<li><span>${esc(ev.title)}</span><span class="acad-mini-d">${ev.dday}</span></li>`).join('')}
      </ul>` : ''}`;
  }

  // [메인] 주말 카드 아래에 붙는 작은 목록 (schedule.js가 호출)
  function renderWeekendHtml() {
    const list = getUpcoming(2);
    if (!list.length) return '';
    return `
      <div class="acad-weekend">
        <p class="acad-weekend-label">다가오는 학사일정</p>
        <ul class="acad-mini">
          ${list.map((ev) => `<li><span class="acad-mini-d">${ev.dday}</span><span class="acad-mini-t">${esc(ev.title)}</span><span class="acad-mini-date">${ev.shortRange}</span></li>`).join('')}
        </ul>
      </div>`;
  }

  window.CampusFeatures.getAcademicUpcoming = getUpcoming;
  window.CampusFeatures.renderAcademicWeekend = renderWeekendHtml;
  window.CampusFeatures.ACADEMIC_SOURCE_URL = SOURCE_URL;
  window.CampusFeatures.ACADEMIC_SEMESTER = SEMESTER.label;

  document.addEventListener('DOMContentLoaded', () => {
    renderList();
    renderNext();
  });
})();
