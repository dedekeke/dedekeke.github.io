const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = () => innerWidth <= 760;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const spruce = (x, y, h) => `M${x} ${y - h}L${x + h * .17} ${y - h * .45}L${x + h * .09} ${y - h * .45}L${x + h * .27} ${y}L${x - h * .27} ${y}L${x - h * .09} ${y - h * .45}L${x - h * .17} ${y - h * .45}Z`;
const forest = (n, x0, dx, y, h0, hv) => Array.from({ length: n }, (_, i) => spruce(x0 + i * dx + (i * 37) % (dx * .6), y + (i % 3) * 3, h0 + (i * 53) % hv)).join('');

$('.far-trees').setAttribute('d', `M880 628q60-14 200-10q120 4 160 10z${forest(14, 900, 24, 624, 14, 14)}M-100 630q120-10 260-4l20 4z${forest(8, -60, 26, 628, 12, 10)}`);
$('.far-houses').innerHTML = [1290, 1330, 1395, 1440].map((x, i) =>
  `<path d="M${x} 612v-14l11-9 11 9v14z" fill="${i === 2 ? '#e9e2d0' : '#a3402e'}"/>`).join('');
$('.mid-isle').setAttribute('d', `M-100 712Q40 640 200 650Q330 660 470 704Z${forest(17, -80, 30, 690, 60, 70)}`);

const hero = $('.hero'), world = $('.world');
const xray = world.cloneNode(true);
xray.classList.add('xray');
xray.setAttribute('aria-hidden', 'true');
xray.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
world.after(xray);
xray.querySelector('.me').outerHTML = `<div class="sketch"><img class="a" src="/me.webp" alt=""><img class="b" src="/me.webp" alt=""></div>`;

const skills = [
  [50, 16, 71, 7, 30, 9, 'backend', 'Java · Spring Boot<br>Node.js · GraphQL'],
  [30, 88, 18, 74, 26, 66, 'data', 'PostgreSQL · MySQL<br>SQL Server'],
  [48, 90, 60, 96, 50, 82, 'AI dev', 'Claude Code · Codex · agent loops', true],
  [74, 84, 84, 70, 64, 66, 'cloud', 'AWS (certified 2026)<br>Docker · Kubernetes', true],
  [64, 50, 82, 38, 72, 9, 'frontend', 'React · AngularJS']
];
if (phone()) for (const k of skills) [k[2], k[3]] = [k[4], k[5]];
xray.querySelector('.me-wrap').insertAdjacentHTML('beforeend',
  `<svg class="leads" viewBox="0 0 100 100" preserveAspectRatio="none">${skills.map(([ax, ay, lx, ly]) =>
    `<path d="M${ax} ${ay}Q${(ax + lx) / 2 + 2} ${(ay + ly) / 2 + 3} ${lx} ${ly}"/><circle cx="${ax}" cy="${ay}" r=".45"/>`).join('')}</svg>` +
  skills.map(([, , lx, ly, , , t, items, up], i) =>
    `<div class="sk" style="--x:${lx}%;--y:${ly}%;--t:${i % 2 ? 2 : -3}deg"><b>${t}</b>${items}${up ? '<br><span class="up">leveling up ↑</span>' : ''}</div>`).join(''));
const tour = [[55, 48], ...skills.map(([ax, ay, lx, ly]) => [lx * .8 + ax * .2, ly * .8 + ay * .2])];
if (phone()) $('.hint-t').textContent = 'tap to look closer';

const layers = $$('.hero [data-d]');
let m = { x: 0, y: 0 }, cm = { x: 0, y: 0 }, tgt = null, torch = null, idle = true, idleTimer;
function aim(e) {
  const r = hero.getBoundingClientRect();
  tgt = { x: e.clientX - r.left, y: e.clientY - r.top };
  m = { x: tgt.x / r.width - .5, y: tgt.y / r.height - .5 };
  idle = false;
  $('.hint').style.opacity = 0;
}
const rest = () => { idle = true; m = { x: 0, y: 0 }; };
const release = e => { if (e.pointerType !== 'mouse') { clearTimeout(idleTimer); idleTimer = setTimeout(rest, 4000); } };
hero.addEventListener('pointermove', aim);
hero.addEventListener('pointerdown', aim);
hero.addEventListener('pointerleave', e => e.pointerType === 'mouse' && rest());
hero.addEventListener('pointerup', release);
hero.addEventListener('pointercancel', release);

