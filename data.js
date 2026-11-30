// 공통 데이터 파일: 학식·시간표·초기 과제와 맛집 지도 데이터를 제공하고 관련 화면을 초기화합니다.
window.CampusData = window.CampusData || {};
window.CampusFeatures = window.CampusFeatures || {};

// 1. 요일별(월~금) 학생회관 식당 학식 메뉴 데이터
window.CampusData.weeklyMeals = {
  1: { // 월요일
    breakfast: { title: '조식 · 08:00 ~ 09:00', main: '흰쌀밥 · 북엇국 · 계란말이', side: '배추김치 · 그린샐러드 · 우유', kcal: '610 kcal' },
    lunch:     { title: '중식 · 11:30 ~ 13:30', main: '제육덮밥 · 유부장국 · 미니돈까스', side: '단무지 · 배추김치 · 요구르트', kcal: '840 kcal' },
    dinner:    { title: '석식 · 17:00 ~ 18:30', main: '현미밥 · 김치찌개 · 동그랑땡전', side: '콩나물무침 · 깍두기 · 숭늉', kcal: '750 kcal' }
  },
  2: { // 화요일
    breakfast: { title: '조식 · 08:00 ~ 09:00', main: '야채죽 · 토스트 & 딸기잼 · 삶은달걀', side: '오이피클 · 배추김치 · 오렌지주스', kcal: '560 kcal' },
    lunch:     { title: '중식 · 11:30 ~ 13:30', main: '치킨마요덮밥 · 우동국물 · 타코야끼', side: '배추김치 · 콘샐러드 · 탄산음료', kcal: '880 kcal' },
    dinner:    { title: '석식 · 17:00 ~ 18:30', main: '흰쌀밥 · 순두부찌개 · 고등어구이', side: '시금치나물 · 배추김치', kcal: '720 kcal' }
  },
  3: { // 수요일
    breakfast: { title: '조식 · 08:00 ~ 09:00', main: '흰쌀밥 · 소고기무국 · 소시지야채볶음', side: '김구이 · 배추김치 · 두유', kcal: '630 kcal' },
    lunch:     { title: '중식 · 11:30 ~ 13:30', main: '등심돈까스 · 크림스프 · 후실리샐러드', side: '양배추샐러드 · 깍두기 · 피클', kcal: '910 kcal' },
    dinner:    { title: '석식 · 17:00 ~ 18:30', main: '잡곡밥 · 된장찌개 · 간장불고기', side: '어묵볶음 · 배추김치', kcal: '760 kcal' }
  },
  4: { // 목요일
    breakfast: { title: '조식 · 08:00 ~ 09:00', main: '흰쌀밥 · 콩나물해장국 · 스팸구이', side: '무말랭이 · 배추김치 · 우유', kcal: '620 kcal' },
    lunch:     { title: '중식 · 11:30 ~ 13:30', main: '소불고기비빔밥 · 미소된장국 · 계란후라이', side: '약고추장 · 백김치 · 매실차', kcal: '790 kcal' },
    dinner:    { title: '석식 · 17:00 ~ 18:30', main: '흰쌀밥 · 부대찌개 · 잡채어묵바', side: '감자채볶음 · 깍두기', kcal: '810 kcal' }
  },
  5: { // 금요일
    breakfast: { title: '조식 · 08:00 ~ 09:00', main: '모닝빵 · 스크램블에그 · 감자샐러드', side: '콘치즈 · 배추김치 · 초코우유', kcal: '590 kcal' },
    lunch:     { title: '중식 · 11:30 ~ 13:30', main: '카레라이스 · 가쓰오장국 · 새우튀김(2p)', side: '락교 · 배추김치 · 요구르트', kcal: '830 kcal' },
    dinner:    { title: '석식 · 17:00 ~ 18:30', main: '흰쌀밥 · 닭개장 · 만두강정', side: '부추무침 · 깍두기', kcal: '740 kcal' }
  }
};

