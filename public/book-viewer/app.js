/* Art book 3D viewer. Units are millimetres. The spine runs along z at x = 0; y is up. */
(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rad = (d) => d * Math.PI / 180;

const noteEl = $('note');
let noteT = 0;
function note(msg) { noteEl.hidden = !msg; noteEl.textContent = msg || ''; clearTimeout(noteT); if (msg) noteT = setTimeout(() => note(''), 9000); }

if (!window.THREE) { note('The 3D engine did not load. Reload the page to try again.'); return; }
const THREE = window.THREE;

/* ---------- state ---------- */
const PAPERS = {
  matt:     { bulk: 0.90, tint: 0xfbfaf5, rough: 0.9, coat: 0.0, cr: 0.75, spec: 0.0 },   // a soft sheen only at a glancing angle, so pictures keep their colours
  gloss:    { bulk: 0.78, tint: 0xfdfdfa, rough: 0.50, coat: 0.85, cr: 0.22, spec: 1 },
  uncoated: { bulk: 1.25, tint: 0xf3eee1, rough: 0.96, coat: 0.0, cr: 0.5, spec: 0.1 }
};
const P = { boardT: 3, sq: 4, NS: 56, K: 4, NZ: 10 };
const TRIM = { w: 240, h: 270 };   // default trim, the In Plain Sight page; a loaded PDF sets its own
const S = {
  room: 'light', bg: '#ebe8e2', paperCol: '#ffffff', binding: 'sewn', paper: 'matt', gsm: 150, source: 'spreads', first: 'cover', crop: 0, cloth: 'forest', title: '', art: null, fold: 0, stand: 0, edgeOn: 'plain', edgeCol: '#3b2a20',
  W: 240, H: 270, leafT: 0.135, N: 480, L: 240, p: 120, panel: true, bare: false
};
let book = null, bookGen = 0, turn = null, queued = 0;
const isStanding = () => S.stand > 0.5;

/* ---------- renderer ---------- */
const canvas = $('gl'), stage = $('stage');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  note('This browser has 3D graphics turned off, so the book cannot be drawn. Turn on hardware acceleration or open this in another browser.');
  return;
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;          // page colours stay as the PDF has them
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(24, 1, 40, 30000);
const HERO = { pol: rad(11), az: 0 }, HERO_CLOSED = { pol: rad(50), az: -0.62 }, HERO_STAND = { pol: rad(79), az: -0.56 };
const view = { az: HERO.az, pol: HERO.pol, zoom: 1, fitDist: 1200, off: 0, tween: null, home: new THREE.Vector3() };
const target = new THREE.Vector3(0, 8, 0);

/* reflections: a small model of each room, lamp and softboxes included */
const ENV = (() => {
  const pm = new THREE.PMREMGenerator(renderer);
  const make = (dark) => {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), new THREE.MeshBasicMaterial({ color: dark ? 0x0d0a08 : 0xa9a49a, side: THREE.BackSide })));
    const panel = (w, h, x, y, z, v, warm) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v * (warm ? 0.9 : 0.97), v * (warm ? 0.74 : 0.92)), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    if (dark) { panel(11, 9, -7, 15, 6, 4.2, true); panel(4, 14, 18, 5, -6, 0.5); panel(18, 5, 0, 5, -19, 0.2); }
    else { panel(16, 14, -18, 10, -7, 3.0); panel(30, 30, 0, 19, 0, 1.2); panel(12, 12, 18, 6, 8, 0.7); }
    return pm.fromScene(s, 0.035).texture;
  };
  const out = { dark: make(true), light: make(false) };
  pm.dispose();
  return out;
})();

/* lights. Each key light is seven lights spread across the face of a lamp or softbox, so shadows soften with distance */
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8478, 0.3); scene.add(hemi);
const SPREAD = [[0, 0]]; for (let i = 0; i < 6; i++) SPREAD.push([Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)]);
const shadowed = (l) => { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.radius = 5; l.shadow.bias = -0.0008; l.shadow.normalBias = 0.9; scene.add(l, l.target); return l; };
const keys = SPREAD.map(() => shadowed(new THREE.SpotLight(0xfff4e6, 0.37, 0, 0.5, 1, 0)));
const suns = SPREAD.map(() => shadowed(new THREE.DirectionalLight(0xffffff, 0.245)));   // daylight-neutral, so the studio shows colours as printed
for (const l of [...keys, ...suns]) { l.userData.base = l.intensity; l.userData.on = true; }
const rim = new THREE.DirectionalLight(0xdfe8ff, 0.22); scene.add(rim, rim.target);
/* a soft light from the camera's side, only for the book standing: the lamp and window are overhead and would leave its cover in shade */
const face = new THREE.DirectionalLight(0xfff3e4, 0); scene.add(face, face.target);

/* ---------- textures ---------- */
function canvasTex(cv, srgb) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const lcg = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const tiled = (cv, tile) => { const t = canvasTex(cv, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile, 1 / tile); return t; };
const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a + (a - b - c + d) * sx) * sy;
};

const blankCv = mk(4, 4); { const c = blankCv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); }
const blankTex = canvasTex(blankCv, true);

/* walnut desk: boards 160 mm wide with the grain along x. Growth rings bend into arches, pores run as short dark dashes,
   and each board has its own tone. One tile is 1600 x 800 mm and mirrors when it repeats. */
const WOOD = (() => {
  const Wd = 2048, Hd = 1024, MX = 1600 / Wd, MY = 800 / Hd, PW = 160;
  const col = mk(Wd, Hd), rgh = mk(Wd, Hd), bmp = mk(Wd, Hd);
  const cc = col.getContext('2d'), rc = rgh.getContext('2d'), bc = bmp.getContext('2d');
  const ci = cc.createImageData(Wd, Hd), ri = rc.createImageData(Wd, Hd), bi = bc.createImageData(Wd, Hd);
  const D = [40, 23, 14], Lc = [182, 126, 80];
  for (let y = 0; y < Hd; y++) {
    const Y = y * MY, plank = Math.floor(Y / PW), py = Y - plank * PW;
    const s1 = hash2(plank, 11), s2 = hash2(plank, 23), s3 = hash2(plank, 37);
    const ringW = 5 + s1 * 7, tone0 = 0.44 + s3 * 0.2, seam = py < 0.9 || py > PW - 0.4;
    for (let x = 0; x < Wd; x++) {
      const X = x * MX + s2 * 900;
      const warp = (vnoise(X * 0.0035, py * 0.012 + plank * 13.7) - 0.5) * 30 + (vnoise(X * 0.018, py * 0.08 + plank * 3.1) - 0.5) * 5;
      const arch = X - s2 * 1600 - 800;
      const rings = (py + warp + 3e-5 * arch * arch * (s1 - 0.3)) / ringW + s3 * 10, t = rings - Math.floor(rings);
      const late = t < 0.9 ? sstep(0.45, 0.9, t) : 1 - (t - 0.9) / 0.1;
      const streak = sstep(0.66, 0.93, vnoise(X * 0.3, py * 2.6 + plank * 17));
      const big = vnoise(X * 0.0012, py * 0.008 + plank * 5.3), fig = vnoise(X * 0.006, py * 0.05 + plank * 9.1);
      let shade = tone0 + 0.16 * (big - 0.5) + 0.1 * (fig - 0.5) - 0.2 * late - 0.14 * streak;
      if (seam) shade *= 0.35;
      shade = clamp(shade, 0, 1);
      const o = (y * Wd + x) * 4;
      ci.data[o] = D[0] + (Lc[0] - D[0]) * shade; ci.data[o + 1] = D[1] + (Lc[1] - D[1]) * shade; ci.data[o + 2] = D[2] + (Lc[2] - D[2]) * shade; ci.data[o + 3] = 255;
      const r = 255 * clamp(0.5 + 0.22 * streak + 0.08 * late + (seam ? 0.4 : 0), 0, 1), b = 255 * clamp(0.62 - 0.45 * streak - 0.12 * late - (seam ? 0.5 : 0), 0, 1);
      ri.data[o] = ri.data[o + 1] = ri.data[o + 2] = r; ri.data[o + 3] = 255;
      bi.data[o] = bi.data[o + 1] = bi.data[o + 2] = b; bi.data[o + 3] = 255;
    }
  }
  cc.putImageData(ci, 0, 0); rc.putImageData(ri, 0, 0); bc.putImageData(bi, 0, 0);
  const wrap = (cv, srgb) => { const t = canvasTex(cv, srgb); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(1 / 1600, 1 / 800); return t; };
  return { map: wrap(col, true), rough: wrap(rgh, false), bump: wrap(bmp, false) };
})();

/* tileable fractal noise, for the mottling of the studio backdrop */
function fbm(n, oct, seed, lo, hi, first) {
  const r = lcg(seed), grids = [];
  for (let o = 0; o < oct; o++) { const res = (first || 3) << o, g = new Float32Array(res * res); for (let i = 0; i < g.length; i++) g[i] = r(); grids.push([res, g]); }
  const val = new Float32Array(n * n); let mn = 9, mx = -9;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0, amp = 1;
    for (const [res, g] of grids) {
      const fx = x / n * res, fy = y / n * res, ix = Math.floor(fx), iy = Math.floor(fy);
      let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const x1 = (ix + 1) % res, y1 = (iy + 1) % res;
      const a = g[iy * res + ix], b = g[iy * res + x1], c = g[y1 * res + ix], d = g[y1 * res + x1];
      v += amp * (a + (b - a) * tx + (c - a + (a - b - c + d) * tx) * ty); amp *= 0.55;
    }
    val[y * n + x] = v; if (v < mn) mn = v; if (v > mx) mx = v;
  }
  const cv = mk(n, n), c = cv.getContext('2d'), im = c.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const b = Math.round(255 * (lo + (hi - lo) * (val[i] - mn) / (mx - mn))); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255; }
  c.putImageData(im, 0, 0);
  return cv;
}
const mottleCv = fbm(512, 7, 5, 0.86, 1, 3), roughCv = fbm(512, 6, 23, 0.7, 1, 5), pitCv = fbm(512, 5, 41, 0.3, 0.7, 24);

