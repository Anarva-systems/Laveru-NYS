// Generated from the approved sketch animation. Plays once, then calls onDone.
export default function playCricket(cv, onDone) {
const g = cv.getContext('2d');
const INK = '#2b201f', PAPER = '#e4e2de';
const logo = new Image(); logo.src = '/logo.png';
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = v => Math.max(0, Math.min(1, v));
const ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
const mix = (a, b, u) => a + (b - a) * u;

// a slightly unsteady pen line; fill hides whatever is behind the shape
function pen(pts, w = 3, fill, alpha = 1, wob = 1.3) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 24));
    for (let k = i ? 1 : 0; k <= n; k++)
      out.push([x0 + (x1 - x0) * k / n + (rnd() - .5) * wob * 2, y0 + (y1 - y0) * k / n + (rnd() - .5) * wob * 2]);
  }
  g.beginPath(); out.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p));
  g.globalAlpha = alpha;
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(); }
  g.globalAlpha = 1;
}
function limb(a, b, r1, r2, fill = PAPER) {
  const q = Math.atan2(b[1] - a[1], b[0] - a[0]), pts = [];
  for (let i = 0; i <= 8; i++) { const t = q + Math.PI / 2 + i * Math.PI / 8; pts.push([a[0] + Math.cos(t) * r1, a[1] + Math.sin(t) * r1]); }
  for (let i = 0; i <= 8; i++) { const t = q - Math.PI / 2 + i * Math.PI / 8; pts.push([b[0] + Math.cos(t) * r2, b[1] + Math.sin(t) * r2]); }
  pts.push(pts[0]); pen(pts, 3, fill);
}
function hatched(pts, gap = 8) {
  pen(pts, 3, PAPER);
  g.save(); g.clip();
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
  for (let i = 0; i < w + h; i += gap) pen([[x + i, y], [x + i - h, y + h]], 1.6, null, .85, .8);
  g.restore();
}