// 하위 호환용 기본 meals 객체 유지
window.CampusData.meals = window.CampusData.weeklyMeals[1];

// 2. 학과 · 학년 · 반별 기본 시간표 데이터
// 수업 한 개 = [요일(1=월 ~ 5=금), 시작 시각(9~17시), 연속 교시 수, 과목명, 교수님]
window.CampusData.TIMETABLE_HOURS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];

// 2026학년도 2학기 스마트소프트웨어학과 강의시간표(08.06 기준)
// ※ 정보통신 '신규강사'는 학과 홈페이지 교수 소개(정보통신 담당)를 참고해 하현태 교수님으로 표기
window.CampusData.timetables = {
  '스마트소프트웨어학과': {
    '1': {
      A: [
        [1, 9, 4, 'C 프로그래밍', '이승익'], [1, 14, 1, '디지털문해', '정선미'],
        [2, 9, 3, '자료구조', '김영수'],
        [3, 9, 4, '리눅스', '최재영'], [3, 14, 1, 'Git', '이재범'],
        [4, 9, 4, 'JavaScript', '변유찬'], [4, 14, 4, '정보통신', '하현태']
      ],
      B: [
        [1, 9, 4, '정보통신', '하현태'], [1, 15, 1, '디지털문해', '정선미'],
        [2, 9, 4, '리눅스', '최재영'], [2, 14, 3, '자료구조', '김영수'],
        [3, 9, 4, 'JavaScript', '변유찬'], [3, 15, 1, 'Git', '이재범'],
        [4, 9, 4, 'C 프로그래밍', '이승익']
      ]
    },
    '2': {
      A: [
        [1, 13, 1, '창업과기업가정신', '최은아'], [1, 14, 4, 'React', '김범준'],
        [3, 9, 4, '데이터베이스실습', '이재범'],
        [4, 9, 3, 'ERPSim', '이덕기'], [4, 14, 4, '알고리즘', '김형건'],
        [5, 9, 2, 'JAVA심화', '안진희'], [5, 11, 2, 'JAVA프로그래밍심화', '안진희']
      ],
      B: [
        [1, 9, 3, 'ERPSim', '이덕기'], [1, 13, 1, '창업과기업가정신', '최은아'], [1, 14, 4, 'React', '김범준'],
        [4, 9, 4, '알고리즘', '김형건'],
        [5, 9, 4, '데이터베이스실습', '이재범'], [5, 14, 2, 'JAVA심화', '안진희'], [5, 16, 2, 'JAVA프로그래밍심화', '안진희']
      ]
    },
    '3': {
      SAP: [
        [1, 9, 4, '정보처리공학', '조소현'], [1, 14, 4, 'Fiori기초', '변유찬'],
        [4, 9, 4, 'ABAP프로그래밍 심화', '김범준'], [4, 14, 4, '캡스톤디자인', '김영수'],
        [5, 9, 4, '클라우드컴퓨팅', '김범준']
      ],
      SW: [
        [1, 14, 4, '정보처리공학', '조소현'],
        [2, 9, 4, '임베디드 프로그래밍', '이재범'],
        [3, 9, 4, '클라우드컴퓨팅', '김범준'],
        [4, 9, 4, 'Spring', '이재범'], [4, 14, 4, '캡스톤디자인', '김영수']
      ]
    },
    // 전공심화과정
    '심화': {
      SAP: [
        [1, 9, 4, 'AI 비즈니스모델', '하병국'],
        [2, 9, 4, 'AI 융합캡스톤디자인', '이덕기'],
        [3, 9, 4, 'SAP MM', '이덕기'], [3, 14, 4, 'SAP ABAP 프로젝트', '김영수']
      ],
      SW: [
        [1, 14, 4, 'AI 비즈니스모델', '하병국'],
        [2, 9, 4, 'AI 융합캡스톤디자인', '이덕기'],
        [3, 9, 4, '컴퓨터비전', '이승익'],
        [5, 9, 4, '소프트웨어 테스팅', '김영수']
      ]
    }
  }
};

