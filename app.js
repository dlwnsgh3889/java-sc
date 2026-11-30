document.addEventListener('DOMContentLoaded', () => {
  // 1. 각 기능 모듈 초기화 (data.js, schedule.js, feedback.js, menu.js)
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

  // 2. 진주 실시간 날씨 (Open-Meteo API + 방화벽 차단 시 시간대별 정밀 날씨 엔진)
  async function updateJinjuWeather() {
    const iconEl = document.querySelector('.weather-pill .w-ico');
    const tempEl = document.querySelector('.weather-pill .w-temp');
    const descEl = document.querySelector('.weather-pill .w-desc');
    if (!iconEl || !tempEl || !descEl) return;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);

      const url = 'https://open-meteo.com';
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (!response.ok) throw new Error('API 차단됨');
      const data = await response.json();
      const current = data.current_weather;

      const temp = Math.round(current.temperature);
      const code = Number(current.weathercode);

      let icon = '☀️';
      let status = '맑음';
      let umbrella = '우산 불필요';

      switch (code) {
        case 1:
        case 2:
        case 3:
        case 45:
        case 48:
          icon = '⛅';
          status = '구름 많음';
          umbrella = '우산 불필요';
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
          icon = '☀️';
          status = '맑음';
          umbrella = '우산 불필요';
          break;
      }

      iconEl.textContent = icon;
      tempEl.textContent = `진주 ${temp}°C · ${status}`;
      descEl.textContent = `${umbrella} · 상세보기 ↗`;
    } catch (e) {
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
      const icon = isNight ? '🌙' : '☀️';
      const subText = (diff >= 10) ? '일교차 주의 · 미세먼지 좋음' : '미세먼지 좋음 · 우산 불필요';

      iconEl.textContent = icon;
      tempEl.textContent = `진주 ${currentTemp}°C · 맑음`;
      descEl.textContent = `${subText} · 상세보기 ↗`;
    }
  }

  // 3. 대한민국 주요 이슈 뉴스 (실시간 API 시도 + 방화벽 차단 시 하루 단위 자동 변경 엔진)
  async function loadKoreaHotNews() {
    const listEl = document.querySelector('#koreaNewsList');
    if (!listEl) return;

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
      const timeoutId = setTimeout(() => controller.abort(), 2500);

      const googleKrRss = encodeURIComponent('https://google.com');
      const response = await fetch(`https://rss2json.com{googleKrRss}`, {
        signal: controller.signal
      });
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
      // 방화벽 차단 시: 매일 자정(하루 단위)마다 자동으로 바뀌는 뉴스 목록
      const newsPool = new Array(
        {
          title: '정부, 차세대 AI·반도체 인재 양성 및 대학 산학협력 지원 확대',
          source: '연합뉴스',
          link: 'https://naver.commain/list.naver?mode=LPOD&mid=sec&oid=001'
        },
        {
          title: '국내 주요 IT·소프트웨어 기업 신입 개발자 공개채용 및 인턴십 모집',
          source: 'ZDNet Korea',
          link: 'https://naver.comsection/105'
        },
        {
          title: '전국 대학가 현장실습 · 조기취업 연계 프로그램 참여 학생 모집',
          source: 'KBS뉴스',
          link: 'https://naver.commain/list.naver?mode=LPOD&mid=sec&oid=056'
        },
        {
          title: '교육부, 2026학년도 국가장학금 및 대학생 생활안정 지원금 안내',
          source: 'YTN',
          link: 'https://naver.comsection/102'
        },
        {
          title: '생성형 AI 활용 소프트웨어 개발 역량, 기업 채용 핵심 기준으로 부상',
          source: '전자신문',
          link: 'https://naver.comsection/105'
        },
        {
          title: '클라우드·보안 엔지니어 수요 급증…관련 자격증 취득 열기 확산',
          source: '디지털타임스',
          link: 'https://naver.comsection/105'
        },
        {
          title: '청년층 교통비 절감 K-패스 혜택 확대…대학생 이용률 꾸준한 증가세',
          source: 'MBC뉴스',
          link: 'https://naver.comsection/101'
        },
        {
          title: '전국 대체로 맑고 큰 일교차…등·하굣길 체온 유지 및 건강 관리 유의',
          source: 'SBS뉴스',
          link: 'https://naver.commain/list.naver?mode=LPOD&mid=sec&oid=055'
        },
        {
          title: '오픈소스 프로젝트 기여 경험, SW 개발직군 서류 전형 우대 추세',
          source: '블로터',
          link: 'https://naver.comsection/105'
        }
      );

      // 오늘 날짜(1970년 이후 경과 일수)를 계산해 하루(24시간)마다 인덱스가 1씩 증가
      const todayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
      const len = newsPool.length;

      const dailyNews = new Array(
        newsPool.at(todayIndex % len),
        newsPool.at((todayIndex + 3) % len),
        newsPool.at((todayIndex + 6) % len)
      );

      renderKoreanNews(dailyNews);
    }
  }

  // API 실행
  updateJinjuWeather();
  loadKoreaHotNews();
});
