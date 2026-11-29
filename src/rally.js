import { PerspectiveCamera, Vector3 } from 'three';
import { TABLE, G, flight, along, createRenderer, buildCourt, pipeline, fitFov } from './court.js';

const { H, R } = TABLE;
const v = (x, y, z) => new Vector3(x, y, z);
const SPIN = { back: G * 0.82, flat: G, top: G * 1.4 };

const SHOTS = [
  { side: -1, label: 'serve · backspin', swing: 'back', spin: 'back', pts: [v(-1.5, H + 0.2, 0.28), v(-0.72, H + R, 0.3), v(0.86, H + R, -0.34), v(1.62, H + 0.24, -0.5)], T: [0.26, 0.42, 0.4] },
  { side: 1, label: 'push', swing: 'back', spin: 'back', pts: [v(1.62, H + 0.24, -0.5), v(-0.62, H + R, -0.16), v(-1.6, H + 0.22, 0.08)], T: [0.62, 0.42] },
  { side: -1, label: 'topspin loop ↻', swing: 'top', spin: 'top', pts: [v(-1.6, H + 0.22, 0.08), v(0.98, H + R, 0.46), v(1.8, H + 0.3, 0.62)], T: [0.46, 0.3] },
  { side: 1, label: 'lob', swing: 'lift', spin: 'top', pts: [v(1.8, H + 0.3, 0.62), v(-1.0, H + R, -0.24), v(-1.6, H + 0.7, -0.34)], T: [0.8, 0.46] },
  { side: -1, label: 'smash!', swing: 'smash', spin: 'flat', pts: [v(-1.6, H + 0.78, -0.34), v(0.62, H + R, 0.42), v(3.6, H + 0.42, 0.95)], T: [0.2, 0.36] }
];

export function rally() {
  const legs = [], hits = [], bounces = [];
  let t = 0;
  SHOTS.forEach((s, i) => {
    hits.push({ t, side: s.side, swing: s.swing, pos: s.pts[0].clone(), shot: i });
    s.pts.slice(1).forEach((q, k) => {
      legs.push({ t0: t, f: flight(s.pts[k], q, s.T[k], SPIN[s.spin]), shot: i });
      t += s.T[k];
      if (k < s.pts.length - 2) bounces.push(t);
    });
  });
  const total = t;
  const ballAt = (time, out = new Vector3()) => {
    time = Math.min(Math.max(time, 0), total);
    let leg = legs[legs.length - 1];
    for (const l of legs) if (time <= l.t0 + l.f.T) { leg = l; break; }
    return along(leg.f, time - leg.t0, out);
  };
  const shotAt = time => {
    let s = 0;
    for (const h of hits) if (h.t <= time) s = h.shot;
    return s;
  };
  const N = 1200, cum = new Float32Array(N + 1);
  const weight = time => {
    const dh = Math.min(...hits.map(h => Math.abs(time - h.t)));
    const db = Math.min(...bounces.map(b => Math.abs(time - b)));
    return 1 - 0.78 * Math.exp(-((dh / 0.08) ** 2)) - 0.4 * Math.exp(-((db / 0.05) ** 2));
  };
  for (let i = 1; i <= N; i++) cum[i] = cum[i - 1] + weight((i / N) * total);
  const warp = p => {
    const target = p * cum[N];
    let lo = 0, hi = N;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; cum[m] < target ? (lo = m) : (hi = m); }
    const f = (target - cum[lo]) / (cum[hi] - cum[lo] || 1);
    return ((lo + f) / N) * total;
  };
  return { legs, hits, bounces, total, ballAt, shotAt, warp };
}

const ss = x => x * x * (3 - 2 * x);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

function swingOffset(type, side, u) {
  const back = u < 0 ? -u : 0, thru = u > 0 ? u : 0;
  const o = v(side * 0.3 * back - side * 0.22 * thru, 0, 0);
  if (type === 'top') o.y = -0.24 * back + 0.36 * thru;
  if (type === 'back') o.y = 0.12 * back - 0.12 * thru;
  if (type === 'lift') o.y = -0.2 * back + 0.42 * thru;
  if (type === 'smash') o.y = 0.45 * back - 0.5 * thru;
  return o;
}

function tiltFor(type) {
  return { top: -0.55, back: 0.6, lift: 0.75, smash: -0.8 }[type];
}

const CAMS = [
  { at: 0.0, pos: v(0.3, 3.4, 5.2), look: v(0, H, 0), hfov: 58, track: 0.1 },
  { at: 0.2, pos: v(-2.9, 1.4, 2.3), look: v(0.3, H + 0.05, 0), hfov: 62, track: 0.3 },
  { at: 0.45, pos: v(0.2, 1.45, 2.8), look: v(0, H + 0.15, 0), hfov: 66, track: 0.3 },
  { at: 0.68, pos: v(3.1, 1.75, -1.2), look: v(-0.3, H, 0), hfov: 60, track: 0.2 },
  { at: 0.86, pos: v(-2.7, 1.3, 1.9), look: v(0, H + 0.1, 0), hfov: 54, track: 0.25 },
  { at: 1.0, pos: v(2.4, 2.3, 3.6), look: v(0.3, H, 0), hfov: 56, track: 0.08 }
];

