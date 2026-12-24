// Generated from the approved sketch animation. Plays once, then calls onDone.
export default function playLoom(cv, onDone) {
const g = cv.getContext('2d');
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = v => Math.max(0, Math.min(1, v));
const ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
let S = [];                                   // strokes of the current drawing, in drawing order

// a pen line through the points, slightly unsteady like a hand
function pen(points, w = 2, a = .85, wob = 1.6, passes = 1) {
  for (let p = 0; p < passes; p++) {
    const out = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i], [x1, y1] = points[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 22));
      for (let k = i ? 1 : 0; k <= n; k++)
        out.push([x0 + (x1 - x0) * k / n + (rnd() - .5) * wob * 2, y0 + (y1 - y0) * k / n + (rnd() - .5) * wob * 2]);
    }
    S.push({ p: out, w, a: p ? a * .55 : a });
  }
}
const ring = (cx, cy, rx, ry = rx, w = 1.4, a = .6, wob = 1.4) =>
  pen(Array.from({ length: 41 }, (_, i) => [cx + Math.cos(i / 38 * 6.283) * rx, cy + Math.sin(i / 38 * 6.283) * ry]), w, a, wob);
function hatch(x, y, w, h, gap = 7, a = .7) {
  for (let i = 0; i < w + h; i += gap)
    pen([[x + Math.min(i, w), y + Math.max(0, i - w)], [x + Math.max(0, i - h), y + Math.min(i, h)]], 1.3, a, .8);
}
const box = (x, y, w, h, lw = 2.4) => pen([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], lw, .9, 1.2, 2);

function charkha(t, spin) {
  const cx = 300, cy = 400, R = 195;
  box(185, 610, 235, 30); hatch(188, 613, 230, 25, 8);
  pen([[282, 610], [288, cy]], 3, .9, 1, 2); pen([[320, 610], [312, cy]], 3, .9, 1, 2);
  hatch(286, cy + 25, 28, 180, 9, .65);
  for (const r of [R, R - 8, R * .86]) ring(cx, cy, r, r, r === R ? 1.8 : 1, r === R ? .75 : .4, 2.2);
  for (let i = 0; i < 8; i++) {
    const q = spin + i * Math.PI / 4, c = Math.cos(q), s = Math.sin(q);
    const P = (r, o) => [cx + c * r - s * o, cy + s * r + c * o];
    pen([P(18, -5), P(R + 14, -9)], 2.2, .9, 1, 2); pen([P(18, 5), P(R + 14, 9)], 2.2, .9, 1);
    pen([P(R + 14, -9), P(R + 14, 9)], 2, .9, .6);
    for (let r = R * .55; r < R; r += 9) pen([P(r, -8), P(r + 12, 8)], 1.4, .75, .8);
    const q2 = q + .39;
    pen([[cx, cy], [cx + Math.cos(q2) * (R - 6), cy + Math.sin(q2) * (R - 6)]], 1, .35, 2);
  }
  ring(cx, cy, 20, 20, 3, .9, 1); ring(cx, cy, 7, 7, 4, .9, .5);
  pen([[420, 614], [770, 608]], 2.6, .9, 1, 2); pen([[420, 632], [770, 628]], 2.6, .9, 1);
  pen([[770, 608], [770, 628]], 2.4);
  pen([[356, 213], [748, 566]], 1.3, .8, .7); pen([[330, 590], [745, 596]], 1, .5, .7);   // drive band
  box(736, 560, 22, 50, 2); hatch(737, 562, 20, 46, 5, .85);
  ring(752, 578, 14, 20, 2, .85, 2.5); ring(749, 580, 10, 16, 1.6, .8, 2.5);
  // loose yarn and the scribbled ball
  const wave = (y, amp, ph, a) => pen(Array.from({ length: 24 }, (_, i) => {
    const u = i / 23;
    return [755 + u * 215, y + Math.sin(u * 11 + ph - t * 1.6) * amp * Math.sin(u * 2.8) - u * 25];
  }), 1.1, a, 1);
  wave(575, 30, 0, .65); wave(590, 18, 2, .4);
  for (let i = 0; i < 13; i++) {
    const q = i * .49 + spin * .25, q2 = q + 2.3 + rnd() * .9;
    pen([[885 + Math.cos(q) * 40, 545 + Math.sin(q) * 46], [885 + Math.cos(q2) * 42, 545 + Math.sin(q2) * 44]], 1.8, .8, 2);
  }
}