// 학과·학년에 맞는 반 목록 (시간표가 있으면 그 반들, 없으면 A/B반)
window.CampusData.getClassList = function (dept, grade) {
  const byGrade = window.CampusData.timetables?.[dept]?.[grade];
  return byGrade ? Object.keys(byGrade) : ['A', 'B'];
};

// 학과·학년·반의 기본 수업 목록 (객체 배열로 변환, 없으면 빈 배열)
window.CampusData.getDefaultCourses = function (dept, grade, className) {
  const list = window.CampusData.timetables?.[dept]?.[grade]?.[className] || [];
  return list.map(([day, hour, span, name, prof]) => ({ day, hour, span, name, prof: prof || '' }));
};

// 수업 목록 → 표 그리기용 rows / spans / cells 생성
window.CampusData.makeTimetable = function (courses) {
  const rows = window.CampusData.TIMETABLE_HOURS.map((time) => [time, '', '', '', '', '']);
  const spans = {};
  const cells = {};
  courses.forEach((course, idx) => {
    const rowIndex = course.hour - 9;
    if (!rows[rowIndex]) return;
    const key = `${rowIndex}-${course.day}`;
    rows[rowIndex][course.day] = course.name;
    cells[key] = { ...course, idx };
    if (course.span > 1) spans[key] = course.span;
  });
  return { rows, spans, cells };
};

window.CampusData.gradeText = (grade) => (grade === '심화' ? '심화과정' : `${grade}학년`);

// 3. 반별 과제 초기 데이터
// 사용자가 과제를 저장하지 않은 경우 schedule.js가 이 목록을 첫 화면 데이터로 사용합니다.
window.CampusData.classData = {
  A: {
    assignments: [
      ['C프로그래밍 실습 과제', 'D-3', '#ef4444'],
      ['자료구조실습 연결 리스트 구현', 'D-6', '#f59e0b'],
      ['JavaScript 팀프로젝트 초안', 'D-8', '#2563eb']
    ]
  },
  B: {
    assignments: [
      ['리눅스실습 파일 권한 과제', 'D-2', '#ef4444'],
      ['Git 브랜치 실습 보고서', 'D-5', '#f59e0b'],
      ['정보통신 퀴즈', 'D-9', '#2563eb']
    ]
  }
};

// 4. 학식 탭 전환 및 실시간 운영 상태 표시 기능
// 현재 요일·시간에 맞춰 식단을 선택하고 운영 여부를 표시합니다.
function getMealStatus(mealKey) {
  const now = new Date();
  const min = now.getHours() * 60 + now.getMinutes();

  if (mealKey === 'breakfast') {
    if (min < 480) return { text: '운영전', color: '#64748b', bg: '#f1f5f9' };
    if (min <= 540) return { text: '운영중', color: '#16a34a', bg: '#dcfce7' };
    return { text: '운영종료', color: '#dc2626', bg: '#fee2e2' };
  }
  if (mealKey === 'lunch') {
    if (min < 690) return { text: '준비중', color: '#2563eb', bg: '#dbeafe' };
    if (min <= 810) return { text: '운영중', color: '#16a34a', bg: '#dcfce7' };
    return { text: '운영종료', color: '#dc2626', bg: '#fee2e2' };
  }
  if (min < 1020) return { text: '운영예정', color: '#2563eb', bg: '#dbeafe' };
  if (min <= 1110) return { text: '운영중', color: '#16a34a', bg: '#dcfce7' };
  return { text: '운영종료', color: '#dc2626', bg: '#fee2e2' };
}

