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

function openRecordDetail(title, content) {
  const dialog = document.getElementById("recordDetail");
  document.getElementById("recordTitle").textContent = title;
  document.getElementById("recordBody").innerHTML = content;
  dialog.showModal();
  return dialog;
}