function loom(t, work) {
  const P = 1.5, n = Math.floor(work / P), f = work / P - n, dir = n % 2 ? -1 : 1;
  const fly = ease((f - .1) / .5), beat = ease((f - .62) / .16) - ease((f - .82) / .18);
  // frame
  for (const x of [292, 686]) { pen([[x, 72], [x + 2, 478]], 2.6, .9, 1, 2); pen([[x + 22, 112], [x + 23, 478]], 2.2, .85, 1); }
  box(268, 82, 464, 30);
  pen([[314, 148], [686, 148]], 2.2); pen([[314, 170], [686, 170]], 2.2);
  hatch(270, 85, 40, 24, 8, .5); hatch(690, 85, 40, 24, 8, .5);
  // weaver
  const lean = beat * 8, hx = 500, hy = 250 + lean;
  ring(hx, hy, 34, 39, 2.4, .9, .8);
  for (let i = 0; i < 16; i++) {
    const x = hx - 32 + i * 4.3, top = hy - 39 + Math.pow((x - hx) / 34, 2) * 18;
    pen([[x, top], [x + 5, hy - 18 - (i % 3) * 3]], 2, .85, 1);
  }
  pen([[hx - 33, hy - 17], [hx, hy - 24], [hx + 34, hy - 16]], 2.6);
  for (const s of [-1, 1]) pen([[hx + s * 18, hy - 2], [hx + s * 7, hy - 1]], 2, .9, .4);
  pen([[hx, hy + 1], [hx - 4, hy + 14], [hx + 2, hy + 15]], 1.5, .8, .4);
  pen([[hx - 10, hy + 24], [hx, hy + 27], [hx + 10, hy + 23]], 1.7, .8, .4);
  pen([[hx - 12, hy + 37], [hx - 13, hy + 52], [hx - 58, hy + 66], [hx - 70, 402]], 2.4);
  pen([[hx + 12, hy + 37], [hx + 13, hy + 52], [hx + 58, hy + 66], [hx + 70, 402]], 2.4);
  pen([[hx - 13, hy + 52], [hx, hy + 70], [hx + 13, hy + 52]], 1.8); pen([[hx, hy + 70], [hx, hy + 122]], 1.4);
  const ry = 410 + beat * 44;                                   // reed height
  for (const s of [-1, 1]) {
    const reach = s === dir ? Math.sin(Math.PI * clamp(f / .65)) : 0;
    const hand = [hx + s * (48 + reach * 92), ry - 8];
    const elbow = [hx + s * (88 + reach * 26), 368 + lean];
    pen([[hx + s * 56, hy + 66], elbow, hand], 2.4, .9, 1);
    pen([[hx + s * 40, hy + 92], [elbow[0] - s * 18, elbow[1] + 8], [hand[0] - s * 6, hand[1] + 6]], 2, .85, 1);
    ring(hand[0], hand[1], 11, 9, 2, .9, .6);
    pen([[hx + s * 184, 112], [hx + s * 160, 270], [hx + s * 60, ry - 10], [hx + s * 12, ry]], 1.4, .8, .8);
  }
  // reed
  box(318, ry, 364, 9); box(318, ry + 26, 364, 9);
  for (let x = 328; x < 676; x += 9) pen([[x, ry + 9], [x, ry + 26]], 1.2, .75, .4);
  // warp threads coming toward the viewer
  const top = 470, bottom = 712;
  const warpX = (u, y) => (332 + u * 336) + (u - .5) * 420 * (y - top) / (bottom - top);
  for (let i = 0; i <= 28; i++) {
    const u = i / 28;
    pen([[332 + u * 336, ry + 35], [warpX(u, top + 22), top + 22], [warpX(u, bottom), bottom]], 1.2, .7, .7);
  }
  // cloth grows row by row from the near end
  const rows = Math.min(26, 9 + 4 * (n + ease((f - .72) / .2))), fell = bottom - rows * 6.6;
  for (let r = 0; r < Math.floor(rows); r++) {
    const y = bottom - r * 6.6;
    pen([[warpX(0, y), y], [warpX(1, y), y]], r % 9 < 2 ? 3.4 : 1.5, r % 9 < 2 ? .8 : .55, 1.1);
    if (r % 9 === 5) for (let u = .08; u < .95; u += .12) {
      const x = warpX(u, y);
      pen([[x - 9, y], [x, y - 10], [x + 9, y], [x, y + 10], [x - 9, y]], 2.2, .9, .5);
    }
  }
  // shuttle and the weft it lays
  const sx = 500 - dir * 190 + dir * 380 * fly, sy = Math.min(fell - 16, 530);
  {
    pen([[500 - dir * 196, sy + 4], [sx, sy + 2]], 1.3, .75, 1);
    pen([[sx - 34, sy], [sx - 12, sy - 9], [sx + 12, sy - 9], [sx + 34, sy], [sx + 12, sy + 9], [sx - 12, sy + 9], [sx - 34, sy]], 2.4, .95, .5);
    hatch(sx - 13, sy - 6, 26, 12, 5, .9);
  }
}

