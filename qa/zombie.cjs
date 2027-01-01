// 「殭屍來了！」規則測試：機器人玩真正的規則。在版本庫根目錄執行：
//   node qa/zombie.cjs          全部檢查
//   node qa/zombie.cjs table    列出每關時間、塔血量與各種玩法的結果，調難度用
const assert = require('assert'), C = require('../rush/zombie/core.js'), bot = require('./zombie-bot.js');
const rng = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
function play(level, load, style, seed, prefer) {
  const s = C.create(level, load, rng(seed * 7919 + level * 131)), go = bot(style, prefer); let downs = 0, max = 0, strikes = 0;
  while (!s.done && s.t < 240) { C.tick(s, go(s)); max = Math.max(max, s.zs.length); for (const e of s.events) { if (e.type === 'down') downs++; if (e.type === 'ouch') strikes++; } s.events.length = 0; assert(Number.isFinite(s.p.x + s.p.z + s.tower.hp)); }
  if (style !== 'idle') assert(s.done, `第 ${level} 關沒有結束 (${style})`);
  return { won: s.won, t: s.t, hp: s.tower.hp, downs, strikes, max, kills: s.kills, best: s.best, gun: s.gun, tower: s.twr, medal: C.medal(s) };
}
module.exports = { play, rng };
if (require.main === module) {
  const seeds = [1, 2, 3, 4, 5, 6], table = process.argv[2] === 'table', avg = (l, k) => (l.reduce((a, b) => a + b[k], 0) / l.length).toFixed(k === 't' ? 0 : 1);
  const poor = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1];
  for (let level = +process.argv[3] || 1; level <= (+process.argv[3] || 10); level++) {
    const full = C.expected(level), low = { gun: poor[level - 1], tower: poor[level - 1] };
    const run = (load, style, prefer) => seeds.map(n => play(level, load, style, n, prefer)), sum = l => `${l.filter(r => r.won).length}/${l.length} ${avg(l, 't')}s 塔${avg(l, 'hp')} 倒${avg(l, 'downs')}`;
    const good = run(full, 'good', 'gun'), kid = run(full, 'casual'), none = run(low, 'lazy'), still = run(full, 'turret'), idle = play(level, full, 'idle', 1);
    console.log(String(level).padStart(2), '正常', sum(good), `連擊${avg(good, 'best')} 同時${Math.max(...good.map(r => r.max))}`, '| 一般小朋友', sum(kid), '| 沒搶過空投', sum(none), '| 站著射', sum(still), '| 不動', idle.won ? '贏?!' : '輸' + idle.t.toFixed(0) + 's');
    if (table) continue;
    assert(good.filter(r => r.won).length >= 5, `第 ${level} 關正常玩應該過得了`);
    assert(none.filter(r => r.won).length >= 3, `第 ${level} 關沒搶到空投也要有機會過`);
    assert(kid.filter(r => r.won).length >= 4, `第 ${level} 關一般小朋友也要過得了`);
    assert(still.filter(r => r.won).length <= 2, `第 ${level} 關站著不動只射擊不能輕鬆過關`);
    assert(!idle.won, `第 ${level} 關不動不能贏`);
    const t = +avg(good, 't'); assert(t >= 55 && t <= 97, `第 ${level} 關時間 ${t} 秒，應約 1–1.5 分鐘`);
  }
  if (!table) {
    // 從第 1 關一路玩到第 10 關，武器與塔沿用，輸了保留該關開始時的等級重打。
    for (const prefer of ['gun', 'tower']) {
      let load = { gun: 0, tower: 0 }, tries = 0;
      for (let level = 1; level <= 10; level++) for (let n = 1; ; n++) { tries++; assert(n < 8, `連續闖關卡在第 ${level} 關`); const r = play(level, load, 'good', n + 20, prefer); if (r.won) { load = { gun: r.gun, tower: r.tower }; break; } }
      assert.deepStrictEqual(load, { gun: C.MAX_GUN, tower: C.MAX_TOWER }, '全部搶到時，第 9 關後要滿級');
      console.log('一路闖關', prefer, '共', tries, '次');
    }
    console.log('殭屍來了！規則測試通過');
  }
}
