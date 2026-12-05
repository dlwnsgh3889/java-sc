// 앱 설치(PWA) 지원: 서비스 워커 등록 + 안드로이드 크롬의 '앱 설치' 버튼 처리 + 하단 '앱으로 설치하기' 안내
(function () {
  // 서비스 워커는 https 또는 localhost에서만 동작합니다.
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('앱 기능 등록 실패:', err));
    });
  }

  // 안드로이드 크롬: 설치 가능할 때 '앱 설치' 버튼 표시
  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    document.querySelectorAll('[data-install-app]').forEach((btn) => { btn.hidden = false; });
  });
  document.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-install-app]');
    if (!btn || !installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice.catch(() => null);
    installPrompt = null;
    btn.hidden = true;
  });
  window.addEventListener('appinstalled', () => {
    document.querySelectorAll('[data-install-app]').forEach((btn) => { btn.hidden = true; });
    document.querySelectorAll('.footer-install').forEach((box) => { box.hidden = true; });
  });

  // 하단 '앱으로 설치하기' (모바일 전용)
  // 바로 설치 가능하면(안드로이드 크롬) 설치 창, 아니면(아이폰 사파리 등) 홈 화면 추가 방법 안내
  const isInstalled = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isInstalled) document.querySelectorAll('.footer-install').forEach((box) => { box.hidden = true; });

  const INSTALL_GUIDE = {
    ios: ['사파리(Safari)로 이 페이지를 열어 주세요.', '화면 아래 공유 버튼(네모에 위쪽 화살표)을 누르세요.', '목록에서 [홈 화면에 추가]를 누르고 [추가]를 누르면 끝이에요.'],
    other: ['크롬(Chrome) 오른쪽 위 ⋮ 메뉴를 누르세요.', '[앱 설치] 또는 [홈 화면에 추가]를 누르세요.', '홈 화면에 생긴 캠퍼스 아이콘으로 바로 열 수 있어요.']
  };
  document.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-install-guide]');
    if (!btn) return;
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice.catch(() => null);
      installPrompt = null;
      return;
    }
    const sheet = document.getElementById('policySheet');
    if (!sheet) return;
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    sheet.querySelector('#policySheetTitle').textContent = '앱으로 설치하기';
    const list = document.createElement('ol');
    (isIOS ? INSTALL_GUIDE.ios : INSTALL_GUIDE.other).forEach((text) => {
      const li = document.createElement('li');
      li.textContent = text;
      list.appendChild(li);
    });
    sheet.querySelector('#policySheetBody').replaceChildren(list);
    sheet.hidden = false;
    document.body.classList.add('sheet-open');
    sheet.querySelector('#policySheetClose')?.focus();
  });
})();
