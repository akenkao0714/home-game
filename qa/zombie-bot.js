// 「殭屍來了！」的模擬玩家：只用和真人相同的輸入（方向、射擊、大招）。
const C = require('../rush/zombie/core.js');
// style：good 會搶空投並躲招；lazy 不搶空投；idle 什麼都不做；turret 站著不動只射擊
function make(style = 'good', prefer = 'gun') {
  let want = null, think = 0;
  return s => {
    const p = s.p; if (style === 'idle') return {};
    if (style === 'turret') return { fire: true };
    if (--think <= 0 || !want) { think = 9; want = choose(s); }
    const dx = want.x - p.x, dz = want.z - p.z, d = Math.hypot(dx, dz);
    return { x: d > .35 ? Math.sign(dx) * (Math.abs(dx) > .25) : 0, z: d > .35 ? Math.sign(dz) * (Math.abs(dz) > .25) : 0, fire: true, ult: s.zs.length > 14 || !!s.boss };
  };
  function choose(s) {
    const p = s.p; let goal = { x: 0, z: -1 }, pull = .3;
    if (style !== 'lazy') {
      if (s.choice) { goal = s.choice.list.find(o => o.what === prefer) || s.choice.list[0]; pull = 1.3; }
      else if (s.drop) { goal = s.drop; pull = 1.3; }
    }
    let best = null, low = Infinity;
    for (let i = 0; i < 25; i++) {
      const a = i / 8 * Math.PI * 2, r = i ? [1.3, 3, 6][Math.floor((i - 1) / 8)] : 0, x = Math.max(-12, Math.min(12, p.x + Math.cos(a) * r)), z = Math.max(-14, Math.min(7, p.z + Math.sin(a) * r));
      let cost = Math.hypot(x - goal.x, z - goal.z) * pull;
      for (const o of s.zs) { if (o.kind === 'rock') continue; const d = Math.hypot(o.x - x, o.z - z) - o.r; if (d < 2.6) cost += (2.6 - d) * 2.4; }
      for (const m of s.marks) if (C.inside(m, { x, z })) cost += 30;
      if (cost < low) { low = cost; best = { x, z }; }
    }
    return best;
  }
}
module.exports = make;
