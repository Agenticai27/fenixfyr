/*
  Exercise figures, drawn from the same pointed blade as the FENIXFYR phoenix.
  Each move in moves.json lists a few key positions (hips, shoulders, hands, feet).
  Knees and elbows are solved here so limbs never stretch between positions.
*/
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const L = { torso: 50, thigh: 42, shin: 41, upper: 29, fore: 29, neck: 17, head: 10.5 };
  const POINTS = ['h', 's', 'ff', 'fb', 'hf', 'hb', 'tf', 'tb', 'n'];
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const unit = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    return [dx / d, dy / d, d];
  };

  // Two-bone solve: returns [joint, end]
  function bend(a, b, l1, l2, dir) {
    let [ux, uy, d] = unit(a, b);
    const max = l1 + l2 - 0.05;
    if (d > max) { d = max; b = [a[0] + ux * d, a[1] + uy * d]; }
    const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - k * k)) * dir;
    return [[a[0] + ux * k - uy * h, a[1] + uy * k + ux * h], b];
  }

  // The blade: pointed at both ends, fullest just before the middle
  function blade(p, q, w, over = 3) {
    const [ux, uy] = unit(p, q);
    const a = [p[0] - ux * over, p[1] - uy * over], b = [q[0] + ux * over, q[1] + uy * over];
    const m = lerp(a, b, 0.44), f = (n) => n.toFixed(1);
    return `M${f(a[0])} ${f(a[1])}Q${f(m[0] - uy * w)} ${f(m[1] + ux * w)} ${f(b[0])} ${f(b[1])}Q${f(m[0] + uy * w)} ${f(m[1] - ux * w)} ${f(a[0])} ${f(a[1])}Z`;
  }

  function frames(move) {
    const first = move.frames[0];
    return move.frames.map((f) => {
      const o = { tf: [14, 2], tb: [14, 2], ...first, ...f };
      if (!o.n) { const [x, y] = unit(o.h, o.s); o.n = [x, y]; }
      if (!f.n && !first.n) { const [x, y] = unit(o.h, o.s); o.n = [x, y]; }
      return o;
    });
  }

  function poseAt(fr, ms) {
    // Each frame: travel to it over t, then wait for w
    const total = fr.reduce((s, f) => s + f.t + (f.w || 0), 0);
    let left = ms % total;
    for (let i = 0; i < fr.length; i++) {
      const cur = fr[i], next = fr[(i + 1) % fr.length];
      const w = cur.w || 0;
      if (left < w) return cur;
      left -= w;
      if (left < next.t) {
        const k = ease(left / next.t), out = {};
        for (const p of POINTS) out[p] = lerp(cur[p], next[p], k);
        return out;
      }
      left -= next.t;
    }
    return fr[0];
  }

  class Figure {
    constructor(el, move) {
      this.el = el;
      this.start = performance.now();
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', el.dataset.crop || '0 -24 220 214');
      svg.setAttribute('preserveAspectRatio', 'xMidYMax meet');
      svg.setAttribute('aria-hidden', 'true');
      this.parts = {};
      for (const [name, cls] of [['armB', 'b'], ['foreB', 'b'], ['propB', 'p'], ['thighB', 'b'], ['shinB', 'b'], ['footB', 'b'], ['torso', 't'], ['head', 't'], ['thighF', 'f'], ['shinF', 'f'], ['footF', 'f'], ['propF', 'p'], ['armF', 'f'], ['foreF', 'f']]) {
        const p = document.createElementNS(NS, name === 'head' ? 'circle' : 'path');
        p.setAttribute('class', 'fig-' + cls);
        if (name === 'head') p.setAttribute('r', L.head);
        svg.append(p);
        this.parts[name] = p;
      }
      el.replaceChildren(svg);
      this.setMove(move);
    }

    setMove(move) {
      this.move = move;
      this.fr = frames(move);
      this.start = performance.now();
      this.draw(this.fr[Math.min(1, this.fr.length - 1)]);
    }

    tick(now) { this.draw(poseAt(this.fr, now - this.start)); }

    draw(p) {
      const P = this.parts, set = (k, d) => P[k].setAttribute('d', d);
      const [tx, ty] = unit(p.h, p.s);
      const s = [p.h[0] + tx * L.torso, p.h[1] + ty * L.torso];
      const nl = Math.hypot(p.n[0], p.n[1]) || 1;
      const head = [s[0] + (p.n[0] / nl) * L.neck, s[1] + (p.n[1] / nl) * L.neck];
      const [kf, af] = bend(p.h, p.ff, L.thigh, L.shin, -1);
      const [kb, ab] = bend(p.h, p.fb, L.thigh, L.shin, -1);
      const [ef, wf] = bend(s, p.hf, L.upper, L.fore, 1);
      const [eb, wb] = bend(s, p.hb, L.upper, L.fore, 1);
      set('torso', blade(s, p.h, 21, 7));
      P.head.setAttribute('cx', head[0].toFixed(1));
      P.head.setAttribute('cy', head[1].toFixed(1));
      set('thighF', blade(p.h, kf, 15.5, 5)); set('shinF', blade(kf, af, 11.5, 4));
      set('thighB', blade(p.h, kb, 15.5, 5)); set('shinB', blade(kb, ab, 11.5, 4));
      set('footF', blade(af, [af[0] + p.tf[0], af[1] + p.tf[1]], 6.5, 3));
      set('footB', blade(ab, [ab[0] + p.tb[0], ab[1] + p.tb[1]], 6.5, 3));
      set('armF', blade(s, ef, 10.5, 4)); set('foreF', blade(ef, wf, 8.5, 4));
      set('armB', blade(s, eb, 10.5, 4)); set('foreB', blade(eb, wb, 8.5, 4));
      const prop = this.move.prop;
      set('propF', prop === 'hex' ? hex(wf) : prop === 'goblet' ? bell(wf) : 'M0 0');
      set('propB', prop === 'hex' ? hex(wb) : 'M0 0');
    }
  }

  const hex = ([x, y]) => {
    const r = 9.5;
    return 'M' + [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (Math.PI / 3) * i;
      return `${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`;
    }).join('L') + 'Z';
  };
  const bell = ([x, y]) => `M${x - 9} ${y - 15}h18v10h-6v12h6v10h-18v-10h6v-12h-6Z`;

  // One animation loop for every figure on screen
  const live = new Set();
  let running = false;
  const loop = (now) => {
    if (!live.size || still.matches) { running = false; return; }
    live.forEach((f) => f.tick(now));
    requestAnimationFrame(loop);
  };
  const wake = () => { if (!running && live.size && !still.matches) { running = true; requestAnimationFrame(loop); } };
  still.addEventListener('change', wake);
  const seen = new IntersectionObserver((entries) => {
    entries.forEach((e) => { e.isIntersecting ? live.add(e.target.fig) : live.delete(e.target.fig); });
    wake();
  }, { rootMargin: '80px' });

  const byId = Object.fromEntries((window.FX_MOVES || []).map((m) => [m.id, m]));

  window.FX = {
    moves: byId,
    figure(el, id = el.dataset.move) {
      if (el.fig) { el.fig.setMove(byId[id]); return el.fig; }
      el.fig = new Figure(el, byId[id]);
      seen.observe(el);
      return el.fig;
    },
    scan(root = document) { root.querySelectorAll('.fig[data-move]').forEach((el) => el.fig || FX.figure(el)); }
  };
  FX.scan();
})();
