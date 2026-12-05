// 화면 보조 동작: 탭별 제목 영역, 바로가기 버튼, 메인 공지 요약 탭, 공지 검색.
// 데이터는 다른 모듈(schedule.js · feedback.js · data.js · app.js)이 그대로 관리합니다.
document.addEventListener('DOMContentLoaded', () => {
  const mainEl = document.getElementById('mainContainer');
  const hero = document.getElementById('heroSummary');
  const pageHead = document.getElementById('pageHead');
  const pageKicker = document.getElementById('pageKicker');
  const pageTitle = document.getElementById('pageTitle');
  const searchBox = document.getElementById('noticeSearchBox');
  const searchInput = document.getElementById('noticeSearch');

  // 1. 탭(메인/공지/시간표/과제/교수랭킹)에 맞는 제목 영역 표시
  const renderHead = () => {
    const view = mainEl?.dataset.view || 'main';
    const isMain = view === 'main';
    if (hero) hero.hidden = !isMain;
    if (pageHead) pageHead.hidden = isMain;
    if (searchBox) searchBox.hidden = view !== 'notice';
    if (isMain || !pageKicker || !pageTitle) return;

    const status = document.getElementById('classStatus')?.textContent || '';
    const classTitle = document.getElementById('classTitle')?.textContent || '';
    const dept = document.querySelector('.dept-title-text')?.textContent || '';
    const heads = {
      notice: ['학교 · 학과 공지', '공지'],
      schedule: [status, `${classTitle} 시간표`],
      calendar: ['연암공과대학교', '학사일정'],
      assignment: ['마감이 가까운 순서', '과제'],
      prof: [dept, '교수님 랭킹']
    };
    const [kicker, title] = heads[view] || ['', ''];
    pageKicker.textContent = kicker;
    pageTitle.textContent = title;
  };

  if (mainEl) {
    new MutationObserver(() => {
      renderHead();
      window.scrollTo({ top: 0 });
    }).observe(mainEl, { attributes: true, attributeFilter: ['data-view'] });
  }
  document.addEventListener('campus:rendered', renderHead);
  renderHead();

  // 2. 바로가기 버튼: data-goto="탭이름" → 해당 탭 열기 / data-open-setup → 소속 변경 창 열기
  document.addEventListener('click', (e) => {
    const goto = e.target.closest('[data-goto]');
    if (goto) {
      document.querySelector(`#bottomNav button[data-target="${goto.dataset.goto}"]`)?.click();
      return;
    }
    if (e.target.closest('[data-open-setup]')) {
      document.getElementById('openSetupBtn')?.click();
    }
  });

  // 2-1. 하단 정책 안내 창 (이용 안내 · 개인정보 처리 안내 · 교수님 평가 운영원칙)
  const POLICIES = {
    terms: {
      title: '이용 안내',
      items: [
        '캠퍼스는 연암공과대학교 학생들이 수업 과제로 만든 비영리 프로젝트이며, 학교 공식 서비스가 아니에요.',
        '공지는 학교·학과 홈페이지에서 가져와 보여 주며, 정확한 내용은 원문에서 확인해 주세요.',
        '공지 요약은 AI(Google Gemini)가 작성해 틀리거나 빠진 내용이 있을 수 있어요.',
        '학식·시간표 정보는 실제와 다를 수 있으니 중요한 일정은 학교 공식 안내를 확인해 주세요.',
        '주변 맛집 정보는 카카오맵에서 실시간으로 불러오며 따로 저장하지 않아요.'
      ]
    },
    privacy: {
      title: '개인정보 처리 안내',
      items: [
        '회원가입이 없고 학번·이름·연락처를 받지 않아요.',
        '학과·학년·반, 내 시간표와 개인 과제, 메모는 이 기기의 브라우저에만 저장되고 서버로 보내지 않아요.',
        '교수님 평가는 별점·한줄 의견·해시태그만 서버에 저장되며 누가 썼는지는 저장하지 않아요.',
        '평가 도배를 막기 위해 브라우저마다 만든 무작위 기기 번호를 7일 동안만 보관해요.',
        '내 위치(맛집 지도)는 지도를 그리는 데만 쓰고 저장하지 않아요.',
        '브라우저의 사이트 데이터를 지우면 이 기기에 저장된 정보가 모두 삭제돼요.'
      ]
    },
    review: {
      title: '교수님 평가 운영원칙',
      items: [
        '평가는 수업에 대한 학생 개인의 의견이며 학교의 공식 강의평가가 아니에요.',
        '같은 기기에서는 교수님 한 명당 하루 한 번만 평가할 수 있어요.',
        '욕설·비하·인신공격이 담긴 의견은 저장되지 않아요.',
        '수업과 관계없는 사생활 언급, 허위 사실은 삼가 주세요.',
        '부적절한 평가는 [도움이 필요할 땐 → 부적절한 평가 신고]로 알려 주시면 확인 후 삭제해요.'
      ]
    }
  };
  const policySheet = document.getElementById('policySheet');
  let policyLastFocus = null;
  const closePolicy = () => {
    if (!policySheet || policySheet.hidden) return;
    policySheet.hidden = true;
    document.body.classList.remove('sheet-open');
    policyLastFocus?.focus?.();
  };
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-policy]');
    if (!btn || !policySheet) return;
    const policy = POLICIES[btn.dataset.policy];
    if (!policy) return;
    policyLastFocus = btn;
    policySheet.querySelector('#policySheetTitle').textContent = policy.title;
    const list = document.createElement('ul');
    policy.items.forEach((text) => {
      const li = document.createElement('li');
      li.textContent = text;
      list.appendChild(li);
    });
    policySheet.querySelector('#policySheetBody').replaceChildren(list);
    policySheet.hidden = false;
    document.body.classList.add('sheet-open');
    policySheet.querySelector('#policySheetClose').focus();
  });
  policySheet?.addEventListener('click', (e) => {
    if (e.target === policySheet || e.target.closest('#policySheetClose')) closePolicy();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePolicy();
  });

  // 3. 메인 공지 요약 카드의 학교/학과 전환
  document.querySelectorAll('[data-notice-pane]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pane = btn.dataset.noticePane;
      document.querySelectorAll('[data-notice-pane]').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', String(on));
      });
      document.querySelectorAll('.notice-pane').forEach((ul) => {
        ul.hidden = ul.dataset.pane !== pane;
      });
    });
  });

  // 4. 공지 탭 검색: 제목에 검색어가 들어간 공지만 표시
  searchInput?.addEventListener('input', () => {
    const keyword = searchInput.value.trim().toLowerCase();
    document.querySelectorAll('.c-notice li').forEach((li) => {
      li.hidden = keyword !== '' && !li.textContent.toLowerCase().includes(keyword);
    });
  });
});
