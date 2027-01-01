// 「殭屍來了！」畫面：每一格依規則的狀態重畫。同形狀的東西放進同一個 InstancedMesh 一次送出，殭屍再多也只有十幾次繪製。
const ZombieView = (() => {
  'use strict';
  const C = ZombieCore, TAU = Math.PI * 2, rr = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f;

  function make(canvas) {
    const T = THREE, W = 1280, H = 720;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(1); renderer.setSize(W, H, false);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(52, W / H, .1, 170);
    const composer = new T.EffectComposer(renderer, new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: 4 }));
    const bloom = new T.UnrealBloomPass(new T.Vector2(W / 2, H / 2), .42, .45, 1);
    composer.addPass(new T.RenderPass(scene, cam)); composer.addPass(bloom); composer.addPass(new T.OutputPass());
    let quality = 2;
    const sky = new T.HemisphereLight(0x9fb0ff, 0x3a4a3a, 1.9), sun = new T.DirectionalLight(0xcfd8ff, 2.3);
    sun.position.set(-13, 26, 15); sun.target.position.set(0, 0, -9); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -.0006;
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 30, bottom: -20, near: 4, far: 70 });
    scene.add(sky, sun, sun.target);
    const lamps = [0, 1, 2].map(() => { const l = new T.PointLight(0xffffff, 0, 16); scene.add(l); return { l, t: 0, life: 1, power: 0 }; });

    // ---------- 批次繪製 ----------
    const colors = new Map();
    const rgb = c => { let v = colors.get(c); if (!v) { const k = new T.Color(c); colors.set(c, v = [k.r, k.g, k.b]); } return v; };
    class Batch {
      constructor(geo, mat, max, o = {}) {
        this.max = max; this.n = 0; const m = this.mesh = new T.InstancedMesh(geo, mat, max);
        m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3);
        m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor.setUsage(T.DynamicDrawUsage);
        m.castShadow = !!o.shadow; m.receiveShadow = !!o.receive; m.frustumCulled = false; m.renderOrder = o.order || 0; m.count = 0;
        this.a = m.instanceMatrix.array; this.c = m.instanceColor.array; scene.add(m);
      }
      // 父座標 p（Matrix4 或 null）上，位置 x,y,z、大小 w,h,d；col 是顏色，k 是亮度倍數，f 是變白的程度
      put(p, w, h, d, x, y, z, col, k = 1, f = 0) {
        if (this.n >= this.max) return; const a = this.a, i = this.n * 16, j = this.n++ * 3, v = rgb(col);
        if (p) {
          const e = p.elements;
          a[i] = e[0] * w; a[i + 1] = e[1] * w; a[i + 2] = e[2] * w; a[i + 3] = 0; a[i + 4] = e[4] * h; a[i + 5] = e[5] * h; a[i + 6] = e[6] * h; a[i + 7] = 0; a[i + 8] = e[8] * d; a[i + 9] = e[9] * d; a[i + 10] = e[10] * d; a[i + 11] = 0;
          a[i + 12] = e[0] * x + e[4] * y + e[8] * z + e[12]; a[i + 13] = e[1] * x + e[5] * y + e[9] * z + e[13]; a[i + 14] = e[2] * x + e[6] * y + e[10] * z + e[14];
        } else { a[i] = w; a[i + 1] = a[i + 2] = a[i + 3] = a[i + 4] = 0; a[i + 5] = h; a[i + 6] = a[i + 7] = a[i + 8] = a[i + 9] = 0; a[i + 10] = d; a[i + 11] = 0; a[i + 12] = x; a[i + 13] = y; a[i + 14] = z; }
        a[i + 15] = 1; this.c[j] = mix(v[0] * k, 1, f); this.c[j + 1] = mix(v[1] * k, 1, f); this.c[j + 2] = mix(v[2] * k, 1, f);
      }
      flush() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (this.n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, this.n * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, this.n * 3); m.instanceColor.needsUpdate = true; } this.n = 0; }
    }
    const lit = new T.MeshLambertMaterial(), flat = new T.MeshLambertMaterial({ flatShading: true }), glowM = new T.MeshBasicMaterial({ fog: false });
    const add = o => new T.MeshBasicMaterial({ transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, fog: false });
    const seeThrough = o => new T.MeshBasicMaterial({ transparent: true, opacity: o, depthWrite: false, fog: false });
    const cube = new T.BoxGeometry(1, 1, 1), tubeG = new T.CylinderGeometry(1, 1, 1, 14); tubeG.rotateX(Math.PI / 2);
    const discG = new T.CircleGeometry(1, 40); discG.rotateX(-Math.PI / 2); const ringG = new T.RingGeometry(.93, 1, 56); ringG.rotateX(-Math.PI / 2); const quadG = new T.PlaneGeometry(1, 1); quadG.rotateX(-Math.PI / 2);
    const beamG = new T.CylinderGeometry(1, 1, 1, 24, 1, true), beamM = add(.3); beamM.side = T.DoubleSide;
    const B = {
      box: new Batch(cube, lit, 6200, { shadow: true, receive: true }), tube: new Batch(tubeG, lit, 160, { shadow: true }), ico: new Batch(new T.IcosahedronGeometry(1, 0), flat, 420, { shadow: true }),
      glow: new Batch(cube, glowM, 1500), ball: new Batch(new T.IcosahedronGeometry(1, 2), glowM, 160), gem: new Batch(new T.OctahedronGeometry(1, 0), glowM, 12),
      quad: new Batch(quadG, seeThrough(.36), 48, { order: 1 }), disc: new Batch(discG, seeThrough(.42), 120, { order: 2 }), ring: new Batch(ringG, seeThrough(.95), 70, { order: 3 }),
      fire: new Batch(new T.IcosahedronGeometry(1, 1), add(.5), 620, { order: 5 }), beam: new Batch(beamG, beamM, 20, { order: 4 }), dome: new Batch(new T.SphereGeometry(1, 28, 14, 0, TAU, 0, Math.PI / 2), add(.16), 3, { order: 6 })
    };
    const pool = []; let used = 0; const tmpE = new T.Euler(), tmpQ = new T.Quaternion(), tmpP = new T.Vector3(), one = new T.Vector3(1, 1, 1), tmpS = new T.Vector3();
    // 在父座標上建立新的關節：位置、旋轉、縮放
    function joint(p, x, y, z, rx = 0, ry = 0, rz = 0, s = 1, order = 'YXZ') {
      const m = pool[used] || (pool[used] = new T.Matrix4()); used++;
      m.compose(tmpP.set(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz, order)), s === 1 ? one : tmpS.set(s, s, s)); if (p) m.premultiply(p); return m;
    }
    function seg(b, ax, ay, az, bx, by, bz, w, col, k) {
      const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz); if (l < .001) return;
      b.put(joint(null, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, -Math.asin(dy / l), Math.atan2(dx, dz)), w, w, b === B.fire ? l * .52 : l, 0, 0, 0, col, k);
    }
    function bolt(ax, ay, az, bx, by, bz, w, col = 0x4aa0ff) {
      const n = Math.max(3, Math.round(Math.hypot(bx - ax, bz - az) * 1.3)); let x = ax, y = ay, z = az;
      for (let i = 1; i <= n; i++) { const f = i / n, j = i < n ? .34 : 0, u = mix(ax, bx, f) + rr(-j, j), v = mix(ay, by, f) + rr(-j, j), q = mix(az, bz, f) + rr(-j, j); seg(B.glow, x, y, z, u, v, q, w, 0xd8f2ff, 2.6); seg(B.fire, x, y, z, u, v, q, w * 2.6, col, 1.6); x = u; y = v; z = q; }
    }

    // ---------- 場地 ----------
    let stage = null, panels = [], theme = -1, outside = [];
    const wire = document.createElement('canvas'); wire.width = wire.height = 64; const wc = wire.getContext('2d');
    wc.strokeStyle = '#fff'; wc.lineWidth = 7; wc.beginPath(); wc.moveTo(0, 0); wc.lineTo(64, 64); wc.moveTo(64, 0); wc.lineTo(0, 64); wc.stroke();
    const net = new T.CanvasTexture(wire); net.wrapS = net.wrapT = T.RepeatWrapping; net.repeat.set(9, 5.5); net.anisotropy = 8;
    function build(level) {
      const th = level > 5 ? 1 : 0; if (th === theme) return; theme = th;
      if (stage) { scene.remove(stage); stage.traverse(o => { o.geometry?.dispose?.(); if (o.material && o.material.map !== net) o.material.dispose?.(); }); }
      stage = new T.Group(); scene.add(stage); panels = [];
      const pal = th ? { sky: 0x2a2440, fog: 0x3a3048, out: 0x4a4a3a, road: 0x5e5a68, line: 0xe0a040, far: 0x2c2838, roof: 0x221e2e, win: 0xff7a4a } : { sky: 0x23275a, fog: 0x34336c, out: 0x4a8a54, road: 0x6c6c76, line: 0xe8dca0, far: 0x2e3362, roof: 0x262a55, win: 0xffd76a };
      scene.background = new T.Color(pal.sky); scene.fog = new T.Fog(pal.fog, 26, 78); sky.color.set(th ? 0xc0a8d8 : 0x9fb0ff); sun.color.set(th ? 0xffd8c0 : 0xcfd8ff);
      const parts = []; const bx = (w, h, d, c, x, y, z, k = 1) => parts.push([w, h, d, c, x, y, z, k]);
      bx(160, .2, 190, pal.out, 0, -.13, -45); bx(28, .1, 190, pal.road, 0, -.04, -45);
      for (const k of [-1, 1]) bx(.9, .24, 190, 0x8a8ca2, k * 14.2, .06, -45);
      if (th) { for (let z = 6; z > -60; z -= 8) { bx(27, .02, .18, 0x6a6672, 0, .025, z); } for (const k of [-1, 1]) bx(.25, .02, 120, pal.line, k * 5, .03, -40); }
      else for (let z = 8; z > -60; z -= 6) bx(.35, .02, 2.6, pal.line, 0, .025, z);
      for (let i = 0; i < 12; i++) for (const k of [-1, 1]) {
        const z = 7 - i * 6; bx(.2, 3.4, .2, 0x6a7398, k * 14, 1.7, z);
        if (i % 3 === 1) { bx(.22, 6, .22, 0x2c2f45, k * 15, 3, z); bx(1.4, .2, .3, 0x2c2f45, k * 14.4, 6, z); bx(.8, .22, .45, 0xfff0b8, k * 13.8, 5.84, z, 2.2); }
        if (i % 2) { const w = rr(4, 7), h = th ? rr(2.4, 4) : rr(3.4, 5.6), x = k * rr(27, 33); bx(w, h, 6, pal.far, x, h / 2, z); bx(w + .8, th ? .5 : 1, 6.8, pal.roof, x, h + .3, z); if (!th) bx(w * .6, 1, 5, pal.roof, x, h + 1.1, z); bx(.1, .8, .8, pal.win, x - k * (w / 2 + .05), h * .6, z + .6, .9); }
        else if (th) { bx(1.1, 1.3, 1.1, [0x8a4a34, 0x4a6a4a][i / 2 & 1], k * 16.2, .65, z + 1.5); if (i % 4 === 0) { const x = k * 22; for (const a of [-1, 1]) for (const b of [-1, 1]) bx(.25, 7, .25, 0x3a3644, x + a, 3.5, z + b); bx(3, 1.6, 3, 0x464052, x, 7.6, z); bx(.5, .4, .1, 0xfff0c0, x - k * 1.2, 7.7, z + 1.5, 2.6); } }
        else { bx(.5, 2, .5, 0x4a3a30, k * 19.5, 1, z + 2); bx(2.6, 2, 2.6, 0x2c6a48, k * 19.5, 2.9, z + 2); bx(1.7, 1.3, 1.7, 0x368055, k * 19.5, 4.3, z + 2); }
      }
      const cones = [[-12.9, -3], [12.9, 3], [12.8, -9], [-12.8, 5]]; for (const [x, z] of cones) { if (th) { bx(1.6, .7, .8, 0x8a8468, x, .35, z); bx(1.2, .6, .7, 0x9a9478, x, 1, z); } else { bx(.95, .1, .95, 0xff8a2a, x, .07, z); bx(.5, .5, .5, 0xff8a2a, x, .35, z); bx(.36, .3, .36, 0xffffff, x, .7, z); bx(.24, .3, .24, 0xff8a2a, x, 1, z); } }
      const im = new T.InstancedMesh(cube, lit, parts.length), m = new T.Matrix4(), c = new T.Color(); im.receiveShadow = true;
      parts.forEach((p, i) => { m.makeScale(p[0], p[1], p[2]).setPosition(p[4], p[5], p[6]); im.setMatrixAt(i, m); im.setColorAt(i, c.set(p[3]).multiplyScalar(p[7])); }); stage.add(im);
      for (const k of [-1, 1]) for (let i = 0; i < 11; i++) {
        const g = new T.Group(), mat = new T.MeshLambertMaterial({ map: net, alphaTest: .35, side: T.DoubleSide, color: 0xa4aed2, emissive: 0xff2020, emissiveIntensity: 0 }), mesh = new T.Mesh(new T.PlaneGeometry(5.8, 2.9), mat);
        mesh.position.y = 1.5; g.add(mesh); const bar = new T.Mesh(cube, new T.MeshLambertMaterial({ color: 0x8c96bc })); bar.scale.set(5.9, .1, .1); bar.position.y = 2.95; g.add(bar);
        g.rotation.order = 'YXZ'; g.rotation.y = -k * Math.PI / 2; g.position.set(k * 14, 0, C.panelZ(i) + 3 - 3); stage.add(g); panels.push({ g, mat, side: k, i });
      }
      const moon = new T.Mesh(new T.SphereGeometry(5, 24, 16), new T.MeshBasicMaterial({ color: th ? 0xffb890 : 0xfff3c8, fog: false })); moon.position.set(-26, 34, -110); stage.add(moon);
      outside = []; for (const k of [-1, 1]) for (let i = 0; i < 11; i++) outside.push({ kind: 'walker', x: k * rr(14.9, 15.6), z: 4 - i * 2.9 + rr(-.7, .7), side: k, s: 1, look: Math.floor(rr(0, 1e6)), phase: rr(0, 6), face: -k * Math.PI / 2 + rr(-.3, .3), hurt: 0 });
    }

    // ---------- 角色 ----------
    const SKIN = [0x7fca58, 0x98d864, 0x68b873], SHIRT = [0x8d5fc0, 0xc9604f, 0x3f86c4, 0xd99a3a, 0x4a9a84], DARK = 0x3d4668;
    function zombie(p, z, o = {}) {
      const X = B.box, f = z.hurt > 0 ? (z.s > 2 ? .22 : .75) : 0, L = z.look, kind = z.kind, ice = z.slow > 0 ? .35 : 0, st = o.still ? 0 : Math.sin(o.w || 0) * .65, sway = Math.sin((o.w || 0) * .5) * .08;
      let skin = SKIN[L % 3], shirt = SHIRT[(L >> 3) % 5], pants = DARK;
      if (kind === 'runner') { shirt = 0xe8e04a; skin = 0xa8e070; pants = 0xc23a3a; } if (kind === 'spitter') { shirt = 0x6a3a9a; skin = 0xb070e0; } if (kind === 'bomber') { shirt = 0x8a2a20; skin = 0xe08a50; }
      if (kind === 'giant') { shirt = 0x9a4a30; skin = 0x6fae52; pants = 0x34405a; } if (kind === 'king') { shirt = 0x4a2a7a; skin = 0x8ad0a0; pants = 0x2a1a44; }
      if (z.rage) skin = 0xe0604a; if (ice && !f) { skin = 0x8ad8e8; shirt = 0x5a9ad0; }
      const limb = (x, y, rx, w, h, d, c, tip, tc) => { const j = joint(p, x, y, 0, rx, 0, 0); X.put(j, w, h, d, 0, -h / 2, 0, c, 1, f); X.put(j, w * 1.06, .22, d * 1.15, 0, -h, 0, tip, 1, f); return j; };
      limb(-.22, .8, st, .34, .8, .36, pants, 0x2a2a35); limb(.22, .8, -st, .34, .8, .36, pants, 0x2a2a35);
      const fat = kind === 'bomber' ? 1.35 : kind === 'big' ? 1.15 : 1; X.put(p, .95 * fat, .95, .5 * fat * (kind === 'bomber' ? 1.5 : 1), 0, 1.27, 0, shirt, 1, f);
      const reach = o.arms ?? (kind === 'runner' ? -.9 - st : -1.45 + sway), swing = o.bite ? Math.sin(o.bite * 9) * .5 : 0;
      limb(-.6 * fat, 1.68, reach + swing, .26, .9, .28, shirt, skin); limb(.6 * fat, 1.68, (o.arms2 ?? reach) - swing, .26, .9, .28, shirt, skin);
      const h = joint(p, 0, 2.15, 0, kind === 'runner' ? -.15 : 0, 0, ((L % 11) - 5) * .05 + sway);
      X.put(h, .86, .8, .8, 0, 0, 0, skin, 1, f);
      const eye = kind === 'bomber' || z.rage ? 0xffe060 : 0xffffff; X.put(h, .26, .28, .06, -.2, .1, .41, eye); X.put(h, .2, .2, .06, .2, .08, .41, eye); X.put(h, .1, .12, .06, -.18, .08, .44, 0x222222); X.put(h, .09, .1, .06, .2, .06, .44, 0x222222);
      X.put(h, .44, .18, .06, 0, -.22, .41, kind === 'spitter' ? 0x9dff4a : 0x3c2740); X.put(h, .1, .1, .07, -.1, -.17, .43, 0xffffff); X.put(h, .1, .1, .07, .12, -.27, .43, 0xffffff);
      if (kind === 'bucket' && !z.bare) B.tube.put(joint(h, 0, .5, 0, Math.PI / 2), .5, .5, .64, 0, 0, 0, 0xb8c2d0, 1, f);
      else if (kind === 'runner') X.put(h, .9, .16, .86, 0, .22, 0, 0xc23a3a);
      else if (kind !== 'king') X.put(h, .9, .16, .84, 0, .44, 0, 0x35304a, 1, f);
      if (kind === 'bomber') { const b = .6 + .4 * Math.sin((o.time || 0) * 14); X.put(p, .5, .5, .3, 0, 1.3, .52, 0x2a2a35); B.glow.put(p, .26, .26, .12, 0, 1.3, .66, 0xff3a1a, .8 + b * 2); X.put(h, .1, .4, .1, 0, .7, 0, 0xffc02e); B.glow.put(h, .14, .14, .14, 0, .95, 0, 0xffa030, 1 + b * 2); }
      if (kind === 'spitter') B.ico.put(p, .42, .36, .3, 0, 1.25, .28, 0x9dff4a, 1, f);
      if (kind === 'giant') { for (const k of [-1, 1]) { X.put(p, .5, .3, .62, k * .62, 1.78, 0, 0x6a7088, 1, f); X.put(p, .12, .26, .12, k * .62, 2.02, 0, 0xffc02e); X.put(h, .14, .14, .5, k * .48, -.05, 0, 0x9aa0b8); } X.put(p, 1, .14, .56, 0, .86, 0, 0x3a2a20); X.put(p, .24, .2, .6, 0, .86, 0, 0xffc02e); }
      if (kind === 'king') {
        X.put(h, .94, .2, .9, 0, .48, 0, 0xffc02e, 1.15); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .785; X.put(h, .16, .36, .16, Math.cos(a) * .52, .72, Math.sin(a) * .5, 0xffc02e, 1.2); } B.glow.put(h, .16, .16, .08, 0, .5, .48, 0xff3a6a, 2);
        const c = joint(p, 0, 1.75, -.3, .16 + sway); X.put(c, 1.3, 1.7, .08, 0, -.8, -.05, 0xb01a3a, 1, f); X.put(p, 1.24, .22, .66, 0, 1.76, 0, 0xf0e8f8, 1, f);
        const g = z.act === 'laser' || z.act === 'ult' ? 3 : 1.4; B.glow.put(h, .27, .29, .04, -.2, .1, .44, 0xff3050, g); B.glow.put(h, .22, .22, .04, .2, .08, .44, 0xff3050, g);
      }
    }
    const K = 0x2a2f48, G = 0xffc02e;
    // 槍口朝 -z
    function gun(p, w, spin = 0, hot = 0) {
      const X = (a, b, c, col, x, y, z, k) => (k ? B.glow : B.box).put(p, a, b, c, x, y, z, col, k || 1), Y = (r, l, col, x, y, z, k) => (k ? B.glow : B.tube).put(p, k ? r * 1.8 : r, k ? r * 1.8 : r, l, x, y, z, col, k || 1);
      X(.16, .42, .2, 0x1c2036, 0, -.28, .15);
      if (w === 0) { X(.34, .36, .8, 0xe8edf8, 0, 0, 0); Y(.15, 1, 0xe8edf8, 0, .04, -.85); Y(.22, .3, G, 0, .04, -1.3); Y(.21, .34, K, 0, 0, -.12); X(.1, .1, 1.1, G, 0, .24, -.55); for (const k of [-1, 1]) X(.04, .1, .55, 0xff6a1e, k * .19, 0, .02, 1.4 + hot * 2); }
      if (w === 1) { X(.3, .36, .95, 0x31203f, 0, 0, -.1); Y(.07, .5, 0xd8dff0, 0, .05, -.8); Y(.1, .34, 0xff3f9a, 0, .05, -.82, 1.3); X(.16, .7, .24, 0xff3f9a, 0, -.5, -.35); X(.32, .07, .7, 0xff3f9a, 0, .2, -.1, 1.4); X(.1, .24, .3, 0x31203f, 0, .28, .3); }
      if (w === 2) { for (const k of [-1, 1]) { Y(.12, 1.3, 0x8a2a1a, k * .14, .06, -.8); Y(.17, .25, G, k * .14, .06, -1.45); } X(.6, .4, .65, 0xb52d1c, 0, 0, 0); X(.5, .22, .5, G, 0, -.12, -.85); for (const z of [-.3, -.55, -.8, -1.05]) X(.1, .24, .12, G, 0, .28, z); for (const k of [-1, 1]) { X(.04, .14, .14, 0xffe04a, k * .31, .08, -.18, 2.4); X(.14, .3, .12, G, k * .28, .3, .15); } X(.24, .3, .6, 0x5a1a14, 0, -.08, .6); }
      if (w === 3) { for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + spin; Y(.07, 1.5, 0xc8d2ea, Math.cos(q) * .2, Math.sin(q) * .2, -1); } for (const z of [-.45, -1, -1.6]) Y(.3, .1, G, 0, 0, z); Y(.38, .7, K, 0, 0, .05); X(.42, .5, .5, 0x4a5578, -.4, -.25, .05); X(.1, .12, .7, K, 0, .45, 0); X(.1, .3, .1, K, 0, .32, .3); if (hot > .2) B.fire.put(p, .3, .3, .3, 0, 0, -1.75, 0xff7a20, hot); }
      if (w === 4) { X(.4, .4, .9, 0x3a2a78, 0, 0, .05); for (const k of [-1, 1]) { X(.1, .2, 1.4, 0xd8e4ff, k * .24, .04, -.95); X(.06, .07, 1.25, 0x49c8ff, k * .16, .04, -.95, 2); } B.ball.put(p, .2, .2, .2, 0, .05, -.72, 0x6ad8ff, 2 + hot); for (const z of [-.15, .1, .35]) X(.5, .5, .07, 0x49c8ff, 0, 0, z, 1.5); X(.26, .28, .4, 0xd8e4ff, 0, 0, .65); }
      if (w === 5) { X(.9, .62, 1.2, 0x3f5a4a, 0, .1, -.3); X(.96, .12, .25, G, 0, .1, -.85); for (const x of [-.28, 0, .28]) for (const y of [-.05, .25]) { Y(.13, .1, 0x14182a, x, y, -.92); X(.14, .14, .2, 0xff4a2a, x, y, -1, 1 + hot); } X(.3, .16, .5, 0xff4a2a, 0, .5, -.2); for (const k of [-1, 1]) X(.08, .5, .7, G, k * .5, .1, -.1); X(.5, .36, .4, 0x24382e, 0, .08, .5); }
    }
    function hero(s, time) {
      const p = s.p, X = B.box; if (p.inv > 0 && !p.down && !s.ult && Math.sin(time * 30) > .3) return;
      const ry = Math.atan2(Math.cos(p.aim), Math.sin(p.aim)), run = Math.min(1, Math.hypot(p.vx, p.vz) / 5), st = Math.sin(p.walk * 1.5) * .8 * run, lie = p.down > 0 ? clamp((3 - p.down) * 5, 0, 1) * (p.down < .3 ? p.down / .3 : 1) : 0;
      const win = s.won && s.over > .2 ? Math.abs(Math.sin(time * 7)) * .6 : 0;
      const m = joint(null, p.x - Math.cos(p.aim) * p.kick * .12, lie * .35 + Math.abs(st) * .1 + win, p.z - Math.sin(p.aim) * p.kick * .12, -lie * 1.45 - (p.kick * .05), ry), f = 0;
      const limb = (x, y, rx, w, h, d, c, tip, rz = 0) => { const j = joint(m, x, y, 0, rx, 0, rz); X.put(j, w, h, d, 0, -h / 2, 0, c, 1, f); X.put(j, w * 1.06, .22, d * 1.15, 0, -h, 0, tip, 1, f); };
      limb(-.22, .8, st, .34, .8, .38, 0x2f4f9a, 0xf0f0f0); limb(.22, .8, -st, .34, .8, .38, 0x2f4f9a, 0xf0f0f0);
      X.put(m, .95, .95, .52, 0, 1.27, 0, 0xff7a2f); X.put(m, .7, .72, .34, 0, 1.3, -.42, 0x2d6cdf); X.put(m, .5, .2, .1, 0, 1.15, -.62, 0xffc02e);
      const two = s.gun === 1, up = win ? -2.9 : lie ? -.4 : -1.5; limb(-.5, 1.62, up, .27, .8, .3, 0xff7a2f, 0xffcf9f, two || win ? 0 : .35); limb(.5, 1.62, up, .27, .8, .3, 0xff7a2f, 0xffcf9f, two || win ? 0 : -.3);
      const h = joint(m, 0, 2.15, 0, 0, 0, Math.sin(p.walk * .8) * .04); X.put(h, .84, .78, .8, 0, 0, 0, 0xffcf9f); X.put(h, .92, .32, .88, 0, .38, 0, 0xe23b3b); X.put(h, .92, .34, .3, 0, .05, -.32, 0x5a3520); X.put(h, .8, .1, .45, 0, .28, .6, 0xe23b3b);
      for (const k of [-1, 1]) X.put(h, .13, .18, .05, k * .18, 0, .41, 0x222222); X.put(h, .26, .07, .05, 0, -.2, .41, 0xb05a40);
      const kick = p.kick * (s.gun === 3 || s.gun === 1 ? .1 : .28), y = win ? 2.7 : 1.66;
      if (!lie) for (const k of two ? [-1, 1] : [0]) gun(joint(m, k ? -k * .52 : -.28, y, .95 - kick, -kick * .5 - (win ? .9 : 0), Math.PI, 0, two ? 1.1 : 1.28), s.gun, p.walk + time * 30 * p.spin, p.kick);
      if (p.down) for (let i = 0; i < 4; i++) { const a = time * 5 + i * TAU / 4; B.glow.put(joint(null, p.x + Math.cos(a) * .9, 1.5, p.z + .8 + Math.sin(a) * .9, 0, a), .22, .22, .22, 0, 0, 0, 0xffe04a, 1.6); }
      B.ring.put(null, 1, 1, 1, p.x, .07, p.z, 0x8ff4ff, 1);
      // 瞄準線：前方有敵人時變亮
      if (!p.down && !s.over) for (let i = 0; i < 12; i++) B.quad.put(null, p.lock ? .26 : .18, 1, 1.2, p.x, .065, p.z - 3 - i * 2, p.lock ? 0xffe04a : 0xffffff, p.lock ? 2.4 - i * .1 : 1.3 - i * .06);
    }
    function towerModel(p, lv, time, s) {
      const X = B.box, hurt = s ? s.tower.hurt * 3 : 0, hot = s && s.tower.hp < 35;
      for (const a of [0, .785]) { const j = joint(p, 0, 0, 0, 0, a); X.put(j, 2.5, .3, 2.5, 0, .15, 0, 0x6d7396, 1, hurt); X.put(j, 1.9, .3, 1.9, 0, .42, 0, 0x8a90b4, 1, hurt); X.put(j, 1.1, 1.1, 1.1, 0, 1.05, 0, 0xe8ecf8, 1, hurt); X.put(j, 1.5, .22, 1.5, 0, 1.66, 0, 0x8a90b4, 1, hurt); }
      const col = hot ? 0xff5040 : lv >= 2 ? 0x8af0ff : 0x4ad0ff; for (const a of [0, .785]) B.glow.put(joint(p, 0, .8, 0, 0, a), 1.16, .08, 1.16, 0, 0, 0, col, 1.2); for (let i = 0; i < 4; i++) { const j = joint(p, 0, 1.75, 0, 0, i * TAU / 4 + .785); X.put(joint(j, .68, .3, 0, 0, 0, -.25), .16, .7, .16, 0, 0, 0, 0xffc02e, 1, hurt); if (lv >= 1) B.glow.put(j, .18, .18, .18, .8, .72, 0, 0x6ab8ff, 1.5 + Math.sin(time * 9 + i) * .6); }
      B.gem.put(joint(p, 0, 2.45 + Math.sin(time * 2) * .06, 0, 0, time * 1.4), .44, .6, .44, 0, 0, 0, col, 1.5);
      if (lv >= 2) for (let i = 0; i < 6; i++) { const a = time * 1.2 + i * TAU / 6; B.glow.put(joint(p, Math.cos(a) * 1.55, 1.1 + Math.sin(time * 2 + i) * .3, Math.sin(a) * 1.55, a, a), .14, .14, .14, 0, 0, 0, 0xc8f8ff, 1.5); }
      if (lv >= 3) for (let i = 0; i < 4; i++) { const j = joint(p, 0, 0, 0, 0, i * TAU / 4); X.put(j, 1.2, .8, .14, 0, .6, 1.38, 0x3a62b8, 1, hurt); B.glow.put(j, .7, .08, .05, 0, .75, 1.46, 0x6ac8ff, 1.4); }
      if (lv >= 4) { const z = s && s.tower.target, a = z ? Math.atan2(z.x - C.TOWER.x, z.z - C.TOWER.z) : Math.PI + Math.sin(time) * .4; for (const k of [-1, 1]) { const j = joint(p, 0, 1.85, 0, 0, a); X.put(j, .32, .34, .7, k * .95, 0, 0, 0x4a5578); B.tube.put(j, .1, .1, .9, k * .95, 0, .65, 0xc8d2ea); B.glow.put(j, .2, .2, .1, k * .95, 0, 1.1, 0xff4a8a, 2); } }
    }

    // ---------- 特效 ----------
    let bits = [], dead = [], bolts = [], splats = [], shake = 0, cine = null, view = { x: 0, z: 0 }, lasers = [];
    const spark = o => { if (bits.length < 950) bits.push({ t: 0, life: .5, vx: 0, vy: 0, vz: 0, g: 0, size: .2, k: 'glow', col: 0xffffff, br: 1, ...o }); };
    const flash = (x, y, z, col, power, life = .14) => { const o = lamps.reduce((a, b) => (a.life - a.t) * a.power < (b.life - b.t) * b.power ? a : b); o.t = 0; o.life = life; o.power = power; o.l.color.set(col); o.l.position.set(x, y, z); };
    function goo(x, y, z, n, sp, dx = 0, dz = 0) { for (let i = 0; i < n; i++) spark({ k: 'box', x, y, z, vx: dx * rr(2, 8) + rr(-sp, sp), vy: rr(1, 7), vz: dz * rr(2, 8) + rr(-sp, sp), g: 20, life: rr(.5, 1), size: rr(.1, .26), col: 0x8dff3a, spin: rr(-9, 9) }); }
    function sparks(x, y, z, n, col, v = 9) { for (let i = 0; i < n; i++) { const a = rr(0, TAU), u = rr(.3, 1) * v; spark({ k: 'line', x, y, z, vx: Math.cos(a) * u, vy: rr(-.2, 1) * v * .8, vz: Math.sin(a) * u, g: 14, life: rr(.16, .38), size: .06, col, br: 2.4 }); } }
    function boom(x, z, r, y = .8, big = 1) {
      flash(x, 3, z + 1, 0xff8a30, 34 * r, .3); spark({ k: 'ball', x, y, z, life: .13, size: r * .42, col: 0xffe890, br: 1.8 });
      for (let i = 0; i < 9 * big; i++) { const a = rr(0, TAU), u = rr(.3, 1) * r; spark({ k: 'fire', x: x + Math.cos(a) * u * .4, y: y + rr(0, .6), z: z + Math.sin(a) * u * .4, vx: Math.cos(a) * u * 2.2, vy: rr(1, 4), vz: Math.sin(a) * u * 2.2, life: rr(.22, .48), size: r * rr(.22, .42), col: [0xffb030, 0xff6a18, 0xff3a08][i % 3], br: 1.25 }); }
      for (let i = 0; i < 4 * big; i++) spark({ k: 'ico', x, y, z, vx: rr(-1, 1) * r * 2.4, vy: rr(3, 9), vz: rr(-1, 1) * r * 2.4, g: 22, life: rr(.5, .9), size: rr(.1, .24), col: 0x4a4256 });
      sparks(x, y, z, 8 * big, 0xffc040, r * 4); spark({ k: 'ring', x, y: .1, z, life: .32, size: r * .4, grow: r * 3, col: 0xffd890, br: 1.3 });
    }
    function event(e, s) {
      const p = s.p;
      if (e.type === 'shot') {
        const c = Math.cos(e.a), n = Math.sin(e.a), off = e.gun === 1 ? e.side * .5 : .3, d = [2.6, 2.1, 2.7, 2.9, 2.5, 2.2][e.gun], x = e.x + c * d - n * off, z = e.z + n * d + c * off, col = [0xffa030, e.side > 0 ? 0x3fd8ff : 0xff4fa8, 0xff7a1e, 0xffc62e, 0x5ab8ff, 0xff9a40][e.gun];
        flash(x, 2, z, col, [70, 26, 90, 40, 60, 60][e.gun], e.gun === 3 || e.gun === 1 ? .05 : .11);
        const q = [.5, .24, .55, .34, .4, .4][e.gun]; spark({ k: 'ball', x, y: 1.66, z, life: .05, size: q * .6, col: 0xfff2c0, br: 1.8 }); for (let i = 0; i < (e.gun === 1 ? 3 : 6); i++) { const a = rr(0, TAU); spark({ k: 'line', x, y: 1.66, z, vx: c * 10 - n * Math.cos(a) * 12, vy: Math.sin(a) * 12, vz: n * 10 + c * Math.cos(a) * 12, life: .07, size: q * .22, col, br: 2 }); }
        if (e.gun === 1 || e.gun === 3) spark({ k: 'box', x: e.x + n * -.4, y: 1.7, z: e.z + c * .4, vx: -n * rr(2, 5) * (e.gun === 1 ? e.side : 1), vy: rr(3, 6), vz: c * rr(2, 5) * (e.gun === 1 ? e.side : 1) + 1, g: 20, life: .8, size: .11, long: 2.4, col: 0xffc93a, spin: 14, floor: true });
        if (e.gun === 0) spark({ k: 'hoop', x, y: 1.66, z, vx: c * 9, vz: n * 9, a: e.a, life: .2, size: .3, grow: 4, col: 0xffb050, br: 1.2 });
        if (e.path) bolts.push({ pts: [{ x, y: 1.66, z }, ...e.path.map(q => ({ x: q.x, y: 1.5 * Math.min(q.s, 2) + q.y, z: q.z }))], t: 0, life: .17, w: .07 });
        shake = Math.max(shake, [.16, .05, .24, .07, .16, .2][e.gun]);
      }
      if (e.type === 'zap') bolts.push({ pts: [{ x: 0, y: 2.5, z: C.TOWER.z }, ...e.path.map(q => ({ x: q.x, y: 1.5 * Math.min(q.s, 2) + q.y, z: q.z }))], t: 0, life: .2, w: .05 });
      if (e.type === 'hit') { const y = 1.5 * e.s; if (e.how === 'laser') return; goo(e.x + rr(-.3, .3) * e.s, y, e.z + .4 * e.s, e.how === 'gat' || e.how === 'neon' ? 2 : 4, 2.5); if (e.kind === 'bucket' || e.kind === 'giant' || e.kind === 'rock') sparks(e.x, y, e.z + .5 * e.s, 3, 0xffe080, 6); }
      if (e.type === 'clang') { if (Math.random() < .2) sparks(e.x, 4, e.z + 2, 4, 0xc080ff, 8); }
      if (e.type === 'bucket') spark({ k: 'bucket', x: e.x, y: 2.6, z: e.z, vx: e.dx * 6 + rr(-3, 3), vy: 9, vz: e.dz * 6, g: 20, life: 1.1, size: .5, col: 0xb8c2d0, spin: 12 });
      if (e.type === 'kill') {
        const z = e.z; if (z.kind === 'rock') { for (let i = 0; i < 12; i++) spark({ k: 'ico', x: z.x, y: z.y + 1, z: z.z, vx: rr(-7, 7), vy: rr(0, 8), vz: rr(-7, 7), g: 20, life: .8, size: rr(.15, .4), col: z.orb ? 0x9a50e0 : 0x7a7488 }); if (z.orb) boom(z.x, z.z, 1.6, z.y + 1); return; }
        const big = z.s > 1.5, k = clamp(e.knock, 4, 22); goo(z.x, 1.5 * z.s, z.z, big ? 26 : 7, big ? 6 : 3, e.dx, e.dz);
        if (splats.length > 45) splats.shift(); splats.push({ x: z.x + e.dx * .6, z: z.z + e.dz * .6, r: rr(.6, 1) * Math.min(z.s, 2.2), t: 0 });
        if (dead.length > 75) dead.shift(); if (e.how === 'zap') spark({ k: 'fire', x: z.x, y: 1.4, z: z.z, life: .18, size: 1, col: 0x3a7cff, br: 1 });
        dead.push({ z, x: z.x, y: z.y, zz: z.z, vx: e.dx * k * rr(.5, 1) + rr(-2, 2), vy: big ? 5 : rr(4, 7) + k * .28, vz: e.dz * k * rr(.5, 1), rx: 0, rz: 0, wx: -rr(3, 9), wz: rr(-5, 5), t: 0, face: z.face, burn: e.how === 'fire' });
        if (big) shake = Math.max(shake, .5);
      }
      if (e.type === 'boom') { boom(e.x, e.z, e.r, e.how === 'missile' ? 1 : .8, e.how === 'meteor' ? 1.5 : 1); shake = Math.max(shake, e.how === 'missile' ? .3 : e.how === 'nova' ? .3 : .62); }
      if (e.type === 'land') { boom(e.x, e.z, 2, .3); shake = .6; }
      if (e.type === 'upgrade') { const a = e.what === 'tower' ? C.TOWER : p; for (let i = 0; i < 34; i++) { const q = rr(0, TAU); spark({ k: 'glow', x: a.x + Math.cos(q) * 1.6, y: rr(0, 1), z: a.z + Math.sin(q) * 1.6, vy: rr(4, 10), life: rr(.5, 1), size: .14, col: e.what === 'tower' ? 0x5ac8ff : 0xffd040, br: 1.8 }); } spark({ k: 'ring', x: a.x, y: .1, z: a.z, life: .6, size: 1, grow: 9, col: 0xfff0a0, br: 1.4 }); }
      if (e.type === 'fence') { shake = Math.max(shake, .7); for (let i = 0; i < 16; i++) spark({ k: 'ico', x: e.f.side * 13, y: rr(.2, 2), z: e.f.z + rr(-3, 3), vx: -e.f.side * rr(1, 7), vy: rr(1, 5), g: 9, life: rr(.4, .9), size: rr(.15, .4), col: 0x8a88a0 }); }
      if (e.type === 'towerHit') shake = Math.max(shake, e.loud * .6);
      if (e.type === 'ouch' || e.type === 'down') { shake = Math.max(shake, .5); sparks(p.x, 1.5, p.z, 10, 0xff5050, 7); }
      if (e.type === 'boss') cine = { t: 0, life: 3 }; if (e.type === 'roar' || e.type === 'rage' || e.type === 'kingUlt') { shake = 1; for (let i = 0; i < 3; i++) spark({ k: 'ring', x: e.x, y: .2, z: e.z, life: .7 + i * .2, size: 2, grow: 20, col: e.type === 'roar' ? 0xffd0a0 : 0xff4050, br: 1.3 }); }
      if (e.type === 'slam') boom(e.x, e.z, 3);
      if (e.type === 'strike') { const m = e.m; if (m.kind === 'stomp') { shake = .9; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; spark({ k: 'ico', x: m.x + Math.cos(a) * m.r * .8, y: .2, z: m.z + Math.sin(a) * m.r * .8, vx: Math.cos(a) * 5, vy: rr(3, 7), vz: Math.sin(a) * 5, g: 18, life: .7, size: rr(.15, .4), col: 0x8a7a70 }); } spark({ k: 'ring', x: m.x, y: .12, z: m.z, life: .4, size: 1, grow: m.r * 2.4, col: 0xffa060, br: 1.5 }); } if (m.kind === 'spit') goo(m.x, .3, m.z, 14, 5); if (m.kind === 'ult') { shake = 1; for (let i = 0; i < 9; i++) { const x = rr(-12, 12), z = rr(-14, 6); if (Math.hypot(x - m.x, z - m.z) > m.r + 1.5) boom(x, z, 2.2); } } }
      if (e.type === 'bossDown') { cine = { t: 0, life: 2.4, end: true, x: e.x, z: e.z }; for (let i = 0; i < 7; i++) boom(e.x + rr(-3, 3), e.z + rr(-3, 3), rr(2, 4), rr(1, 6)); shake = 1.4; }
      if (e.type === 'ult') { shake = .5; for (const r of [1, 2]) spark({ k: 'ring', x: p.x, y: .1, z: p.z, life: .6, size: r, grow: 12, col: 0x8ae8ff, br: 1.5 }); }
      if (e.type === 'lost') { boom(0, C.TOWER.z, 4.5); boom(1, C.TOWER.z - 1, 3, 2); shake = 1.5; }
    }
    function drawBits(dt) {
      for (const b of bits) {
        b.t += dt; if (b.t > b.life) { b.out = true; continue; }
        b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.g && b.y < .08) { b.y = .08; b.vy *= -.35; b.vx *= .6; b.vz *= .6; }
        const f = 1 - b.t / b.life, q = b.size + (b.grow || 0) * b.t;
        if (b.k === 'box' || b.k === 'glow') B[b.k].put(joint(null, b.x, b.y, b.z, (b.spin || 0) * b.t, b.x * 9, 0), q * Math.min(1, f * 2), q * Math.min(1, f * 2), q * (b.long || 1) * Math.min(1, f * 2), 0, 0, 0, b.col, b.br);
        else if (b.k === 'line') seg(B.glow, b.x, b.y, b.z, b.x - b.vx * .035, b.y - b.vy * .035, b.z - b.vz * .035, b.size * f + .015, b.col, b.br);
        else if (b.k === 'ball') B.ball.put(null, q * f, q * f, q * f, b.x, b.y, b.z, b.col, b.br);
        else if (b.k === 'fire') B.fire.put(null, q * (.5 + f * .6), q * (.5 + f * .6), q * (.5 + f * .6), b.x, b.y, b.z, b.col, b.br * f);
        else if (b.k === 'ico') B.ico.put(null, q * f, q * f, q * f, b.x, b.y, b.z, b.col);
        else if (b.k === 'ring') B.ring.put(null, q, 1, q, b.x, b.y, b.z, b.col, b.br * (.3 + f));
        else if (b.k === 'hoop') B.ring.put(joint(null, b.x, b.y, b.z, 0, Math.PI / 2 - b.a, 0, 1, 'YXZ').multiply(joint(null, 0, 0, 0, Math.PI / 2)), q, 1, q, 0, 0, 0, b.col, b.br * f);
        else if (b.k === 'bucket') B.tube.put(joint(null, b.x, b.y, b.z, b.spin * b.t, b.t * 4), q, q, q * 1.25, 0, 0, 0, b.col);
      }
      bits = bits.filter(b => !b.out);
      for (const c of dead) {
        c.t += dt; c.vy -= 22 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.zz += c.vz * dt;
        if (c.y < .3 && c.vy < 0 && c.t > .1) { c.y = .3; c.vy *= -.3; c.vx *= .5; c.vz *= .5; c.wx *= .35; c.wz *= .35; c.flat = true; }
        c.rx += c.wx * dt; c.rz += c.wz * dt; if (c.flat) { const t = Math.round((c.rx - 1.5) / Math.PI) * Math.PI + 1.5; c.rx += (t - c.rx) * Math.min(1, dt * 9); }
        const f = clamp((1.5 - c.t) / .35, 0, 1); if (c.t > 1.5) { c.out = true; continue; }
        c.z.hurt = c.t < .08 ? 1 : 0; zombie(joint(joint(null, c.x, c.y + .9 * c.z.s * f, c.zz, c.rx, c.face, c.rz, c.z.s * f), 0, -1.1, 0), c.z, { arms: -2.6 + Math.sin(c.t * 20) * .4, w: c.t * 20 }); if (c.burn && Math.random() < .5) spark({ k: 'fire', x: c.x, y: c.y + 1, z: c.zz, vy: 2, life: .3, size: .4, col: 0xff7a1e });
      }
      dead = dead.filter(c => !c.out);
      for (const b of bolts) { b.t += dt; const f = 1 - b.t / b.life; if (f <= 0) { b.out = true; continue; } for (let i = 1; i < b.pts.length; i++) { const u = b.pts[i - 1], v = b.pts[i]; bolt(u.x, u.y, u.z, v.x, v.y, v.z, b.w * (.4 + f)); if (b.t < dt * 1.5) { spark({ k: 'fire', x: v.x, y: v.y, z: v.z, life: .16, size: .8, col: 0x3a7cff, br: 1 }); sparks(v.x, v.y, v.z, 3, 0x9ad4ff, 7); } } if (b.t < dt * 1.5 && b.pts[1]) flash(b.pts[1].x, 2.5, b.pts[1].z, 0x4a9cff, 60, .16); }
      bolts = bolts.filter(b => !b.out);
      for (const q of splats) { q.t += dt; const r = q.r * Math.min(1, q.t * 8) * clamp((7 - q.t) / 2, 0, 1); if (r > 0) B.disc.put(null, r, 1, r * .8, q.x, .045, q.z, 0x4f9a2a); } splats = splats.filter(q => q.t < 7);
    }

    // ---------- 一格 ----------
    function crate(x, y, z, col, t = 0) { const p = joint(null, x, y, z, 0, t); B.box.put(p, 1.5, 1.2, 1.3, 0, .6, 0, col); for (const k of [-1, 1]) B.box.put(p, .16, 1.26, 1.36, k * .55, .6, 0, 0xffc02e); B.box.put(p, 1.56, .16, 1.36, 0, 1.12, 0, 0xffc02e); B.glow.put(p, .3, .36, .1, 0, .75, .68, 0xfff2b0, 1.4); }
    function drawMarks(s, time) {
      const red = 0xff2a20, blink = .75 + .25 * Math.sin(time * 18);
      for (const m of s.marks) {
        const f = clamp(m.t / m.delay, 0, 1);
        if (m.shape === 'lane') { B.quad.put(null, m.r * 2, 1, m.z1 - m.z0, m.x, .06, (m.z0 + m.z1) / 2, red, blink); B.quad.put(null, m.r * 2, 1, (m.z1 - m.z0) * f, m.x, .08, m.z0 + (m.z1 - m.z0) * f / 2, 0xff6a20); for (const k of [-1, 1]) B.glow.put(null, .12, .04, m.z1 - m.z0, m.x + k * m.r, .1, (m.z0 + m.z1) / 2, red, 1.5); }
        else if (m.shape === 'half') {
          B.quad.put(null, 13.5, 1, 24, m.side * 6.75, .06, -4, red, blink); B.quad.put(null, 13.5 * f, 1, 24, m.side * 6.75 * f, .08, -4, 0xff6a20);
          if (m.on && s.boss) { const g = clamp((m.t - m.delay) / (m.hold || 1), 0, 1), b = s.boss, x = m.side * (1 + g * 12), z = 7 - g * 2, y = 2.3 * b.s; seg(B.glow, b.x, y, b.z + 1.6, x, .2, z, .3, 0xffd0e0, 2.2); seg(B.fire, b.x, y, b.z + 1.6, x, .2, z, .8, 0xff2050, 1.8); for (let i = 0; i < 4; i++) { const q = rr(.2, 1); spark({ k: 'fire', x: mix(b.x, x, q), y: .4, z: mix(b.z, z, q), vy: 3, life: .3, size: .6, col: 0xff4060, br: 1.1 }); } }
        } else if (m.shape === 'safe') { B.quad.put(null, 28, 1, 26, 0, .05, -4, red, blink * (.4 + f * .6)); B.disc.put(null, m.r, 1, m.r, m.x, .1, m.z, 0x30ff70, 1); B.disc.put(null, m.r, 1, m.r, m.x, .11, m.z, 0x30ff70, 1); B.ring.put(null, m.r, 1, m.r, m.x, .13, m.z, 0x9aff9a, 1.5); B.beam.put(null, m.r, 7, m.r, m.x, 3.5, m.z, 0x30ff70, .55); }
        else { const spit = m.kind === 'spit', c = spit ? 0xc040ff : red; B.disc.put(null, m.r, 1, m.r, m.x, .07, m.z, c, blink); B.disc.put(null, m.r * f, 1, m.r * f, m.x, .09, m.z, spit ? 0xe080ff : 0xff6a20); B.ring.put(null, m.r, 1, m.r, m.x, .11, m.z, c, 1.4); if (spit && f < 1) { const q = mix(m.sx, m.x, f), w = mix(m.sz, m.z, f); B.ico.put(null, .35, .35, .35, q, 1.6 + Math.sin(f * Math.PI) * 4 - f, w, 0xb060f0); } }
      }
    }
    function draw(s, dt, time) {
      used = 0; const p = s.p, X = B.box;
      for (const q of panels) { const f = s.fences.find(f => f.side === q.side && f.i === q.i); let tilt = 0, red = 0; if (f) { if (f.state === 'shake') { tilt = Math.sin(time * 34) * .07 + Math.min(.2, f.t * .06); red = .5 + .5 * Math.sin(time * 14); } if (f.state === 'down') { const u = Math.min(1, f.t / .35); tilt = mix(.2, 1.5, u * u); } } q.g.rotation.x = tilt; q.g.position.y = f && f.state === 'down' ? .06 : 0; q.mat.emissiveIntensity = red; }
      for (const z of outside) { if (s.fences.some(f => f.side === z.side && f.state === 'down' && Math.abs(f.z - z.z) < 3.2)) continue; const near = s.fences.some(f => f.side === z.side && f.state === 'shake' && Math.abs(f.z - z.z) < 3.4); zombie(joint(null, z.x - (near ? z.side * .7 : 0), 0, z.z, near ? .15 : .05, z.face), z, { w: time * (near ? 16 : 2.5) + z.phase, arms: -1.7 + Math.sin(time * (near ? 18 : 3) + z.phase) * .3 }); }
      for (const z of s.zs) {
        if (z.kind === 'rock') { const j = joint(null, z.x, z.y + 1.2, z.z, time * 5, 0, time * 3); if (z.orb) { B.ball.put(null, .8, .8, .8, z.x, z.y + 1.2, z.z, 0xb060ff, 1.5); B.fire.put(null, 1.3, 1.3, 1.3, z.x, z.y + 1.2, z.z, 0x9a30ff, 1); } else B.ico.put(j, 1.1, 1, 1.15, 0, 0, 0, 0x8a8498, 1, z.hurt > 0 ? .7 : 0); B.disc.put(null, .9, 1, .9, z.x, .07, z.z, 0x201020); B.ring.put(null, 1.1, 1, 1.1, z.x, .1, z.z, 0xff5030, 1.2); continue; }
        const b = z === s.boss; let o = { w: z.phase + (b ? (z.walk || 0) * .8 : s.t * z.v * 2.1 * (z.slow > 0 ? .5 : 1)), bite: z.biting ? s.t + z.phase : 0, time }, lean = .08, y = 0;
        if (b) {
          const a = z.act, wind = clamp(z.at / .9, 0, 1); o.arms = -.5 + Math.sin(time * 2) * .15; o.arms2 = o.arms;
          if (a === 'rock' || a === 'orb') { o.arms = o.arms2 = z.fired ? -1.2 : -1.2 - wind * 1.8; if (!z.fired) { const r = wind; (z.kind === 'king' ? B.ball : B.ico).put(null, r, r, r, z.x, 3.2 * z.s, z.z + 1, z.kind === 'king' ? 0xb060ff : 0x8a8498, z.kind === 'king' ? 1.5 : 1); } }
          if (a === 'stomp') { y = z.at < 1.2 ? Math.sin(clamp(z.at / 1.3, 0, 1) * Math.PI) * 2.4 : 0; o.arms = o.arms2 = -2.8; } if (a === 'charge' && z.at < 9) { lean = .45; o.w = time * 18; } if (a === 'enter' && z.fired || a === 'call' || a === 'ult') { o.arms = -2.7 + Math.sin(time * 16) * .2; o.arms2 = o.arms; } if (a === 'tired') { lean = .5; o.arms = o.arms2 = 0; }
          if (z.guard && a === 'ult') B.dome.put(null, 4, 7.6, 4, z.x, 0, z.z, 0xb050ff, 1.6);
          if (z.rage && Math.random() < .5) spark({ k: 'fire', x: z.x + rr(-2, 2), y: rr(2, 8), z: z.z + 1, vy: 4, life: .5, size: .7, col: 0xff4020 });
        }
        zombie(joint(null, z.x, y, z.z, lean, z.face, 0, z.s), z, o);
      }
      hero(s, time);
      if (!(s.over && !s.won)) towerModel(joint(null, C.TOWER.x, 0, C.TOWER.z, 0, 0, 0, .92), s.twr, time, s); else { X.put(joint(null, 0, 0, C.TOWER.z, 0, .4), 2.6, .5, 2.4, 0, .25, 0, 0x6d7396); B.ico.put(null, .8, .6, .8, .5, .6, C.TOWER.z - .3, 0xc8ccdc); if (Math.random() < .4) spark({ k: 'fire', x: rr(-1, 1), y: .6, z: C.TOWER.z + rr(-1, 1), vy: 3, life: .6, size: .6, col: 0xff6a1e }); }
      B.ring.put(null, 2.5, 1, 2.5, 0, .06, C.TOWER.z, s.tower.hp < 35 ? 0xff5040 : 0x4ad0ff, 1); if (s.twr >= 2) B.ring.put(null, 7.5, 1, 7.5, 0, .055, C.TOWER.z, 0x9aeaff, .55);
      if (s.tower.shield > 0 && !s.over) B.dome.put(null, 2.5, 3.1, 2.5, 0, 0, C.TOWER.z, 0x4aa8ff, .5 + s.tower.shield / 40 + s.tower.hurt);
      const w = s.tower.target; if (w && !w.dead) for (const k of [-1, 1]) { const a = Math.atan2(w.x, w.z - C.TOWER.z), x = Math.cos(a) * k * 1, z = C.TOWER.z - Math.sin(a) * k * 1; seg(B.glow, x + Math.sin(a) * 1.2, 1.96, z + Math.cos(a) * 1.2, w.x, 1.5 * w.s, w.z, .07, 0xffd0e8, 2.2); seg(B.fire, x + Math.sin(a) * 1.2, 1.96, z + Math.cos(a) * 1.2, w.x, 1.5 * w.s, w.z, .22, 0xff3a8a, 1.5); }
      for (const b of s.shots) {
        if (b.kind === 'missile') { const q = joint(null, b.x, b.y, b.z, Math.cos(b.t / b.life * Math.PI) * -.9, Math.atan2(b.tx - b.x0, b.tz - b.z0)); X.put(q, .22, .22, .7, 0, 0, 0, 0xf0f2fa); X.put(q, .24, .24, .2, 0, 0, .4, 0xff3a2a); X.put(q, .6, .06, .2, 0, 0, -.28, 0xff3a2a); B.glow.put(q, .18, .18, .3, 0, 0, -.5, 0xffb040, 2); spark({ k: 'ico', x: b.x, y: b.y, z: b.z, life: .32, size: .2, col: 0xc8c8dc }); continue; }
        const x = b.x, z = b.z, c = b.vx / b.v, n = b.vz / b.v;
        if (b.kind === 'cannon') { B.ball.put(null, .34, .34, .34, x, 1.66, z, 0xffe090, 2); B.fire.put(null, .75, .75, .75, x, 1.66, z, 0xff8a20, 1.3); seg(B.glow, x, 1.66, z, x - c * 2.4, 1.66, z - n * 2.4, .2, 0xffa030, 1.6); seg(B.fire, x, 1.66, z, x - c * 4.5, 1.66, z - n * 4.5, .42, 0xff6a10, 1.1); }
        else if (b.kind === 'neon') { const col = b.side > 0 ? 0x3fd8ff : 0xff4fa8; seg(B.glow, x, 1.66, z, x - c * 1.3, 1.66, z - n * 1.3, .11, col, 2.2); seg(B.fire, x + c * .1, 1.66, z + n * .1, x - c * 1.8, 1.66, z - n * 1.8, .26, col, .9); }
        else if (b.kind === 'gat') seg(B.glow, x, 1.66, z, x - c * 1.5, 1.66, z - n * 1.5, .1, 0xffc62e, 2.2);
        else if (b.kind === 'fire') { const f = b.t / b.life; for (let i = 0; i < 2; i++) { const q = .2 + f * rr(.5, .95); B.fire.put(null, q, q, q, x + rr(-.25, .25) - c * i * .5, 1.5 + rr(-.3, .4), z + rr(-.25, .25) - n * i * .5, [0xffd060, 0xff8a18, 0xff4a10][Math.min(2, Math.floor(f * 3))], 1.15 - f * .5); } }
      }
      const d = s.drop; if (d) {
        const fall = clamp(d.t / d.fall, 0, 1), y = (1 - fall) ** 1.2 * 20, late = d.t - d.fall > d.life - 6; B.beam.put(null, .95, 18, .95, d.x, 9, d.z, 0xffc040, late && Math.sin(time * 12) > 0 ? .25 : .85); crate(d.x, y, d.z, 0xd8402e, fall < 1 ? time : .2);
        if (fall < 1) { const q = joint(null, d.x, y + 3.6, d.z); for (let i = 0; i < 5; i++) X.put(joint(q, (i - 2) * .75, -(Math.abs(i - 2) ** 1.6) * .22, 0, 0, 0, -(i - 2) * .28), .8, .14, 2, 0, 0, 0, i % 2 ? 0xffffff : 0xff7a2f); } else { X.put(joint(null, d.x + 1.8, .15, d.z - 1.4, 0, .5), 2, .2, 1.5, 0, 0, 0, 0xff7a2f); }
        const n = 44, lit2 = d.hold / C.HOLD * n; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i / n * TAU, on = i < lit2; B.glow.put(joint(null, d.x + Math.cos(a) * C.HOLD_R, .09, d.z + Math.sin(a) * C.HOLD_R, 0, -a), on ? .34 : .16, .06, .3, 0, 0, 0, on ? 0xffe04a : 0xa08040, on ? 1.5 : .8); }
      }
      if (s.choice) for (const o of s.choice.list) { const g = o.what === 'gun', col = g ? 0xff5aa0 : 0x3aa8ff; crate(o.x, 0, o.z, g ? 0xc8326a : 0x2a62c8); B.beam.put(null, 1, 16, 1, o.x, 8, o.z, col, .7); B.ring.put(null, 1.9, 1, 1.9, o.x, .1, o.z, col, 1.3); const q = joint(null, o.x, 2.5 + Math.sin(time * 3) * .15, o.z, 0, g ? -1.25 + Math.sin(time * 1.5) * .4 : time); if (g) gun(joint(q, 0, 0, .5, 0, 0, 0, 1.25), s.gun + 1, time * 6, 0); else towerModel(joint(q, 0, -1, 0, 0, 0, 0, .55), s.twr + 1, time); }
      if (s.ult) for (const f of s.ult.falls) if (!f.done) { const u = f.t / .55, y = (1 - u) * 24, x = f.x + (1 - u) * 9, z = f.z - (1 - u) * 4; B.ball.put(null, .8, .8, .8, x, y + .8, z, 0xffa040, 1.6); B.fire.put(null, 1.5, 1.5, 1.5, x, y + .8, z, 0xff5a10, 1.3); seg(B.fire, x, y + .8, z, x + 5, y + 14, z - 2.2, 1.1, 0xff8a28, 1.2); seg(B.fire, x, y + .8, z, x + 2.6, y + 7.5, z - 1.1, 1.5, 0xff5a10, 1); B.ring.put(null, 2.5 * u + .5, 1, 2.5 * u + .5, f.x, .1, f.z, 0xffa040, 1.2); }
      drawMarks(s, time); drawBits(dt);
      for (const o of lamps) { o.t += dt; o.l.intensity = o.power * Math.max(0, 1 - o.t / o.life); }
      shake = Math.max(0, shake - dt * 2.6); view.x += (p.x * .42 - view.x) * Math.min(1, dt * 5); view.z += (clamp(p.z - 1, -10, 3) * .3 - view.z) * Math.min(1, dt * 4);
      const tall = s.def.boss ? 1 : 0; let cx = view.x, cy = 9.4 + tall * .5, cz = 12.4 + tall * 1.3 + view.z, lx = view.x, ly = .4 + tall * 1.5, lz = -3.6 + view.z;
      if (cine && s.boss) { cine.t += dt; const u = cine.t / cine.life, k = u >= 1 ? 0 : Math.min(1, u * 5, (1 - u) * 4), e = k * k * (3 - 2 * k) * .8, b = s.boss; cx = mix(cx, b.x * .6, e); cy = mix(cy, 4.5, e); cz = mix(cz, b.z + 14, e); lx = mix(lx, b.x, e); ly = mix(ly, 4.5, e); lz = mix(lz, b.z, e); if (u >= 1) cine = null; }
      const q = shake * shake * .5; cam.position.set(cx + rr(-q, q), cy + rr(-q, q), cz + rr(-q, q)); cam.lookAt(lx + rr(-q, q) * .5, ly, lz);
      for (const k in B) B[k].flush();
      if (quality > 0) composer.render(); else renderer.render(scene, cam);
    }
    function setQuality(n) {
      if (n === quality) return; quality = n; renderer.shadowMap.enabled = sun.castShadow = n > 1; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
      const k = n > 1 ? 1 : n ? .75 : .7; renderer.setSize(W * k, H * k, false); composer.setSize(W * k, H * k);
    }
    const v3 = new T.Vector3();
    return {
      draw, event, setQuality, get quality() { return quality; }, renderer,
      reset(level) { build(level); bits = []; dead = []; bolts = []; splats = []; shake = 0; cine = null; view.x = view.z = 0; },
      // 3D 位置換成畫面比例（0–1），放文字用
      at(x, y, z) { v3.set(x, y, z).project(cam); return { x: (v3.x + 1) / 2, y: (1 - v3.y) / 2, ok: v3.z < 1 }; }
    };
  }
  return { make };
})();
