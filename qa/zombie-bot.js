// 「殭屍來了！」的模擬玩家：只用和真人相同的輸入（方向、射擊、大招）。
const C = require('../rush/zombie/core.js');
// style：good 會選門、撿道具、躲招；casual 像一般小朋友：反應慢、對不準、常忘了躲；turret 站著不動只射擊；idle 什麼都不做
// prefer：gun 優先選武器，tower 優先選塔
function make(style = 'good', prefer = 'gun') {
  const slow = style === 'casual'; let want = null, think = 0;
  return s => {
    const p = s.p; if (style === 'idle') return {};
    if (style === 'turret') return { fire: true };
    if (--think <= 0 || !want) { think = slow ? 24 : 9; want = choose(s); }
    const dx = want.x - p.x, dz = want.z - p.z, d = Math.hypot(dx, dz);
    return { x: d > .3 ? Math.sign(dx) * (Math.abs(dx) > .25) : 0, z: d > .35 ? Math.sign(dz) * (Math.abs(dz) > .25) : 0, fire: true, ult: s.line.phase === 'wave' && (s.zs.length > 14 || !!s.boss) };
  };
  function goal(s) {
    const p = s.p, l = s.line;
    if (l.gates) { const real = l.gates.filter(g => g.lv), g = real.find(g => g.evo) || real.find(g => !!g.fort === (prefer === 'tower')) || real[0] || l.gates[0]; return { x: g.x, z: g.armed ? C.LINE.gateZ : 1 }; }
    if (l.items.length && style === 'good' && !l.danger.some(d => d)) return l.items[0];
    // 去擋最接近防線的敵人；石頭、大塊頭和正在衝撞的 BOSS 優先
    let near = null, far = Infinity;
    for (const o of s.zs) { if (o.z > p.z - 1 || o.guard) continue; const v = Math.abs(o.x - p.x) * .6 + (C.LINE.z - o.z) - (o.kind === 'rock' ? 9 : 0) - (o === s.boss ? (o.act === 'run' || o.act === 'charge' ? 14 : -4) : o.s > 1.5 ? 5 : 0); if (v < far) { far = v; near = o; } }
    return { x: (near ? near.x : p.x) + (slow ? (s.random() - .5) * 2.4 : 0), z: 2.4 };
  }
  function choose(s) {
    const p = s.p, to = goal(s), pull = s.line.gates ? 2 : 1; let best = null, low = Infinity;
    for (let i = 0; i < 25; i++) {
      const a = i / 8 * Math.PI * 2, r = i ? [1.3, 3, 6][Math.floor((i - 1) / 8)] : 0, x = Math.max(-12, Math.min(12, p.x + Math.cos(a) * r)), z = Math.max(-14, Math.min(2.9, p.z + Math.sin(a) * r));
      let cost = Math.hypot(x - to.x, z - to.z) * pull;
      for (const o of s.zs) { if (o.kind === 'rock') continue; const d = Math.hypot(o.x - x, o.z - z) - o.r; if (d < 2.6) cost += (2.6 - d) * 2.4; }
      for (const m of s.marks) if (!m.soft && C.inside(m, { x, z }) && (!slow || m.t > .5)) cost += 30;
      if (cost < low) { low = cost; best = { x, z }; }
    }
    return best;
  }
}
module.exports = make;
