import { PerspectiveCamera, Vector3 } from 'three';
import { TABLE, G, flight, netClearance, createRenderer, buildCourt, pipeline, fitFov } from './court.js';

const { L, W, H, NET, R } = TABLE;
const WIN = 3, REACH = 0.26, PLANE = 1.5, STEP = 1 / 240;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function start(section) {
  const canvas = section.querySelector('canvas');
  const scoreEl = section.querySelector('.score');
  const callout = section.querySelector('.callout');
  const serveBtn = section.querySelector('.serve');
  const confetti = section.querySelector('.confetti');
  const renderer = createRenderer(canvas);
  if (!renderer) { section.classList.add('nogl'); return; }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const court = buildCourt();
  const camera = new PerspectiveCamera(50, 1, 0.05, 60);
  const fx = pipeline(renderer, court.scene, camera);
  const [youPad, aiPad] = court.paddles;

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    camera.aspect = w / h;
    fx.resize(w, h);
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const ball = { p: new Vector3(), v: new Vector3(), g: G, curve: 0 };
  const you = { z: 0, tz: 0, vz: 0, swing: 0 }, ai = { z: 0, swing: 0 };
  const history = [];
  let phase = 'ready', hitter = -1, need = -1, serving = false, bounces = 0, rallyN = 0;
  let score = [0, 0], slow = 0, shake = 0, keys = {}, deadAt = 0, clock = 0;

  const say = text => {
    callout.textContent = text;
    callout.classList.remove('pop');
    void callout.offsetWidth;
    callout.classList.add('pop');
  };
  const hold = () => {
    ball.p.set(-1.52, H + 0.16, you.z + 0.06);
    ball.v.set(0, 0, 0);
    history.length = 0;
  };
  hold();

  function serve() {
    if (phase !== 'ready' && phase !== 'over') return;
    if (phase === 'over') { score = [0, 0]; scoreEl.textContent = 'you 0 : 0 Nhat'; }
    hold();
    ball.v.set(0, 1.7, 0);
    ball.g = G; ball.curve = 0;
    phase = 'toss';
    serveBtn.hidden = true;
    callout.textContent = '';
    callout.classList.remove('win');
  }

  function strike(side) {
    const dz = ball.p.z - (side < 0 ? you.z : ai.z);
    rallyN++;
    hitter = side; need = -side; bounces = 0;
    let q, T, g;
    if (side < 0) {
      g = G * 1.3;
      T = Math.max(0.36, 0.5 - Math.min(rallyN, 10) * 0.012);
      q = new Vector3(0.55 + Math.random() * 0.55, H + R, clamp(-dz / REACH * 0.5 + you.vz * 0.12, -0.7, 0.7));
      ball.curve = clamp(you.vz * 0.5, -1.2, 1.2);
      you.swing = 1;
    } else {
      const chop = Math.random() < 0.4;
      g = chop ? G * 0.82 : G * 1.25;
      T = (chop ? 0.68 : 0.52) * Math.max(0.75, 1 - rallyN * 0.02);
      const miss = Math.random() < 0.07 + rallyN * 0.006;
      q = new Vector3(-(0.45 + Math.random() * 0.7), H + R, miss ? Math.sign(Math.random() - 0.5) * 0.86 : (Math.random() * 2 - 1) * 0.62);
      ball.curve = 0;
      ai.swing = 1;
    }
    let f = flight(ball.p, q, T, g);
    while (netClearance(f) < 0.02 && T < 1.3) { T += 0.05; f = flight(ball.p, q, T, g); }
    ball.v.copy(f.v);
    ball.g = g;
    if (!still) shake = 1;
  }

  function point(winner, text) {
    if (phase !== 'live') return;
    phase = 'dead';
    score[winner < 0 ? 0 : 1]++;
    scoreEl.textContent = `you ${score[0]} : ${score[1]} Nhat`;
    say(text || (winner < 0 ? 'Your point.' : 'Nhat’s point.'));
    if (!still) slow = 0.7;
    deadAt = clock;
  }

  function settle() {
    if (score[0] >= WIN || score[1] >= WIN) {
      phase = 'over';
      const won = score[0] > score[1];
      say(won ? 'You win!' : 'Nhat wins.');
      callout.classList.toggle('win', won);
      if (won && !still) celebrate();
      serveBtn.textContent = 'Rematch';
    } else {
      phase = 'ready';
      serveBtn.textContent = 'Serve';
    }
    rallyN = 0;
    hold();
    serveBtn.hidden = false;
  }

  function celebrate() {
    const colors = ['#e8763a', '#f4efe4', '#1a4f84', '#ffe45c', '#c8302a'];
    confetti.innerHTML = Array.from({ length: 80 }, () => {
      const x = Math.random() * 100, drift = (Math.random() - 0.5) * 240;
      return `<i style="left:${x}%;background:${colors[Math.floor(Math.random() * colors.length)]};--x:${drift}px;--r:${Math.random() * 900 - 450}deg;--d:${1.6 + Math.random() * 1.6}s;animation-delay:${Math.random() * 0.4}s"></i>`;
    }).join('');
    setTimeout(() => { confetti.innerHTML = ''; }, 4000);
  }

  function onBounce(side) {
    if (side !== need) return point(-hitter, side === hitter ? 'Fault.' : 'Out.');
    if (serving) {
      serving = false; need = -hitter;
      const q = new Vector3(0.6 + Math.random() * 0.5, H + R, clamp(ball.p.z * 0.5 + (Math.random() - 0.5) * 0.6, -0.65, 0.65));
      let T = 0.42, f = flight(ball.p, q, T, G);
      while (netClearance(f) < 0.03 && T < 1) { T += 0.04; f = flight(ball.p, q, T, G); }
      ball.v.copy(f.v);
      return;
    }
    if (++bounces >= 2) point(hitter, hitter < 0 ? 'Winner!' : 'Too slow.');
  }

  function step(dt) {
    const p = ball.p, v = ball.v, px = p.x;
    v.y -= ball.g * dt;
    v.z += ball.curve * dt;
    p.addScaledVector(v, dt);
    if (phase === 'toss') {
      if (v.y < 0 && p.y <= H + 0.24) {
        const f = flight(p, new Vector3(-0.72, H + R, you.z * 0.6), 0.25, G);
        v.copy(f.v);
        phase = 'live'; hitter = -1; need = -1; serving = true; bounces = 0; rallyN = 0;
        you.swing = 1;
      }
      return;
    }
    if (Math.sign(px) !== Math.sign(p.x) && p.y < H + NET + R && Math.abs(p.z) < W / 2 + 0.15) {
      v.x *= -0.18; v.y *= 0.4; p.x = Math.sign(px) * 0.012;
      point(-hitter, 'Net.');
    }
    if (p.y < H + R && v.y < 0 && Math.abs(p.x) <= L / 2 && Math.abs(p.z) <= W / 2 && p.y > H - 0.05) {
      p.y = H + R; v.y = -v.y * 0.88; v.x *= 0.96; v.z *= 0.96; ball.curve *= 0.5;
      if (phase === 'live') onBounce(Math.sign(p.x));
    }
    if (p.y < R && v.y < 0) {
      p.y = R; v.y = -v.y * 0.55; v.x *= 0.7; v.z *= 0.7; ball.curve = 0;
      if (phase === 'live') point(bounces ? hitter : -hitter, bounces ? (hitter < 0 ? 'Winner!' : 'Missed it.') : 'Out.');
    }
    if (phase === 'live' && bounces === 1 && Math.sign(v.x) === -hitter && Math.abs(px) < PLANE && Math.abs(p.x) >= PLANE) {
      const side = -hitter, z = side < 0 ? you.z : ai.z;
      if (Math.abs(p.z - z) < REACH && p.y < H + 0.75) strike(side);
    }
  }

  function aiThink(dt) {
    let target = 0, speed = 0.7;
    if (phase === 'live' && hitter < 0 && ball.v.x > 0 && ball.p.x > -0.6) {
      const t = (PLANE - ball.p.x) / ball.v.x;
      target = clamp(ball.p.z + ball.v.z * t + 0.5 * ball.curve * t * t, -0.95, 0.95);
      speed = 1.5 + rallyN * 0.12;
    }
    ai.z += clamp(target - ai.z, -speed * dt, speed * dt);
  }

  const place = (pad, side, z, swing) => {
    const near = clamp(1 - Math.abs(ball.p.x - side * 1.55) / 1.3, 0, 1);
    const y = H + 0.2 + (clamp(ball.p.y, H + 0.05, H + 0.6) - H - 0.2) * near;
    const s = Math.sin(swing * Math.PI);
    pad.position.set(side * (1.58 - 0.18 * s), y + 0.16 * s, z);
    pad.rotation.set(0, 0, side * (-0.35 - 0.5 * s));
  };

  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    you.tz = clamp(((e.clientX - r.left) / r.width - 0.5) * 2.1, -0.95, 0.95);
  });
  canvas.addEventListener('pointerdown', e => {
    const r = canvas.getBoundingClientRect();
    you.tz = clamp(((e.clientX - r.left) / r.width - 0.5) * 2.1, -0.95, 0.95);
    serve();
  });
  serveBtn.addEventListener('click', () => { serve(); canvas.focus({ preventScroll: true }); });
  canvas.addEventListener('keydown', e => {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); serve(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); keys[e.key] = true; }
  });
  canvas.addEventListener('keyup', e => { keys[e.key] = false; });
  canvas.addEventListener('blur', () => { keys = {}; });

  let last = 0;
  new IntersectionObserver(([e]) => {
    last = 0;
    renderer.setAnimationLoop(e.isIntersecting ? frame : null);
  }).observe(canvas);

  function frame(ms) {
    const real = last ? Math.min((ms - last) / 1000, 0.05) : 0;
    last = ms;
    clock += real;
    const scale = slow > 0 ? 0.3 : 1;
    slow = Math.max(0, slow - real);
    const dt = real * scale;

    you.tz = clamp(you.tz + ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * 1.8 * real, -0.95, 0.95);
    const z0 = you.z;
    you.z += (you.tz - you.z) * Math.min(1, real * 14);
    you.vz = real ? (you.z - z0) / real : 0;
    if (phase === 'ready' || phase === 'over') hold();

    for (let n = Math.ceil(dt / STEP), i = 0; i < n; i++) step(dt / n);
    aiThink(dt);
    if (phase === 'dead' && clock - deadAt > 1.5) settle();

    you.swing = Math.max(0, you.swing - dt * 4);
    ai.swing = Math.max(0, ai.swing - dt * 4);
    place(youPad, -1, you.z, you.swing);
    place(aiPad, 1, ai.z, ai.swing);

    court.ball.position.copy(ball.p);
    history.unshift(ball.p.clone());
    history.length = Math.min(history.length, court.trailLength);
    court.trail(phase === 'live' || phase === 'dead' ? history.slice(1) : []);
    if (!still) court.drift(ms / 1000);

    shake *= Math.pow(0.02, real);
    camera.position.set(camera.aspect < 1 ? -3.6 : -3.15, camera.aspect < 1 ? 1.95 : 1.62, you.z * 0.32);
    if (shake > 0.01) camera.position.add(new Vector3((Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.02).multiplyScalar(shake));
    camera.lookAt(0.55, H + 0.02, ball.p.z * 0.18);
    fitFov(camera, camera.aspect < 1 ? 74 : 60);
    fx.render();
  }
}
