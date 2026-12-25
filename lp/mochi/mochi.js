// ひとめのキャラクター「もち」を3Dで組み立てる部品。
// アプリの characters.js と同じ決まり：重さ=体の形と色 / 向き=目線 / 波=輪郭 / 一歩=頭の上（芽と星 or 毛布の帽子）
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const TYPES = {
  LISA: '職人', LISR: '読書家', LIWA: '発明家', LIWR: '夢想家',
  LOSA: '旅人', LOSR: '観察者', LOWA: '挑戦者', LOWR: '社交家',
  HISA: '探求者', HISR: '哲学者', HIWA: '開拓者', HIWR: '詩人',
  HOSA: '戦略家', HOSR: '灯台守', HOWA: '革命家', HOWR: '放浪者',
};
export const GROUPS = { LI: 'ひだまり', LO: 'そよかぜ', HI: 'つきよ', HO: 'あまぐも' };
const HUES = {
  LISA: 32, LISR: 40, LIWA: 22, LIWR: 48, LOSA: 14, LOSR: 52, LOWA: 8, LOWR: 58,
  HISA: 218, HISR: 205, HIWA: 228, HIWR: 240, HOSA: 252, HOSR: 196, HOWA: 265, HOWR: 232,
};
const { lerp } = THREE.MathUtils;
const hsl = (h, s, l) => new THREE.Color().setStyle(`hsl(${h}, ${s}%, ${l}%)`);

export const shapeOf = (code) => ({
  heavy: code[0] === 'H' ? 1 : 0, out: code[1] === 'O' ? 1 : 0,
  wave: code[2] === 'W' ? 1 : 0, step: code[3] === 'A' ? 1 : 0,
});
export const colorOf = (code) => (code[0] === 'H' ? hsl(HUES[code], 34, 70) : hsl(HUES[code], 66, 72));

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...o });
const mesh = (g, m, cast = true) => { const x = new THREE.Mesh(g, m); x.castShadow = cast; x.receiveShadow = true; return x; };

let leafGeo;
export function makeSprout(color = '#7fb88b', stem = '#6aa277') {
  if (!leafGeo) {
    leafGeo = new THREE.SphereGeometry(1, 28, 18);
    const p = leafGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = (x + 1) / 2;
      p.setXYZ(i, u * .46, y * .035 + .2 * u * (1.25 - u) + Math.abs(z) * .05, z * .2 * (1.12 - u * .5));
    }
    leafGeo.computeVertexNormals();
  }
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([[0, -.06, 0], [.012, .1, 0], [0, .27, 0]].map((v) => new THREE.Vector3(...v)));
  g.add(mesh(new THREE.TubeGeometry(curve, 12, .026, 10), std(stem)));
  const m = std(color, { roughness: .5 });
  [[0, 1], [Math.PI, .86]].forEach(([r, s]) => {
    const l = mesh(leafGeo, m); l.position.y = .25; l.rotation.y = r + .15; l.scale.setScalar(s); g.add(l);
  });
  return g;
}

export function starGeometry(r = .13, depth = .035) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? r * .52 : r;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 5 });
  g.center(); return g;
}

