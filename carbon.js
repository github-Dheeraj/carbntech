// Carbon fiber material, studio lighting and the airframe model used in the hero.
import * as THREE from './vendor/three.module.min.js';

const N = 8, PX = 64; // 8 x 8 tows per tile

function canvas(paint, srgb) {
  const c = document.createElement('canvas');
  c.width = c.height = N * PX;
  paint(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 16;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 2x2 twill: each tow passes over two and under two, stepping by one each row.
const warpOver = (i, j) => (((i + j) % 4) + 4) % 4 < 2;

function eachCell(g, fn) {
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) fn(i * PX, j * PX, warpOver(i, j));
}

export function carbon({ tile = 1, rotate = 0, gloss = 1 } = {}) {
  const map = canvas(g => {
    eachCell(g, (x, y, warp) => {
      g.fillStyle = warp ? '#55555d' : '#303036';
      g.fillRect(x, y, PX, PX);
      for (let k = 0; k < PX; k += 2) {
        g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .09})`;
        warp ? g.fillRect(x + k, y, 2, PX) : g.fillRect(x, y + k, PX, 2);
      }
      g.fillStyle = 'rgba(0,0,0,.42)';
      warp ? (g.fillRect(x, y, 2, PX), g.fillRect(x + PX - 2, y, 2, PX))
           : (g.fillRect(x, y, PX, 2), g.fillRect(x, y + PX - 2, PX, 2));
    });
  }, true);
  // Red/green hold fibre direction, blue holds strength.
  const dir = canvas(g => eachCell(g, (x, y, warp) => {
    g.fillStyle = warp ? 'rgb(128,255,255)' : 'rgb(255,128,255)';
    g.fillRect(x, y, PX, PX);
  }));
  for (const t of [map, dir]) { t.repeat.set(1 / tile, 1 / tile); t.rotation = rotate; }
  return new THREE.MeshPhysicalMaterial({
    map, anisotropyMap: dir, anisotropy: .85, metalness: .72, roughness: .42,
    clearcoat: gloss, clearcoatRoughness: .06, envMapIntensity: 1.7,
  });
}

export function studio(renderer, scene, violet = 0x8b4bff) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x050507);
  const box = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  box(0xffffff, 9, 7, 1.6, 0, 7, 2);
  box(0xffffff, 6, 1.6, 7, -7, 3, 4);
  box(0xffffff, 1.2, 12, 6, 0, 2, 9);
  box(0xffffff, 4, 5, .8, 3, 4, 7);
  box(violet, 9, 2.4, 7, 7, 1, -2);
  box(violet, 6, 8, 1, 0, -4, -7);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, .02).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-3, 7, 4);
  scene.add(key);
  return key;
}

export const slab = (shape, depth, mat, bevel = .012) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 32 });
  g.translate(0, 0, -depth / 2);
  return new THREE.Mesh(g, mat);
};

export const hole = (shape, x, y, r) => {
  const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); shape.holes.push(p);
};

export function rounded(w, h, r) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

// Hollow tube along X, with wrapped weave.
export function tube(len, r, wall, mat, tileScale = 1) {
  const pts = [[r - wall, -len / 2], [r, -len / 2], [r, len / 2], [r - wall, len / 2], [r - wall, -len / 2]]
    .map(p => new THREE.Vector2(...p));
  const parts = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const g = new THREE.LatheGeometry([pts[i], pts[i + 1]], 64);
    const uv = g.attributes.uv, pos = g.attributes.position;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * Math.PI * 2 * r * tileScale, (pos.getY(k) + (i % 2 ? 0 : pos.getX(k))) * tileScale);
    const m = new THREE.Mesh(g, mat);
    parts.add(m);
  }
  parts.rotation.z = Math.PI / 2;
  const out = new THREE.Group(); out.add(parts);
  return out;
}

function centrePlate(mat, top) {
  const s = new THREE.Shape(), a = .98, c = .42;
  const P = [[-c, -a], [c, -a], [a, -c], [a, c], [c, a], [-c, a], [-a, c], [-a, -c]];
  P.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath();
  for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    hole(s, x * .62, y * .5, .035); hole(s, x * .5, y * .62, .035);
  }
  if (top) {
    for (const y of [-.24, .24]) {
      const p = new THREE.Path();
      p.absarc(-.34, y, .085, Math.PI / 2, Math.PI * 1.5, false);
      p.absarc(.34, y, .085, -Math.PI / 2, Math.PI / 2, false); p.closePath();
      s.holes.push(p);
    }
    hole(s, 0, .72, .13); hole(s, 0, -.72, .13);
  } else hole(s, 0, 0, .3);
  const m = slab(s, .055, mat); m.rotation.x = -Math.PI / 2; return m;
}

export function airframe({ props = false } = {}) {
  const plate = carbon({ tile: .44 }), wrap = carbon({ tile: .36, rotate: Math.PI / 4 });
  const violet = new THREE.MeshPhysicalMaterial({ color: 0x8a4dff, metalness: .35, roughness: .3, clearcoat: .6 });
  const steel = new THREE.MeshPhysicalMaterial({ color: 0x9a9aa2, metalness: 1, roughness: .3 });
  const root = new THREE.Group(), moves = [];
  const add = (o, y, lift, out = 0, ang = 0, r = 0) => {
    root.add(o); moves.push({ o, y, lift, out, ang, r });
  };
  add(centrePlate(plate, true), .17, 1.05);
  add(centrePlate(plate, false), -.17, -.75);
  for (let k = 0; k < 4; k++) {
    const ang = Math.PI / 4 + k * Math.PI / 2;
    const arm = tube(1.95, .105, .022, wrap); arm.rotation.y = -ang;
    add(arm, 0, 0, .34, ang, 1.4);
    for (const d of [.62, .9]) {
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(.09, .27, .3), violet);
      clamp.rotation.y = -ang; add(clamp, 0, 0, d < .7 ? .1 : .22, ang, d);
    }
    const s = new THREE.Shape(); s.absarc(0, 0, .27, 0, Math.PI * 2, false);
    hole(s, 0, 0, .08); for (let h = 0; h < 4; h++) hole(s, .17 * Math.cos(h * Math.PI / 2), .17 * Math.sin(h * Math.PI / 2), .026);
    const m = slab(s, .045, plate); m.rotation.x = -Math.PI / 2; add(m, .135, .42, .38, ang, 2.28);
    const motor = new THREE.Group();
    const can = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .17, 48), new THREE.MeshPhysicalMaterial({ color: 0x18181c, metalness: .9, roughness: .35 }));
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(.183, .183, .025, 48), violet); ring.position.y = -.05;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .2, 24), steel); shaft.position.y = .12;
    motor.add(can, ring, shaft);
    if (props) {
      const b = new THREE.Shape(); b.moveTo(0, -.03); b.bezierCurveTo(.25, -.13, .7, -.09, .98, -.02);
      b.quadraticCurveTo(1.0, .02, .96, .03); b.bezierCurveTo(.7, .05, .3, .07, 0, .03);
      for (const t of [0, Math.PI]) { const p = slab(b, .008, plate, .004); p.rotation.set(-Math.PI / 2, 0, t + k * .9 + .5); p.position.y = .21; motor.add(p); }
    }
    add(motor, .25, .85, .38, ang, 2.28);
  }
  const pose = e => { for (const m of moves) {
    const r = m.r + m.out * e;
    m.o.position.set(r * Math.cos(m.ang), m.y + m.lift * e, r * Math.sin(m.ang));
  } };
  pose(0);
  return { root, pose };
}
export { THREE };
