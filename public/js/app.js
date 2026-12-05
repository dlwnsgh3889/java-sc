// 대시보드 진입점: 화면 모듈을 초기화하고 날씨·뉴스 API 결과를 표시합니다.
document.addEventListener('DOMContentLoaded', () => {
  // 1. 각 기능 모듈 초기화
  if (window.CampusFeatures) {
    if (typeof window.CampusFeatures.initializeMealMenu === 'function') {
      window.CampusFeatures.initializeMealMenu();
    }
    if (typeof window.CampusFeatures.initializeClassSchedule === 'function') {
      window.CampusFeatures.initializeClassSchedule();
    }
    if (typeof window.CampusFeatures.initializeProfessorRanking === 'function') {
      window.CampusFeatures.initializeProfessorRanking();
    }
    if (typeof window.CampusFeatures.initializeNavigation === 'function') {
      window.CampusFeatures.initializeNavigation();
    }
    if (typeof window.CampusFeatures.initializeUserSetup === 'function') {
      window.CampusFeatures.initializeUserSetup();
    }
  }

  // 2. 진주 실시간 날씨 (Open-Meteo -> wttr.in -> 예비 엔진)
  // 기본 API가 실패해도 대체 API와 예비 표시를 순서대로 시도합니다.
  async function updateJinjuWeather() {
    const iconEl = document.querySelector('.weather-pill .w-ico');
    const tempEl = document.querySelector('.weather-pill .w-temp');
    const descEl = document.querySelector('.weather-pill .w-desc');
    if (!iconEl || !tempEl || !descEl) return;

    // 날씨 코드에 맞춰 아이콘·상태·우산 안내를 함께 갱신합니다.
    // 발표 시연용: ?weather=rain / ?weather=snow 로 날씨 표시와 효과를 강제로 바꿀 수 있습니다.
    const forcedWeather = new URLSearchParams(location.search).get('weather');
    const forcedCode = forcedWeather === 'rain' ? 61 : forcedWeather === 'snow' ? 71 : null;

    const renderWeatherUI = (temp, code, isDay) => {
      if (forcedCode !== null) code = forcedCode;
      let icon = isDay ? '☀️' : '🌙';
      let status = '맑음';
      let umbrella = '우산 불필요';

      switch (code) {
        case 1:
        case 2:
        case 3:
          icon = isDay ? '⛅' : '☁️';
          status = '구름 많음';
          umbrella = '우산 불필요';
          break;
        case 45:
        case 48:
          icon = '🌫️';
          status = '안개';
          umbrella = '시야 주의 · 우산 불필요';
          break;
        case 51:
        case 53:
        case 55:
        case 61:
        case 63:
        case 65:
        case 80:
        case 81:
        case 82:
        case 95:
        case 96:
        case 99:
          icon = '🌧️';
          status = '비';
          umbrella = '우산 챙기세요 ☔';
          break;
        case 71:
        case 73:
        case 75:
        case 77:
        case 85:
        case 86:
          icon = '❄️';
          status = '눈';
          umbrella = '눈길 조심 · 우산 지참';
          break;
        default:
          icon = isDay ? '☀️' : '🌙';
          status = '맑음';
          umbrella = '우산 불필요';
          break;
      }

      iconEl.textContent = icon;
      tempEl.textContent = `진주 ${temp}°C · ${status}`;
      descEl.textContent = `${umbrella} · 상세보기 ↗`;
      // 메인 상단 날씨 효과(weather-fx.js)에 현재 날씨 전달
      document.dispatchEvent(new CustomEvent('campus:weather', { detail: { status } }));
    };

    // [1순위] Open-Meteo API 직접 호출
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const url1 =
        'https://api.open-meteo.com/v1/forecast?latitude=35.1796&longitude=128.1076&current=temperature_2m,weather_code,is_day&timezone=Asia%2FSeoul';
      const res1 = await fetch(url1, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (!res1.ok) throw new Error('Open-Meteo 응답 오류');
      const data1 = await res1.json();
      const current = data1.current;

      if (!current) throw new Error('Open-Meteo 데이터 없음');

      renderWeatherUI(
        Math.round(current.temperature_2m),
        Number(current.weather_code),
        Number(current.is_day) === 1
      );
      return;
    } catch (e1) {
      console.warn('1순위 날씨 API 실패:', e1.message);
    }

    // [2순위] wttr.in API 직접 호출
    try {
      const controller2 = new AbortController();
      const timeoutId2 = setTimeout(() => controller2.abort(), 4000);

      const res2 = await fetch('https://wttr.in/Jinju?format=j1', {
        signal: controller2.signal
      });
      clearTimeout(timeoutId2);

      if (!res2.ok) throw new Error('wttr.in 응답 오류');
      const data2 = await res2.json();
      const cur = data2.current_condition[0];

      const temp = Math.round(Number(cur.temp_C));
      const wCode = Number(cur.weatherCode);

      let mappedCode = 0;
      if ([116, 119, 122].includes(wCode)) {
        mappedCode = 2;
      } else if ([143, 248, 260].includes(wCode)) {
        mappedCode = 45;
      } else if (wCode >= 176 && wCode <= 314) {
        mappedCode = 61;
      } else if (wCode >= 320) {
        mappedCode = 71;
      }

      const hour = new Date().getHours();
      const isDay = hour >= 6 && hour < 18;

      renderWeatherUI(temp, mappedCode, isDay);
      return;
    } catch (e2) {
      console.warn('2순위 날씨 API 실패:', e2.message);
    }

    // [3순위] 외부 API 차단 시 시간대별 자체 예비 엔진
    const now = new Date();
    const month = now.getMonth() + 1;
    const hour = now.getHours();

    let minTemp = 5;
    let maxTemp = 15;

    switch (month) {
      case 1:  minTemp = -4; maxTemp = 6;  break;
      case 2:  minTemp = -2; maxTemp = 9;  break;
      case 3:  minTemp = 2;  maxTemp = 14; break;
      case 4:  minTemp = 7;  maxTemp = 20; break;
      case 5:  minTemp = 12; maxTemp = 25; break;
      case 6:  minTemp = 17; maxTemp = 28; break;
      case 7:  minTemp = 22; maxTemp = 31; break;
      case 8:  minTemp = 22; maxTemp = 32; break;
      case 9:  minTemp = 17; maxTemp = 27; break;
      case 10: minTemp = 10; maxTemp = 22; break;
      case 11: minTemp = 3;  maxTemp = 14; break;
      case 12: minTemp = -2; maxTemp = 8;  break;
    }

    const diff = maxTemp - minTemp;
    let ratio = 0.5;
    if (hour >= 5 && hour <= 14) {
      ratio = (hour - 5) / 9;
    } else if (hour > 14) {
      ratio = 1 - ((hour - 14) / 15);
    } else {
      ratio = 1 - ((hour + 10) / 15);
    }

    const currentTemp = Math.round(minTemp + (diff * ratio));
    const isNight = (hour >= 18 || hour <= 6);
    if (forcedCode !== null) {
      renderWeatherUI(currentTemp, forcedCode, !isNight);
      return;
    }
    const icon = isNight ? '🌙' : '☀️';
    const subText = (diff >= 10)
      ? '일교차 주의 · 미세먼지 좋음'
      : '미세먼지 좋음 · 우산 불필요';

    iconEl.textContent = icon;
    tempEl.textContent = `진주 ${currentTemp}°C · 맑음`;
    descEl.textContent = `${subText} · 상세보기 ↗`;
  }

  // 3. 대한민국 주요 이슈 뉴스
  // Google 뉴스 RSS를 JSON 변환 서비스로 읽고, 실패하면 준비된 목록을 표시합니다.
  async function loadKoreaHotNews() {
    const listEl = document.querySelector('#koreaNewsList');
    if (!listEl) return;

    // API 결과와 예비 뉴스 목록을 같은 카드 형식으로 표시합니다.
    const renderKoreanNews = (newsArray) => {
      listEl.innerHTML = newsArray
        .map(
          (item, idx) => `
          <li>
            <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="news-item-link">
              <span class="news-title-text">
                <span style="display:inline-block; background:${idx === 0 ? '#ef4444' : '#2563eb'}; color:#fff; font-size:0.72rem; font-weight:800; padding:2px 6px; border-radius:4px; margin-right:6px; vertical-align:middle;">${idx === 0 ? '속보' : '주요'}</span>${item.title}
              </span>
              <span class="muted news-source-tag">${item.source}</span>
            </a>
          </li>`
        )
        .join('');
    };

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const googleKrRss = encodeURIComponent(
        'https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko'
      );
      const response = await fetch(
        `https://api.rss2json.com/v1/api.json?rss_url=${googleKrRss}`,
        { signal: controller.signal }
      );
      clearTimeout(timeoutId);

      if (!response.ok) throw new Error('뉴스 API 차단됨');
      const data = await response.json();

      if (data.status !== 'ok' || !data.items || data.items.length === 0) {
        throw new Error('뉴스 항목 없음');
      }

      const liveKoreanNews = data.items.slice(0, 3).map((item) => {
        const fullTitle = item.title || '';
        const link = item.link || 'https://naver.com';
        const parts = fullTitle.split(' - ');
        const source = parts.length > 1 ? parts.pop().trim() : '연합뉴스';
        const title = parts.join(' - ').trim();
        return { title, source, link };
      });

      renderKoreanNews(liveKoreanNews);
    } catch (e) {
      // 외부 RSS 요청이 실패하면 날짜에 따라 준비된 뉴스 세 건을 노출합니다.
      const newsPool = [
        {
          title: '정부, 차세대 AI·반도체 인재 양성 및 대학 산학협력 지원 확대',
          source: '연합뉴스',
          link: 'https://naver.com/main/list.naver?mode=LPOD&mid=sec&oid=001'
        },
        {
          title: '국내 주요 IT·소프트웨어 기업 신입 개발자 공개채용 및 인턴십 모집',
          source: 'ZDNet Korea',
          link: 'https://naver.com/section/105'
        },
        {
          title: '전국 대학가 현장실습 · 조기취업 연계 프로그램 참여 학생 모집',
          source: 'KBS뉴스',
          link: 'https://naver.com/main/list.naver?mode=LPOD&mid=sec&oid=056'
        },
        {
          title: '교육부, 2026학년도 국가장학금 및 대학생 생활안정 지원금 안내',
          source: 'YTN',
          link: 'https://naver.com/section/102'
        },
        {
          title: '생성형 AI 활용 소프트웨어 개발 역량, 기업 채용 핵심 기준으로 부상',
          source: '전자신문',
          link: 'https://naver.com/section/105'
        },
        {
          title: '클라우드·보안 엔지니어 수요 급증…관련 자격증 취득 열기 확산',
          source: '디지털타임스',
          link: 'https://naver.com/section/105'
        },
        {
          title: '청년층 교통비 절감 K-패스 혜택 확대…대학생 이용률 꾸준한 증가세',
          source: 'MBC뉴스',
          link: 'https://naver.com/section/101'
        },
        {
          title: '전국 대체로 맑고 큰 일교차…등·하굣길 체온 유지 및 건강 관리 유의',
          source: 'SBS뉴스',
          link: 'https://naver.com/main/list.naver?mode=LPOD&mid=sec&oid=055'
        },
        {
          title: '오픈소스 프로젝트 기여 경험, SW 개발직군 서류 전형 우대 추세',
          source: '블로터',
          link: 'https://naver.com/section/105'
        }
      ];

      const todayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
      const len = newsPool.length;

      const dailyNews = [
        newsPool[todayIndex % len],
        newsPool[(todayIndex + 3) % len],
        newsPool[(todayIndex + 6) % len]
      ];

      renderKoreanNews(dailyNews);
    }
  }

  // API 실행
  updateJinjuWeather();
  loadKoreaHotNews();
});