// 시간표·과제 기능: 반별 데이터를 화면에 그리며, 개인 편집 내용은 브라우저에 저장합니다.
window.CampusFeatures = window.CampusFeatures || {};

// 날짜 기반 구조로 업그레이드되면서 저장소 키를 v2로 변경
const ASSIGNMENT_STORAGE_KEY = 'campusAssignmentsData_v2';
let currentClass = 'A';
let currentDept = '스마트소프트웨어학과';
let currentGrade = '1';

// 오늘 날짜의 자정(00:00:00) Date 객체 반환
function getTodayStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

// 오늘로부터 N일 뒤 날짜 문자열('YYYY-MM-DD') 생성
function getFutureDateString(daysFromToday) {
  const target = getTodayStart();
  target.setDate(target.getDate() + daysFromToday);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// 마감일('YYYY-MM-DD')과 오늘 날짜의 차이(일수) 계산
function getDiffDays(dueDateStr) {
  const parts = String(dueDateStr).split('-');
  if (parts.length !== 3) return 0;
  const due = new Date(Number(parts.at(0)), Number(parts.at(1)) - 1, Number(parts.at(2)));
  const today = getTodayStart();
  return Math.round((due - today) / (1000 * 60 * 60 * 24));
}

// 1. localStorage에서 반별 과제 불러오기 + 기한 지난 과제 자동 삭제
// 초기 목록은 data.js에서 가져오고, 이후 변경 사항은 브라우저에 보관합니다.
function loadAssignmentsStore() {
  let store = null;
  try {
    localStorage.removeItem('campusAssignmentsData_v1'); // 구버전 데이터 정리
    const saved = localStorage.getItem(ASSIGNMENT_STORAGE_KEY);
    if (saved) store = JSON.parse(saved);
  } catch (e) {
    console.warn('과제 데이터 로드 실패:', e);
  }

  // 저장된 데이터가 없으면 data.js의 초기 데이터를 실제 마감 날짜로 변환하여 생성
  if (!store) {
    const convertInitial = (arr) =>
      (arr || []).map((item) => {
        const title = item.at(0);
        const dayStr = String(item.at(1) || 'D-3');
        const match = dayStr.match(/(\d+)/);
        const days = match ? Number(match.at(1)) : 3;
        return { title, dueDate: getFutureDateString(days) };
      });

    store = {
      A: convertInitial(window.CampusData?.classData?.A?.assignments),
      B: convertInitial(window.CampusData?.classData?.B?.assignments)
    };
  }

  // 기한이 지난 과제(diffDays < 0) 자동 필터링 삭제 & 임박한 순 정렬
  let hasExpired = false;
  ['A', 'B'].forEach((cls) => {
    const list = store[cls] || [];
    const validList = list
      .filter((item) => {
        const valid = getDiffDays(item.dueDate) >= 0;
        if (!valid) hasExpired = true;
        return valid;
      })
      .sort((a, b) => getDiffDays(a.dueDate) - getDiffDays(b.dueDate));
    store[cls] = validList;
  });

  if (hasExpired) saveAssignmentsStore(store);
  return store;
}

function saveAssignmentsStore(store) {
  try {
    localStorage.setItem(ASSIGNMENT_STORAGE_KEY, JSON.stringify(store));
  } catch (e) {
    console.warn('과제 데이터 저장 실패:', e);
  }
}

let assignmentsStore = loadAssignmentsStore();

// 남은 일수에 따른 배지 텍스트 및 색상 반환
function getBadgeInfo(diffDays) {
  if (diffDays === 0) return { text: 'D-Day', color: '#ef4444' };
  if (diffDays <= 3) return { text: `D-${diffDays}`, color: '#ef4444' };
  if (diffDays <= 7) return { text: `D-${diffDays}`, color: '#f59e0b' };
  return { text: `D-${diffDays}`, color: '#2563eb' };
}


// 남은 일수 3일 이내(D-Day 포함)면 '마감 임박'
const isUrgentDiff = (diffDays) => diffDays <= 3;

const WEEKDAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
const pad2 = (n) => String(n).padStart(2, '0');

// 'YYYY-MM-DD' → '12.04 (금)'
function formatDueDate(dueDateStr) {
  const parts = String(dueDateStr).split('-');
  if (parts.length !== 3) return dueDateStr;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return `${parts[1]}.${parts[2]} (${WEEKDAY_NAMES[date.getDay()]})`;
}

// 과제 탭 필터 상태 (전체 / 진행 중 / 완료)
let assignmentFilter = 'all';

// 2. 주간 시간표 그리드 HTML 생성
// 수업 블록은 요일·시간 칸 위에 올리고, 오늘 요일은 강조, 수업 없는 요일은 '공강'으로 표시합니다.
// 수정 모드에서는 수업 블록(누르면 삭제)과 빈 칸(누르면 추가 폼 자동 입력)을 누를 수 있습니다.
function buildWeeklyTimetable(courses, editable = false) {
  const hours = (window.CampusData?.TIMETABLE_HOURS || []).map((t) => parseInt(t, 10));
  const firstHour = hours[0] ?? 9;
  const rowCount = hours.length || 9;
  const todayIndex = new Date().getDay();
  const covered = new Set();
  const dayHasCourse = new Set();
  let blocks = '';

  courses.forEach((course, idx) => {
    const rowIndex = course.hour - firstHour;
    if (rowIndex < 0 || rowIndex >= rowCount || course.day < 1 || course.day > 5) return;
    const span = Math.max(1, Math.min(course.span || 1, rowCount - rowIndex));
    for (let i = 0; i < span; i += 1) covered.add(`${course.day}-${rowIndex + i}`);
    dayHasCourse.add(course.day);

    const isToday = course.day === todayIndex;
    const isShort = span === 1;
    const timeText = `${pad2(course.hour)}:00–${pad2(course.hour + span)}:00`;
    const prof = course.prof ? escapeHTML(course.prof) : '';
    const dataAttr = editable ? ` data-course-idx="${idx}" title="눌러서 수정·삭제" role="button" tabindex="0"` : '';
    const isSelected = editable && idx === editingCourseIdx;
    blocks += `
      <div class="tt-course${isToday ? ' is-today' : ''}${isShort ? ' is-short' : ''}${isSelected ? ' is-selected' : ''}"
        style="grid-column:${course.day + 1};grid-row:${rowIndex + 2} / span ${span};"${dataAttr}>
        <span class="tt-name">${escapeHTML(course.name)}</span>
        ${isShort
          ? `<span class="tt-meta">${prof ? `${prof} · ` : ''}${pad2(course.hour)}:00</span>`
          : `${prof ? `<span class="course-prof">${prof} 교수님</span>` : ''}<span class="tt-time">${timeText}</span>`}
      </div>`;
  });

  // 요일 머리글
  let html = '<div class="tt-corner"></div>';
  for (let day = 1; day <= 5; day += 1) {
    html += day === todayIndex
      ? `<div class="tt-day is-today" style="grid-column:${day + 1};grid-row:1;"><span>${DAY_NAMES[day]}<span class="tt-today-label"> · 오늘</span></span></div>`
      : `<div class="tt-day" style="grid-column:${day + 1};grid-row:1;">${DAY_NAMES[day]}</div>`;
  }

  // 시간 눈금과 빈 칸
  hours.forEach((hour, rowIndex) => {
    html += `<div class="tt-hour" style="grid-column:1;grid-row:${rowIndex + 2};">${pad2(hour)}<span class="tt-min">:00</span></div>`;
    for (let day = 1; day <= 5; day += 1) {
      if (covered.has(`${day}-${rowIndex}`)) continue;
      if (!editable && !dayHasCourse.has(day)) continue; // 공강 요일은 아래에서 한 칸으로 표시
      const slotAttr = editable
        ? ` data-slot-day="${day}" data-slot-hour="${hour}" title="눌러서 이 시간에 수업 추가" role="button" tabindex="0"`
        : '';
      html += `<div class="tt-slot${editable ? ' is-editable' : ''}" style="grid-column:${day + 1};grid-row:${rowIndex + 2};"${slotAttr}></div>`;
    }
  });

  // 수업이 하나도 없는 요일 → 공강
  if (!editable) {
    for (let day = 1; day <= 5; day += 1) {
      if (!dayHasCourse.has(day)) {
        html += `<div class="tt-free" style="grid-column:${day + 1};grid-row:2 / span ${rowCount};">공강</div>`;
      }
    }
  }

  return html + blocks;
}

// 2-1. 이번 주 요약 (총 수업 시간·수업 수·공강 요일)
function renderWeekSummary(courses) {
  const el = document.querySelector('#weekSummary');
  if (!el) return;
  const totalHours = courses.reduce((sum, c) => sum + (Number(c.span) || 0), 0);
  const freeDays = [1, 2, 3, 4, 5].filter((day) => !courses.some((c) => c.day === day)).map((day) => DAY_NAMES[day]);
  const freeText = freeDays.length ? `${freeDays.join('·')}요일은 공강이에요.` : '이번 주는 공강일이 없어요.';
  el.innerHTML = `
    <div class="sum-nums">
      <div><p class="sum-num is-lime">${totalHours}</p><p class="sum-label">수업 시간</p></div>
      <div><p class="sum-num">${courses.length}</p><p class="sum-label">수업 수</p></div>
    </div>
    <p class="sum-note">${freeText}</p>
  `;
}

// 3. 메인 화면 '오늘의 시간표' 카드 렌더링
// 지금 듣는 수업(NOW) 또는 다음 수업(NEXT)을 크게 보여주고, 09~18시 막대에 오늘 수업과 현재 시각을 표시합니다.
function renderTodayHorizontal(className, data) {
  if (!data) return;

  document.querySelectorAll('.class-title-text').forEach((el) => {
    el.textContent = `${className}반`;
  });

  const todayIndex = new Date().getDay();
  const todayName = WEEKDAY_NAMES[todayIndex];
  const container = document.querySelector('#todayTimetable');
  const dayBadge = document.querySelector('#todayDayBadge');

  if (dayBadge) dayBadge.textContent = `${todayName}요일`;
  if (!container) return;

  if (todayIndex === 0 || todayIndex === 6) {
    container.innerHTML = `
      <p class="today-big">주말이에요</p>
      <div class="today-empty">오늘은 수업이 없는 주말(${todayName}요일)입니다.</div>
      <button type="button" class="text-link on-dark" data-goto="schedule">전체 시간표 보기 →</button>`;
    return;
  }

  const hours = (window.CampusData?.TIMETABLE_HOURS || []).map((t) => parseInt(t, 10));
  const dayStart = hours[0] ?? 9;
  const dayEnd = (hours[hours.length - 1] ?? 17) + 1;
  const daySpan = dayEnd - dayStart;

  const todayCourses = (data.courses || [])
    .filter((c) => c.day === todayIndex)
    .sort((a, b) => a.hour - b.hour);

  const now = new Date();
  const nowHour = now.getHours() + now.getMinutes() / 60;
  const current = todayCourses.find((c) => c.hour <= nowHour && nowHour < c.hour + c.span);
  const next = todayCourses.find((c) => c.hour > nowHour);
  const focus = current || next;
  const remaining = todayCourses.filter((c) => c.hour + c.span > nowHour);

  let chip = '';
  if (current) chip = '<span class="now-chip"><span class="pulse-dot"></span>NOW · 수업 중</span>';
  else if (next) chip = `<span class="now-chip"><span class="pulse-dot"></span>NEXT · ${pad2(next.hour)}:00</span>`;
  else if (todayCourses.length) chip = '<span class="now-chip is-off">오늘 수업 끝</span>';

  const bigText = focus
    ? escapeHTML(focus.name)
    : todayCourses.length ? '오늘 수업은 모두 끝났어요' : '오늘은 수업이 없어요';

  const subText = focus
    ? `${pad2(focus.hour)}:00 – ${pad2(focus.hour + focus.span)}:00 · ${focus.span}시간${focus.prof ? ` · ${escapeHTML(focus.prof)} 교수님` : ''}`
    : todayCourses.length ? `오늘 수업 ${todayCourses.length}개를 모두 들었어요.` : '여유로운 하루 보내세요.';

  // 09~18시 막대
  const blocks = todayCourses
    .map((c) => {
      const left = ((c.hour - dayStart) / daySpan) * 100;
      const width = (c.span / daySpan) * 100;
      if (left < 0 || left >= 100) return '';
      const state = c === current ? 'is-now' : c.hour + c.span <= nowHour ? 'is-done' : 'is-next';
      return `<span class="tl-block ${state}" style="left:${left}%;width:${Math.min(width, 100 - left)}%;" title="${escapeHTML(c.name)}"></span>`;
    })
    .join('');
  const nowLeft = ((nowHour - dayStart) / daySpan) * 100;
  const nowMarker = nowLeft > 0 && nowLeft < 100 ? `<span class="tl-now" style="left:${nowLeft}%;"></span>` : '';
  const labels = [dayStart, dayStart + 3, dayStart + 6, dayEnd].map((h) => `<span>${pad2(h)}</span>`).join('');

  // 오늘 수업 전체 목록 (칩)
  const chips = todayCourses
    .map((c) => `<div class="today-course-chip${c.hour + c.span <= nowHour ? ' is-done' : ''}"><span class="today-course-time">${pad2(c.hour)}:00</span><span>${escapeHTML(c.name)}</span></div>`)
    .join('');

  const footText = !todayCourses.length
    ? ''
    : remaining.length
      ? `오늘 남은 수업 ${remaining.length}개.`
      : '남은 시간은 공강이에요.';

  container.innerHTML = `
    <div class="today-top">${chip}</div>
    <div>
      <p class="today-big">${bigText}</p>
      <p class="today-sub">${subText}</p>
    </div>
    <div class="timeline">
      <div class="tl-bar">${blocks}${nowMarker}</div>
      <div class="tl-labels">${labels}</div>
    </div>
    ${chips ? `<div class="today-horizontal-list">${chips}</div>` : ''}
    <p class="today-foot">${footText} <button type="button" class="text-link on-dark" data-goto="schedule">전체 시간표 보기 →</button></p>
  `;
}

// 3-1. 메인 상단 인사말 (오늘 수업 수 · 마감 임박 과제 수)
function renderGreeting(data) {
  const titleEl = document.querySelector('#heroTitle');
  const dateEl = document.querySelector('#heroDate');
  const now = new Date();
  if (dateEl) dateEl.textContent = `${now.getMonth() + 1}월 ${now.getDate()}일 ${WEEKDAY_NAMES[now.getDay()]}요일`;
  if (!titleEl) return;

  const classCount = (data?.courses || []).filter((c) => c.day === now.getDay()).length;
  const urgentCount = getCombinedAssignments().filter((a) => !a.done && isUrgentDiff(a.diff)).length;

  titleEl.textContent = '';
  titleEl.append(classCount ? `오늘은 수업 ${classCount}개,` : '오늘은 수업이 없어요.', document.createElement('br'));
  const sub = document.createElement('span');
  sub.className = 'hero-sub';
  sub.textContent = urgentCount ? `마감 임박 과제 ${urgentCount}개예요.` : '급한 과제는 없어요.';
  titleEl.append(sub);
}

// ---------- 반 공통 과제 · 반 공지 (서버 공유) ----------
// 반 공통 과제와 반 공지는 서버(/api/class)에 저장돼 같은 반 모두에게 보이고,
// 추가·수정·삭제는 그 반 관리자 코드를 입력한 사람만 할 수 있습니다.
// 완료 체크는 공통 과제도 각자 브라우저에만 저장됩니다.
const ADMIN_CODE_KEY = 'campusAdminCodes_v1';
const SHARED_DONE_KEY = 'campusSharedDone_v1';
const SHARED_REFRESH_MS = 20000;

const readJSONStorage = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || {};
  } catch (e) {
    return {};
  }
};
const writeJSONStorage = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('저장 실패:', e);
  }
};