// draw the first `p` share of all strokes, by length
function paint(p, alpha) {
  if (p <= 0 || alpha <= 0) return;
  const len = S.map(s => s.p.reduce((n, q, i) => i ? n + Math.hypot(q[0] - s.p[i - 1][0], q[1] - s.p[i - 1][1]) : 0, 0));
  let left = len.reduce((a, b) => a + b, 0) * Math.min(p, 1);
  for (let k = 0; k < S.length && left > 0; k++) {
    const { p: q, w, a } = S[k];
    g.globalAlpha = a * alpha; g.lineWidth = w;
    g.beginPath(); g.moveTo(...q[0]);
    for (let i = 1; i < q.length && left > 0; i++) {
      const d = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]), u = Math.min(1, left / d || 1);
      g.lineTo(q[i - 1][0] + (q[i][0] - q[i - 1][0]) * u, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * u);
      left -= d;
    }
    g.stroke();
  }
}

let W, H, grain;
function resize() {
  const d = Math.min(devicePixelRatio, 2);
  W = cv.width = innerWidth * d; H = cv.height = innerHeight * d;
  grain = document.createElement('canvas'); grain.width = W; grain.height = H;
  const x = grain.getContext('2d'); seed = 99;
  const light = x.createRadialGradient(W * .4, H * .3, 0, W * .5, H * .5, Math.hypot(W, H) * .7);
  light.addColorStop(0, '#e4e2de'); light.addColorStop(1, '#d2d0cc');
  x.fillStyle = light; x.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / 260; i++) { x.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.25)' : 'rgba(80,72,66,.09)'; x.fillRect(rnd() * W, rnd() * H, d, d); }
}

// fit a region of the drawing to the screen, with a slow push in
function view([x, y, w, h], zoom) {
  const k = Math.min(W / w, H / h) * .9 * zoom;
  g.setTransform(k, 0, 0, k, W / 2 - (x + w / 2) * k, H / 2 - (y + h / 2) * k);
}

const LOOP = 23, SPEED = 1.8;
function render(t) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(grain, 0, 0);
  g.strokeStyle = '#2b201f'; g.lineCap = g.lineJoin = 'round';
  const boil = Math.floor(t * 6 / SPEED) % 3;               // three redraws give the lines a living, sketched feel
  if (t < 11) {
    view([90, 185, 890, 475], 1 + .06 * ease((t - 4) / 7));
    S = []; seed = 11 + boil;
    charkha(t, Math.max(0, t - 4) ** 2 / (Math.max(0, t - 4) + 1.2) * 1.5);
    paint(ease(t / 4.2), 1 - ease((t - 9.6) / 1.2));
  }
  if (t > 8.6 && t < 12.6) {                        // the thread that joins the two drawings
    view([90, 185, 890, 475], 1.06);
    S = []; seed = 31 + boil;
    pen(Array.from({ length: 60 }, (_, i) => {
      const u = i / 59;
      return [970 - u * 1000, 525 + Math.sin(u * 13) * 55 * Math.sin(u * 3.14) + u * 70];
    }), 1.8, .85, 1);
    paint(ease((t - 8.6) / 2), 1 - ease((t - 11.4) / 1.2));
  }
  if (t > 10.8) {
    view([135, 62, 730, 660], 1 + .07 * ease((t - 16) / 6));
    S = []; seed = 51 + boil;
    loom(t, Math.max(0, t - 15.2));
    paint(ease((t - 10.8) / 4.4), 1 - ease((t - 21.8) / 1.1));
  }
}


let t = 0, last, raf, finished = false;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finish = () => { if (!finished) { finished = true; cancelAnimationFrame(raf); onDone(); } };
const frame = now => {
  t = Math.min(22.9, t + Math.min((now - (last ?? now)) / 1000, .05) * 2.3);
  last = now; render(t);
  if (t >= 22.9) finish(); else raf = requestAnimationFrame(frame);
};
const onResize = () => { resize(); render(still ? 18 : t); };
addEventListener('resize', onResize);
resize();
let hold;
if (still) { render(18); hold = setTimeout(finish, 900); } else raf = requestAnimationFrame(frame);
return () => { finished = true; cancelAnimationFrame(raf); clearTimeout(hold); removeEventListener('resize', onResize); };
}
