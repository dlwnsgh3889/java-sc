// 맛집 지도 (카카오맵): 연암공과대학교 위치를 카카오맵에서 찾고, 주변 음식점·카페를 실시간으로 검색해 지도에 핀으로 표시합니다.
// - 검색 결과는 저장하지 않고 페이지를 열 때마다 카카오에서 새로 받아옵니다. (카카오맵 API 이용 정책)
// - 카카오 키가 없거나 지도를 불러오지 못하면 data.js의 손그림 약도(initializeFoodMap)로 자동 전환합니다.
(function () {
  window.CampusFeatures = window.CampusFeatures || {};
  window.CampusFeatures.foodMapManaged = true;
  // 키 우선순위: ① 이 브라우저에만 저장한 키(페이지의 '카카오맵 키 설정') ② kakao-config.js
  const KEY_STORAGE = 'campusKakaoMapKey';
  let storedKey = '';
  try { storedKey = localStorage.getItem(KEY_STORAGE) || ''; } catch (e) { storedKey = ''; }
  const APP_KEY = String(storedKey || window.KAKAO_MAP_APP_KEY || '').trim();
  const MOVE_REFRESH_M = 200; // 내 위치가 이만큼 움직이면 주변 가게 다시 검색
  const MIN_REFRESH_MS = 30000; // 너무 자주 검색하지 않도록 최소 30초 간격
  const CAMPUS_NAME = '연암공과대학교';
  const FALLBACK_CENTER = { lat: 35.1555, lng: 128.1030 }; // 학교 검색에 실패했을 때 쓰는 대략적 위치 (진주시 가좌동)
  const MAX_PAGES = 3; // 카테고리별 최대 3페이지(45곳)

  // 키가 있으면 손그림 약도 자동 실행(data.js)을 막고 카카오맵으로 그립니다.
  if (APP_KEY) document.documentElement.dataset.foodMap = 'kakao';

  const CAT_LABELS = { '한식': '한식·고기', '혼밥': '분식·간편식', '양식': '양식·일식·중식', '카페': '카페·베이커리', '기타': '기타' };

  // 카카오 분류('음식점 > 한식 > 국밥')를 페이지 필터(한식/혼밥/양식/카페)로 바꿉니다.
  function toCategory(place) {
    const c = place.category_name || '';
    if (place.category_group_code === 'CE7' || /카페|제과|베이커리|디저트|아이스크림/.test(c)) return '카페';
    if (/한식|고기|육류|국밥|찌개|해물|생선|족발|보쌈|곱창|냉면|국수|칼국수/.test(c)) return '한식';
    if (/분식|도시락|김밥|치킨|간식|떡볶이|토스트|샌드위치|햄버거/.test(c) && !/패스트푸드/.test(c)) return '혼밥';
    if (/양식|일식|중식|패스트푸드|아시아|피자|돈까스|초밥|라멘|뷔페/.test(c)) return '양식';
    return '기타';
  }

  const escapeText = (text) =>
    String(text ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

  // 손그림 약도로 전환
  function useFallback(reason) {
    delete document.documentElement.dataset.foodMap;
    const kakaoBox = document.getElementById('kakaoMapWrap');
    const fallbackBox = document.getElementById('fallbackMapWrap');
    const notice = document.getElementById('mapNotice');
    if (kakaoBox) kakaoBox.hidden = true;
    if (fallbackBox) fallbackBox.hidden = false;
    // 카카오 전용 컨트롤(반경·학교로 돌아가기)은 손그림 약도에서 숨김
    document.querySelectorAll('#recenterBtn, .radius-box, #centerMode, #researchBtn').forEach((el) => { el.hidden = true; });
    const searchInput = document.getElementById('searchInput');
    if (searchInput) searchInput.placeholder = '가게 이름·분류·구역 검색';
    if (notice) {
      notice.hidden = false;
      notice.innerHTML = reason;
    }
    // 지도를 못 불러왔을 때만 키 설정 칸을 펼쳐서 보여줌
    const keyPanel = document.getElementById('kakaoKeyPanel');
    if (keyPanel) {
      keyPanel.hidden = false;
      keyPanel.open = true;
    }
    window.CampusFeatures?.initializeFoodMap?.();
  }

  // 카카오 SDK 불러오기
  function loadKakaoSdk() {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(APP_KEY)}&libraries=services&autoload=false`;
      script.onload = () => (window.kakao?.maps ? window.kakao.maps.load(resolve) : reject(new Error('SDK 없음')));
      script.onerror = () => reject(new Error('SDK 로드 실패'));
      document.head.appendChild(script);
    });
  }

  // 카카오맵 키 설정 패널: 키는 이 브라우저(localStorage)에만 저장되고 코드·Git에는 남지 않습니다.
  function setupKeyPanel() {
    const input = document.getElementById('kakaoKeyInput');
    const saveBtn = document.getElementById('kakaoKeySave');
    const clearBtn = document.getElementById('kakaoKeyClear');
    const stateEl = document.getElementById('kakaoKeyState');
    const panel = document.getElementById('kakaoKeyPanel');
    if (!input || !saveBtn) return;
    const source = storedKey ? '이 브라우저에 저장된 키 사용 중' : window.KAKAO_MAP_APP_KEY ? 'kakao-config.js의 키 사용 중' : '키 없음 · 손그림 약도 표시 중';
    if (stateEl) stateEl.textContent = source;
    if (clearBtn) clearBtn.hidden = !storedKey;
    saveBtn.addEventListener('click', () => {
      const value = input.value.trim();
      if (!/^[0-9a-f]{32}$/i.test(value)) {
        alert('JavaScript 키는 영문·숫자 32자리예요. 카카오디벨로퍼스 [앱] > [플랫폼 키]의 JavaScript 키를 확인해 주세요.');
        return;
      }
      try { localStorage.setItem(KEY_STORAGE, value); } catch (e) { alert('브라우저에 저장하지 못했어요.'); return; }
      location.reload();
    });
    clearBtn?.addEventListener('click', () => {
      if (!confirm('이 브라우저에 저장한 카카오맵 키를 지울까요?')) return;
      try { localStorage.removeItem(KEY_STORAGE); } catch (e) { /* 무시 */ }
      location.reload();
    });
  }

  function start() {
    setupKeyPanel();
    if (!APP_KEY) {
      useFallback('카카오맵 키가 아직 없어서 손그림 약도로 보여드려요. 아래 <strong>카카오맵 키 설정</strong>에 JavaScript 키를 넣으면 실제 지도, 내 위치, 주변 음식점 실시간 검색이 켜져요.');
      return;
    }
    loadKakaoSdk()
      .then(initKakaoMap)
      .catch(() => useFallback('카카오맵을 불러오지 못했어요. 키, [카카오맵] 사용 설정 ON, JavaScript SDK 도메인 등록(예: http://localhost:3000)을 확인해 주세요. 지금은 손그림 약도로 보여드려요.'));
  }

  function initKakaoMap() {
    const { maps } = window.kakao;
    const mapEl = document.getElementById('kakaoMap');
    const listEl = document.getElementById('foodList');
    const detailEl = document.getElementById('detailBox');
    const countEl = document.getElementById('countBadge');
    const searchInput = document.getElementById('searchInput');
    const radiusSelect = document.getElementById('radiusSelect');
    const statusEl = document.getElementById('mapStatus');
    if (!mapEl || !listEl || !detailEl) return;

    const places = new maps.services.Places();
    const map = new maps.Map(mapEl, { center: new maps.LatLng(FALLBACK_CENTER.lat, FALLBACK_CENTER.lng), level: 4 });
    map.addControl(new maps.ZoomControl(), maps.ControlPosition.RIGHT);

    const recommended = (window.CampusData?.nearbyPlaces || []).map((p) => p.name.replace(/\s/g, ''));
    const isRecommended = (name) => recommended.some((r) => name.replace(/\s/g, '').includes(r));

    let campus = null; // { lat, lng, name, url }
    let centerMode = 'campus'; // 'campus' 학교 주변 | 'me' 내 위치 주변 | 'area' 지도에서 고른 지역
    let searchCenter = null; // 마지막으로 검색한 중심 { lat, lng }
    let lastSearchAt = 0;
    let me = null; // 내 현재 위치 { lat, lng, accuracy }
    let meOverlay = null;
    let meCircle = null;
    let watchId = null;
    let refreshTimer = null;
    let campusOverlay = null;
    let radiusCircle = null;
    let allPlaces = [];
    let overlays = [];
    let currentCat = 'all';
    let keyword = '';
    let selectedId = null;

    const setStatus = (text) => {
      if (statusEl) statusEl.textContent = text;
    };

    // 1. 카카오맵에서 연암공과대학교 찾기
    function findCampus() {
      return new Promise((resolve) => {
        places.keywordSearch(CAMPUS_NAME, (data, status) => {
          const hit = status === maps.services.Status.OK
            ? data.find((d) => d.place_name.replace(/\s/g, '') === CAMPUS_NAME) || data.find((d) => d.place_name.includes('연암공과대학')) || data[0]
            : null;
          resolve(hit
            ? { lat: Number(hit.y), lng: Number(hit.x), name: hit.place_name, url: hit.place_url }
            : { ...FALLBACK_CENTER, name: CAMPUS_NAME, url: '' });
        });
      });
    }

    // 2. 카테고리(음식점 FD6, 카페 CE7)별로 반경 안 가게를 거리순으로 검색 (페이지 넘기며 최대 45곳씩)
    function searchCategory(code, center, radius) {
      return new Promise((resolve) => {
        const results = [];
        places.categorySearch(code, function handle(data, status, pagination) {
          if (status === maps.services.Status.OK) results.push(...data);
          if (status === maps.services.Status.OK && pagination.hasNextPage && pagination.current < MAX_PAGES) {
            pagination.nextPage();
          } else {
            resolve(results);
          }
        }, { location: center, radius, sort: maps.services.SortBy.DISTANCE });
      });
    }

    // 3. 검색창 Enter: 반경 안에서 키워드로 카카오 검색 (예: 국밥, 마라탕)
    function searchKeyword(word, center, radius) {
      return new Promise((resolve) => {
        places.keywordSearch(word, (data, status) => {
          resolve(status === maps.services.Status.OK ? data.filter((d) => /음식점|카페/.test(d.category_name) || d.category_group_code === 'FD6' || d.category_group_code === 'CE7') : []);
        }, { location: center, radius, sort: maps.services.SortBy.DISTANCE });
      });
    }

    function normalize(list) {
      const seen = new Set();
      return list
        .filter((p) => !seen.has(p.id) && seen.add(p.id))
        .map((p) => ({
          id: p.id,
          name: p.place_name,
          cat: toCategory(p),
          kakaoCategory: (p.category_name || '').split(' > ').slice(1).join(' · ') || p.category_name,
          distance: Number(p.distance) || 0,
          address: p.road_address_name || p.address_name,
          phone: p.phone,
          url: p.place_url,
          lat: Number(p.y),
          lng: Number(p.x),
          recommended: isRecommended(p.place_name)
        }))
        .sort((a, b) => a.distance - b.distance);
    }

    const CENTER_LABEL = { campus: CAMPUS_NAME, me: '내 위치', area: '고른 지역' };

    function currentCenterPoint() {
      if (centerMode === 'me' && me) return { lat: me.lat, lng: me.lng };
      if (centerMode === 'area' && searchCenter) return searchCenter;
      return { lat: campus.lat, lng: campus.lng };
    }

    async function loadPlaces({ fit = true } = {}) {
      const radius = Number(radiusSelect?.value || 1000);
      const point = currentCenterPoint();
      searchCenter = point;
      lastSearchAt = Date.now();
      const center = new maps.LatLng(point.lat, point.lng);
      setStatus('주변 가게를 검색하는 중…');
      document.getElementById('researchBtn')?.setAttribute('hidden', '');
      if (radiusCircle) radiusCircle.setMap(null);
      radiusCircle = new maps.Circle({
        center, radius, strokeWeight: 1.5, strokeColor: '#111111', strokeOpacity: 0.5, strokeStyle: 'dash',
        fillColor: '#D4FF3A', fillOpacity: 0.08
      });
      radiusCircle.setMap(map);
      if (fit) map.setBounds(radiusCircle.getBounds());

      const prevSelected = selectedId;
      const [food, cafe] = await Promise.all([searchCategory('FD6', center, radius), searchCategory('CE7', center, radius)]);
      allPlaces = normalize([...food, ...cafe]);
      // 다시 검색해도 고른 가게가 범위 안에 있으면 선택 유지
      selectedId = allPlaces.some((p) => p.id === prevSelected) ? prevSelected : null;
      updateStatus();
      render();
    }

    function updateStatus() {
      const radius = Number(radiusSelect?.value || 1000);
      const radiusText = radius >= 1000 ? `${radius / 1000}km` : `${radius}m`;
      const time = new Date(lastSearchAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const live = centerMode === 'me' ? ' · 이동하면 자동 갱신' : '';
      setStatus(`${CENTER_LABEL[centerMode]} 반경 ${radiusText} · ${time} 검색${live}`);
    }

    function getFiltered() {
      const kw = keyword.trim().toLowerCase();
      return allPlaces.filter((p) => {
        const matchCat = currentCat === 'all' || p.cat === currentCat;
        const text = `${p.name} ${p.kakaoCategory} ${p.address}`.toLowerCase();
        return matchCat && (!kw || text.includes(kw));
      });
    }

    function distanceText(m) {
      return m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${m}m`;
    }

    // 지도 핀 그리기 (선택한 가게는 이름과 함께 라임색으로)
    function drawMarkers(list) {
      overlays.forEach((o) => o.setMap(null));
      overlays = list.map((p) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = `kmap-pin cat-${p.cat}${p.id === selectedId ? ' is-selected' : ''}${p.recommended ? ' is-recommended' : ''}`;
        el.setAttribute('aria-label', `${p.name} (${CAT_LABELS[p.cat]}, ${distanceText(p.distance)})`);
        el.innerHTML = p.id === selectedId ? `<span class="kmap-pin-label">${escapeText(p.name)}</span>` : '';
        el.addEventListener('click', () => select(p.id, false));
        const overlay = new maps.CustomOverlay({ position: new maps.LatLng(p.lat, p.lng), content: el, yAnchor: 0.5, zIndex: p.id === selectedId ? 10 : 2 });
        overlay.setMap(map);
        return overlay;
      });
    }

    function renderDetail(p) {
      if (!p) {
        detailEl.innerHTML = '<p class="map-note">지도 핀이나 목록에서 가게를 고르면 정보가 여기에 보여요.</p>';
        return;
      }
      const routeUrl = centerMode === 'me' && me
        ? `https://map.kakao.com/link/from/${encodeURIComponent('내 위치')},${me.lat},${me.lng}/to/${encodeURIComponent(p.name)},${p.lat},${p.lng}`
        : campus
          ? `https://map.kakao.com/link/from/${encodeURIComponent(CAMPUS_NAME)},${campus.lat},${campus.lng}/to/${encodeURIComponent(p.name)},${p.lat},${p.lng}`
          : `https://map.kakao.com/link/to/${encodeURIComponent(p.name)},${p.lat},${p.lng}`;
      const routeLabel = centerMode === 'me' && me ? '내 위치에서 길찾기 ↗' : '학교에서 길찾기 ↗';
      detailEl.innerHTML = `
        <div class="detail-header">
          <h3 class="detail-name">${escapeText(p.name)}</h3>
          <span class="detail-badge">${distanceText(p.distance)}</span>
        </div>
        <p class="detail-cat">${escapeText(p.kakaoCategory)}${p.recommended ? ' · <strong>학생 추천</strong>' : ''}</p>
        <div class="detail-grid">
          <div class="detail-item"><span class="detail-label">주소</span><span class="detail-val">${escapeText(p.address || '-')}</span></div>
          <div class="detail-item"><span class="detail-label">전화</span><span class="detail-val">${escapeText(p.phone || '-')}</span></div>
        </div>
        <div class="detail-actions">
          <a class="button primary" href="${escapeText(p.url)}" target="_blank" rel="noopener noreferrer">카카오맵에서 보기 ↗</a>
          <a class="button outline" href="${routeUrl}" target="_blank" rel="noopener noreferrer">${routeLabel}</a>
        </div>
      `;
    }

    function render() {
      const list = getFiltered();
      if (countEl) countEl.textContent = `총 ${list.length}곳`;
      drawMarkers(list);
      listEl.innerHTML = list.length === 0
        ? `<li class="list-empty">${allPlaces.length ? '검색 조건에 맞는 가게가 없어요.' : '주변 가게를 찾지 못했어요. 반경을 넓혀 보세요.'}</li>`
        : list.map((p) => `
          <li class="food-item ${p.id === selectedId ? 'selected' : ''}" data-id="${p.id}" role="button" tabindex="0">
            <div class="food-item-top">
              <span class="food-item-title"><span class="cat-dot cat-${p.cat}" aria-hidden="true"></span>${escapeText(p.name)}</span>
              <span class="food-item-dist">${distanceText(p.distance)}</span>
            </div>
            <span class="food-item-meta">${escapeText(p.kakaoCategory)}${p.recommended ? ' · 학생 추천' : ''}</span>
          </li>`).join('');
      renderDetail(allPlaces.find((p) => p.id === selectedId));
    }

    function select(id, fromList) {
      selectedId = id;
      const p = allPlaces.find((item) => item.id === id);
      render();
      if (p) map.panTo(new maps.LatLng(p.lat, p.lng));
      if (!fromList) listEl.querySelector('.food-item.selected')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    // 목록 클릭·키보드 선택
    listEl.addEventListener('click', (e) => {
      const item = e.target.closest('.food-item');
      if (item) select(item.dataset.id, true);
    });
    listEl.addEventListener('keydown', (e) => {
      const item = e.target.closest('.food-item');
      if (item && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        select(item.dataset.id, true);
      }
    });

    // 분류 필터
    document.querySelectorAll('.filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach((b) => b.classList.toggle('active', b === btn));
        currentCat = btn.dataset.cat;
        render();
      });
    });

    // 검색: 입력하면 목록 안에서 바로 거르고, Enter를 누르면 카카오에서 키워드로 다시 검색
    searchInput?.addEventListener('input', () => {
      keyword = searchInput.value;
      render();
    });
    searchInput?.addEventListener('keydown', async (e) => {
      if (e.key !== 'Enter' || !searchInput.value.trim() || !campus) return;
      e.preventDefault();
      const radius = Number(radiusSelect?.value || 1000);
      setStatus(`'${searchInput.value.trim()}' 검색 중…`);
      const point = searchCenter || currentCenterPoint();
      const found = normalize(await searchKeyword(searchInput.value.trim(), new maps.LatLng(point.lat, point.lng), radius));
      const known = new Set(allPlaces.map((p) => p.id));
      allPlaces = [...allPlaces, ...found.filter((p) => !known.has(p.id))].sort((a, b) => a.distance - b.distance);
      setStatus(`'${searchInput.value.trim()}' 검색 결과 ${found.length}곳을 지도에 더했어요.`);
      render();
    });

    radiusSelect?.addEventListener('change', () => loadPlaces());

    // 오늘 뭐 먹지? (현재 필터·검색 결과 안에서 무작위)
    document.getElementById('randomBtn')?.addEventListener('click', () => {
      const pool = getFiltered();
      if (!pool.length) return;
      select(pool[Math.floor(Math.random() * pool.length)].id, false);
    });

    // 학교 위치로 돌아가기
    document.getElementById('recenterBtn')?.addEventListener('click', () => {
      if (radiusCircle) map.setBounds(radiusCircle.getBounds());
    });

    // ---- 내 위치 (실시간) ----
    const distanceM = (a, b) => {
      const R = 6371000;
      const toRad = (d) => (d * Math.PI) / 180;
      const dLat = toRad(b.lat - a.lat);
      const dLng = toRad(b.lng - a.lng);
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(h));
    };

    function drawMe() {
      if (!me) return;
      const pos = new maps.LatLng(me.lat, me.lng);
      if (!meOverlay) {
        const el = document.createElement('div');
        el.className = 'kmap-me';
        el.setAttribute('aria-label', '내 위치');
        meOverlay = new maps.CustomOverlay({ position: pos, content: el, yAnchor: 0.5, zIndex: 30 });
        meOverlay.setMap(map);
        meCircle = new maps.Circle({ center: pos, radius: me.accuracy, strokeWeight: 0, fillColor: '#2F6BFF', fillOpacity: 0.12 });
        meCircle.setMap(map);
      } else {
        meOverlay.setPosition(pos);
        meCircle.setPosition(pos);
        meCircle.setRadius(me.accuracy);
      }
    }

    function stopWatching() {
      if (watchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
      watchId = null;
      clearInterval(refreshTimer);
      refreshTimer = null;
    }

    function onPosition(position) {
      const first = !me;
      me = { lat: position.coords.latitude, lng: position.coords.longitude, accuracy: Math.min(position.coords.accuracy || 50, 300) };
      drawMe();
      if (centerMode !== 'me') return;
      if (first || !searchCenter) {
        loadPlaces();
        return;
      }
      // 일정 거리 이상 움직였고 마지막 검색 후 30초가 지났으면 주변 가게 다시 검색
      const moved = distanceM(searchCenter, me);
      if (moved >= MOVE_REFRESH_M && Date.now() - lastSearchAt >= MIN_REFRESH_MS) {
        map.panTo(new maps.LatLng(me.lat, me.lng));
        loadPlaces({ fit: false });
      }
    }

    function onPositionError(err) {
      // 이미 위치를 한 번 받았으면 일시적인 오류(신호 약함·시간 초과)는 무시하고 계속 추적
      if (me && err && err.code !== 1) {
        setStatus('위치 신호가 약해요. 마지막 위치 기준으로 보여드려요.');
        return;
      }
      stopWatching();
      const msg = err && err.code === 1
        ? '위치 권한이 거부됐어요. 브라우저 주소창의 자물쇠 아이콘에서 위치 권한을 허용해 주세요.'
        : window.isSecureContext
          ? '내 위치를 찾지 못했어요. 잠시 후 다시 시도해 주세요.'
          : '내 위치는 https 주소나 http://localhost 에서만 쓸 수 있어요.';
      alert(msg);
      setMode('campus');
    }

    function startWatching() {
      if (!navigator.geolocation) {
        alert('이 브라우저는 위치 기능을 지원하지 않아요.');
        setMode('campus');
        return;
      }
      if (watchId !== null) return;
      setStatus('내 위치를 찾는 중… (위치 권한을 허용해 주세요)');
      watchId = navigator.geolocation.watchPosition(onPosition, onPositionError, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
      // 가만히 있어도 '몇 초 전 검색'과 거리 표시를 새로 고침
      refreshTimer = setInterval(updateStatus, 15000);
    }

    function setMode(mode) {
      centerMode = mode;
      document.querySelectorAll('#centerMode [data-mode]').forEach((b) => {
        const on = b.dataset.mode === mode;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      if (mode === 'me') {
        if (me) loadPlaces();
        startWatching();
      } else {
        stopWatching();
        if (mode === 'campus' && campus) loadPlaces();
      }
    }

    document.querySelectorAll('#centerMode [data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => setMode(btn.dataset.mode));
    });

    // 지도를 끌어서 옮기면 '이 지역에서 다시 검색' 버튼 표시
    const researchBtn = document.getElementById('researchBtn');
    maps.event?.addListener?.(map, 'dragend', () => {
      if (researchBtn) researchBtn.hidden = false;
    });
    researchBtn?.addEventListener('click', () => {
      const c = map.getCenter();
      searchCenter = { lat: c.getLat(), lng: c.getLng() };
      stopWatching();
      centerMode = 'area';
      document.querySelectorAll('#centerMode [data-mode]').forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      loadPlaces({ fit: false });
    });

    findCampus().then((found) => {
      campus = found;
      const el = document.createElement('div');
      el.className = 'kmap-campus';
      el.innerHTML = `<span class="kmap-campus-dot"></span>${escapeText(CAMPUS_NAME)}`;
      campusOverlay = new maps.CustomOverlay({ position: new maps.LatLng(campus.lat, campus.lng), content: el, yAnchor: 1.4, zIndex: 20 });
      campusOverlay.setMap(map);
      loadPlaces();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