let adminCodes = readJSONStorage(ADMIN_CODE_KEY);
let sharedDone = readJSONStorage(SHARED_DONE_KEY);
let sharedState = { classKey: '', assignments: [], notices: [], adminConfigured: false, online: false };

const currentClassKey = () => `${currentDept}|${currentGrade}|${currentClass}`;
const adminCode = () => adminCodes[currentClassKey()] || '';
const isClassAdmin = () => Boolean(adminCode()) && sharedState.classKey === currentClassKey() && sharedState.adminConfigured;

async function classApi(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-admin-code': adminCode() },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || '요청에 실패했어요.');
    err.status = res.status;
    throw err;
  }
  return data;
}

// 반 공통 과제·반 공지 불러오기
let sharedRequest = 0;
async function loadSharedClassData() {
  const key = currentClassKey();
  const seq = ++sharedRequest;
  try {
    const params = new URLSearchParams({ dept: currentDept, grade: currentGrade, class: currentClass });
    const data = await classApi('GET', `/api/class?${params}`);
    if (seq !== sharedRequest || key !== currentClassKey()) return;
    sharedState = { classKey: key, assignments: data.assignments || [], notices: data.notices || [], adminConfigured: Boolean(data.adminConfigured), online: true };
  } catch (e) {
    if (seq !== sharedRequest) return;
    sharedState = { ...sharedState, classKey: key, online: false };
  }
  renderAssignments(currentClass);
  renderClassNotices();
  renderAdminPanel();
  renderGreeting(getCurrentTimetable(currentClass));
}

