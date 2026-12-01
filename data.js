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

// 수업 객체 배열을 표의 행 데이터와 병합 셀·과목 메타데이터로 변환합니다.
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
// 초기 D-day 표기는 페이지 최초 실행 시점을 기준으로 실제 날짜로 변환됩니다.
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
// 5. 연암공대 주변 맛집 지도 데이터 및 기능 (맛집.html 전용)
// ==========================================================================
// 상호와 대략적인 위치는 사용자가 제공한 지도 사진을 참고해 수동으로 표시합니다.
window.CampusData.nearbyPlaces = [
  { id: 1, name: '맥도날드', cat: '양식', area: '가좌동 대학로', x: 540, y: 172 },
  { id: 2, name: '신전떡볶이', cat: '혼밥', area: '개양오거리 방면', x: 418, y: 210 },
  { id: 3, name: '지코바', cat: '혼밥', area: '개양오거리 방면', x: 438, y: 190 },
  { id: 4, name: '란방집', cat: '한식', area: '가좌천 건너편', x: 405, y: 258 },
  { id: 5, name: '테일러커피', cat: '카페', area: '가좌천 건너편', x: 382, y: 300 },
  { id: 6, name: '류센소', cat: '양식', area: '가좌동 대학로', x: 406, y: 338 },
  { id: 7, name: '피나치공', cat: '양식', area: '가좌동 대학로', x: 442, y: 290 },
  { id: 8, name: '카페502', cat: '카페', area: '학교 동쪽', x: 342, y: 124 },
  { id: 9, name: '온플로우', cat: '카페', area: '학교 동쪽', x: 282, y: 82 },
  { id: 10, name: '허니커피', cat: '카페', area: '가호로 주변', x: 610, y: 126 },
  { id: 11, name: '인카페', cat: '카페', area: '가호로 주변', x: 624, y: 150 },
  { id: 12, name: '조가비', cat: '한식', area: '가호로 주변', x: 585, y: 224 },
  { id: 13, name: '명륜진사갈비', cat: '한식', area: '가호로 주변', x: 570, y: 250 },
  { id: 14, name: '정직유부', cat: '혼밥', area: '가호로 주변', x: 592, y: 277 },
  { id: 15, name: '생초식당 본점', cat: '한식', area: '가호로 주변', x: 505, y: 176 },
  { id: 16, name: '불타는연탄집', cat: '한식', area: '동부로 주변', x: 520, y: 333 },
  { id: 17, name: '노다지식당', cat: '한식', area: '동부로 주변', x: 572, y: 335 },
  { id: 18, name: '대도해물탕', cat: '한식', area: '동부로 주변', x: 636, y: 374 },
  { id: 19, name: '파리바게뜨', cat: '카페', area: '가호로 주변', x: 510, y: 216 }
];

function initializeFoodMap() {
  const pinsLayer = document.getElementById('mapPinsLayer');
  const foodListEl = document.getElementById('foodList');
  const detailBoxEl = document.getElementById('detailBox');
  const countBadgeEl = document.getElementById('countBadge');

  // food.html 페이지가 아닐 때는 실행하지 않음 (index.html 충돌 방지)
  if (!pinsLayer || !foodListEl || !detailBoxEl) return;

  // 맛집 페이지에서만 약도 핀·가게 목록·상세 정보를 연결합니다.
  const places = window.CampusData.nearbyPlaces;
  const catColors = { '한식': '#ef4444', '혼밥': '#f59e0b', '양식': '#2563eb', '카페': '#10b981' };
  let selectedId = 1;
  let currentCat = 'all';
  let searchKeyword = '';

  function getFilteredPlaces() {
    return places.filter((p) => {
      const matchCat = currentCat === 'all' || p.cat === currentCat;
      const kw = searchKeyword.trim().toLowerCase();
      const searchableText = `${p.name} ${p.cat} ${p.area}`.toLowerCase();
      return matchCat && (!kw || searchableText.includes(kw));
    });
  }

  // 선택한 가게의 요약과 외부 지도 검색 링크를 표시합니다.
  function renderDetail(place) {
    if (!place) return;
    detailBoxEl.innerHTML = `
      <div class="detail-header">
        <h3 class="detail-name">${place.id}. ${place.name}</h3>
        <span class="detail-badge">${place.cat} · ${place.area}</span>
      </div>
      <p class="map-note">사진을 참고해 표시한 대략적인 위치입니다. 정확한 위치와 영업 정보는 지도에서 확인해 주세요.</p>
      <a class="button outline place-map-link" href="https://map.kakao.com/link/search/${encodeURIComponent(`진주 ${place.name}`)}" target="_blank" rel="noopener noreferrer">카카오맵에서 검색 ↗</a>
    `;
  }

  function renderAll() {
    const filtered = getFilteredPlaces();
    if (countBadgeEl) countBadgeEl.textContent = `총 ${filtered.length}곳`;

    pinsLayer.innerHTML = filtered.map((p) => {
      const isSelected = p.id === selectedId;
      const color = isSelected ? '#dc2626' : (catColors[p.cat] || '#2563eb');
      return `
        <g class="map-pin ${isSelected ? 'selected' : ''}" data-id="${p.id}" role="button" tabindex="0" aria-label="${p.id}번 ${p.name}" transform="translate(${p.x}, ${p.y})">
          <title>${p.name}</title>
          <circle class="pin-pulse" cx="0" cy="0" r="15" fill="${color}" opacity="0" />
          <circle class="pin-circle" cx="0" cy="0" r="${isSelected ? 16 : 13}" fill="${color}" stroke="#ffffff" stroke-width="2.5" />
          <text x="0" y="4" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff">${p.id}</text>
        </g>`;
    }).join('');

    foodListEl.innerHTML = filtered.length === 0
      ? `<li style="text-align:center; color:var(--muted); padding:30px 0;">검색 조건에 맞는 식당이 없습니다.</li>`
      : filtered.map((p) => `
        <li class="food-item ${p.id === selectedId ? 'selected' : ''}" data-id="${p.id}" role="button" tabindex="0">
          <div class="food-item-top">
            <span class="food-item-title">${p.id}. ${p.name}</span>
            <span class="food-item-dist">${p.area}</span>
          </div>
          <span class="food-item-meta">${p.cat}</span>
        </li>`).join('');

    document.querySelectorAll('.map-pin, .food-item').forEach((el) => {
      const selectPlace = () => {
        selectedId = Number(el.dataset.id);
        const target = places.find((item) => item.id === selectedId);
        renderAll();
        renderDetail(target);
      };
      el.addEventListener('click', selectPlace);
      el.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectPlace();
        }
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

  // 가게 이름·분류·구역을 기준으로 목록과 핀을 함께 검색합니다.
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchKeyword = e.target.value;
      renderAll();
    });
  }

  const randomBtn = document.getElementById('randomBtn');
  if (randomBtn) {
    // 현재 필터와 검색 결과 안에서 한 곳을 무작위로 선택합니다.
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
