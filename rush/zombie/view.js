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
      box: new Batch(cube, lit, 7000, { shadow: true, receive: true }), tube: new Batch(tubeG, lit, 300, { shadow: true }), ico: new Batch(new T.IcosahedronGeometry(1, 0), flat, 460, { shadow: true }),
      glow: new Batch(cube, glowM, 2600), ball: new Batch(new T.IcosahedronGeometry(1, 2), glowM, 340), gem: new Batch(new T.OctahedronGeometry(1, 0), glowM, 460),
      quad: new Batch(quadG, seeThrough(.36), 90, { order: 1 }), disc: new Batch(discG, seeThrough(.42), 190, { order: 2 }), ring: new Batch(ringG, seeThrough(.95), 110, { order: 3 }),
      fire: new Batch(new T.IcosahedronGeometry(1, 1), add(.5), 900, { order: 5 }), beam: new Batch(beamG, beamM, 24, { order: 4 }), dome: new Batch(new T.SphereGeometry(1, 28, 14, 0, TAU, 0, Math.PI / 2), add(.16), 3, { order: 6 })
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
    let soft = 1;
    function bolt(ax, ay, az, bx, by, bz, w, col = 0x4aa0ff) {
      const n = Math.max(3, Math.round(Math.hypot(bx - ax, bz - az) * 1.3)); let x = ax, y = ay, z = az;
      for (let i = 1; i <= n; i++) { const f = i / n, j = i < n ? .34 : 0, u = mix(ax, bx, f) + rr(-j, j), v = mix(ay, by, f) + rr(-j, j), q = mix(az, bz, f) + rr(-j, j); seg(B.glow, x, y, z, u, v, q, w, 0xd8f2ff, 1.3 + soft); seg(B.fire, x, y, z, u, v, q, w * 2.6, col, .5 + soft); x = u; y = v; z = q; }
    }

    // ---------- 場地 ----------
    let stage = null, panels = [], theme = -1, outside = [];
    const wire = document.createElement('canvas'); wire.width = wire.height = 64; const wc = wire.getContext('2d');
    wc.strokeStyle = '#fff'; wc.lineWidth = 7; wc.beginPath(); wc.moveTo(0, 0); wc.lineTo(64, 64); wc.moveTo(64, 0); wc.lineTo(0, 64); wc.stroke();
    const net = new T.CanvasTexture(wire); net.wrapS = net.wrapT = T.RepeatWrapping; net.repeat.set(9, 5.5); net.anisotropy = 8;
    function build(level) {
      const th = level > 5 ? 1 : 0, mark = th ? 0xd8b060 : 0xe8e8f0; if (th === theme) return; theme = th;
      if (stage) { scene.remove(stage); stage.traverse(o => { o.geometry?.dispose?.(); if (o.material && o.material.map !== net) o.material.dispose?.(); }); }
      stage = new T.Group(); scene.add(stage); panels = [];
      const pal = th ? { sky: 0x2a2440, fog: 0x3a3048, out: 0x4a4a3a, road: 0x5e5a68, far: 0x2c2838, roof: 0x221e2e, win: 0xff7a4a } : { sky: 0x23275a, fog: 0x34336c, out: 0x4a8a54, road: 0x6c6c76, far: 0x2e3362, roof: 0x262a55, win: 0xffd76a };
      scene.background = new T.Color(pal.sky); scene.fog = new T.Fog(pal.fog, 26, 78); sky.color.set(th ? 0xc0a8d8 : 0x9fb0ff); sun.color.set(th ? 0xffd8c0 : 0xcfd8ff);
      const parts = []; const bx = (w, h, d, c, x, y, z, k = 1) => parts.push([w, h, d, c, x, y, z, k]);
      bx(160, .2, 190, pal.out, 0, -.13, -45); bx(28, .1, 190, pal.road, 0, -.04, -45);
      for (const k of [-1, 1]) bx(.9, .24, 190, 0x8a8ca2, k * 14.2, .06, -45);
      if (th) { for (let z = 6; z > -60; z -= 8) { bx(27, .02, .18, 0x6a6672, 0, .025, z); } }
      // 三路之間的虛線
      for (const k of [-1, 1]) for (let z = 3; z > -60; z -= 3) bx(.24, .05, 1.9, mark, k * 4.6, .04, z, 1.3);
      for (let i = 0; i < 12; i++) for (const k of [-1, 1]) {
        const z = 7 - i * 6; bx(.2, 3.4, .2, 0x6a7398, k * 14, 1.7, z);
        if (i % 3 === 1) { bx(.22, 6, .22, 0x2c2f45, k * 15, 3, z); bx(1.4, .2, .3, 0x2c2f45, k * 14.4, 6, z); bx(.8, .22, .45, 0xfff0b8, k * 13.8, 5.84, z, 2.2); }
        if (i % 2) { const w = rr(4, 7), h = th ? rr(2.4, 4) : rr(3.4, 5.6), x = k * rr(27, 33); bx(w, h, 6, pal.far, x, h / 2, z); bx(w + .8, th ? .5 : 1, 6.8, pal.roof, x, h + .3, z); if (!th) bx(w * .6, 1, 5, pal.roof, x, h + 1.1, z); bx(.1, .8, .8, pal.win, x - k * (w / 2 + .05), h * .6, z + .6, .9); }
        else if (th) { bx(1.1, 1.3, 1.1, [0x8a4a34, 0x4a6a4a][i / 2 & 1], k * 16.2, .65, z + 1.5); if (i % 4 === 0) { const x = k * 22; for (const a of [-1, 1]) for (const b of [-1, 1]) bx(.25, 7, .25, 0x3a3644, x + a, 3.5, z + b); bx(3, 1.6, 3, 0x464052, x, 7.6, z); bx(.5, .4, .1, 0xfff0c0, x - k * 1.2, 7.7, z + 1.5, 2.6); } }
        else { bx(.5, 2, .5, 0x4a3a30, k * 19.5, 1, z + 2); bx(2.6, 2, 2.6, 0x2c6a48, k * 19.5, 2.9, z + 2); bx(1.7, 1.3, 1.7, 0x368055, k * 19.5, 4.3, z + 2); }
      }
      const cones = [[-13.4, -4], [13.4, -9]]; for (const [x, z] of cones) { if (th) { bx(1.6, .7, .8, 0x8a8468, x, .35, z); bx(1.2, .6, .7, 0x9a9478, x, 1, z); } else { bx(.95, .1, .95, 0xff8a2a, x, .07, z); bx(.5, .5, .5, 0xff8a2a, x, .35, z); bx(.36, .3, .36, 0xffffff, x, .7, z); bx(.24, .3, .24, 0xff8a2a, x, 1, z); } }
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
    // 每種殭屍固定的衣服、皮膚、褲子；普通殭屍才用隨機顏色
    const WEAR = { runner: [0xe8e04a, 0xa8e070, 0xc23a3a], bucket: [0x6a7488, 0x7fca58, 0x3a4050], shield: [0x24407e, 0x7fca58, 0x1c2848], spitter: [0x6a3a9a, 0xb070e0, 0x3a2458], bomber: [0x8a2a20, 0xe08a50, 0x4a2420], hopper: [0x12b8b0, 0x8ae070, 0xf0f4f8], giant: [0x9a4a30, 0x6fae52, 0x34405a], king: [0x4a2a7a, 0x8ad0a0, 0x2a1a44] };
    function zombie(p, z, o = {}) {
      const X = B.box, kind = z.kind, huge = z.s > 2, f = z.hurt > 0 ? (huge ? .2 : z.plate > 0 ? 0 : .5) : 0, L = z.look, st = o.still ? 0 : Math.sin(o.w || 0) * .65, sway = Math.sin((o.w || 0) * .5) * .08, wear = WEAR[kind];
      let skin = wear ? wear[1] : SKIN[L % 3], shirt = wear ? wear[0] : SHIRT[(L >> 3) % 5], pants = wear ? wear[2] : DARK;
      // 變慢或結冰：皮膚變藍，衣服保留原色，才認得出是哪一種
      if (z.rage) skin = 0xe0604a; if (z.slow > 0 && !f && !huge) { skin = 0x8ad8f0; if (!wear) shirt = 0x5a9ad0; }
      const limb = (x, y, rx, w, h, d, c, tip) => { const j = joint(p, x, y, 0, rx, 0, 0); X.put(j, w, h, d, 0, -h / 2, 0, c, 1, f); X.put(j, w * 1.06, .22, d * 1.15, 0, -h, 0, tip, 1, f); return j; };
      limb(-.22, .8, o.sit ? -1.4 : st, .34, .8, .36, pants, 0x2a2a35); limb(.22, .8, o.sit ? -1.55 : -st, .34, .8, .36, pants, 0x2a2a35);
      const fat = kind === 'bomber' ? 1.35 : kind === 'big' ? 1.2 : 1; X.put(p, .95 * fat, .95, .5 * fat * (kind === 'bomber' ? 1.5 : 1), 0, 1.27, 0, shirt, 1, f);
      const reach = o.arms ?? (kind === 'runner' ? .9 - st : kind === 'shield' && z.plate > 0 ? -1 : -1.45 + sway);
      limb(-.6 * fat, 1.68, reach, .26, .9, .28, shirt, skin); const hand = limb(.6 * fat, 1.68, o.arms2 ?? (kind === 'runner' ? .9 + st : reach), .26, .9, .28, shirt, skin);
      const h = joint(p, 0, 2.15, 0, (o.nod || 0) + (kind === 'runner' ? -.3 : 0), 0, ((L % 11) - 5) * .05 + sway + (o.roll || 0));
      X.put(h, .86, .8, .8, 0, 0, 0, skin, 1, f);
      const eye = kind === 'bomber' || z.rage ? 0xffe060 : 0xffffff;
      if (o.dizzy) for (const k of [-1, 1]) for (const a of [-.785, .785]) X.put(joint(h, k * .2, .09, .43, 0, 0, a), .3, .08, .06, 0, 0, 0, 0x1c1c28);
      else { X.put(h, .26, .28, .06, -.2, .1, .41, eye); X.put(h, .2, .2, .06, .2, .08, .41, eye); X.put(h, .1, .12, .06, -.18, .08, .44, 0x222222); X.put(h, .09, .1, .06, .2, .06, .44, 0x222222); }
      X.put(h, .44, .18, .06, 0, -.22, .41, kind === 'spitter' ? 0x9dff4a : 0x3c2740); X.put(h, .1, .1, .07, -.1, -.17, .43, 0xffffff); X.put(h, .1, .1, .07, .12, -.27, .43, 0xffffff);
      if (kind === 'bucket' && !z.bare) { const j = joint(h, 0, .46, 0, Math.PI / 2); B.tube.put(j, .56, .56, .72, 0, 0, 0, 0xc4cedc, 1, f); B.tube.put(j, .62, .62, .1, 0, 0, .34, 0x8a96aa, 1, f); B.tube.put(j, .58, .58, .08, 0, 0, -.2, 0x8a96aa, 1, f); }
      else if (kind === 'runner') { X.put(h, .92, .2, .88, 0, .26, 0, 0xe03030); X.put(h, .1, .14, .6, .3, .26, -.6, 0xe03030); X.put(p, .3, .5, .06, 0, 1.35, .27, 0xe03030, 1, f); }
      else if (kind === 'shield') { X.put(h, .98, .44, .94, 0, .34, 0, 0x24407e, 1, f); X.put(h, 1, .12, .3, 0, .14, .42, 0x16264e, 1, f); X.put(h, .2, .2, .06, 0, .36, .49, 0xffc02e); }
      else if (!huge && kind !== 'hopper' && kind !== 'bucket') X.put(h, .9, .16, .84, 0, .44, 0, 0x35304a, 1, f);
      // 大塊頭：吊帶褲和大拳頭
      if (kind === 'big') { X.put(p, 1.18, .42, .64, 0, .98, 0, DARK, 1, f); for (const k of [-1, 1]) X.put(p, .16, .7, .64, k * .34, 1.4, 0, DARK, 1, f); X.put(hand, .4, .36, .42, 0, -.95, 0, skin, 1, f); }
      // 盾牌：越打越破，從上面開始少一塊
      if (kind === 'shield' && z.plate > 0) {
        const q = z.plate / z.plateMax, j = joint(p, 0, 1.15, .92 - (z.hurt > 0 ? .12 : 0), -.06, 0, q < .34 ? .16 : 0), b = z.hurt > 0 ? 1.5 : 1;
        for (const [n, y] of [[0, -.6], [1, 0], [2, .6]]) { if (n === 2 && q < .34) { X.put(j, .5, .56, .14, -.38, y, 0, 0x5a9af0, b); continue; } X.put(j, 1.36, .58, .14, 0, y, 0, 0x5a9af0, b); for (const k of [-1, 1]) X.put(j, .12, .6, .2, k * .66, y, 0, 0xe8eef8, b); }
        X.put(j, 1.36, .1, .2, 0, -.9, 0, 0xe8eef8, b); if (q >= .34) { X.put(j, 1.36, .1, .2, 0, .9, 0, 0xe8eef8, b); X.put(j, .8, .2, .18, 0, .6, .02, 0x1a2444); } X.put(j, .42, .42, .2, 0, -.05, .02, 0xffc02e, b);
        if (q < .67) for (const [x, y, a] of [[-.3, .2, .7], [.1, .32, -.6], [.34, -.5, .8]]) X.put(joint(j, x, y, .09, 0, 0, a), .07, .55, .06, 0, 0, 0, 0x101830);
      }
      // 會換路的：頭上有左右箭頭牌，準備換路時跳動
      if (kind === 'hopper') { X.put(h, .92, .34, .88, 0, .36, 0, 0xf0f4f8, 1, f); X.put(p, .97, .18, .54, 0, 1.3, 0, 0xf0f4f8, 1, f); X.put(h, .1, .5, .1, 0, .72, 0, 0xf0f4f8); const q = z.hop ? 1 + Math.abs(Math.sin((o.time || 0) * 12)) * .4 : 1, d = z.hop ? Math.sign(z.hop.x - z.x) : 0, j = joint(h, 0, 1.2, 0, 0, -z.face || 0, 0, q); for (const k of d ? [d, d] : [-1, 1]) for (const u of [-1, 1]) B.glow.put(joint(j, k * .42, u * .12, 0, 0, 0, -u * k * .8), .44, .15, .15, 0, 0, 0, 0xffe84a, 1.3); B.glow.put(j, .6, .13, .13, 0, 0, 0, 0xffe84a, 1.3); }
      if (kind === 'bomber') { const b = .6 + .4 * Math.sin((o.time || 0) * 14); for (const y of [.95, 1.58]) X.put(p, 1.34, .1, 1.06, 0, y, 0, 0x2a2a35); X.put(p, .5, .5, .3, 0, 1.3, .52, 0x2a2a35); B.glow.put(p, .3, .3, .12, 0, 1.3, .68, 0xff3a1a, .8 + b * 2); X.put(h, .1, .4, .1, 0, .7, 0, 0xffc02e); B.glow.put(h, .18, .18, .18, 0, .95, 0, 0xffa030, 1 + b * 2); }
      if (kind === 'spitter') { B.ico.put(p, .5, .44, .4, 0, 1.22, .26, 0x9dff4a, 1, f); for (const k of [-1, 1]) B.ico.put(h, .2, .2, .2, k * .44, -.18, .2, 0x9dff4a, 1, f); const q = z.spits > 0 && z.spit < .6 ? 1.6 : 1; B.glow.put(h, .24 * q, .3 * q, .2 * q, 0, -.34, .46, 0x9dff4a, 1.1); }
      if (kind === 'giant') { for (const k of [-1, 1]) { X.put(p, .5, .3, .62, k * .62, 1.78, 0, 0x6a7088, 1, f); X.put(p, .12, .26, .12, k * .62, 2.02, 0, 0xffc02e); X.put(h, .14, .14, .5, k * .48, -.05, 0, 0x9aa0b8); } X.put(p, 1, .14, .56, 0, .86, 0, 0x3a2a20); X.put(p, .24, .2, .6, 0, .86, 0, 0xffc02e); }
      if (kind === 'king') {
        X.put(h, .94, .2, .9, 0, .48, 0, 0xffc02e, 1.15); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .785; X.put(h, .16, .36, .16, Math.cos(a) * .52, .72, Math.sin(a) * .5, 0xffc02e, 1.2); } B.glow.put(h, .16, .16, .08, 0, .5, .48, 0xff3a6a, 2);
        const c = joint(p, 0, 1.75, -.3, .16 + sway); X.put(c, 1.3, 1.7, .08, 0, -.8, -.05, z.rage ? 0xff4a20 : 0xb01a3a, 1, f); X.put(p, 1.24, .22, .66, 0, 1.76, 0, 0xf0e8f8, 1, f);
        const g = z.act === 'laser' || z.act === 'ult' ? 3 : 1.4; if (!o.dizzy) { B.glow.put(h, .27, .29, .04, -.2, .1, .44, 0xff3050, g); B.glow.put(h, .22, .22, .04, .2, .08, .44, 0xff3050, g); }
        X.put(hand, .1, .1, 2.2, 0, -.92, .3, 0xffc02e); B.ball.put(hand, .2, .2, .2, 0, -.92, 1.5, 0xc060ff, z.act === 'call' || z.act === 'orb' ? 2.4 : 1.3);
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
    }
    function hero(s, time) {
      const p = s.p, b = s.build, X = B.box, held = b.gun; if (p.inv > 0 && !p.down && Math.sin(time * 30) > .3) return;
      const ry = Math.atan2(Math.cos(p.aim), Math.sin(p.aim)), run = Math.min(1, Math.hypot(p.vx, p.vz) / 5), st = Math.sin(p.walk * 1.5) * .8 * run, lie = p.down > 0 ? clamp((3 - p.down) * 5, 0, 1) * (p.down < .3 ? p.down / .3 : 1) : 0;
      const win = s.won && s.over > .2 ? Math.abs(Math.sin(time * 7)) * .6 : 0;
      const m = joint(null, p.x - Math.cos(p.aim) * p.kick * .12, lie * .35 + Math.abs(st) * .1 + win, p.z - Math.sin(p.aim) * p.kick * .12, -lie * 1.45 - (p.kick * .05), ry), f = 0;
      const limb = (x, y, rx, w, h, d, c, tip, rz = 0) => { const j = joint(m, x, y, 0, rx, 0, rz); X.put(j, w, h, d, 0, -h / 2, 0, c, 1, f); X.put(j, w * 1.06, .22, d * 1.15, 0, -h, 0, tip, 1, f); };
      limb(-.22, .8, st, .34, .8, .38, 0x2f4f9a, 0xf0f0f0); limb(.22, .8, -st, .34, .8, .38, 0x2f4f9a, 0xf0f0f0);
      X.put(m, .95, .95, .52, 0, 1.27, 0, 0xff7a2f); X.put(m, .7, .72, .34, 0, 1.3, -.42, 0x2d6cdf); X.put(m, .5, .2, .1, 0, 1.15, -.62, 0xffc02e);
      const two = held === 1, up = win ? -2.9 : lie ? -.4 : -1.5; limb(-.5, 1.62, up, .27, .8, .3, 0xff7a2f, 0xffcf9f, two || win ? 0 : .35); limb(.5, 1.62, up, .27, .8, .3, 0xff7a2f, 0xffcf9f, two || win ? 0 : -.3);
      const h = joint(m, 0, 2.15, 0, 0, 0, Math.sin(p.walk * .8) * .04); X.put(h, .84, .78, .8, 0, 0, 0, 0xffcf9f); X.put(h, .92, .32, .88, 0, .38, 0, 0xe23b3b); X.put(h, .92, .34, .3, 0, .05, -.32, 0x5a3520); X.put(h, .8, .1, .45, 0, .28, .6, 0xe23b3b);
      for (const k of [-1, 1]) X.put(h, .13, .18, .05, k * .18, 0, .41, 0x222222); X.put(h, .26, .07, .05, 0, -.2, .41, 0xb05a40);
      const kick = p.kick * (held === 3 || held === 1 ? .1 : .28), y = win ? 2.7 : 1.66;
      if (!lie) for (const k of two ? [-1, 1] : [0]) {
        const q = joint(m, k ? -k * .52 : -.28, y, .95 - kick, -kick * .5 - (win ? .9 : 0), Math.PI, 0, (two ? 1.1 : 1.28) + b.evos.length * .12); gun(q, held, p.walk + time * 30 * p.spin, p.kick);
        // 進化後槍上多出的零件：煙火彩環、雷射水晶、旋轉刀環
        if (b.evos.includes('firework')) for (let i = 0; i < 3; i++) B.glow.put(q, .5, .5, .07, 0, .04, -.3 - i * .22, TONE[2 + i], 1.1);
        if (b.evos.includes('laser')) B.gem.put(joint(q, 0, .48, .1, Math.PI / 2, time * 3), .13, .4, .13, 0, 0, 0, 0x6ae0ff, 1.5);
        if (b.evos.includes('blades')) for (let i = 0; i < 3; i++) B.box.put(joint(q, 0, .04, -.95, 0, 0, time * 9 + i * TAU / 3), .12, .8, .06, 0, .3, 0, 0xe8f4ff, 1.2);
      }
      if (p.down) for (let i = 0; i < 4; i++) { const a = time * 5 + i * TAU / 4; B.glow.put(joint(null, p.x + Math.cos(a) * .9, 1.5, p.z + .8 + Math.sin(a) * .9, 0, a), .22, .22, .22, 0, 0, 0, 0xffe04a, 1.6); }
      B.ring.put(null, 1, 1, 1, p.x, .07, p.z, 0x8ff4ff, 1);
      // 瞄準線：前方有敵人時變亮
      if (!p.down && !s.over && !s.line.beam) for (let i = 0; i < 12; i++) B.quad.put(null, p.lock ? .26 : .18, 1, 1.2, p.x, .065, p.z - 3 - i * 2, p.lock ? 0xffe04a : 0xffffff, p.lock ? 2.4 - i * .1 : 1.3 - i * .06);
    }

    // ---------- 塔與圖示 ----------
    const ICE = 0x6ae0ff, TONE = [0xffa030, 0xff5a28, 0xff4fa8, 0x5affa0, 0xffe04a, 0x5ad8ff], GATE = { pierce: 0x3aa0ff, blast: 0xffa020, spread: 0xff6ab0, rapid: 0xffe04a, ice: 0x7af0ff, cannon: 0xff8a3a, zap: 0xb080ff, gun: 0xff4a5a, repair: 0x4af08a, charge: 0xff6a20 };
    // 塔：等級越高，水晶、砲管、電球越多，底座多一圈金邊
    function fort(p, id, time, lv = 1) {
      const b = (...q) => B.box.put(p, ...q), g = (...q) => B.glow.put(p, ...q), c = GATE[id], more = (lv - 1) * .14;
      for (const a of [0, .785]) { const j = joint(p, 0, 0, 0, 0, a); B.box.put(j, 1.9, .28, 1.9, 0, .14, 0, lv > 2 ? 0xffc02e : 0x5a607c); B.box.put(j, 1.4, .3, 1.4, 0, .42, 0, lv > 1 ? 0xffc02e : 0x8a90b4); B.glow.put(j, 1.44, .07, 1.44, 0, .44, 0, c, 1.3); }
      if (id === 'ice') {
        b(.9, .5, .9, 0, .8, 0, 0xdcecf8); B.gem.put(joint(p, 0, 1.9 + more, 0, 0, time), .42 + more, .95 + more, .42 + more, 0, 0, 0, 0x8aeaff, 1.25);
        const n = 2 + lv * 2; for (let i = 0; i < n; i++) { const a = i * TAU / n + .5; B.gem.put(joint(p, Math.cos(a) * .58, 1.15, Math.sin(a) * .58, Math.sin(a) * .5, 0, -Math.cos(a) * .5), .2, .5 + more, .2, 0, .2, 0, 0x6ad0f8, 1.1); }
        for (let i = 0; i < 4 + lv * 3; i++) { const a = time * 1.5 + i * TAU / (4 + lv * 3); g(.13, .13, .13, Math.cos(a) * 1.3, 1.2 + Math.sin(a * 2) * .5, Math.sin(a) * 1.3, 0xd8faff, 1.6); }
        if (lv > 2) for (const q of [-1, 1]) B.gem.put(joint(p, q * 1.05, 2.1 + Math.sin(time * 3 + q) * .12, 0, 0, -time), .2, .5, .2, 0, 0, 0, 0xc8f8ff, 1.4);
      }
      if (id === 'cannon') {
        b(1.15 + (lv > 1 ? .5 : 0), .55, 1.15, 0, .82, 0, 0x3a3f58); for (const q of [-1, 1]) b(.2, .8, .7, q * (lv > 1 ? .98 : .62), 1.25, 0, 0xffc02e);
        for (const [x, y, r] of [[[0, 1.5, 1]], [[-.44, 1.5, .85], [.44, 1.5, .85]], [[-.5, 1.42, .85], [.5, 1.42, .85], [0, 1.95, .85]]][lv - 1]) { const j = joint(p, x, y, 0, -.42, Math.PI, 0, r); B.tube.put(j, .42, .42, 1.5, 0, 0, .45, 0x4a5070); B.tube.put(j, .5, .5, .26, 0, 0, 1.12, 0xff8a1e); B.tube.put(j, .48, .48, .18, 0, 0, .1, 0xffc02e); B.ball.put(j, .3, .3, .14, 0, 0, 1.24, 0xffb040, 1.8); B.ico.put(j, .46, .46, .4, 0, 0, -.35, 0x3a3f58); }
      }
      if (id === 'zap') {
        b(.8, .45, .8, 0, .78, 0, 0x3a2a68); B.tube.put(joint(p, 0, 1.45, 0, Math.PI / 2), .16, .16, 1.3, 0, 0, 0, 0xd8dcf0); for (const [y, q] of [[1.1, .5], [1.45, .4], [1.78, .3]]) B.tube.put(joint(p, 0, y, 0, Math.PI / 2), q + more / 2, q + more / 2, .12, 0, 0, 0, 0xffc02e);
        const r = .34 + more * .6; B.ball.put(p, r, r, r, 0, 2.25, 0, 0xc8a0ff, 1.4); B.fire.put(p, r * 2, r * 2, r * 2, 0, 2.25, 0, 0x8a50ff, .7 + Math.sin(time * 17) * .3);
        if (lv > 1) for (let i = 0; i < lv + 1; i++) { const a = i * TAU / (lv + 1) + time * .8; B.tube.put(joint(p, Math.cos(a) * .9, .9, Math.sin(a) * .9, Math.PI / 2), .08, .08, .8, 0, 0, 0, 0xffc02e); B.ball.put(p, .19, .19, .19, Math.cos(a) * .9, 1.42, Math.sin(a) * .9, 0xc8a0ff, 1.8); }
      }
    }
    function bomb(p, time) { B.ball.put(p, 1.1, 1.1, 1.1, 0, 0, 0, 0x23264a, 1); B.ball.put(p, .22, .28, .1, -.44, .5, .9, 0xffffff, 1); B.box.put(p, .55, .4, .55, 0, 1.12, 0, 0x8a90b4); B.box.put(joint(p, .13, 1.45, 0, 0, 0, -.5), .15, .55, .15, 0, 0, 0, 0xffe0a0); const f = .26 + Math.sin(time * 20) * .05; B.ball.put(p, f, f, f, .34, 1.75, 0, 0xfff0a0, 2); B.fire.put(p, .6, .6, .6, .34, 1.75, 0, 0xff8a20, 1.2); }
    function shell(p, x, y, z, rz, k = 1) { const j = joint(p, x, y, z, 0, Math.PI / 2, 0, k).multiply(joint(null, 0, 0, 0, rz)); B.tube.put(j, .34, .34, 1, 0, 0, 0, 0xffc02e); B.tube.put(j, .25, .25, .4, 0, 0, .68, 0xff8a1e); B.tube.put(j, .13, .13, .3, 0, 0, .98, 0xff8a1e); }
    // 三向散射：三支分開的箭頭
    function fan(p, k = 1) { for (const a of [-.72, 0, .72]) { const q = joint(p, 0, -1 * k, 0, 0, 0, -a); B.glow.put(q, .26 * k, 1.5 * k, .2 * k, 0, 1.15 * k, 0, 0xff6ab0, 1.5); for (const u of [-1, 1]) B.glow.put(joint(q, u * .17 * k, 1.95 * k, 0, 0, 0, u * .75), .2 * k, .6 * k, .22 * k, 0, 0, 0, 0xffc0e0, 1.7); } }
    // 五角星
    function star(x, y, z, r, turn, k = 1.7, col = 0xffe860) { for (let i = 0; i < 5; i++) B.gem.put(joint(null, x, y, z, 0, 0, turn + i * TAU / 5), r * .36, r * .68, r * .2, 0, r * .32, 0, col, k); }
    function flake(p, r, k = 1.6) { for (let i = 0; i < 3; i++) { const q = joint(p, 0, 0, 0, 0, 0, i * Math.PI / 3); B.glow.put(q, r * .17, r * 2, r * .17, 0, 0, 0, 0xc8f6ff, k); for (const u of [-1, 1]) for (const v of [-1, 1]) B.glow.put(joint(q, v * r * .17, u * r * .66, 0, 0, 0, -u * v * .8), r * .13, r * .5, r * .13, 0, 0, 0, 0x7ae4ff, k); } }
    function zigzag(q, k = 1) { B.glow.put(joint(q, .04 * k, .38 * k, 0, 0, 0, -.6), .22 * k, .8 * k, .2, 0, 0, 0, 0xffe84a, 1.6); B.glow.put(q, .55 * k, .2 * k, .2, .02, .03, 0, 0xffe84a, 1.6); B.glow.put(joint(q, .02 * k, -.34 * k, 0, 0, 0, -.6), .18 * k, .8 * k, .2, 0, 0, 0, 0xffe84a, 1.6); }
    // 迴旋飛刃：四片彎刀加金色中心
    function disc(p, r, turn, k = 1) { for (let i = 0; i < 4; i++) { const q = joint(p, 0, 0, 0, 0, 0, turn + i * TAU / 4); B.box.put(q, r * .3, r * .8, r * .1, 0, r * .48, 0, 0xe8f4ff, 1.1); B.glow.put(joint(q, r * .1, r * .86, 0, 0, 0, -.7), r * .22, r * .55, r * .1, 0, 0, 0, 0x6affd8, k); } B.ball.put(p, r * .26, r * .26, r * .16, 0, 0, 0, 0xffc02e, 1.1); }
    // 大招「超級射擊」：金色的槍、三排子彈和背後的星芒，和介面上的大招圖示一致
    function power(x, y, z, k, time) {
      const q = joint(null, x, y, z, 0, 0, 0, k); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + time * .5, r = 1 + Math.sin(time * 8 + i * 2) * .08; B.gem.put(joint(q, -.35, 0, -.3, 0, 0, a), .2, .62 * r, .08, 0, .72, 0, 0xff4a18, 1.3); }
      B.box.put(q, 1.5, .55, .35, -.35, .2, 0, 0xffc820, 1.3); B.box.put(q, .5, .85, .33, -.8, -.4, 0, 0xffb010, 1.3); B.box.put(q, .28, .72, .42, .45, .2, 0, 0xfff0a0, 1.3); B.box.put(q, .2, .3, .2, -.38, -.2, 0, 0x8a4a10);
      for (const a of [-.48, 0, .48]) for (let i = 0; i < 2; i++) { const d = .55 + (time * 1.3 + i / 2) % 1 * 1.1; B.glow.put(joint(q, .5 + Math.cos(a) * d, .2 + Math.sin(a) * d, .1, 0, 0, a), .42, .2, .2, 0, 0, 0, 0xffe860, 1.6); }
    }
    // 每種門的大圖示
    function pick(g, x, z, time) {
      const id = g.id, turn = Math.sin(time * 1.6) * .3, y = 2.05;
      if (g.evo) {
        if (g.evo === 'firework') { gun(joint(null, x - .1, 1.75, z + .2, .5, -.85, 0, 1.7), 2, 0, .6); for (let i = 0; i < 9; i++) { const u = (time * .8 + i / 9) % 1, a = (i % 5 - 2) * .42; B.ball.put(null, .24, .24, .24, x + .9 + Math.sin(a + .5) * u * 2.3, 2.3 + Math.cos(a) * u * 1.5, z + .2, TONE[2 + i % 4], 1.6 * (1 - u) + .4); } }
        if (g.evo === 'laser') { const q = joint(null, x - 1.5, y, z + .2, 0, -Math.PI / 2, 0, 1.3); gun(q, 4, 0, .6); B.glow.put(null, 2.9, .34, .34, x + 1.75, y, z + .2, 0xd0f6ff, 1.5); B.fire.put(null, 1.9, .7, .6, x + 1.7, y, z + .2, 0x3ab8ff, 1); for (const u of [1.1, 2, 2.9]) B.box.put(null, .2, 1.6, 1, x + u, y - .1, z - .4, 0x7fca58); }
        if (g.evo === 'blades') { disc(joint(null, x - 1.55, y - .15, z + .2), 1.35, time * 5); disc(joint(null, x + 1.55, y + .25, z + .2), 1.35, -time * 5); }
        for (let i = 0; i < 5; i++) star(x - 3 + i * 1.5, 3.55 + Math.sin(time * 4 + i * 2) * .22, z + .6, .34 + .1 * Math.sin(time * 7 + i), time + i); return;
      }
      if (id === 'gun') { const n = Math.min(C.MAX_GUN, g.lv); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + time * .3; B.fire.put(joint(null, x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.1, z - .7, 0, 0, a), .9, .16, .1, 0, 0, 0, 0xffc040, .7); } for (const k of n === 1 ? [-.8, .8] : [0]) gun(joint(null, x + .1 + k * .5, y + .2 - k, z + .2, .12, -Math.PI / 2 + turn * .5, 0, n === 1 ? 1.45 : 1.75), n, time * 6, 0); }
      if (id === 'pierce') { const q = joint(null, x, y, z, 0, .25, 0, 1.15); for (const u of [-1.5, -.55, .4]) { B.box.put(q, .2, 1.8, 1.4, u, 0, 0, 0x7fca58); B.glow.put(q, .24, .75, .65, u, 0, 0, 0xfff0a0, 1.3); } shell(q, 1.35, 0, 0, 0, 1.15); B.glow.put(q, 3.1, .22, .22, -.8, 0, 0, 0xffe080, 1.7); }
      if (id === 'blast') { bomb(joint(null, x, y, z, 0, turn), time); for (let n = 0; n < 8; n++) { const a = n * .785; B.fire.put(null, .65, .65, .65, x + Math.cos(a) * 1.9, y + Math.sin(a) * 1.35, z - .6, n % 2 ? 0xff6a18 : 0xffb030, .9); } }
      if (id === 'spread') fan(joint(null, x, y - .1, z), 1.15);
      // 射速：一排連續的子彈、速度線與閃電
      if (id === 'rapid') {
        for (let i = 0; i < 3; i++) { const u = (time * 1.1 + i / 3) % 1, px = x - 2.4 + u * 4.8; shell(null, px, 1.25, z + .3, 0, .78); for (const v of [-.18, .18]) B.glow.put(null, .5, .09, .09, px - .75, 1.25 + v, z + .3, 0xfff0a0, 1.4); }
        for (const a of [-1.3, 1.3]) zigzag(joint(null, x + a, 2.95, z));
      }
      // 防線補格：一段防守線、兩格新的藍格子和綠色加號
      if (id === 'repair') { for (const q of [-1, 1]) { B.box.put(null, 2, .5, .5, x + q * 1.15, .45, z + .2, 0x8a90b4); B.box.put(null, 1.5, .4, .45, x + q * 1.15, .9, z + .2, 0xffc02e); B.glow.put(null, .95, 1.15, .2, x + q * 2, 2.3, z + .2, 0x28b8ff, 1.3); B.box.put(null, 1.15, 1.35, .1, x + q * 2, 2.3, z + .08, 0xffffff); } const k = 1 + Math.sin(time * 5) * .08; B.glow.put(null, 1.7 * k, .55 * k, .3, x, 2.3, z + .4, 0x50ff90, 1.4); B.glow.put(null, .55 * k, 1.7 * k, .3, x, 2.3, z + .4, 0x50ff90, 1.4); }
      // 大招集滿：超級射擊，外面繞滿一圈能量
      if (id === 'charge') { power(x - .2, y, z + .3, .95, time); const n = 24, k = (time * .9 % 1.3) * n; for (let i = 0; i < n; i++) { const a = Math.PI / 2 - i / n * TAU, on = i < k; B.glow.put(joint(null, x + Math.cos(a) * 1.75, y + Math.sin(a) * 1.6, z + .1, 0, 0, a), .26, .34, .16, 0, 0, 0, on ? 0xffc830 : 0x6a5040, on ? 1.5 : .8); } }
      if (g.fort) fort(joint(null, x, .6, z, 0, 0, 0, 1.25), id, time, g.lv);
    }
    const mini = (id, x, y, z, k, time) => { if (id === 'blast') bomb(joint(null, x, y - .12 * k, z, 0, 0, 0, .62 * k), time); if (id === 'spread') fan(joint(null, x, y - .1, z), .62 * k); if (id === 'pierce') { const q = joint(null, x, y, z, 0, .2, 0, .5 * k); for (const u of [-1, -.1]) B.box.put(q, .25, 1.7, 1, u, 0, 0, 0x7fca58); shell(q, .9, 0, 0, 0, 1.2); B.glow.put(q, 2.4, .25, .25, -.6, 0, 0, 0xffe080, 1.6); } if (id === 'rapid') zigzag(joint(null, x, y, z), .8 * k); };
    // 門上的招牌：塔是左中右三格、亮起的是位置；可進化是兩個圖示相加；其餘是玩家自己的槍。上方 1～3 顆星是拿到後的等級
    function sign(g, x, y, z, time, s) {
      if (g.fort) for (const i of [0, 1, 2]) { const on = i === g.lane, u = x + (i - 1) * 1.75; B.box.put(null, 1.5, 1.05, .2, u, y, z, on ? 0xffffff : 0x6a74b8); if (on) { B.glow.put(null, 1.34, .9, .22, u, y, z + .03, GATE[g.id], 1.5); B.box.put(null, .7, .22, .2, u, y - .28, z + .14, 0x20244a); B.box.put(null, .32, .55, .2, u, y + .02, z + .14, 0x20244a); } }
      else if (g.evo) { const [a, b] = Object.keys(C.EVOS[g.evo].need); mini(a, x - 2.05, y, z + .2, 1, time); for (const [w, h] of [[.75, .2], [.2, .75]]) B.glow.put(null, w, h, .2, x - .55, y, z + .1, 0xffffff, 1.3); mini(b, x + .95, y, z + .2, 1, time); star(x + 2.75, y, z + .2, .62, Math.sin(time * 3) * .3); }
      else if (g.id === 'repair') for (let i = 0; i < 6; i++) B.glow.put(null, .62, .8, .2, x - 2.25 + i * .9, y, z, i > 3 ? 0x50ff90 : 0x28b8ff, i > 3 && Math.sin(time * 7) > 0 ? 1.8 : 1.1);
      else if (g.id === 'charge') for (let i = 0; i < 3; i++) power(x + (i - 1) * 2, y, z + .1, .5, time + i * .3);
      else { gun(joint(null, x - .5, y, z + .2, 0, -Math.PI / 2, 0, 1), s.build.gun, 0, 0); if (g.id === 'gun') for (const v of [-.22, .22]) for (const q of [-1, 1]) B.glow.put(joint(null, x + 2.3 + q * .2, y + v, z + .2, 0, 0, -q * .75), .6, .17, .2, 0, 0, 0, 0x50ff90, 1.5); }
      const lv = g.id === 'gun' ? 0 : g.lv; if (lv) { B.box.put(null, 4.5, 1.3, .5, x, y + 1.42, z - .5, 0x232850); for (let i = 0; i < 3; i++) { const on = i < lv, last = i === lv - 1; star(x + (i - 1) * 1.35, y + 1.36, z - .1, on ? .62 + (last ? Math.sin(time * 6) * .06 : 0) : .52, 0, on ? 1.4 : .5, on ? 0xffe040 : 0x7a86c0); } }
    }

    // ---------- 守住防線 ----------
    // 火力全開時的金紅色火焰；快結束時閃爍
    let fading = 1;
    function fury(x, z, r, time) { for (let i = 0; i < 7; i++) { const a = time * 5 + i * TAU / 7, u = (time * 1.8 + i * .31) % 1; B.gem.put(null, .2 * (1.2 - u), .46 * (1.2 - u) * fading, .2 * (1.2 - u), x + Math.cos(a) * r, .3 + u * 1.5, z + Math.sin(a) * r, i % 2 ? 0xffb020 : 0xff5a18, 1.4); } }
    const chev = (x, z, w, col, k) => { const j = joint(null, x, .07, z); for (const q of [-1, 1]) B.glow.put(joint(j, q * w * .32, 0, 0, 0, q * .75), w * .9, .05, w * .24, 0, 0, 0, col, k); };
    // 站在遠處預告的殭屍：新登場的排在最前面
    function preview(s, i, time) {
      const l = s.line, kinds = Object.keys(s.def.waves[l.wave].mix), x = C.LINE.lanes[i];
      for (let n = 0; n < 12; n++) { const look = (i * 97 + n * 7919) % 100000, kind = s.def.fresh && !l.wave && n > 0 && n < 4 ? s.def.fresh : kinds[n % kinds.length]; zombie(joint(null, x - 3.4 + n % 5 * 1.7, 0, -26 - Math.floor(n / 5) * 2.2, .05, Math.sin(n * 3) * .2), { kind, look, hurt: 0, slow: 0, s: 1, plate: kind === 'shield' ? 1 : 0, plateMax: 1 }, { w: time * 2 + n, time }); }
    }
    function lineScene(s, time) {
      const l = s.line, L = C.LINE; fading = l.rage > 0 && l.rage < 1.2 && Math.sin(time * 26) > 0 ? .35 : 1; const flashing = l.hurt > 0 || s.over && !s.won;
      L.lanes.forEach((x, i) => {
        const bad = l.danger[i] > 0, c = bad || flashing ? 0xff1408 : 0x08a8ff, k = bad ? 1.5 + Math.sin(time * 12) * .4 : 1.5, f = s.build.forts[i];
        if (bad) B.quad.put(null, 8.8, 1, 26, x, .05, L.z - 13, 0xff2a18, .85 + Math.sin(time * 12) * .35);
        B.glow.put(null, 9.1, .1, .5, x, .08, L.z, c, k); B.quad.put(null, 9.2, 1, 2, x, .06, L.z, c, .9); for (const y of [.5, .85]) B.glow.put(null, 8.6, .11, .11, x, y, L.z, c, k);
        for (const q of [-1, 1]) { B.box.put(null, 2, .5, .55, x + q * 2.9, .25, L.z + .6, 0x8a90b4); B.box.put(null, 1.2, .35, .5, x + q * 2.9, .66, L.z + .6, bad ? 0xe04a3a : 0xffc02e); }
        if (f) { const [a, b] = L.towers[i], t = l.kick[i]; fort(joint(null, a, 0, b + t * .3, -t * .09, 0, 0, .9 + t * .05), f.id, time, f.lv); if (l.rage > 0) fury(a, b, 1.5, time + i); }
      });
      for (const x of [-13.6, -4.6, 4.6, 13.6]) { B.box.put(null, .7, 1.3, .7, x, .65, L.z, 0x6a7096); B.box.put(null, .95, .25, .95, x, .12, L.z, 0x4a5078); B.glow.put(null, .55, .36, .55, x, 1.48, L.z, flashing ? 0xff3a20 : 0x4ae4ff, 1.5); }
      // 鐵網：快倒時上方有紅色驚嘆號，倒下後地上有箭頭指向進來的方向
      for (const f of s.fences) {
        if (f.state === 'shake') { const j = joint(null, f.side * 13.2, 4.4 + Math.abs(Math.sin(time * 8)) * .4, f.z); B.box.put(j, 1.1, 2, .3, 0, 0, -.1, 0xffffff); B.glow.put(j, .36, .95, .3, 0, .3, .08, 0xff2818, 1.5); B.glow.put(j, .36, .32, .3, 0, -.6, .08, 0xff2818, 1.5); }
        if (f.state === 'down' && f.t < 6) for (let n = 0; n < 2; n++) { const j = joint(null, f.side * (12.6 - n * 1.3 - time * 2 % 1.3), .09, f.z, 0, -f.side * Math.PI / 2); for (const q of [-1, 1]) B.glow.put(joint(j, q * .4, 0, 0, 0, q * .75), 1.2, .05, .34, 0, 0, 0, 0xff5030, 1.5); }
      }
      if (l.phase === 'gate') {
        for (const i of l.focus) {
          for (let n = 0; n < 3; n++) chev(L.lanes[i], -18 - n * 3 + time * 3 % 3, 3.4, 0xff5030, 1.8);
          preview(s, i, time);
        }
        // BOSS 關第一次選門：BOSS 在遠處等著
        if (s.def.boss && !s.boss) { const k = C.KINDS[s.def.boss]; zombie(joint(null, 0, 0, -34, .08, Math.sin(time) * .15, 0, k.s), { kind: s.def.boss, s: k.s, look: 5, hurt: 0, slow: 0, face: 0 }, { still: true, arms: -.4 + Math.sin(time * 2) * .2 }); }
      }
      if (l.gates) {
        const late = l.hurry < 4, near = l.gates.reduce((a, b) => Math.abs(b.x - s.p.x) < Math.abs(a.x - s.p.x) ? b : a);
        for (const g of l.gates) {
          const on = g === near, c = GATE[g.id], k = (on ? 1.7 : 1) * (late && Math.sin(time * 16) > 0 ? 1.4 : 1), w = on ? 3.75 : 3.5, h = on ? 4.8 : 4.4, x = g.x, z = L.gateZ;
          for (const q of [-1, 1]) { B.box.put(null, .7, h, .8, x + q * w, h / 2, z, 0x5a5f88); B.box.put(null, 1.05, .4, 1.2, x + q * w, .2, z, 0x8a90b4); B.glow.put(null, .2, h - .6, .12, x + q * (w - .05), h / 2, z + .45, c, k); }
          const up = .25; B.box.put(null, w * 2 + 1, 1.7 + up, .9, x, h + .3 + up / 2, z, g.evo ? 0x8a3a10 : on ? 0x5a3a14 : 0x2c3160); for (const y of [h + 1.2 + up, h - .6]) B.glow.put(null, w * 2 + 1, .15, .14, x, y, z + .45, c, k);
          B.quad.put(joint(null, x, h / 2 - .3, z - .25, Math.PI / 2), w * 2 - .8, 1, h - .6, 0, 0, 0, c, on ? 1.1 : .6); B.quad.put(null, w * 2 - .8, 1, 2.6, x, .07, z + 1.2, c, on ? 1.5 : .8);
          if (on) B.ring.put(null, 2.3, 1, 2.3, x, .1, z + .6, 0xffe080, 1.4);
          if (g.evo) for (let n = 0; n < 10; n++) B.glow.put(null, .16, .4, .16, x - 3 + n * .67, .6 + (time * 2 + n * .37) % 1 * 3.4, z + .6, 0xffe080, 1.6);
          sign(g, x, h + .42, z + .55, time, s); pick(g, x, z + .5, time);
        }
      }
      for (const o of l.items) {
        const y = Math.max(0, 1 - o.t / .5) * 14, left = L.itemLife - o.t; if (left < 2.8 && Math.sin(time * (left < 1.3 ? 34 : 20)) > .25) continue;
        const c = o.kind === 'freeze' ? ICE : 0xff5a28, q = joint(null, o.x, 1.5 + y + Math.sin(time * 4) * .15, o.z, 0, time * 1.5);
        B.beam.put(null, .8, 12, .8, o.x, 6, o.z, c, .6); B.ring.put(null, 1.7, 1, 1.7, o.x, .1, o.z, c, 1.4); B.disc.put(null, 1.6, 1, 1.6, o.x, .07, o.z, c);
        if (o.kind === 'freeze') flake(joint(null, o.x, 1.9 + y, o.z, 0, Math.sin(time * 2) * .5), 1.25); else { bomb(joint(q, 0, .2, 0, 0, 0, 0, .95), time); for (let n = 0; n < 6; n++) { const a = n * TAU / 6 + time; B.fire.put(null, .45, .45, .45, o.x + Math.cos(a) * 1.4, 1.7 + y + Math.sin(a) * 1.1, o.z - .4, n % 2 ? 0xff6a18 : 0xffb030, .8); } }
      }
      // 塔的子彈：冰晶、砲彈、電球，和玩家的火光彈分得出來；等級越高越大，三級時旁邊多兩顆小的
      for (const b of l.bolts) {
        const k = (b.hot ? 1.45 : 1) * (.85 + b.lv * .15), c = Math.cos(b.a), n = Math.sin(b.a), x = b.x, y = 1.5, z = b.z;
        if (b.id === 'ice') { B.gem.put(joint(null, x, y, z, Math.PI / 2, time * 9), .3 * k, .85 * k, .3 * k, 0, 0, 0, 0xa8f4ff, 1.6); seg(B.fire, x, y, z, x - c * 3, y, z - n * 3, .34 * k, 0x3ac8ff, 1); }
        if (b.id === 'cannon') { B.ball.put(null, .42 * k, .42 * k, .42 * k, x, y, z, 0x2a2e4a, 1); B.glow.put(joint(null, x, y, z, 0, 0, time * 12), .3 * k, .3 * k, .9 * k, 0, 0, 0, 0xff8a20, 1.5); seg(B.fire, x, y, z, x - c * 2.2, y, z - n * 2.2, .34 * k, b.hot ? 0xff5a10 : 0xff8a40, .6); }
        if (b.id === 'zap') { B.ball.put(null, .42 * k, .42 * k, .42 * k, x, y, z, 0xd0b0ff, 1.8); B.fire.put(null, .85 * k, .85 * k, .85 * k, x, y, z, 0x8a50ff, 1); for (let i = 0; i < 2; i++) { const a = rr(0, TAU); seg(B.glow, x, y, z, x + Math.cos(a) * 1.1 * k, y + rr(-.7, .7), z + Math.sin(a) * 1.1 * k, .07, 0xe0d0ff, 2); } }
        if (b.lv > 2) for (const q of [-1, 1]) B.ball.put(null, .17, .17, .17, x + q * .7 * Math.cos(time * 12), y + Math.sin(time * 12) * q * .5, z, GATE[b.id], 1.7);
      }
      // 大招剩餘時間：腳下一圈遞減的光環
      if (l.rage > 0 && !s.p.down) { const p = s.p, n = 36, left = l.rage / L.rage * n; for (let i = 0; i < n; i++) if (i < left) { const a = -Math.PI / 2 + i / n * TAU; B.glow.put(joint(null, p.x + Math.cos(a) * 1.7, .1, p.z + Math.sin(a) * 1.7, 0, -a), .34, .08, .27, 0, 0, 0, left < n * .25 ? 0xff4a20 : 0xffc830, 1.7); } fury(p.x, p.z, 1.05, time); }
      if (l.freeze > 0) for (const z of s.zs) if (!z.dead && z.kind !== 'rock' && z !== s.boss && z.z > -21) B.ico.put(joint(null, z.x, .2, z.z, 0, z.phase), .95 * z.s, .35, .95 * z.s, 0, 0, 0, 0xa8ecff);
      // 會換路的殭屍：換路前地上有一排箭頭指向隔壁，終點有圈
      for (const z of s.zs) if (z.hop && !z.dead) { const d = Math.sign(z.hop.x - z.x), n = Math.max(1, Math.floor(Math.abs(z.hop.x - z.x) / 1.7)), run = time * 9 % n; for (let i = 1; i <= n; i++) { const j = joint(null, z.x + d * i * 1.7, .1, z.z, 0, d * Math.PI / 2), k = Math.abs(i - 1 - run) < 1.2 ? 1.7 : .9; for (const q of [-1, 1]) B.glow.put(joint(j, q * .36, 0, 0, 0, q * .75), 1.05, .06, .32, 0, 0, 0, 0xffe020, k); } B.ring.put(null, 1, 1, 1, z.hop.x, .12, z.z, 0xffe84a, 1.5); B.disc.put(null, 1, 1, 1, z.hop.x, .09, z.z, 0xffe020, 1); }
      // 貫穿雷射與迴旋飛刃
      if (l.beam && !s.p.down) { const p = s.p, w = l.beam, z = p.z - 2.6, n = 28, hot = l.rage > 0, col = hot ? 0xff9a20 : 0x28a0ff, flick = 1 + Math.sin(time * 50) * .12; B.glow.put(null, .17 * w * flick, .17 * w * flick, n, p.x, 1.6, z - n / 2, hot ? 0xfff0b0 : 0xc8f4ff, 1.5); for (let i = 0; i < 7; i++) B.fire.put(null, .42 * w * flick, .42 * w, 2.5, p.x, 1.6, z - 2 - i * 4, col, .8); for (let i = 0; i < 5; i++) { const u = (time * 2 + i / 5) % 1; B.ring.put(joint(null, p.x, 1.6, z - u * n, Math.PI / 2), .6 * w, 1, .6 * w, 0, 0, 0, col, 1.3); } B.quad.put(null, 1.3 * w, 1, n, p.x, .07, z - n / 2, col, .9); }
      for (const b of l.blades) { const r = b.big ? 1.9 : 1.3; disc(joint(null, b.x, 1.3, b.z, -Math.PI / 2), r, time * 22 * b.side, 1.4); B.ring.put(null, r * 1.05, 1, r * 1.05, b.x, 1.3, b.z, b.big ? 0xffb040 : 0x6affd8, 1.1); B.disc.put(null, r, 1, r, b.x, .06, b.z, 0x102030, 1); }
    }

    // ---------- 特效 ----------
    let bits = [], dead = [], bolts = [], splats = [], shake = 0, cine = null, view = { x: 0 }, portals = [], bossBack = 0, heat = 0; const peak = {};
    const spark = o => { if (bits.length < 950) bits.push({ t: 0, life: .5, vx: 0, vy: 0, vz: 0, g: 0, size: .2, k: 'glow', col: 0xffffff, br: 1, ...o }); };
    const flash = (x, y, z, col, power, life = .14) => { const o = lamps.reduce((a, b) => (a.life - a.t) * a.power < (b.life - b.t) * b.power ? a : b); o.t = 0; o.life = life; o.power = power; o.l.color.set(col); o.l.position.set(x, y, z); };
    function goo(x, y, z, n, sp, dx = 0, dz = 0) { for (let i = 0; i < n; i++) spark({ k: 'box', x, y, z, vx: dx * rr(2, 8) + rr(-sp, sp), vy: rr(1, 7), vz: dz * rr(2, 8) + rr(-sp, sp), g: 20, life: rr(.5, 1), size: rr(.1, .26), col: 0x8dff3a, spin: rr(-9, 9) }); }
    function sparks(x, y, z, n, col, v = 9) { for (let i = 0; i < n; i++) { const a = rr(0, TAU), u = rr(.3, 1) * v; spark({ k: 'line', x, y, z, vx: Math.cos(a) * u, vy: rr(-.2, 1) * v * .8, vz: Math.sin(a) * u, g: 14, life: rr(.16, .38), size: .06, col, br: 2.4 }); } }
    function boom(x, z, r, y = .8, big = 1) {
      flash(x, 3, z + 1, 0xff8a30, 20 * r, .25); spark({ k: 'ball', x, y, z, life: .13, size: r * .34, col: 0xffe090, br: 1.2 });
      for (let i = 0; i < 9 * big; i++) { const a = rr(0, TAU), u = rr(.3, 1) * r; spark({ k: 'fire', x: x + Math.cos(a) * u * .4, y: y + rr(0, .6), z: z + Math.sin(a) * u * .4, vx: Math.cos(a) * u * 2.2, vy: rr(1, 4), vz: Math.sin(a) * u * 2.2, life: rr(.22, .48), size: r * rr(.18, .34), col: [0xffb030, 0xff6a18, 0xff3a08][i % 3], br: .75 }); }
      for (let i = 0; i < 4 * big; i++) spark({ k: 'ico', x, y, z, vx: rr(-1, 1) * r * 2.4, vy: rr(3, 9), vz: rr(-1, 1) * r * 2.4, g: 22, life: rr(.5, .9), size: rr(.1, .24), col: 0x4a4256 });
      sparks(x, y, z, 8 * big, 0xffc040, r * 4); spark({ k: 'ring', x, y: .1, z, life: .32, size: r * .4, grow: r * 3, col: 0xffd890, br: 1.3 });
    }
    function event(e, s) {
      const p = s.p, evos = s.build.evos, busy = bits.length > 420;
      const burst = (x, z, cols, n, grow = 9) => { for (let i = 0; i < n; i++) { const q = rr(0, TAU); spark({ k: 'glow', x: x + Math.cos(q) * 1.6, y: rr(0, 1.5), z: z + Math.sin(q) * 1.6, vx: Math.cos(q) * 3, vy: rr(4, 10), vz: Math.sin(q) * 3, life: rr(.5, 1), size: .15, col: cols[i % cols.length], br: 1.8 }); } spark({ k: 'ring', x, y: .1, z, life: .6, size: 1, grow, col: cols[0], br: 1.4 }); };
      if (e.type === 'shot') {
        const c = Math.cos(e.a), n = Math.sin(e.a), off = e.gun === 1 ? e.side * .5 : .3, d = [2.6, 2.1, 2.7, 2.9, 2.5][e.gun], x = e.x + c * d - n * off, z = e.z + n * d + c * off, col = [0xffa030, e.side > 0 ? 0x3fd8ff : 0xff4fa8, 0xff7a1e, 0xffc62e, 0x5ab8ff][e.gun];
        flash(x, 2, z, col, [70, 26, 90, 40, 60][e.gun], e.gun === 3 || e.gun === 1 ? .05 : .11);
        const q = [.5, .24, .55, .34, .4][e.gun]; spark({ k: 'ball', x, y: 1.66, z, life: .05, size: q * .6, col: 0xfff2c0, br: 1.8 }); for (let i = 0; i < (e.gun === 1 || e.gun === 3 ? 3 : 6); i++) { const a = rr(0, TAU); spark({ k: 'line', x, y: 1.66, z, vx: c * 10 - n * Math.cos(a) * 12, vy: Math.sin(a) * 12, vz: n * 10 + c * Math.cos(a) * 12, life: .07, size: q * .22, col, br: 2 }); }
        if (e.gun === 1 || e.gun === 3) spark({ k: 'box', x: e.x + n * -.4, y: 1.7, z: e.z + c * .4, vx: -n * rr(2, 5) * (e.gun === 1 ? e.side : 1), vy: rr(3, 6), vz: c * rr(2, 5) * (e.gun === 1 ? e.side : 1) + 1, g: 20, life: .8, size: .11, long: 2.4, col: 0xffc93a, spin: 14 });
        if (e.gun === 0) spark({ k: 'hoop', x, y: 1.66, z, vx: c * 9, vz: n * 9, a: e.a, life: .2, size: .3, grow: 4, col: 0xffb050, br: 1.2 });
        if (e.path) bolts.push({ pts: [{ x, y: 1.66, z }, ...e.path.map(q => ({ x: q.x, y: 1.5 * Math.min(q.s, 2) + q.y, z: q.z }))], t: 0, life: .17, w: e.hot ? .1 : .07 });
        shake = Math.max(shake, [.16, .05, .24, .07, .16][e.gun]);
      }
      if (e.type === 'zap' && e.path.length) bolts.push({ pts: [e.from, ...e.path.map(q => ({ x: q.x, y: 1.5 * Math.min(q.s, 2) + q.y, z: q.z }))], t: 0, life: .2, w: .05 });
      if (e.type === 'hit') { const y = 1.5 * e.s; if (e.how === 'laser') { if (Math.random() < .25) sparks(e.x, y, e.z + .5, 2, 0x8ae8ff, 6); return; } goo(e.x + rr(-.3, .3) * e.s, y, e.z + .4 * e.s, busy ? 1 : 3, 2.5); if (e.kind === 'bucket' || e.kind === 'giant' || e.kind === 'king' || e.kind === 'rock') sparks(e.x, y, e.z + .5 * e.s, 2, 0xffe080, 6); }
      if (e.type === 'clang') sparks(e.x, 1.4, e.z + 1, busy ? 1 : 3, 0xc8e4ff, 8);
      // 破盾：藍色碎片飛出、一圈白光
      if (e.type === 'plate') { for (let i = 0; i < 12; i++) spark({ k: 'box', x: e.x + rr(-.6, .6), y: rr(.5, 2), z: e.z + .9, vx: rr(-6, 6) + e.dx * 3, vy: rr(3, 9), vz: rr(-2, 5), g: 20, life: rr(.6, 1), size: rr(.2, .42), col: i % 3 ? 0x5a9af0 : 0xe8eef8, spin: rr(-12, 12) }); spark({ k: 'ring', x: e.x, y: 1.3, z: e.z + .8, life: .25, size: .4, grow: 8, col: 0xe0f0ff, br: 1.5 }); sparks(e.x, 1.4, e.z + 1, 8, 0xc8e4ff, 10); }
      if (e.type === 'bucket') spark({ k: 'bucket', x: e.x, y: 2.6, z: e.z, vx: e.dx * 6 + rr(-3, 3), vy: 9, vz: e.dz * 6, g: 20, life: 1.1, size: .5, col: 0xb8c2d0, spin: 12 });
      if (e.type === 'kill') {
        const z = e.z; if (z.kind === 'rock') { for (let i = 0; i < 12; i++) spark({ k: 'ico', x: z.x, y: z.y + 1, z: z.z, vx: rr(-7, 7), vy: rr(0, 8), vz: rr(-7, 7), g: 20, life: .8, size: rr(.15, .4), col: z.orb ? 0x9a50e0 : 0x7a7488 }); if (z.orb) boom(z.x, z.z, 1.6, z.y + 1); return; }
        const big = z.s > 1.5, k = clamp(e.knock, 4, 22); goo(z.x, 1.5 * z.s, z.z, big ? 26 : busy ? 3 : 7, big ? 6 : 3, e.dx, e.dz);
        if (splats.length > 45) splats.shift(); splats.push({ x: z.x + e.dx * .6, z: z.z + e.dz * .6, r: rr(.6, 1) * Math.min(z.s, 2.2), t: 0 });
        if (dead.length > 60) dead.shift(); if (e.how === 'zap') spark({ k: 'fire', x: z.x, y: 1.4, z: z.z, life: .18, size: 1, col: 0x3a7cff, br: 1 });
        dead.push({ z, x: z.x, y: z.y, zz: z.z, vx: e.dx * k * rr(.5, 1) + rr(-2, 2), vy: big ? 5 : rr(4, 7) + k * .28, vz: e.dz * k * rr(.5, 1), rx: 0, rz: 0, wx: -rr(3, 9), wz: rr(-5, 5), t: 0, face: z.face });
        if (big) shake = Math.max(shake, .5);
      }
      // BOSS 暈倒時，剩下的小怪變成煙消失
      if (e.type === 'poof') { const z = e.z; for (let i = 0; i < 5; i++) spark({ k: 'ico', x: z.x, y: rr(.4, 2), z: z.z, vx: rr(-3, 3), vy: rr(1, 4), vz: rr(-3, 3), life: rr(.3, .6), size: rr(.25, .5), col: 0xd8dcec }); }
      // 同一瞬間很多爆炸時只留光圈，不然會亮成一團看不到殭屍
      if (e.type === 'boom' && e.how === 'bomb') {
        const work = evos.includes('firework'), full = ++heat > 2, tint = work ? TONE[2 + Math.floor(rr(0, 4))] : 0xff3a08;
        if (!full) flash(e.x, 3, e.z + 1, 0xff8a30, 24, .15); if (!full) spark({ k: 'ball', x: e.x, y: 1, z: e.z, life: .1, size: e.r * .24, col: 0xffd880, br: 1.1 }); spark({ k: 'ring', x: e.x, y: .1, z: e.z, life: .25, size: e.r * .4, grow: e.r * 2.6, col: work ? tint : 0xffb060, br: 1.1 });
        for (let i = 0; i < (full ? 1 : busy ? 2 : 4); i++) { const a = rr(0, TAU); spark({ k: 'fire', x: e.x, y: 1, z: e.z, vx: Math.cos(a) * e.r * 2, vy: rr(1, 3), vz: Math.sin(a) * e.r * 2, life: rr(.18, .3), size: e.r * rr(.14, .24), col: [0xffb030, 0xff6a18, tint][i % 3], br: .6 }); }
        if (work) sparks(e.x, 1.4, e.z, busy ? 3 : 7, tint, 12); shake = Math.max(shake, .14); return;
      }
      if (e.type === 'leak' || e.type === 'leakBig') { shake = Math.max(shake, e.n > 1 ? .8 : .45); flash(e.x, 2, e.z, 0xff2010, 120, .3); sparks(e.x, .8, e.z, 16, 0xff5040, 10); for (let i = 0; i < e.n; i++) spark({ k: 'ring', x: e.x, y: .15, z: e.z, life: .4, size: .6 + i, grow: 9, col: 0xff4030, br: 1.5 }); }
      if (e.type === 'rescue') { shake = 1.3; for (let i = 0; i < 5; i++) spark({ k: 'ring', x: (i - 2) * 5, y: .2, z: C.LINE.z - 1, life: .9, size: 2, grow: 30, col: 0xfff0a0, br: 1.6 }); for (let i = 0; i < 7; i++) boom((i - 3) * 4, rr(-14, 1), 2.6); flash(0, 6, 0, 0xfff0c0, 400, .6); }
      if (e.type === 'gatePick') { shake = Math.max(shake, e.evo ? .6 : .25); burst(e.x, e.z, e.evo ? [0xff4fa8, 0x5affa0, 0xffe04a] : [GATE[e.id]], e.evo ? 60 : 34); if (e.id === 'repair') for (const x of C.LINE.lanes) burst(x, C.LINE.z, [0x50ff90], 12, 7); if (e.id === 'charge') burst(p.x, p.z, [0xffc830, 0xff6a20], 24); }
      if (e.type === 'evolve') for (let i = 0; i < 3; i++) spark({ k: 'ring', x: p.x, y: .15, z: p.z, life: .6 + i * .12, size: 1 + i, grow: 16, col: TONE[2 + i], br: 1.5 });
      if (e.type === 'itemPick') burst(e.x, e.z, [e.kind === 'freeze' ? 0x8af0ff : 0xffa040], 30);
      if (e.type === 'freezeAll') { shake = .4; flash(0, 6, -6, 0x80e0ff, 260, .6); for (let i = 0; i < 4; i++) spark({ k: 'ring', x: e.x, y: .15, z: e.z, life: .8, size: 1 + i, grow: 32, col: 0x9af0ff, br: 1.4 }); for (let i = 0; i < 60; i++) spark({ k: 'glow', x: rr(-13, 13), y: rr(1, 6), z: rr(-24, 4), vy: -1.5, life: rr(.8, 1.8), size: .15, col: 0xd8faff, br: 1.5, spin: 4 }); }
      if (e.type === 'itemPick' && e.kind === 'nuke') { shake = 1.2; flash(0, 6, -6, 0xffc080, 400, .5); for (let i = 0; i < 10; i++) boom(rr(-12, 12), rr(-20, 2), rr(2, 3.2)); }
      if (e.type === 'rageOn') { shake = 1; flash(p.x, 4, p.z, 0xff8a20, 260, .5); for (let i = 0; i < 4; i++) spark({ k: 'ring', x: p.x, y: .12, z: p.z, life: .55 + i * .1, size: 1 + i * .7, grow: 26, col: i % 2 ? 0xff5a20 : 0xffe060, br: 1.6 }); burst(p.x, p.z, [0xffd040, 0xff6a20], 40); s.build.forts.forEach((f, i) => { if (f) burst(...C.LINE.towers[i], [0xffd040, 0xff6a20], 18, 7); }); }
      if (e.type === 'rageEnd') spark({ k: 'ring', x: e.x, y: .1, z: e.z, life: .35, size: 2, grow: -4, col: 0xffa040, br: 1 });
      if (/^turret/.test(e.type)) { const col = { turretIce: 0x8af0ff, turretFire: 0xff9a40, turretZap: 0xb080ff }[e.type], c = Math.cos(e.a), n = Math.sin(e.a), k = e.hot ? 1.5 : 1; flash(e.x, 2.4, e.z, col, 55 * k, .13); spark({ k: 'ball', x: e.x, y: 1.9, z: e.z, life: .08, size: .55 * k, col, br: 1.6 }); for (let i = 0; i < 6; i++) spark({ k: 'line', x: e.x, y: 1.9, z: e.z, vx: c * 12 + rr(-6, 6), vy: rr(-2, 6), vz: n * 12, life: .12, size: .07, col, br: 2 }); }
      if (e.type === 'iceHit') { for (let i = 0; i < 8; i++) spark({ k: 'glow', x: e.x, y: 1.3, z: e.z, vx: rr(-6, 6), vy: rr(1, 7), vz: rr(-6, 6), g: 16, life: rr(.25, .5), size: rr(.1, .2), col: 0xb8f6ff, br: 1.5, spin: 8 }); spark({ k: 'ring', x: e.x, y: .1, z: e.z, life: .3, size: .5, grow: e.r * 3, col: 0x8aeaff, br: 1.1 }); }
      if (e.type === 'boom') { boom(e.x, e.z, e.r, .8, e.how === 'meteor' ? 1.5 : 1); shake = Math.max(shake, e.how === 'nova' ? .3 : .62); }
      if (e.type === 'spit') goo(e.x, 2, e.z + .6, 6, 2, 0, 1);
      if (e.type === 'fence') { shake = Math.max(shake, .7); for (let i = 0; i < 16; i++) spark({ k: 'ico', x: e.f.side * 13, y: rr(.2, 2), z: e.f.z + rr(-3, 3), vx: -e.f.side * rr(1, 7), vy: rr(1, 5), g: 9, life: rr(.4, .9), size: rr(.15, .4), col: 0x8a88a0 }); }
      if (e.type === 'ouch' || e.type === 'down') { shake = Math.max(shake, .5); sparks(p.x, 1.5, p.z, 10, 0xff5050, 7); }
      if (e.type === 'boss') cine = { t: 0, life: 3 }; if (e.type === 'roar' || e.type === 'rage' || e.type === 'kingUlt') { shake = 1; for (let i = 0; i < 3; i++) spark({ k: 'ring', x: e.x, y: .2, z: e.z, life: .7 + i * .2, size: 2, grow: 20, col: e.type === 'roar' ? 0xffd0a0 : 0xff4050, br: 1.3 }); }
      if (e.type === 'slam') boom(e.x, e.z, 3);
      if (e.type === 'trip' || e.type === 'tired') { shake = Math.max(shake, .9); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; spark({ k: 'ico', x: e.x + Math.cos(a) * 2, y: .3, z: e.z + Math.sin(a) * 2, vx: Math.cos(a) * 6, vy: rr(1, 4), vz: Math.sin(a) * 6, g: 9, life: rr(.5, .9), size: rr(.25, .5), col: 0xb0a8b8 }); } burst(e.x, e.z, [0xffe04a], 24, 12); }
      // 召喚：那一路的遠處升起紫色光柱
      if (e.type === 'summon') { portals.push({ x: C.LINE.lanes[e.lane], z: -18, t: 0 }); flash(C.LINE.lanes[e.lane], 3, -17, 0xa040ff, 160, .6); }
      if (e.type === 'throw') sparks(e.x, 6, e.z + 1, 8, e.orb ? 0xc060ff : 0xc8c0b0, 8);
      if (e.type === 'strike') { const m = e.m; if (m.kind === 'stomp') { shake = .9; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; spark({ k: 'ico', x: m.x + Math.cos(a) * m.r * .8, y: .2, z: m.z + Math.sin(a) * m.r * .8, vx: Math.cos(a) * 5, vy: rr(3, 7), vz: Math.sin(a) * 5, g: 18, life: .7, size: rr(.15, .4), col: 0x8a7a70 }); } spark({ k: 'ring', x: m.x, y: .12, z: m.z, life: .4, size: 1, grow: m.r * 2.4, col: 0xffa060, br: 1.5 }); } if (m.kind === 'spit') goo(m.x, .3, m.z, 14, 5); if (m.kind === 'ult') { shake = 1; for (let i = 0; i < 9; i++) { const x = rr(-12, 12), z = rr(-14, 6); if (Math.hypot(x - m.x, z - m.z) > m.r + 1.5) boom(x, z, 2.2); } } }
      if (e.type === 'bossDown') { cine = { t: 0, life: 2.4 }; for (let i = 0; i < 7; i++) boom(e.x + rr(-3, 3), e.z + rr(-3, 3), rr(2, 4), rr(1, 6)); shake = 1.4; }
      if (e.type === 'lost') { for (let i = 0; i < 7; i++) boom((i - 3) * 4, C.LINE.z, 2.6); shake = 1.5; }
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
        c.z.hurt = c.t < .08 ? 1 : 0; zombie(joint(joint(null, c.x, c.y + .9 * c.z.s * f, c.zz, c.rx, c.face, c.rz, c.z.s * f), 0, -1.1, 0), c.z, { arms: -2.6 + Math.sin(c.t * 20) * .4, w: c.t * 20 });
      }
      dead = dead.filter(c => !c.out);
      for (const b of bolts) { b.t += dt; const f = 1 - b.t / b.life; if (f <= 0) { b.out = true; continue; } for (let i = 1; i < b.pts.length; i++) { const u = b.pts[i - 1], v = b.pts[i]; bolt(u.x, u.y, u.z, v.x, v.y, v.z, b.w * (.4 + f)); if (b.t < dt * 1.5) { spark({ k: 'fire', x: v.x, y: v.y, z: v.z, life: .14, size: .7, col: 0x3a7cff, br: .25 + soft * .6 }); sparks(v.x, v.y, v.z, 3, 0x9ad4ff, 7); } } if (b.t < dt * 1.5 && b.pts[1]) flash(b.pts[1].x, 2.5, b.pts[1].z, 0x4a9cff, 60, .16); }
      bolts = bolts.filter(b => !b.out);
      for (const q of splats) { q.t += dt; const r = q.r * Math.min(1, q.t * 8) * clamp((7 - q.t) / 2, 0, 1); if (r > 0) B.disc.put(null, r, 1, r * .8, q.x, .045, q.z, 0x4f9a2a); } splats = splats.filter(q => q.t < 7);
    }

    // ---------- 一格 ----------
    function drawMarks(s, time) {
      const red = 0xff2a20, blink = .75 + .25 * Math.sin(time * 18);
      for (const m of s.marks) {
        const f = clamp(m.t / m.delay, 0, 1);
        if (m.shape === 'lane') { const n = m.z1 - m.z0; B.quad.put(null, m.r * 2, 1, n, m.x, .06, (m.z0 + m.z1) / 2, red, blink); B.quad.put(null, m.r * 2, 1, n * f, m.x, .08, m.z0 + n * f / 2, 0xff6a20); for (const k of [-1, 1]) B.glow.put(null, .16, .04, n, m.x + k * m.r, .1, (m.z0 + m.z1) / 2, red, 1.5); for (let i = 0; i < 4; i++) chev(m.x, m.z0 + 2 + (i * 4 + time * 8) % (n - 2), 3, 0xffe040, 1.5); }
        else if (m.shape === 'half') {
          B.quad.put(null, 13.5, 1, 24, m.side * 6.75, .06, -4, red, blink); B.quad.put(null, 13.5 * f, 1, 24, m.side * 6.75 * f, .08, -4, 0xff6a20); B.glow.put(null, .18, .05, 24, 0, .1, -4, red, 1.5);
          const b = s.boss; if (!m.on && b) { const y = 2.25 * b.s; B.ball.put(null, .2 + f * .7, .2 + f * .7, .2 + f * .7, b.x, y, b.z + 1.8, 0xff4070, 1.5); B.fire.put(null, .5 + f * 1.2, .5 + f * 1.2, .5 + f * 1.2, b.x, y, b.z + 1.8, 0xff2050, 1); seg(B.glow, b.x, y, b.z + 1.8, m.side * 1, .15, 5, .05, 0xff3050, 1.4); }
          if (m.on && b) { const g = clamp((m.t - m.delay) / (m.hold || 1), 0, 1), x = m.side * (1 + g * 12), z = 7 - g * 2, y = 2.25 * b.s; seg(B.glow, b.x, y, b.z + 1.6, x, .2, z, .34, 0xffd0e0, 2); seg(B.fire, b.x, y, b.z + 1.6, x, .2, z, .9, 0xff2050, 1.6); for (let i = 0; i < 4; i++) { const q = rr(.2, 1); spark({ k: 'fire', x: mix(b.x, x, q), y: .4, z: mix(b.z, z, q), vy: 3, life: .3, size: .6, col: 0xff4060, br: 1.1 }); } }
        } else if (m.shape === 'safe') {
          // 全場絕招：整片變紅，只有綠圈安全；箭頭從玩家指向綠圈
          B.quad.put(null, 28, 1, 26, 0, .05, -4, red, blink * (.4 + f * .6)); B.disc.put(null, m.r, 1, m.r, m.x, .1, m.z, 0x30ff70, 1); B.disc.put(null, m.r, 1, m.r, m.x, .11, m.z, 0x30ff70, 1); B.ring.put(null, m.r, 1, m.r, m.x, .13, m.z, 0x9aff9a, 1.5); B.ring.put(null, m.r * (1 + (1 - f) * 1.6), 1, m.r * (1 + (1 - f) * 1.6), m.x, .13, m.z, 0xffffff, 1.2); B.beam.put(null, m.r, 7, m.r, m.x, 3.5, m.z, 0x30ff70, .55);
          const q = joint(null, m.x, 3 + Math.sin(time * 8) * .35, m.z); B.glow.put(q, .5, 1.3, .3, 0, .9, 0, 0x50ff80, 1.4); for (const u of [-1, 1]) B.glow.put(joint(q, u * .4, .2, 0, 0, 0, -u * .8), .42, 1.25, .3, 0, 0, 0, 0x50ff80, 1.4);
          const p = s.p, dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz); if (d > m.r) for (let i = 0; i < 4; i++) { const u = 2 + (i * 1.5 + time * 5) % Math.max(2, d - m.r - 1); if (u > d - m.r + .5) continue; const j = joint(null, p.x + dx / d * u, .14, p.z + dz / d * u, 0, Math.atan2(dx, dz)); for (const k of [-1, 1]) B.glow.put(joint(j, k * .3, 0, 0, 0, k * .75), .85, .05, .26, 0, 0, 0, 0x80ffa0, 1.5); }
        } else { const spit = m.kind === 'spit', c = spit ? 0xc040ff : red; B.disc.put(null, m.r, 1, m.r, m.x, .07, m.z, c, blink); B.disc.put(null, m.r * f, 1, m.r * f, m.x, .09, m.z, spit ? 0xe080ff : 0xff6a20); B.ring.put(null, m.r, 1, m.r, m.x, .11, m.z, c, 1.4); if (spit && f < 1) { const q = mix(m.sx, m.x, f), w = mix(m.sz, m.z, f), y = 1.6 + Math.sin(f * Math.PI) * 4 - f; B.ico.put(null, .42, .42, .42, q, y, w, 0x9dff4a); B.ico.put(null, .2, .2, .2, mix(m.sx, m.x, f - .05), y + .3, mix(m.sz, m.z, f - .05), 0x9dff4a); } }
      }
    }
    // BOSS 的姿勢。暈倒在靠近門的地方時，畫面上把他往後推，才不會擋住門；醒來時再回到規則的位置
    function bossPose(z, o, time, dt) {
      const a = z.act, king = z.kind === 'king', wind = clamp(z.at / .9, 0, 1), set = v => { o.arms = o.arms2 = v; }, q = { lean: .08, y: 0 };
      const back = a === 'faint' ? Math.min(0, -18 - z.z) : 0; bossBack += (back - bossBack) * Math.min(1, dt * 5); set(-.5 + Math.sin(time * 2) * .15);
      if (a === 'rock' || a === 'orb') { set(z.fired ? -1.2 : -1.2 - wind * 1.8); if (!z.fired) { const r = wind * 1.2; (king ? B.ball : B.ico).put(null, r, r, r, z.x, 3.25 * z.s, z.z + 1, king ? 0xb060ff : 0x8a8498, king ? 1.3 : 1); if (king) B.fire.put(null, r * 1.6, r * 1.6, r * 1.6, z.x, 3.25 * z.s, z.z + 1, 0x9a30ff, .8); } }
      if (a === 'stomp') { const u = clamp(z.at / (z.rage ? 1.07 : 1.45), 0, 1); q.y = Math.sin(u * Math.PI) * 1.8; set(-2.8 * Math.sin(u * Math.PI)); o.still = true; }
      if (a === 'charge' || a === 'run') { q.lean = a === 'run' ? .42 : .3; o.w = time * (a === 'run' ? 16 : 11); set(a === 'run' ? .7 : -.6); if (Math.random() < .5) spark({ k: 'ico', x: z.x + rr(-1.5, 1.5), y: .3, z: z.z - 1, vx: rr(-2, 2), vy: rr(1, 3), vz: -3, life: .5, size: rr(.25, .5), col: 0xa8a0b0 }); }
      if (a === 'enter' && z.fired || a === 'wake' || a === 'call' || a === 'ult') set(-2.7 + Math.sin(time * 16) * .2);
      if (a === 'laser') { set(-.2); q.lean = .14; }
      if (a === 'trip') { const u = clamp(z.at / .3, 0, 1), e = clamp((z.at - 1.85) / .35, 0, 1); q.lean = -1.42 * u * (1 - e); q.y = .5 * u * (1 - e); set(-2.6); o.dizzy = true; o.w = time * 5; }
      if (a === 'faint') { const u = clamp(z.at / .35, 0, 1); o.sit = true; o.dizzy = true; q.y = -.62 * z.s * u; q.lean = -.12; set(-.15); o.arms2 = -.25; o.nod = .25; o.roll = Math.sin(time * 2.2) * .22; }
      // 頭上轉圈的星星：跌倒和暈倒時可以放心打或選門
      if (o.dizzy) { const lie = a === 'trip', y = lie ? 2.6 : 2.15 * z.s + .6, zz = z.z + bossBack - (lie ? 5.5 : 0); for (let i = 0; i < 5; i++) { const t = time * 3.2 + i * TAU / 5; star(z.x + Math.cos(t) * 2.4, y + Math.sin(t) * .5, zz + Math.sin(t) * 1.6, .62, time * 2 + i, 1.5); } }
      if (a === 'ult') { B.dome.put(null, 4, 8.2, 4, z.x, 0, z.z, 0xb050ff, 1.6); for (let i = 0; i < 6; i++) { const t = time * 2.4 + i * TAU / 6; B.ball.put(null, .34, .34, .34, z.x + Math.cos(t) * 3.6, 3 + Math.sin(t * 2) * 1.4, z.z + Math.sin(t) * 3.6, 0xc060ff, 1.5); } }
      if (a === 'call') for (let i = 0; i < 2; i++) B.ring.put(null, 2 + (time * 4 + i * 2) % 4, 1, 2 + (time * 4 + i * 2) % 4, z.x, .12, z.z, 0xc060ff, 1.3);
      if (z.rage && !o.dizzy) { B.ring.put(null, 2.6, 1, 2.6, z.x, .1, z.z, 0xff4020, 1.5); if (Math.random() < .5) spark({ k: 'fire', x: z.x + rr(-2, 2), y: rr(2, 8), z: z.z + .5, vy: 4, life: .45, size: .6, col: 0xff4020, br: .9 }); }
      return q;
    }
    function bullets(s) {
      // 子彈越多光暈越小，才看得到殭屍
      const dim = clamp(34 / Math.max(1, s.shots.length), .42, 1);
      for (const b of s.shots) {
        const x = b.x, z = b.z, c = b.vx / b.v, n = b.vz / b.v, t = b.tone, y = 1.66, work = t > 1 && t < 5, side = Math.floor(Math.abs(b.a) * 1e4) & 1, own = [0xffa030, side ? 0x3fd8ff : 0xff4fa8, 0xff6a1e, 0xffc62e][b.gun];
        const col = b.hot && !work ? 0xff9a20 : t ? TONE[t] : own, k = (b.hot ? 1.3 : 1) * [1, .62, .72, .58][b.gun], tail = (len, w, v = 1) => { seg(B.glow, x, y, z, x - c * len, y, z - n * len, w, col, 1.5); seg(B.fire, x, y, z, x - c * len * 1.4, y, z - n * len * 1.4, w * 2, col, v * dim); };
        if (work) { B.ball.put(null, .31 * k, .31 * k, .31 * k, x, y, z, col, 1.25); B.fire.put(null, .52 * k, .52 * k, .52 * k, x, y, z, col, .7 * dim); for (let i = 1; i < 4; i++) B.glow.put(joint(null, x - c * i * .8 + rr(-.15, .15), y + rr(-.15, .15), z - n * i * .8, 0, 0, i), .17 * k, .17 * k, .17 * k, 0, 0, 0, TONE[2 + (t + i) % 4], 1.5); }
        else if (t === 1) { B.ball.put(null, .36 * k, .36 * k, .36 * k, x, y, z, 0x2a2036, 1); B.ball.put(null, .2 * k, .2 * k, .2 * k, x - c * .25, y + .12, z - n * .25, 0xffc040, 1.6); tail(1.4, .17 * k, .9); }
        else if (t === 5) { B.gem.put(joint(null, x, y, z, 0, Math.atan2(c, n)), .2 * k, .2 * k, .95 * k, 0, 0, 0, b.hot ? 0xffe0a0 : 0xd8f6ff, 1.6); tail(3.6, .11 * k, .8); }
        else if (b.gun === 1) tail(1.5, .12, .9);
        else if (b.gun === 2) { B.fire.put(null, .42 * k, .42 * k, .42 * k, x, y, z, 0xffb040, 1.4 * dim); B.glow.put(joint(null, x, y, z, b.t * 20, b.a), .2, .2, .2, 0, 0, 0, 0xffe080, 1.6); tail(.9, .1, .9); }
        else if (b.gun === 3) tail(1.7, .1, .5);
        else { B.ball.put(null, .32 * k, .32 * k, .32 * k, x, y, z, 0xffe8b0, 1.6); B.fire.put(null, .66 * k, .66 * k, .66 * k, x, y, z, col, dim); tail(2.2, .17, .9); }
      }
    }
    function draw(s, dt, time) {
      used = 0; const p = s.p;
      for (const q of panels) { const f = s.fences.find(f => f.side === q.side && f.i === q.i); let tilt = 0, red = 0; if (f) { if (f.state === 'shake') { tilt = Math.sin(time * 34) * .07 + Math.min(.2, f.t * .06); red = .5 + .5 * Math.sin(time * 14); } if (f.state === 'down') { const u = Math.min(1, f.t / .35); tilt = mix(.2, 1.5, u * u); } } q.g.rotation.x = tilt; q.g.position.y = f && f.state === 'down' ? .06 : 0; q.mat.emissiveIntensity = red; }
      for (const z of outside) { if (s.fences.some(f => f.side === z.side && f.state === 'down' && Math.abs(f.z - z.z) < 3.2)) continue; const near = s.fences.some(f => f.side === z.side && f.state === 'shake' && Math.abs(f.z - z.z) < 3.4); zombie(joint(null, z.x - (near ? z.side * .7 : 0), 0, z.z, near ? .15 : .05, z.face), z, { w: time * (near ? 16 : 2.5) + z.phase, arms: -1.7 + Math.sin(time * (near ? 18 : 3) + z.phase) * .3 }); }
      for (const z of s.zs) {
        if (z.kind === 'rock') {
          const y = z.y + 1.2, x = C.LINE.lanes[z.lane], c = z.orb ? 0xc060ff : 0xff5030;
          if (z.orb) { B.ball.put(null, 1, 1, 1, z.x, y, z.z, z.hurt > 0 ? 0xffffff : 0xb060ff, 1.3); B.fire.put(null, 1.5, 1.5, 1.5, z.x, y, z.z, 0x9a30ff, .9); } else B.ico.put(joint(null, z.x, y, z.z, time * 5, 0, time * 3), 1.3, 1.2, 1.35, 0, 0, 0, 0x9a92a8, 1, z.hurt > 0 ? .7 : 0);
          // 落點：防守線前的圈會縮小；準心表示可以打爆
          const u = 1 - clamp(z.ft / z.dur, 0, 1); B.disc.put(null, 1.5, 1, 1.5, x, .09, C.LINE.z - 1, c, 1); B.ring.put(null, 1.5 + u * 2.4, 1, 1.5 + u * 2.4, x, .12, C.LINE.z - 1, c, 1.5); B.disc.put(null, .9, 1, .9, z.x, .07, z.z, 0x201020);
          for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + time; B.glow.put(joint(null, z.x + Math.cos(a) * 1.9, y + Math.sin(a) * 1.9, z.z + .6, 0, 0, a), .7, .15, .15, 0, 0, 0, 0xffe040, 1.5); } continue;
        }
        const o = { w: z.phase + s.t * z.v * 2.1 * (z.slow > 0 ? .5 : 1), time };
        if (z === s.boss) { o.w = z.phase + (z.walk || 0) * .8; const q = bossPose(z, o, time, dt); zombie(joint(null, z.x, q.y, z.z + bossBack, q.lean, z.face, 0, z.s), z, o); continue; }
        if (s.line.freeze > 0) o.still = true; const hop = z.hop && z.hop.t < .9; if (hop) o.w = time * 20;
        zombie(joint(null, z.x, hop ? Math.abs(Math.sin(z.hop.t * 10)) * .35 : 0, z.z, z.kind === 'runner' ? .34 : .08, z.face, 0, z.s), z, o);
        // 衝刺：身後的速度線
        if (z.kind === 'runner' && !(z.slow > 0) && !o.still) for (const k of [-.4, .4]) B.glow.put(null, .07, .07, 1.3, z.x + k, 1 + k, z.z - 1.5, 0xfff2a0, .9);
      }
      hero(s, time); lineScene(s, time); bullets(s);
      for (const q of portals) { q.t += dt; const u = q.t / 1.1, k = Math.sin(Math.min(1, u) * Math.PI); if (u < 1) { B.disc.put(null, 4.2 * k, 1, 3 * k, q.x, .08, q.z, 0x9a30ff, 1.3); B.ring.put(null, 4.2 * k, 1, 3 * k, q.x, .12, q.z, 0xd080ff, 1.5); B.beam.put(null, 3.8 * k, 9, 2.6 * k, q.x, 4.5, q.z, 0x9a30ff, .9); } } portals = portals.filter(q => q.t < 1.1);
      drawMarks(s, time); heat = Math.max(0, heat - dt * 20); soft = Math.min(1, 2 / Math.max(1, bolts.length)); drawBits(dt);
      for (const o of lamps) { o.t += dt; o.l.intensity = o.power * Math.max(0, 1 - o.t / o.life); }
      shake = Math.max(0, shake - dt * 2.6); view.x += (p.x * .42 - view.x) * Math.min(1, dt * 5);
      // 拉高拉遠，整條防守線和塔都在畫面裡；BOSS 關再遠一點，看得到 BOSS 的頭
      const tall = s.def.boss ? 1 : 0; let cx = view.x * .22, lx = cx, cy = 11.3 + tall * .7, cz = 15.4 + tall * 2, ly = .4 + tall * .9, lz = -3.2;
      if (cine && s.boss) { cine.t += dt; const u = cine.t / cine.life, k = u >= 1 ? 0 : Math.min(1, u * 5, (1 - u) * 4), e = k * k * (3 - 2 * k) * .8, b = s.boss; cx = mix(cx, b.x * .6, e); cy = mix(cy, 5.2, e); cz = mix(cz, b.z + 16, e); lx = mix(lx, b.x, e); ly = mix(ly, 4, e); lz = mix(lz, b.z, e); if (u >= 1) cine = null; }
      const q = shake * shake * .5; cam.position.set(cx + rr(-q, q), cy + rr(-q, q), cz + rr(-q, q)); cam.lookAt(lx + rr(-q, q) * .5, ly, lz);
      for (const k in B) { peak[k] = Math.max(peak[k] || 0, B[k].n); B[k].flush(); }
      if (quality > 0) composer.render(); else renderer.render(scene, cam);
    }
    function setQuality(n) {
      if (n === quality) return; quality = n; renderer.shadowMap.enabled = sun.castShadow = n > 1; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
      const k = n > 1 ? 1 : n ? .75 : .7; renderer.setSize(W * k, H * k, false); composer.setSize(W * k, H * k);
    }
    const v3 = new T.Vector3();
    return {
      draw, event, setQuality, get quality() { return quality; }, renderer, peak,
      reset(level) { build(level); bits = []; dead = []; bolts = []; splats = []; shake = 0; cine = null; portals = []; bossBack = 0; view.x = 0; },
      // 3D 位置換成畫面比例（0–1），放文字用
      at(x, y, z) { v3.set(x, y, z).project(cam); return { x: (v3.x + 1) / 2, y: (1 - v3.y) / 2, ok: v3.z < 1 }; }
    };
  }
  return { make };
})();