function capGeometry() {
  const c = new THREE.CatmullRomCurve3([[0, -.04, 0], [0, .2, 0], [.1, .4, 0], [.36, .46, 0], [.6, .3, 0]].map((v) => new THREE.Vector3(...v)));
  const N = 40, M = 36, pos = [], idx = [], fr = c.computeFrenetFrames(N);
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = c.getPointAt(t), r = .53 * Math.pow(1 - t, .8) + .05;
    for (let j = 0; j < M; j++) {
      const a = j / M * Math.PI * 2, rr = r * (1 + .035 * Math.sin(a * 6 + t * 5) * (1 - t));
      const v = p.clone().addScaledVector(fr.normals[i], Math.cos(a) * rr).addScaledVector(fr.binormals[i], Math.sin(a) * rr);
      pos.push(v.x, v.y, v.z);
      if (i < N) { const A = i * M + j, B = i * M + (j + 1) % M; idx.push(A, B, A + M, B, B + M, A + M); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export class Mochi extends THREE.Group {
  constructor(code = 'LISA', { detail = 30, live = true } = {}) {
    super();
    this.live = live; this.t = Math.random() * 9; this.dents = []; this.squash = 0; this.vel = 0; this.blink = 2; this.pull = { x: 0, y: 0, z: 1, a: 0, v: 0, on: 0, r: 1 };
    this.look = new THREE.Vector2(); this.sprouts = [];
    const ico = new THREE.IcosahedronGeometry(1, detail); ico.deleteAttribute('uv'); ico.deleteAttribute('normal');
    this.geo = mergeVertices(ico, 1e-4);
    this.dirs = this.geo.attributes.position.array.slice();
    this.geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.dirs.length), 3));
    this.inner = new THREE.Group(); this.add(this.inner);
    this.mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .62, sheen: .5, sheenRoughness: .5, sheenColor: new THREE.Color('#fff1de'), clearcoat: .12, clearcoatRoughness: .55 });
    this.body = mesh(this.geo, this.mat); this.inner.add(this.body);

    const white = std('#f8f3ea', { roughness: .35 }), dark = std('#2a2623', { roughness: .22 }), ball = new THREE.SphereGeometry(1, 28, 20);
    this.lidMat = std('#fff', { roughness: .62 });
    const lidGeo = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * .45);
    this.eyes = [-1, 1].map((s) => {
      const g = new THREE.Group(); g.s = s;
      const w = mesh(ball, white, false); w.scale.set(.135, .152, .05);
      const pu = new THREE.Group(); const b = mesh(ball, dark, false); b.scale.set(.074, .08, .03);
      const hi = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: '#fff' })); hi.scale.setScalar(.02); hi.position.set(.026, .032, .026);
      pu.add(b, hi);
      const lid = mesh(lidGeo, this.lidMat, false); lid.scale.set(.152, .165, .085);
      g.add(w, pu, lid); g.pu = pu; g.lid = lid; this.inner.add(g); return g;
    });
    this.mouth = mesh(new THREE.BufferGeometry(), dark, false); this.inner.add(this.mouth);
    this.ends = [0, 1].map(() => { const m = mesh(ball, dark, false); m.scale.setScalar(.017); this.inner.add(m); return m; });

    this.sprout = makeSprout(); this.sprout.scale.setScalar(1.15); this.inner.add(this.sprout);
    this.star = mesh(starGeometry(), std('#efbf55', { roughness: .4 })); this.add(this.star);
    this.hatMat = std('#999', { roughness: .85, side: THREE.DoubleSide });
    this.hat = new THREE.Group();
    const fluff = std('#f3ecdf', { roughness: .95 });
    const brim = mesh(new THREE.TorusGeometry(.55, .085, 16, 48), fluff); brim.rotation.x = Math.PI / 2;
    const pom = mesh(ball, fluff); pom.scale.setScalar(.13); pom.position.set(.62, .24, 0);
    this.hat.add(mesh(capGeometry(), this.hatMat), brim, pom); this.hat.rotation.set(-.12, 0, -.1); this.inner.add(this.hat);

    this.s = { ...shapeOf(code) }; this.c = colorOf(code); this.set(code); this.rebuild(); this.applyColor();
  }
  set(code) { this.code = code; this.to = shapeOf(code); this.toC = colorOf(code); this.dirty = 1; }
  // 記録の途中の状態など、軸を連続した値で直接渡すとき
  blend(o) { Object.assign(this.to, o); this.dirty = 1; }

  deform(x, y, z, out) {
    const { heavy: h, wave } = this.s, t = this.t;
    let w = 1;
    if (wave > .01) { const q = Math.sqrt(1 - Math.min(1, y * y)); w += wave * (.036 * Math.sin(Math.atan2(z, x) * 7 + t * 1.8 + y * 1.6) * q * q + .012 * Math.sin(y * 7 - t * 2.2) * q); }
    for (const d of this.dents) { const k = 1 - (x * d.x + y * d.y + z * d.z); w -= d.a * Math.exp(-k * 11) - d.a * .22 * Math.exp(-((k - .42) ** 2) * 26); }
    const u = this.pull; if (u.a) w += u.a * Math.exp(-(1 - (x * u.x + y * u.y + z * u.z)) * 5.5);
    const rx = lerp(1.06, 1.17, h) * (1 + (y < 0 ? -y * lerp(.03, .13, h) : 0));
    let Y = y * (y > 0 ? lerp(.98, .82, h) : lerp(.9, .8, h)) * w;
    const base = lerp(-.74, -.6, h), k = 13;
    Y = Math.log1p(Math.exp((Y - base) * k)) / k;           // 底をやわらかく平らにして、座った形にする
    return out.set(x * rx * w, Y, z * rx * .94 * w);
  }
  dir(x, y) { const l = Math.hypot(x, y); return [x, y, Math.sqrt(Math.max(.05, 1 - l * l))]; }

  rebuild() {
    const p = this.geo.attributes.position, d = this.dirs, v = new THREE.Vector3();
    for (let i = 0; i < d.length; i += 3) { this.deform(d[i], d[i + 1], d[i + 2], v); p.array[i] = v.x; p.array[i + 1] = v.y; p.array[i + 2] = v.z; }
    p.needsUpdate = true; this.geo.computeVertexNormals();
    if (!this.geo.boundingSphere) this.geo.computeBoundingSphere();
    const { heavy: h, step, out } = this.s, z = new THREE.Vector3(0, 0, 1), n = new THREE.Vector3();
    for (const e of this.eyes) {
      const D = this.dir(e.s * .33, .13 - h * .03);
      this.deform(...D, e.position); n.set(D[0] * .8, D[1] * .7, D[2]).normalize();
      e.quaternion.setFromUnitVectors(z, n);
      e.bx = out * .034; e.by = lerp(-.026, .004, out);
      e.lid.visible = h > .04; e.lid.position.y = lerp(.09, .02, h); e.lid.position.z = lerp(-.05, 0, h);
    }
    const pts = [];
    for (let i = -3; i <= 3; i++) { const u = i / 3; pts.push(this.deform(...this.dir(u * .095, -.13 + lerp(.055, .02, h) * u * u), new THREE.Vector3()).multiply(new THREE.Vector3(1.006, 1, 1.006))); }
    this.mouth.geometry.dispose(); this.mouth.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, .017, 8);
    this.ends[0].position.copy(pts[0]); this.ends[1].position.copy(pts[6]);
    this.deform(0, 1, 0, this.sprout.position);
    this.sprout.visible = step > .02; this.sprout.scale.setScalar(1.15 * Math.max(.001, step));
    this.star.visible = step > .02; this.star.scale.setScalar(Math.max(.001, step));
    this.deform(.5, .866, 0, v); this.hat.position.set(0, v.y - .02, 0);
    const hs = Math.max(.001, 1 - step) * lerp(1, 1.08, h); this.hat.scale.setScalar(hs); this.hat.visible = step < .98;
    for (const s of this.sprouts) this.deform(...s.d, s.g.position);
  }
  applyColor() {
    const a = this.geo.attributes.color.array, d = this.dirs, c = this.c, h = this.s.heavy;
    const ck = new THREE.Color('#ef9a8a').lerp(new THREE.Color('#c79ac0'), h), L = this.dir(-.57, -.1), k = new THREE.Color();
    for (let i = 0; i < d.length; i += 3) {
      const x = -Math.abs(d[i]), dot = x * L[0] + d[i + 1] * L[1] * 1 + d[i + 2] * L[2];
      const m = Math.min(1, Math.max(0, (dot - .972) / .022)), low = Math.max(0, -d[i + 1]) * .1;
      k.copy(c).multiplyScalar(1 - low).lerp(ck, m * m * (3 - 2 * m) * .72);
      a[i] = k.r; a[i + 1] = k.g; a[i + 2] = k.b;
    }
    this.geo.attributes.color.needsUpdate = true;
    this.lidMat.color.copy(c).multiplyScalar(.97); this.hatMat.color.copy(c).multiplyScalar(.5);
  }
  // 頭の上に「できた」の芽を足す／数を合わせる
  grow(n) {
    const D = [[-.42, .84, .2], [.44, .8, .26], [-.12, .93, .34], [.2, .95, -.24], [-.62, .7, -.1], [.68, .66, -.06]];
    while (this.sprouts.length < n) {
      const d = D[this.sprouts.length % D.length], g = makeSprout('#8ec698');
      g.scale.setScalar(.001); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d).normalize());
      g.rotateY(this.sprouts.length * 1.3); this.inner.add(g); this.sprouts.push({ d, g, k: 0 });
    }
    this.growTo = n; this.dirty = 1; this.vel -= 1.2;
  }
  poke(point) {
    const v = this.inner.worldToLocal(point.clone()); v.y -= .75; v.normalize();
    this.dents.push({ x: v.x, y: v.y, z: v.z, a: 0, age: 0 }); this.vel -= 2.2; this.blink = .12;
  }
  // つまんで引っぱる：hold で始めて、drag でのばし、release で戻す
  hold(point) { const v = this.toDir(point), u = this.pull; u.r = v.length(); u.on = 1; }
  toDir(point) { const v = this.inner.worldToLocal(point.clone()); v.y -= .75; return v; }
  drag(point) { const v = this.toDir(point), u = this.pull, l = v.length(); u.to = Math.max(-.2, Math.min(.75, l / u.r - 1)); v.divideScalar(l || 1); u.x = v.x; u.y = v.y; u.z = v.z; }
  release() { this.pull.on = 0; this.pull.to = 0; this.blink = .05; }
  update(dt) {
    dt = Math.min(dt, .05); this.t += dt;
    const e = 1 - Math.exp(-dt * 6), s = this.s; let moving = 0;
    for (const k in this.to) { const d = this.to[k] - s[k]; if (Math.abs(d) > .002) { s[k] += d * e; moving = 1; } else s[k] = this.to[k]; }
    if (moving || this.dirty) { this.c.lerp(this.toC, e); if (Math.abs(this.c.r - this.toC.r) + Math.abs(this.c.b - this.toC.b) > .003) moving = 1; this.applyColor(); }
    this.dirty = moving;
    this.dents = this.dents.filter((d) => { d.age += dt; d.a = .34 * Math.exp(-d.age * 3.4) * Math.sin(Math.min(1, d.age * 9) * Math.PI / 2) * Math.cos(Math.max(0, d.age - .12) * 9); return d.age < 1.5; });
    const u = this.pull; if (u.on) { u.a += ((u.to || 0) - u.a) * (1 - Math.exp(-dt * 18)); u.v = 0; } else if (u.a) { u.v += (-u.a * 260 - u.v * 9) * dt; u.a += u.v * dt; if (Math.abs(u.a) + Math.abs(u.v) * .05 < .003) { u.a = 0; moving = 1; } }
    if (moving || u.a || this.dents.length || (this.live && s.wave > .01) || !this.built) { this.rebuild(); this.built = 1; }
    this.vel += (-this.squash * 130 - this.vel * 7) * dt; this.squash += this.vel * dt;
    const br = this.live ? Math.sin(this.t * 1.6) * .012 : 0, q = 1 + this.squash * .5 + br;
    this.inner.scale.set(1 / Math.sqrt(Math.max(.4, q)), q, 1 / Math.sqrt(Math.max(.4, q)));
    this.blink -= dt; if (this.blink < -.14) this.blink = 2 + Math.random() * 3.5;
    const b = this.blink < 0 ? Math.max(.08, Math.abs(this.blink + .07) / .07) : 1;
    for (const g of this.eyes) { g.scale.y = b; g.pu.position.set((g.bx || 0) + this.look.x * .035, (g.by || 0) + this.look.y * .03, .036); }
    this.sprouts.forEach((o, i) => { o.k += ((i < this.growTo ? .72 : .001) - o.k) * (1 - Math.exp(-dt * 7)); o.g.scale.setScalar(Math.max(.001, o.k)); o.g.visible = o.k > .01; });
    const top = this.sprout.position.y;
    this.star.position.set(.7, top * q + .12 + Math.sin(this.t * 1.3) * .04, .1); this.star.rotation.y = Math.sin(this.t * .9) * .6;
    this.sprout.rotation.z = Math.sin(this.t * 1.1) * .05;
  }
}