/* paper tooth: fine grain, only seen where light rakes across a page */
const grainTex = (() => {
  const n = 256, cv = mk(n, n), c = cv.getContext('2d'), im = c.createImageData(n, n), r = lcg(3);
  for (let i = 0; i < n * n; i++) { const b = 108 + Math.round(r() * 40); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255; }
  c.putImageData(im, 0, 0);
  const t = canvasTex(cv, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();

/* cut edges of the block: one texel per leaf, with a faint line where each 16-page section ends */
const edgeTex = (() => {
  const cv = mk(8, 64), c = cv.getContext('2d'), r = lcg(7);
  for (let y = 0; y < 64; y++) { const v = Math.round((y % 8 === 0 ? 176 : 214) + r() * 36); c.fillStyle = `rgb(${v},${v - 2},${v - 9})`; c.fillRect(0, y, 8, 1); }
  const t = canvasTex(cv, true); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();

/* book cloth: woven threads, used as colour and as relief. One tile is 48 mm */
const clothCv = (() => {
  const n = 512, th = 4, cv = mk(n, n), c = cv.getContext('2d'), r = lcg(11);
  c.fillStyle = '#6a6a6a'; c.fillRect(0, 0, n, n);
  for (let y = 0; y < n; y += th) for (let x = 0; x < n; x += th) {
    const over = ((x / th) + (y / th)) % 2 === 0, v = Math.round((over ? 178 : 128) + (r() - 0.5) * 46);
    c.fillStyle = `rgb(${v},${v},${v})`;
    if (over) c.fillRect(x, y + 0.5, th, th - 1); else c.fillRect(x + 0.5, y, th - 1, th);
  }
  for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.06})`; c.fillRect(r() * n, r() * n, 6 + r() * 26, 1); }
  return cv;
})();

const blobTex = (() => {
  const n = 256, cv = mk(n, n), c = cv.getContext('2d');
  const g = c.createRadialGradient(n / 2, n / 2, n * 0.18, n / 2, n / 2, n / 2);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, n, n);
  return canvasTex(cv, false);
})();

/* ---------- materials ---------- */
/* pages keep the colours of the PDF: most of their light is the page's own colour (emissive), so the room's light only
   adds the curve of the paper and the shadow of a turning leaf. PAGE_GLOW sets that share */
const PAGE_GLOW = { light: 0.2, dark: 0.3 };
const pageMat = (side) => new THREE.MeshPhysicalMaterial({
  map: blankTex, emissiveMap: blankTex, emissive: 0xffffff, emissiveIntensity: PAGE_GLOW.light, side, vertexColors: true, roughness: 0.86, metalness: 0, clearcoat: 0, clearcoatRoughness: 0.5,
  bumpMap: grainTex, bumpScale: 0.06, envMapIntensity: 0.18
});
const CLOTHS = { linen: [0x8d887c, 0x26241f], charcoal: [0x3a3936, 0xd9c79a], oxblood: [0x6a2420, 0xe2cf9f], forest: [0x24443a, 0xdccb9c], navy: [0x1f2f4d, 0xd8d2c0] };
const M = {
  topL: pageMat(THREE.FrontSide), topR: pageMat(THREE.FrontSide),
  leafF: pageMat(THREE.FrontSide), leafB: pageMat(THREE.BackSide),
  edge: new THREE.MeshStandardMaterial({ map: edgeTex, side: THREE.DoubleSide, roughness: 0.95, envMapIntensity: 0.7 }),
  paste: new THREE.MeshStandardMaterial({ color: 0xf1ede2, roughness: 0.95, bumpMap: grainTex, bumpScale: 0.1, envMapIntensity: 0.3 }),
  cloth: new THREE.MeshPhysicalMaterial({ color: 0x8d887c, map: tiled(clothCv, 48), bumpMap: tiled(clothCv, 48), bumpScale: 1.1, roughness: 0.92, sheen: 0.5, sheenRoughness: 0.7, sheenColor: new THREE.Color(0xbdb6a6), envMapIntensity: 0.35 }),
  /* title stamped in foil, or printed artwork, laid over the front board and the spine */
  coverF: new THREE.MeshStandardMaterial({ map: blankTex, transparent: true, roughness: 0.38, metalness: 0.85, envMapIntensity: 1.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  coverS: new THREE.MeshStandardMaterial({ map: blankTex, transparent: true, roughness: 0.38, metalness: 0.85, envMapIntensity: 1.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  coverB: new THREE.MeshStandardMaterial({ map: blankTex, transparent: true, roughness: 0.72, metalness: 0, envMapIntensity: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x1b1917, roughness: 1 }),
  band: new THREE.MeshStandardMaterial({ color: 0xc9b98f, roughness: 0.9 }),
  desk: new THREE.MeshStandardMaterial({ map: WOOD.map, roughnessMap: WOOD.rough, bumpMap: WOOD.bump, bumpScale: 0.35, roughness: 1, metalness: 0, envMapIntensity: 0.75 }),
  set: new THREE.MeshStandardMaterial({ color: 0xd6d1c6, map: tiled(mottleCv, 1500), roughnessMap: tiled(roughCv, 1050), bumpMap: tiled(pitCv, 330), bumpScale: 0.6, roughness: 1, envMapIntensity: 0.3, side: THREE.DoubleSide }),
  blob: new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.4, depthWrite: false, color: 0x000000 })
};

/* ---------- rooms: a lamplit walnut desk, and an off-white studio sweep ---------- */
function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}
/* a slab lying flat with its top at y = t: rounded corners and softened edges. UVs are in mm */
function slab(w, d, t, r, bev) {
  const g = new THREE.ExtrudeGeometry(roundedRect(w - 2 * bev, d - 2 * bev, r), { depth: t - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 6 });
  g.rotateX(-Math.PI / 2); g.translate(0, bev, 0);
  return g;
}
/* give a geometry UVs measured in mm along two of its axes, so cloth keeps its scale */
function mmUV(g, a, b) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getComponent(i, a), p.getComponent(i, b)); return g; }
/* the studio backdrop: a floor that curves up into a wall, as a photographer's sweep does */
function sweepGeo() {
  const prof = [[6000, 0], [0, 0]], R = 900;
  for (let i = 1; i <= 18; i++) { const a = (i / 18) * Math.PI / 2; prof.push([-R * Math.sin(a), R - R * Math.cos(a)]); }
  prof.push([-R, 5200]);
  const len = [0]; for (let i = 1; i < prof.length; i++) len.push(len[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
  const xs = [-9000, -3000, 3000, 9000];
  return gridGeo(prof.length - 1, xs.length - 1, (i, j) => [xs[j], prof[i][1], prof[i][0]], (i, j) => [xs[j], len[i]], false);
}

const room = new THREE.Group(); scene.add(room);
/* a dome round everything, so looking up or past the book never shows black */
const DOME_R = 20000;
const dome = new THREE.Mesh(new THREE.SphereGeometry(DOME_R, 64, 32), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }));
dome.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(dome.geometry.attributes.position.count * 3), 3));
dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
function paintDome(bottom, horizon, top) {
  const p = dome.geometry.attributes.position, c = dome.geometry.attributes.color, a = new THREE.Color(), b0 = new THREE.Color(bottom), h0 = new THREE.Color(horizon), t0 = new THREE.Color(top);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / DOME_R; if (y < 0) a.copy(h0).lerp(b0, Math.min(1, -y * 3)); else a.copy(h0).lerp(t0, Math.pow(y, 0.8)); c.setXYZ(i, a.r, a.g, a.b); }
  c.needsUpdate = true;
}
/* the studio: one flat colour all round, as on a printed page; the book's shadows fall on it, nothing else does */
const floorMat = new THREE.MeshBasicMaterial({ color: 0xebe8e2, fog: false });
const floor = new THREE.Mesh(new THREE.CircleGeometry(DOME_R * 0.9, 64).rotateX(-Math.PI / 2), floorMat); floor.position.y = -0.05;
const catcher = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.2, depthWrite: false })); catcher.position.y = 0.02; catcher.receiveShadow = true;
room.add(floor, catcher);
const desk = new THREE.Mesh(mmUV(new THREE.PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2), 0, 2), M.desk); desk.receiveShadow = true;
const sweep = new THREE.Mesh(sweepGeo(), M.set); sweep.receiveShadow = true;
const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.blob); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.15; blob.renderOrder = 1;
room.add(desk, sweep, blob);

function applyRoom() {
  const dark = S.room === 'dark';
  root.dataset.room = S.room;
  const bg = new THREE.Color(S.bg), bgDark = bg.getHSL({}).l < 0.35;
  scene.background = dark ? new THREE.Color(0x2a1d14) : bg.clone();
  if (dark) { paintDome(0x24180f, 0x3a2a1e, 0x4a3a2e); scene.fog = new THREE.Fog(0x3a2a1e, 3200, 11000); }
  else { paintDome(S.bg, S.bg, bg.clone().offsetHSL(0, 0, bgDark ? 0.03 : 0.025).getHex()); scene.fog = null; floorMat.color.copy(bg); }
  root.dataset.bgdark = String(!dark && bgDark);
  scene.environment = ENV[S.room];
  for (const l of keys) l.visible = dark && l.userData.on;
  for (const l of suns) l.visible = !dark && l.userData.on;
  rim.visible = dark; desk.visible = dark; sweep.visible = false; floor.visible = catcher.visible = !dark;
  catcher.material.opacity = bgDark ? 0.32 : 0.16;
  hemi.intensity = dark ? 0.2 : 0.78;
  hemi.color.set(dark ? 0xfff1df : 0xffffff); hemi.groundColor.set(dark ? 0x3a2414 : 0xc6bfb0);
  M.blob.opacity = dark ? 0.45 : (bgDark ? 0.5 : 0.2);
  for (const k of ['topL', 'topR', 'leafF', 'leafB']) { M[k].envMapIntensity = S.paper === 'gloss' ? (dark ? 0.3 : 0.28) : 0.06; M[k].emissiveIntensity = PAGE_GLOW[dark ? 'dark' : 'light']; }
  $('roomDark').setAttribute('aria-pressed', String(dark)); $('bgGrp').hidden = dark;
  $('roomLight').setAttribute('aria-pressed', String(!dark));
  layoutRoom(); invalidate();
}

function layoutRoom() {
  const W = S.W, H = S.H;
  const ex = W + P.sq + 30, ez = H / 2 + P.sq;
  sweep.position.set(0, 0, -(H / 2 + 900));
  /* desk: one warm lamp above and to the left, falling off towards the edges of the desk */
  const kc = [-W * 1.0, W * 4.3, -H * 0.55], kr = W * 0.42;
  keys.forEach((l, i) => {
    l.position.set(kc[0] + SPREAD[i][0] * kr, kc[1], kc[2] + SPREAD[i][1] * kr); l.target.position.set(W * 0.05, 0, 0);
    l.angle = 0.46; l.shadow.camera.near = W * 1.5; l.shadow.camera.far = W * 9; l.shadow.camera.updateProjectionMatrix();
  });
  rim.position.set(W * 3, W * 2.2, H * 3); rim.target.position.set(0, 0, 0);
  /* studio: a tall window behind and to the left */
  const sc0 = [-W * 2.6, W * 5.0, -H * 1.3], sr = W * 0.6, e = Math.max(ex, ez) * 1.9;
  suns.forEach((l, i) => {
    l.position.set(sc0[0] + SPREAD[i][0] * sr, sc0[1], sc0[2] + SPREAD[i][1] * sr); l.target.position.set(0, 0, 0);
    const c = l.shadow.camera; c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = W; c.far = W * 16; c.updateProjectionMatrix();
  });
  grainTex.repeat.set(W / 34, H / 34);
  applyStand();
}

/* ---------- leaf curves ---------- */
function sArr(W) { const a = new Float32Array(P.NS + 1); for (let i = 0; i <= P.NS; i++) a[i] = W * Math.pow(i / P.NS, 2.2); return a; }
/* integrate a leaf from the gutter outward; lift(s) and turn(u) give its tangent angle */
function integrate(sA, lift, turnFn) {
  const n = sA.length, x = new Float32Array(n), y = new Float32Array(n), W = sA[n - 1];
  for (let i = 1; i < n; i++) {
    const sm = (sA[i] + sA[i - 1]) / 2, ds = sA[i] - sA[i - 1];
    const phi = lift(sm) + (turnFn ? turnFn(sm / W) : 0);
    x[i] = x[i - 1] + Math.cos(phi) * ds; y[i] = y[i - 1] + Math.sin(phi) * ds;
  }
  return { x, y };
}
/* resting shape of a leaf lying `rise` mm above the gutter point on a stack h mm thick, at fraction f of its height */
function profile(sA, h, f, rise, lay, fold) {
  const W = sA[sA.length - 1];
  const bulge = (lay ? 0.3 : Math.min(0.3 * h + 1.5, 8)) * (1 - (fold || 0));
  const d = Math.max(lay ? 3 : 5 + 0.7 * h, Math.abs(rise) / 0.9);
  const beta = f * bulge / (W * 0.85);
  const liftOf = (a) => (s) => { const e = Math.exp(-s / d); return a * e - beta * (1 - e); };
  let lo = -1.5, hi = 1.5;
  for (let it = 0; it < 26; it++) { const mid = (lo + hi) / 2, c = integrate(sA, liftOf(mid)); if (c.y[c.y.length - 1] < rise) lo = mid; else hi = mid; }
  const a = (lo + hi) / 2;
  return { d, lift: liftOf(a), c: integrate(sA, liftOf(a)) };
}

function gridGeo(nu, nv, pos, uv, flip, col) {
  const nvt = (nu + 1) * (nv + 1), Pn = new Float32Array(nvt * 3), U = new Float32Array(nvt * 2), C = col ? new Float32Array(nvt * 3) : null, idx = [];
  let o = 0, q = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = pos(i, j), t = uv(i, j);
    if (C) { const c = col(i, j); C[o] = C[o + 1] = C[o + 2] = c; }
    Pn[o++] = p[0]; Pn[o++] = p[1]; Pn[o++] = p[2]; U[q++] = t[0]; U[q++] = t[1];
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e = c + 1;
    if (flip) idx.push(a, b, c, b, e, c); else idx.push(a, c, b, b, c, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Pn, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/* pages lift a little at the outer corners */
const curl = (u, v, f) => 0.9 * f * u * u * u * Math.pow(Math.abs(2 * v - 1), 3);

/* ---------- the cover: a foil-stamped title, or artwork the person supplies ---------- */
function wrapLines(c, text, maxW) {
  const words = String(text).split(/\s+/).filter(Boolean), lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (line && c.measureText(t).width > maxW) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line);
  return lines.slice(0, 5);
}
let coverTex = { f: null, s: null, b: null };
function buildCover() {
  const bw = S.W + P.sq - 4, bd = S.H + 2 * P.sq, Sh = Math.max(S.L * S.leafT, 0.5) + 2 * P.boardT;
  for (const k of ['f', 's', 'b']) if (coverTex[k]) { coverTex[k].dispose(); coverTex[k] = null; }
  const foil = CLOTHS[S.cloth][1];
  const art = S.art, font = 'system-ui, -apple-system, "SF Pro Display", "Inter", "Segoe UI", sans-serif';
  /* front board */
  const fw = 1400, fh = Math.round(fw * bd / bw), fc = mk(fw, fh), c = fc.getContext('2d');
  if (art) { const k = Math.max(fw / art.front.width, fh / art.front.height), dw = art.front.width * k, dh = art.front.height * k; c.drawImage(art.front, (fw - dw) / 2, (fh - dh) / 2, dw, dh); }
  else {
    const size = Math.round(fw * 0.088);
    c.fillStyle = '#fff'; c.font = `500 ${size}px ${font}`; c.textBaseline = 'top';
    wrapLines(c, S.title, fw * 0.8).forEach((ln, i) => c.fillText(ln, fw * 0.09, fh * 0.085 + i * size * 1.12));
  }
  /* spine: reads from head to tail */
  const sw = 2048, sh = Math.max(24, Math.round(sw * Sh / bd)), sc = mk(sw, sh), d = sc.getContext('2d');
  if (art && art.spine) {
    /* the artwork's spine is an upright strip, back cover side on its left. It is turned to run head to tail, and when the
       artwork allows more spine than the block needs, the middle of it is used, so nothing is squeezed */
    const sp = art.spine, fr = Math.min(1, Sh / (art.spineMM || Sh)), x0 = sp.width * (1 - fr) / 2, wS = sp.width * fr;
    d.setTransform(0, -sh / wS, sw / sp.height, 0, 0, sh); d.drawImage(sp, x0, 0, wS, sp.height, 0, 0, wS, sp.height); d.setTransform(1, 0, 0, 1, 0, 0);
  }
  else if (Sh > 7) {
    let size = Math.round(sh * 0.4);
    d.fillStyle = '#fff'; d.font = `500 ${size}px ${font}`; d.textBaseline = 'middle';
    const one = String(S.title).replace(/\s+/g, ' ');
    while (size > 8 && d.measureText(one).width > sw * 0.8) { size -= 2; d.font = `500 ${size}px ${font}`; }
    d.fillText(one, sw * 0.055, sh / 2 + size * 0.04);
  }
  coverTex.f = canvasTex(fc, true); coverTex.s = canvasTex(sc, true);
  /* back board, when the artwork is a whole wrap */
  const wrapArt = !!(art && art.back);
  if (wrapArt) { const bc = mk(fw, fh), x = bc.getContext('2d'), k = Math.max(fw / art.back.width, fh / art.back.height), dw = art.back.width * k, dh = art.back.height * k; x.drawImage(art.back, (fw - dw) / 2, (fh - dh) / 2, dw, dh); coverTex.b = canvasTex(bc, true); }
  M.coverB.map = coverTex.b || blankTex; M.coverB.visible = wrapArt; M.coverB.needsUpdate = true;
  const printed = (m, on) => { m.color.set(on ? 0xffffff : foil); m.metalness = on ? 0 : (S.cloth === 'linen' ? 0.1 : 0.85); m.roughness = on ? 0.72 : 0.4; m.envMapIntensity = on ? 0.35 : 1.3; };
  M.coverF.map = coverTex.f; M.coverS.map = coverTex.s;
  printed(M.coverF, !!art); printed(M.coverS, !!(art && art.spine));
  M.coverF.needsUpdate = M.coverS.needsUpdate = true;
  M.cloth.color.set(CLOTHS[S.cloth][0]); M.cloth.sheenColor.set(CLOTHS[S.cloth][0]).lerp(new THREE.Color(0xffffff), 0.35);
  M.cloth.bumpScale = 1.1; M.cloth.sheen = 0.5; M.cloth.roughness = 0.92;
  if (wrapArt) {
    /* a printed case: the paper turned over the board edges takes its colour from the artwork, and loses the weave */
    const t = mk(8, 8), x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(fc, 0, 0, 8, 8);
    const px = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0;
    for (let i = 0; i < px.length; i += 4) { r += px[i]; g += px[i + 1]; b += px[i + 2]; }
    const col = new THREE.Color().setRGB(r / 64 / 255, g / 64 / 255, b / 64 / 255, THREE.SRGBColorSpace).multiplyScalar(1.45);
    M.cloth.color.copy(col); M.cloth.sheenColor.copy(col); M.cloth.bumpScale = 0.18; M.cloth.sheen = 0.08; M.cloth.roughness = 0.78;
  }
}

/* ---------- the book ---------- */
const bookG = new THREE.Group(); scene.add(bookG);
let topL = null, topR = null, LC = null, leafF = null, leafB = null;

function buildLeafMeshes() {
  const g = gridGeo(P.NS, P.NZ, () => [0, 0, 0], (i, j) => [Math.pow(i / P.NS, 2.2), 1 - j / P.NZ], false, () => 1);
  g.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const gb = new THREE.BufferGeometry();
  gb.setAttribute('position', g.attributes.position); gb.setAttribute('normal', g.attributes.normal); gb.setAttribute('color', g.attributes.color);
  const ub = new Float32Array(g.attributes.uv.array); for (let i = 0; i < ub.length; i += 2) ub[i] = 1 - ub[i];
  gb.setAttribute('uv', new THREE.BufferAttribute(ub, 2)); gb.setIndex(g.index);
  leafF = new THREE.Mesh(g, M.leafF); leafB = new THREE.Mesh(gb, M.leafB);
  leafF.castShadow = true; M.leafF.shadowSide = THREE.DoubleSide;
  leafF.frustumCulled = leafB.frustumCulled = false;
  leafF.visible = leafB.visible = false;
  scene.add(leafF, leafB);
}
buildLeafMeshes();

function emptyGroup(g) { for (const c of [...g.children]) { if (c.isGroup) emptyGroup(c); g.remove(c); if (c.geometry) c.geometry.dispose(); } }

/* The book is built from its real dimensions. S.fold runs from 0 (lying open) to 1 (closed): the left half, with the
   front board, swings over about the middle of the spine, the curves in the paper flatten and the case spine stands up. */
function rebuild() {
  emptyGroup(bookG);
  topL = topR = null;
  const W = S.W, H = S.H, lt = S.leafT, bt = P.boardT, lay = S.binding === 'layflat', K = P.K, NS = P.NS, NV = 8, f = S.fold;
  const nL = turn ? turn.j : S.p, nR = turn ? S.L - turn.j - 1 : S.L - S.p;
  const hL = nL * lt, hR = nR * lt, T = Math.max(S.L * lt, 0.5), Sh = T + 2 * bt, yc = bt + T / 2;
  const g = bt + (lay ? 0.9 : 0.3) * Math.min(hL, hR) + 0.6;
  const sA = sArr(W), ao = (lay ? 0.05 : 0.16) * (1 - f);
  const shearOpen = (h, other) => 0.9 * h * Math.min(1.2, 2 * other / T), shR0 = shearOpen(hR, hL), shL0 = shearOpen(hL, hR);
  const jR = 4 + shR0 * (1 - f), jL = 4 + shL0 * (1 - f), bw = W + P.sq - 4, bd = H + 2 * P.sq;
  const left = new THREE.Group(); left.position.set(0, yc, 0); left.rotation.z = -f * Math.PI; bookG.add(left);
  const add = (parent, geo, mat, cast, recv) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !!cast; m.receiveShadow = !!recv; parent.add(m); return m; };

  const stack = (parent, n, h, other, sign, dy) => {
    if (!n) {
      const geo = new THREE.PlaneGeometry(W, H); geo.rotateX(-Math.PI / 2); geo.translate(sign * (W / 2 + 1.5), bt + 0.08 + dy, 0);
      return add(parent, geo, M.paste, false, true);
    }
    /* opened in the middle, each half shears: the lower leaves reach further out, which is what shows the paper edges from above */
    const shear = shearOpen(h, other) * (1 - f);
    const lv = [];
    for (let k = 0; k <= K; k++) {
      const fk = k / K, level = bt + fk * h, y0 = g + (level - g) * f, pr = profile(sA, h, fk, level - y0, lay, f);
      pr.y0 = y0; pr.sh = (1 - fk) * shear; lv.push(pr);
    }
    const px = (k, i) => sign * (lv[k].c.x[i] + lv[k].sh * (1 - Math.exp(-sA[i] / lv[k].d)));
    const py = (k, i, v) => lv[k].y0 + lv[k].c.y[i] + curl(sA[i] / W, v, k / K) * (1 - f) + dy;
    const flip = sign < 0, vr = n / 64, top = lv[K];
    const tm = add(parent, gridGeo(NS, NV,
      (i, j) => [px(K, i), py(K, i, j / NV), -H / 2 + H * j / NV],
      (i, j) => [sign > 0 ? sA[i] / W : 1 - sA[i] / W, 1 - j / NV], flip,
      (i) => 1 - ao * Math.exp(-sA[i] / (top.d * 1.3))), sign > 0 ? M.topR : M.topL, true, true);
    for (const z of [-H / 2, H / 2]) add(parent, gridGeo(NS, K, (i, k) => [px(k, i), py(k, i, 1), z], (i, k) => [sA[i] / 30, (k / K) * vr], false), M.edge, true, true);
    add(parent, gridGeo(K, NV, (k, j) => [px(k, NS), py(k, NS, j / NV), -H / 2 + H * j / NV], (k, j) => [H * j / NV / 30, (k / K) * vr], false), M.edge, true, true);
    if (f > 0) add(parent, gridGeo(K, 1, (k, j) => [px(k, 0), py(k, 0, 0.5), j ? H / 2 : -H / 2], () => [0, 0], false), M.dark, false, false).material.side = THREE.DoubleSide;
    return tm;
  };
  topR = stack(bookG, nR, hR, hL, 1, 0);
  topL = stack(left, nL, hL, hR, -1, -yc);

  /* the case: back board, front board (in the left half), the spine piece hinged between them, and the joints */
  const rb = slab(bw, bd, bt, 2.4, 0.55); rb.translate(jR + bw / 2, 0, 0); add(bookG, rb, M.cloth, true, true);
  const lb = slab(bw, bd, bt, 2.4, 0.55); lb.translate(-(jL + bw / 2), -yc, 0); add(left, lb, M.cloth, true, true);
  const front = new THREE.PlaneGeometry(bw - 1.4, bd - 1.4); front.rotateX(Math.PI / 2);
  { const uv = front.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i)); }
  front.translate(-(jL + bw / 2), -0.06 - yc, 0); add(left, front, M.coverF, false, false);

  const backA = new THREE.PlaneGeometry(bw - 1.4, bd - 1.4); backA.rotateX(Math.PI / 2);
  { const uv = backA.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i)); }
  backA.translate(jR + bw / 2, -0.06, 0); add(bookG, backA, M.coverB, false, false);

  const spineG = new THREE.Group(), hx = jR - 4;
  spineG.position.set(hx - 1.5 * f, 0, 0); spineG.rotation.z = (1 - f) * Math.PI / 2; bookG.add(spineG);
  const sl = Math.max(0.6, shL0 + shR0 + (Sh - shL0 - shR0) * f);   // lying open it only spans the gap between the boards
  const sp = mmUV(new THREE.BoxGeometry(1.5, sl, bd), 2, 1); sp.translate(0.75, sl / 2, 0); add(spineG, sp, M.cloth, true, true);
  const sd = new THREE.PlaneGeometry(bd, sl); sd.rotateY(-Math.PI / 2); sd.translate(-0.06, sl / 2, 0); add(spineG, sd, M.coverS, false, false);
  const rj = mmUV(new THREE.BoxGeometry(jR - hx + 2.5, 1.2, bd - 1), 2, 0); rj.translate((hx - 1.5 + jR + 1) / 2, 0.6, 0); add(bookG, rj, M.cloth, true, true);
  const lj = mmUV(new THREE.BoxGeometry(6.5, 1.2, bd - 1), 2, 0); lj.translate(-jL + 2.25, 0.6 - yc, 0); add(left, lj, M.cloth, true, true);

  if (f === 0 && g > 2.4) {
    const back = new THREE.BoxGeometry(5, g - 1.6, H - 1); back.translate(0, 1.4 + (g - 1.6) / 2 - 0.3, 0); add(bookG, back, M.dark, true, false);
    for (const z of [-H / 2 + 0.4, H / 2 - 0.4]) { const hb = new THREE.CylinderGeometry(1.3, 1.3, 7, 12); hb.rotateZ(Math.PI / 2); hb.translate(0, g - 0.9, z); add(bookG, hb, M.band, false, true); }
  }

  const pR = profile(sA, hR + lt, 1, bt + hR + lt - g, lay, 0), pL = profile(sA, hL + lt, 1, bt + hL + lt - g, lay, 0);
  LC = { sA, W, H, g, ao, liftR: pR.lift, liftL: pL.lift, dR: pR.d };
  leafF.visible = leafB.visible = !!turn && f === 0;
  if (turn && f === 0) updateLeaf(turn.t);
  S.T = T; S.Sh = Sh;
}

/* a heavy sheet: it lifts from the fore-edge, stands in one broad arc and is laid down, with very little twist */
function updateLeaf(t) {
  const { sA, W, H, g, ao, liftR, liftL, dR } = LC, NS = P.NS, NZ = P.NZ;
  const pos = leafF.geometry.attributes.position.array, col = leafF.geometry.attributes.color.array;
  let o = 0;
  for (let j = 0; j <= NZ; j++) {
    const v = j / NZ;                                    // 0 at the head of the page, 1 at the foot (nearest the viewer)
    const tw = clamp(t + 0.028 * Math.sin(Math.PI * t) * (v - 0.5) * 2, 0, 1);   // the near corner leads, slightly
    const q = sstep(0.2, 0.8, tw), eT = sstep(0, 0.86, tw), eS = sstep(0.1, 1, tw);
    const c = integrate(sA, (s) => (1 - q) * liftR(s) - q * liftL(s), (u) => Math.PI * (eS + (eT - eS) * Math.pow(u, 1.3)));
    const z = -H / 2 + v * H, k = 1 - 0.75 * Math.sin(Math.PI * tw), flat = Math.pow(Math.cos(Math.PI * tw), 2);
    for (let i = 0; i <= NS; i++) {
      pos[o] = c.x[i]; pos[o + 1] = g + c.y[i] + 0.3 + flat * curl(sA[i] / W, v, 1); pos[o + 2] = z;
      col[o] = col[o + 1] = col[o + 2] = 1 - ao * k * Math.exp(-sA[i] / (dR * 1.3));
      o += 3;
    }
  }
  leafF.geometry.attributes.position.needsUpdate = true; leafF.geometry.attributes.color.needsUpdate = true;
  leafF.geometry.computeVertexNormals(); leafF.geometry.attributes.normal.needsUpdate = true;
}

/* ---------- page textures ---------- */
const cache = new Map();
let needOrder = [], busy = false;
function texOf(n) { if (n < 1 || n > S.N) return blankTex; const e = cache.get(n); return e ? e.tex : blankTex; }
function clearCache() { for (const e of cache.values()) if (e.tex !== blankTex) e.tex.dispose(); cache.clear(); }
function assignMaps() {
  const j = turn ? turn.j : null, p = S.p;
  const l = turn ? 2 * j : 2 * p, r = turn ? 2 * j + 3 : 2 * p + 1;
  M.topL.map = M.topL.emissiveMap = texOf(l); M.topR.map = M.topR.emissiveMap = texOf(r);
  if (turn) { M.leafF.map = M.leafF.emissiveMap = texOf(2 * j + 1); M.leafB.map = M.leafB.emissiveMap = texOf(2 * j + 2); }
  const c = turn ? 2 * j + 1 : 2 * p;
  needOrder = [l, r, c, c + 1, c + 2, c + 3, c - 1, c - 2, c + 4, c + 5, c - 3, c - 4].filter((n, i, a) => n >= 1 && n <= S.N && a.indexOf(n) === i);
  pump();
}
async function pump() {
  if (busy || !book) return;
  const n = needOrder.find((k) => !cache.has(k));
  if (n == null) return;
  busy = true; const gen = bookGen;
  let tex = blankTex;
  try { tex = canvasTex(await book.draw(n), true); } catch (err) { /* leave the page blank */ }
  if (gen === bookGen) {
    cache.set(n, { tex });
    if (cache.size > 18) for (const k of [...cache.keys()]) { if (cache.size <= 14) break; if (!needOrder.includes(k)) { const e = cache.get(k); if (e.tex !== blankTex) e.tex.dispose(); cache.delete(k); } }
    assignMaps(); invalidate();
  } else if (tex !== blankTex) tex.dispose();
  busy = false; pump();
}
function texSize() { const T = Math.min(2560, renderer.capabilities.maxTextureSize || 2048); return S.H >= S.W ? [Math.round(T * S.W / S.H), T] : [T, Math.round(T * S.H / S.W)]; }

/* ---------- sample book: drawn placeholder plates ---------- */
function sampleBook() {
  const INK = '#111111', COL = ['#e2401c', '#1d3fbb', '#f2c21a', '#0f6b4f', '#efc9c2', INK];
  const rng = (seed) => { let a = (seed * 2654435761) >>> 0 || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; };
  const comps = [
    (c, x, y, w, h, k, r) => { c.fillStyle = k[0]; c.fillRect(x, y, w, h); c.fillStyle = k[1]; c.beginPath(); c.arc(x + w * (0.35 + r() * 0.3), y + h * (0.35 + r() * 0.3), Math.min(w, h) * 0.3, 0, 7); c.fill(); },
    (c, x, y, w, h, k) => { c.fillStyle = k[0]; c.fillRect(x, y, w, h); c.fillStyle = k[1]; c.beginPath(); c.moveTo(x + w, y + h); c.arc(x + w, y + h, Math.min(w * 0.95, h * 0.8), Math.PI, Math.PI * 1.5); c.fill(); },
    (c, x, y, w, h, k) => { c.fillStyle = k[0]; c.fillRect(x, y, w, h * 0.36); c.fillStyle = k[1]; c.fillRect(x, y + h * 0.36, w, h * 0.3); c.fillStyle = k[2]; c.fillRect(x, y + h * 0.66, w, h * 0.34); },
    (c, x, y, w, h, k) => { c.fillStyle = k[1]; c.fillRect(x, y, w, h); c.fillStyle = k[0]; for (let i = 0; i < 7; i++) c.fillRect(x, y + h * (i / 7), w, h / 14); },
    (c, x, y, w, h, k) => { c.fillStyle = k[0]; c.fillRect(x, y, w / 2, h); c.fillStyle = k[1]; c.fillRect(x + w / 2, y, w / 2, h); c.fillStyle = k[2]; c.beginPath(); c.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.22, 0, 7); c.fill(); },
    (c, x, y, w, h, k) => { c.fillStyle = k[0]; c.fillRect(x, y, w, h); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); for (let i = 5; i > 0; i--) { c.fillStyle = i % 2 ? k[1] : k[2]; c.beginPath(); c.arc(x, y + h, w * 0.19 * i, 0, 7); c.fill(); } c.restore(); }
  ];
  return {
    name: 'Sample book', sample: true, N: 480, natural: { w: TRIM.w, h: TRIM.h },
    async draw(n) {
      const [cw, ch] = texSize(), cv = mk(cw, ch), c = cv.getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, cw, ch);
      const si = n >> 1, recto = n % 2 === 1, r = rng(si * 7 + 3), type = si % 6;
      const pick = () => { const k = COL.slice(); for (let i = k.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [k[i], k[j]] = [k[j], k[i]]; } return k; };
      const cA = comps[Math.floor(r() * comps.length)], kA = pick(), cB = comps[Math.floor(r() * comps.length)], kB = pick();
      const inset = (mT, mO, mB, mI) => recto ? [cw * mI, ch * mT, cw * (1 - mI - mO), ch * (1 - mT - mB)] : [cw * mO, ch * mT, cw * (1 - mI - mO), ch * (1 - mT - mB)];
      let folio = true;
      if (type === 1 || type === 4) { c.save(); c.translate(recto ? -cw : 0, 0); cA(c, 0, 0, cw * 2, ch, kA, r); c.restore(); folio = false; }
      else if (type === 0) { if (recto) { cB(c, 0, 0, cw, ch, kB, r); folio = false; } else cA(c, ...inset(0.16, 0.18, 0.34, 0.18), kA, r); }
      else if (type === 2) { if (recto) cB(c, ...inset(0.24, 0.14, 0.36, 0.16), kB, r); else cA(c, ...inset(0.09, 0.09, 0.15, 0.13), kA, r); }
      else if (type === 3) { if (recto) cB(c, ...inset(0.34, 0.22, 0.46, 0.22), kB, r); else { cA(c, 0, 0, cw, ch, kA, r); folio = false; } }
      else if (recto) cB(c, ...inset(0.1, 0.1, 0.16, 0.14), kB, r);
      if (folio) { c.fillStyle = '#55524a'; c.font = `500 ${Math.round(ch * 0.0125)}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`; c.textAlign = recto ? 'right' : 'left'; c.fillText(String(n), recto ? cw * 0.93 : cw * 0.07, ch * 0.965); }
      return cv;
    }
  };
}

/* ---------- a PDF as a book ---------- */
function pdfBook(doc, sizes, name) {
  const b = { name, sample: false, N: 0, natural: { w: 210, h: 297 }, map: [], spreadCv: null };
  const PT = 72 / 25.4;
  b.remap = () => {
    const map = [], wide = (s) => s[0] / s[1] > 1.05;
    /* a file of spreads usually opens with the cover laid flat, back and front: that one becomes the cover, not pages */
    const first = S.source === 'spreads' && S.first === 'cover' && sizes.length > 1 && wide(sizes[0]) ? 1 : 0;
    b.coverPage = first;
    /* a first page wider than a spread is the whole case laid flat: back, spine, front */
    b.wrap = null;
    if (first && wide(sizes[1])) { const pw = sizes[1][0] / 2, sp = sizes[0][0] - 2 * pw; if (sp > 3 * PT && sp < pw) b.wrap = { pw, sp }; }
    sizes.forEach((s, i) => {
      if (i < first) return;
      if (S.source === 'spreads' && wide(s)) { if (i === first) map.push(null); map.push({ k: i + 1, half: 0 }, { k: i + 1, half: 1 }); }
      else map.push({ k: i + 1, half: null });
    });
    b.lead = map[0] === null ? 1 : 0;   // a blank flyleaf, so the first spread opens as a spread
    b.map = map; b.N = map.length; b.spreadCv = null;
    const cp = S.crop * PT, tally = new Map();
    for (const m of map) { if (!m) continue; const s = sizes[m.k - 1]; const w = m.half == null ? s[0] - 2 * cp : s[0] / 2 - cp, h = s[1] - 2 * cp; const key = Math.round(w) + 'x' + Math.round(h); const e = tally.get(key) || { n: 0, w, h }; e.n++; tally.set(key, e); }
    const best = [...tally.values()].sort((a, c) => c.n - a.n)[0] || { w: 595, h: 842 };
    b.natural = { w: Math.max(20, best.w / PT), h: Math.max(20, best.h / PT) };
  };
  /* the front cover: the right half of the first spread */
  b.cover = async () => {
    const s = sizes[0], cp = S.crop * PT, sw = s[0] / 2 - cp, sh = s[1] - 2 * cp, sc = 1800 / sh;
    const page = await doc.getPage(1), vp = page.getViewport({ scale: sc });
    const src = mk(Math.ceil(vp.width), Math.ceil(vp.height)), x = src.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, src.width, src.height);
    await page.render({ canvasContext: x, viewport: vp }).promise;
    if (b.wrap && !cp) {
      const { pw, sp } = b.wrap, cut = (x0, w) => { const c = mk(Math.max(1, Math.round(w * sc)), src.height); c.getContext('2d').drawImage(src, -Math.round(x0 * sc), 0); return c; };
      return { front: cut(s[0] - pw, pw), spine: cut(pw, sp), back: cut(0, pw), spineMM: sp / PT };
    }
    const out = mk(Math.round(sw * sc), Math.round(sh * sc)); out.getContext('2d').drawImage(src, -Math.round((s[0] / 2) * sc), -Math.round(cp * sc));
    return { front: out, spine: null };
  };
  b.draw = async (n) => {
    const [cw, ch] = texSize(), cv = mk(cw, ch), c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, cw, ch);
    const m = b.map[n - 1]; if (!m) return cv;
    const s = sizes[m.k - 1], cp = S.crop * PT;
    const sw = m.half == null ? s[0] - 2 * cp : s[0] / 2 - cp, sh = s[1] - 2 * cp, sx = m.half === 1 ? s[0] / 2 : cp, sy = cp;
    const near = Math.abs((sw / sh) / (cw / ch) - 1) < 0.06, sc = near ? Math.max(cw / sw, ch / sh) : Math.min(cw / sw, ch / sh);
    let src = b.spreadCv && b.spreadCv.k === m.k && b.spreadCv.sc === sc ? b.spreadCv.cv : null;
    if (!src) {
      const page = await doc.getPage(m.k), vp = page.getViewport({ scale: sc });
      src = mk(Math.ceil(vp.width), Math.ceil(vp.height));
      const sctx = src.getContext('2d'); sctx.fillStyle = '#fff'; sctx.fillRect(0, 0, src.width, src.height);
      await page.render({ canvasContext: sctx, viewport: vp }).promise;
      b.spreadCv = m.half == null ? null : { k: m.k, sc, cv: src };
    }
    c.drawImage(src, sx * sc, sy * sc, sw * sc, sh * sc, (cw - sw * sc) / 2, (ch - sh * sc) / 2, sw * sc, sh * sc);
    return cv;
  };
  return b;
}

/* run the PDF reader off the main thread when the browser allows it; otherwise it falls back to the main thread */
const WORKER_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
let workerReady = null;
function pdfWorker() {
  if (workerReady) return workerReady;
  const opts = window.pdfjsLib.GlobalWorkerOptions;
  workerReady = new Promise((done) => {
    const fallback = () => { opts.workerSrc = WORKER_URL; done(); };
    try {
      const src = 'try{importScripts(' + JSON.stringify(WORKER_URL) + ');postMessage("book-worker-ok")}catch(e){postMessage("book-worker-fail")}';
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'application/javascript' })));
      const t = setTimeout(() => { w.terminate(); fallback(); }, 6000);
      w.addEventListener('message', function first(e) {
        if (e.data !== 'book-worker-ok' && e.data !== 'book-worker-fail') return;
        w.removeEventListener('message', first); clearTimeout(t);
        if (e.data === 'book-worker-ok') { opts.workerPort = w; done(); } else { w.terminate(); fallback(); }
      });
      w.addEventListener('error', () => { clearTimeout(t); w.terminate(); fallback(); });
    } catch (err) { fallback(); }
  });
  return workerReady;
}

async function openPdf(file) {
  if (!window.pdfjsLib) { note('The PDF reader did not load. Reload the page to try again.'); return; }
  if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) { note('That file is not a PDF. Export the book as a PDF and open that.'); return; }
  note('Reading ' + file.name + '…');
  try {
    await pdfWorker();
    const doc = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const sizes = [];
    for (let k = 1; k <= doc.numPages; k++) {
      const vp = (await doc.getPage(k)).getViewport({ scale: 1 }); sizes.push([vp.width, vp.height]);
      if (k % 25 === 0) note('Reading page ' + k + ' of ' + doc.numPages + '…');
    }
    S.source = 'spreads';
    S.crop = 0; $('crop').value = 0;
    let docTitle = '';
    /* a proof can carry its print spec in the PDF keywords, e.g. "book-viewer: edges=#3b2a20 gsm=150 paper=matt binding=sewn" */
    try {
      const info = (await doc.getMetadata()).info || {}; docTitle = String(info.Title || '').split(/\s+[-–—]\s+/)[0].trim();
      const kw = String(info.Keywords || ''), at = kw.indexOf('book-viewer:');
      if (at >= 0) for (const tok of kw.slice(at + 12).trim().split(/\s+/)) {
        const [k, v] = tok.split('=');
        if (k === 'edges') { if (/^#[0-9a-f]{6}$/i.test(v)) { S.edgeOn = 'colour'; S.edgeCol = v.toLowerCase(); } else S.edgeOn = 'plain'; }
        else if (k === 'gsm' && [135, 150, 170].includes(Number(v))) S.gsm = Number(v);
        else if (k === 'paper' && PAPERS[v]) S.paper = v;
        else if (k === 'binding' && (v === 'sewn' || v === 'layflat')) S.binding = v;
        else if ((k === 'stock' || k === 'paper-colour' || k === 'paper-color') && /^#[0-9a-f]{6}$/i.test(v)) S.paperCol = v.toLowerCase();
        else if (k === 'studio' && /^#[0-9a-f]{6}$/i.test(v)) { S.bg = v.toLowerCase(); applyRoom(); }
      }
    } catch (err) { /* no metadata: keep the current spec */ }
    setBook(pdfBook(doc, sizes, file.name));
    if (docTitle) { S.title = docTitle; syncUI(); }
    note('');
  } catch (err) {
    note(err && err.name === 'PasswordException' ? 'This PDF is password-protected. Remove the password and open it again.' : 'That file could not be read as a PDF. Export it again and reopen it.');
  }
}

/* cover artwork: one image or PDF page. A wide one is read as back, spine and front in a row */
async function openArt(file) {
  try {
    let src;
    if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name)) {
      await pdfWorker();
      const page = await (await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise).getPage(1);
      const v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: 2400 / Math.max(v1.width, v1.height) });
      src = mk(Math.ceil(vp.width), Math.ceil(vp.height));
      await page.render({ canvasContext: src.getContext('2d'), viewport: vp }).promise;
    } else { const bmp = await createImageBitmap(file); src = mk(bmp.width, bmp.height); src.getContext('2d').drawImage(bmp, 0, 0); }
    const bw = S.W + P.sq - 4, bd = S.H + 2 * P.sq, Sh = Math.max(S.L * S.leafT, 0.5) + 2 * P.boardT;
    const cut = (x0, x1) => { const c = mk(Math.max(1, Math.round(x1 - x0)), src.height); c.getContext('2d').drawImage(src, -Math.round(x0), 0); return c; };
    if (src.width / src.height > 1.7 * bw / bd) { const u = src.width / (2 * (bw + 7) + Sh); S.art = { front: cut(src.width - bw * u, src.width), spine: cut((bw + 7) * u, (bw + 7 + Sh) * u) }; }
    else S.art = { front: src, spine: null };
    buildCover(); syncUI(); invalidate(); note('');
  } catch (err) { note('That cover file could not be read. Use a PDF, PNG or JPEG.'); }
}

function setBook(b, keepPos) {
  book = b; bookGen++; clearCache();
  if (S.art && S.art.auto) S.art = null;
  if (b.remap) b.remap();
  S.N = b.N; S.L = Math.max(1, Math.ceil(b.N / 2));
  S.W = Math.round(b.natural.w * 10) / 10; S.H = Math.round(b.natural.h * 10) / 10;
  if (!keepPos) { S.p = b.sample ? 120 : Math.min(1, S.L); S.art = null; S.title = b.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim(); }
  S.p = clamp(S.p, 0, S.L);
  turn = null;
  if (!keepPos) { foldAnim = standAnim = null; const obj = !b.sample && !!b.coverPage; S.fold = obj ? 1 : 0; S.stand = obj ? 1 : 0; view.tween = null; view.zoom = 1; const h = obj ? HERO_STAND : HERO; view.pol = h.pol; view.az = h.az; sway.base = h.az; sway.t0 = performance.now(); sway.on = true; }
  applyPaper(); buildCover(); layoutRoom(); fit(); rebuild(); assignMaps(); syncUI(); invalidate();
  if (b.coverPage && !S.art) {
    const gen = bookGen;
    b.cover().then((a) => { if (gen !== bookGen || S.art) return; S.art = Object.assign(a, { auto: true }); buildCover(); syncUI(); invalidate(); }).catch(() => {});
  }
}

function applyPaper() {
  const pp = PAPERS[S.paper];
  S.leafT = S.gsm * pp.bulk / 1000;
  const paper = new THREE.Color(S.paperCol);
  for (const k of ['topL', 'topR', 'leafF', 'leafB']) { M[k].color.copy(paper); M[k].emissive.copy(paper); M[k].roughness = pp.rough; M[k].clearcoat = pp.coat; M[k].clearcoatRoughness = pp.cr; M[k].specularIntensity = pp.spec; }
  const edge = S.edgeOn === 'colour' ? new THREE.Color(S.edgeCol).multiplyScalar(1.25) : paper.clone().multiplyScalar(0.97);
  M.edge.color.copy(edge); M.paste.color.copy(paper).multiplyScalar(0.96);
  /* the gutter: headbands and the lining behind them take the edge and paper colours, so no foreign colour shows in the fold */
  M.band.color.copy(edge).multiplyScalar(0.9); M.dark.color.copy(paper).multiplyScalar(0.42);
  const tooth = S.paper === 'uncoated' ? 0.22 : S.paper === 'gloss' ? 0.04 : 0.06;
  for (const k of ['topL', 'topR', 'leafF', 'leafB']) { M[k].bumpScale = tooth; M[k].envMapIntensity = S.paper === 'gloss' ? (S.room === 'dark' ? 0.3 : 0.28) : 0.06; }
}

/* ---------- camera ---------- */
const isClosed = () => S.fold > 0.5;
function placeCamera(dist) {
  const d = dist || view.fitDist * view.zoom, sp = Math.sin(view.pol);
  cam.position.set(target.x + d * sp * Math.sin(view.az), target.y + d * Math.cos(view.pol), target.z + d * sp * Math.cos(view.az));
  cam.lookAt(target); cam.updateMatrixWorld();
}
/* the floating controls take room: the inspector on the right, the pills along the top and bottom */
function insets() {
  const bare = document.body.classList.contains('bare');
  return { panel: ((!bare && S.panel) || coloShown()) && stage.clientWidth >= 900 ? 328 : 0, bars: bare ? 0 : 60 };
}
/* shift the picture sideways, without changing the perspective, so the book sits in the space the inspector leaves */
function applyOff() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (view.off > 0.5) cam.setViewOffset(w, h, view.off, 0, w, h); else if (cam.view && cam.view.enabled) cam.clearViewOffset();
}
/* distance and aim point that frame the book, open (with room for a page standing mid-turn) or closed */
function computeFit(pol, az, closed, stand) {
  if (cam.view && cam.view.enabled) cam.clearViewOffset();
  const ins = insets(), sw = Math.max(50, stage.clientWidth), sh = Math.max(50, stage.clientHeight);
  const keep = [view.pol, view.az, target.x, target.y, target.z];
  const T = Math.max(S.L * S.leafT, 0.5), Sh = T + 2 * P.boardT, pts = [], v = new THREE.Vector3();
  view.pol = pol; view.az = az;
  if (stand) {
    const bd = S.H + 2 * P.sq;
    target.set((S.W + P.sq) / 2, bd / 2, Sh / 2);
    for (const x of [-3, S.W + P.sq]) for (const y of [0, bd]) for (const z of [0, Sh]) pts.push(new THREE.Vector3(x, y, z));
  } else if (closed) {
    target.set((S.W + P.sq) / 2, Sh / 2, 0);
    for (const x of [-3, S.W + P.sq]) for (const z of [-S.H / 2 - P.sq, S.H / 2 + P.sq]) for (const y of [0, Sh]) pts.push(new THREE.Vector3(x, y, z));
  } else {
    target.set(0, 8, 0);
    const ex = S.W + P.sq + T / 2 + 6, ez = S.H / 2 + P.sq + 4;
    for (const x of [-ex, ex]) for (const z of [-ez, ez]) for (const y of [0, P.boardT + T / 2 + 6]) pts.push(new THREE.Vector3(x, y, z));
  }
  const lim = stand ? 0.66 : closed ? 0.72 : 0.97, limX = Math.max(0.3, lim - ins.panel / sw), limY = Math.max(0.3, Math.min(lim, 1 - 2 * ins.bars / sh));
  const search = () => {
    let lo = 150, hi = 30000;
    for (let it = 0; it < 22; it++) {
      const mid = (lo + hi) / 2; placeCamera(mid);
      if (pts.every((p) => { v.copy(p).project(cam); return Math.abs(v.x) < limX && Math.abs(v.y) < limY; })) hi = mid; else lo = mid;
    }
    return hi;
  };
  let dist = search();
  if (!closed && !stand) for (let pass = 0; pass < 3; pass++) {
    placeCamera(dist); let y0 = 9, y1 = -9;
    for (const p of pts) { v.copy(p).project(cam); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    target.z -= ((y0 + y1) / 2) * dist * Math.tan(rad(cam.fov / 2)) / Math.max(0.35, Math.cos(pol));
    dist = search();
  }
  const out = { dist, tx: target.x, ty: target.y, tz: target.z, off: ins.panel / 2 };
  view.pol = keep[0]; view.az = keep[1]; target.set(keep[2], keep[3], keep[4]);
  applyOff();
  return out;
}
function fit() {
  cam.updateProjectionMatrix();
  const w = view.tween, f = computeFit(w ? w.p1 : view.pol, w ? w.a1 : view.az, w ? w.closed : isClosed(), w ? w.stand : isStanding());
  if (w) Object.assign(w, { d1: f.dist, x1: f.tx, y1: f.ty, z1: f.tz, o1: f.off }); else { view.fitDist = f.dist; view.home.set(f.tx, f.ty, f.tz); if (view.zoom >= 0.999) target.copy(view.home); view.off = f.off; }
  applyOff(); placeCamera();
}
function resize() {
  const w = Math.max(50, stage.clientWidth), h = Math.max(50, stage.clientHeight);
  renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); fit(); invalidate();
}
function setView(pol, az, closed, dur, zoom, stand) {
  if (stand == null) stand = isStanding();
  const f = computeFit(pol, az, closed, stand);
  let a0 = view.az; if (!closed) { a0 = ((a0 + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; }
  view.tween = { closed, stand, p0: view.pol, a0, z0: view.zoom, zm1: zoom || 1, o0: view.off, o1: f.off, d0: view.fitDist, x0: target.x, y0: target.y, zz0: target.z, p1: pol, a1: az, d1: f.dist, x1: f.tx, y1: f.ty, z1: f.tz, t0: performance.now(), dur: reduceMotion ? 1 : (dur || 700) };
  $('viewAngled').setAttribute('aria-pressed', String(pol > 0.6)); $('viewOver').setAttribute('aria-pressed', String(pol < 0.1));
  invalidate();
}
/* re-frame after the controls appear or go, keeping the angle and zoom the person chose */
const reframe = () => setView(view.pol, view.az, isClosed(), 380, view.zoom);
const resetView = () => { const h = isStanding() ? HERO_STAND : isClosed() ? HERO_CLOSED : HERO; sway.base = h.az; sway.t0 = performance.now(); setView(h.pol, h.az, isClosed()); };
const ZMIN = 0.15, ZMAX = 2.4;   // up to about 6.5 times closer than the fitted view
const isZoomed = () => view.zoom < 0.9 && !isStanding();
const zPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), zA = new THREE.Vector3(), zB = new THREE.Vector3();
function groundAt(cx, cy, out) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  placeCamera(); ray.setFromCamera(ndc, cam); zPlane.constant = -target.y;
  return ray.ray.intersectPlane(zPlane, out);
}
/* keep the aim point over the book, so a zoomed view can't drift off onto the desk */
function clampTarget() {
  const ex = S.W + P.sq, ez = S.H / 2 + P.sq;
  if (isClosed()) { target.x = clamp(target.x, 0, ex); target.z = clamp(target.z, -ez, ez); }
  else { target.x = clamp(target.x, -ex, ex); target.z = clamp(target.z, -ez, ez); }
}
/* zoom by k (below 1 is closer), keeping the spot under (cx, cy) where it is on screen; zooming back out drifts home */
function zoomBy(k, cx, cy) {
  view.tween = null;
  const z0 = view.zoom, z1 = clamp(z0 * k, ZMIN, ZMAX);
  if (cx == null) { const r = canvas.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
  if (isStanding()) { view.zoom = z1; invalidate(); return; }
  const a = groundAt(cx, cy, zA); view.zoom = z1; const b = a && groundAt(cx, cy, zB);
  if (a && b) { target.x += a.x - b.x; target.z += a.z - b.z; }
  if (z1 > z0) { const t = z1 >= 1 ? 1 : clamp((z1 - z0) / (1 - z0), 0, 1); target.lerp(view.home, t); }
  clampTarget(); placeCamera(); syncHint(); invalidate();
}

/* ---------- quality: step down on slower graphics so page turns stay smooth ---------- */
let quality = 0, slowFrames = 0, lastFrame = 0, sharpT = 0;
function setQuality(q) {
  quality = q;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 0 ? 2 : q === 1 ? 1.5 : 1.25));
  const n = q < 2 ? 7 : 3;
  for (const grp of [keys, suns]) grp.forEach((l, i) => { l.userData.on = n === 7 || i % 2 === 1; l.intensity = l.userData.base * 7 / n; });
  applyRoom(); resize();
}

/* ---------- render loop (on demand) ---------- */
let raf = 0, foldAnim = null, standAnim = null;
/* standing, the book turns a few degrees either way, slowly, so its thickness reads */
const sway = { on: true, base: HERO_STAND.az, t0: 0, amp: 0.13, timer: 0 };
function pauseSway() { sway.on = false; clearTimeout(sway.timer); sway.timer = setTimeout(() => { sway.base = view.az; sway.t0 = performance.now(); sway.on = true; invalidate(); }, 4500); }
/* the pose: lying on the desk (0) or stood on its tail edge, front cover to the camera (1) */
function applyStand() {
  const th = S.stand * Math.PI / 2, bd = S.H + 2 * P.sq, Sh = Math.max(S.L * S.leafT, 0.5) + 2 * P.boardT, k = S.stand;
  bookG.rotation.x = th; bookG.position.y = (bd / 2) * Math.sin(th);
  face.position.set(-S.W * 1.6, bd * 1.5, S.W * 4.2); face.target.position.set(S.W / 2, bd / 2, 0); face.intensity = k * (S.room === 'dark' ? 1.5 : 0.5);
  const ex = S.W + P.sq + 30, ez = S.H / 2 + P.sq;
  blob.scale.set((2 * ex + 170) * (1 - k) + (S.W + 110) * k, (2 * ez + 170) * (1 - k) + (Sh + 110) * k, 1);
  blob.position.set(k * (S.W + P.sq) / 2, 0.15, k * Sh / 2);
}
function invalidate() { if (!raf) raf = requestAnimationFrame(frame); }
const ease = (k) => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
/* a heavy page: a slow lift, a steady carry, and a soft landing on the air under it */
const weighted = (k) => { const e = k * k * (3 - 2 * k); return e * e * (3 - 2 * e) * 0.35 + e * 0.65; };
function frame(now) {
  raf = 0; let again = false;
  if (turn && turn.anim) {
    const k = clamp((now - turn.t0) / turn.dur, 0, 1);
    turn.t = turn.from + (turn.to - turn.from) * (turn.settle ? 1 - Math.pow(1 - k, 3) : weighted(k));
    if (k >= 1) endTurn(); else { updateLeaf(turn.t); again = true; }
  }
  if (foldAnim) {
    const k = clamp((now - foldAnim.t0) / foldAnim.dur, 0, 1);
    S.fold = foldAnim.from + (foldAnim.to - foldAnim.from) * ease(k);
    let then = null;
    if (k >= 1) { S.fold = foldAnim.to; then = foldAnim.then; foldAnim = null; syncUI(); } else again = true;
    rebuild(); assignMaps();
    if (then) then();
  }
  if (standAnim) {
    const k = clamp((now - standAnim.t0) / standAnim.dur, 0, 1);
    S.stand = standAnim.from + (standAnim.to - standAnim.from) * ease(k); applyStand();
    if (k >= 1) { S.stand = standAnim.to; const then = standAnim.then; standAnim = null; applyStand(); syncUI(); if (then) then(); } else again = true;
  }
  if (view.tween) {
    const w = view.tween, k = clamp((now - w.t0) / w.dur, 0, 1), e = ease(k), mix = (a, b) => a + (b - a) * e;
    view.pol = mix(w.p0, w.p1); view.az = mix(w.a0, w.a1); view.zoom = mix(w.z0, w.zm1); view.fitDist = mix(w.d0, w.d1); view.off = mix(w.o0, w.o1); applyOff();
    target.set(mix(w.x0, w.x1), mix(w.y0, w.y1), mix(w.zz0, w.z1));
    if (k >= 1) { view.tween = null; view.home.set(w.x1, w.y1, w.z1); syncHint(); } else again = true;
  }
  if (isStanding() && !standAnim && !foldAnim && !view.tween && sway.on && !reduceMotion && !drag) { view.az = sway.base + sway.amp * Math.sin((now - sway.t0) / 3400); again = true; }
  placeCamera(); renderer.render(scene, cam);
  if (again) {
    if (lastFrame) { slowFrames = now - lastFrame > 36 ? slowFrames + 1 : Math.max(0, slowFrames - 1); if (slowFrames > 8 && quality < 2) { slowFrames = 0; setQuality(quality + 1); } }
    lastFrame = now; invalidate();
  } else { lastFrame = 0; if (quality > 0 && !drag) { clearTimeout(sharpT); sharpT = setTimeout(() => { if (!raf && !drag) { slowFrames = 0; setQuality(0); } }, 350); } }
}

/* ---------- turning, and closing the book ---------- */
function beginTurn(dir, byHand, quick) {
  if (S.fold > 0 || foldAnim) return false;
  if (turn) { if (!byHand && turn.anim) queued = clamp(queued + dir, -6, 6); return false; }
  if ((dir > 0 && S.p >= S.L) || (dir < 0 && S.p <= 0)) { queued = 0; return false; }
  const j = dir > 0 ? S.p : S.p - 1, from = dir > 0 ? 0 : 1;
  turn = { j, t: from, from, to: 1 - from, t0: performance.now(), dur: reduceMotion ? 1 : (quick ? 1050 : 1900), anim: !byHand, settle: false };
  rebuild(); assignMaps(); invalidate();
  return true;
}
function endTurn() {
  S.p = turn.to === 1 ? turn.j + 1 : turn.j; turn = null;
  if (queued) { const dir = Math.sign(queued); queued -= dir; syncUI(); if (beginTurn(dir, false, true)) return; }
  rebuild(); assignMaps(); syncUI();
}
function jump(p) { if (S.fold > 0 || foldAnim) return; queued = 0; if (turn) endTurn(); S.p = clamp(Math.round(p), 0, S.L); rebuild(); assignMaps(); syncUI(); invalidate(); }
function setClosed(closed, then) {
  if (foldAnim || standAnim) return;
  if (!closed && S.stand > 0) { setStand(false, () => setClosed(false, then)); return; }   // laid down first, then opened
  if (closed === isClosed()) { if (then) then(); return; }
  queued = 0; if (turn) endTurn();
  foldAnim = { from: S.fold, to: closed ? 1 : 0, t0: performance.now(), dur: reduceMotion ? 1 : 2100, then };
  const h = closed ? HERO_CLOSED : HERO; setView(h.pol, h.az, closed, reduceMotion ? 1 : 2100);
  $('btnClose').textContent = closed ? 'Open book' : 'Close book';
  invalidate();
}

function setStand(on, then) {
  if (foldAnim || standAnim) return;
  if (on && !isClosed()) { setClosed(true, () => setStand(true, then)); return; }
  if (on === isStanding()) { if (then) then(); return; }
  const dur = reduceMotion ? 1 : 1700;
  standAnim = { from: S.stand, to: on ? 1 : 0, t0: performance.now(), dur, then };
  const h = on ? HERO_STAND : HERO_CLOSED; sway.base = h.az; sway.on = false; clearTimeout(sway.timer);
  sway.timer = setTimeout(() => { sway.t0 = performance.now(); sway.on = true; invalidate(); }, dur + 300);
  setView(h.pol, h.az, true, dur, 1, on);
  invalidate();
}

/* ---------- pointer: click or drag a page to turn, drag elsewhere to look around, pinch or scroll to zoom ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function castAt(e, objs, deep) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, cam);
  return ray.intersectObjects(objs, !!deep);
}
function hitSide(e) {
  if (S.fold > 0) return 0;
  const hits = castAt(e, [topL, topR].filter(Boolean));
  return hits.length ? (hits[0].object === topR ? 1 : -1) : 0;
}
const hitBook = (e) => castAt(e, [bookG], true).length > 0;
function spreadPx() {
  const a = new THREE.Vector3(-S.W, 10, 0).project(cam), b = new THREE.Vector3(S.W, 10, 0).project(cam);
  return Math.max(60, Math.abs(b.x - a.x) * canvas.clientWidth / 2);
}
let drag = null; const touches = new Map(); let pinch = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); drag = null; return; } }
  if (e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId); pauseSway();
  if (isZoomed() && !e.shiftKey) { const g = groundAt(e.clientX, e.clientY, new THREE.Vector3()); if (g) { drag = { pan: true, x: e.clientX, y: e.clientY, g, moved: false }; view.tween = null; return; } }
  drag = { x: e.clientX, y: e.clientY, side: turn || foldAnim ? 0 : hitSide(e), onBook: isClosed() && hitBook(e), moved: false, az: view.az, pol: view.pol, hand: false };
});
canvas.addEventListener('pointermove', (e) => {
  if (touches.has(e.pointerId)) {
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2 && pinch) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoomBy(pinch / d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; return; }
  }
  if (!drag) { canvas.classList.toggle('page', !isZoomed() && !turn && (hitSide(e) !== 0 || (isClosed() && hitBook(e)))); wake(); return; }
  if (drag.pan) {
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 3) { drag.moved = true; canvas.classList.add('panning'); }
    const p = drag.moved && groundAt(e.clientX, e.clientY, zB);
    if (p) { target.x += drag.g.x - p.x; target.z += drag.g.z - p.z; clampTarget(); invalidate(); }
    return;
  }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) > 5) drag.moved = true;
  if (!drag.moved) return;
  if (drag.side) {
    if (!drag.hand) { if (!beginTurn(drag.side, true)) { drag.side = 0; return; } drag.hand = true; }
    const f = clamp(Math.abs(dx) / spreadPx() * 1.15, 0, 1) * (Math.sign(dx) === -drag.side ? 1 : 0);
    turn.t = drag.side > 0 ? f : 1 - f; updateLeaf(turn.t); invalidate();
  } else {
    view.tween = null;
    const free = isClosed();
    view.az = free ? drag.az - dx * 0.006 : clamp(drag.az - dx * 0.005, -1.15, 1.15);
    view.pol = clamp(drag.pol - dy * 0.005, 0.02, free ? 1.54 : 1.25);
    $('viewAngled').setAttribute('aria-pressed', 'false'); $('viewOver').setAttribute('aria-pressed', 'false');
    invalidate();
  }
});
const release = (e) => {
  touches.delete(e.pointerId); if (touches.size < 2) pinch = 0;
  if (!drag) return;
  const d = drag; drag = null;
  if (d.pan) { canvas.classList.remove('panning'); return; }
  if (d.hand && turn) {
    const to = turn.t > 0.45 === (d.side > 0) ? (d.side > 0 ? 1 : 0) : (d.side > 0 ? 0 : 1);
    Object.assign(turn, { from: turn.t, to, t0: performance.now(), dur: reduceMotion ? 1 : 260 + 760 * Math.abs(to - turn.t), anim: true, settle: true });
    invalidate();
  } else if (!d.moved && e.type === 'pointerup') { if (d.side) beginTurn(d.side, false); else if (d.onBook) setClosed(false); }
};
canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); pauseSway(); zoomBy(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX, e.clientY); }, { passive: false });  // a trackpad pinch arrives as ctrl + wheel
canvas.addEventListener('dblclick', (e) => { if (isZoomed() || (!hitSide(e) && !(isClosed() && hitBook(e)))) resetView(); });

/* ---------- interface ---------- */
function syncUI() {
  const p = S.p, lead = book.lead || 0, N = S.N - lead, l = 2 * p - lead, r = 2 * p + 1 - lead, closed = isClosed();
  const lOk = l >= 1 && l <= N, rOk = r >= 1 && r <= N;
  const lab = closed ? 'Closed' : lOk && rOk ? 'pp. ' + l + '–' + r : lOk ? 'p. ' + l : rOk ? 'p. ' + r : 'Flyleaf';
  $('posLab').innerHTML = ''; $('posLab').append(lab + ' ', Object.assign(document.createElement('span'), { textContent: (closed ? '· ' : 'of ') + N + (closed ? ' pp' : '') }));
  const sc = $('scrub'); sc.max = S.L; sc.value = p; sc.disabled = closed;
  $('prev').disabled = closed || p <= 0; $('next').disabled = closed || p >= S.L;
  $('btnClose').textContent = closed ? 'Open book' : 'Close book';
  const tw = Math.round(S.W), th = Math.round(S.H), T = S.L * S.leafT;
  $('docName').textContent = book.name;
  $('docMeta').textContent = (book.sample ? 'Placeholder plates · ' : '') + N + ' pp · ' + tw + ' × ' + th + ' mm';
  $('rTrim').textContent = tw + ' × ' + th + ' mm'; $('rExtent').textContent = N + ' pp';
  $('rBlock').textContent = T.toFixed(T < 10 ? 1 : 0) + ' mm';
  $('rSpine').textContent = (T + 2 * P.boardT).toFixed(0) + ' mm';
  const spineNow = T + 2 * P.boardT, artSp = S.art && S.art.spineMM, off = artSp && Math.abs(artSp - spineNow) > 2;
  $('rArtK').hidden = $('rArt').hidden = !artSp;
  $('rArt').textContent = artSp ? artSp.toFixed(0) + ' mm' + (off ? (artSp > spineNow ? ' · too wide' : ' · too narrow') : ' · fits') : '';
  /* weight: the sheets, two 3 mm greyboards at about 1.9 kg a square metre, and the covering */
  const kg = (S.L * S.W * S.H * 1e-6 * S.gsm + 2 * (S.W + P.sq) * (S.H + 2 * P.sq) * 1e-6 * 1900 + 70) / 1000;
  $('rWeight').textContent = (kg < 1 ? Math.round(kg * 100) * 10 + ' g' : kg.toFixed(1) + ' kg');
  const paperName = { matt: 'matt coated', gloss: 'gloss coated', uncoated: 'uncoated' }[S.paper];
  const co = { cTitle: S.title || book.name, cTrim: tw + ' × ' + th + ' mm', cExtent: N + ' pp', cSpine: spineNow.toFixed(0) + ' mm' + (off ? ' (artwork ' + artSp.toFixed(0) + ')' : ''), cWeight: $('rWeight').textContent,
    cPaper: S.gsm + ' gsm ' + paperName, cBinding: S.binding === 'layflat' ? 'Layflat' : 'Section-sewn', cEdges: S.edgeOn === 'colour' ? 'Sprayed ' + S.edgeCol.toUpperCase() : 'Plain',
    cCover: S.art && S.art.back ? 'Printed case, full wrap' : S.art ? 'Printed front' : 'Cloth, foil title' };
  for (const k in co) $(k).textContent = co[k];
  $('colo').hidden = !coloShown();
  $('viewStand').setAttribute('aria-pressed', String(isStanding()));
  if (document.activeElement !== $('edgeCol')) $('edgeCol').value = S.edgeCol;
  $('srcGrp').hidden = !!book.sample; $('firstRow').hidden = S.source !== 'spreads'; $('artOff').hidden = !S.art;
  if (document.activeElement !== $('coverTitle')) $('coverTitle').value = S.title;
  for (const seg of document.querySelectorAll('.seg')) for (const b of seg.querySelectorAll('button')) b.setAttribute('aria-pressed', String(String(S[seg.dataset.key]) === b.dataset.v));
  $('btnSpec').setAttribute('aria-pressed', String(S.panel)); $('spec').hidden = !S.panel;
  document.body.classList.toggle('has-panel', S.panel);
  syncHint();
}
function syncHint() {
  const closed = isClosed();
  $('hint').textContent = isZoomed() ? 'drag to move around · scroll or pinch to zoom · ← → turn the page · 0 or double-click to fit the book'
    : isStanding() ? '→ or click the book to open it · drag to turn it round · scroll to zoom · O lays it down' : closed ? '→ or click to open · drag to turn the book round · scroll to zoom in where you point' : '← → turn the page · C close the book · scroll or pinch to zoom in where you point · drag to look around';
  canvas.classList.toggle('pan', isZoomed());
}
/* settings that change the block's thickness also change the spine, so the cover is redrawn with them */
const coloShown = () => isStanding() && !standAnim && !(S.panel && !document.body.classList.contains('bare'));
function respec() { applyPaper(); if (turn) endTurn(); buildCover(); fit(); rebuild(); assignMaps(); syncUI(); invalidate(); }
for (const seg of document.querySelectorAll('.seg')) seg.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const key = seg.dataset.key; S[key] = key === 'gsm' ? Number(b.dataset.v) : b.dataset.v;
  if (key === 'bg') { $('bgCustom').value = S.bg; applyRoom(); syncUI(); return; }
  if (key === 'paperCol') $('paperCustom').value = S.paperCol;
  if (key === 'source' || key === 'first') { setBook(book, true); return; }
  respec();
});
/* the starting spec: section-sewn, 150 gsm matt coated, on the fixed 25 x 34 cm trim */
$('preset').addEventListener('click', () => { S.binding = 'sewn'; S.paper = 'matt'; S.gsm = 150; S.paperCol = '#ffffff'; $('paperCustom').value = '#ffffff'; respec(); });
$('crop').addEventListener('change', (e) => { S.crop = clamp(Number(e.target.value) || 0, 0, 30); e.target.value = S.crop; if (book && book.remap) setBook(book, true); });
$('coverTitle').addEventListener('input', (e) => { S.title = e.target.value; buildCover(); invalidate(); });
$('artOff').addEventListener('click', () => { S.art = null; buildCover(); syncUI(); invalidate(); });
$('artFile').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) openArt(f); e.target.value = ''; });
$('prev').addEventListener('click', () => beginTurn(-1));
$('next').addEventListener('click', () => beginTurn(1));
$('scrub').addEventListener('input', (e) => jump(Number(e.target.value)));
$('btnClose').addEventListener('click', () => setClosed(!isClosed()));
$('roomDark').addEventListener('click', () => { S.room = 'dark'; applyRoom(); });
$('roomLight').addEventListener('click', () => { S.room = 'light'; applyRoom(); });
$('viewAngled').addEventListener('click', () => setView(rad(48), isClosed() ? HERO_CLOSED.az : 0, isClosed()));
$('viewOver').addEventListener('click', () => setView(0.02, 0, isClosed()));
$('viewStand').addEventListener('click', () => setStand(!isStanding()));
$('cOpen').addEventListener('click', () => setClosed(false));
$('edgeCol').addEventListener('input', (e) => { S.edgeCol = e.target.value; S.edgeOn = 'colour'; respec(); });
$('bgCustom').addEventListener('input', (e) => { S.bg = e.target.value; applyRoom(); syncUI(); });
$('paperCustom').addEventListener('input', (e) => { S.paperCol = e.target.value; respec(); });
$('btnSpec').addEventListener('click', () => { S.panel = !S.panel; syncUI(); reframe(); });
if (window.innerWidth < 720) S.panel = false;
$('btnBare').addEventListener('click', () => { document.body.classList.add('bare'); wake(); $('btnShow').focus(); syncUI(); reframe(); });
$('btnShow').addEventListener('click', () => { document.body.classList.remove('bare'); $('btnBare').focus(); syncUI(); reframe(); });
let wakeT = 0;
function wake() {
  if (!document.body.classList.contains('bare')) return;
  for (const id of ['btnShow', 'hint']) $(id).classList.add('awake');
  clearTimeout(wakeT); wakeT = setTimeout(() => { for (const id of ['btnShow', 'hint']) $(id).classList.remove('awake'); }, 3600);
}
$('pdfFile').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) openPdf(f); e.target.value = ''; });
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key, closed = isClosed();
  if (k === 'ArrowRight') { if (closed) setClosed(false); else beginTurn(1); }
  else if (k === 'ArrowLeft') { if (!closed) { if (S.p <= 0 && !turn) setClosed(true); else beginTurn(-1); } }
  else if (k === 'c' || k === 'C') setClosed(!closed);
  else if (k === 'o' || k === 'O') setStand(!isStanding());
  else if (k === '+' || k === '=') zoomBy(0.85);
  else if (k === '-' || k === '_') zoomBy(1 / 0.85);
  else if (k === '0') resetView();
  else if (k === 'Home') jump(0); else if (k === 'End') jump(S.L);
  else if (k === 'Escape') { document.body.classList.toggle('bare'); wake(); syncUI(); reframe(); }
  else return;
  e.preventDefault();
});
let overN = 0;
stage.addEventListener('dragenter', (e) => { e.preventDefault(); overN++; stage.classList.add('over'); });
stage.addEventListener('dragover', (e) => e.preventDefault());
stage.addEventListener('dragleave', () => { if (--overN <= 0) { overN = 0; stage.classList.remove('over'); } });
stage.addEventListener('drop', (e) => { e.preventDefault(); overN = 0; stage.classList.remove('over'); const f = e.dataTransfer && e.dataTransfer.files[0]; if (f) openPdf(f); });

/* ---------- start ---------- */
new ResizeObserver(resize).observe(stage);
{ const w = Math.max(50, stage.clientWidth), h = Math.max(50, stage.clientHeight); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
{ const n = 128, cv = mk(n, n), c = cv.getContext('2d'), im = c.createImageData(n, n), r = lcg(19);
  for (let i = 0; i < n * n; i++) { const b = Math.round(r() * 255); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255; }
  c.putImageData(im, 0, 0); $('film').style.setProperty('--grain', 'url(' + cv.toDataURL('image/png') + ')'); }
applyRoom();
setBook(sampleBook());
wake();
/* a proof served beside the page (book.pdf), or named in ?pdf=, opens by itself */
(async () => {
  const u = new URLSearchParams(location.search).get('pdf') || 'book.pdf';
  try { const r = await fetch(u); if (!r.ok || !/pdf/i.test(r.headers.get('content-type') || '')) return; openPdf(new File([await r.blob()], decodeURIComponent(u.split('/').pop().split('?')[0]), { type: 'application/pdf' })); } catch (err) { /* none there */ }
})();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { buildCover(); if (book && book.sample) { clearCache(); assignMaps(); } invalidate(); });

/* hooks for checking a still frame */
window.bookDebug = {
  S, room: (r) => { S.room = r; applyRoom(); }, cam: (pol, az, zoom, refit) => { sway.on = false; clearTimeout(sway.timer); view.tween = null; view.pol = pol; view.az = az || 0; view.zoom = zoom || 1; if (refit !== false) fit(); invalidate(); },
  quality: () => quality, fold: (f) => { foldAnim = null; S.fold = f; rebuild(); assignMaps(); fit(); syncUI(); invalidate(); }, close: setClosed, stand: setStand, pose: (f, st) => { foldAnim = standAnim = null; S.fold = f; S.stand = st; sway.on = false; rebuild(); assignMaps(); applyStand(); fit(); syncUI(); invalidate(); },
  zoom: zoomBy, view, glow: (v) => { for (const k of ['topL', 'topR', 'leafF', 'leafB']) M[k].emissiveIntensity = v; invalidate(); }, freeze: (t) => { if (!turn) beginTurn(1, true); turn.t = t; updateLeaf(t); invalidate(); }, jump, set: (k, v) => { S[k] = v; respec(); }
};
})();
