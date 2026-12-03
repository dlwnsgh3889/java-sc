// 앱 설치(PWA) 지원: 서비스 워커 등록 + 안드로이드 크롬의 '앱 설치' 버튼 처리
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
  });
})();