// side-on stance beside the stumps: front foot on the crease, weight over bent knees, bat lifted
//          time  head     neck     hip      elbowF   hands    elbowB   kneeF    footF    kneeB    footB    bat angle
const POSES = [
  [0,    566,330, 596,376, 668,480, 548,448, 588,470, 636,448, 594,567, 590,668, 668,570, 658,682, 1.22],
  [.5,   566,332, 596,378, 668,482, 548,450, 588,472, 636,450, 594,567, 590,668, 668,570, 658,682, 1.14],
  [.75,  566,330, 596,376, 668,480, 548,448, 588,470, 636,448, 594,567, 590,668, 668,570, 658,682, 1.24],
  [1.45, 570,318, 602,364, 668,476, 560,398, 612,358, 680,378, 590,565, 588,668, 668,566, 658,682, -.85],
  [1.7,  566,320, 598,366, 668,478, 556,396, 610,354, 678,376, 588,565, 576,664, 668,568, 658,682, -.90],
  [1.86, 554,338, 586,382, 662,486, 535,448, 556,430, 632,440, 572,572, 560,676, 668,575, 658,682, .30],
  [2.0,  540,358, 575,402, 655,500, 512,462, 522,478, 592,470, 548,585, 540,682, 668,588, 660,682, 2.00],
  [2.4,  556,320, 590,364, 652,482, 500,372, 525,305, 590,372, 552,575, 540,682, 660,575, 658,682, 3.93],
  [3.0,  562,316, 594,360, 652,480, 535,350, 590,300, 650,345, 552,575, 540,682, 660,575, 658,682, 5.55],
];
function pose(t) {
  let i = 0; while (i < POSES.length - 2 && t >= POSES[i + 1][0]) i++;
  const A = POSES[i], B = POSES[i + 1], u = ease((t - A[0]) / (B[0] - A[0])), P = [];
  for (let n = 1; n < 21; n += 2) P.push([mix(A[n], B[n], u), mix(A[n + 1], B[n + 1], u)]);
  P.push(mix(A[21], B[21], u));
  return P;
}
const round = (x, y, rx, ry, a0 = 0, a1 = 6.283) => Array.from({ length: 25 }, (_, i) => { const a = mix(a0, a1, i / 24); return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
const shade = (x, y, n) => { for (let i = -n; i <= n; i++) pen([[x + i * 18, y], [x + i * 18 - 14, y + 11]], 2, null, .5); };

function pad(k, f, w) {
  limb([k[0] - 3, k[1] - 16], [f[0] - 2, f[1] - 18], w, w * .8);
  for (const o of [-8, 8]) pen([[k[0] + o, k[1] + 14], [f[0] + o * .8, f[1] - 28]], 1.6);
  for (const dy of [-4, 11]) pen([[k[0] - w, k[1] + dy], [k[0] + w - 6, k[1] + dy + 3]], 2.4);
}
const shoe = f => limb([f[0] + 8, f[1]], [f[0] - 28, f[1] + 8], 13, 9);

function helmet(x, y, r) {                                          // head turned to watch the bowler
  pen(round(x, y, r * .86, r), 3, PAPER);
  pen([[x - r * .55, y - r * .12], [x - r * .2, y - r * .05]], 2.6); pen([[x + r * .15, y - r * .06], [x + r * .5, y - r * .14]], 2.6);
  for (const e of [-.4, .3]) pen([[x + e * r, y + r * .12], [x + e * r + 3, y + r * .12]], 4, null, 1, .4);
  pen([[x - r * .3, y + r * .62], [x + r * .08, y + r * .6]], 2.2);
  hatched([...round(x + r * .08, y - r * .28, r * 1.16, r * 1.08, 3.14, 6.283), [x + r * 1.24, y - r * .2], [x + r * .9, y + r * .35], [x + r * .66, y - r * .22], [x - r * 1.08, y - r * .28]], 5);
  pen([[x - r * 1.45, y - r * .2], [x - r * .2, y - r * .42], [x + r * .7, y - r * .25]], 4.5);
  for (const dy of [.3, .66, .98]) pen([[x - r * 1.18, y + r * (dy - .16)], [x - r * .3, y + r * dy], [x + r * .68, y + r * (dy - .2)]], 1.8);
  pen([[x - r * 1.2, y - r * .2], [x - r * 1.05, y + r * .86], [x - r * .2, y + r * 1.14], [x + r * .72, y + r * .38]], 2.4);
}

function ground() {
  pen([[190, 674], [850, 668]], 2.8, null, .8); pen([[170, 718], [870, 712]], 1.8, null, .6);
  for (const x of [330, 760]) pen([[x, 672], [x - 8, 714]], 1.8, null, .6);
  pen([[330, 610], [205, 716]], 1.6, null, .45);
}
function keeper(t) {                                                // crouched behind the stumps
  const rise = ease((t - 2.05) / .6) * 16, y = v => v - rise;
  shade(372, 628, 5);
  for (const s of [-1, 1]) {
    const knee = [380 + s * 52, y(560)], foot = [380 + s * 42, 618];
    limb([380 + s * 18, y(540)], knee, 22, 17); pad(knee, foot, 18); shoe(foot);
  }
  pen([[338, y(466)], [378, y(456)], [422, y(466)], [410, y(545)], [352, y(545)], [338, y(466)]], 3, PAPER);
  helmet(380, y(428), 23);
  for (const s of [-1, 1]) {
    const hand = [390 + s * 14, y(548)];
    limb([380 + s * 38, y(472)], [380 + s * 46, y(522)], 12, 9); limb([380 + s * 46, y(522)], hand, 9, 7);
    limb(hand, [hand[0] + s * 4, hand[1] + 14], 11, 14);
  }
}
function stumps() {
  for (const x of [458, 482, 506]) limb([x, 472], [x, 662], 5, 5);
  limb([458, 466], [480, 466], 3, 3); limb([484, 466], [506, 466], 3, 3);
}
function player(t) {
  const [head, neck, hip, eF, h, eB, kF, fF, kB, fB, ang] = pose(t);
  shade(610, 696, 6);
  limb([hip[0] + 8, hip[1]], kB, 33, 22); pad(kB, fB, 25); shoe(fB);      // back leg
  const dx = hip[0] - neck[0], dy = hip[1] - neck[1], L = Math.hypot(dx, dy), nx = dy / L, ny = -dx / L;
  const at = (p, o, along = 0) => [p[0] + nx * o + dx / L * along, p[1] + ny * o + dy / L * along];
  pen([at(neck, 38), at(neck, 0, -10), at(neck, -40, 6), at(neck, -34, L * .6), at(hip, -36), at(hip, 0, 24), at(hip, 40, 6), at(neck, 46, L * .55), at(neck, 38)], 3.5, PAPER);
  pen([at(hip, -35, -8), at(hip, 40, -6)], 2.4);
  limb([hip[0] - 14, hip[1] + 6], kF, 32, 23); pad(kF, fF, 28); shoe(fF);  // front leg
  const c = Math.cos(ang), n = Math.sin(ang), P = (u, v) => [h[0] + c * u - n * v, h[1] + n * u + c * v];
  const blade = () => {
    limb(P(-22, 0), P(52, 0), 7, 7, INK);
    pen([P(46, -9), P(64, -20), P(196, -20), P(206, -11), P(206, 11), P(196, 20), P(64, 20), P(46, 9), P(46, -9)], 3.5, PAPER);
    pen([P(66, 0), P(190, 0)], 1.8); for (const v of [-10, 10]) pen([P(96, v), P(180, v * .9)], 1, null, .6);
  };
  if (t < 1.8 || t > 2.7) blade();
  limb(neck, [head[0] + 8, head[1] + 20], 13, 13);
  helmet(head[0], head[1], 34);
  const back = [neck[0] + 30, neck[1] + 12], front = [neck[0] - 20, neck[1] + 24];
  limb(back, eB, 17, 12); limb(eB, [h[0] + 6, h[1] - 6], 12, 9);
  limb(front, eF, 18, 13); limb(eF, h, 13, 9);
  if (t >= 1.8 && t <= 2.7) blade();
  for (const u of [-8, 16]) { limb(P(u, -11), P(u, 11), 12, 12); for (const v of [-6, 1, 8]) pen([P(u - 8, v), P(u + 8, v)], 1.4); }
}

// leather ball with a stitched seam, in screen pixels
function ball(x, y, r, spin) {
  g.save(); g.translate(x, y); g.rotate(spin);
  g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.fillStyle = '#7e2a25'; g.fill();
  g.strokeStyle = INK; g.lineWidth = Math.max(2, r * .05); g.stroke(); g.clip();
  g.strokeStyle = '#ecdfc8';
  for (const o of [-.07, .07]) { g.lineWidth = Math.max(1, r * .018); g.beginPath(); g.ellipse(o * r, 0, r * .34, r * 1.02, 0, 0, 6.283); g.stroke(); }
  g.lineWidth = Math.max(1, r * .022);
  for (let i = 0; i < 44; i++) {
    const a = i / 44 * 6.283;
    for (const o of [-.2, .2]) { const px = Math.cos(a) * r * .34 + o * r, py = Math.sin(a) * r * 1.02;
      g.beginPath(); g.moveTo(px - r * .04, py - r * .025); g.lineTo(px + r * .04, py + r * .025); g.stroke(); }
  }
  g.restore();
}

let W, H, d, grain, k, ox, oy;
function resize() {
  d = Math.min(devicePixelRatio, 2);
  W = cv.width = innerWidth * d; H = cv.height = innerHeight * d;
  k = Math.min(W / 780, H / 730); ox = W / 2 - 500 * k; oy = H / 2 - 375 * k;
  grain = document.createElement('canvas'); grain.width = W; grain.height = H;
  const x = grain.getContext('2d'); seed = 99; x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / 260; i++) { x.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.25)' : 'rgba(80,72,66,.09)'; x.fillRect(rnd() * W, rnd() * H, d, d); }
}

const HIT = 2.0, COVER = 3.15, CLEAR = 3.45, GONE = 4.15, END = 5.2, SPEED = 1.1;
function render(t) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.drawImage(grain, 0, 0); g.lineCap = g.lineJoin = 'round';
  seed = 11 + Math.floor(t * 8) % 3;
  const hx = ox + 462 * k, hy = oy + 605 * k;                       // where bat meets ball
  if (t < CLEAR) {
    g.setTransform(k, 0, 0, k, ox, oy);
    g.save(); g.beginPath(); g.rect(-2000, -2000, 5000, 2000 + mix(0, 760, ease(t / .6))); g.clip();
    ground(); keeper(t); stumps(); player(t);
    g.restore();
    if (t >= HIT && t < HIT + .3) for (let i = 0; i < 12; i++) {
      const a = i * .524, r = 45 + (t - HIT) * 280;
      pen([[462 + Math.cos(a) * r, 605 + Math.sin(a) * r], [462 + Math.cos(a) * (r + 42), 605 + Math.sin(a) * (r + 42)]], 4, null, 1 - (t - HIT) / .3);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  if (t < HIT) {                                                    // delivery from the viewer's end, one bounce
    const u = clamp((t - .95) / (HIT - .95));
    const y = u < .7 ? mix(oy + 250 * k, oy + 695 * k, (u / .7) ** 2) : mix(oy + 695 * k, hy, (u - .7) / .3);
    if (t > .95) ball(mix(ox + 150 * k, hx, u), y, mix(48, 17, u) * k, t * 9);
  } else if (t < GONE) {
    if (t >= CLEAR) drawLogo(t);
    const u = clamp((t - HIT) / (COVER - HIT)), full = Math.hypot(W, H) * .62;
    const r = 17 * k * Math.pow(full / (17 * k), u * u * (2 - u)) * (1 - ease((t - CLEAR) / (GONE - CLEAR)));
    if (r > 1) ball(mix(hx, W / 2, ease(u * 1.3)), mix(hy, H / 2, ease(u * 1.3)), r, (t - HIT) * 5);
  } else drawLogo(t);
}
function drawLogo(t) {
  if (!logo.complete) return;
  const size = Math.min(W, H) * .86 * mix(.9, 1, ease((t - CLEAR) / 1.2));
  g.globalCompositeOperation = 'multiply';                          // the logo's white takes the paper's colour
  g.drawImage(logo, (W - size) / 2, (H - size) / 2, size, size);
  g.globalCompositeOperation = 'source-over';
}


let t = 0, last, raf, finished = false;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finish = () => { if (!finished) { finished = true; cancelAnimationFrame(raf); onDone(); } };
const frame = now => {
  t = Math.min(6.4, t + Math.min((now - (last ?? now)) / 1000, .05) * 1.15);
  last = now; render(t);
  if (t >= 6.4) finish(); else raf = requestAnimationFrame(frame);
};
const onResize = () => { resize(); render(still ? 5.2 : t); };
addEventListener('resize', onResize);
resize();
let hold;
if (still) { render(5.2); hold = setTimeout(finish, 900); } else raf = requestAnimationFrame(frame);
return () => { finished = true; cancelAnimationFrame(raf); clearTimeout(hold); removeEventListener('resize', onResize); };
}
