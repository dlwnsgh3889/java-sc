// 메인 상단 날씨 효과: 비가 오면 빗줄기, 눈이 오면 눈송이를 인사말 뒤에 연하게 그립니다.
// - 날씨는 app.js가 보내는 'campus:weather' 이벤트로 받습니다. 맑음·흐림·안개는 효과가 없습니다.
// - 발표 시연용: 주소 뒤에 ?weather=rain 또는 ?weather=snow 를 붙이면 실제 날씨와 상관없이 보여 줍니다.
// - 메인 탭이 아니거나 창이 가려져 있으면 멈추고, '동작 줄이기' 설정을 켠 기기에서는 그리지 않습니다.
(function () {
  const canvas = document.getElementById('weatherFx');
  const hero = document.getElementById('heroSummary');
  if (!canvas || !hero) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const forced = new URLSearchParams(location.search).get('weather'); // rain | snow
  let mode = 'none';
  let parts = [];
  let width = 0;
  let height = 0;
  let rafId = 0;

  function resize() {
    // 페이지 맨 위부터 인사말 아래까지 덮기
    const heroRect = hero.getBoundingClientRect();
    canvas.style.height = `${Math.round(heroRect.bottom + window.scrollY + 40)}px`;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawn(initial) {
    if (mode === 'rain') {
      return {
        x: Math.random() * width * 1.2,
        y: initial ? Math.random() * height : -20,
        len: 12 + Math.random() * 14,
        speed: 6 + Math.random() * 4,
        alpha: 0.2 + Math.random() * 0.25
      };
    }
    return {
      x: Math.random() * width,
      y: initial ? Math.random() * height : -6,
      r: 1.6 + Math.random() * 2.6,
      speed: 0.35 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.75 + Math.random() * 0.25
    };
  }

  function build() {
    // 화면 폭에 맞춰 개수 조절 (모바일은 적게)
    const base = mode === 'rain' ? 110 : mode === 'snow' ? 85 : 0;
    const count = Math.round(base * Math.min(1, Math.max(0.45, width / 1200)));
    parts = Array.from({ length: count }, () => spawn(true));
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    for (const p of parts) {
      if (mode === 'rain') {
        ctx.strokeStyle = `rgba(60, 70, 80, ${p.alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.len * 0.25, p.y + p.len);
        ctx.stroke();
        p.x -= p.speed * 0.25;
        p.y += p.speed;
        if (p.y > height) Object.assign(p, spawn(false));
      } else {
        p.phase += 0.02;
        ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
        ctx.strokeStyle = 'rgba(17, 17, 17, .14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.x + Math.sin(p.phase) * 8, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        p.y += p.speed;
        if (p.y > height + 6) Object.assign(p, spawn(false));
      }
    }
    rafId = requestAnimationFrame(draw);
  }

  const isVisible = () => !hero.hidden && !document.hidden;

  function stop() {
    cancelAnimationFrame(rafId);
    rafId = 0;
    canvas.hidden = true;
  }

  function start() {
    stop();
    if (mode === 'none' || reduceMotion || !isVisible()) {
      ctx.clearRect(0, 0, width, height);
      return;
    }
    canvas.hidden = false;
    resize();
    if (!parts.length) build();
    draw();
  }

  function setMode(next) {
    if (next === mode) return;
    mode = next;
    parts = [];
    start();
  }

  const statusToMode = (status) => (status === '비' ? 'rain' : status === '눈' ? 'snow' : 'none');

  document.addEventListener('campus:weather', (e) => {
    if (forced === 'rain' || forced === 'snow') return;
    setMode(statusToMode(e.detail?.status));
  });
  if (forced === 'rain' || forced === 'snow') setMode(forced);

  // 메인 탭을 벗어나면 인사말이 숨겨지므로 멈추고, 돌아오면 다시 시작
  new MutationObserver(() => (isVisible() ? start() : stop())).observe(hero, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', () => (isVisible() ? start() : stop()));
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      parts = [];
      start();
    }, 200);
  });
})();