function heroFrame(t) {
  const r = hero.getBoundingClientRect();
  if (r.bottom < 0) return;
  const w = $('.me-wrap').getBoundingClientRect();
  const R = Math.max(110, Math.min(r.width, r.height) * .23);
  if (idle || !tgt) {
    const k = still ? 0 : t, [tx, ty] = tour[Math.floor(k / 3400) % tour.length];
    tgt = {
      x: clamp(w.left - r.left + w.width * (tx + Math.sin(k / 900)) / 100, R * .85, r.width - R * .85),
      y: clamp(w.top - r.top + w.height * (ty + Math.cos(k / 1100)) / 100, R * .85, r.height - R * .85)
    };
  }
  torch = torch ? { x: lerp(torch.x, tgt.x, .1), y: lerp(torch.y, tgt.y, .1) } : tgt;
  cm = { x: lerp(cm.x, m.x, .08), y: lerp(cm.y, m.y, .08) };
  hero.style.setProperty('--x', torch.x + 'px');
  hero.style.setProperty('--y', torch.y + 'px');
  hero.style.setProperty('--r', R + 'px');
  if (still) return;
  const sy = scrollY;
  for (const g of layers) {
    const d = +g.dataset.d;
    g.style.transform = `translate(${-cm.x * d}px, ${-cm.y * d * .6 + sy * (.45 - d / 110)}px)`;
  }
}

const stats = $$('[data-s]'), work = $('#work');
function workFrame() {
  if (still) return;
  const wr = work.getBoundingClientRect();
  if (wr.bottom < 0 || wr.top > innerHeight) return;
  for (const s of stats) {
    const r = s.getBoundingClientRect();
    s.style.transform = `translateY(${(r.top - innerHeight / 2) * -s.dataset.s}px)`;
  }
}

const progress = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };

const HY = 250, ROAD_W0 = 320;
const depth = y => (y - HY) / (1125 - HY);
const laneX = y => 1335 + 65 * depth(y);
function riderSVG(a, stroke, width) {
  const up = Math.sin(a) * 18, sway = Math.sin(a) * 3;
  const foot = side => [side * 16, -40 - side * up], knee = side => [side * 21, -78 - side * up * .6];
  const leg = side => `M${side * 10} -112L${knee(side)}L${foot(side)}`;
  return `<g stroke="${stroke}" stroke-width="${width}" fill="none" stroke-linecap="round" stroke-linejoin="round" transform="rotate(${sway} 0 -40)">
    <ellipse cx="0" cy="-36" rx="5" ry="36"/>
    <path d="${leg(-1)}${leg(1)}M0-112L0-172M-30-132H30M-16-168L-27-133M16-168L27-133"/>
    <circle cx="0" cy="-192" r="16"/></g>`;
}
const ride = $('.ride'), rideSvg = $('.ride svg'), rider = $('#rider'), trail = $('#trail'), cam = $('#cam'), dusk = $('#duskTint');
function rideFrame() {
  const r = ride.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  const p = progress(ride);
  const dist = lerp(0, 4, p), y = HY + (1090 - HY) / (1 + dist), x = laneX(y), s = depth(y) * ROAD_W0 / 300;
  const crank = dist * 9;
  rider.innerHTML = riderSVG(crank, '#fff', 14) + riderSVG(crank, '#111', 7);
  rider.setAttribute('transform', `translate(${x} ${y}) scale(${s})`);
  const w = yy => 4 * depth(yy);
  trail.setAttribute('d', dist < .02 ? '' :
    `M${laneX(1125) - w(1125)} 1125L${x - w(y)} ${y}L${x + w(y)} ${y}L${laneX(1125) + w(1125)} 1125Z`);
  dusk.setAttribute('opacity', lerp(.08, .6, p));
  const aspect = rideSvg.clientWidth / rideSvg.clientHeight, z = still ? 1 : lerp(1.1, 2.3, p);
  const hw = Math.min(1000, 562.5 * aspect) / z, hh = Math.min(562.5, 1000 / aspect) / z;
  const follow = aspect < 1 ? 1 : .75;
  const cx = clamp(lerp(1000, x, follow), hw, 2000 - hw), cy = clamp(lerp(562, y, .75), hh, 1125 - hh);
  cam.setAttribute('transform', `translate(1000 562) scale(${z}) translate(${-cx} ${-cy})`);
}

