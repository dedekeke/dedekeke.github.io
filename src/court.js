import {
  WebGLRenderer, Scene, Color, FogExp2, HemisphereLight, SpotLight, DirectionalLight, Mesh, Group,
  PlaneGeometry, BoxGeometry, SphereGeometry, CylinderGeometry, ConeGeometry, MeshStandardMaterial,
  MeshBasicMaterial, CanvasTexture, DoubleSide, AdditiveBlending, BufferGeometry, Float32BufferAttribute,
  Points, PointsMaterial, InstancedMesh, Object3D, Vector2, Vector3, PCFSoftShadowMap, ACESFilmicToneMapping,
  SRGBColorSpace, RepeatWrapping
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const TABLE = { L: 2.74, W: 1.525, H: 0.76, NET: 0.1525, R: 0.02 };
export const G = 9.81;

export function flight(p, q, T, g = G) {
  return {
    p: p.clone(), T, g,
    v: new Vector3((q.x - p.x) / T, (q.y - p.y) / T + 0.5 * g * T, (q.z - p.z) / T)
  };
}

export function along(f, t, out = new Vector3()) {
  return out.set(f.p.x + f.v.x * t, f.p.y + f.v.y * t - 0.5 * f.g * t * t, f.p.z + f.v.z * t);
}

export function netClearance(f) {
  if (Math.sign(f.p.x) === Math.sign(f.p.x + f.v.x * f.T) || f.v.x === 0) return Infinity;
  const t = -f.p.x / f.v.x;
  return along(f, t).y - (TABLE.H + TABLE.NET + TABLE.R);
}

export function createRenderer(canvas) {
  let r;
  try {
    r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  r.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  r.shadowMap.enabled = true;
  r.shadowMap.type = PCFSoftShadowMap;
  r.toneMapping = ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.outputColorSpace = SRGBColorSpace;
  return r;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function paddle(rubber) {
  const g = new Group();
  const blade = new Mesh(new CylinderGeometry(0.078, 0.078, 0.006, 40), new MeshStandardMaterial({ color: 0xb48a58, roughness: 0.7 }));
  const face = new Mesh(new CylinderGeometry(0.076, 0.076, 0.004, 40), new MeshStandardMaterial({ color: rubber, roughness: 0.55 }));
  const back = face.clone();
  back.material = new MeshStandardMaterial({ color: rubber === 0xc8302a ? 0x141414 : 0xc8302a, roughness: 0.55 });
  face.position.y = 0.005; back.position.y = -0.005;
  const head = new Group();
  head.add(blade, face, back);
  head.rotation.z = Math.PI / 2;
  const handle = new Mesh(new BoxGeometry(0.03, 0.1, 0.024), new MeshStandardMaterial({ color: 0xc9a46a, roughness: 0.6 }));
  handle.position.y = -0.12;
  g.add(head, handle);
  g.traverse(o => { o.castShadow = true; });
  return g;
}

export function buildCourt() {
  const { L, W, H, NET, R } = TABLE;
  const scene = new Scene();
  scene.background = new Color(0x050607);
  scene.fog = new FogExp2(0x050607, 0.09);

  scene.add(new HemisphereLight(0x9fb2c8, 0x1a1210, 0.32));
  const spot = new SpotLight(0xffe6c0, 30, 14, 0.62, 0.7, 1.2);
  spot.position.set(0, 4.4, 0);
  spot.target.position.set(0, H, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.bias = -0.0003;
  spot.shadow.radius = 5;
  scene.add(spot, spot.target);
  const rim = new DirectionalLight(0x5a7fb5, 0.35);
  rim.position.set(-3, 2.5, -4);
  const fill = new DirectionalLight(0xffd9b0, 0.25);
  fill.position.set(2, 3, 5);
  scene.add(rim, fill);

  const floor = new Mesh(new PlaneGeometry(60, 60), new MeshStandardMaterial({ color: 0x17181b, roughness: 0.92 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const mat = new Mesh(new PlaneGeometry(12, 7), new MeshStandardMaterial({ color: 0x4a2420, roughness: 0.62 }));
  mat.rotation.x = -Math.PI / 2;
  mat.position.y = 0.002;
  mat.receiveShadow = true;
  scene.add(floor, mat);

  const wallMat = new MeshStandardMaterial({ color: 0x1c1a19, roughness: 0.95 });
  for (const [x, z, ry] of [[0, -6, 0], [-9, 0, Math.PI / 2], [9, 0, -Math.PI / 2], [0, 6, Math.PI]]) {
    const wall = new Mesh(new PlaneGeometry(18, 7), wallMat);
    wall.position.set(x, 3.5, z);
    wall.rotation.y = ry;
    wall.receiveShadow = true;
    scene.add(wall);
  }
  const lamp = new Mesh(new CylinderGeometry(0.18, 0.42, 0.28, 32, 1, true), new MeshStandardMaterial({ color: 0x23272b, roughness: 0.5, metalness: 0.6, side: DoubleSide }));
  lamp.position.y = 4.55;
  const bulb = new Mesh(new CylinderGeometry(0.34, 0.34, 0.01, 32), new MeshBasicMaterial({ color: 0xfff1d8 }));
  bulb.position.y = 4.42;
  const cord = new Mesh(new CylinderGeometry(0.008, 0.008, 2.4, 6), new MeshStandardMaterial({ color: 0x111111 }));
  cord.position.y = 5.9;
  scene.add(lamp, bulb, cord);
  const boardMat = new MeshStandardMaterial({ color: 0x14233a, roughness: 0.7 });
  const stripe = new MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.5 });
  for (const [x, z, ry] of [[-6, -1.6, 0], [-6, 1.6, 0], [6, -1.6, 0], [6, 1.6, 0], [-4, -3.5, Math.PI / 2], [-1.2, -3.5, Math.PI / 2], [1.6, -3.5, Math.PI / 2], [4.4, -3.5, Math.PI / 2]]) {
    const b = new Group();
    const body = new Mesh(new BoxGeometry(0.04, 0.7, 2.4), boardMat);
    const line = new Mesh(new BoxGeometry(0.045, 0.04, 2.4), stripe);
    body.position.y = 0.35; line.position.y = 0.52;
    body.receiveShadow = true;
    b.add(body, line);
    b.position.set(x, 0, z);
    b.rotation.y = ry;
    scene.add(b);
  }

  const table = new Group();
  const top = new Mesh(new BoxGeometry(L, 0.025, W), new MeshStandardMaterial({ color: 0x1a4f84, roughness: 0.5 }));
  top.position.y = H - 0.0125;
  top.castShadow = top.receiveShadow = true;
  const white = new MeshStandardMaterial({ color: 0xcfcbc2, roughness: 0.6 });
  const line = (w, d, x, z) => {
    const m = new Mesh(new BoxGeometry(w, 0.0012, d), white);
    m.position.set(x, H + 0.0006, z);
    m.receiveShadow = true;
    table.add(m);
  };
  line(L, 0.02, 0, W / 2 - 0.01); line(L, 0.02, 0, -W / 2 + 0.01);
  line(0.02, W, L / 2 - 0.01, 0); line(0.02, W, -L / 2 + 0.01, 0);
  line(L, 0.003, 0, 0);
  const frame = new Mesh(new BoxGeometry(L - 0.12, 0.06, W - 0.12), new MeshStandardMaterial({ color: 0x0f1113, roughness: 0.6, metalness: 0.4 }));
  frame.position.y = H - 0.055;
  const legMat = new MeshStandardMaterial({ color: 0x16191c, roughness: 0.45, metalness: 0.6 });
  for (const [x, z] of [[-1.15, -0.62], [-1.15, 0.62], [1.15, -0.62], [1.15, 0.62]]) {
    const leg = new Mesh(new BoxGeometry(0.05, H - 0.03, 0.05), legMat);
    leg.position.set(x, (H - 0.03) / 2, z);
    leg.castShadow = true;
    table.add(leg);
  }
  const netTex = canvasTexture(256, 32, (c, w, h) => {
    c.strokeStyle = 'rgba(235,235,235,.75)';
    c.lineWidth = 1;
    for (let x = 0; x <= w; x += 4) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += 4) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  });
  netTex.wrapS = netTex.wrapT = RepeatWrapping;
  netTex.repeat.set(6, 1);
  const net = new Mesh(new PlaneGeometry(W + 0.3, NET), new MeshBasicMaterial({ map: netTex, transparent: true, side: DoubleSide, depthWrite: false, opacity: 0.55 }));
  net.rotation.y = Math.PI / 2;
  net.position.y = H + NET / 2;
  const band = new Mesh(new BoxGeometry(0.006, 0.016, W + 0.3), white);
  band.position.y = H + NET - 0.008;
  band.castShadow = true;
  for (const z of [-(W / 2 + 0.15), W / 2 + 0.15]) {
    const post = new Mesh(new BoxGeometry(0.02, NET + 0.02, 0.02), legMat);
    post.position.set(0, H + NET / 2, z);
    table.add(post);
  }
  table.add(top, frame, net, band);
  scene.add(table);

  const ball = new Mesh(new SphereGeometry(R, 24, 16), new MeshStandardMaterial({ color: 0xfffaf0, emissive: 0xffe2b0, emissiveIntensity: 0.9, roughness: 0.35 }));
  ball.castShadow = true;
  scene.add(ball);

  const paddles = [paddle(0xc8302a), paddle(0x141414)];
  scene.add(...paddles);

  const glow = canvasTexture(4, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,240,215,1)');
    gr.addColorStop(0.55, 'rgba(255,240,215,.35)');
    gr.addColorStop(1, 'rgba(255,240,215,0)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
  const cone = new Mesh(new ConeGeometry(1.9, 4.2, 64, 1, true), new MeshBasicMaterial({ map: glow, transparent: true, opacity: 0.045, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }));
  cone.position.y = 4.4 - 2.1;
  scene.add(cone);

  const dot = canvasTexture(32, 32, (c, w) => {
    const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, w, w);
  });
  const n = 520, pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, y = 0.9 + Math.random() * 3.3, rr = Math.sqrt(Math.random()) * (1.9 * (4.4 - y) / 4.2);
    pos.set([Math.cos(a) * rr, y, Math.sin(a) * rr], i * 3);
    seed[i] = Math.random() * 100;
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const base = pos.slice();
  const dust = new Points(dustGeo, new PointsMaterial({ size: 0.01, map: dot, color: 0xfff0d6, transparent: true, opacity: 0.22, depthWrite: false, blending: AdditiveBlending }));
  scene.add(dust);

  const trailN = 16;
  const trail = new InstancedMesh(new SphereGeometry(R, 12, 8), new MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false }), trailN);
  const dummy = new Object3D(), shade = new Color();
  for (let i = 0; i < trailN; i++) trail.setColorAt(i, shade.setScalar(0.32 * (1 - i / trailN) ** 1.8));
  trail.frustumCulled = false;
  scene.add(trail);

  return {
    scene, ball, paddles, spot,
    drift(t) {
      const a = dustGeo.attributes.position.array;
      for (let i = 0; i < n; i++) {
        a[i * 3] = base[i * 3] + Math.sin(t * 0.21 + seed[i]) * 0.06;
        a[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.13 + seed[i] * 2) * 0.05;
        a[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.17 + seed[i]) * 0.06;
      }
      dustGeo.attributes.position.needsUpdate = true;
    },
    trail(points) {
      for (let i = 0; i < trailN; i++) {
        const p = points[i];
        dummy.position.copy(p || ball.position);
        dummy.scale.setScalar(p ? 0.8 - i / (trailN * 1.6) : 0);
        dummy.updateMatrix();
        trail.setMatrixAt(i, dummy.matrix);
      }
      trail.instanceMatrix.needsUpdate = true;
    },
    trailLength: trailN
  };
}

export function pipeline(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.35, 0.4, 0.95);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return {
    render: () => composer.render(),
    resize(w, h) {
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      bloom.resolution.set(w / 2, h / 2);
    }
  };
}

export function fitFov(camera, hfov) {
  const v = 2 * Math.atan(Math.tan((hfov * Math.PI) / 360) / camera.aspect) * 180 / Math.PI;
  camera.fov = Math.min(Math.max(v, hfov * 0.55), 95);
  camera.updateProjectionMatrix();
}