// 개인 과제 + 반 공통 과제를 하나의 목록으로 (마감 가까운 순)
function getCombinedAssignments() {
  const mine = (assignmentsStore[currentClass] || [])
    .filter((item) => getDiffDays(item.dueDate) >= 0)
    .map((item) => ({ kind: 'mine', ref: item, title: item.title, dueDate: item.dueDate, done: Boolean(item.done) }));
  const shared = sharedState.classKey === currentClassKey()
    ? sharedState.assignments
      .filter((a) => getDiffDays(a.dueDate) >= 0)
      .map((a) => ({ kind: 'class', id: a.id, title: a.title, dueDate: a.dueDate, done: Boolean(sharedDone[a.id]) }))
    : [];
  return [...shared, ...mine]
    .map((a) => ({ ...a, diff: getDiffDays(a.dueDate) }))
    .sort((a, b) => a.diff - b.diff);
}

// 4. 과제 목록 렌더링
// 메인 탭: 남은 과제만 간단히 / 과제 탭: 완료 체크, 마감 날짜, 수정·삭제 버튼, 필터
function renderAssignments(className) {
  const assignmentListEl = document.querySelector('#assignmentList');
  if (!assignmentListEl) return;

  // 화면을 그릴 때도 만료된 개인 과제를 제거하고 마감이 가까운 순으로 정렬합니다.
  const rawList = assignmentsStore[className] || [];
  const validList = rawList
    .filter((item) => getDiffDays(item.dueDate) >= 0)
    .sort((a, b) => getDiffDays(a.dueDate) - getDiffDays(b.dueDate));
  if (validList.length !== rawList.length) {
    assignmentsStore[className] = validList;
    saveAssignmentsStore(assignmentsStore);
  }
  const store = assignmentsStore[className] || [];

  const activeTabBtn = document.querySelector('#bottomNav button.active');
  const isAssignmentTab = activeTabBtn?.dataset.target === 'assignment';
  const admin = isClassAdmin();

  document.querySelectorAll('#assignFilter [data-filter]').forEach((btn) => {
    const on = btn.dataset.filter === assignmentFilter;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-selected', String(on));
  });

  const combined = getCombinedAssignments();
  let shown = combined;
  if (!isAssignmentTab) shown = combined.filter((a) => !a.done);
  else if (assignmentFilter === 'todo') shown = combined.filter((a) => !a.done);
  else if (assignmentFilter === 'done') shown = combined.filter((a) => a.done);

  if (shown.length === 0) {
    const emptyText = !isAssignmentTab
      ? '남은 과제가 없습니다. 과제 탭에서 새 과제를 등록해 보세요!'
      : assignmentFilter === 'done' ? '완료한 과제가 없어요.'
        : '남은 과제가 없습니다. 오른쪽에서 새 과제를 등록해 보세요!';
    assignmentListEl.innerHTML = `<li class="list-empty">${emptyText}</li>`;
  } else {
    assignmentListEl.innerHTML = shown
      .map((a) => {
        const badge = getBadgeInfo(a.diff);
        const urgentClass = isUrgentDiff(a.diff) && !a.done ? ' is-urgent' : '';
        const title = escapeHTML(a.title);
        const scope = a.kind === 'class' ? '<span class="scope-text">반 공통</span>' : '';
        const ref = a.kind === 'class' ? `data-kind="class" data-id="${a.id}"` : `data-kind="mine" data-idx="${store.indexOf(a.ref)}"`;

        if (!isAssignmentTab) {
          return `
            <li class="assign-item">
              <span class="badge dday${urgentClass}">${badge.text}</span>
              <button class="assign-title detail-link" type="button" ${ref}>${title}${scope}</button>
            </li>`;
        }

        const canEdit = a.kind === 'mine' || admin;
        return `
          <li class="assign-item is-full${a.done ? ' is-done' : ''}${a.kind === 'class' ? ' is-class' : ''}">
            <button type="button" class="assign-check" ${ref} aria-pressed="${a.done ? 'true' : 'false'}"
              aria-label="${a.done ? '완료 취소' : '완료로 표시'}">
              <span class="check-box">${a.done ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#D4FF3A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"></path></svg>' : ''}</span>
            </button>
            <span class="assign-body">
              <button class="assign-title detail-link" type="button" ${ref}>${title}${scope}</button>
              <span class="assign-due">${formatDueDate(a.dueDate)} 마감</span>
            </span>
            <span class="badge dday${urgentClass}">${a.done ? '완료' : badge.text}</span>
            ${canEdit ? `<span class="assign-actions">
              <button type="button" class="assign-edit-btn" ${ref}>수정</button>
              <button type="button" class="assign-del-btn" ${ref}>삭제</button>
            </span>` : ''}
          </li>`;
      })
      .join('');
  }

  renderUrgentAssignment(combined);
}