const sky = $('.nightsky');
sky.innerHTML = `<defs><filter id="mglow" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="14"/></filter></defs>` +
  Array.from({ length: 70 }, (_, i) => `<circle cx="${(i * 137) % 100}%" cy="${(i * 61) % 100}%" r="${i % 7 ? .8 : 1.6}" fill="#fff" opacity="${.3 + (i % 5) * .14}"/>`).join('') +
  `<g class="moon"></g>`;
function moon() {
  const w = sky.clientWidth, h = sky.clientHeight, mx = w * .82, my = phone() ? 64 : h * .26;
  sky.querySelector('.moon').innerHTML = `<circle cx="${mx}" cy="${my}" r="64" fill="#f4efe4" opacity=".22" filter="url(#mglow)"/>
    <circle cx="${mx}" cy="${my}" r="46" fill="#f1ebdc"/><circle cx="${mx - 14}" cy="${my - 8}" r="9" fill="#ddd5c3"/>
    <circle cx="${mx + 16}" cy="${my + 12}" r="6" fill="#ddd5c3"/><circle cx="${mx + 6}" cy="${my - 20}" r="4" fill="#ddd5c3"/>`;
}
moon();
addEventListener('resize', moon);

const stops = [['#morning', 7 * 60 + 45], ['#work', 9 * 60], ['#ride', 17 * 60 + 30], ['#club', 20 * 60], ['#game', 21 * 60 + 30], ['#night', 23 * 60]];
const anchors = stops.map(([sel]) => $(sel)), ticks = $$('.rail a'), rail = $('.rail'), timeEl = $('#time'), sunmoon = $('#sunmoon');
const rays = Array.from({ length: 8 }, (_, i) => `<path d="M0-9v-2.5" transform="rotate(${i * 45})"/>`).join('');
let shown = stops[0][1], lastIcon, lastActive = -1;
function clockFrame() {
  const line = scrollY + innerHeight * .5;
  let i = 0;
  anchors.forEach((el, k) => { if (el.getBoundingClientRect().top + scrollY <= line) i = k; });
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) i = stops.length - 1;
  const target = stops[i][1];
  shown = still || Math.abs(shown - target) < .5 ? target : lerp(shown, target, .35);
  const mins = Math.round(shown);
  timeEl.textContent = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  const icon = mins >= 19 * 60 + 30 ? 'moon' : 'sun';
  if (icon !== lastIcon) {
    lastIcon = icon;
    sunmoon.innerHTML = icon === 'sun'
      ? `<circle r="5" fill="#e8763a"/><g stroke="#e8763a" stroke-width="2" stroke-linecap="round">${rays}</g>`
      : `<path d="M3-9a9 9 0 1 0 6 12a7 7 0 1 1-6-12z" fill="#1c2b29"/>`;
  }
  if (i !== lastActive) {
    lastActive = i;
    ticks.forEach((a, k) => { a.classList.toggle('on', k === i); k === i ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'); });
  }
  rail.classList.toggle('show', scrollY > innerHeight * .35);
}

const lazy = (el, load) => {
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '150% 0px' });
  io.observe(el);
};
lazy($('#club'), () => import('./rally.js').then(m => m.start($('#club'))));
lazy($('#game'), () => import('./game.js').then(m => m.start($('#game'))));

(function loop(t) {
  heroFrame(t);
  workFrame();
  rideFrame();
  clockFrame();
  requestAnimationFrame(loop);
})(0);
