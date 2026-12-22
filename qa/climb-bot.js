// 會往前推演的機器人：複製目前狀態，試算幾種操作，選擇安全又前進最多的。
// 只決定要按哪些鍵，不會改動遊戲狀態。Node 與瀏覽器測試共用。
const Bot = (() => {
  const C = typeof Core !== "undefined" ? Core : require("../rush/climb/core.js");
  const GO = 0, STAY = 1, BACK = 2;

  function remaining(s, L) {
    let sum = 0;
    const links = L.floors.slice(1).map((_, i) => L.ladders.find(l =>
      (l.low === i && l.high === i + 1) || (l.high === i && l.low === i + 1)));
    const goal = i => i < links.length ? links[i].x + 6 : L.flag.x - 10;
    const f = L.floors[s.floor];
    if (s.ladder >= 0) {
      const l = L.ladders[s.ladder];
      const up = links[s.floor] === l;
      sum += up ? (s.y + C.H - l.top) * 1.43 : (l.bottom - s.y - C.H) * 1.43 + Math.abs(goal(s.floor) - s.x) + (s.floor < links.length ? 215 : 0);
    } else {
      sum += Math.abs(goal(s.floor) - s.x) + (s.floor < links.length ? 215 : 0);
    }
    for (let i = s.floor + 1; i < L.floors.length; i++)
      sum += Math.abs(goal(i) - L.floors[i].cp) + (i < links.length ? 215 : 0);
    if (s.won) sum = -500 + s.t * 0;
    s.hp.forEach((h, i) => { if (L.enemies[i].h > 60) sum += h * 260; });
    return sum;
  }

  // 依計畫算出此刻的輸入。plan = { jumpAt, hold, a, b, sw, skill }
  function intent(s, L, plan, k) {
    const mode = k < plan.sw ? plan.a : plan.b;
    const link = L.ladders.find(l => (l.low === s.floor && l.high === s.floor + 1) || (l.high === s.floor && l.low === s.floor + 1));
    const target = link ? link.x + 6 : L.flag.x - 10;
    const gap = target - s.x;
    let dx = 0, dy = 0;
    if (s.ladder >= 0) {
      const l = L.ladders[s.ladder];
      dy = l === link && l.low === s.floor ? -1 : 1;
      if (mode !== GO) dy = 0;
    } else if (mode === GO) {
      if (link && Math.abs(gap) < 8 && s.onGround) dy = link.low === s.floor ? -1 : 1;
      else dx = Math.sign(gap);
    } else if (mode === BACK) dx = -Math.sign(gap);
    return { dx, dy, hold: s.ladder < 0 && k >= plan.jumpAt && k < plan.jumpAt + plan.hold, skill: k === plan.skill };
  }

  const PLANS = [];
  for (const [a, b, sw] of [[GO, GO, 0], [STAY, GO, 18], [STAY, GO, 48], [STAY, STAY, 0], [BACK, STAY, 24], [BACK, BACK, 0], [GO, STAY, 12], [GO, STAY, 36], [GO, STAY, 72], [GO, STAY, 100]])
    for (const [jumpAt, hold] of [[999, 0], [0, 40], [0, 12], [0, 4], [12, 40], [24, 40], [48, 40], [72, 40], [24, 8]])
      for (const skill of [-1, 0]) PLANS.push({ a, b, sw, jumpAt, hold, skill });

  function evaluate(s0, L, plan, horizon, from = 0, held = false) {
    const s = C.clone(s0), deaths = s.deaths;
    let now = remaining(s, L), sum = 0, stand = -1, standAt = now;
    for (let k = 0; k < horizon; k++) {
      const i = intent(s, L, plan, k + from);
      C.tick(s, L, { dx: i.dx, dy: i.dy, hold: i.hold, jump: i.hold && !held, skill: i.skill, turn: false });
      held = i.hold;
      // 失敗前還有落腳點，就能在那裡重新決定，不算死路。
      if (s.deaths > deaths) return stand < 24 ? 1e6 - k * 1000 : sum / k * 0.6 + standAt + 40;
      if (s.won) return -5000 + k;
      if (k % 6 === 0) now = remaining(s, L);
      sum += now;
      if (s.onGround || s.ladder >= 0) { stand = k; standAt = now; }
    }
    return sum / horizon * 0.6 + now + (s.onGround || s.ladder >= 0 ? 0 : 25) + (plan.skill === 0 && !from ? 40 : 0);
  }

  // current = { plan, k, held }：沿用原計畫，除非有明顯更好的選擇。
  function choose(s, L, current, horizon = 132) {
    let best = null, score = Infinity;
    if (current && current.plan) {
      best = current.plan;
      score = evaluate(s, L, best, horizon, current.k, current.held) - 12;
    }
    let from = current ? current.k : 0;
    for (const plan of PLANS) {
      if (plan.skill === 0 && (!L.skill || s.cooldown > 0 || s.ladder >= 0)) continue;
      if (plan.jumpAt === 0 && !s.onGround) continue;
      const v = evaluate(s, L, plan, horizon);
      if (v < score) { score = v; best = plan; from = 0; }
    }
    return { plan: best, k: from, score };
  }

  return { choose, intent, remaining };
})();
if (typeof module !== "undefined") module.exports = Bot;
