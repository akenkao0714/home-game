// 「殭屍來了！」規則：不碰畫面與聲音，可在 Node 執行。座標 x 左右、z 前後（負值是遠方），單位約一公尺。
const ZombieCore = (() => {
  'use strict';
  const AREA = { x: 12.4, far: -15, near: 7.2 }, TOWER = { x: 0, z: 4.6, r: 1.7 }, FENCE = 14, PANELS = 7;
  const SPEED = 10, PLAYER_HP = 5, HOLD = 3, HOLD_R = 2.5, ULT_NEED = 40, STEP = 1 / 60;
  // 只往前方（-z）射擊。ASSIST 是子彈能偏向敵人的角度；LOCK 是電漿砲和飛彈能鎖定的角度。
  const FRONT = -Math.PI / 2, ASSIST = 5 * Math.PI / 180, LOCK = 20 * Math.PI / 180;
  const GUNS = ['爆裂手砲', '霓虹雙衝鋒槍', '龍息散彈槍', '六管旋風機砲', '雷神電漿砲', '蜂群飛彈'];
  const TOWERS = ['單發電擊', '連鎖閃電', '冰凍光環', '能量護盾', '雙管雷射'];
  const MAX_GUN = 5, MAX_TOWER = 4;
  // hp 血量、v 速度、r 半徑、s 體型、bite 每秒對塔的傷害、to 目標
  const KINDS = {
    walker: { hp: 2, v: 3.5, r: .6, s: 1, bite: 3, to: 'tower' },
    runner: { hp: 1.5, v: 6, r: .55, s: .9, bite: 3, to: 'player' },
    bucket: { hp: 6.5, v: 3, r: .62, s: 1, bite: 4, to: 'tower' },
    big: { hp: 26, v: 2.5, r: 1.1, s: 1.9, bite: 9, to: 'tower' },
    spitter: { hp: 4, v: 3.4, r: .6, s: 1.05, bite: 2, to: 'player' },
    bomber: { hp: 3, v: 4.3, r: .7, s: 1.1, bite: 0, to: 'tower' },
    giant: { hp: 2100, v: 2.6, r: 1.9, s: 2.9, bite: 0, to: 'boss' },
    king: { hp: 4600, v: 3, r: 1.8, s: 2.7, bite: 0, to: 'boss' },
    rock: { hp: 9, v: 0, r: 1.3, s: 1, bite: 0, to: 'rock' }
  };
  // n 數量、hp 血量倍數、v 速度倍數
  // mix 是各種殭屍的比例；falls 是鐵網倒下的 [秒, 左右, 第幾片]
  const LEVELS = [
    { n: 270, hp: 1.6, v: 1.2, mix: { walker: 1 }, falls: [] },
    { n: 320, hp: 2.1, v: 1.3, mix: { walker: 4, runner: 1.3 }, falls: [] },
    { n: 340, hp: 2.4, v: 1.35, mix: { walker: 4, runner: 1, bucket: 1.5 }, falls: [[34, -1, 2]] },
    { n: 370, hp: 3.6, v: 1.35, mix: { walker: 5, runner: 1.4, bucket: 1.6, big: .35 }, falls: [[30, 1, 2]] },
    { boss: 'giant', n: 200, hp: 2.4, v: 1.4, mix: { walker: 5, runner: 1 }, falls: [] },
    { n: 390, hp: 6.3, v: 1.4, mix: { walker: 5, runner: 1.4, bucket: 1.4, spitter: 1.1, big: .2 }, falls: [[18, -1, 2], [40, 1, 3]] },
    { n: 420, hp: 8.5, v: 1.45, mix: { walker: 5, runner: 1.4, bucket: 1.6, bomber: .9, big: .35 }, falls: [[16, 1, 2], [38, -1, 1]] },
    { n: 420, hp: 8, v: 1.45, mix: { walker: 5, runner: 2, bucket: 1.5, spitter: .8, big: .35 }, falls: [[9, -1, 2], [9, 1, 2], [36, -1, 4], [36, 1, 4]] },
    { n: 520, hp: 8.6, v: 1.5, mix: { walker: 6, runner: 1.8, bucket: 1.6, spitter: .7, bomber: 1, big: .45 }, falls: [[12, 1, 3], [26, -1, 2], [42, 1, 1]] },
    { boss: 'king', n: 360, hp: 7, v: 1.5, mix: { walker: 5, runner: 1.4, bucket: 1, bomber: .8 }, falls: [] }
  ];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), panelZ = i => 1 - i * 6;
  // 照順序過關時，每關開始應有的等級；任選關卡時使用。
  function expected(level) {
    const done = [0, 1, 2, 3, 4, 6, 7, 8, 9, 9][level - 1], tower = Math.min(MAX_TOWER, Math.floor(done / 2));
    return { gun: Math.min(MAX_GUN, done - tower), tower };
  }
  const ideal = level => { const e = expected(level); return e.gun + e.tower; };

  function create(level, load = expected(level), random = Math.random) {
    const def = LEVELS[level - 1], rr = (a, b) => a + random() * (b - a);
    const s = {
      level, def, boss: null, t: 0, over: 0, won: false, done: false, events: [], random,
      gun: load.gun, twr: load.tower, missing: Math.max(0, ideal(level) - load.gun - load.tower),
      p: { x: 0, z: 1, vx: 0, vz: 0, hp: PLAYER_HP, inv: 0, down: 0, aim: -Math.PI / 2, rest: 0, fire: false, cool: 0, spin: 0, side: 1, kick: 0, walk: 0 },
      tower: { hp: 100, max: 100, cool: 1, shield: 0, quiet: 9, laser: 0, target: null, hurt: 0 },
      zs: [], shots: [], marks: [], queue: [], fences: [], drop: null, choice: null, ult: null, energy: 0, combo: 0, comboT: 0, best: 0, kills: 0, total: 0, id: 0
    };
    if (s.twr >= 3) s.tower.shield = 30;
    for (const k of [-1, 1]) for (let i = 0; i < PANELS; i++) s.fences.push({ side: k, i, z: panelZ(i), at: Infinity, state: 'up', t: 0 });
    for (const [t, side, i] of def.falls) s.fences.find(f => f.side === side && f.i === i).at = t;
    plan(s, rr);
    if (def.boss) s.queue.unshift({ t: 1.2, kind: def.boss, x: def.boss === 'giant' ? 17 : 0, z: def.boss === 'giant' ? panelZ(2) : -30 });
    return s;
  }
  function plan(s, rr) {
    const { n, mix, boss, falls } = s.def, kinds = Object.entries(mix), sum = kinds.reduce((a, k) => a + k[1], 0);
    const pick = () => { let v = s.random() * sum; for (const [k, w] of kinds) if ((v -= w) <= 0) return k; return 'walker'; };
    const put = (t, kind, near) => {
      const open = falls.filter(f => f[0] + 3.4 < t);
      if (open.length && s.random() < (s.level === 8 ? .6 : .38)) {
        const f = open[Math.floor(s.random() * open.length)];
        s.queue.push({ t, kind, x: f[1] * rr(15.5, 18), z: panelZ(f[2]) + rr(-2.2, 2.2), side: f[1] });
      } else s.queue.push({ t, kind, x: rr(-11.5, 11.5), z: near ?? rr(-38, -33) });
    };
    if (boss) { for (let i = 0; i < n; i++) put(3 + Math.floor(i / (s.level > 5 ? 8 : 5)) * 3.2 + rr(0, .8), pick()); s.queue.sort((a, b) => a.t - b.t); return; }
    // 開場就有一群在中間，中段一波一波來，最後三成是大屍潮。
    const first = Math.round(n * .11), tide = Math.round(n * .34), mid = n - first - tide;
    for (let i = 0; i < first; i++) put(.05, 'walker', rr(-31, -19));
    for (let i = 0; i < mid; i++) { const w = Math.floor(i / mid * 7); put(1.5 + w * 6.4 + rr(0, 2.6), pick()); }
    for (let i = 0; i < tide; i++) put(49 + i / tide * 9, pick());
    if (s.def.mix.big) put(52, 'big');
    s.queue.sort((a, b) => a.t - b.t); s.tideAt = 49;
  }

  const emit = (s, type, data) => s.events.push({ type, ...data });
  function spawn(s, q) {
    const k = KINDS[q.kind], big = q.kind === 'giant' || q.kind === 'king' || q.kind === 'rock';
    let hp = k.hp * (big ? 1 : s.def.hp);
    const z = { id: ++s.id, kind: q.kind, x: q.x, z: q.z, y: 0, hp, max: hp, r: k.r, s: k.s, kx: 0, kz: 0, hurt: 0, slow: 0, bite: 0, side: q.side || 0, phase: s.random() * 6, look: Math.floor(s.random() * 1e6), face: 0, v: k.v * (.9 + s.random() * .25) * (s.def.v || 1), ...q.extra };
    s.zs.push(z); if (q.kind !== 'rock') s.total++;
    if (q.kind === 'giant' || q.kind === 'king') {
      s.boss = z; Object.assign(z, { act: 'enter', at: 0, next: 0, rage: false, ults: 0 });
      emit(s, 'boss', { kind: q.kind, x: z.x, z: z.z });
    }
    return z;
  }
  function hurt(s, z, dmg, dx, dz, knock, how) {
    if (z.dead) return;
    if (z.guard) { emit(s, 'clang', { x: z.x, z: z.z }); return; }
    const before = z.hp; z.hp -= dmg * (1 + .3 * s.missing); z.hurt = .12;
    const heavy = z.boss || z.s > 1.5 ? .18 : z.kind === 'bucket' ? .55 : 1;
    if (z !== s.boss && z.kind !== 'rock') { z.kx += dx * knock * heavy; z.kz += dz * knock * heavy; }
    if (z.hp > 0) {
      emit(s, 'hit', { x: z.x, z: z.z, s: z.s, kind: z.kind, how });
      if (z.kind === 'bucket' && before > z.max * .5 && z.hp <= z.max * .5) { z.bare = true; emit(s, 'bucket', { x: z.x, z: z.z, dx, dz }); }
      return;
    }
    z.dead = true; s.kills++; s.combo++; s.comboT = 2.2; s.best = Math.max(s.best, s.combo);
    if (!s.ult) { const full = s.energy >= ULT_NEED; s.energy = Math.min(ULT_NEED, s.energy + (z.s > 1.5 ? 4 : 1)); if (!full && s.energy >= ULT_NEED) emit(s, 'ready'); }
    emit(s, 'kill', { z, dx, dz, knock, how });
    if (z.kind === 'bomber') blast(s, z.x, z.z, 3.4, 9 * s.def.hp, 14, 'bomber');
    if (z === s.boss) endBoss(s);
  }
  function blast(s, x, z, r, dmg, knock, how) {
    emit(s, 'boom', { x, z, r, how });
    for (const o of s.zs) {
      if (o.dead) continue;
      const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz);
      if (d < r + o.r) hurt(s, o, dmg * (d < r * .6 ? 1 : .6), dx / (d || 1), dz / (d || 1), knock, 'boom');
    }
  }
  function endBoss(s) {
    emit(s, 'bossDown', { x: s.boss.x, z: s.boss.z, kind: s.boss.kind });
    s.queue.length = 0; s.marks.length = 0;
    for (const o of s.zs) if (!o.dead) { const dx = o.x - s.boss.x, dz = o.z - s.boss.z, d = Math.hypot(dx, dz) || 1; o.dead = true; emit(s, 'kill', { z: o, dx: dx / d, dz: dz / d, knock: 16, how: 'boom' }); }
  }
  function hitPlayer(s, n, dx, dz) {
    const p = s.p; if (p.inv > 0 || p.down > 0 || s.over) return;
    p.hp -= n; p.inv = 1.2; p.rest = 0; p.vx += dx * 12; p.vz += dz * 12;
    if (p.hp <= 0) { p.hp = 0; p.down = 3; p.fire = false; if (s.combo) s.comboT = 0; emit(s, 'down', { x: p.x, z: p.z }); } else emit(s, 'ouch', { x: p.x, z: p.z });
  }
  function hitTower(s, n, loud) {
    const w = s.tower; if (s.over) return;
    w.quiet = 0;
    if (w.shield > 0) { w.shield -= n; if (w.shield <= 0) { w.shield = 0; emit(s, 'shieldOff'); } if (loud) emit(s, 'towerHit', { loud, shield: true }); return; }
    w.hp -= n; w.hurt = .25; if (loud) emit(s, 'towerHit', { loud });
    if (w.hp <= 0) { w.hp = 0; s.over = .001; s.won = false; emit(s, 'lost'); }
  }

  // ---------- 瞄準與武器 ----------
  const alive = z => !z.dead && (Math.abs(z.x) < 13.6 || z.s > 1.5) && z.z > -31;
  function score(s, z) {
    const p = s.p, d = Math.hypot(z.x - p.x, z.z - p.z), t = Math.hypot(z.x - TOWER.x, z.z - TOWER.z);
    return d - (z.kind === 'rock' ? 16 : 0) - (t < 5 ? 5 : 0) - (z.kind === 'bomber' ? 2 : 0) + (z === s.boss ? 5 : 0);
  }
  const steer = a => clamp(a, FRONT - ASSIST, FRONT + ASSIST);
  // 敵人身體有一部分在前方角度內就算對準
  const ahead = (p, z, angle) => { const d = p.z - z.z; return d > 0 && Math.abs(Math.atan2(z.x - p.x, d)) < angle + Math.atan(z.r / Math.max(1, d)); };
  function targets(s, n, range) {
    const p = s.p, list = [], angle = s.gun > 3 ? LOCK : ASSIST;
    for (const z of s.zs) if (alive(z) && !z.guard && ahead(p, z, angle) && Math.hypot(z.x - p.x, z.z - p.z) < range + z.r) list.push([score(s, z), z]);
    return list.sort((a, b) => a[0] - b[0]).slice(0, n).map(v => v[1]);
  }
  const RANGE = [27, 25, 15, 27, 25, 28];
  function bullet(s, a, o) {
    const p = s.p, off = o.off || 0;
    s.shots.push({ x: p.x + Math.cos(a) * 1.7 - Math.sin(a) * off, z: p.z + Math.sin(a) * 1.7 + Math.cos(a) * off, a, vx: Math.cos(a) * o.v, vz: Math.sin(a) * o.v, t: 0, hits: [], r: .25, knock: 5, pierce: 1, ...o });
  }
  function fire(s) {
    const p = s.p, near = targets(s, 1, RANGE[s.gun])[0];
    const aim = near ? steer(Math.atan2(near.z - p.z, near.x - p.x)) : FRONT, rr = (a, b) => a + s.random() * (b - a);
    p.aim = aim; p.kick = 1;
    const shot = d => emit(s, 'shot', { gun: s.gun, a: p.aim, side: p.side, x: p.x, z: p.z, ...d });
    if (s.gun === 0) { p.cool = .36; bullet(s, aim, { kind: 'cannon', v: 46, life: .62, dmg: 4, pierce: 4, r: .6, knock: 13 }); shot(); }
    if (s.gun === 1) {
      const two = targets(s, 2, RANGE[1]); p.side = -p.side; p.cool = .062;
      const z = two[p.side > 0 ? 0 : two.length - 1], a = z ? steer(Math.atan2(z.z - p.z, z.x - p.x)) : aim;
      bullet(s, a + rr(-.05, .05), { kind: 'neon', side: p.side, off: p.side * .5, v: 52, life: .52, dmg: 1.15, pierce: 2, knock: 3.2 }); shot({ a });
    }
    if (s.gun === 2) { p.cool = .46; for (let i = -5; i <= 5; i++) bullet(s, aim + i * .095 + rr(-.03, .03), { kind: 'fire', v: rr(30, 37), life: .42, dmg: 2.1, pierce: 4, r: .5, knock: 9 }); shot(); }
    if (s.gun === 3) { p.spin = Math.min(1, p.spin + .09); p.cool = .085 - p.spin * .047; bullet(s, aim + rr(-.075, .075), { kind: 'gat', v: 58, life: .5, dmg: 2.05, pierce: 3, r: .32, knock: 4 }); shot(); }
    if (s.gun === 4) {
      p.cool = .3; const path = [], used = new Set(); let z = near, x = p.x, y = p.z;
      while (z && path.length < 10) { used.add(z); path.push({ x: z.x, z: z.z, s: z.s, y: z.y }); x = z.x; y = z.z; z = null; let best = 6.5; for (const o of s.zs) { if (!alive(o) || used.has(o)) continue; const d = Math.hypot(o.x - x, o.z - y) - o.r; if (d < best) { best = d; z = o; } } }
      let k = 1; for (const o of used) { hurt(s, o, 8.5 * k, Math.cos(aim), Math.sin(aim), 5, 'zap'); k *= .95; }
      if (used.size === 1) hurt(s, near, 15, 0, 0, 0, 'zap');
      shot({ path });
    }
    if (s.gun === 5) {
      p.cool = .62; const list = targets(s, 18, RANGE[5]);
      for (let i = 0; i < 6; i++) { const z = list.length ? list[Math.floor(i * list.length / 6)] : null; s.shots.push({ kind: 'missile', t: 0, life: .5 + i * .05, x0: p.x + (i - 2.5) * .25, z0: p.z, x: p.x, z: p.z, tx: z ? z.x : p.x + Math.cos(aim) * (12 + i), tz: z ? z.z : p.z + Math.sin(aim) * (12 + i), target: z, bend: (i - 2.5) * 1.7, h: 3.2 + i % 3, y: 1.7 }); }
      shot();
    }
  }
  function shots(s, dt) {
    for (const b of s.shots) {
      b.t += dt;
      if (b.kind === 'missile') {
        if (b.target && !b.target.dead) { b.tx = b.target.x; b.tz = b.target.z; }
        const f = Math.min(1, b.t / b.life), u = f * f * .6 + f * .4;
        b.x = b.x0 + (b.tx - b.x0) * u + Math.sin(f * Math.PI) * b.bend; b.z = b.z0 + (b.tz - b.z0) * u; b.y = 1.7 + Math.sin(f * Math.PI) * b.h;
        if (f >= 1) { b.dead = true; blast(s, b.x, b.z, 2.5, 7.5, 12, 'missile'); }
        continue;
      }
      b.x += b.vx * dt; b.z += b.vz * dt;
      if (b.t > b.life || Math.abs(b.x) > 20) { b.dead = true; continue; }
      for (const z of s.zs) {
        if (z.dead || b.hits.includes(z.id)) continue;
        const dx = z.x - b.x, dz = z.z - b.z, r = z.r + b.r;
        if (dx * dx + dz * dz > r * r || Math.abs(z.x) > 15 && z.s < 1.5) continue;
        b.hits.push(z.id); hurt(s, z, b.dmg, b.vx / b.v, b.vz / b.v, b.knock, b.kind);
        if (--b.pierce <= 0) { b.dead = true; break; }
      }
    }
    s.shots = s.shots.filter(b => !b.dead);
  }

  // ---------- 塔 ----------
  function tower(s, dt) {
    const w = s.tower; w.quiet += dt; w.hurt = Math.max(0, w.hurt - dt);
    if (s.twr >= 3 && w.quiet > 5 && w.shield < 30) { if (!w.shield) emit(s, 'shieldOn'); w.shield = Math.min(30, w.shield + 10 * dt); }
    const near = s.zs.filter(z => alive(z) && !z.guard && Math.hypot(z.x - TOWER.x, z.z - TOWER.z) < 10 + z.r).sort((a, b) => Math.hypot(a.x - TOWER.x, a.z - TOWER.z) - Math.hypot(b.x - TOWER.x, b.z - TOWER.z));
    if (s.twr >= 2) for (const z of near) if (Math.hypot(z.x - TOWER.x, z.z - TOWER.z) < 7.5) z.slow = .3;
    w.cool -= dt;
    if (w.cool <= 0 && near.length) {
      w.cool = 1; const n = s.twr >= 1 ? 3 : 1, list = near.slice(0, n);
      emit(s, 'zap', { path: list.map(z => ({ x: z.x, z: z.z, s: z.s, y: z.y })) });
      for (const z of list) hurt(s, z, 2 * s.def.hp, 0, -1, 5, 'zap');
    }
    w.target = null;
    if (s.twr >= 4) { const z = s.zs.filter(z => alive(z) && !z.guard && Math.hypot(z.x - TOWER.x, z.z - TOWER.z) < 19).sort((a, b) => b.hp - a.hp)[0]; if (z) { w.target = z; w.laser += dt; if (w.laser > .1) { w.laser = 0; hurt(s, z, 2.4, 0, -1, .4, 'laser'); } } }
  }

  // ---------- 殭屍 ----------
  const MARK = (s, o) => { const m = { t: 0, r: 2, n: 1, ...o }; s.marks.push(m); emit(s, 'warn', { shape: m.shape || 'circle' }); return m; };
  function crowd(s, dt) {
    const p = s.p, cells = new Map();
    for (const z of s.zs) if (!z.dead && z.kind !== 'rock') { const k = Math.floor(z.x / 2) * 1000 + Math.floor(z.z / 2); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(z); }
    for (const z of s.zs) {
      if (z.dead) continue;
      z.hurt = Math.max(0, z.hurt - dt); z.slow = Math.max(0, z.slow - dt);
      if (z.kind === 'rock') {
        z.ft += dt; const f = Math.min(1, z.ft / z.dur); z.x = z.sx + (TOWER.x - z.sx) * f; z.z = z.sz + (TOWER.z - z.sz) * f; z.y = Math.sin(f * Math.PI) * 5 + 2 * (1 - f) * 2;
        if (f >= 1) { z.dead = true; emit(s, 'boom', { x: z.x, z: z.z - 1, r: 2.4, how: 'rock' }); hitTower(s, z.dmg, 1); }
        continue;
      }
      if (z === s.boss) { boss(s, z, dt); continue; }
      const k = KINDS[z.kind], chase = k.to === 'player' && !p.down; let tx = chase ? p.x : TOWER.x, tz = chase ? p.z : TOWER.z;
      if (z.side && Math.abs(z.x) > 12.8) { tx = 0; tz = z.z; } else z.side = 0;
      const dx = tx - z.x, dz = tz - z.z, d = Math.hypot(dx, dz) || 1, hold = z.kind === 'spitter' ? 11 : 0;
      z.face = Math.atan2(dx, dz);
      const atTower = Math.hypot(z.x - TOWER.x, z.z - TOWER.z) < TOWER.r + z.r + .35;
      let v = z.v * (z.slow > 0 ? .5 : 1) * (z.hurt > 0 ? .35 : 1);
      if (hold && d < hold && !z.side) v = 0;
      if (atTower && !chase) v = 0;
      let mx = dx / d * v, mz = dz / d * v;
      const cx = Math.floor(z.x / 2), cz = Math.floor(z.z / 2);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get((cx + i) * 1000 + cz + j) || []) {
        if (o === z) continue; const ex = z.x - o.x, ez = z.z - o.z, e = Math.hypot(ex, ez), m = (z.r + o.r) * .95;
        if (e < m && e > .001) { const f = (m - e) * 5 * (o.s > z.s ? 1.6 : 1); mx += ex / e * f; mz += ez / e * f; }
      }
      z.x += (mx + z.kx) * dt; z.z += (mz + z.kz) * dt; const drag = Math.exp(-6 * dt); z.kx *= drag; z.kz *= drag;
      if (!z.side) z.x = clamp(z.x, -13, 13);
      const wx = z.x - TOWER.x, wz = z.z - TOWER.z, w = Math.hypot(wx, wz), min = TOWER.r + z.r * .8;
      if (w < min) { z.x = TOWER.x + wx / (w || 1) * min; z.z = TOWER.z + wz / (w || 1) * min; }
      z.biting = atTower;
      if (atTower) {
        if (z.kind === 'bomber') { z.dead = true; s.kills++; emit(s, 'kill', { z, dx: 0, dz: -1, knock: 8, how: 'boom' }); blast(s, z.x, z.z, 3.2, 9 * s.def.hp, 12, 'bomber'); hitTower(s, 9, 1); continue; }
        z.bite += dt; if (z.bite > .7) { z.bite = 0; hitTower(s, k.bite * .7, .4); }
      }
      if (!p.down && p.inv <= 0 && !p.safe && Math.hypot(z.x - p.x, z.z - p.z) < z.r + .55) hitPlayer(s, 1, (p.x - z.x) / (z.r + .55), (p.z - z.z) / (z.r + .55));
      if (z.kind === 'spitter' && !z.side && d < hold + 1) { z.spit = (z.spit ?? 1) - dt; if (z.spit <= 0) { z.spit = 3.6; const tx = p.x + p.vx * .25, tz = p.z + p.vz * .25; MARK(s, { kind: 'spit', x: tx, z: tz, r: 1.7, delay: 1.25, sx: z.x, sz: z.z }); emit(s, 'spit', { x: z.x, z: z.z }); } }
    }
    s.zs = s.zs.filter(z => !z.dead);
  }

  // ---------- BOSS ----------
  function boss(s, z, dt) {
    const p = s.p, king = z.kind === 'king', fast = z.rage ? .68 : 1; z.at += dt;
    const go = act => { z.act = act; z.at = 0; z.fired = 0; }, walk = (x, zz, v) => { const dx = x - z.x, dz = zz - z.z, d = Math.hypot(dx, dz); if (d < .2) return true; z.x += dx / d * Math.min(d, v * dt); z.z += dz / d * Math.min(d, v * dt); z.walk = (z.walk || 0) + dt * v; return false; };
    const look = (x, zz) => { const a = Math.atan2(x - z.x, zz - z.z); z.face += Math.atan2(Math.sin(a - z.face), Math.cos(a - z.face)) * Math.min(1, dt * 6); };
    const call = n => { for (let i = 0; i < n; i++) s.queue.unshift({ t: s.t, kind: s.random() < .25 ? 'runner' : 'walker', x: clamp(z.x + (i - n / 2) * 2.2, -12, 12), z: z.z - 2 - s.random() * 4 }); emit(s, 'summon', { x: z.x, z: z.z }); };
    if (!z.rage && z.hp < z.max * .3) { z.rage = true; emit(s, 'rage', { x: z.x, z: z.z }); }
    if (king && z.act !== 'ult' && z.act !== 'enter' && ((z.ults === 0 && z.hp < z.max * .6) || (z.ults === 1 && z.hp < z.max * .2))) { s.marks = s.marks.filter(m => m.kind === 'spit'); go('ult'); z.guard = true; z.ults++; z.pulse = 0; z.safe = { x: p.x, z: p.z }; emit(s, 'kingUlt', { x: z.x, z: z.z }); }
    if (z.act === 'enter') {
      if (king) { z.guard = true; if (walk(0, -12, 7)) { if (!z.fired) { z.fired = 1; z.at = 0; emit(s, 'roar', { x: z.x, z: z.z }); for (const f of s.fences) if (f.i < 5) f.at = s.t; } if (z.at > 2) { z.guard = false; go('idle'); } } look(0, 5); return; }
      if (!z.fired) { z.fired = 1; const f = s.fences.find(f => f.side === 1 && f.i === 2); f.state = 'down'; f.t = 9; emit(s, 'fence', { f, smash: true }); }
      look(0, 0); if (walk(3, -11, 5)) { emit(s, 'roar', { x: z.x, z: z.z }); go('idle'); } return;
    }
    if (z.act === 'idle') {
      look(p.x, p.z); const gx = clamp(p.x * .6 + Math.sin(s.t * .5) * 5, -8, 8), gz = king ? -11.5 : -10 + Math.sin(s.t * .37) * 2; walk(gx, gz, z.v / fast);
      if (z.at > 1.15 * fast) { const list = king ? ['orb', 'laser', 'call', 'stomp', 'laser'] : ['rock', 'stomp', 'rock', 'charge']; go(list[z.next++ % list.length]); }
      return;
    }
    if (z.act === 'rock' || z.act === 'orb') {
      look(TOWER.x, TOWER.z); const n = (king ? 4 : 1) + (z.rage ? 1 : 0), first = .95 * fast;
      if (z.fired < n && z.at > first + z.fired * .45) { z.fired++; const rock = spawn(s, { kind: 'rock', x: z.x, z: z.z, extra: { ft: 0, dur: king ? 3.1 : 2.8, sx: z.x + (z.fired - (n + 1) / 2) * (king ? 4.5 : 3), sz: z.z, dmg: king ? 14 : 17, orb: king } }); rock.hp = rock.max = king ? 170 : 12; emit(s, 'throw', { x: z.x, z: z.z, orb: king }); }
      if (z.at > first + n * .45 + .5) go('idle'); return;
    }
    if (z.act === 'stomp') { look(p.x, p.z); if (z.fired === 0) { z.fired = 1; MARK(s, { kind: 'stomp', x: z.x, z: z.z, r: 8.5, delay: 1.35 * fast + .1 }); MARK(s, { kind: 'stomp', x: p.x, z: p.z, r: 3, delay: 1.35 * fast + .1 }); } if (z.at > 1.35 * fast + .7) go('idle'); return; }
    if (z.act === 'charge') {
      if (z.fired === 0) { z.fired = 1; z.cx = clamp(p.x, -8, 8); z.home = { x: z.x, z: z.z }; z.lane = MARK(s, { kind: 'charge', shape: 'lane', x: z.cx, r: 2.6, z0: z.z - 2, z1: 8, delay: 1.5 * fast, hold: .7, n: 1 }); }
      // 前段路線跟著玩家，鎖定後才衝：往旁邊跑可以把巨人引開塔
      if (z.at < .85 * fast) z.lane.x = z.cx = clamp(p.x, -10, 10);
      look(z.cx, 9); if (z.at < 1.5 * fast) { walk(z.cx, z.z, 9); return; }
      if (z.fired === 1) { z.z += 30 * dt; if (z.z > 3) { z.fired = 2; z.at = 9; emit(s, 'slam', { x: z.x, z: z.z }); if (Math.abs(z.x) < 4.5) hitTower(s, 22, 1); } return; }
      if (z.at > 10.3) { if (walk(z.x, -9, 11)) go('idle'); } return;
    }
    if (z.act === 'laser') {
      const n = z.rage ? 2 : 1, each = 1.45 * fast + .95; look(0, 5);
      if (z.fired < n && z.at > z.fired * each) { const side = z.fired === 0 ? (p.x < 0 ? -1 : 1) : -z.lastSide; z.lastSide = side; z.fired++; MARK(s, { kind: 'laser', shape: 'half', side, delay: 1.45 * fast, hold: .8, n: 1 }); }
      if (z.at > n * each + .5) go('idle'); return;
    }
    if (z.act === 'call') { if (!z.fired && z.at > .6) { z.fired = 1; call(z.rage ? 8 : 6); } if (z.at > 1.4) go('idle'); return; }
    if (z.act === 'ult') {
      walk(0, -12, 8); look(0, 5); const n = z.ults > 1 ? 4 : 3, every = z.ults > 1 ? 2.5 : 3;
      if (z.pulse < n && z.at > 1.2 + z.pulse * every) { z.pulse++; let x, y, i = 0; do { x = (s.random() * 2 - 1) * 10; y = -7 + s.random() * 9; } while (i++ < 40 && (Math.hypot(x - z.safe.x, y - z.safe.z) > 10 || Math.hypot(x - z.safe.x, y - z.safe.z) < 5)); z.safe = { x, z: y }; MARK(s, { kind: 'ult', shape: 'safe', x, z: y, r: 3.3, delay: every - .45, hold: .2, n: 2 }); }
      if (z.at > 1.4 + n * every) { z.guard = false; z.tired = 2.5; go('tired'); emit(s, 'tired', { x: z.x, z: z.z }); } return;
    }
    if (z.act === 'tired' && z.at > 2.5) go('idle');
  }
  function inside(m, p) {
    if (m.shape === 'lane') return Math.abs(p.x - m.x) < m.r + .3 && p.z > m.z0;
    if (m.shape === 'half') return p.x * m.side > -.2;
    const d = Math.hypot(p.x - m.x, p.z - m.z); return m.shape === 'safe' ? d > m.r + .2 : d < m.r + .3;
  }
  function marks(s, dt) {
    for (const m of s.marks) {
      m.t += dt; if (m.t < m.delay) continue;
      if (!m.on) { m.on = true; emit(s, 'strike', { m }); }
      if (!m.hit && inside(m, s.p) && !s.p.down) { m.hit = true; hitPlayer(s, m.n, 0, .6); }
      if (m.t > m.delay + (m.hold || .08)) m.dead = true;
    }
    s.marks = s.marks.filter(m => !m.dead);
  }

  // ---------- 鐵網、空投、大招 ----------
  function fences(s, dt) {
    for (const f of s.fences) {
      if (f.state === 'up' && s.t >= f.at) { f.state = 'shake'; f.t = 0; emit(s, 'rattle', { f }); }
      else if (f.state === 'shake' && (f.t += dt) > (s.def.boss ? 1.2 : 3)) { f.state = 'down'; f.t = 0; emit(s, 'fence', { f }); for (let i = 0; i < (s.def.boss ? 0 : 4); i++) spawn(s, { kind: 'walker', x: f.side * (15.3 + i * .8), z: f.z + (i % 3 - 1) * 1.6, side: f.side }); }
      else if (f.state === 'down') f.t += dt;
    }
  }
  function options(s) { const o = []; if (s.gun < MAX_GUN) o.push('gun'); if (s.twr < MAX_TOWER) o.push('tower'); return o; }
  function upgrade(s, what) {
    if (what === 'gun' && s.gun < MAX_GUN) { s.gun++; s.p.cool = .25; s.p.spin = 0; }
    if (what === 'tower' && s.twr < MAX_TOWER) { s.twr++; s.tower.hp = Math.min(s.tower.max, s.tower.hp + 25); if (s.twr >= 3) s.tower.shield = 30; }
    s.missing = Math.max(0, s.missing - 1);
    emit(s, 'upgrade', { what, gun: s.gun, tower: s.twr });
  }
  function drops(s, dt) {
    const p = s.p, rr = (a, b) => a + s.random() * (b - a);
    if (!s.def.boss && !s.dropped && s.t > 20) { s.dropped = true; const side = s.random() < .5 ? -1 : 1; s.drop = { x: side * rr(6.5, 9.5), z: rr(-10, -6), t: 0, fall: 2, hold: 0, life: 27 }; emit(s, 'drop', { x: s.drop.x, z: s.drop.z }); }
    const d = s.drop;
    if (d) {
      d.t += dt; if (d.t > d.fall && !d.landed) { d.landed = true; emit(s, 'land', { x: d.x, z: d.z }); for (const z of s.zs) { const dx = z.x - d.x, dz = z.z - d.z, e = Math.hypot(dx, dz); if (e < 4) hurt(s, z, 4 * s.def.hp, dx / (e || 1), dz / (e || 1), 14, 'boom'); } }
      d.in = !!d.landed && !p.down && Math.hypot(p.x - d.x, p.z - d.z) < HOLD_R;
      if (d.in) { d.hold += dt; if (d.hold >= HOLD) { s.drop = null; emit(s, 'open', { x: d.x, z: d.z }); const o = options(s), cx = clamp(d.x, -8.2, 8.2); if (!o.length) { s.energy = ULT_NEED; emit(s, 'upgrade', { what: 'ult' }); emit(s, 'ready'); } else s.choice = { t: 0, list: o.map((what, i) => ({ what, x: cx + (o.length > 1 ? i * 7 - 3.5 : 0), z: d.z + .2 })) }; } }
      else if (d.t > d.fall + d.life) { s.drop = null; emit(s, 'gone', { x: d.x, z: d.z }); }
    }
    const c = s.choice;
    if (c) { c.t += dt; if (c.t > .35 && !p.down) for (const o of c.list) if (Math.hypot(p.x - o.x, p.z - o.z) < 1.9) { s.choice = null; upgrade(s, o.what); emit(s, 'took', { what: o.what, x: o.x, z: o.z }); blast(s, o.x, o.z, 5, 3 * s.def.hp, 18, 'nova'); break; } }
  }
  function ultimate(s, dt) {
    const u = s.ult; if (!u) return;
    u.t += dt;
    while (u.n < 16 && u.t > .35 + u.n * .14) {
      let x, z; const list = s.zs.filter(alive), o = list.length && u.n % 4 !== 3 ? list[Math.floor(s.random() * list.length)] : null;
      if (o) { x = o.x; z = o.z; } else { x = (s.random() * 2 - 1) * 11; z = -22 + s.random() * 24; }
      if (u.n % 5 === 0 && s.boss && !s.boss.dead) { x = s.boss.x; z = s.boss.z; }
      u.n++; u.falls.push({ x, z, t: 0 });
    }
    for (const f of u.falls) { f.t += dt; if (f.t > .55 && !f.done) { f.done = true; blast(s, f.x, f.z, 4.4, 20 * s.def.hp, 22, 'meteor'); } }
    if (u.n >= 16 && u.falls.every(f => f.done)) s.ult = null;
  }

  function tick(s, input) {
    const dt = STEP, p = s.p; s.t += dt;
    if (s.over) { s.over += dt; if (s.over > 2.2) s.done = true; p.fire = false; p.vx = p.vz = 0; shots(s, dt); return; }
    if (s.comboT > 0 && (s.comboT -= dt) <= 0 && s.combo) { emit(s, 'comboEnd', { n: s.combo }); s.combo = 0; }
    p.inv = Math.max(0, p.inv - dt); p.cool -= dt; p.kick = Math.max(0, p.kick - dt * 9); p.rest += dt;
    if (p.rest > 7 && p.hp < PLAYER_HP && !p.down) { p.hp++; p.rest = 4; emit(s, 'heal'); }
    if (p.down > 0) { p.down -= dt; p.vx *= .8; p.vz *= .8; if (p.down <= 0) { p.down = 0; p.hp = PLAYER_HP; p.inv = 2.5; p.x = 0; p.z = 1.2; emit(s, 'up', { x: p.x, z: p.z }); blast(s, p.x, p.z, 5, 2, 20, 'nova'); } }
    else {
      let mx = input.x || 0, mz = input.z || 0; const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
      const k = 1 - Math.exp(-14 * dt); p.vx += (mx * SPEED - p.vx) * k; p.vz += (mz * SPEED - p.vz) * k;
      p.walk += Math.hypot(p.vx, p.vz) * dt;
      p.fire = !!input.fire;
      if (p.fire) { if (p.cool <= 0) fire(s); } else { p.spin = Math.max(0, p.spin - dt * 2); p.aim = FRONT; }
      p.lock = !!targets(s, 1, RANGE[s.gun])[0];
      if (input.ult && s.energy >= ULT_NEED && !s.ult) { s.energy = 0; s.ult = { t: 0, n: 0, falls: [] }; p.inv = Math.max(p.inv, 2.6); emit(s, 'ult', { x: p.x, z: p.z }); }
    }
    p.x = clamp(p.x + p.vx * dt, -AREA.x, AREA.x); p.z = clamp(p.z + p.vz * dt, AREA.far, AREA.near);
    const wx = p.x - TOWER.x, wz = p.z - TOWER.z, w = Math.hypot(wx, wz); if (w < TOWER.r + .5) { p.x = TOWER.x + wx / (w || 1) * (TOWER.r + .5); p.z = TOWER.z + (w ? wz / w : -1) * (TOWER.r + .5); }
    if (s.tideAt && s.t > s.tideAt) { s.tideAt = 0; emit(s, 'tide'); }
    while (s.queue.length && s.queue[0].t <= s.t && s.zs.length < 125) spawn(s, s.queue.shift());
    fences(s, dt); drops(s, dt); ultimate(s, dt); shots(s, dt); crowd(s, dt); tower(s, dt); marks(s, dt);
    s.zs = s.zs.filter(z => !z.dead);
    if (!s.over) {
      const clear = s.def.boss ? s.boss && s.boss.dead : !s.queue.length && !s.zs.length && !s.choice && !(s.drop && s.drop.in);
      if (clear) { s.over = .001; s.won = true; if (s.level === 5) { upgrade(s, 'gun'); upgrade(s, 'tower'); } emit(s, 'won'); }
    }
  }
  const medal = s => s.tower.hp >= 80 ? 'gold' : s.tower.hp >= 50 ? 'silver' : 'bronze';
  return { create, tick, expected, medal, inside, panelZ, AREA, TOWER, FENCE, PANELS, GUNS, TOWERS, KINDS, LEVELS, MAX_GUN, MAX_TOWER, PLAYER_HP, HOLD, HOLD_R, ULT_NEED, STEP };
})();
if (typeof module !== 'undefined') module.exports = ZombieCore;
