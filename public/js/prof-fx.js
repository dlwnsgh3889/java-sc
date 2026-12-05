// 교수님 랭킹 재미 효과
// 1) 교수님 카드: 교수님을 누르면 3D로 기울어지는 카드 (칭호 도장 · 해시태그 · 리뷰), 1~3위는 상시 반짝임
// 2) 1위 교체 연출: 1위가 바뀌면 새 1위가 칼로 이전 1위 카드를 베고 왕관을 쓴 뒤 목록 1위 자리로 들어감
window.CampusFeatures = window.CampusFeatures || {};

(() => {
  // 평가할 때 고를 수 있는 해시태그 (server.js의 PROF_TAGS와 같아야 함)
  const PROF_TAGS = ['꿀강', '설명맛집', '질문환영', '열정가득', '학점잘줌', '과제폭탄', '팀플많음', '출석체크빡셈', '시험어려움', 'PPT그대로'];

  // 가장 많이 달린 해시태그로 정하는 칭호
  const TAG_TITLES = {
    꿀강: '꿀강 장인',
    설명맛집: '설명 장인',
    질문환영: '친절왕',
    열정가득: '열정 폭발',
    학점잘줌: '학점 천사',
    과제폭탄: '과제의 신',
    팀플많음: '팀플 마스터',
    출석체크빡셈: '출석 수호자',
    시험어려움: '시험 보스',
    PPT그대로: 'PPT 정석파'
  };

  const esc = (text) =>
    String(text ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const pad = (n) => String(n).padStart(2, '0');

  // 해시태그를 많은 순으로 [['꿀강', 3], ...]
  const sortedTags = (prof) => Object.entries(prof.tags || {}).sort((a, b) => b[1] - a[1]);

  // 칭호 정하기: 리뷰 수 1등 → 리뷰왕, 아니면 가장 많은 해시태그, 없으면 별점 기준
  function getProfTitle(prof, list) {
    if (!prof.votes) return { text: '평가 대기 중', tone: 'muted' };
    const maxVotes = Math.max(...list.map((p) => p.votes || 0));
    if (prof.votes >= 3 && prof.votes === maxVotes) return { text: '리뷰왕', tone: 'red' };
    const top = sortedTags(prof)[0];
    if (top) return { text: TAG_TITLES[top[0]] || `#${top[0]}`, tone: 'red' };
    if (prof.rating >= 4.5) return { text: '믿고 듣는 강의', tone: 'red' };
    if (prof.rating >= 4) return { text: '탄탄한 강의', tone: 'red' };
    return { text: '성장 중', tone: 'muted' };
  }

  // ---------- 1. 교수님 상세 창 ----------
  let sheetLastFocus = null;

  // 1~3위 카드는 상시로 반짝이고 천천히 흔들림 (금·은·동)
  const SHINY = { 1: 'is-gold', 2: 'is-silver', 3: 'is-bronze' };

  function openProfSheet({ prof, rank, list, reviews }) {
    const overlay = document.querySelector('#profSheet');
    if (!overlay) return;
    sheetLastFocus = document.activeElement;
    const title = getProfTitle(prof, list);
    const tags = sortedTags(prof);
    const myReviews = reviews.filter((r) => r.profName === prof.name).slice(0, 3);
    const tone = (prof.votes && SHINY[rank]) || '';

    overlay.querySelector('#profSheetBody').innerHTML = `
      <div class="pcard-float${tone ? ' is-idle' : ''}">
        <article class="pcard ${tone}" id="profTiltCard" aria-label="${esc(prof.name)} 카드">
          <span class="pcard-rank">${pad(rank)}</span>
          <span class="prof-stamp is-${title.tone}" id="profStamp">${esc(title.text)}</span>
          <strong class="pcard-name">${esc(prof.name)}</strong>
          <span class="pcard-subject">${esc(prof.subject)}</span>
          <span class="pcard-score">${prof.votes ? `★ ${prof.rating.toFixed(1)} · ${prof.votes}표` : '아직 평가 없음'}</span>
          <div class="pcard-section">
            ${tags.length
              ? `<ul class="pcard-tags">${tags.map(([tag, count]) => `<li>#${esc(tag)} <b>${count}</b></li>`).join('')}</ul>`
              : '<p class="pcard-empty">아직 해시태그가 없어요</p>'}
          </div>
          <div class="pcard-section">
            <p class="pcard-label">리뷰</p>
            ${myReviews.length
              ? `<ul class="pcard-reviews">${myReviews
                  .map((r) => `<li><span class="pcard-stars">${'★'.repeat(r.star)}${'☆'.repeat(5 - r.star)}</span>${esc(r.comment)}</li>`)
                  .join('')}</ul>`
              : '<p class="pcard-empty">아직 리뷰가 없어요</p>'}
          </div>
          <span class="pcard-glare" aria-hidden="true"></span>
        </article>
      </div>`;

    overlay.hidden = false;
    document.body.classList.add('sheet-open');
    overlay.querySelector('.prof-card-dialog')?.focus();

    // 칭호 도장: 창이 열리고 잠깐 뒤에 "쾅"
    const card = overlay.querySelector('#profTiltCard');
    const stamp = overlay.querySelector('#profStamp');
    if (!reduceMotion()) {
      stamp.style.opacity = '0';
      setTimeout(() => {
        stamp.style.opacity = '';
        stamp.classList.add('is-stamped');
      }, 280);
    }
    bindTilt(card);
  }

  // 부드러운 3D 기울기: 목표 각도로 매 프레임 조금씩 따라가서(감속) 움직임이 매끄러움
  const tilts = new WeakMap();
  function tiltTo(el, { rx = 0, ry = 0, scale = 1, lift = 0, persp = 700 }) {
    let st = tilts.get(el);
    if (!st) {
      st = { rx: 0, ry: 0, scale: 1, lift: 0, raf: 0 };
      tilts.set(el, st);
    }
    Object.assign(st, { trx: rx, try: ry, tscale: scale, tlift: lift, persp });
    if (st.raf) return;
    el.classList.add('is-tilt-live');
    const step = () => {
      const k = 0.16;
      st.rx += (st.trx - st.rx) * k;
      st.ry += (st.try - st.ry) * k;
      st.scale += (st.tscale - st.scale) * k;
      st.lift += (st.tlift - st.lift) * k;
      const settled = Math.abs(st.trx - st.rx) < 0.05 && Math.abs(st.try - st.ry) < 0.05 && Math.abs(st.tscale - st.scale) < 0.001 && Math.abs(st.tlift - st.lift) < 0.05;
      if (settled && !st.trx && !st.try && st.tscale === 1 && !st.tlift) {
        el.style.transform = '';
        el.classList.remove('is-tilt-live');
        st.rx = st.ry = st.lift = 0;
        st.scale = 1;
        st.raf = 0;
        return;
      }
      el.style.transform = `perspective(${st.persp}px) translateY(${st.lift}px) rotateX(${st.rx}deg) rotateY(${st.ry}deg) scale(${st.scale})`;
      st.raf = requestAnimationFrame(step);
    };
    st.raf = requestAnimationFrame(step);
  }

  // 교수님 카드: 마우스(또는 손가락)를 따라 부드럽게 기울고 반사광이 움직임
  // 카드가 기울면서 가장자리가 커서에서 벗어나도 흔들리지 않도록, 카드 주변 영역 전체에서 위치를 계산
  let tiltCard = null;
  let tiltBound = false;
  function bindTilt(card) {
    tiltCard = card;
    if (!card || reduceMotion() || tiltBound) return;
    const overlay = document.querySelector('#profSheet');
    if (!overlay) return;
    tiltBound = true;
    const reset = () => {
      if (!tiltCard) return;
      tiltTo(tiltCard, { persp: 900 });
      tiltCard.classList.remove('is-tilting');
      tiltCard.parentElement?.classList.remove('is-held');
    };
    overlay.addEventListener('pointermove', (e) => {
      const c = tiltCard;
      if (!c || !c.isConnected) return;
      const r = c.getBoundingClientRect();
      const pad = 40;
      if (e.clientX < r.left - pad || e.clientX > r.right + pad || e.clientY < r.top - pad || e.clientY > r.bottom + pad) {
        reset();
        return;
      }
      const x = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
      const y = Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1);
      tiltTo(c, { rx: (0.5 - y) * 20, ry: (x - 0.5) * 20, scale: 1.03, persp: 900 });
      c.style.setProperty('--mx', `${x * 100}%`);
      c.style.setProperty('--my', `${y * 100}%`);
      c.classList.add('is-tilting');
      c.parentElement?.classList.add('is-held');
    });
    overlay.addEventListener('pointerleave', reset);
    overlay.addEventListener('pointercancel', reset);
  }

  // 랭킹 목록 카드도 마우스를 올리면 부드럽게 3D로 기울어짐 (목록이 다시 그려져도 동작하도록 목록에 한 번만 연결)
  function bindListTilt(listEl) {
    if (!listEl || reduceMotion()) return;
    let current = null;
    const release = () => {
      if (!current) return;
      tiltTo(current, { persp: 600 });
      current = null;
    };
    listEl.addEventListener('pointermove', (e) => {
      const item = e.target.closest('[data-prof-id]');
      if (item !== current) release();
      if (!item) return;
      current = item;
      const r = item.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      const max = r.width > 500 ? 5 : 18; // 가로로 긴 목록 줄은 조금만
      tiltTo(item, { rx: -y * max, ry: x * max, scale: r.width > 500 ? 1.01 : 1.03, lift: -3, persp: 600 });
    });
    listEl.addEventListener('pointerleave', release);
  }

  function closeProfSheet() {
    const overlay = document.querySelector('#profSheet');
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    document.body.classList.remove('sheet-open');
    sheetLastFocus?.focus?.();
  }

  function initProfSheet() {
    const overlay = document.querySelector('#profSheet');
    if (!overlay) return;
    overlay.addEventListener('click', (e) => {
      // 카드 바깥(어두운 배경)을 누르면 닫힘
      if (!e.target.closest('#profTiltCard')) closeProfSheet();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !overlay.hidden) closeProfSheet();
    });
  }

  // ---------- 2. 1위 교체 연출 ----------
  const TOP_KEY = 'campusRankTop_v1'; // 마지막으로 본 1위 (학과·학년별)
  let pendingShow = null; // 랭킹이 안 보이는 탭에 있을 때 미뤄 둔 연출
  let playing = false;

  function readTops() {
    try {
      return JSON.parse(localStorage.getItem(TOP_KEY)) || {};
    } catch {
      return {};
    }
  }

  // 1위 교체 연출은 교수랭킹 탭에서만 재생 (다른 탭에 있으면 교수랭킹 탭에 들어올 때 재생)
  const rankingVisible = () => document.querySelector('#mainContainer')?.dataset.view === 'prof';

  // 랭킹을 그릴 때마다 호출: 이전에 본 1위와 다르면 연출 재생
  function checkTopChange(key, sorted) {
    const top = sorted[0];
    if (!top || !top.votes) return;
    const tops = readTops();
    const prev = tops[key];
    tops[key] = { id: top.id, ranks: Object.fromEntries(sorted.map((p, i) => [p.id, i + 1])) };
    try {
      localStorage.setItem(TOP_KEY, JSON.stringify(tops));
    } catch {
      /* 저장 못 해도 연출만 생략 */
    }
    if (!prev || prev.id === top.id) return;
    const oldTop = sorted.find((p) => p.id === prev.id);
    if (!oldTop) return; // 학년 변경 등으로 이전 1위가 목록에 없으면 생략
    const show = { oldTop, newTop: top, fromRank: prev.ranks?.[top.id] || 2 };
    if (rankingVisible() && document.visibilityState === 'visible') playOverthrow(show);
    else pendingShow = show;
  }

  // 교수랭킹 탭으로 들어오면 미뤄 둔 연출 재생
  function watchView() {
    const main = document.querySelector('#mainContainer');
    if (!main) return;
    const tryPending = () => {
      if (pendingShow && rankingVisible() && document.visibilityState === 'visible') {
        const show = pendingShow;
        pendingShow = null;
        setTimeout(() => playOverthrow(show), 350);
      }
    };
    new MutationObserver(tryPending).observe(main, { attributes: true, attributeFilter: ['data-view'] });
    document.addEventListener('visibilitychange', tryPending);
  }

  // 화면에 보이는 랭킹 목록의 1위 줄
  function findTopRow(id) {
    const rows = document.querySelectorAll(`[data-prof-id="${CSS.escape(id)}"]`);
    return [...rows].find((el) => el.offsetParent !== null && el.getBoundingClientRect().height > 0) || null;
  }

  function flashTopRow(id) {
    const row = findTopRow(id);
    if (!row) return;
    row.classList.remove('rank-new-top');
    void row.offsetWidth;
    row.classList.add('rank-new-top');
  }

  async function playOverthrow({ oldTop, newTop, fromRank }) {
    if (playing) return;
    if (reduceMotion()) {
      flashTopRow(newTop.id);
      return;
    }
    playing = true;
    let skipped = false;
    class Skip extends Error {}
    const wait = (ms) => new Promise((res, rej) => setTimeout(() => (skipped ? rej(new Skip()) : res()), ms));
    const an = (el, kf, o) => el.animate(kf, { fill: 'forwards', ...o }).finished.then(() => { if (skipped) throw new Skip(); });
    const soft = (p) => p.catch(() => {});

    // 640×480 무대를 화면 크기에 맞게 줄여서 가운데에 놓음
    const root = document.createElement('div');
    root.className = 'rank-fx';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', `새 1위: ${newTop.name}`);
    root.innerHTML = '<div class="rank-fx-dim"></div><div class="rank-fx-stage"><svg class="rank-fx-rays" viewBox="0 0 640 480" aria-hidden="true"></svg><svg class="rank-fx-trail" viewBox="0 0 640 480" aria-hidden="true"></svg><p class="rank-fx-title"></p></div><canvas class="rank-fx-confetti"></canvas><span class="rank-fx-skip">눌러서 건너뛰기</span>';
    document.body.appendChild(root);
    const dim = root.querySelector('.rank-fx-dim');
    const stage = root.querySelector('.rank-fx-stage');
    const raysSvg = root.querySelector('.rank-fx-rays');
    const trailSvg = root.querySelector('.rank-fx-trail');
    const title = root.querySelector('.rank-fx-title');
    const canvas = root.querySelector('.rank-fx-confetti');
    const scale = Math.min(1, (window.innerWidth - 24) / 640, (window.innerHeight - 24) / 480);
    stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
    root.addEventListener('click', () => { skipped = true; });

    const mk = (tag, cls, css, parent = stage) => {
      const el = document.createElement(tag);
      if (cls) el.className = cls;
      if (css) el.style.cssText = css;
      parent.appendChild(el);
      return el;
    };
    const card = (rankText, p, x, y, cls) => {
      const c = mk('div', `rank-fx-card ${cls}`, `left:${x}px;top:${y}px`);
      c.innerHTML = `<span class="no">${rankText}</span><strong>${esc(p.name)}</strong><span class="sc">★ ${p.rating.toFixed(1)} · ${p.votes}표</span>`;
      return c;
    };

    // 종이 폭죽 (팔랑이며 떨어짐)
    let parts = [];
    let raf = 0;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const confetti = (sources) => {
      const colors = ['#D4FF3A', '#ffffff', '#FF5B1F', '#2F6BFF', '#FAC775', '#ED93B1'];
      sources.forEach(([x, y, ang, spread, n, pow]) => {
        for (let i = 0; i < n; i++) {
          const a = ang + (Math.random() - 0.5) * spread;
          const v = pow * (0.5 + Math.random() * 0.7);
          parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, w: 6 + Math.random() * 6, h: 4 + Math.random() * 4, c: colors[(Math.random() * 6) | 0], l: 1, ph: Math.random() * 6 });
        }
      });
      const tick = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        parts = parts.filter((p) => p.l > 0 && p.y < canvas.height + 20);
        parts.forEach((p) => {
          p.vy = Math.min(p.vy + 0.16, 3.2);
          p.vx *= 0.99;
          p.x += p.vx + Math.sin((p.ph += 0.12)) * 0.6;
          p.y += p.vy;
          p.r += p.vr;
          p.l -= 0.004;
          ctx.save();
          ctx.globalAlpha = Math.min(1, p.l * 2);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.r);
          ctx.scale(Math.cos(p.ph * 1.3), 1);
          ctx.fillStyle = p.c;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        });
        raf = parts.length ? requestAnimationFrame(tick) : 0;
      };
      if (!raf) tick();
    };
    // 무대 좌표 → 화면 좌표 (폭죽 위치용)
    const toScreen = (x, y) => {
      const r = stage.getBoundingClientRect();
      return [r.left + x * scale, r.top + y * scale];
    };

    const sparks = (x, y, n) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 360;
        const d = mk('div', 'rank-fx-spark', `left:${x}px;top:${y}px;width:${30 + Math.random() * 60}px;background:${i % 3 ? '#fff' : '#D4FF3A'}`);
        soft(an(d, [
          { transform: `rotate(${a}deg) translateX(0) scaleX(.2)`, opacity: 1 },
          { transform: `rotate(${a}deg) translateX(${40 + Math.random() * 80}px) scaleX(1)`, opacity: 1, offset: 0.4 },
          { transform: `rotate(${a}deg) translateX(${120 + Math.random() * 80}px) scaleX(.1)`, opacity: 0 }
        ], { duration: 520, easing: 'cubic-bezier(.1,.8,.3,1)' }));
      }
    };

    const cx = 320;
    const y0 = 170;
    let B = null;
    try {
      await an(dim, [{ opacity: 0 }, { opacity: 0.92 }], { duration: 300 });
      const A = card('01', oldTop, cx - 270, y0, 'is-old');
      B = card(pad(fromRank), newTop, cx + 40, y0, 'is-new');
      soft(an(A, [{ transform: 'translateX(-360px) rotate(-8deg)' }, { transform: 'translateX(12px) rotate(1deg)', offset: 0.8 }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.2,.8,.2,1)' }));
      await an(B, [{ transform: 'translateX(360px) rotate(8deg)' }, { transform: 'translateX(-12px) rotate(-1deg)', offset: 0.8 }, { transform: 'none' }], { duration: 500, delay: 90, easing: 'cubic-bezier(.2,.8,.2,1)' });

      const vs = mk('div', 'rank-fx-vs', `left:${cx - 28}px;top:${y0 + 42}px`);
      vs.textContent = 'VS';
      await an(vs, [{ transform: 'scale(0) rotate(-90deg)' }, { transform: 'scale(1.25) rotate(8deg)', offset: 0.7 }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
      await wait(350);
      soft(an(vs, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.2)', opacity: 0 }], { duration: 200 }));

      // 기 모으기: 새 1위 카드가 떨리고 테두리가 깜빡
      B.classList.add('is-charging');
      soft(an(B, [{ transform: 'none' }, { transform: 'translate(-2px,1px)' }, { transform: 'translate(2px,-1px)' }, { transform: 'translate(-2px,-1px)' }, { transform: 'translate(2px,1px)' }, { transform: 'none' }], { duration: 420 }));

      // 칼 등장 → 뒤로 당겼다가 → 휘두르기 (궤적 남김)
      const px = cx + 20;
      const py = y0 + 150;
      const sword = mk('div', 'rank-fx-sword', `left:${px - 22}px;top:${py - 190}px`);
      sword.innerHTML = '<svg viewBox="0 0 44 230" width="44" height="230" aria-hidden="true"><polygon points="22,0 31,22 31,160 13,160 13,22" fill="#EDEDE8"/><polygon points="22,0 31,22 31,160 22,160" fill="#C9C8C2"/><rect x="20.5" y="24" width="3" height="128" rx="1.5" fill="#888780"/><rect x="1" y="158" width="42" height="10" rx="4" fill="#D4FF3A"/><rect x="16" y="168" width="12" height="44" rx="3" fill="#141414"/><rect x="16" y="176" width="12" height="3" fill="#D4FF3A"/><rect x="16" y="188" width="12" height="3" fill="#D4FF3A"/><rect x="16" y="200" width="12" height="3" fill="#D4FF3A"/><circle cx="22" cy="219" r="8" fill="#D4FF3A"/></svg>';
      await an(sword, [{ transform: 'rotate(80deg) translateY(60px)', opacity: 0 }, { transform: 'rotate(38deg)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
      await an(sword, [{ transform: 'rotate(38deg)' }, { transform: 'rotate(52deg)' }], { duration: 260, easing: 'ease-out' });
      const R = 175;
      const pt = (deg) => [px + R * Math.sin((deg * Math.PI) / 180), py - R * Math.cos((deg * Math.PI) / 180)];
      const [ax, ay] = pt(52);
      const [bx, by] = pt(-82);
      const arc = `M${ax},${ay} A${R},${R} 0 0 0 ${bx},${by}`;
      trailSvg.innerHTML = `<path d="${arc}" fill="none" stroke="#D4FF3A" stroke-width="14" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/><path d="${arc}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>`;
      trailSvg.querySelectorAll('path').forEach((p) => soft(an(p, [{ strokeDashoffset: 100, opacity: 1 }, { strokeDashoffset: 0, opacity: 1, offset: 0.6 }, { strokeDashoffset: 0, opacity: 0 }], { duration: 360, easing: 'cubic-bezier(.7,0,1,.5)' })));
      await an(sword, [{ transform: 'rotate(52deg)' }, { transform: 'rotate(-82deg)' }], { duration: 150, easing: 'cubic-bezier(.7,0,1,.5)' });
      await wait(70); // 맞는 순간 아주 잠깐 멈춤

      // 맞는 순간: 번쩍 + 불꽃 + 화면 흔들림 + 베인 자국
      const hx = cx - 150;
      const hy = y0 + 80;
      const flash = mk('div', 'rank-fx-flash', '', root);
      soft(an(flash, [{ opacity: 0.95 }, { opacity: 0 }], { duration: 260 }).then(() => flash.remove()));
      sparks(hx, hy, 26);
      stage.animate([{ translate: '0 0' }, { translate: '-10px 6px' }, { translate: '9px -7px' }, { translate: '-6px 3px' }, { translate: '3px -2px' }, { translate: '0 0' }], { duration: 380 });
      const slash = mk('div', 'rank-fx-slash', `left:${cx - 300}px;top:${y0 + 68}px`);
      await an(slash, [{ transform: 'rotate(-56deg) scaleX(0)' }, { transform: 'rotate(-56deg) scaleX(1.05)' }], { duration: 110 });
      await wait(260);

      // 이전 1위 카드 두 동강 + 파편
      [['polygon(0 0,63% 0,37% 100%,0 100%)', -90, 300, -28], ['polygon(63% 0,100% 0,100% 100%,37% 100%)', 60, 330, 22]].forEach(([clip, tx, ty, rot]) => {
        const half = A.cloneNode(true);
        half.style.clipPath = clip;
        stage.appendChild(half);
        soft(an(half, [
          { transform: 'none', opacity: 1 },
          { transform: `translate(${tx * 0.15}px,${ty * 0.05}px) rotate(${rot * 0.15}deg)`, opacity: 1, offset: 0.25 },
          { transform: `translate(${tx}px,${ty}px) rotate(${rot}deg)`, opacity: 0 }
        ], { duration: 1300, easing: 'cubic-bezier(.4,0,.9,.6)' }));
      });
      A.remove();
      soft(an(slash, [{ opacity: 1 }, { opacity: 0 }], { duration: 250 }));
      for (let i = 0; i < 14; i++) {
        const size = 4 + Math.random() * 6;
        const d = mk('div', 'rank-fx-debris', `left:${hx + (Math.random() - 0.5) * 120}px;top:${hy + (Math.random() - 0.5) * 60}px;width:${size}px;height:${size}px;background:${i % 2 ? '#fff' : '#C9C8C2'}`);
        soft(an(d, [{ transform: 'none', opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 160}px,${160 + Math.random() * 160}px) rotate(${Math.random() * 400}deg)`, opacity: 0 }], { duration: 1100, easing: 'cubic-bezier(.3,0,.9,.6)' }));
      }
      soft(an(sword, [{ transform: 'rotate(-82deg)', opacity: 1 }, { transform: 'rotate(-70deg) translateY(-20px)', opacity: 0 }], { duration: 450, delay: 200 }));
      await wait(450);

      // 대관식: 빛줄기 + 카드 커지며 라임색 01 + 왕관 + !!! + 폭죽 + 새 1위 도장 글자
      B.classList.remove('is-charging');
      let wedges = '';
      for (let i = 0; i < 14; i++) {
        const a1 = (i * 2 * Math.PI) / 14;
        const a2 = a1 + Math.PI / 14;
        wedges += `<polygon points="0,0 ${Math.cos(a1) * 520},${Math.sin(a1) * 520} ${Math.cos(a2) * 520},${Math.sin(a2) * 520}" fill="#D4FF3A" fill-opacity=".07"/>`;
      }
      raysSvg.innerHTML = `<g transform="translate(${cx},${y0 + 70})"><g class="rank-fx-rays-spin">${wedges}</g></g>`;
      soft(an(raysSvg, [{ opacity: 0 }, { opacity: 0.6 }], { duration: 400 }));
      const dx = cx - 115 - (cx + 40);
      await an(B, [{ transform: 'none' }, { transform: `translateX(${dx}px) translateY(-12px) scale(1.42) rotate(-3deg)`, offset: 0.75 }, { transform: `translateX(${dx}px) scale(1.35)` }], { duration: 620, easing: 'cubic-bezier(.3,1.2,.5,1)' });
      B.classList.add('is-crowned');
      const no = B.querySelector('.no');
      no.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(90deg)' }, { transform: 'rotateX(0)' }], { duration: 320 });
      setTimeout(() => { no.textContent = '01'; }, 160);
      const crown = mk('span', 'rank-fx-crown', `left:${cx - 37}px;top:${y0 - 84}px`);
      crown.textContent = '👑';
      crown.setAttribute('aria-hidden', 'true');
      soft(an(crown, [{ transform: 'translateY(-260px) rotate(-40deg)' }, { transform: 'translateY(12px) rotate(10deg) scaleY(.85)', offset: 0.65 }, { transform: 'translateY(-10px) rotate(-4deg)', offset: 0.82 }, { transform: 'none' }], { duration: 720, easing: 'ease-in' }));
      await wait(470);
      const marks = [-40, 0, 40].map((a, i) => {
        const m = mk('div', 'rank-fx-mark', `left:${cx - 4 + (i - 1) * 52}px;top:${y0 - 150}px`);
        soft(an(m, [{ transform: `rotate(${a}deg) scaleY(0)` }, { transform: `rotate(${a}deg) scaleY(1.4)`, offset: 0.4 }, { transform: `rotate(${a}deg) scaleY(1)` }], { duration: 420, delay: i * 60, easing: 'cubic-bezier(.3,1.5,.5,1)' }));
        return m;
      });
      const [sx, sy] = toScreen(cx, y0 + 70);
      const W = window.innerWidth;
      const H = window.innerHeight;
      confetti([[sx, sy, -Math.PI / 2, Math.PI * 2, 90, 9], [0, H, -Math.PI / 3, 0.5, 70, 15], [W, H, (-Math.PI * 2) / 3, 0.5, 70, 15]]);
      title.textContent = `새 1위! ${newTop.name}`;
      soft(an(title, [{ opacity: 0, transform: 'scale(2.2) rotate(-6deg)' }, { opacity: 1, transform: 'scale(.94) rotate(-2deg)', offset: 0.6 }, { opacity: 1, transform: 'rotate(-2deg)' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }));
      await wait(1700);

      // 마무리: 큰 카드가 목록의 1위 줄로 쏙 들어감
      [crown, ...marks, title, raysSvg].forEach((el) => soft(an(el, [{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: 250 })));
      const target = findTopRow(newTop.id);
      const b = B.getBoundingClientRect();
      B.getAnimations().forEach((a) => a.cancel());
      root.appendChild(B);
      Object.assign(B.style, { position: 'fixed', left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px`, transformOrigin: '0 0', zIndex: 3 });
      root.classList.add('is-leaving');
      soft(an(dim, [{ opacity: 0.92 }, { opacity: 0 }], { duration: 700, delay: 100 }));
      if (target) {
        target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        const t = target.getBoundingClientRect();
        await an(B, [
          { transform: 'none', borderRadius: '20px 20px 20px 4px', opacity: 1 },
          { transform: `translate(${t.left - b.left}px,${t.top - b.top}px) scale(${t.width / b.width},${t.height / b.height})`, borderRadius: '14px', opacity: 0.7 }
        ], { duration: 700, easing: 'cubic-bezier(.6,0,.2,1)' });
      } else {
        await an(B, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.6)', opacity: 0 }], { duration: 500 });
      }
    } catch (err) {
      if (!(err instanceof Skip)) console.warn(err);
    }
    cancelAnimationFrame(raf);
    root.remove();
    flashTopRow(newTop.id);
    playing = false;
  }

  window.CampusFeatures.profFx = { PROF_TAGS, getProfTitle, openProfSheet, bindListTilt, closeProfSheet, initProfSheet, checkTopChange, watchView, playOverthrow };
})();
