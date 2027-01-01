// 「殭屍來了！」規則測試：機器人玩真正的規則。在版本庫根目錄執行：
//   node qa/zombie.cjs          全部檢查
//   node qa/zombie.cjs table    列出每關時間、剩餘格數與各種玩法的結果，調難度用（後面加數字只看那一關）
const assert = require('assert'), C = require('../rush/zombie/core.js'), bot = require('./zombie-bot.js');
const rng = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647, of = (log, type) => log.filter(e => e.type === type), L = C.LINE;
function play(level, load, style, seed, prefer) {
  const s = C.create(level, load, rng(seed * 7919 + level * 131)), go = bot(style, prefer); let downs = 0, max = 0, rages = 0, idle = 0, gap = 0;
  while (!s.done && s.t < 240) {
    C.tick(s, go(s)); max = Math.max(max, s.zs.length); for (const e of s.events) { if (e.type === 'down') downs++; if (e.type === 'rageOn') rages++; } s.events.length = 0; assert(Number.isFinite(s.p.x + s.p.z + s.line.hp));
    if (s.line.phase === 'wave' && !s.over && s.line.at > 3) { idle = s.zs.some(z => z.z > -28) ? 0 : idle + C.STEP; gap = Math.max(gap, idle); }
  }
  if (style !== 'idle') assert(s.done, `第 ${level} 關沒有結束 (${style})`);
  return { won: s.won, t: s.t, hp: s.line.hp, downs, max, rages, gap, kills: s.kills, best: s.best, build: s.build, medal: C.medal(s) };
}
const run = (s, sec, input = {}) => { const log = []; for (let i = 0; i < Math.round(sec * 60) && !s.done; i++) { C.tick(s, typeof input === 'function' ? input(s) : input); log.push(...s.events); s.events.length = 0; } return log; };
const blank = o => ({ ...C.blank(), ...o, mods: { ...C.blank().mods, ...(o && o.mods) } }), fresh = (seed = 5, level = 1, load = C.blank()) => C.create(level, load, rng(seed));
// 已開打但沒有殭屍的場面，讓每條規則單獨檢查
const wave = (seed, load, level = 1, n = 0) => { const s = fresh(seed, level, load); s.line.wave = n; run(s, 9); assert.equal(s.line.phase, 'wave'); s.queue = [{ t: Infinity }]; s.zs = []; s.line.drops = []; s.fences.forEach(f => f.at = Infinity); s.build = C.copy(load || C.blank()); return s; };
const drop = (s, kind, lane, z, x = L.lanes[lane], extra = {}) => { s.queue.unshift({ t: 0, kind, x, z, extra: { lane, goal: x, ...extra } }); run(s, 1 / 60); return s.zs.at(-1); };