function showMeal(mealKey) {
  const panel = document.querySelector('#mealPanel');
  if (!panel) return;

  const now = new Date();
  const day = now.getDay(); // 0:일 ~ 6:토
  const dayNames = new Array('일', '월', '화', '수', '목', '금', '토');
  const dateLabel = `${now.getMonth() + 1}월 ${now.getDate()}일 (${dayNames.at(day)})`;

  document.querySelectorAll('.meal-tab').forEach((button) => {
    button.classList.toggle('active', button.dataset.meal === mealKey);
  });

  // 주말 휴무 처리
  if (day === 0 || day === 6) {
    panel.innerHTML = `
      <strong>${dateLabel} · 학생회관 식당 휴무</strong>
      <p class="muted" style="margin-top:6px;">주말 및 공휴일은 학생식당을 운영하지 않습니다. 교내 편의점 또는 기숙사 식당을 이용해 주세요.</p>
    `;
    return;
  }

  const todayMeals = window.CampusData?.weeklyMeals?.[day] || window.CampusData?.meals;
  const meal = todayMeals?.[mealKey];
  if (!meal) return;

  const status = getMealStatus(mealKey);

  panel.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
      <div>
        <strong>${meal.title}</strong>
        <span class="muted" style="font-size:0.78rem; margin-left:4px;">${dateLabel}</span>
      </div>
      <span style="font-size:0.74rem; font-weight:800; padding:3px 9px; border-radius:999px; color:${status.color}; background:${status.bg}; white-space:nowrap;">${status.text}</span>
    </div>
    <p style="font-weight:600; color:#0f172a;">🍽️ ${meal.main}</p>
    <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px; padding-top:8px; border-top:1px dashed #cbd5e1; font-size:0.84rem;">
      <span class="muted">반찬: ${meal.side}</span>
      <span style="font-weight:700; color:#2563eb; background:#eff6ff; padding:2px 8px; border-radius:6px; white-space:nowrap;">${meal.kcal || ''}</span>
    </div>
  `;
}

function initializeMealMenu() {
  document.querySelectorAll('.meal-tab').forEach((button) => {
    button.addEventListener('click', () => showMeal(button.dataset.meal));
  });

  // 현재 시간대에 맞는 끼니 자동 선택 (09:30 이전 조식, 14:30 이전 중식, 이후 석식)
  const now = new Date();
  const totalMin = now.getHours() * 60 + now.getMinutes();

  let defaultMeal = 'breakfast';
  if (totalMin > 570 && totalMin <= 870) {
    defaultMeal = 'lunch';
  } else if (totalMin > 870) {
    defaultMeal = 'dinner';
  }

  showMeal(defaultMeal);
}

window.CampusFeatures.initializeMealMenu = initializeMealMenu;


// ==========================================================================
// 5. 연암공대 주변 맛집 지도 데이터 및 기능 (food.html 전용)
// ==========================================================================
// 음식점 좌표와 설명을 지도 핀, 검색 목록, 상세 정보 화면에서 함께 사용합니다.
window.CampusData.nearbyPlaces = new Array(
  {
    id: 1,
    name: '가좌 한솥도시락 연암공대점',
    cat: '혼밥',
    menu: '치킨마요 · 돈까스도련님 · 왕카레돈까스',
    price: '4,500 ~ 7,500원',
    dist: '정문 도보 2분',
    hours: '09:00 ~ 20:30',
    tip: '공강 30분 컷 가능! 점심 피크시간엔 미리 주문 추천',
    x: 195,
    y: 230
  },
  {
    id: 2,
    name: '정문 앞 뚝배기 국밥·찌개',
    cat: '한식',
    menu: '돼지국밥 · 얼큰순두부찌개 · 제육볶음정식',
    price: '7,500 ~ 9,000원',
    dist: '정문 도보 3분',
    hours: '10:00 ~ 21:00',
    tip: '공기밥 무한리필! 추운 날이나 해장할 때 최고 인기',
    x: 265,
    y: 295
  },
  {
    id: 3,
    name: '가좌동 수제 돈까스 & 카레',
    cat: '양식',
    menu: '등심돈까스 · 치즈롤까스 · 반반카레',
    price: '8,500 ~ 10,500원',
    dist: '정문 도보 4분',
    hours: '11:00 ~ 20:00 (브레이크 15~17시)',
    tip: '바삭한 일식 돈까스 맛집, 점심엔 웨이팅 조금 있음',
    x: 375,
    y: 225
  },
  {
    id: 4,
    name: '캠퍼스 분식 & 김밥천국',
    cat: '혼밥',
    menu: '참치김밥 · 치즈라볶이 · 오므라이스',
    price: '4,000 ~ 7,500원',
    dist: '정문 도보 3분',
    hours: '08:30 ~ 21:00',
    tip: '아침 수업 전 김밥 포장하기 딱 좋은 위치',
    x: 255,
    y: 225
  },
  {
    id: 5,
    name: '메가MGC커피 연암공대점',
    cat: '카페',
    menu: '아이스 아메리카노 · 큐브라떼 · 크로플',
    price: '2,000 ~ 4,500원',
    dist: '정문 도보 2분',
    hours: '08:00 ~ 22:00',
    tip: '등굣길 테이크아웃 성지, 가성비 대용량 음료',
    x: 175,
    y: 295
  },
  {
    id: 6,
    name: '가좌동 엄마손 백반집',
    cat: '한식',
    menu: '오늘의 가정식 백반 · 고등어구이 정식',
    price: '8,000원',
    dist: '정문 도보 5분',
    hours: '11:00 ~ 19:30',
    tip: '매일 반찬 6가지가 바뀌어서 학식 질릴 때 추천',
    x: 435,
    y: 295
  },
  {
    id: 7,
    name: '우동 & 덮밥 전문점 멘야',
    cat: '양식',
    menu: '규동 · 가츠동 · 새우튀김우동',
    price: '7,500 ~ 9,500원',
    dist: '정문 도보 6분',
    hours: '11:00 ~ 20:30',
    tip: '1인 바 테이블 좌석이 잘 되어 있어 혼밥하기 편함',
    x: 535,
    y: 225
  },
  {
    id: 8,
    name: '스터디 카페 & 라운지 가좌',
    cat: '카페',
    menu: '핸드드립 · 바닐라라떼 · 허니브레드',
    price: '4,000 ~ 6,000원',
    dist: '정문 도보 6분',
    hours: '09:00 ~ 23:00',
    tip: '전 좌석 콘센트 완비, 팀플 및 시험기간 카공 추천',
    x: 545,
    y: 295
  }
);

function initializeFoodMap() {
  const pinsLayer = document.getElementById('mapPinsLayer');
  const foodListEl = document.getElementById('foodList');
  const detailBoxEl = document.getElementById('detailBox');
  const countBadgeEl = document.getElementById('countBadge');

  // food.html 페이지가 아닐 때는 실행하지 않음 (index.html 충돌 방지)
  if (!pinsLayer || !foodListEl || !detailBoxEl) return;

  const places = window.CampusData.nearbyPlaces;
  const catColors = { '한식': '#ef4444', '혼밥': '#f59e0b', '양식': '#2563eb', '카페': '#10b981' };
  let selectedId = 1;
  let currentCat = 'all';
  let searchKeyword = '';

  function getFilteredPlaces() {
    return places.filter((p) => {
      const matchCat = currentCat === 'all' || p.cat === currentCat;
      const kw = searchKeyword.trim().toLowerCase();
      return matchCat && (!kw || p.name.toLowerCase().includes(kw) || p.menu.toLowerCase().includes(kw));
    });
  }

  function renderDetail(place) {
    if (!place) return;
    detailBoxEl.innerHTML = `
      <div class="detail-header">
        <h3 class="detail-name">${place.id}. ${place.name}</h3>
        <span class="detail-badge">${place.cat} · ${place.dist}</span>
      </div>
      <p style="margin: 4px 0 0; font-size: 0.9rem;"><strong>대표 메뉴:</strong> ${place.menu}</p>
      <div class="detail-grid">
        <div class="detail-item"><span class="detail-label">💰 평균 가격대</span><span class="detail-val">${place.price}</span></div>
        <div class="detail-item"><span class="detail-label">🕒 영업 시간</span><span class="detail-val">${place.hours}</span></div>
      </div>
      <p style="margin: 10px 0 0; font-size: 0.83rem; color: #0369a1; background: #e0f2fe; padding: 8px 11px; border-radius: 8px;">
        💡 <strong>학생 꿀팁:</strong> ${place.tip}
      </p>
    `;
  }

  function renderAll() {
    const filtered = getFilteredPlaces();
    if (countBadgeEl) countBadgeEl.textContent = `총 ${filtered.length}곳`;

    pinsLayer.innerHTML = filtered.map((p) => {
      const isSelected = p.id === selectedId;
      const color = isSelected ? '#dc2626' : (catColors[p.cat] || '#2563eb');
      return `
        <g class="map-pin ${isSelected ? 'selected' : ''}" data-id="${p.id}" transform="translate(${p.x}, ${p.y})">
          <circle class="pin-pulse" cx="0" cy="0" r="15" fill="${color}" opacity="0" />
          <circle class="pin-circle" cx="0" cy="0" r="${isSelected ? 16 : 13}" fill="${color}" stroke="#ffffff" stroke-width="2.5" />
          <text x="0" y="4" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff">${p.id}</text>
          <text x="0" y="29" text-anchor="middle" font-size="9.5" font-weight="700" fill="${isSelected ? '#ffffff' : '#0f172a'}">
            ${p.name.length > 9 ? p.name.slice(0, 9) + '…' : p.name}
          </text>
        </g>`;
    }).join('');

    foodListEl.innerHTML = filtered.length === 0
      ? `<li style="text-align:center; color:var(--muted); padding:30px 0;">검색 조건에 맞는 식당이 없습니다.</li>`
      : filtered.map((p) => `
        <li class="food-item ${p.id === selectedId ? 'selected' : ''}" data-id="${p.id}">
          <div class="food-item-top">
            <span class="food-item-title">${p.id}. ${p.name}</span>
            <span class="food-item-dist">${p.dist}</span>
          </div>
          <p class="food-item-menu">${p.menu}</p>
          <span class="food-item-meta">${p.cat} · ${p.price}</span>
        </li>`).join('');

    document.querySelectorAll('.map-pin, .food-item').forEach((el) => {
      el.addEventListener('click', () => {
        selectedId = Number(el.dataset.id);
        const target = places.find((item) => item.id === selectedId);
        renderAll();
        renderDetail(target);
      });
    });

    const currentPlace = places.find((item) => item.id === selectedId) || filtered.at(0);
    if (currentPlace) {
      selectedId = currentPlace.id;
      renderDetail(currentPlace);
    }
  }

  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentCat = btn.dataset.cat;
      const filtered = getFilteredPlaces();
      if (filtered.length > 0 && !filtered.some((p) => p.id === selectedId)) {
        selectedId = filtered.at(0).id;
      }
      renderAll();
    });
  });

  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchKeyword = e.target.value;
      renderAll();
    });
  }

  const randomBtn = document.getElementById('randomBtn');
  if (randomBtn) {
    randomBtn.addEventListener('click', () => {
      const pool = getFilteredPlaces();
      if (!pool.length) return;
      const randomPlace = pool.at(Math.floor(Math.random() * pool.length));
      selectedId = randomPlace.id;
      renderAll();
      renderDetail(randomPlace);
    });
  }

  renderAll();
}

window.CampusFeatures.initializeFoodMap = initializeFoodMap;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeFoodMap);
} else {
  initializeFoodMap();
}
