// 「殭屍來了！」規則：不碰畫面與聲音，可在 Node 執行。座標 x 左右、z 前後（負值是遠方），單位約一公尺。
const ZombieCore = (() => {
  'use strict';
  const AREA = { x: 12.4, far: -15, near: 2.9 }, FENCE = 14, PANELS = 7;
  const SPEED = 10, PLAYER_HP = 5, ULT_NEED = 40, STEP = 1 / 60;
  // 只往前方（-z）射擊。ASSIST 是子彈能偏向敵人的角度；LOCK 是電漿砲能鎖定的角度；SPAN 是散射最大張角，只蓋得住一路多一點。
  const FRONT = -Math.PI / 2, ASSIST = 5 * Math.PI / 180, LOCK = 12 * Math.PI / 180, SPAN = .6;
  // z 防守線位置；lanes 三路的中心；half 每路的半寬；gateZ 門的位置；towers 塔的位置（在防守線後面，不擋路）
  // itemLife、rage、freeze、gate、rest 是秒數：道具停留、火力全開、全場冰凍、選門時間、選完到開打；dash 之前殭屍用跑的衝進畫面
  const LINE = { z: 4.4, max: 10, lanes: [-9.2, 0, 9.2], half: 4.3, gateZ: -2.9, towers: [[-9.2, 6.4], [0, 6.4], [9.2, 6.4]], itemLife: 8, rage: 5, freeze: 4, dash: -15, gate: 8, rest: 2.4 };

  // ---------- 武器與強化 ----------
  const GUNS = ['爆裂手砲', '霓虹雙衝鋒槍', '龍息散彈槍', '六管旋風機砲', '雷神電漿砲'];
  // cool 間隔秒數、dmg 傷害、pierce 可穿過幾隻、r 子彈半徑、v 速度、life 飛行秒數、fan 一次幾發、gap 每發夾角、chain 電到幾隻、dps 每秒傷害（算爆炸與進化用）
  const ARSENAL = [
    { cool: .3, dmg: 4, pierce: 5, r: .7, v: 46, life: .54, knock: 11, dps: 13.3 },
    { cool: .08, dmg: 3, pierce: 3, r: .4, v: 52, life: .5, knock: 3.5, dps: 30 },
    { cool: .4, dmg: 3.4, pierce: 4, r: .5, v: 40, life: .5, knock: 9, fan: 5, gap: .1, dps: 38 },
    { cool: .052, dmg: 3.7, pierce: 4, r: .38, v: 58, life: .46, knock: 4, dps: 46 },
    { cool: .27, dmg: 12, chain: 8, knock: 5, dps: 52 }
  ];
  const MAX_GUN = ARSENAL.length - 1, MODS = ['pierce', 'blast', 'spread', 'rapid'], FORTS = ['ice', 'cannon', 'zap'], MAX_LV = 3;
  const PICKS = { gun: '換新槍', pierce: '子彈穿透', blast: '爆炸彈', spread: '散射', rapid: '射速加快', ice: '冰凍塔', cannon: '火砲塔', zap: '閃電塔', repair: '防線補 2 格', charge: '大招集滿' };
  // 進化：need 是材料（強化等級），from 是最早在第幾關出現；只有選了進化門才會得到，效果可以疊加
  const EVOS = { firework: { name: '煙火大砲', need: { spread: 1, blast: 1 }, from: 3 }, laser: { name: '貫穿雷射', need: { pierce: 2, rapid: 2 }, from: 6 }, blades: { name: '迴旋飛刃', need: { spread: 2, pierce: 2 }, from: 8 } };
  const PIERCE = [0, 7, 11, 16], RAPID = [1, .5, .42, .36], BLAST = [0, 2.5, 2.8, 3.1];
  // 三種塔：cool 間隔秒數、v 子彈速度、r 子彈半徑、dmg 傷害（乘上該關殭屍血量倍數）、from 從多遠開始打
  const TURRET = {
    ice: { cool: .6, v: 26, r: .55, dmg: .6, from: -14, shot: 'turretIce' }, cannon: { cool: 1.3, v: 23, r: .6, dmg: 2.5, from: -20, shot: 'turretFire' }, zap: { cool: 1, v: 30, r: .55, dmg: 2.1, from: -16, shot: 'turretZap' }
  };
  // 塔的傷害比殭屍血量長得慢：後面的關卡只靠塔守不住
  const FORT_GROW = .4, FORT_LV = [0, 1, 1.35, 1.7];
  // 各關最多能拿到的等級：分散開放，約第 9 關才接近拿滿
  const caps = level => ({ gun: Math.min(MAX_GUN, Math.floor(level / 2)), lv: level < 2 ? 1 : level < 5 ? 2 : 3, fort: level < 2 ? 1 : level < 7 ? 2 : 3 });
  const blank = () => ({ gun: 0, mods: { pierce: 0, blast: 0, spread: 0, rapid: 0 }, evos: [], forts: [null, null, null] });
  const copy = b => ({ gun: b.gun, mods: { ...b.mods }, evos: [...b.evos], forts: b.forts.map(f => f && { ...f }) });
  // 選了這種強化就湊齊材料的進化（還沒擁有、這一關已開放）
  const evolution = (b, id, level) => Object.keys(EVOS).find(k => !b.evos.includes(k) && level >= EVOS[k].from && EVOS[k].need[id] && Object.entries(EVOS[k].need).every(([m, n]) => b.mods[m] + (m === id) >= n)) || null;
  // 把一道門的強化加到裝備上
  function improve(b, g) {
    if (g.id === 'gun') b.gun = Math.min(MAX_GUN, b.gun + 1);
    else if (g.evo) { for (const [m, n] of Object.entries(EVOS[g.evo].need)) b.mods[m] = Math.max(b.mods[m], n); if (!b.evos.includes(g.evo)) b.evos.push(g.evo); }
    else if (MODS.includes(g.id)) b.mods[g.id] = Math.min(MAX_LV, b.mods[g.id] + 1);
    else if (FORTS.includes(g.id)) { const f = b.forts[g.lane]; if (!f) b.forts[g.lane] = { id: g.id, lv: 1 }; else if (f.id === g.id) f.lv = Math.min(MAX_LV, f.lv + 1); }
    return b;
  }
  // 照順序過關時常見的選擇；任選關卡時用前 3×(關卡−1) 個
  // 數字是塔的位置；! 開頭是進化門
  const USUAL = ['rapid', 'cannon1', 'blast', 'gun', 'ice0', 'spread', '!firework', 'pierce', 'zap2', 'gun', 'rapid', 'cannon1', 'blast', 'ice0', 'pierce', '!laser', 'gun', 'spread', 'zap2', 'rapid', 'cannon1', '!blades', 'gun', 'pierce', 'blast', 'ice0', 'spread'];
  const expected = level => USUAL.slice(0, 3 * (level - 1)).reduce((b, t) => improve(b, t[0] === '!' ? { evo: t.slice(1) } : { id: t.replace(/\d/, ''), lane: +t.slice(-1) || 0 }), blank());
  // 檢查存檔的裝備；看不懂就回傳 null，改用 expected
  function clean(b) {
    try {
      const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max; if (!int(b.gun, MAX_GUN) || !MODS.every(m => int(b.mods[m], MAX_LV)) || b.forts.length !== 3 || !b.forts.every(f => f === null || FORTS.includes(f.id) && int(f.lv, MAX_LV) && f.lv)) return null;
      const r = copy({ ...b, evos: [] }); r.evos = Object.keys(EVOS).filter(k => Array.isArray(b.evos) && b.evos.includes(k) && Object.entries(EVOS[k].need).every(([m, n]) => r.mods[m] >= n)); return r;
    } catch { return null; }
  }

  // ---------- 殭屍與關卡 ----------
  // hp 血量、v 速度、r 半徑、s 體型、leak 過線扣幾格
  const KINDS = {
    walker: { hp: 2, v: 3.5, r: .6, s: 1, leak: 1 }, runner: { hp: 1.5, v: 5.6, r: .55, s: .9, leak: 1 }, bucket: { hp: 6.5, v: 3, r: .62, s: 1, leak: 1 }, big: { hp: 26, v: 2.5, r: 1.1, s: 1.9, leak: 3 },
    // plate 盾牌的血量；擋住子彈也擋住穿透，爆炸傷害加倍
    shield: { hp: 3, v: 3, r: .66, s: 1.05, leak: 1, plate: 8 }, spitter: { hp: 4, v: 3.4, r: .6, s: 1.05, leak: 1 }, bomber: { hp: 3, v: 4, r: .7, s: 1.1, leak: 2 }, hopper: { hp: 3, v: 3.7, r: .6, s: 1, leak: 1 },
    giant: { hp: 1, v: 2.6, r: 1.9, s: 2.9, leak: 3 }, king: { hp: 1, v: 3, r: 1.8, s: 2.7, leak: 3 }, rock: { hp: 1, v: 0, r: 1.3, s: 1, leak: 1 }
  };
  // hp 血量倍數、v 速度倍數、size 隻數倍數（乘上 PACKS）、fresh 這一關新登場的殭屍。mix 三波的比例、big 三波的大塊頭數量、
  // falls 鐵網倒下的 [第幾波, 秒, 左右, 第幾片]、triple 最後一波三路一起來的 [起, 訖] 團、drops 三波各掉什麼道具
  const LEVELS = [
    { hp: 1.2, v: 1.2, size: 1, mix: [{ walker: 1 }, { walker: 1 }, { walker: 1 }], big: [0, 0, 3] },
    { hp: 1.6, v: 1.2, size: 1.04, fresh: 'runner', mix: [{ walker: 5, runner: .7 }, { walker: 5, runner: 1 }, { walker: 5, runner: 1.4 }], big: [0, 1, 4] },
    { hp: 3.2, v: 1.4, size: 1.07, fresh: 'bucket', mix: [{ walker: 6, bucket: 1 }, { walker: 6, runner: 1, bucket: 1.2 }, { walker: 6, runner: 1, bucket: 1.5 }], big: [0, 1, 4], falls: [[1, 7, -1, 2]] },
    { hp: 4.8, v: 1.4, size: 1.1, fresh: 'shield', mix: [{ walker: 6, shield: 1 }, { walker: 6, runner: 1, shield: 1.1 }, { walker: 6, runner: 1, bucket: 1, shield: 1.2 }], big: [0, 2, 5], falls: [[1, 6, 1, 2]] },
    { hp: 4.5, v: 1.35, size: 1, boss: 'giant', bossHp: 13500, mix: [{ walker: 1 }, { walker: 5, runner: 1 }, { walker: 5, runner: 1, bucket: .7 }], packs: [18, 22, 26] },
    { hp: 13, v: 1.4, size: 1.14, fresh: 'spitter', mix: [{ walker: 8, spitter: .6 }, { walker: 8, runner: 1.2, spitter: .6, bucket: 1 }, { walker: 8, runner: 1.5, spitter: .6, shield: 1 }], big: [0, 2, 5], falls: [[1, 6, -1, 3], [2, 12, 1, 2]] },
    { hp: 20, v: 1.4, size: 1.18, fresh: 'bomber', mix: [{ walker: 8, bomber: .9 }, { walker: 8, runner: 1.2, bomber: .9, bucket: 1 }, { walker: 8, runner: 1.5, bomber: 1, shield: .8, spitter: .3 }], big: [0, 2, 5], falls: [[1, 6, 1, 2], [2, 11, -1, 2]] },
    { hp: 29, v: 1.4, size: 1.22, fresh: 'hopper', mix: [{ walker: 8, hopper: 1 }, { walker: 8, runner: 1.2, hopper: 1.3, bucket: 1 }, { walker: 8, runner: 1.5, hopper: 1.5, shield: .8, bomber: .6 }], big: [0, 3, 6], falls: [[0, 9, -1, 3], [1, 6, 1, 3], [2, 10, -1, 2], [2, 10, 1, 2]] },
    { hp: 31, v: 1.45, size: 1.32, focus: [2, 2, 2], triple: [3, 6], mix: [{ walker: 8, runner: 1.5, bucket: 1, hopper: .6 }, { walker: 8, runner: 1.5, shield: 1, bomber: .8, spitter: .3 }, { walker: 9, runner: 2, bucket: 1, shield: .8, bomber: .8, hopper: .8, spitter: .3 }], big: [1, 3, 7], falls: [[0, 8, 1, 3], [1, 6, -1, 2], [2, 9, 1, 2], [2, 17, -1, 3]] },
    { hp: 42, v: 1.5, size: 1, boss: 'king', bossHp: 21000, mix: [{ walker: 6, runner: 1 }, { walker: 6, runner: 1, bucket: .6, bomber: .5 }, { walker: 6, runner: 1, hopper: .7, shield: .5 }], packs: [32, 38, 42] }
  ];
  // 一團一團的隻數：輪流走主攻路，第三波最後兩團（大屍潮）同時來。stray 是走其他路的零星殭屍，逼玩家跑位
  const PACKS = [{ time: 23, focus: 1, packs: [12, 15, 18, 20, 22], stray: 6 }, { time: 34, focus: 2, packs: [20, 22, 24, 24, 26, 26, 28, 28], stray: 12 }, { time: 44, focus: 2, packs: [22, 24, 24, 26, 26, 26, 28, 58, 58], tide: 2, stray: 14 }];
  LEVELS.forEach((d, n) => {
    d.waves = PACKS.map((w, i) => ({ time: w.time, focus: d.focus ? d.focus[i] : w.focus, packs: w.packs.map(k => Math.round(k * Math.min(d.size, k > 50 ? 1.05 : 9))), tide: w.tide || 1, stray: w.stray, mix: d.mix[i], big: d.big ? d.big[i] : 0, falls: (d.falls || []).filter(f => f[0] === i).map(f => f.slice(1)), items: [[9, (n + i) % 2 ? 'nuke' : 'freeze']] }));
    d.total = d.boss ? 360 : d.waves.reduce((a, w) => a + w.packs.reduce((x, y) => x + y, 0) + w.stray + w.big, 0);
  });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), panelZ = i => 1 - i * 6, emit = (s, type, data) => s.events.push({ type, ...data });
  const between = (s, a, b) => a + s.random() * (b - a), shuffle = (s, a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(s.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const laneAt = x => x < -4.6 ? 0 : x > 4.6 ? 2 : 1;

  function create(level, load, random = Math.random) {
    const def = LEVELS[level - 1], s = {
      level, def, build: clean(load) || expected(level), boss: null, t: 0, over: 0, won: false, done: false, events: [], random,
      p: { x: 0, z: 1, vx: 0, vz: 0, hp: PLAYER_HP, inv: 0, down: 0, aim: FRONT, rest: 0, fire: false, cool: 0, spin: 0, side: 1, kick: 0, walk: 0, boom: 0 },
      zs: [], shots: [], marks: [], queue: [], fences: [], energy: 0, combo: 0, comboT: 0, best: 0, kills: 0, total: 0, id: 0,
      line: { hp: LINE.max, max: LINE.max, saved: false, wave: 0, phase: '', at: 0, gates: null, focus: [], danger: [0, 0, 0], items: [], drops: [], rage: 0, freeze: 0, size: 1, bolts: [], cool: [0, 0, 0], kick: [0, 0, 0], blades: [], bladeT: 0, beam: 0, beamT: 0 }
    };
    s.build.evos = s.build.evos.filter(k => EVOS[k].from <= level); // 舊存檔提早拿到的進化，等到那一關再給
    for (const k of [-1, 1]) for (let i = 0; i < PANELS; i++) s.fences.push({ side: k, i, z: panelZ(i), at: Infinity, state: 'up', t: 0 });
    openGates(s); return s;
  }
  function spawn(s, q) {
    const k = KINDS[q.kind], hp = k.hp * s.def.hp;
    const z = { id: ++s.id, kind: q.kind, x: q.x, z: q.z, y: 0, hp, max: hp, r: k.r, s: k.s, kx: 0, kz: 0, hurt: 0, slow: 0, side: q.side || 0, phase: s.random() * 6, look: Math.floor(s.random() * 1e6), face: 0, v: k.v * (.9 + s.random() * .25) * s.def.v, goal: q.x, lane: laneAt(q.x), ...q.extra };
    if (k.plate) z.plate = z.plateMax = k.plate * s.def.hp; if (q.kind === 'hopper') z.hopAt = between(s, -14, -8); if (q.kind === 'spitter') z.spits = 3;
    s.zs.push(z); if (q.kind !== 'rock') s.total++; return z;
  }

  // ---------- 傷害 ----------
  function hurt(s, z, dmg, dx, dz, knock, how) {
    if (z.dead || z.guard) return;
    const raging = s.line.rage > 0 && how !== 'meteor'; if (raging) knock *= 1.8;
    // 盾牌：正面的子彈先打在盾上，爆炸加倍
    if (z.plate > 0) {
      z.plate -= dmg * (how === 'boom' || how === 'meteor' ? 2 : 1); z.hurt = .06; if (z.plate > 0) { emit(s, 'clang', { x: z.x, z: z.z }); return; }
      emit(s, 'plate', { x: z.x, z: z.z, dx, dz }); dmg = how === 'meteor' ? dmg : 0; if (!dmg) return;
    }
    const boss = z === s.boss, before = z.hp; z.hp -= dmg; z.hurt = .12;
    const heavy = z.s > 1.5 ? .18 : z.kind === 'bucket' || z.kind === 'shield' ? .55 : 1;
    if (!boss && z.kind !== 'rock') { z.kx += dx * knock * heavy; z.kz += dz * knock * heavy; }
    if (boss) {
      if (z.act === 'charge' || z.act === 'run') z.taken += dmg;
      // 剩約 2/3、1/3 時暈倒，進入選門
      if (z.stage < 2 && z.hp <= z.max * (2 - z.stage) / 3) { z.hp = z.max * (2 - z.stage) / 3; faint(s, z); return; }
    }
    if (z.hp > 0) {
      emit(s, 'hit', { x: z.x, z: z.z, s: z.s, kind: z.kind, how });
      if (z.kind === 'bucket' && before > z.max * .5 && z.hp <= z.max * .5) { z.bare = true; emit(s, 'bucket', { x: z.x, z: z.z, dx, dz }); }
      return;
    }
    z.dead = true; if (z.kind !== 'rock') { s.kills++; s.combo++; s.comboT = 2.2; s.best = Math.max(s.best, s.combo); } if (raging) how = 'rage';
    if (!(s.line.rage > 0)) { const full = s.energy >= ULT_NEED; s.energy = Math.min(ULT_NEED, s.energy + (z.s > 1.5 ? 4 : 1) * 130 / s.def.total); if (!full && s.energy >= ULT_NEED) emit(s, 'ready'); }
    emit(s, 'kill', { z, dx, dz, knock, how });
    if (z.kind === 'bomber') blast(s, z.x, z.z, 3.4, 6 * s.def.hp, 14, 'bomber');
    if (boss) endBoss(s);
  }
  function blast(s, x, z, r, dmg, knock, how) {
    emit(s, 'boom', { x, z, r, how });
    for (const o of s.zs) {
      if (o.dead) continue; const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz);
      if (d < r + o.r) hurt(s, o, dmg * (d < r * .6 ? 1 : .6), dx / (d || 1), dz / (d || 1), knock, how === 'meteor' ? how : 'boom');
    }
  }
  function hitPlayer(s, n, dx, dz) {
    const p = s.p; if (p.inv > 0 || p.down > 0 || s.over) return;
    p.hp -= n; p.inv = 1.2; p.rest = 0; p.vx += dx * 12; p.vz += dz * 12;
    if (p.hp <= 0) { p.hp = 0; p.down = 3; p.fire = false; endRage(s); if (s.combo) s.comboT = 0; emit(s, 'down', { x: p.x, z: p.z }); } else emit(s, 'ouch', { x: p.x, z: p.z });
  }
  // 防線扣格。最後保險：每關第一次要歸零時留 1 格並清場，第二次才輸
  function dent(s, n, x, lane) {
    const l = s.line; if (s.over) return; l.hp -= n; l.hurt = .5; emit(s, n > 1 ? 'leakBig' : 'leak', { x, z: LINE.z, n, lane });
    if (l.hp > 0) return;
    if (l.saved) { l.hp = 0; s.over = .001; s.won = false; endRage(s); emit(s, 'lost'); return; }
    l.saved = true; l.hp = 1; emit(s, 'rescue', { x, z: LINE.z }); s.marks.length = 0;
    for (const o of s.zs) if (!o.dead && o !== s.boss) { o.dead = true; if (o.kind !== 'rock') s.kills++; emit(s, 'kill', { z: o, dx: 0, dz: -1, knock: 20, how: 'meteor' }); }
    if (s.boss && !s.boss.guard) { Object.assign(s.boss, { act: 'back', at: 0, fired: 0 }); }
  }

  // ---------- 射擊 ----------
  const alive = z => !z.dead && !z.guard && (Math.abs(z.x) < 13.6 || z.s > 1.5) && z.z > -31;
  const steer = a => clamp(a, FRONT - ASSIST, FRONT + ASSIST);
  // 敵人身體有一部分在前方角度內就算對準
  const ahead = (p, z, angle, a = 0) => { const d = p.z - z.z; return d > 0 && Math.abs(Math.atan2(z.x - p.x, d) - a) < angle + Math.atan(z.r / Math.max(1, d)); };
  function target(s, angle, range, a = 0, skip) {
    const p = s.p; let best = null, low = Infinity;
    for (const z of s.zs) if (alive(z) && !(skip && skip.has(z)) && ahead(p, z, angle, a)) { const d = Math.hypot(z.x - p.x, z.z - p.z); if (d > range + z.r) continue; const v = d - (z.kind === 'rock' ? 16 : 0) + (z === s.boss ? 5 : 0); if (v < low) { low = v; best = z; } }
    return best;
  }
  const reach = s => { const g = ARSENAL[s.build.gun]; return g.chain ? 25 : Math.min(27, g.v * g.life); };
  function fire(s) {
    const p = s.p, l = s.line, b = s.build, g = ARSENAL[b.gun], m = b.mods, hot = l.rage > 0, lock = target(s, g.chain ? LOCK : ASSIST, reach(s)), aim = lock ? steer(Math.atan2(lock.z - p.z, lock.x - p.x)) : FRONT;
    p.aim = aim; p.kick = 1; p.side = -p.side; p.spin = b.gun === 3 || hot ? Math.min(1, p.spin + .2) : 0;
    let cool = g.cool * RAPID[m.rapid] * (hot ? .5 : 1), dmg = g.dmg * (hot ? 1.5 : 1); if (cool < .034) { dmg *= .034 / cool; cool = .034; } p.cool = cool;
    const work = b.evos.includes('firework'), n = Math.max((g.fan || 1) + 2 * m.spread, work ? 5 : 1, hot ? 2 : 1), gap = Math.min(n === 2 ? .12 : g.fan ? g.gap : .16, SPAN / Math.max(1, n - 1)), boomy = m.blast && p.boom <= 0; if (boomy) p.boom = .13;
    const power = BLAST[m.blast] * (work ? 1.2 : 1) * (hot ? 1.15 : 1), burst = g.dps * .24 * (.8 + .2 * m.blast);
    const shot = d => emit(s, 'shot', { gun: b.gun, a: aim, side: p.side, x: p.x, z: p.z, hot, ...d });
    if (g.chain) {
      // 電漿砲：鎖定前方一隻，再跳到附近；散射會多放幾道
      const used = new Set(), reachN = g.chain + PIERCE[m.pierce] / 2 + (hot ? 4 : 0);
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * gap; let z = target(s, n > 1 ? .16 : LOCK, 25, a, used), x, y; const path = [];
        while (z && path.length < reachN) { used.add(z); path.push({ x: z.x, z: z.z, s: z.s, y: z.y, o: z }); x = z.x; y = z.z; z = null; let best = 4; for (const o of s.zs) if (alive(o) && !used.has(o)) { const d = Math.hypot(o.x - x, o.z - y) - o.r; if (d < best) { best = d; z = o; } } }
        let k = 1; for (const o of path) { hurt(s, o.o, dmg * k * (path.length < 3 ? 1.5 : 1), Math.cos(aim + a), Math.sin(aim + a), g.knock, 'zap'); k *= .95; delete o.o; }
        if (boomy && path[0] && i % 2 === 0) blast(s, path[0].x, path[0].z, power, burst, 7, 'bomb');
        if (i === 0) shot({ path }); else if (path.length) emit(s, 'zap', { from: { x: p.x, y: 1.66, z: p.z - 2.4 }, path, x: path[0].x, z: path[0].z });
      }
      return;
    }
    const tone = work ? 2 : m.blast ? 1 : m.pierce ? 5 : 0, jitter = b.gun === 3 ? .05 : b.gun === 1 ? .035 : 0;
    for (let i = 0; i < n; i++) {
      const a = aim + (i - (n - 1) / 2) * gap + (jitter ? between(s, -jitter, jitter) : 0), off = b.gun === 1 ? p.side * .5 : 0;
      s.shots.push({ x: p.x + Math.cos(a) * 1.7 - Math.sin(a) * off, z: p.z + Math.sin(a) * 1.7 + Math.cos(a) * off, a, vx: Math.cos(a) * g.v, vz: Math.sin(a) * g.v, v: g.v, t: 0, life: g.life, hits: [], gun: b.gun, hot, tone: work ? 2 + i % 3 : tone, dmg, pierce: g.pierce + PIERCE[m.pierce] + (hot ? 4 : 0), r: g.r * (hot ? 1.4 : 1), knock: g.knock, blast: boomy && i % 2 === 0 | n < 3 ? power : 0, burst });
    }
    shot();
  }
  function shots(s, dt) {
    for (const b of s.shots) {
      b.t += dt; b.x += b.vx * dt; b.z += b.vz * dt; if (b.t > b.life || Math.abs(b.x) > 17) { b.dead = true; continue; }
      for (const z of s.zs) {
        if (z.dead || z.guard || b.hits.includes(z.id)) continue; const dx = z.x - b.x, dz = z.z - b.z, r = z.r + b.r;
        if (dx * dx + dz * dz > r * r || Math.abs(z.x) > 15 && z.s < 1.5) continue;
        const plated = z.plate > 0; b.hits.push(z.id); hurt(s, z, b.dmg, b.vx / b.v, b.vz / b.v, b.knock, 'shot');
        if (b.blast && b.hits.length <= 2) blast(s, z.x, z.z, b.blast, b.burst, 7, 'bomb');
        if (--b.pierce <= 0 || plated) { b.dead = true; break; }
      }
    }
    s.shots = s.shots.filter(b => !b.dead);
  }
  // 進化的額外攻擊：貫穿雷射（按住就有一道長光束）、迴旋飛刃（往左右兩路飛出去再回來）
  function extras(s, dt) {
    const p = s.p, l = s.line, b = s.build, hot = l.rage > 0, dps = ARSENAL[b.gun].dps, firing = p.fire && !p.down; p.boom -= dt;
    l.beam = firing && b.evos.includes('laser') ? hot ? 1.5 : 1 : 0;
    if (l.beam && (l.beamT -= dt) <= 0) { l.beamT = .1; for (const z of s.zs) if (alive(z) && z.z < p.z && Math.abs(z.x - p.x) < .7 * l.beam + z.r) hurt(s, z, dps * .07 * l.beam, 0, -1, .5, 'laser'); }
    if (firing && b.evos.includes('blades') && (l.bladeT -= dt) <= 0) { l.bladeT = hot ? .8 : 1.5; for (const side of [-1, 1]) l.blades.push({ t: 0, side, x0: p.x, z0: p.z - 1, x: p.x, z: p.z - 1, hits: new Map(), big: hot }); emit(s, 'blade', { x: p.x, z: p.z }); }
    for (const k of l.blades) {
      k.t += dt; const u = k.t / 1.5, a = u * Math.PI * 2; if (u >= 1) { k.dead = true; continue; } k.x = k.x0 + k.side * 3.8 * (1 - Math.cos(a)); k.z = k.z0 - 9 * Math.abs(Math.sin(a));
      const way = u < .5 ? 1 : 2; for (const z of s.zs) if (alive(z) && k.hits.get(z.id) !== way && Math.hypot(z.x - k.x, z.z - k.z) < z.r + (k.big ? 1.9 : 1.3)) { k.hits.set(z.id, way); hurt(s, z, dps * .35, k.side * (way === 1 ? 1 : -1), -.3, 6, 'blade'); }
    }
    l.blades = l.blades.filter(k => !k.dead);
  }
  // 大招「火力全開」：玩家和所有塔一起加強
  function startRage(s) { s.energy = 0; s.line.rage = LINE.rage; s.p.cool = 0; emit(s, 'rageOn', { x: s.p.x, z: s.p.z }); }
  function endRage(s) { if (s.line.rage > 0) { s.line.rage = 0; emit(s, 'rageEnd', { x: s.p.x, z: s.p.z }); } }

  // ---------- 選門與每一波 ----------
  // 流程：選門 → 一波 → 選門 → 一波 → 選門 → 最後一波 → 過關。清光（或 BOSS 暈倒）才開下一次門，所以選門時場上沒有小怪。
  function offers(s) {
    const b = s.build, cap = caps(s.level), arms = [], forts = [], evos = [], wanted = new Set();
    // 進化門：這一關新開放的優先。材料齊了就出現；每關最後一次選門不管材料都會出現，選了就補齊材料
    for (const k of shuffle(s, Object.keys(EVOS).filter(k => !b.evos.includes(k) && EVOS[k].from <= s.level)).sort((x, y) => (EVOS[y].from === s.level) - (EVOS[x].from === s.level))) {
      const need = Object.entries(EVOS[k].need), lack = need.filter(([m, n]) => b.mods[m] < n), ids = [...lack, ...need].map(n => n[0]).filter(m => !evos.some(e => e.id === m));
      if ((ids.some(m => evolution(b, m, s.level) === k) || s.line.wave === 2) && ids.length && evos.length < 2) evos.push({ id: ids[0], lv: Math.max(b.mods[ids[0]], EVOS[k].need[ids[0]]), evo: k }); else if (EVOS[k].from === s.level) for (const n of lack) wanted.add(n[0]);
    }
    for (const id of MODS) if (b.mods[id] < cap.lv && !evos.some(e => e.id === id)) arms.push({ id, lv: b.mods[id] + 1, evo: null }); if (b.gun < cap.gun) arms.push({ id: 'gun', lv: b.gun + 1, evo: null });
    const free = shuffle(s, FORTS.filter(f => !b.forts.some(o => o && o.id === f)));
    for (const lane of shuffle(s, [0, 1, 2])) { const f = b.forts[lane]; if (!f) forts.push({ id: free.pop(), lane, fort: true, lv: 1 }); else if (f.lv < cap.fort) forts.push({ id: f.id, lane, fort: true, lv: f.lv + 1 }); }
    // 進化門、缺的材料、落後的槍先出現
    const first = g => g.id === 'gun' ? .5 + cap.gun - b.gun : wanted.has(g.id) ? 2 : 0;
    return { arms: [...evos, ...shuffle(s, arms).sort((x, y) => first(y) - first(x))], forts, evos: evos.length };
  }
  function openGates(s) {
    const l = s.line, w = s.def.waves[l.wave]; l.phase = 'gate'; l.at = 0; l.limit = LINE.gate; l.hurry = 4; l.focus = shuffle(s, [0, 1, 2]).slice(0, w.focus).sort();
    const { arms, forts, evos } = offers(s), list = [null, null, null]; let towers = Math.min(forts.length, forts.length > 1 && (s.random() < .4 && evos < 2 || arms.length < 2) ? 2 : 1); if (!arms.length) towers = Math.min(2, forts.length);
    while (towers--) { const g = forts.pop(); list[g.lane] = g; }
    // 強化拿完了就補防線或集滿大招
    const spare = () => s.energy < ULT_NEED && !list.some(g => g && g.id === 'charge') ? { id: 'charge', lv: 0 } : { id: 'repair', lv: 0 };
    for (const i of shuffle(s, [0, 1, 2])) if (!list[i]) list[i] = arms.shift() || (list.some(g => g && g.id === 'repair') ? spare() : { id: 'repair', lv: 0 });
    // 門出現時人就站在門口：先離開再進來才算，避免誤選
    list.forEach((g, i) => { g.lane = i; g.x = LINE.lanes[i]; g.armed = !atGate(s, g); }); l.gates = list;
    if (l.wave) emit(s, 'breathe', { x: s.p.x, z: s.p.z }); emit(s, 'gateOpen', { focus: l.focus, wave: l.wave, x: 0, z: LINE.gateZ });
  }
  const atGate = (s, g) => Math.abs(s.p.x - g.x) < 3.1 && Math.abs(s.p.z - LINE.gateZ) < 1;
  function takeGate(s, g, auto) {
    const l = s.line, old = s.build.evos.length; l.gates = null; l.at = Math.max(l.at, l.limit - LINE.rest); improve(s.build, g); if (g.fort) l.cool[g.lane] = .6;
    if (g.id === 'repair') { l.hp += 2; l.max = Math.max(l.max, l.hp); } if (g.id === 'charge') { s.energy = ULT_NEED; emit(s, 'ready'); }
    const evo = s.build.evos.length > old ? s.build.evos.at(-1) : null, at = { id: g.id, lane: g.lane, lv: g.lv, fort: !!g.fort, evo, auto: !!auto, x: g.fort ? LINE.towers[g.lane][0] : g.x, z: g.fort ? LINE.towers[g.lane][1] : LINE.gateZ };
    emit(s, 'gatePick', at); if (evo) emit(s, 'evolve', at);
  }
  const pickKind = (s, mix) => { const list = Object.entries(mix); let v = s.random() * list.reduce((a, k) => a + k[1], 0); for (const [k, w] of list) if ((v -= w) <= 0) return k; return 'walker'; };
  function startWave(s) {
    const l = s.line, w = s.def.waves[l.wave], last = l.wave === s.def.waves.length - 1, rest = [0, 1, 2].filter(i => !l.focus.includes(i));
    l.phase = 'wave'; l.at = 0; l.drops = w.items.map(i => [...i]); for (const [t, side, i] of w.falls) s.fences.find(o => o.side === side && o.i === i).at = s.t + t;
    const put = (t, kind, lane, back = 0) => {
      // 鐵網倒下後，一部分殭屍從旁邊加入左路或右路
      const hole = lane === 1 ? null : s.fences.find(f => f.side === lane - 1 && (f.state === 'down' || f.at + 3.2 < s.t + t)), x = LINE.lanes[lane] + between(s, -3.9, 3.9);
      if (hole && kind !== 'big' && s.random() < .2) s.queue.push({ t: s.t + t + back * .1, kind, x: hole.side * between(s, 15.5, 20), z: hole.z + between(s, -2, 2), side: hole.side, extra: { lane, goal: x } });
      else s.queue.push({ t: s.t + t, kind, x, z: -31 - back - between(s, 0, 1.2), extra: { lane, goal: x } });
    };
    // 一團殭屍排成塞滿整條路的隊伍，從遠處一起壓過來；拿盾牌的走在最前面
    const pack = (t, n, lane) => Array.from({ length: n }, () => pickKind(s, w.mix)).sort((a, b) => (b === 'shield') - (a === 'shield')).forEach((kind, i) => put(t, kind, lane, Math.floor(i / 6) * 1.25));
    if (s.def.boss) {
      if (!s.boss) { s.boss = spawn(s, { kind: s.def.boss, x: 0, z: -34 }); Object.assign(s.boss, { hp: s.def.bossHp, max: s.def.bossHp, act: 'enter', at: 0, next: 0, fired: 0, stage: 0, ults: 0, rage: false }); emit(s, 'boss', { kind: s.boss.kind, x: 0, z: -34 }); }
      else { Object.assign(s.boss, { act: 'wake', at: 0, fired: 0 }); if (s.boss.stage === 2) { s.boss.rage = true; emit(s, 'rage', { x: s.boss.x, z: s.boss.z }); } else emit(s, 'roar', { x: s.boss.x, z: s.boss.z }); }
      for (let k = 0; k < 30; k++) pack(2.5 + k * 5, s.def.packs[l.wave], l.focus[k % l.focus.length]);
    } else {
      w.packs.forEach((n, g) => {
        const t = Math.min(g, w.packs.length - w.tide) / w.packs.length * w.time, all = last && s.def.triple && g >= s.def.triple[0] && g <= s.def.triple[1];
        if (all) for (let i = 0; i < 3; i++) pack(t, Math.round(n / 3), i); else pack(t, n, l.focus[g % l.focus.length]);
      });
      for (let i = 0; i < w.stray; i++) put(1.5 + i / w.stray * w.time, pickKind(s, w.mix), rest.length ? rest[i % rest.length] : i % 3);
      for (let i = 0; i < w.big; i++) put(w.time * (.3 + .6 * i / Math.max(1, w.big - 1)), 'big', l.focus[i % l.focus.length]);
      // 新登場的殭屍一定看得到：第一波開頭先來三隻
      if (s.def.fresh && !l.wave) for (let i = 0; i < 3; i++) put(0, s.def.fresh, l.focus[0]);
    }
    s.queue.sort((a, b) => a.t - b.t); l.size = s.queue.length; emit(s, 'waveStart', { wave: l.wave, focus: l.focus, last, x: LINE.lanes[l.focus[0]], z: -20 });
  }

  // ---------- 殭屍前進 ----------
  const MARK = (s, o) => { const m = { t: 0, r: 2, n: 1, ...o }; s.marks.push(m); emit(s, 'warn', { kind: m.kind, shape: m.shape || 'circle', x: m.x, z: m.z }); return m; };
  function crowd(s, dt) {
    const cells = new Map();
    for (const z of s.zs) if (!z.dead && z.kind !== 'rock' && z !== s.boss) { const k = Math.floor(z.x / 2) * 1000 + Math.floor(z.z / 2); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(z); }
    for (const z of s.zs) { if (z.dead) continue; z.hurt = Math.max(0, z.hurt - dt); z.slow = Math.max(0, z.slow - dt); if (z.kind === 'rock') rock(s, z, dt); else if (z === s.boss) boss(s, z, dt); else march(s, z, dt, cells); }
    s.zs = s.zs.filter(z => !z.dead);
  }
  function march(s, z, dt, cells) {
    const p = s.p, ice = s.line.freeze > 0 && z.z > -21; if (ice) z.slow = Math.max(z.slow, .1); z.face = 0;
    // 整群先衝進畫面，到中段才恢復原本速度，路面才會塞滿
    let v = ice ? 0 : z.v * (z.z < LINE.dash && !z.side ? 2.4 : 1) * (z.slow > 0 ? .5 : 1) * (z.hurt > 0 ? .35 : 1), mx = clamp(z.goal - z.x, -1, 1), mz = v, free = false;
    if (z.side) { if (Math.abs(z.x) > 12.8) { mx = -z.side * v; mz = 0; z.face = -z.side * Math.PI / 2; free = true; } else z.side = 0; }
    // 換路：先停下來用箭頭預告，再橫著跑到隔壁
    if (z.hopAt !== undefined && !z.side && z.z > z.hopAt) { const near = z.lane === 1 ? [0, 2] : [1], to = near[Math.floor(s.random() * near.length)]; z.hopAt = undefined; z.hop = { to, t: 0, x: LINE.lanes[to] + between(s, -3, 3) }; emit(s, 'hop', { x: z.x, z: z.z, dir: Math.sign(to - z.lane) }); }
    if (z.hop && !ice) { z.hop.t += dt; mz = 0; free = true; const d = z.hop.x - z.x; if (z.hop.t < .9) mx = 0; else { mx = clamp(d * 5, -11, 11); z.face = Math.sign(d) * Math.PI / 2; z.lane = laneAt(z.x); if (Math.abs(d) < .25) { z.lane = z.hop.to; z.goal = z.hop.x; z.hop = null; } } }
    if (z.spits > 0 && !ice && z.z > -10) { mz = 0; z.spit = (z.spit ?? .8) - dt; if (z.spit <= 0) { z.spit = 2.3; z.spits--; MARK(s, { kind: 'spit', x: p.x + p.vx * .25, z: p.z + p.vz * .25, r: 1.7, delay: 1.25, sx: z.x, sz: z.z }); emit(s, 'spit', { x: z.x, z: z.z }); } }
    const keep = mz, cx = Math.floor(z.x / 2), cz = Math.floor(z.z / 2);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get((cx + i) * 1000 + cz + j) || []) {
      if (o === z) continue; const ex = z.x - o.x, ez = z.z - o.z, e = Math.hypot(ex, ez), m = (z.r + o.r) * .95;
      if (e < m && e > .001) { const f = (m - e) * 5 * (o.s > z.s ? 1.6 : 1); mx += ex / e * f; mz += ez / e * f * .5; }
    }
    z.x += (mx + z.kx) * dt; z.z += (Math.max(mz, keep * .4) + z.kz) * dt; const drag = Math.exp(-6 * dt); z.kx *= drag; z.kz *= drag;
    const lane = LINE.lanes[z.lane], room = LINE.half - z.r * .4; if (!free) z.x = clamp(z.x, lane - room, lane + room); z.z = Math.max(z.z, -52);
    if (!ice && !p.down && p.inv <= 0 && Math.hypot(z.x - p.x, z.z - p.z) < z.r + .55) hitPlayer(s, 1, (p.x - z.x) / (z.r + .55), (p.z - z.z) / (z.r + .55));
    if (z.z > LINE.z && !z.dead) { z.dead = true; if (!s.over) dent(s, KINDS[z.kind].leak, z.x, z.lane); }
  }
  // BOSS 丟來的石頭或魔法彈：打爆就沒事，碰到防線扣 1
  function rock(s, z, dt) {
    z.ft += dt; const f = Math.min(1, z.ft / z.dur), x = LINE.lanes[z.lane]; z.x = z.sx + (x - z.sx) * Math.min(1, f * 1.6); z.z = z.sz + (LINE.z - z.sz) * f; z.y = Math.sin(f * Math.PI) * 3 + 2 * (1 - f);
    if (f >= 1) { z.dead = true; emit(s, 'boom', { x, z: LINE.z - 1, r: 2.4, how: 'rock' }); dent(s, 1, x, z.lane); }
  }

  // ---------- BOSS ----------
  function faint(s, z) {
    z.stage++; z.act = 'faint'; z.at = 0; z.guard = true; s.marks.length = 0; s.queue.length = 0; s.line.drops = [];
    for (const o of s.zs) if (!o.dead && o !== z) { o.dead = true; emit(s, 'poof', { z: o }); }
    emit(s, 'tired', { x: z.x, z: z.z }); endWave(s); s.line.wave++; openGates(s);
  }
  function endBoss(s) {
    emit(s, 'bossDown', { x: s.boss.x, z: s.boss.z, kind: s.boss.kind }); s.queue.length = 0; s.marks.length = 0;
    for (const o of s.zs) if (!o.dead) { const dx = o.x - s.boss.x, dz = o.z - s.boss.z, d = Math.hypot(dx, dz) || 1; o.dead = true; emit(s, 'kill', { z: o, dx: dx / d, dz: dz / d, knock: 16, how: 'boom' }); }
    win(s);
  }
  const ACTS = { giant: ['rock', 'charge', 'stomp', 'rock', 'charge'], king: ['orb', 'laser', 'call', 'stomp', 'orb', 'laser'] };
  function boss(s, z, dt) {
    const p = s.p, king = z.kind === 'king', fast = z.rage ? .72 : 1, home = -12; z.at += dt; z.lane = laneAt(z.x);
    const go = act => { z.act = act; z.at = 0; z.fired = 0; }, walk = (x, zz, v) => { const dx = x - z.x, dz = zz - z.z, d = Math.hypot(dx, dz); if (d < .2) return true; const k = Math.min(d, v * dt) / d; z.x += dx * k; z.z += dz * k; z.walk = (z.walk || 0) + dt * v; return false; };
    const look = (x, zz) => { const a = Math.atan2(x - z.x, zz - z.z); z.face += Math.atan2(Math.sin(a - z.face), Math.cos(a - z.face)) * Math.min(1, dt * 6); };
    const throwAt = (lane, i, n) => { const r = spawn(s, { kind: 'rock', x: z.x, z: z.z, extra: { ft: 0, dur: king ? 3.6 : 3.2, sx: z.x + (i - (n - 1) / 2) * 3, sz: z.z + 1, orb: king, lane } }); r.hp = r.max = z.max * (king ? .01 : .009); emit(s, 'throw', { x: z.x, z: z.z, orb: king, lane }); };
    if (z.act === 'faint') return;
    if (z.act === 'enter') { z.guard = true; look(0, 5); if (walk(0, home, 9)) { if (!z.fired) { z.fired = 1; z.at = 0; emit(s, 'roar', { x: z.x, z: z.z }); } if (z.at > .9) { z.guard = false; go('idle'); } } return; }
    if (z.act === 'wake') { look(0, 5); if (z.at > .9) { z.guard = false; go(king && z.ults < z.stage ? 'ult' : 'idle'); if (z.act === 'ult') { z.ults++; z.pulse = 0; z.safe = { x: p.x, z: p.z }; z.guard = true; emit(s, 'kingUlt', { x: z.x, z: z.z }); } } return; }
    if (z.act === 'idle') { look(p.x, p.z); walk(Math.sin(s.t * .55) * 8.5, home + Math.sin(s.t * .37), z.v * 1.6 / fast); if (z.at > 1.3 * fast) { const list = ACTS[z.kind]; go(list[z.next++ % list.length]); z.taken = 0; } return; }
    if (z.act === 'rock' || z.act === 'orb') {
      look(0, LINE.z); const n = (king ? 2 : 1) + (z.stage > 0) ; if (!z.aims) z.aims = shuffle(s, [0, 1, 2]);
      if (z.fired < n && z.at > .9 * fast + z.fired * .5) throwAt(z.aims[z.fired], z.fired++, n);
      if (z.at > .9 * fast + n * .5 + .8) { z.aims = null; go('idle'); } return;
    }
    if (z.act === 'stomp') { look(p.x, p.z); if (!z.fired) { z.fired = 1; MARK(s, { kind: 'stomp', x: p.x, z: p.z, r: 3.6, delay: 1.35 * fast + .1 }); if (z.stage) MARK(s, { kind: 'stomp', x: clamp(p.x + (p.x > 0 ? -8 : 8), -10, 10), z: p.z, r: 3.6, delay: 1.35 * fast + .1 }); } if (z.at > 1.35 * fast + .6) go('idle'); return; }
    if (z.act === 'charge') {
      // 先站到那一路並畫出路線；從這時候起累積傷害，打夠就會跌倒
      if (!z.fired) { z.fired = 1; z.dash = Math.floor(s.random() * 3); z.taken = 0; z.need = z.max * .03; z.lane2 = MARK(s, { kind: 'charge', shape: 'lane', x: LINE.lanes[z.dash], r: 3.8, z0: home, z1: LINE.z, delay: 1.8 * fast, hold: 99, soft: true }); }
      const x = LINE.lanes[z.dash]; look(x, 9); walk(x, home, 14); if (z.at > 1.8 * fast) { z.act = 'run'; z.at = 0; } return;
    }
    if (z.act === 'run') {
      look(z.x, 99); z.z += 7.5 / fast * dt; z.walk = (z.walk || 0) + dt * 14; if (Math.hypot(z.x - p.x, z.z - p.z) < z.r + .9) hitPlayer(s, 1, Math.sign(p.x - z.x) || 1, .3);
      const stop = () => { z.lane2.dead = true; }; if (z.taken >= z.need) { stop(); go('trip'); emit(s, 'trip', { x: z.x, z: z.z }); } else if (z.z > LINE.z - 1.2) { stop(); emit(s, 'slam', { x: z.x, z: z.z }); go('back'); dent(s, 3, z.x, z.dash); } return;
    }
    if (z.act === 'trip') { if (z.at > 2.2) go('back'); return; }
    if (z.act === 'back') { for (const m of s.marks) if (m.soft) m.dead = true; look(0, 5); if (walk(z.x, home, 12)) go('idle'); return; }
    if (z.act === 'laser') {
      const n = z.rage ? 2 : 1, each = 1.45 * fast + .95; look(0, 5);
      if (z.fired < n && z.at > z.fired * each) { const side = z.fired === 0 ? (p.x < 0 ? -1 : 1) : -z.lastSide; z.lastSide = side; z.fired++; MARK(s, { kind: 'laser', shape: 'half', side, x: side * 6, z: 0, delay: 1.45 * fast, hold: .8 }); }
      if (z.at > n * each + .5) go('idle'); return;
    }
    if (z.act === 'call') { if (!z.fired && z.at > .6) { z.fired = 1; const lane = Math.floor(s.random() * 3); for (let i = 0; i < (z.rage ? 24 : 18); i++) spawn(s, { kind: s.random() < .3 ? 'runner' : 'walker', x: LINE.lanes[lane] + between(s, -3.9, 3.9), z: -16 - Math.floor(i / 6) * 1.25, extra: { lane } }); emit(s, 'summon', { x: z.x, z: z.z, lane }); } if (z.at > 1.4) go('idle'); return; }
    if (z.act === 'ult') {
      walk(0, home, 8); look(0, 5); const n = z.ults > 1 ? 3 : 2, every = z.ults > 1 ? 2.5 : 3;
      if (z.pulse < n && z.at > .8 + z.pulse * every) { z.pulse++; let x, y, i = 0; do { x = (s.random() * 2 - 1) * 10; y = -7 + s.random() * 8; } while (i++ < 40 && (Math.hypot(x - z.safe.x, y - z.safe.z) > 10 || Math.hypot(x - z.safe.x, y - z.safe.z) < 5)); z.safe = { x, z: y }; MARK(s, { kind: 'ult', shape: 'safe', x, z: y, r: 3.3, delay: every - .45, hold: .2, n: 2 }); }
      if (z.at > 1 + n * every) { z.guard = false; go('idle'); } return;
    }
  }
  function inside(m, p) {
    if (m.shape === 'lane') return Math.abs(p.x - m.x) < m.r + .3 && p.z > m.z0;
    if (m.shape === 'half') return p.x * m.side > -.2;
    const d = Math.hypot(p.x - m.x, p.z - m.z); return m.shape === 'safe' ? d > m.r + .2 : d < m.r + .3;
  }
  function marks(s, dt) {
    for (const m of s.marks) {
      m.t += dt; if (m.t < m.delay || m.soft) continue; if (!m.on) { m.on = true; emit(s, 'strike', { m }); }
      if (!m.hit && inside(m, s.p) && !s.p.down) { m.hit = true; hitPlayer(s, m.n, 0, -.6); } if (m.t > m.delay + (m.hold || .08)) m.dead = true;
    }
    s.marks = s.marks.filter(m => !m.dead);
  }

  // ---------- 塔、道具、鐵網 ----------
  // 塔沿自己那一路往前射出看得到的子彈，只打得到自己那一路
  function forts(s, dt) {
    const l = s.line, hot = l.rage > 0;
    s.build.forts.forEach((f, lane) => {
      l.kick[lane] = Math.max(0, l.kick[lane] - dt * 6); if (!f) return; const id = f.id, k = TURRET[id], [x, z] = LINE.towers[lane]; l.cool[lane] -= dt; if (l.cool[lane] > 0) return;
      let to = null; for (const o of s.zs) if (!o.dead && !o.guard && o.lane === lane && o.z > k.from && Math.abs(o.x) < 13.6 && (!to || (id === 'ice' && (o.slow > .2) !== (to.slow > .2) ? to.slow > .2 : o.z > to.z))) to = o;
      if (!to) return; const z0 = z - 1.4, speed = to === s.boss || to.kind === 'rock' || l.freeze > 0 ? 0 : to.v * (to.slow > 0 ? .5 : 1), wait = Math.max(0, z0 - to.z) / (k.v + speed), a = Math.atan2(to.z + speed * wait - z0, to.x - x);
      l.cool[lane] = k.cool / (1 + .15 * (f.lv - 1)) * (hot ? .5 : 1); l.kick[lane] = 1; l.bolts.push({ id, lv: f.lv, lane, x, z: z0, a, vx: Math.cos(a) * k.v, vz: Math.sin(a) * k.v, r: k.r * (1 + .15 * (f.lv - 1)) * (hot ? 1.5 : 1), hot, t: 0, hits: [] }); emit(s, k.shot, { x, z: z0, a, lane, hot });
    });
    for (const b of l.bolts) {
      b.t += dt; b.x += b.vx * dt; b.z += b.vz * dt; if (b.z < -24 || b.t > 2) { b.dead = true; continue; }
      for (const z of s.zs) {
        if (z.dead || z.guard || z.lane !== b.lane || Math.hypot(z.x - b.x, z.z - b.z) > z.r + b.r) continue;
        const near = d => s.zs.filter(o => o !== z && !o.dead && !o.guard && o.lane === b.lane && Math.hypot(o.x - z.x, o.z - z.z) < d + o.r).sort((o, q) => Math.hypot(o.x - z.x, o.z - z.z) - Math.hypot(q.x - z.x, q.z - z.z)), dmg = TURRET[b.id].dmg * 1.6 * (s.def.hp / 1.6) ** FORT_GROW * FORT_LV[b.lv];
        if (b.id === 'ice') { const r = (b.hot ? 3.2 : 2.4) + .4 * (b.lv - 1); for (const o of [z, ...near(r)]) o.slow = 2 + .4 * b.lv; emit(s, 'iceHit', { x: z.x, z: z.z, r }); hurt(s, z, dmg, 0, -1, 2, 'ice'); }
        if (b.id === 'cannon') { const r = (b.hot ? 3.8 : 3) + .3 * (b.lv - 1); emit(s, 'boom', { x: z.x, z: z.z, r, how: 'bomb' }); for (const o of [z, ...near(r)]) { const dx = o.x - b.x, d = Math.hypot(dx, o.z - b.z) || 1; hurt(s, o, dmg, dx / d, -.8, 12, 'boom'); } }
        if (b.id === 'zap') { const list = [z, ...near(5).slice(0, (b.hot ? 7 : 4) + b.lv - 1)]; emit(s, 'zap', { from: { x: b.x, y: 1.5, z: b.z }, path: list.map(o => ({ x: o.x, z: o.z, s: o.s, y: o.y })), x: z.x, z: z.z }); for (const o of list) hurt(s, o, dmg, 0, -1, 4, 'zap'); }
        b.dead = true; break;
      }
    }
    l.bolts = l.bolts.filter(b => !b.dead);
  }
  function items(s, dt) {
    const l = s.line, p = s.p;
    if (l.phase === 'wave' && l.drops.length && l.at > l.drops[0][0]) {
      const kind = l.drops.shift()[1]; let x, i = 0; do x = (s.random() * 2 - 1) * 9.5; while (Math.abs(x - p.x) < 4 && i++ < 40);
      // 只掉在玩家前方或左右
      const o = { kind, x, z: Math.min(p.z, clamp(p.z - s.random() * 5, -9, 1)), t: 0 }; l.items.push(o); emit(s, 'itemDrop', { kind, x: o.x, z: o.z });
    }
    for (const o of l.items) {
      o.t += dt; if (!o.soon && o.t > LINE.itemLife - 2.8) { o.soon = true; emit(s, 'itemSoon', { kind: o.kind, x: o.x, z: o.z }); } if (o.t > LINE.itemLife) { o.dead = true; continue; }
      if (o.t < .5 || p.down || Math.hypot(o.x - p.x, o.z - p.z) > 1.7) continue; o.dead = true; emit(s, 'itemPick', { kind: o.kind, x: o.x, z: o.z });
      if (o.kind === 'freeze') { l.freeze = LINE.freeze; emit(s, 'freezeAll', { x: o.x, z: o.z }); } else for (const z of [...s.zs]) if (!z.dead) { const dx = z.x - o.x, dz = z.z - o.z, d = Math.hypot(dx, dz) || 1; hurt(s, z, z === s.boss ? z.max * .03 : 60 * s.def.hp, dx / d, dz / d, 18, 'meteor'); }
    }
    l.items = l.items.filter(o => !o.dead);
  }
  function fences(s, dt) {
    for (const f of s.fences) {
      if (f.state === 'up' && s.t >= f.at) { f.state = 'shake'; f.t = 0; emit(s, 'rattle', { f, x: f.side * 13, z: f.z }); }
      else if (f.state === 'shake' && (f.t += dt) > 3) { f.state = 'down'; f.t = 0; emit(s, 'fence', { f, x: f.side * 13, z: f.z }); for (let i = 0; i < 4; i++) spawn(s, { kind: 'walker', x: f.side * (15.3 + i * .8), z: f.z + (i % 3 - 1) * 1.6, side: f.side, extra: { lane: f.side + 1, goal: f.side * (6.5 + i * 1.5) } }); }
      else if (f.state === 'down') f.t += dt;
    }
  }

  // ---------- 一格 ----------
  function endWave(s) { const l = s.line; l.items.length = l.bolts.length = l.blades.length = 0; l.danger.fill(0); l.freeze = 0; }
  function win(s) { if (s.over) return; s.over = .001; s.won = true; endRage(s); endWave(s); emit(s, 'won'); }
  function flow(s, dt) {
    const l = s.line; l.at += dt; l.hurt = Math.max(0, (l.hurt || 0) - dt); l.freeze = Math.max(0, l.freeze - dt); if (l.rage > 0) { if (l.rage <= dt) endRage(s); else l.rage -= dt; }
    if (l.phase === 'gate') {
      if (l.gates) {
        const open = l.at > .5 ? l.gates.find(g => { const at = atGate(s, g); if (!at) g.armed = true; return at && g.armed && !s.p.down; }) : null, left = Math.ceil(l.limit - LINE.rest - l.at);
        if (open) takeGate(s, open); else if (left <= 0) takeGate(s, l.gates.reduce((a, b) => Math.abs(b.x - s.p.x) < Math.abs(a.x - s.p.x) ? b : a), true); else if (left < l.hurry) { l.hurry = left; emit(s, 'hurry', { n: left }); }
      } else if (l.at >= l.limit) startWave(s);
    }
    // 不冷場：眼前沒剩幾隻時，後面的殭屍提早出來；全部清光就馬上出來
    if (l.phase === 'wave' && !s.def.boss && s.queue.length && s.queue[0].t < Infinity) { const near = s.zs.reduce((n, z) => n + (z.z > -30 ? z.s > 1.5 ? 4 : 1 : 0), 0), skip = s.zs.length ? near < 8 ? dt * 1.6 : 0 : Math.max(0, s.queue[0].t - s.t); if (skip) { for (const q of s.queue) q.t -= skip; for (const f of s.fences) f.at -= skip; } }
    // 剩不到一半還沒倒的鐵網就馬上倒，才不會清光了還在乾等
    if (l.phase === 'wave' && s.queue.length < l.size * .45) for (const f of s.fences) if (f.state === 'up' && f.at < Infinity) f.at = Math.min(f.at, s.t);
    forts(s, dt); items(s, dt); if (s.over) return;
    // 快漏的那一路：靠近防線的殭屍夠多，或有大塊頭；石頭與衝撞也算
    for (let i = 0; i < 3; i++) {
      const near = s.zs.reduce((n, z) => n + (z.dead || z.lane !== i || z.guard ? 0 : z === s.boss ? (z.act === 'run' ? 3 : 0) : z.kind === 'rock' ? (z.z > -4 ? 3 : 0) : z.z > LINE.z - 7 ? KINDS[z.kind].leak : 0), 0);
      if (near >= 3) { if (!l.danger[i]) emit(s, 'danger', { lane: i, x: LINE.lanes[i], z: LINE.z }); l.danger[i] = .7; } else l.danger[i] = Math.max(0, l.danger[i] - dt);
    }
    if (l.phase === 'wave' && !s.def.boss && !s.queue.length && !s.zs.some(z => !z.dead) && !s.fences.some(f => f.state === 'shake' || f.state === 'up' && f.at < Infinity)) { if (l.wave === s.def.waves.length - 1) win(s); else { endWave(s); l.wave++; openGates(s); } }
  }
  function tick(s, input) {
    const dt = STEP, p = s.p; s.t += dt;
    if (s.over) { s.over += dt; if (s.over > 2.2) s.done = true; p.fire = false; p.vx = p.vz = 0; s.line.beam = 0; shots(s, dt); return; }
    if (s.comboT > 0 && (s.comboT -= dt) <= 0 && s.combo) { emit(s, 'comboEnd', { n: s.combo }); s.combo = 0; }
    p.inv = Math.max(0, p.inv - dt); p.cool -= dt; p.kick = Math.max(0, p.kick - dt * 9); p.rest += dt;
    if (p.rest > 7 && p.hp < PLAYER_HP && !p.down) { p.hp++; p.rest = 4; emit(s, 'heal'); }
    if (p.down > 0) { p.down -= dt; p.vx *= .8; p.vz *= .8; if (p.down <= 0) { p.down = 0; p.hp = PLAYER_HP; p.inv = 2.5; emit(s, 'up', { x: p.x, z: p.z }); blast(s, p.x, p.z, 5, 2, 20, 'nova'); } }
    else {
      let mx = input.x || 0, mz = input.z || 0; const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
      const k = 1 - Math.exp(-14 * dt); p.vx += (mx * SPEED - p.vx) * k; p.vz += (mz * SPEED - p.vz) * k; p.walk += Math.hypot(p.vx, p.vz) * dt; p.fire = !!input.fire;
      if (p.fire) { if (p.cool <= 0) fire(s); } else { p.spin = Math.max(0, p.spin - dt * 2); p.aim = FRONT; }
      p.lock = !!target(s, ARSENAL[s.build.gun].chain ? LOCK : ASSIST, reach(s)); if (input.ult && s.energy >= ULT_NEED && !(s.line.rage > 0)) startRage(s);
    }
    p.x = clamp(p.x + p.vx * dt, -AREA.x, AREA.x); p.z = clamp(p.z + p.vz * dt, AREA.far, AREA.near);
    while (s.queue.length && s.queue[0].t <= s.t && s.zs.length < 125) spawn(s, s.queue.shift());
    fences(s, dt); shots(s, dt); extras(s, dt); crowd(s, dt); marks(s, dt); if (!s.over) flow(s, dt); s.zs = s.zs.filter(z => !z.dead);
  }
  const medal = s => s.line.hp >= 8 ? 'gold' : s.line.hp >= 5 ? 'silver' : 'bronze';
  return { create, tick, expected, clean, copy, blank, improve, evolution, offers, caps, medal, inside, panelZ, AREA, LINE, FENCE, PANELS, GUNS, ARSENAL, MODS, FORTS, PICKS, EVOS, TURRET, KINDS, LEVELS, MAX_GUN, MAX_LV, PLAYER_HP, ULT_NEED, STEP };
})();
if (typeof module !== 'undefined') module.exports = ZombieCore;