function gates() {
  // 一路選 30 次：每次三道都有效、塔蓋在門所在的那一路、不會默默換塔種類
  const seen = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    let load = C.blank();
    for (let level = 1; level <= 10; level++) {
      const s = fresh(seed * 31 + level, level, load), cap = C.caps(level), b = s.build;
      for (let w = 0; w < 3; w++) {
        const g = s.line.gates; assert(g && g.length === 3 && !s.queue.length && s.zs.every(z => z === s.boss), '選門時不能有小怪'); assert(g.every((o, i) => o.lane === i && o.x === L.lanes[i] && C.PICKS[o.id])); { const real = g.filter(o => o.id !== 'repair').map(o => o.id); assert.equal(new Set(real).size, real.length, '除了補防線，三道要不一樣'); }
        for (const o of g) {
          seen.add(o.id); if (o.id === 'gun') assert(o.lv === b.gun + 1 && o.lv <= cap.gun); else if (o.fort) { const f = b.forts[o.lane]; assert(f ? f.id === o.id && o.lv === f.lv + 1 : o.lv === 1 && !b.forts.some(x => x && x.id === o.id)); assert(o.lv <= cap.fort); } else if (o.evo) { const e = C.EVOS[o.evo]; assert(level >= e.from && !b.evos.includes(o.evo) && e.need[o.id] && o.lv === Math.max(b.mods[o.id], e.need[o.id]), '還沒開放的進化不能出現'); } else if (C.MODS.includes(o.id)) { assert(o.lv === b.mods[o.id] + 1 && o.lv <= cap.lv); assert.equal(o.evo, null); } else assert(o.id !== 'charge' || s.energy < C.ULT_NEED, '大招已滿就不能再給集滿');
        }
        const room = C.FORTS.some((_, i) => !b.forts[i] || b.forts[i].lv < cap.fort), arms = C.MODS.some(m => b.mods[m] < cap.lv) || b.gun < cap.gun; if (room) assert(g.some(o => o.fort), '還能蓋塔就至少一道塔'); if (arms) assert(g.some(o => o.id === 'gun' || C.MODS.includes(o.id)), '還能強化武器就至少一道武器');
        assert.equal(s.line.focus.length, s.def.waves[w].focus); const want = g[(seed + w + level) % 3], hp = s.line.hp, before = JSON.stringify(b); s.p.x = want.x; s.p.z = 1; run(s, .7); s.p.z = L.gateZ; const log = run(s, .1), pick = of(log, 'gatePick');
        assert.equal(pick.length, 1); assert(pick[0].id === want.id && !pick[0].auto && !s.line.gates, '碰到就拿，其他門消失'); if (want.id === 'repair') assert.equal(s.line.hp, hp + 2); else if (want.id === 'charge') assert.equal(s.energy, C.ULT_NEED); else assert.notEqual(JSON.stringify(b), before, '拿了一定要變強'); assert.equal(of(log, 'evolve').length, want.evo ? 1 : 0);
        for (let i = 0; i < 600 && s.line.phase === 'gate'; i++) { C.tick(s, {}); s.events.length = 0; } assert.equal(s.line.phase, 'wave'); if (w < 2) { s.queue = []; s.zs = []; s.fences.forEach(f => f.at = Infinity); if (s.boss) { s.line.wave++; s.line.phase = ''; s.boss = null; s.energy = 0; const k = C.create(level, b, rng(seed + w)); s.line.gates = k.line.gates; s.line.phase = 'gate'; s.line.at = 0; s.line.limit = L.gate; s.line.focus = [0, 1, 2].slice(0, s.def.waves[w + 1].focus); } else { C.tick(s, {}); s.events.length = 0; } }
      }
      load = C.copy(s.build);
    }
  }
  assert.deepStrictEqual([...seen].sort(), Object.keys(C.PICKS).sort(), '每種門都會出現');
  // 全部拿滿：只剩補防線和集滿大招
  { const full = blank({ gun: C.MAX_GUN, evos: Object.keys(C.EVOS), mods: { pierce: 3, blast: 3, spread: 3, rapid: 3 }, forts: C.FORTS.map(id => ({ id, lv: 3 })) }), s = fresh(3, 9, full); assert(s.line.gates.every(g => ['repair', 'charge'].includes(g.id))); }
  // 沒選：倒數提示，再自動給最近的一道，然後照常開打
  for (const x of [-10, 0, 10]) { const s = fresh(9); s.p.x = x; const g = s.line.gates[x < 0 ? 0 : x ? 2 : 1], log = run(s, 9); assert.deepStrictEqual(of(log, 'hurry').map(e => e.n), [3, 2, 1]); assert(of(log, 'gatePick')[0].auto && of(log, 'gatePick')[0].id === g.id); assert.equal(s.line.phase, 'wave'); }
  // 門出現時人就站在門口，不會誤選
  { const s = wave(3); s.p.x = 0; s.p.z = L.gateZ; s.queue = []; run(s, 1); assert(s.line.gates, '站在門口不能馬上被選走'); }
}
function power() {
  const shoot = (load, sec = 1 / 60, set) => { const s = wave(4, load); s.p.x = 0; s.p.cool = 0; if (set) set(s); return [s, run(s, sec, { fire: true })]; };
  // 每把槍都打得到、每級強化都有差
  for (let gun = 0; gun <= C.MAX_GUN; gun++) { const s = wave(20, blank({ gun })); s.p.x = 0; const z = drop(s, 'big', 1, -6); z.hp = z.max = 1e6; z.v = 0; run(s, 3, { fire: true }); z.power = 1e6 - z.hp; assert(z.power > C.ARSENAL[gun].dmg * 4, C.GUNS[gun] + ' 要打得到'); }
  const line = gun => { const s = wave(21, blank({ gun })); s.p.x = 0; for (let i = 0; i < 24; i++) { const z = drop(s, 'walker', 1, -4 - i * .6, (i % 5 - 2) * 1.2); z.hp = z.max = 1e6; z.v = 0; } run(s, 3, { fire: true }); return s.zs.reduce((a, z) => a + 1e6 - z.hp, 0); }, guns = C.GUNS.map((_, i) => line(i)); guns.forEach((v, i) => assert(!i || v > guns[i - 1] * 1.15, '越後面的槍打一群越強：' + guns.map(Math.round)));
  for (let lv = 1; lv <= 3; lv++) { const at = m => shoot(blank({ mods: { [m]: lv } }))[0], was = m => shoot(blank({ mods: { [m]: lv - 1 } }))[0]; assert(at('rapid').p.cool < was('rapid').p.cool - .01); assert(at('pierce').shots[0].pierce > was('pierce').shots[0].pierce); assert(at('blast').shots[0].blast > was('blast').shots[0].blast); assert.equal(at('spread').shots.length, 1 + 2 * lv); }
  // 三種進化：出現條件、效果都不同，可以疊加
  const evo = (mods, id, level = 10) => C.evolution(blank({ mods }), id, level); assert(!evo({ blast: 1 }, 'spread', 2) && !evo({ pierce: 2, rapid: 1 }, 'rapid', 5) && !evo({ spread: 2, pierce: 1 }, 'pierce', 7) && evo({ blast: 1 }, 'spread') === 'firework' && evo({ spread: 1 }, 'blast') === 'firework' && evo({ pierce: 2, rapid: 1 }, 'rapid') === 'laser' && evo({ spread: 2, pierce: 1 }, 'pierce') === 'blades' && !evo({}, 'spread') && !evo({ pierce: 1 }, 'rapid'));
  { const b = blank({ mods: { blast: 1 } }), s = wave(4, b, 3); s.queue = []; run(s, .1); const g = s.line.gates.find(g => g.evo); assert(g, '能進化時一定出現那道門'); s.p.x = g.x; s.p.z = 1; run(s, .7); s.p.z = L.gateZ; const log = run(s, .1); assert(of(log, 'evolve')[0].evo === 'firework' && s.build.evos[0] === 'firework'); s.p.cool = 0; C.tick(s, { fire: true }); assert(s.shots.length === 5 && s.shots.filter(b => b.blast > 2.5).length >= 3); }
  { const [s] = shoot({ ...blank({ mods: { pierce: 2, rapid: 2 } }), evos: ['laser'] }); const z = drop(s, 'big', 1, -14); z.hp = z.max = 1e6; const log = run(s, .5, { fire: true }); assert(s.line.beam > 0 && of(log, 'hit').some(e => e.how === 'laser')); run(s, .1); assert(!s.line.beam, '放開就停'); }
  { const [s] = shoot({ ...blank({ mods: { spread: 2, pierce: 2 } }), evos: ['blades'] }); assert(s.line.blades.length === 2); let far = 0; const log = run(s, 1.6, () => { far = Math.max(far, ...s.line.blades.map(k => Math.abs(k.x - s.p.x))); return {}; }); assert(far > 7 && !s.line.blades.length, '飛刃飛出去再回來'); }
  // 塔只顧自己那一路、子彈看得到、等級越高越強
  for (const id of C.FORTS) {
    const s = wave(10); s.p.x = 9; s.p.z = 2; s.build.forts[0] = { id, lv: 1 }; const a = drop(s, 'big', 0, -10), b = drop(s, 'big', 1, -10, -4); s.line.cool[0] = 0; let slow = false, seen = 0;
    const log = run(s, .6, () => { slow ||= a.slow > 0; for (const o of s.line.bolts) { seen++; assert(o.lane === 0 && o.vz < 0, '子彈往前飛'); } assert(!b.slow); return {}; }); assert(seen > 10, id + ' 塔的子彈要看得到飛行'); const shot = of(log, C.TURRET[id].shot); assert(shot.length && shot[0].x === L.towers[0][0] && Number.isFinite(shot[0].z));
    log.push(...run(s, .9, () => { slow ||= a.slow > 0; return {}; })); assert(id === 'ice' ? slow && of(log, 'iceHit').length && a.z < b.z - .8 : a.hp < a.max, id + ' 塔要有用'); assert.equal(b.hp, b.max, id + ' 塔不能打別路');
    const sum = lv => { const s = wave(10); s.p.x = 9; s.build.forts[0] = { id, lv }; for (let i = 0; i < 8; i++) { const z = drop(s, 'walker', 0, -8 - i, -9.2 + i % 3); z.hp = z.max = 1e6; z.v = 0; } run(s, 4); return s.zs.reduce((a, z) => a + 1e6 - z.hp, 0); }; assert(sum(2) > sum(1) * 1.2 && sum(3) > sum(2) * 1.15, id + ' 塔升級要變強');
  }
  // 大招「火力全開」：5 秒、玩家與塔射速約 2 倍、不能重疊、不累積能量、結束後恢復
  { const rate = rage => { const s = wave(13); s.p.x = 9; s.build.forts = [{ id: 'zap', lv: 1 }, null, null]; const z = drop(s, 'big', 0, -14); z.v = 0; z.hp = z.max = 1e9; if (rage) { s.energy = C.ULT_NEED; run(s, 1 / 60, { ult: true }); assert(s.line.rage > 4.9); } s.line.cool[0] = 0; s.p.cool = 0; const log = run(s, 4.8, { fire: true }); return [of(log, 'shot').length, of(log, 'turretZap').length]; }, a = rate(false), b = rate(true); assert(b[0] / a[0] > 1.7 && b[0] / a[0] < 2.3, '玩家射速約 2 倍'); assert(b[1] / a[1] >= 1.7, '塔射速約 2 倍'); }
  { const s = wave(14); s.p.x = 0; s.energy = C.ULT_NEED; let log = run(s, 1 / 60, { ult: true }); assert(of(log, 'rageOn').length === 1 && s.energy === 0); C.tick(s, { fire: true }); s.events.length = 0; const first = s.shots[0]; assert(first.r > .7 && first.pierce > 5 && s.shots.length === 2); for (let i = 0; i < 4; i++) s.queue.unshift({ t: 0, kind: 'walker', x: 0, z: -3 - i, extra: { lane: 1 } }); log = run(s, 1, { fire: true }); const dead = of(log, 'kill'); assert(dead.length >= 3 && dead.every(e => e.how === 'rage' && e.knock > 15)); assert.equal(s.energy, 0, '火力全開時不累積能量'); s.energy = C.ULT_NEED; const left = s.line.rage; log = run(s, .2, { ult: true }); assert(!of(log, 'rageOn').length && s.line.rage < left, '不能重疊啟動'); s.energy = 0; log = run(s, left - .1); assert(s.line.rage === 0 && of(log, 'rageEnd').length === 1); s.shots = []; s.p.cool = 0; C.tick(s, { fire: true }); assert(s.shots.length === 1 && s.shots[0].r === .7 && s.shots[0].pierce === 5 && Math.abs(s.p.cool - .3) < .001, '結束後恢復原本數值'); }
  // 被打倒、過關、失敗都會結束火力全開
  { const on = seed => { const s = wave(seed); s.energy = C.ULT_NEED; run(s, 1 / 60, { ult: true }); assert(s.line.rage > 0); return s; }; let s = on(15); s.p.hp = 1; s.p.rest = 0; s.p.x = 0; s.p.z = 0; drop(s, 'walker', 1, -2, 0); let log = run(s, .6); assert(s.p.down > 0 && s.line.rage === 0 && of(log, 'rageEnd').length === 1); s = on(16); s.line.wave = 2; s.queue = []; log = run(s, .1); assert(s.won && s.line.rage === 0 && of(log, 'rageEnd').length === 1); s = on(17); s.line.saved = true; s.line.hp = 1; s.p.x = 9; drop(s, 'walker', 0, L.z - .05); run(s, .2); assert(s.over && !s.won && s.line.rage === 0); }
}
function zombies() {
  // 扣格：小的 1、自爆 2、大塊頭 3，過線就消失，不算打倒
  for (const [kind, n] of Object.entries({ walker: 1, runner: 1, bucket: 1, shield: 1, hopper: 1, spitter: 1, bomber: 2, big: 3 })) { const s = wave(6); s.p.x = 9; Object.assign(drop(s, kind, 0, L.z - .25), { hop: null, spits: 0 }); const log = run(s, .4); assert.equal(s.line.hp, 10 - n, kind); assert(!s.zs.length && !s.kills && log.some(e => e.type === (n > 1 ? 'leakBig' : 'leak'))); }
  // 保險只有一次：第一次留 1 格並清場，第二次就輸
  { const s = wave(7); s.p.x = 9; s.line.hp = 2; for (let i = 0; i < 6; i++) drop(s, 'walker', 1, -20 - i); drop(s, 'big', 0, L.z - .05); let log = run(s, .2); assert(s.line.hp === 1 && s.line.saved && !s.over && !s.zs.length); drop(s, 'walker', 0, L.z - .05); log = run(s, .2); assert(s.over && !s.won && s.line.hp === 0); assert.equal(of(log, 'rescue').length, 0); }
  // 三路分明：除了會換路和從旁邊進來的，都不會跑到別路；碰到玩家會受傷
  { const s = fresh(8, 4), home = new Map(); run(s, 60, s => { for (const z of s.zs) { if (z.side || z.kind === 'rock') continue; assert(Math.abs(z.x - L.lanes[z.lane]) <= L.half, '不能離開自己那一路'); home.set(z.id, home.get(z.id) ?? z.lane); assert.equal(home.get(z.id), z.lane); } return {}; }); const t = wave(8); t.p.x = -9.2; t.p.z = 0; drop(t, 'walker', 0, -1); run(t, .5); assert(t.p.hp < C.PLAYER_HP); }
  // 盾牌：正面子彈先打盾、爆炸破得快
  { const s = wave(30); s.p.x = 0; const z = drop(s, 'shield', 1, -8); z.v = 0; s.p.cool = 0; let log = run(s, .4, { fire: true }); assert(z.plate < z.plateMax && z.hp === z.max && of(log, 'clang').length); log = run(s, 4, { fire: true }); assert(of(log, 'plate').length === 1 && z.dead, '多打幾下會破'); const hits = blast => { const s = wave(31, blank({ mods: { blast } })); s.p.x = 0; const z = drop(s, 'shield', 1, -8); z.v = 0; z.plate = z.plateMax = 60; let t = 0; while (z.plate > 0 && t++ < 2000) C.tick(s, { fire: true }); return t; }; assert(hits(1) < hits(0) * .75, '爆炸破盾更快'); }
  // 自爆：打爆會炸到旁邊；吐毒：地上先預告才受傷
  { const s = wave(32); s.p.x = 9; const a = drop(s, 'bomber', 0, -8), b = drop(s, 'walker', 0, -9, -8.2); a.hp = .1; s.p.x = -9.2; s.p.cool = 0; const log = run(s, .5, { fire: true }); assert(a.dead && of(log, 'boom').some(e => e.how === 'bomber') && b.dead); }
  { const s = wave(33); s.p.x = 9; s.p.z = 1; const z = drop(s, 'spitter', 0, -9.5); z.v = .01; const log = run(s, 1.6); assert(of(log, 'spit').length === 1 && of(log, 'warn').length === 1 && s.p.hp === C.PLAYER_HP, '毒還沒落地不會痛'); run(s, 1); assert.equal(s.p.hp, C.PLAYER_HP - 1); const t = wave(33); t.p.x = 9; drop(t, 'spitter', 0, -9.5); run(t, 1.8); t.p.x = 2; run(t, .8); assert.equal(t.p.hp, C.PLAYER_HP, '走開就沒事'); }
  // 換路：先用箭頭預告約 0.9 秒才移動，只換到隔壁
  { const s = wave(34); s.p.x = 9; const z = drop(s, 'hopper', 1, -13); z.hopAt = -12.5; let log = []; for (let i = 0; i < 120 && !z.hop; i++) log.push(...run(s, 1 / 60)); assert(z.hop && of(log, 'hop').length === 1); const x = z.x, to = z.hop.to; assert(Math.abs(to - 1) === 1); run(s, .8); assert(Math.abs(z.x - x) < .6, '預告時還沒移動'); run(s, 1.6); assert(z.lane === to && Math.abs(z.x - L.lanes[to]) < 4.3); }
  // 鐵網：先搖 3 秒再倒，殭屍從旁邊加入同一側的路
  { const s = wave(35); s.p.x = 0; const f = s.fences.find(f => f.side === -1 && f.i === 2); f.at = s.t; let log = run(s, 2.8); assert(of(log, 'rattle').length === 1 && f.state === 'shake' && !s.zs.length); log = run(s, .5); assert(of(log, 'fence').length === 1 && f.state === 'down' && s.zs.length === 4); run(s, 2.5); assert(s.zs.length && s.zs.every(z => z.lane === 0 && !z.side), '併入左路'); }
  C.LEVELS.forEach((d, i) => { const falls = d.waves.flatMap(w => w.falls); assert(i >= 2 || !falls.length, '第 3 關以後才倒'); for (const w of d.waves) for (const [t] of w.falls) assert(t > 3); });
  // 道具：在前方或左右、8 秒消失、碰到生效、每關 2–3 個
  for (let seed = 1; seed < 40; seed++) { const s = wave(seed); s.p.z = -14 + seed % 17; s.line.at = 9; s.line.drops = [[1, 'freeze']]; const pz = s.p.z, px = s.p.x; C.tick(s, {}); const o = s.line.items[0]; assert(o.z <= pz + .01 && Math.hypot(o.x - px, o.z - pz) > 2, '不能掉在背後'); run(s, 7.8); assert(s.line.items.length); run(s, .3); assert(!s.line.items.length); }
  { const s = wave(11); s.p.x = 9; const a = drop(s, 'walker', 0, -10); s.line.items = [{ kind: 'freeze', x: s.p.x, z: s.p.z, t: 1 }]; let log = run(s, .1); assert(of(log, 'freezeAll').length === 1 && of(log, 'itemPick').length === 1); const at = a.z; run(s, 3.7); assert(Math.abs(a.z - at) < .2, '冰凍時不能前進'); run(s, .6); assert(a.z > at + .3, '約 4 秒後解凍'); const big = drop(s, 'big', 0, -15); drop(s, 'walker', 2, -10); s.line.items = [{ kind: 'nuke', x: s.p.x, z: s.p.z, t: 1 }]; log = run(s, .1); assert(big.dead && !s.zs.length); assert(of(log, 'kill').every(e => e.how === 'meteor')); }
  C.LEVELS.forEach(d => { const n = d.waves.reduce((a, w) => a + w.items.length, 0); assert(n >= 2 && n <= 4); });
  // 每關最多新增一種，而且第一波一定看得到；隻數逐關增加
  const met = new Set(['walker']); C.LEVELS.forEach((d, i) => { const now = new Set(d.waves.flatMap(w => Object.keys(w.mix)).filter(k => !met.has(k))); assert(now.size <= 1, `第 ${i + 1} 關只能新增一種`); now.forEach(k => { met.add(k); assert.equal(d.fresh, k); const s = fresh(5, i + 1, C.expected(i + 1)); run(s, 8.2); assert(s.zs.filter(z => z.kind === k).length >= 3, '新殭屍一開場就看得到'); }); }); assert.equal(met.size, 7);
  const sizes = C.LEVELS.filter(d => !d.boss).map(d => d.total); assert(sizes.every((n, i) => n >= 560 && (!i || n > sizes[i - 1])), '隻數要逐關增加：' + sizes);
  // 一隻殭屍只會有一次擊倒事件；塔每發只有一個發射事件
  { const s = fresh(18, 7, C.expected(7)), go = bot('good'), gone = new Set(), seen = new Set(); let shots = 0; while (!s.done && s.t < 200) { C.tick(s, go(s)); for (const b of s.line.bolts) seen.add(b); for (const e of s.events) { if (e.type === 'kill') { assert(!gone.has(e.z.id), '同一隻不能倒兩次'); if (e.z.kind !== 'rock') gone.add(e.z.id); } if (/^turret/.test(e.type)) shots++; } s.events.length = 0; } assert(s.done && gone.size === s.kills && shots >= seen.size && shots - seen.size < 4); }
}
function bosses() {
  const arena = (level, seed, act, set) => { const s = fresh(seed, level, C.expected(level)); run(s, 8); let n = 0; while ((!s.boss || s.boss.guard) && n++ < 900) C.tick(s, {}); s.events.length = 0; s.queue = []; s.zs = [s.boss]; s.line.drops = []; s.build.forts = [null, null, null]; s.p.x = 0; s.p.z = 2; s.p.hp = C.PLAYER_HP; s.p.inv = 0; s.line.hp = 10; Object.assign(s.boss, { x: 0, z: -12, act, at: 0, fired: 0, taken: 0, aims: null, next: 0 }); if (set) set(s.boss, s); return s; };
  for (const level of [5, 10]) {
    const size = C.LEVELS[level - 1].bossHp, rock = level === 5 ? 'rock' : 'orb', n = level === 5 ? 1 : 2;
    // 丟石頭／魔法彈：看得到往哪一路，打爆沒事，沒打爆扣 1
    { const s = arena(level, 3, rock); let log = run(s, 2); assert(of(log, 'throw').length === n && s.zs.filter(z => z.kind === 'rock').length === n); run(s, 3.4); assert.equal(s.line.hp, 10 - n); const t = arena(level, 3, rock); run(t, 2); for (const z of t.zs) if (z.kind === 'rock') { z.hp = .01; z.x = t.p.x; z.z = -4; z.ft = 0; z.sx = z.x; z.sz = -4; } run(t, .05); const k = t.zs.find(z => z.kind === 'rock'); t.p.x = k.x; t.p.cool = 0; run(t, 1, { fire: true }); assert(k.dead && t.line.hp > 10 - n); }
    // 暈倒兩次：小怪退場、選門、不能打，選完才繼續；狂暴；打倒就過關
    { const s = arena(level, 4, 'idle'); const hit = (s, to) => { s.boss.hp = to + .01; s.zs.push({ id: 9e5, kind: 'walker', x: 9, z: -20, y: 0, hp: 5, max: 5, r: .6, s: 1, kx: 0, kz: 0, hurt: 0, slow: 0, v: 1, goal: 9, lane: 2, phase: 0, look: 1 }); s.line.items = [{ kind: 'nuke', x: s.p.x, z: s.p.z, t: 1 }]; return run(s, 1 / 60); };
      for (const k of [2, 1]) { const log = hit(s, size * k / 3); assert(of(log, 'tired').length === 1 && s.line.gates?.length === 3 && s.boss.act === 'faint' && s.zs.length === 1, 'BOSS 暈倒時要選門'); assert.equal(Math.round(s.boss.hp), Math.round(size * k / 3)); const hp = s.boss.hp; s.p.x = 0; s.p.z = 1; run(s, 2, { fire: true }); assert.equal(s.boss.hp, hp, '暈倒時不能偷打'); const log2 = run(s, 8); assert(s.line.phase === 'wave' && of(log2, 'gatePick').length === 1); let i = 0; while ((s.boss.guard || s.boss.act !== 'idle') && i++ < 1200) { s.queue = []; s.zs = [s.boss]; s.line.hp = 10; s.p.hp = C.PLAYER_HP; s.p.down = 0; run(s, 1 / 60); } s.p.hp = C.PLAYER_HP; s.line.hp = 10; s.line.items = []; s.marks.length = 0; assert(!s.boss.guard); }
      assert(s.boss.rage); s.boss.hp = 1; s.line.items = [{ kind: 'nuke', x: s.p.x, z: s.p.z, t: 1 }]; const log = run(s, .1); assert(s.won && of(log, 'bossDown').length === 1 && s.zs.length === 0); }
    // 兩次半場／圈圈招式都先預告 1 秒以上
    { const s = arena(level, 6, 'stomp'); let log = run(s, .1); assert(of(log, 'warn').length); run(s, 1); assert.equal(s.p.hp, C.PLAYER_HP); run(s, .6); assert.equal(s.p.hp, C.PLAYER_HP - 1); const t = arena(level, 6, 'stomp'); run(t, .2); t.p.x = 7; run(t, 1.6); assert.equal(t.p.hp, C.PLAYER_HP, '走開就沒事'); }
  }
  // 巨人衝撞：路線先預告；打夠會跌倒，沒擋下扣 3
  { const s = arena(5, 7, 'charge'); s.p.x = 0; let log = run(s, .1); const m = of(log, 'warn')[0]; assert(m.shape === 'lane' && L.lanes.includes(m.x)); s.p.x = m.x ? 0 : 9; run(s, 1.6); assert(s.boss.z < -9, '先預告再衝'); log = run(s, 4); assert(of(log, 'slam').length === 1 && s.line.hp === 7); assert(!s.marks.some(m => m.shape === 'lane')); run(s, 3); assert(s.boss.z < -8, '撞完退回去，不會走過線'); const t = arena(5, 7, 'charge'); run(t, .1); t.p.x = m.x; log = run(t, 6, { fire: true }); assert(of(log, 'trip').length === 1 && t.line.hp === 10, '打夠傷害會跌倒'); }
  // 殭屍王：半場雷射、召喚、全場大絕招的安全區來得及走到
  { const s = arena(10, 8, 'laser'); s.p.x = 5; let log = run(s, .1); assert(of(log, 'warn')[0].shape === 'half'); run(s, 1.1); assert.equal(s.p.hp, C.PLAYER_HP); run(s, .6); assert.equal(s.p.hp, C.PLAYER_HP - 1); const t = arena(10, 8, 'laser'); t.p.x = 5; run(t, .1); t.p.x = -5; run(t, 2); assert.equal(t.p.hp, C.PLAYER_HP); const u = arena(10, 9, 'call'); log = run(u, 1); assert(of(log, 'summon').length === 1 && u.zs.length > 12); }
  for (let seed = 1; seed < 12; seed++) { const s = arena(10, seed, 'ult', (b, s) => { b.pulse = 0; b.ults = 2; b.safe = { x: s.p.x, z: s.p.z }; b.guard = true; }); let hurt = 0, pulses = 0; run(s, 9.5, () => { const m = s.marks.find(m => m.shape === 'safe'); if (!m) return {}; if (!m.seen) { m.seen = 1; pulses++; } const dx = m.x - s.p.x, dz = m.z - s.p.z; return Math.hypot(dx, dz) < 1 ? {} : { x: dx, z: dz }; }); hurt = C.PLAYER_HP - s.p.hp; assert(pulses === 3 && hurt === 0, '直接跑一定來得及'); }
}
function saves() {
  // 跨關保留、重玩恢復、看不懂的存檔改用預設配置
  const b = C.expected(6), s = fresh(12, 6, b), first = JSON.stringify(s); run(s, 50, { fire: true, x: 1 }); assert.notEqual(JSON.stringify(s.build), JSON.stringify(b)); assert.equal(JSON.stringify(b), JSON.stringify(C.expected(6)), '玩的時候不能改到開始時的配置'); assert.equal(JSON.stringify(fresh(12, 6, b)), first, '重玩要完全重置');
  for (const bad of [{ gun: 3, tower: 2 }, null, 5, 'x', {}, { ...C.blank(), gun: 9 }, { ...C.blank(), forts: [null, null] }, { ...C.blank(), forts: [{ id: 'x', lv: 1 }, null, null] }, { ...C.blank(), mods: {} }]) assert.equal(C.clean(bad), null); assert.deepStrictEqual(C.create(4, { gun: 3, tower: 2 }).build, C.expected(4)); assert.deepStrictEqual(C.clean(C.expected(9)), C.expected(9));
  const power = b => b.gun + Object.values(b.mods).reduce((a, v) => a + v) + b.forts.reduce((a, f) => a + (f ? f.lv : 0), 0); for (let n = 1; n <= 10; n++) { const e = C.expected(n), cap = C.caps(Math.max(1, n - 1)); assert(power(e) + e.evos.length === 3 * (n - 1) && C.clean(e), `第 ${n} 關的預設配置`); assert(e.gun <= cap.gun && Object.values(e.mods).every(v => v <= cap.lv) && e.forts.every(f => !f || f.lv <= cap.fort), `第 ${n} 關不能拿到還不能拿的強化`); }
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => C.expected(n).evos.length), [0, 0, 0, 1, 1, 1, 2, 2, 3, 3], '預設配置的進化');
  // 舊存檔提早拿到的進化：先不帶入，等到那一關再出現
  { const old = { ...C.expected(9) }; assert.deepStrictEqual([2, 3, 5, 6, 7, 8].map(n => C.create(n, old).build.evos.length), [0, 1, 1, 2, 2, 3]); assert.equal(C.clean({ ...C.blank(), evos: undefined }).evos.length, 0); assert.equal(C.clean({ ...C.blank(), evos: ['laser'] }).evos.length, 0); }
  assert.deepStrictEqual([12, 10, 8, 7, 5, 4, 1].map(hp => C.medal({ line: { hp } })), ['gold', 'gold', 'gold', 'silver', 'silver', 'bronze', 'bronze']);
}
// 進化分散在第 3、6、8 關：更早不出現、該關一定出現、不選以後還會出現、選了才得到
function evolving() {
  const open = (s, w) => { s.line.wave = w - 1; s.line.phase = 'wave'; s.line.gates = null; s.queue = []; s.zs = []; s.fences.forEach(f => f.at = Infinity); if (!w) return s.line.gates; run(s, 1 / 60); return s.line.gates; };
  for (const [evo, e] of Object.entries(C.EVOS)) for (let seed = 1; seed <= 40; seed++) for (const ready of [0, 1, 2]) {
    // ready 0 完全沒材料、1 差一級、2 已湊齊
    const need = Object.entries(e.need), mods = Object.fromEntries(need.map(([m, n], i) => [m, ready === 2 ? n : ready ? n - (i ? 1 : 0) : 0])), others = Object.keys(C.EVOS).filter(k => k !== evo && C.EVOS[k].from < e.from);
    for (const o of others) for (const [m, n] of Object.entries(C.EVOS[o].need)) if (ready) mods[m] = Math.max(mods[m] || 0, n);
    const load = { ...blank({ mods }), evos: ready ? others : [] };
    for (const level of [e.from - 2, e.from - 1, e.from, e.from + 1].filter(n => n % 5)) {
      const s = fresh(seed * 17 + level, level, load), seen = []; seen.push(s.line.gates); for (const w of [1, 2]) seen.push(open(s, w)); const has = seen.filter(g => g.some(o => o.evo === evo)).length;
      if (level < e.from) assert.equal(has, 0, evo + ' 太早出現'); else if (level === e.from) assert(has >= (ready ? 3 : 1), evo + ' 在該關一定要出現'); else if (ready) assert(has >= 1, evo + ' 沒選之後要再出現');
      if (level === e.from) { const g = s.line.gates.find(o => o.evo === evo); s.p.x = g.x; s.p.z = 1; run(s, .7); assert(!s.build.evos.includes(evo)); s.p.z = L.gateZ; assert.equal(of(run(s, .1), 'evolve')[0].evo, evo); assert(s.build.evos.includes(evo) && need.every(([m, n]) => s.build.mods[m] >= n) && C.clean(s.build).evos.includes(evo)); }
    }
  }
}
// 只有滿級的三座塔、玩家不動不射：每一關都守不住
function alone() { for (let level = 1; level <= 10; level++) for (let seed = 1; seed < 4; seed++) { const s = fresh(seed * 99, level, C.expected(level)); s.build.forts = C.FORTS.map(id => ({ id, lv: C.caps(level).fort })); run(s, 230); assert(s.over && !s.won, `第 ${level} 關塔不能自己守完`); } }
module.exports = { play, rng };
if (require.main === module) {
  const seeds = [1, 2, 3, 4, 5, 6], table = process.argv[2] === 'table', avg = (l, k) => (l.reduce((a, b) => a + b[k], 0) / l.length).toFixed(k === 't' ? 0 : 1);
  if (!table) for (const f of [gates, evolving, power, zombies, bosses, saves, alone]) { f(); console.log('通過', f.name); }
  for (let level = +process.argv[3] || 1; level <= (+process.argv[3] || 10); level++) {
    // weak：少拿一整關強化（三道門）的玩家
    const full = C.expected(level), low = C.expected(Math.max(1, level - 1)), go = (load, style, prefer) => seeds.map(n => play(level, load, style, n, prefer)), sum = l => `${l.filter(r => r.won).length}/${l.length} ${avg(l, 't')}s 剩${avg(l, 'hp')} 倒${avg(l, 'downs')}`, wins = l => l.filter(r => r.won).length;
    const good = go(full, 'good', 'gun'), kid = go(full, 'casual'), fort = go(full, 'good', 'tower'), weak = go(low, 'good'), still = go(full, 'turret'), idle = play(level, full, 'idle', 1);
    console.log(String(level).padStart(2), '正常', sum(good), `打倒${avg(good, 'kills')} 同時${Math.max(...good.map(r => r.max))} 大招${avg(good, 'rages')} 空檔${Math.max(...good.map(r => r.gap)).toFixed(1)}`, '| 小朋友', sum(kid), '| 先選塔', sum(fort), '| 強化落後', sum(weak), '| 站著射', sum(still), '| 不動', idle.won ? '贏?!' : '輸' + idle.t.toFixed(0) + 's');
    if (table) continue;
    assert(wins(good) >= 5, `第 ${level} 關正常玩應該過得了`); assert(wins(kid) >= 4, `第 ${level} 關一般小朋友也要過得了`); assert(wins(fort) >= 3, `第 ${level} 關先選塔也要過得了`); assert(wins(weak) >= 3, `第 ${level} 關強化落後也要有機會過`); assert(wins(still) <= 2, `第 ${level} 關站著不動只射擊不能輕鬆過關`); assert(!idle.won, `第 ${level} 關不動不能贏`);
    const t = +avg(good, 't'); assert(t >= 60 && t <= 105, `第 ${level} 關時間 ${t} 秒，應約 90 秒`); assert(Math.max(...good.map(r => r.gap)) < 4, `第 ${level} 關不能冷場`); assert(Math.max(...good.map(r => r.max)) <= 130, '同時隻數要顧到流暢度');
  }
  if (!table) {
    // 從第 1 關一路玩到第 10 關，強化沿用，輸了用該關開始時的強化重打
    for (const prefer of ['gun', 'tower']) {
      let load = C.blank(), tries = 0; for (let level = 1; level <= 10; level++) for (let n = 1; ; n++) { tries++; assert(n < 8, `連續闖關卡在第 ${level} 關`); const r = play(level, load, 'good', n + 20, prefer); if (r.won) { load = r.build; break; } }
      assert(load.gun === C.MAX_GUN && load.evos.length === 3 && load.forts.every(Boolean), '玩到最後要有最強的槍、三種進化和三座塔'); console.log('一路闖關', prefer, '共', tries, '次');
    }
    console.log('殭屍來了！規則測試通過');
  }
}
