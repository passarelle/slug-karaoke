// Pud, the smug Yorkshire pudding. One canvas, drawn from pud-parts.webp.
// Pud.show(box, mood) moves him into a box. Pud.play(name) plays a reaction.
// All positions are on a 1000 x 1000 board with his feet at y = 950.
const Pud = (() => {
  // name: [x, y, w, h in the picture, width, height on the board, left, top]
  const ART = {"gravy_pool":[2,2,816,819,1020,1024.0,-10,114],"gravy_fringe":[2,824,786,812,982,1015.0,1,120],"rim_back":[2,1639,754,796,943,995.0,2,124],"body":[2,2438,643,757,804,946.0,2,175],"spoon":[648,2438,61,212,76,264.4],"paper_hat":[712,2438,200,141,250,176.4],"mouth_laugh":[2,3198,159,135,199,168.4],"hand_open":[164,3198,108,108,135.0,135.5],"hand_thumb":[275,3198,92,105,115.2,131.2],"mouth_ooh":[370,3198,54,103,68,129.0],"mouth_sleep":[427,3198,156,103,195,128.6],"mouth_grin":[586,3198,188,102,235,127.3],"gravy_drip":[777,3198,32,102,40,127.2,304,458],"mouth_smirk":[2,3336,191,101,239,125.8],"mouth_grit":[196,3336,183,93,229,116.6],"hand_fist":[382,3336,86,90,108.1,112.4],"hand_point":[471,3336,108,81,134.4,101.8],"brow_R":[582,3336,83,74,104,92.2],"eye_wide":[668,3336,70,72,88,89.9],"gravy_bubble":[741,3336,72,72,90,89.5],"eye_white":[816,3336,70,55,88,68.5],"lid":[889,3336,78,50,98,61.9],"brow_L":[2,3440,78,47,98,58.3],"tear":[83,3440,27,46,34,57.4],"mouth_flat":[113,3440,187,41,234,51.1],"eye_squeezed":[303,3440,80,30,100,37.8],"pupil":[386,3440,22,28,27,34.4]};
  const MOODS = ['smug', 'waiting', 'peeking', 'judging', 'crying', 'crowning', 'asleep', 'bouncer'];
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const cv = document.createElement('canvas'), img = new Image();
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Pud, a smug Yorkshire pudding');
  cv.style.cssText = 'display:block;width:100%;height:100%';
  let g = cv.getContext('2d'), ready = false, box = null, mood = 'smug', t = 0, last = 0, raf = 0, cur = null, act = null, dip = 9, look = [0, 0], blink = 2, tears = [];
  const {sin, cos, PI, min, max, abs, atan2} = Math, rad = PI / 180;
  const mix = (a, b, k) => a + (b - a) * k, ease = x => x < 0 ? 0 : x > 1 ? 1 : 1 - (1 - x) ** 3, wave = (s, p = 0) => sin((t / s + p) * 2 * PI);
  const pulse = (s, a, b) => { const x = (t % s) / s; return x > a && x < b ? sin((x - a) / (b - a) * PI) : 0; };

  // Where each sprite's wrist is, and which way the hand points from it (degrees).
  const HAND = {hand_open: [.66, .96, -84], hand_point: [.03, .76, -12], hand_fist: [.12, .88, -42], hand_thumb: [.02, .76, 0]};
  // A pose. R is his right (left of the screen). Arms: hand x, y, elbow bend, extra turn, size.
  const rest = () => ({all: 0, lean: 0, sq: 1, y: 0, fx: 0, fy: 0, px: 0, py: 0, lid: .5, bRy: 0, bRr: 0, bLy: 0, bLr: 0, mx: 0, my: 0, ms: 1,
    Rx: 262, Ry: 742, Rb: 95, Rt: 0, Rs: 1, Ra: null, La: null, Lx: 822, Ly: 600, Lb: -50, Lt: 0, Ls: 1, fRx: 438, fRy: 935, fLx: 562, fLy: 935, tapL: 0,
    hatY: -400, hatR: 0, spoon: 0, bub: 0,
    eye: 'n', eyeL: null, mouth: 'mouth_smirk', R: 'hand_fist', L: 'hand_open', Rf: 1, Lf: 0});
  const POSE = {
    smug(p) { const s = wave(4); p.lean = 2.5 + s * 1.8; p.fx = s * 5; p.px = 4 + s * 3; p.bRy = -5 - pulse(4, .35, .75) * 15; p.bRr = -pulse(4, .35, .75) * 7; p.Lx = 822 + s * 7; p.Ly = 584 - s * 13; p.Lt = 25 + s * 7; },
    waiting(p) { const sigh = pulse(4, .55, .98); p.mouth = 'mouth_flat'; p.my = 10; p.lid = .42 + sigh * .3; p.py = -9 + sigh * 7; p.px = 8; p.bRy = -14; p.bLy = 3; p.lean = -2 + sigh * 2.5; p.sq = 1 - sigh * .03;
      p.L = 'hand_fist'; p.Lf = 1; p.Lx = 640; p.Ly = 806; p.Lb = -120; p.R = 'hand_point'; p.Rf = 1; p.Rx = 520 + abs(sin(t * PI * 2)) * 26 * (sigh ? 0 : 1); p.Ry = 772; p.Rb = 100; p.Rt = 6;
      p.tapL = max(0, sin(t * PI * 4)) * (sigh ? 0 : 1); },
    peeking(p) { const gap = .5 + .5 * wave(1.6), j = sin(t * 38) * 2; p.mouth = 'mouth_grin'; p.my = 52; p.ms = .8; p.eye = 'wide'; p.y = j; p.fy = -4; p.lean = wave(1.6) * 1.5; p.sq = .97; p.bRy = -30; p.bLy = -30;
      p.R = p.L = 'hand_open'; p.Rf = p.Lf = 1; p.Rs = p.Ls = 1.3; p.Rx = 432 - gap * 14; p.Ry = 690; p.Rb = 70; p.Ra = 6 - gap * 6; p.Lx = 580 + gap * 26; p.Ly = 694 + gap * 58; p.Lb = -70; p.La = -6 + gap * 16; },
    judging(p) { const x = (t % 3) / 3, side = x < .4 ? -1 : x < .8 ? 1 : 0, tap = pulse(3, .84, .97); p.lean = -1; p.sq = 1.02; p.px = side * 11; p.fx = side * 9; p.py = 3; p.lid = .55; p.bRy = -9; p.bRr = -5;
      p.L = 'hand_fist'; p.Lf = 1; p.spoon = 1; p.Lx = 822; p.Ly = 628 + tap * 52; p.Lb = -62; p.La = 40 - tap * 22; },
    crying(p) { const s = sin(t / 1.2 * 2 * PI * 4), slap = abs(sin(t / 1.2 * 2 * PI)); p.eye = 'squeeze'; p.mouth = 'mouth_laugh'; p.my = 18; p.y = abs(s) * -7; p.sq = .95 + s * .025; p.lean = 5 + wave(1.2) * 4; p.fy = 6; p.bRy = -14 + s * 3; p.bLy = -12 - s * 3;
      p.L = 'hand_fist'; p.Lf = 1; p.Lx = 716; p.Ly = 836 - slap * 74; p.Lb = -92; p.Rx = 300; p.Ry = 770; },
    crowning(p) { const x = (t % 2.4) / 2.4, up = x < .7 ? ease(x / .5) : 1 - ease((x - .7) / .18), w = x < .7 ? sin(t * 26) * up * 2.6 : 0; p.y = -20 * up; p.sq = 1 + up * .045; p.lean = w * .5; p.mouth = 'mouth_ooh'; p.my = 8; p.lid = .12; p.py = -13; p.bRy = -30; p.bLy = -30; p.fy = -8;
      p.R = p.L = 'hand_open'; p.Rf = p.Lf = 1; p.Rx = 372; p.Lx = 628; p.Ry = p.Ly = 262 - up * 46; p.Rb = 190; p.Lb = -190; p.Rt = 12; p.Lt = -12; p.hatY = 186 - up * 50; p.hatR = w; },
    asleep(p) { const b = .5 + .5 * wave(3.6); p.sq = .84 + b * .035; p.y = 58; p.lean = -5; p.lid = 1; p.mouth = 'mouth_sleep'; p.my = 8; p.fy = 14; p.fx = -6; p.bRy = 10; p.bLy = 12; p.bub = .15 + .85 * b;
      p.R = p.L = 'hand_open'; p.Rx = 190; p.Ry = 906; p.Rb = 40; p.Ra = -78; p.Lx = 812; p.Ly = 906; p.Lb = -40; p.La = 78; p.Rf = 0; p.fRx = 356; p.fLx = 648; },
    bouncer(p) { const j = pulse(3, .45, .8); p.mouth = 'mouth_grit'; p.my = 0; p.ms = .82; p.lid = .5; p.sq = 1.035; p.bRy = 14; p.bRr = 26; p.bLy = 12; p.bLr = -24; p.fy = -8; p.px = j * 8; p.lean = j * 2;
      p.R = 'hand_fist'; p.Rf = 1; p.Rx = 566; p.Ry = 786; p.Rb = 86; p.Lf = 1; p.L = j > .02 ? 'hand_thumb' : 'hand_fist'; p.Lx = mix(452, 800, j); p.Ly = mix(748, 600, j); p.Lb = mix(-96, -70, j); p.La = j > .02 ? 8 + 30 * j : null; }
  };
  const ACT = {
    enter: [.7, (p, x) => { p.all = x < .5 ? -1000 * (1 - (x / .5) ** 2) : 0; p.sq = x < .5 ? 1.08 : 1 - .34 * sin(ease((x - .5) / .5) * PI) * (1 - x) * 1.7; }],
    land: [.35, (p, x) => { p.y -= sin(x * PI) * 26; p.sq *= 1 - .07 * sin(x * 2 * PI); p.py = 13; }],
    picked: [1.3, (p, x) => { const k = sin(min(1, x * 3) * PI / 2); p.mouth = 'mouth_grin'; p.eye = x < .28 ? 'wide' : 'n'; p.lid = .12; p.bRy = p.bLy = -30 * k; p.y -= abs(sin(x * 3 * PI)) * 26 * (1 - x); p.L = 'hand_thumb'; p.Lx = 790; p.Ly = 640 - 50 * k; p.Lb = -60; p.La = -4; }],
    snub: [1.5, (p, x) => { const s = sin(x * 4 * PI); p.fx = s * 26; p.px = s * 8; p.lean = s * 3; p.lid = .72; p.mouth = 'mouth_flat'; p.my = 10; p.bRy = -8; p.bRr = -10; p.bLr = 10; }],
    poke: [.6, (p, x) => { const s = sin(x * 3 * PI) * (1 - x); p.lean += s * 11; p.sq *= 1 - .1 * abs(s); p.eyeL = 'wide'; p.lid = .6; p.mouth = 'mouth_flat'; p.my = 10; p.bLy = -30; p.bRy = 8; }]
  };

  function spr(k, x, y, o = {}) { // centred unless ax, ay say otherwise
    const a = ART[k], s = o.s || 1, w = a[4] * s, h = a[5] * s * (o.sy || 1);
    g.save(); g.translate(x, y); if (o.r) g.rotate(o.r * rad); if (o.flip) g.scale(-1, 1);
    g.drawImage(img, a[0], a[1], a[2], a[3], -(o.ax ?? .5) * w, -(o.ay ?? .5) * h, w, h); g.restore();
  }
  const reg = k => { const a = ART[k]; g.drawImage(img, a[0], a[1], a[2], a[3], a[6], a[7], a[4], a[5]); };
  function stroke(path, extra) {
    g.lineCap = g.lineJoin = 'round';
    for (const [w, c] of [[30, '#3a120a'], [20, '#672c1c']]) { g.beginPath(); path(); g.lineWidth = w; g.strokeStyle = c; g.stroke(); extra?.(w, c); }
  }
  function arm(p, side, sh) {
    const R = side === 'R', hx = p[side + 'x'], hy = p[side + 'y'], b = p[side + 'b'], dx = hx - sh[0], dy = hy - sh[1], d = Math.hypot(dx, dy) || 1, k = p[side], h = HAND[k];
    // The elbow bows out sideways from the straight line between shoulder and hand.
    const cx = (sh[0] + hx) / 2 - abs(b) * (R ? 1 : -1) * max(.25, abs(dy) / d), cy = (sh[1] + hy) / 2 + abs(b) * .55 * (abs(dx) / d);
    stroke(() => { g.moveTo(...sh); g.quadraticCurveTo(cx, cy, hx, hy); });
    const tan = atan2(hy - cy, hx - cx) / rad, flip = !R && k !== 'hand_thumb';
    const mine = flip ? 180 - h[2] : h[2], fixed = p[side + 'a'], r = typeof fixed === 'number' ? fixed : tan - mine + p[side + 't'];
    if (!R && p.spoon > .5) spr('spoon', hx + 34, hy - 26, {r: 4 + (p.La - 40), ay: .84, s: 1.15});
    spr(k, hx, hy, {r, flip, ax: h[0], ay: h[1], s: p[side + 's']});
  }
  function paint(p) {
    g.save(); g.translate(0, p.all);
    const sy = p.sq, sx = 1 + (1 - sy) * .75, a = p.lean * rad, PY = 790;
    const at = (x, y) => { const X = (x - 500) * sx, Y = (y - PY) * sy; return [500 + X * cos(a) - Y * sin(a), PY + p.y + X * sin(a) + Y * cos(a)]; };
    const jump = min(0, p.y);
    for (const [hx, fx, fy, out] of [[446, p.fRx, p.fRy, -1], [556, p.fLx, p.fLy, 1]]) {
      const h = at(hx, 765), tap = out > 0 ? p.tapL * 20 : 0;
      stroke(() => { g.moveTo(...h); g.quadraticCurveTo((h[0] + fx) / 2 + out * 6, (h[1] + fy + jump) / 2, fx, fy - 6 + jump); },
        (w, c) => { const o = w > 25 ? 6 : 0; g.save(); g.translate(fx, fy + jump); g.rotate(-out * tap * rad); g.beginPath(); g.ellipse(out * 26, 0, 47 + o, 14 + o, 0, 0, 7); g.fillStyle = c; g.fill(); g.restore(); });
    }
    const shR = at(296, 632), shL = at(712, 632);
    if (!p.Rf) arm(p, 'R', shR); if (!p.Lf) arm(p, 'L', shL);
    g.save(); g.translate(500, PY + p.y); g.rotate(a); g.scale(sx, sy); g.translate(-500, -PY);
    reg('rim_back'); reg('gravy_pool'); reg('body');
    const sl = -p.lean * .9 + (calm.matches ? 0 : wave(3.1) * .8), dr = ART.gravy_drip, st = calm.matches ? 1 : 1 + .16 * (.5 + .5 * wave(4, .25)) ** 2;
    g.save(); g.translate(330, 420); g.rotate(sl * rad); g.translate(-330, -420);
    g.drawImage(img, dr[0], dr[1], dr[2], dr[3], dr[6], dr[7], dr[4], dr[5] * st); reg('gravy_fringe'); g.restore();
    // face
    g.save(); g.translate(p.fx, p.fy);
    for (const [x, flip] of [[435, 0], [568, 1]]) {
      const e = (flip && p.eyeL) || p.eye;
      if (e === 'squeeze') { spr('eye_squeezed', x, 578, {flip}); continue; }
      if (e === 'wide') { spr('eye_wide', x, 572); continue; }
      spr('eye_white', x, 582);
      g.save(); g.beginPath(); g.ellipse(x, 582, 40, 30, 0, 0, 7); g.clip(); spr('pupil', x + 4 + p.px, 581 + p.py); g.restore();
      // The lid is hung from the brow bone and stretched down.
      const l = ART.lid, lh = mix(34, 84, p.lid); g.drawImage(img, l[0], l[1], l[2], l[3], x - l[4] / 2, 530, l[4], lh);
    }
    spr('brow_R', 428, 516 + p.bRy, {r: 14 + p.bRr}); spr('brow_L', 576, 522 + p.bLy, {r: -4 + p.bLr});
    spr(p.mouth, 500 + p.mx, 672 + p.my, {s: p.ms});
    if (p.bub > .02) spr('gravy_bubble', 566 + 34 * p.bub, 668 - 26 * p.bub, {s: p.bub * 1.3});
    g.restore(); g.restore();
    if (p.hatY > -200) spr('paper_hat', 500, p.hatY, {r: p.hatR, s: 1.05});
    if (p.Rf) arm(p, 'R', shR); if (p.Lf) arm(p, 'L', shL);
    for (const d of tears) spr('tear', d.x, d.y, {r: atan2(d.vy, d.vx) / rad + 90 + 180, s: d.s});
    g.restore();
  }

  function step(dt) {
    t += dt; dip += dt;
    const p = rest(); POSE[mood](p);
    if (!calm.matches) p.sq *= 1 + .011 * wave(3.2);
    if (mood === 'smug' || mood === 'judging' || mood === 'waiting' || mood === 'bouncer') { p.px += look[0] * 12; p.py += look[1] * 10; p.fx += look[0] * 14; p.fy += look[1] * 8; }
    let snap = false;
    if (act) { act.x += dt / ACT[act.k][0]; if (act.x >= 1) act = null; else { ACT[act.k][1](p, act.x); snap = act.k === 'enter'; } }
    if (dip < .2) p.sq *= 1 - .07 * sin(dip / .2 * PI);
    if ((blink -= dt) < 0) blink = Math.random() < .2 ? .28 : 2 + Math.random() * 3;
    const k = 1 - Math.exp(-dt * 15);
    if (!cur) cur = p; else for (const n in p) cur[n] = typeof p[n] === 'number' && !(snap && (n === 'all' || n === 'sq')) ? mix(cur[n], p[n], k) : p[n];
    const out = blink < .12 && !calm.matches ? {...cur, lid: 1} : cur;
    if (mood === 'crying' && !calm.matches && Math.random() < dt * 9) { const s = Math.random() < .5 ? -1 : 1; tears.push({x: 500 + s * 130, y: 570, vx: s * (260 + Math.random() * 200), vy: -300 - Math.random() * 160, s: .7 + Math.random() * .6}); }
    for (const d of tears) { d.vy += 1300 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    tears = tears.filter(d => d.y < 980 && d.x > 10 && d.x < 990);
    return out;
  }
  let cost = 4, skip = false;
  function frame(now) {
    raf = 0;
    if (!ready || !cv.isConnected || document.hidden) return;
    if (cost > 9 && (skip = !skip)) { raf = requestAnimationFrame(frame); return; }
    const began = performance.now(), dt = min(.05, (now - last) / 1000 || .016); last = now;
    const r = box.getBoundingClientRect(), q = min(2, devicePixelRatio || 1), w = Math.round(r.width * q), h = Math.round(r.height * q);
    if (w && h) {
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const top = mood === 'crowning' ? 20 : 262, z = min(w / 1000, h / (985 - top)), p = step(dt);
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(z, 0, 0, z, (w - 1000 * z) / 2, h - 985 * z); g.imageSmoothingQuality = 'high'; paint(p);
    }
    cost += (performance.now() - began - cost) * .05;
    if (!calm.matches) raf = requestAnimationFrame(frame);
  }
  const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', go); addEventListener('resize', go);
  cv.addEventListener('pointerdown', () => play('poke'));
  function play(k) { if (!calm.matches) act = {k, x: 0}; go(); }
  img.onload = () => { ready = true; play('enter'); };
  img.onerror = () => { if (box) box.innerHTML = '<img src="pud.webp" alt="Pud, a smug Yorkshire pudding" style="width:100%;height:100%;object-fit:contain">'; };
  img.src = 'pud-parts.webp';
  return {
    play, MOODS,
    look: (x, y) => { look = [x, y]; go(); },
    show(el, m) {
      if (el !== box || !cv.isConnected) { box = el; if (img.complete && !img.naturalWidth) img.onerror(); else el.replaceChildren(cv); }
      if (m !== mood) { mood = m; t = 0; dip = 0; if (calm.matches) cur = null; if (m !== 'crying') tears = []; }
      go();
    },
    // for tests: jump to a mood and time and draw it into any canvas
    still(ctx, m, secs, k) { mood = m; t = 0; cur = null; act = null; tears = []; dip = 9; blink = 99; let p; if (k) act = {k, x: 0}; for (let i = 0; i < secs * 60 + 1; i++) p = step(1 / 60); const o = g; g = ctx; g.imageSmoothingQuality = 'high'; paint(p); g = o; }
  };
})();
