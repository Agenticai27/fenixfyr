/* Workouts, recipes and wellness. Loaded only when "training" is true in src/data/site.json. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* Workout builder */
  const form = $('#builder'), list = $('#session-moves');
  let plan = null, turn = 0;
  const names = { full: 'whole body', legs: 'legs', upper: 'upper body', core: 'core' };

  function shuffled(items, seed) {
    const a = [...items];
    let s = seed * 9301 + 49297;
    for (let i = a.length - 1; i > 0; i--) {
      s = (s * 9301 + 49297) % 233280;
      const j = Math.floor((s / 233280) * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function makePlan() {
    const min = +form.min.value, kit = form.kit.value, focus = form.focus.value;
    const fits = Object.values(FX.moves).filter((m) => m.focus.includes(focus) && (kit === 'dumbbells' ? m.id !== 'squat' : m.kit === 'none'));
    const mix = (list) => (turn ? shuffled(list, turn) : list);
    // With dumbbells, use them first and fill in with bodyweight moves
    const pool = kit === 'dumbbells'
      ? [...mix(fits.filter((m) => m.kit === 'dumbbells')), ...mix(fits.filter((m) => m.kit === 'none'))]
      : mix(fits);
    const count = min === 30 && pool.length >= 6 ? 6 : 5;
    let moves = pool.slice(0, count);
    if (kit === 'dumbbells') moves = shuffled(moves, turn + 3);
    return { min, focus, moves, rounds: min / moves.length };
  }

  function showPlan() {
    plan = makePlan();
    $('#session-title').textContent = `${plan.min} minutes, ${names[plan.focus]}`;
    $('#session-how').textContent = `${plan.moves.length} moves, ${plan.rounds} rounds. Work for 40 seconds, rest for 20.`;
    list.style.setProperty('--n', plan.moves.length);
    list.replaceChildren(...plan.moves.map((m) => {
      const li = document.createElement('li');
      li.className = 'move';
      const fig = document.createElement('div');
      fig.className = 'fig';
      fig.dataset.move = m.id;
      const h = document.createElement('h3');
      h.textContent = m.name;
      const p = document.createElement('p');
      p.textContent = m.cue;
      li.append(fig, h, p);
      return li;
    }));
    FX.scan(list);
  }

  if (form) {
    form.addEventListener('change', () => { turn = 0; showPlan(); });
    form.addEventListener('submit', (e) => e.preventDefault());
    $('#session-swap').addEventListener('click', () => {
      const before = plan.moves.map((m) => m.id).join();
      do { turn++; showPlan(); } while (plan.moves.map((m) => m.id).join() === before && turn < 60);
    });
    $('#session-start').addEventListener('click', () => startTimer(plan));
    showPlan();
  }

  /* Interval timer */
  function startTimer(p) {
    const WORK = 40, REST = 20, READY = 5;
    const steps = [{ phase: 'ready', secs: READY, move: p.moves[0], round: 1 }];
    for (let r = 1; r <= p.rounds; r++) {
      p.moves.forEach((move, i) => {
        steps.push({ phase: 'work', secs: WORK, move, round: r });
        const next = p.moves[i + 1] || (r < p.rounds ? p.moves[0] : null);
        if (next) steps.push({ phase: 'rest', secs: REST, move: next, round: p.moves[i + 1] ? r : r + 1 });
      });
    }
    const box = document.createElement('dialog');
    box.className = 'timer';
    box.setAttribute('aria-label', 'Workout timer');
    box.innerHTML = `
      <div class="timer-bar"><span class="t-round"></span><button type="button" class="t-sound" aria-pressed="true">Sound on</button></div>
      <div class="timer-mid"><div><div class="timer-count" role="timer"></div><h2 class="timer-name" aria-live="assertive"></h2><p class="timer-cue"></p></div><div class="fig"></div></div>
      <div class="timer-do"><div><button type="button" class="main t-pause"><span>Pause</span></button><button type="button" class="t-skip">Skip</button></div><button type="button" class="t-end">End workout</button></div>`;
    document.body.append(box);
    const el = (s) => $(s, box);
    let i = 0, left = steps[0].secs, paused = false, sound = true, audio = null, lock = null, last = performance.now(), shown = null;

    const beep = (hz, len = 0.12) => {
      if (!sound) return;
      try {
        audio = audio || new AudioContext();
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = hz;
        g.gain.setValueAtTime(0.18, audio.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + len);
        o.connect(g).connect(audio.destination);
        o.start();
        o.stop(audio.currentTime + len);
      } catch { /* no audio */ }
    };
    const paint = () => {
      const s = steps[i];
      box.dataset.phase = s.phase;
      el('.t-round').textContent = `Round ${s.round} of ${p.rounds}`;
      el('.timer-name').textContent = s.phase === 'work' ? s.move.name : s.phase === 'ready' ? `First: ${s.move.name}` : `Rest. Next: ${s.move.name}`;
      el('.timer-cue').textContent = s.move.cue;
      FX.figure(el('.fig'), s.move.id);
    };
    const count = () => {
      const n = Math.ceil(left);
      if (n === shown) return;
      shown = n;
      el('.timer-count').textContent = n;
      if (n <= 3 && n > 0) beep(520);
    };
    const go = (n) => {
      if (n >= steps.length) return finish();
      i = n;
      left = steps[i].secs;
      shown = null;
      beep(steps[i].phase === 'work' ? 880 : 390, 0.3);
      paint();
      count();
    };
    const finish = () => {
      clearInterval(clock);
      box.dataset.phase = 'done';
      el('.t-round').textContent = `${p.rounds} rounds`;
      el('.timer-count').textContent = p.min;
      el('.timer-name').textContent = 'Minutes done';
      el('.timer-cue').textContent = 'Good work. Drink some water, then go and eat something.';
      el('.t-pause').hidden = el('.t-skip').hidden = true;
      el('.t-end').textContent = 'Close';
      beep(660, 0.5);
    };
    const clock = setInterval(() => {
      const now = performance.now(), dt = (now - last) / 1000;
      last = now;
      if (paused) return;
      left -= dt;
      if (left <= 0) go(i + 1); else count();
    }, 100);

    el('.t-pause').addEventListener('click', () => {
      paused = !paused;
      $('span', el('.t-pause')).textContent = paused ? 'Resume' : 'Pause';
    });
    el('.t-skip').addEventListener('click', () => go(i + 1));
    el('.t-sound').addEventListener('click', (e) => {
      sound = !sound;
      e.target.textContent = sound ? 'Sound on' : 'Sound off';
      e.target.setAttribute('aria-pressed', sound);
    });
    el('.t-end').addEventListener('click', () => box.close());
    box.addEventListener('close', () => {
      clearInterval(clock);
      if (lock) lock.release().catch(() => {});
      if (audio) audio.close();
      box.remove();
      $('#session-start').focus();
    });
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { lock = l; }).catch(() => {});
    box.showModal();
    paint();
    count();
  }

  /* Move library filter */
  const library = $('#library');
  if (library) {
    $$('.filter button').forEach((b) => b.addEventListener('click', () => {
      $$('.filter button').forEach((x) => x.setAttribute('aria-pressed', x === b));
      const f = b.dataset.filter;
      $$('.move', library).forEach((m) => { m.hidden = f !== 'all' && !m.dataset.tags.split(' ').includes(f); });
    }));
  }

  /* Guided breathing: in 4, hold 4, out 4, hold 4 */
  const breath = $('#breath');
  if (breath) {
    const cue = $('#breath-cue'), button = $('#breath-go'), rest = cue.textContent;
    const beats = [['Breathe in', 'open'], ['Hold', 'open'], ['Breathe out', 'shut'], ['Hold', 'shut']];
    let timer = null;
    const stop = (text) => {
      clearTimeout(timer);
      timer = null;
      breath.classList.remove('is-on');
      breath.style.removeProperty('--beat');
      delete breath.dataset.wings;
      cue.textContent = text;
      button.textContent = 'Start breathing';
    };
    const step = (n) => {
      if (n === 16) return stop('Done. That was one minute. Go again if you like.');
      const [text, wings] = beats[n % 4];
      cue.textContent = text;
      breath.dataset.wings = wings;
      timer = setTimeout(step, 4000, n + 1);
    };
    button.addEventListener('click', () => {
      if (timer) return stop(rest);
      button.textContent = 'Stop';
      breath.classList.add('is-on');
      cue.textContent = 'Get ready';
      breath.dataset.wings = 'shut';
      timer = setTimeout(() => { breath.style.setProperty('--beat', '4s'); step(0); }, 1500);
    });
  }

  /* Recipe servings */
  const serves = $('.serves');
  if (serves) {
    const base = +serves.dataset.base, out = $('output', serves), [less, more] = $$('button', serves);
    const parts = [[0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, '']];
    let now = base;
    const original = new Map($$('[data-qty]').map((el) => [el, el.textContent]));
    const show = (n, unit) => {
      if (unit === 'mL' || unit === 'g') return String(n >= 20 ? Math.round(n / 5) * 5 : n >= 5 ? Math.round(n) : Math.round(n * 2) / 2);
      if (!unit) n = Math.max(0.5, Math.round(n * 2) / 2); // half an onion is fine, a quarter of a lime isn't
      const whole = Math.floor(n + 1e-6);
      const near = parts.reduce((a, b) => (Math.abs(b[0] - (n - whole)) < Math.abs(a[0] - (n - whole)) ? b : a));
      const w = near[0] === 1 ? whole + 1 : whole;
      return (w || !near[1] ? w || '¼' : '') + near[1];
    };
    const paint = () => {
      out.textContent = `Serves ${now}`;
      less.disabled = now <= 1;
      more.disabled = now >= 12;
      $$('[data-qty]').forEach((el) => {
        const unit = el.nextElementSibling && el.nextElementSibling.textContent;
        el.textContent = now === base ? original.get(el) : show((+el.dataset.qty * now) / base, unit);
      });
    };
    serves.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      now = Math.min(12, Math.max(1, now + +b.dataset.step));
      paint();
    });
  }
})();