function camAt(p, ball, out) {
  let i = 0;
  while (i < CAMS.length - 2 && p > CAMS[i + 1].at) i++;
  const a = CAMS[i], b = CAMS[i + 1], f = ss(clamp((p - a.at) / (b.at - a.at)));
  const ra = Math.hypot(a.pos.x, a.pos.z), rb = Math.hypot(b.pos.x, b.pos.z);
  const ta = Math.atan2(a.pos.z, a.pos.x);
  let tb = Math.atan2(b.pos.z, b.pos.x);
  if (tb - ta > Math.PI) tb -= Math.PI * 2;
  if (ta - tb > Math.PI) tb += Math.PI * 2;
  const th = ta + (tb - ta) * f, rr = ra + (rb - ra) * f;
  out.pos.set(Math.cos(th) * rr, a.pos.y + (b.pos.y - a.pos.y) * f, Math.sin(th) * rr);
  out.look.lerpVectors(a.look, b.look, f).lerp(ball, a.track + (b.track - a.track) * f);
  out.hfov = a.hfov + (b.hfov - a.hfov) * f;
}

export function start(section) {
  const canvas = section.querySelector('canvas');
  const label = section.querySelector('.shot');
  const cap = section.querySelector('.cap');
  const renderer = createRenderer(canvas);
  if (!renderer) { section.classList.add('nogl'); return; }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const court = buildCourt();
  const camera = new PerspectiveCamera(50, 1, 0.05, 60);
  const fx = pipeline(renderer, court.scene, camera);
  const path = rally();
  const ball = new Vector3(), tmp = new Vector3(), cam = { pos: new Vector3(), look: new Vector3(), hfov: 60 };
  const trail = Array.from({ length: court.trailLength }, () => new Vector3());

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    camera.aspect = w / h;
    fx.resize(w, h);
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const paddlePose = (side, time, out) => {
    const mine = path.hits.filter(h => h.side === side);
    const ready = v(side * 1.7, H + 0.22, 0);
    const pose = (h, u) => h.pos.clone().add(swingOffset(h.swing, side, u));
    let prev, next;
    for (const h of mine) { if (h.t <= time) prev = h; else if (!next) next = h; }
    const win = 0.32;
    let p, tilt = 0;
    if (prev && time - prev.t < win) { const u = (time - prev.t) / win; p = pose(prev, u); tilt = tiltFor(prev.swing) * (1 - u * 0.6); }
    else if (next && next.t - time < win) { const u = (time - next.t) / win; p = pose(next, u); tilt = tiltFor(next.swing) * (1 + u * 0.4); }
    else {
      const a = prev ? pose(prev, 1) : ready, b = next ? pose(next, -1) : (prev ? ready : ready);
      const span = prev && next ? next.t - prev.t - 2 * win : 1;
      const f = prev && next ? ss(clamp((time - prev.t - win) / span)) : prev ? ss(clamp((time - prev.t - win) / 0.6)) : 0;
      p = a.clone().lerp(b, f);
    }
    out.position.copy(p);
    out.rotation.set(0, 0, side * tilt);
  };

  let visible = false;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    renderer.setAnimationLoop(visible ? frame : null);
  }).observe(section);
  frame(performance.now());

  function frame(ms) {
    const r = section.getBoundingClientRect();
    const p = clamp(-r.top / (r.height - innerHeight));
    const rp = clamp((p - 0.06) / 0.88);
    const t = path.warp(rp);
    path.ballAt(t, ball);
    court.ball.position.copy(ball);
    for (let i = 0; i < trail.length; i++) path.ballAt(t - (i + 1) * 0.009, trail[i]);
    court.trail(rp > 0 && rp < 1 ? trail : []);
    paddlePose(-1, t, court.paddles[0]);
    paddlePose(1, t, court.paddles[1]);
    if (!still) court.drift(ms / 1000);

    camAt(rp, ball, cam);
    if (camera.aspect < 1) cam.pos.sub(cam.look).multiplyScalar(1 + (1 - camera.aspect) * 0.55).add(cam.look);
    camera.position.copy(cam.pos);
    if (!still) camera.position.add(tmp.set(Math.sin(ms / 700) * 0.012, Math.sin(ms / 530) * 0.01, Math.cos(ms / 810) * 0.012));
    camera.lookAt(cam.look);
    fitFov(camera, cam.hfov);
    cap.style.opacity = clamp(1 - (rp - 0.04) / 0.06) + clamp((rp - 0.96) / 0.04);

    const s = SHOTS[path.shotAt(t)], h = path.hits[path.shotAt(t)];
    const age = t - h.t;
    tmp.copy(along(path.legs.find(l => l.shot === h.shot).f, 0.12)).add(v(0, 0.28, 0)).project(camera);
    label.textContent = s.label;
    label.style.opacity = rp > 0 && rp < 1 ? clamp(1 - Math.abs(age - 0.25) * 2.4) : 0;
    label.style.transform = `translate(${(tmp.x * 0.5 + 0.5) * canvas.clientWidth}px, ${(-tmp.y * 0.5 + 0.5) * canvas.clientHeight}px) translate(-50%, -100%)`;

    fx.render();
  }
}
