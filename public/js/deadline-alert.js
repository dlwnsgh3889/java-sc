// 과제 마감 알림
// - 과제 탭의 '마감 알림 켜기'를 누르면 브라우저 알림 권한을 받아요.
// - 앱(또는 사이트)을 열 때와 열어 둔 동안 30분마다, 오늘·내일 마감인 미완료 과제를 알림으로 알려 줘요.
// - 같은 과제는 하루에 한 번만 알려요.
// - 한계: 서버에서 보내는 푸시가 아니라서, 그날 앱을 한 번도 열지 않으면 알림이 오지 않아요.
(() => {
  const ON_KEY = 'campusDeadlineAlert_v1'; // 'on' | 'off'
  const SENT_KEY = 'campusDeadlineSent_v1'; // { 과제키: '2026-12-05' }
  const CHECK_EVERY = 30 * 60 * 1000;

  const supported = 'Notification' in window;
  const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  const isOn = () => {
    try {
      return localStorage.getItem(ON_KEY) === 'on';
    } catch {
      return false;
    }
  };
  const setOn = (on) => {
    try {
      localStorage.setItem(ON_KEY, on ? 'on' : 'off');
    } catch {
      /* 저장 못 해도 이번 접속 동안은 동작 */
    }
  };
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  // 알림 띄우기: 설치한 앱(안드로이드)에서는 서비스 워커로 띄워야 보임
  async function show(title, body, tag) {
    const options = { body, tag, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url: '/' } };
    try {
      const reg = await navigator.serviceWorker?.getRegistration?.();
      if (reg) return await reg.showNotification(title, options);
    } catch {
      /* 서비스 워커가 없으면 아래 방식으로 */
    }
    try {
      new Notification(title, options);
    } catch {
      /* 일부 모바일 브라우저는 서비스 워커로만 가능 */
    }
  }

  function readSent() {
    try {
      const sent = JSON.parse(localStorage.getItem(SENT_KEY)) || {};
      const day = today();
      Object.keys(sent).forEach((k) => sent[k] !== day && delete sent[k]); // 지난 기록 정리
      return sent;
    } catch {
      return {};
    }
  }

  // 오늘·내일 마감인 미완료 과제 확인 → 아직 안 알린 것만 알림
  function check() {
    if (!supported || !isOn() || Notification.permission !== 'granted') return;
    const list = window.CampusFeatures?.getUpcomingAssignments?.() || [];
    const sent = readSent();
    const day = today();
    const due = list.filter((a) => !a.done && a.diff <= 1);
    const fresh = due.filter((a) => !sent[`${a.kind}:${a.id ?? a.title}:${a.dueDate}:${a.diff}`]);
    if (!fresh.length) return;

    const label = (a) => `${a.diff === 0 ? '오늘' : '내일'} 마감 · ${a.title}${a.kind === 'class' ? ' (반 공통)' : ''}`;
    if (fresh.length === 1) {
      const a = fresh[0];
      show(a.diff === 0 ? '오늘 마감인 과제가 있어요' : '내일 마감인 과제가 있어요', label(a), `deadline-${day}`);
    } else {
      show(`마감 임박 과제 ${fresh.length}개`, fresh.map(label).join('\n'), `deadline-${day}`);
    }
    fresh.forEach((a) => {
      sent[`${a.kind}:${a.id ?? a.title}:${a.dueDate}:${a.diff}`] = day;
    });
    try {
      localStorage.setItem(SENT_KEY, JSON.stringify(sent));
    } catch {
      /* 저장 못 하면 다음 확인 때 한 번 더 알릴 수 있음 */
    }
  }

  // 과제 탭의 켜기/끄기 버튼과 안내 문구
  function renderControl() {
    const btn = document.getElementById('deadlineToggle');
    const status = document.getElementById('deadlineStatus');
    if (!btn || !status) return;
    if (!supported) {
      btn.hidden = true;
      status.textContent = isIOS ? '아이폰은 홈 화면에 앱으로 설치하면 알림을 받을 수 있어요.' : '이 브라우저는 알림을 지원하지 않아요.';
      return;
    }
    if (Notification.permission === 'denied') {
      btn.hidden = true;
      status.textContent = '알림이 차단돼 있어요. 브라우저 설정에서 이 사이트 알림을 허용해 주세요.';
      return;
    }
    const on = isOn() && Notification.permission === 'granted';
    btn.hidden = false;
    btn.textContent = on ? '알림 끄기' : '마감 알림 켜기';
    btn.classList.toggle('lime', !on);
    btn.classList.toggle('outline', on);
    btn.setAttribute('aria-pressed', String(on));
    status.textContent = on ? '오늘·내일 마감인 과제를 하루 한 번 알려 드려요.' : '마감 하루 전과 당일에 알림을 받을 수 있어요.';
  }

  document.addEventListener('click', async (e) => {
    if (!e.target.closest('#deadlineToggle')) return;
    if (isOn() && Notification.permission === 'granted') {
      setOn(false);
      renderControl();
      return;
    }
    const permission = await Notification.requestPermission();
    setOn(permission === 'granted');
    renderControl();
    if (permission === 'granted') {
      show('마감 알림이 켜졌어요', '오늘·내일 마감인 과제가 있으면 알려 드릴게요.', 'deadline-on');
      setTimeout(check, 1500);
    }
  });

  // 반 공통 과제를 서버에서 받아온 뒤에 확인하도록 화면이 다 그려지고 잠깐 뒤에 실행
  let timer = null;
  document.addEventListener('campus:rendered', () => {
    renderControl();
    clearTimeout(timer);
    timer = setTimeout(check, 2000);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  setInterval(check, CHECK_EVERY);
  renderControl();
})();
