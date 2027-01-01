// 「殭屍來了！」的模擬玩家：只用和真人相同的輸入（方向、射擊、大招）。
const C = require('../rush/zombie/core.js');
// style：good 會搶空投並躲招；lazy 不搶空投；casual 像一般小朋友：反應慢、對不準、常忘了躲；idle 什麼都不做；turret 站著不動只射擊
function make(style = 'good', prefer = 'gun') {
  const slow = style === 'casual'; let want = null, think = 0;
  return s => {
    const p = s.p; if (style === 'idle') return {};
    if (style === 'turret') return { fire: true };
    if (--think <= 0 || !want) { think = slow ? 24 : 9; want = choose(s); }
    const dx = want.x - p.x, dz = want.z - p.z, d = Math.hypot(dx, dz);
    return { x: d > .3 ? Math.sign(dx) * (Math.abs(dx) > .25) : 0, z: d > .35 ? Math.sign(dz) * (Math.abs(dz) > .25) : 0, fire: true, ult: s.zs.length > 14 || !!s.boss };
  };
  function choose(s) {
    const p = s.p; let goal = { x: 0, z: -1 }, pull = .3;
    if (style !== 'lazy') {
      if (s.choice) { goal = s.choice.list.find(o => o.what === prefer) || s.choice.list[0]; pull = 1.3; }
      else if (s.drop) { goal = s.drop; pull = 1.3; }
    }
    if (!s.choice && !(s.drop && style !== 'lazy')) {
      // 對準前方最急的敵人
      let near = null, far = Infinity;
      for (const o of s.zs) { if (Math.abs(o.x) > 13 || o.z > p.z - 1) continue; const v = Math.abs(o.x - p.x) * .8 + (p.z - o.z) - (o.kind === 'rock' ? 9 : 0); if (v < far) { far = v; near = o; } }
      goal = { x: (near ? near.x : 0) + (slow ? (s.random() - .5) * 2.4 : 0), z: 2 }; pull = .9;
    }
    const lane = s.marks.find(m => m.shape === 'lane' && m.t < .8 && (!slow || m.t > .25)); if (lane) { goal = { x: p.x < 0 ? -9 : 9, z: p.z }; pull = 9; }
    let best = null, low = Infinity;
    for (let i = 0; i < 25; i++) {
      const a = i / 8 * Math.PI * 2, r = i ? [1.3, 3, 6][Math.floor((i - 1) / 8)] : 0, x = Math.max(-12, Math.min(12, p.x + Math.cos(a) * r)), z = Math.max(-14, Math.min(7, p.z + Math.sin(a) * r));
      let cost = Math.hypot(x - goal.x, z - goal.z) * pull;
      for (const o of s.zs) { if (o.kind === 'rock') continue; const d = Math.hypot(o.x - x, o.z - z) - o.r; if (d < 2.6) cost += (2.6 - d) * 2.4; }
      for (const m of s.marks) if (C.inside(m, { x, z }) && (!slow || m.t > .5)) cost += 30;
      if (cost < low) { low = cost; best = { x, z }; }
    }
    return best;
  }
}
module.exports = make;