// 4-1. 과제 탭의 '가장 급한 과제' 카드
function renderUrgentAssignment(combined) {
  const el = document.querySelector('#urgentAssignment');
  if (!el) return;
  const target = combined.find((a) => !a.done);
  if (!target) {
    el.innerHTML = `
      <p class="urgent-label">가장 급한 과제</p>
      <p class="urgent-title">남은 과제가 없어요</p>
      <p class="urgent-due">새 과제를 추가하면 여기에 보여요.</p>`;
    return;
  }
  el.innerHTML = `
    <p class="urgent-label">가장 급한 과제${target.kind === 'class' ? ' · 반 공통' : ''}</p>
    <p class="urgent-dday${isUrgentDiff(target.diff) ? ' is-urgent' : ''}">${getBadgeInfo(target.diff).text}</p>
    <p class="urgent-title">${escapeHTML(target.title)}</p>
    <p class="urgent-due">${formatDueDate(target.dueDate)} 마감</p>`;
}

// 4-2. 반 공지 띠 (메인 탭 맨 위)
function renderClassNotices() {
  const card = document.querySelector('#classNoticeCard');
  const listEl = document.querySelector('#classNoticeList');
  const form = document.querySelector('#classNoticeForm');
  if (!card || !listEl) return;
  const notices = sharedState.classKey === currentClassKey() ? sharedState.notices : [];
  const admin = isClassAdmin();
  card.hidden = notices.length === 0 && !admin;
  if (form) form.hidden = !admin;
  const label = document.querySelector('#classNoticeLabel');
  if (label) label.textContent = `${currentClass}반 공지`;
  listEl.innerHTML = notices.length
    ? notices.map((n) => `
        <li class="class-notice-item">
          <span class="class-notice-text">${escapeHTML(n.text)}</span>
          <span class="class-notice-date">${escapeHTML(String(n.createdAt || '').slice(5, 10).replace('-', '/'))}</span>
          ${admin ? `<button type="button" class="class-notice-del" data-notice-id="${n.id}" aria-label="반 공지 삭제">
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"></path></svg></button>` : ''}
        </li>`).join('')
    : '<li class="class-notice-empty">아직 반 공지가 없어요. 아래에서 첫 공지를 올려 보세요.</li>';
}

// 4-3. 관리자 코드 입력/해제 + 과제 추가 범위(개인/반 공통) 표시
function renderAdminPanel() {
  const admin = isClassAdmin();
  const stateEl = document.querySelector('#adminState');
  const codeForm = document.querySelector('#adminCodeForm');
  const offBtn = document.querySelector('#adminOffBtn');
  const classLabel = `${currentDept} ${window.CampusData?.gradeText?.(currentGrade) || ''} ${currentClass}반`;
  if (stateEl) {
    stateEl.textContent = !sharedState.online
      ? '서버에 연결되지 않아 반 공통 과제를 불러오지 못했어요.'
      : admin
        ? `${classLabel} 관리자 모드예요. 반 공통 과제와 반 공지를 올리고 고칠 수 있어요.`
        : sharedState.adminConfigured
          ? `${classLabel} 관리자 코드를 입력하면 반 공통 과제·반 공지를 올릴 수 있어요.`
          : `${classLabel}은 아직 관리자 코드가 설정되지 않았어요. (data/admin-codes.json)`;
  }
  if (codeForm) codeForm.hidden = admin || !sharedState.adminConfigured || !sharedState.online;
  if (offBtn) offBtn.hidden = !admin;

  // 과제 추가 범위 선택: 관리자 모드일 때만 보이고, 평소에는 개인 과제로만 추가
  const scopeEl = document.querySelector('#assignScope');
  if (scopeEl) scopeEl.hidden = !admin;
  const classScopeBtn = document.querySelector('#assignScope [data-scope="class"]');
  if (classScopeBtn) {
    classScopeBtn.disabled = !admin;
    classScopeBtn.title = admin ? '' : '관리자 코드를 입력하면 선택할 수 있어요';
  }
  if (!admin && assignScope === 'class') assignScope = 'mine';
  document.querySelectorAll('#assignScope [data-scope]').forEach((btn) => {
    const on = btn.dataset.scope === assignScope;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
}

let assignScope = 'mine'; // 과제 추가 범위: 'mine' 개인 / 'class' 반 공통

// 4-4. 과제 추가 폼·목록 버튼(완료 체크·수정·삭제)·필터·관리자 이벤트 연결 (한 번만)
function initializeAssignmentControls() {
  const listEl = document.querySelector('#assignmentList');
  const form = document.querySelector('#assignmentEditorBox');
  const titleInput = document.querySelector('#newAssignTitle');
  const dateInput = document.querySelector('#newAssignDate');

  if (dateInput) {
    dateInput.min = getFutureDateString(0);
    dateInput.value = getFutureDateString(3);
  }

  document.querySelectorAll('#assignScope [data-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      assignScope = btn.dataset.scope;
      renderAdminPanel();
    });
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const subject = form.querySelector('#newAssignSubject').value.trim();
    const description = form.querySelector('#newAssignDescription').value.trim();
    const title = titleInput.value.trim();
    const dueDate = dateInput.value;
    if (!title || !dueDate) return;
    if (getDiffDays(dueDate) < 0) {
      alert('이미 지난 날짜는 등록할 수 없습니다. 오늘 이후 날짜를 선택해 주세요.');
      return;
    }
    if (assignScope === 'class' && isClassAdmin()) {
      try {
        await classApi('POST', '/api/class/assignments', { dept: currentDept, grade: currentGrade, class: currentClass, title, dueDate, subject, description });
      } catch (err) {
        alert(err.message);
        if (err.status === 403) logoutAdmin();
        return;
      }
      form.reset();
      dateInput.value = getFutureDateString(3);
      loadSharedClassData();
      return;
    }
    assignmentsStore[currentClass] = assignmentsStore[currentClass] || [];
    assignmentsStore[currentClass].push({ title, dueDate, subject, description });
    assignmentsStore[currentClass].sort((a, b) => getDiffDays(a.dueDate) - getDiffDays(b.dueDate));
    saveAssignmentsStore(assignmentsStore);
    form.reset();
    dateInput.min = getFutureDateString(0);
    dateInput.value = getFutureDateString(3);
    renderClass(currentClass);
  });

  document.querySelectorAll('#assignFilter [data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      assignmentFilter = btn.dataset.filter;
      renderAssignments(currentClass);
    });
  });

  listEl?.addEventListener('click', async (e) => {
    const btn = e.target.closest('.detail-link, .assign-check, .assign-edit-btn, .assign-del-btn');
    if (!btn) return;
    if (btn.classList.contains('detail-link')) {
      const shared = btn.dataset.kind === 'class';
      const item = shared ? sharedState.assignments.find(a => a.id === Number(btn.dataset.id)) : assignmentsStore[currentClass]?.[Number(btn.dataset.idx)];
      if (item) showAssignmentDetail(item, shared ? sharedDone[item.id] : item.done);
      return;
    }
    const isCheck = btn.classList.contains('assign-check');
    const isEdit = btn.classList.contains('assign-edit-btn');

    // ----- 반 공통 과제 -----
    if (btn.dataset.kind === 'class') {
      const id = Number(btn.dataset.id);
      const target = sharedState.assignments.find((a) => a.id === id);
      if (!target) return;
      if (isCheck) {
        if (sharedDone[id]) delete sharedDone[id];
        else sharedDone[id] = true;
        writeJSONStorage(SHARED_DONE_KEY, sharedDone);
        renderClass(currentClass);
        return;
      }
      try {
        if (isEdit) {
          const newTitle = prompt('수정할 반 공통 과제 제목을 입력하세요:', target.title);
          if (newTitle === null || !newTitle.trim()) return;
          const newDate = prompt('마감 날짜를 입력하세요 (YYYY-MM-DD 형식):', target.dueDate);
          if (newDate === null || !/^\d{4}-\d{2}-\d{2}$/.test(newDate.trim())) {
            if (newDate !== null) alert('날짜 형식이 올바르지 않습니다. (예: 2026-12-05)');
            return;
          }
          await classApi('PUT', `/api/class/assignments/${id}`, { title: newTitle.trim(), dueDate: newDate.trim() });
        } else {
          if (!confirm(`반 전체에서 '${target.title}' 과제를 삭제할까요?`)) return;
          await classApi('DELETE', `/api/class/assignments/${id}`);
        }
      } catch (err) {
        alert(err.message);
        if (err.status === 403) logoutAdmin();
        return;
      }
      loadSharedClassData();
      return;
    }

    // ----- 개인 과제 -----
    const idx = Number(btn.dataset.idx);
    const list = assignmentsStore[currentClass] || [];
    const target = list[idx];
    if (!target) return;

    if (isCheck) {
      target.done = !target.done;
      saveAssignmentsStore(assignmentsStore);
      renderClass(currentClass);
      return;
    }

    if (isEdit) {
      const newTitle = prompt('수정할 과제 제목을 입력하세요:', target.title);
      if (newTitle === null || !newTitle.trim()) return;
      const newDate = prompt('마감 날짜를 입력하세요 (YYYY-MM-DD 형식):', target.dueDate);
      if (newDate === null || !/^\d{4}-\d{2}-\d{2}$/.test(newDate.trim())) {
        if (newDate !== null) alert('날짜 형식이 올바르지 않습니다. (예: 2026-12-05)');
        return;
      }
      if (getDiffDays(newDate.trim()) < 0) {
        alert('이미 지난 날짜로 수정하면 즉시 만료 삭제됩니다. 오늘 이후 날짜를 입력해 주세요.');
        return;
      }
      list[idx] = { ...target, title: newTitle.trim(), dueDate: newDate.trim() };
      list.sort((a, b) => getDiffDays(a.dueDate) - getDiffDays(b.dueDate));
      saveAssignmentsStore(assignmentsStore);
      renderClass(currentClass);
      return;
    }

    if (confirm(`${target.title} 과제를 삭제할까요?`)) {
      list.splice(idx, 1);
      saveAssignmentsStore(assignmentsStore);
      renderClass(currentClass);
    }
  });

  // 관리자 코드 입력
  document.querySelector('#adminCodeForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.querySelector('#adminCodeInput');
    const code = input.value.trim();
    if (!code) return;
    const key = currentClassKey();
    adminCodes[key] = code;
    try {
      await classApi('POST', '/api/class/verify', { dept: currentDept, grade: currentGrade, class: currentClass });
    } catch (err) {
      delete adminCodes[key];
      alert(err.message);
      return;
    }
    writeJSONStorage(ADMIN_CODE_KEY, adminCodes);
    input.value = '';
    assignScope = 'class';
    renderAdminPanel();
    renderAssignments(currentClass);
    renderClassNotices();
  });

  document.querySelector('#adminOffBtn')?.addEventListener('click', () => {
    if (confirm('이 반의 관리자 모드를 끌까요? (다시 켜려면 코드를 입력해야 해요)')) logoutAdmin();
  });

  // 반 공지 쓰기 / 삭제
  document.querySelector('#classNoticeForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.querySelector('#classNoticeInput');
    const text = input.value.trim();
    if (!text) return;
    try {
      await classApi('POST', '/api/class/notices', { dept: currentDept, grade: currentGrade, class: currentClass, text });
    } catch (err) {
      alert(err.message);
      if (err.status === 403) logoutAdmin();
      return;
    }
    input.value = '';
    loadSharedClassData();
  });
  document.querySelector('#classNoticeList')?.addEventListener('click', async (e) => {
    const del = e.target.closest('.class-notice-del');
    if (!del) return;
    if (!confirm('이 반 공지를 삭제할까요?')) return;
    try {
      await classApi('DELETE', `/api/class/notices/${del.dataset.noticeId}`);
    } catch (err) {
      alert(err.message);
      return;
    }
    loadSharedClassData();
  });

  setInterval(loadSharedClassData, SHARED_REFRESH_MS);
}

function logoutAdmin() {
  delete adminCodes[currentClassKey()];
  writeJSONStorage(ADMIN_CODE_KEY, adminCodes);
  assignScope = 'mine';
  renderAdminPanel();
  renderAssignments(currentClass);
  renderClassNotices();
}

// 5. 내 시간표 편집 (수업 추가·삭제, localStorage 저장)
// 기본 시간표 위에 개인 편집 데이터를 적용해 현재 화면을 다시 렌더링합니다.
const CUSTOM_TIMETABLE_KEY = 'campusCustomTimetable_v1';
const DAY_NAMES = ['', '월', '화', '수', '목', '금'];

// 과목명 등 사용자가 입력한 문자열을 HTML에 삽입하기 전에 안전하게 처리합니다.
function escapeHTML(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

function loadCustomTimetables() {
  try {
    return JSON.parse(localStorage.getItem(CUSTOM_TIMETABLE_KEY)) || {};
  } catch (e) {
    console.warn('내 시간표 로드 실패:', e);
    return {};
  }
}

function saveCustomTimetables() {
  try {
    localStorage.setItem(CUSTOM_TIMETABLE_KEY, JSON.stringify(customTimetables));
  } catch (e) {
    console.warn('내 시간표 저장 실패:', e);
  }
}

let customTimetables = loadCustomTimetables();
let isTimetableEditing = false; // '시간표 수정' 버튼을 눌렀을 때만 true
let editingCourseIdx = null; // 수정 중인 수업 번호 (null이면 새 수업 추가)
const profileKey = (cls, dept = currentDept, grade = currentGrade) => `${dept}|${grade}|${cls}`;

// 편집한 시간표가 있으면 그것을, 없으면 학과 기본 시간표를 사용
function getCourses(cls, dept = currentDept, grade = currentGrade) {
  const custom = customTimetables[profileKey(cls, dept, grade)];
  if (custom) return custom.map((c) => ({ ...c }));
  return window.CampusData?.getDefaultCourses?.(dept, grade, cls) || [];
}

function getCurrentTimetable(cls) {
  const courses = getCourses(cls);
  const table = window.CampusData.makeTimetable(courses);
  // 사용자가 입력한 과목명은 화면에 넣기 전에 이스케이프
  table.rows = table.rows.map((row) => row.map((cell, idx) => (idx === 0 ? cell : escapeHTML(cell))));
  const label = `${currentDept} ${window.CampusData.gradeText(currentGrade)} ${cls}반`;
  const isCustom = Boolean(customTimetables[profileKey(cls)]);
  const hasDefault = (window.CampusData.getDefaultCourses(currentDept, currentGrade, cls) || []).length > 0;
  if (isCustom) table.note = `${label} · 내가 편집한 시간표입니다.`;
  else if (hasDefault) table.note = `2026학년도 2학기 ${label} 시간표 (08.06 기준)`;
  else table.note = `${label} 기본 시간표가 없어요. '시간표 수정' 버튼을 눌러 듣는 수업을 추가해 보세요.`;
  return { ...table, courses, isCustom };
}

function saveCourses(cls, courses) {
  customTimetables[profileKey(cls)] = courses.map(({ day, hour, span, name, prof }) => ({ day, hour, span, name, prof }));
  saveCustomTimetables();
  afterTimetableChange();
}

// 시간표 변경을 저장한 뒤 시간표와 교수 랭킹을 다시 그립니다.
function afterTimetableChange() {
  renderClass(currentClass);
  window.CampusFeatures.renderProfessorRanking?.();
}

// 현재 학년(모든 반)의 시간표에 있는 교수님 목록 → 교수님 랭킹에서 사용
function getGradeProfessors() {
  const classes = new Set(window.CampusData?.getClassList?.(currentDept, currentGrade) || []);
  Object.keys(customTimetables).forEach((key) => {
    const [dept, grade, cls] = key.split('|');
    if (dept === currentDept && grade === currentGrade) classes.add(cls);
  });
  const byProf = new Map();
  classes.forEach((cls) => {
    getCourses(cls).forEach((course) => {
      const prof = (course.prof || '').trim();
      if (!prof) return;
      if (!byProf.has(prof)) byProf.set(prof, new Set());
      byProf.get(prof).add(course.name);
    });
  });
  return Array.from(byProf, ([name, subjects]) => ({ name, subjects: Array.from(subjects) }));
}

// 5-1. 수정 버튼·수업 추가 폼 상태 갱신 (시간표 탭에서만 표시)
function renderTimetableEditor(isScheduleTab, isCustom) {
  const timetableEl = document.querySelector('#timetable');
  const toggleBtn = document.querySelector('#ttEditToggle');
  const editor = document.querySelector('#timetableEditor');
  if (toggleBtn) {
    toggleBtn.textContent = isTimetableEditing ? '수정 완료' : '시간표 수정';
    toggleBtn.classList.toggle('primary', !isTimetableEditing);
    toggleBtn.classList.toggle('lime', isTimetableEditing);
  }
  timetableEl?.classList.toggle('editing', isTimetableEditing);
  if (editor) {
    editor.style.display = isScheduleTab && isTimetableEditing ? 'flex' : 'none';
    const resetBtn = editor.querySelector('#ttReset');
    if (resetBtn) resetBtn.style.display = isCustom ? '' : 'none';
    const isEditingCourse = editingCourseIdx !== null;
    const titleEl = editor.querySelector('#ttEditorTitle');
    if (titleEl) titleEl.textContent = isEditingCourse ? '수업 수정' : '수업 추가';
    const submitBtn = editor.querySelector('#ttSubmit');
    if (submitBtn) submitBtn.textContent = isEditingCourse ? '수정 저장' : '추가';
    const deleteBtn = editor.querySelector('#ttDelete');
    if (deleteBtn) deleteBtn.style.display = isEditingCourse ? '' : 'none';
    const cancelBtn = editor.querySelector('#ttCancel');
    if (cancelBtn) cancelBtn.style.display = isEditingCourse ? '' : 'none';
  }
}

// 수정할 수업 정보를 폼에 채우기
function fillTimetableEditor(course) {
  const editor = document.querySelector('#timetableEditor');
  if (!editor || !course) return;
  editor.querySelector('#ttName').value = course.name || '';
  editor.querySelector('#ttProf').value = course.prof || '';
  editor.querySelector('#ttDay').value = String(course.day);
  editor.querySelector('#ttStart').value = String(course.hour);
  editor.querySelector('#ttEnd').value = String(course.hour + course.span);
}

// 폼을 '새 수업 추가' 상태로 비우기
function clearTimetableEditor() {
  const editor = document.querySelector('#timetableEditor');
  editingCourseIdx = null;
  if (!editor) return;
  editor.querySelector('#ttName').value = '';
  editor.querySelector('#ttProf').value = '';
}

// 5-2. 시간표 편집 이벤트 연결 (한 번만)
function initializeTimetableEditor() {
  const timetableEl = document.querySelector('#timetable');
  const toggleBtn = document.querySelector('#ttEditToggle');
  const editor = document.querySelector('#timetableEditor');
  if (!timetableEl || !editor) return;

  toggleBtn?.addEventListener('click', () => {
    isTimetableEditing = !isTimetableEditing;
    if (!isTimetableEditing) clearTimetableEditor();
    renderClass(currentClass);
  });

  editor.querySelector('#ttStart').addEventListener('change', (e) => {
    const endSel = editor.querySelector('#ttEnd');
    if (Number(endSel.value) <= Number(e.target.value)) endSel.value = String(Number(e.target.value) + 1);
  });

  // 새 수업의 시간 범위와 기존 수업 중복을 검사한 뒤 저장합니다.
  editor.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = editor.querySelector('#ttName').value.trim();
    const prof = editor.querySelector('#ttProf').value.trim().replace(/\s*교수님$/, '');
    const day = Number(editor.querySelector('#ttDay').value);
    const hour = Number(editor.querySelector('#ttStart').value);
    const end = Number(editor.querySelector('#ttEnd').value);
    if (!name) return;
    if (end <= hour) {
      alert('끝 시간은 시작 시간보다 늦어야 해요.');
      return;
    }
    const courses = getCourses(currentClass);
    const isEditingCourse = editingCourseIdx !== null && courses[editingCourseIdx];
    // 수정 중인 수업 자신은 겹침 검사에서 제외
    const clash = courses.find((c, i) => (!isEditingCourse || i !== editingCourseIdx) && c.day === day && hour < c.hour + c.span && c.hour < end);
    if (clash) {
      alert(`${DAY_NAMES[day]}요일 ${clash.hour}시에 '${clash.name}' 수업과 시간이 겹쳐요.`);
      return;
    }
    if (isEditingCourse) {
      courses[editingCourseIdx] = { day, hour, span: end - hour, name, prof };
    } else {
      courses.push({ day, hour, span: end - hour, name, prof });
    }
    clearTimetableEditor();
    saveCourses(currentClass, courses);
  });

  // 수정 중인 수업 삭제
  editor.querySelector('#ttDelete').addEventListener('click', () => {
    const courses = getCourses(currentClass);
    const target = courses[editingCourseIdx];
    if (!target) return;
    if (!confirm(`'${target.name}' 수업을 시간표에서 삭제할까요?`)) return;
    courses.splice(editingCourseIdx, 1);
    clearTimetableEditor();
    saveCourses(currentClass, courses);
  });

  // 수정 취소 → 새 수업 추가 상태로
  editor.querySelector('#ttCancel').addEventListener('click', () => {
    clearTimetableEditor();
    renderClass(currentClass);
  });

  editor.querySelector('#ttReset').addEventListener('click', () => {
    if (!confirm('편집한 내용을 지우고 기본 시간표로 되돌릴까요?')) return;
    clearTimetableEditor();
    delete customTimetables[profileKey(currentClass)];
    saveCustomTimetables();
    afterTimetableChange();
  });

  // 시간표 칸 클릭: 수업 삭제 / 빈 칸은 추가 폼 자동 입력 (수정 모드일 때만 data 속성이 붙음)
  const handleGridAction = (e) => {
    const courseCell = e.target.closest('[data-course-idx]');
    if (courseCell) {
      const courses = getCourses(currentClass);
      const idx = Number(courseCell.dataset.courseIdx);
      const target = courses[idx];
      if (!target) return;
      editingCourseIdx = idx;
      fillTimetableEditor(target);
      renderClass(currentClass);
      editor.querySelector('#ttName').focus();
      return;
    }
    const slot = e.target.closest('[data-slot-day]');
    if (slot) {
      if (editingCourseIdx !== null) {
        clearTimetableEditor();
        renderClass(currentClass);
      }
      editor.querySelector('#ttDay').value = slot.dataset.slotDay;
      editor.querySelector('#ttStart').value = slot.dataset.slotHour;
      editor.querySelector('#ttEnd').value = String(Number(slot.dataset.slotHour) + 1);
      editor.querySelector('#ttName').focus();
    }
  };
  timetableEl.addEventListener('click', handleGridAction);
  timetableEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      if (e.target.closest('[data-course-idx], [data-slot-day]')) {
        e.preventDefault();
        handleGridAction(e);
      }
    }
  });
}

// 6. 반 선택에 따른 시간표 및 과제 전체 갱신
// 학과에 따라 A/B 외의 반 이름도 올 수 있으므로 현재 학과의 반 목록을 사용합니다.
function renderClass(className) {
  currentClass = className;
  const data = getCurrentTimetable(className);
  if (!data) return;
  renderTodayHorizontal(className, data);
  const mainEl = document.querySelector('main');
  const isScheduleTab = mainEl?.dataset.view === 'schedule';
  const timetableCard = document.querySelector('#timetable')?.closest('.card');
  const headingEl = timetableCard ? timetableCard.querySelector('h2') : null;
  if (headingEl) {
    headingEl.innerHTML = `<span id="classTitle">${className}반</span> 이번 학기 시간표`;
  }
  const assignmentTitleEl = document.querySelector('#assignmentTitle');
  if (assignmentTitleEl) assignmentTitleEl.textContent = `${className}반`;
  const statusEl = document.querySelector('#classStatus');
  if (statusEl) {
    const currentText = statusEl.textContent;
    if (currentText.includes('학년')) {
      statusEl.textContent = currentText.replace(/\S+반$/, `${className}반`);
    } else {
      statusEl.textContent = `현재 ${className}반 정보를 보고 있어요.`;
    }
  }
  const noteEl = document.querySelector('#classNote');
  if (noteEl) noteEl.textContent = data.note;
  // 시간표 탭을 벗어나거나 반이 바뀌면 수정 모드·선택한 수업 초기화
  if (!isScheduleTab) isTimetableEditing = false;
  if (!isTimetableEditing || className !== renderClass.lastClass) editingCourseIdx = null;
  renderClass.lastClass = className;
  const timetableEl = document.querySelector('#timetable');
  if (timetableEl) timetableEl.innerHTML = buildWeeklyTimetable(data.courses, isTimetableEditing);
  renderWeekSummary(data.courses);
  renderTimetableEditor(isScheduleTab, data.isCustom);
  renderAssignments(className);
  renderGreeting(data);
  renderClassNotices();
  renderAdminPanel();
  // 반이 바뀌었으면 그 반의 공통 과제·반 공지 새로 불러오기
  if (sharedState.classKey !== currentClassKey()) loadSharedClassData();
  document.querySelectorAll('[data-class]').forEach((button) => {
    button.classList.toggle('active', button.dataset.class === className);
  });
  document.dispatchEvent(new CustomEvent('campus:rendered'));
}

// 7. 상단 반 전환 버튼을 학과·학년에 맞게 다시 만들기 (예: 3학년 → SAP반/SW반)
function renderClassButtons() {
  const switchEl = document.querySelector('.class-switch');
  if (!switchEl) return;
  switchEl.querySelectorAll('[data-class]').forEach((btn) => btn.remove());
  const setupBtn = switchEl.querySelector('#openSetupBtn');
  const classList = window.CampusData?.getClassList?.(currentDept, currentGrade) || ['A', 'B'];
  classList.forEach((cls) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'light';
    btn.dataset.class = cls;
    btn.textContent = `${cls}반`;
    switchEl.insertBefore(btn, setupBtn);
  });
}

// 8. 소속(학과·학년·반) 변경 시 시간표 갱신
function setScheduleProfile(profile) {
  currentDept = profile.dept;
  currentGrade = profile.grade;
  renderClassButtons();
  const classList = window.CampusData?.getClassList?.(currentDept, currentGrade) || ['A', 'B'];
  renderClass(classList.includes(profile.className) ? profile.className : classList[0]);
}

function initializeClassSchedule() {
  // 반 버튼은 다시 만들어지므로 이벤트 위임으로 처리
  document.addEventListener('click', (e) => {
    const button = e.target.closest('.class-switch [data-class]');
    if (button) renderClass(button.dataset.class);
  });
  document.querySelectorAll('#bottomNav button').forEach((navBtn) => {
    navBtn.addEventListener('click', () => setTimeout(() => renderClass(currentClass), 0));
  });
  initializeAssignmentControls();
  initializeTimetableEditor();
  renderClassButtons();
  renderClass('A');
  // 1분마다 '지금/다음 수업'과 현재 시각 표시를 갱신
  setInterval(() => renderTodayHorizontal(currentClass, getCurrentTimetable(currentClass)), 60000);
}

window.CampusFeatures.initializeClassSchedule = initializeClassSchedule;
window.CampusFeatures.setScheduleProfile = setScheduleProfile;
window.CampusFeatures.getGradeProfessors = getGradeProfessors;
window.CampusFeatures.getScheduleProfile = () => ({ dept: currentDept, grade: currentGrade, className: currentClass });

function showAssignmentDetail(item, done) {
  const fields = [['과목명', item.subject || '미등록'], ['마감일', item.dueDate], ['과제 내용', item.description || '미등록'], ['제출 상태 (내가 표시)', done ? '제출 완료로 표시' : '제출 완료 표시 없음']];
  openRecordDetail(item.title, '<dl>' + fields.map(([label, value]) => '<dt>' + label + '</dt><dd>' + escapeHTML(value) + '</dd>').join('') + '</dl>');
}
