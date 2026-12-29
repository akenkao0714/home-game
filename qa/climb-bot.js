// 會往前推演的機器人：複製目前狀態，試算幾種操作，選擇安全又前進最多的。
// 只決定要按哪些鍵，不會改動遊戲狀態。Node 與瀏覽器測試共用。
const Bot = (() => {
  const C = typeof Core !== "undefined" ? Core : require("../rush/climb/core.js");
  const GO = 0, STAY = 1, BACK = 2;

  // BOSS 關沒有旗子：大絕招時去安全區，沒有安全區就留在原地跳；平時靠近 BOSS，打倒後去接寶物。
  const calm = s => s.hp[0] > 0 && s.foes[0].act === "ult";
  const finish = (s, L) => L.boss >= 0 && L.enemies[L.boss].type === "orb" ? s.x : L.flag ? L.flag.x - 10 : calm(s) ? (z => z ? z.x + z.w / 2 - 14 : s.x)(C.blaze(s, L)) : s.over > 0 ? (L.grants ? s.prizeX - 14 : s.x) : C.foeBox(s, L, L.boss).x - 60;

  function remaining(s, L) {
    let sum = 0;
    const links = L.floors.slice(1).map((_, i) => L.ladders.find(l =>
      (l.low === i && l.high === i + 1) || (l.high === i && l.low === i + 1)));
    const goal = i => i < links.length ? links[i].x + 6 : finish(s, L);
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
    s.hp.forEach((h, i) => { if ((L.enemies[i].h > 60 || L.enemies[i].tame) && L.enemies[i].f >= s.floor) sum += (h + s.shield[i]) * (L.enemies[i].tame ? 900 : 260); });
    s.broken.forEach(b => { if (!b) sum += 400; });
    s.taken.forEach(b => { if (!b) sum += 400; });
    return sum;
  }

  // 攻擊不列入計畫：拿得到就拿，打得到就打；裂牆與盾牌改用戰斧。
  function arms(s, L) {
    if (s.ladder >= 0) return {};
    if (C.reachable(s, L) >= 0) return { act: true };
    if (!s.weapon || s.cooldown > 0 || s.attack) return {};
    const ahead = b => { const d = s.facing > 0 ? b.x - s.x - C.W : s.x - b.x - b.w; return d > -40 && d < 40; };
    // 鐵球兵：在牠打不到的距離用弓箭射。
    const far = L.enemies.findIndex((e, i) => { const b = C.foeBox(s, L, i), d = s.facing > 0 ? b.x - s.x - C.W : s.x - b.x - b.w; return e.type === "flail" && s.hp[i] > 0 && e.f === s.floor && d > 60 && d < 215; });
    if (far >= 0 && s.owned.includes("bow")) return s.weapon === "bow" ? { act: true } : { swap: true };
    const crack = L.cracks.some((b, i) => !s.broken[i] && b.f === s.floor && ahead(b));
    const foe = L.enemies.findIndex((e, i) => s.hp[i] > 0 && e.f === s.floor && ahead(C.foeBox(s, L, i)));
    if (!crack && foe < 0) return {};
    const want = (crack || s.shield[foe]) && s.owned.includes("axe") ? "axe" : "sword";
    return s.owned.includes(want) && s.weapon !== want ? { swap: true } : { act: true };
  }

  // 依計畫算出此刻的輸入。plan = { jumpAt, hold, a, b, sw, dash, second }，dash 與 second 從起跳開始算。
  function intent(s, L, plan, k) {
    const mode = k < plan.sw ? plan.a : plan.b;
    const link = L.ladders.find(l => (l.low === s.floor && l.high === s.floor + 1) || (l.high === s.floor && l.low === s.floor + 1));
    const target = link ? link.x + 6 : finish(s, L);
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
    const air = k - plan.jumpAt, again = air >= plan.second && air < plan.second + 12;
    return { dx, dy, hold: s.ladder < 0 && (air >= 0 && air < plan.hold || again), dash: air === plan.dash, ...arms(s, L) };
  }

  const PLANS = [];
  for (const [a, b, sw] of [[GO, GO, 0], [STAY, GO, 18], [STAY, GO, 48], [STAY, STAY, 0], [BACK, STAY, 24], [BACK, BACK, 0], [GO, STAY, 12], [GO, STAY, 36], [GO, STAY, 72], [GO, STAY, 100]])
    for (const [jumpAt, hold] of [[999, 0], [0, 40], [0, 12], [0, 4], [12, 40], [24, 40], [48, 40], [72, 40], [24, 8]])
      PLANS.push({ a, b, sw, jumpAt, hold, dash: 999, second: 999 });
  for (const [a, b, sw] of [[GO, GO, 0], [STAY, GO, 24]]) for (const jumpAt of [0, 12, 24])
    for (const dash of [999, 26, 44, 62, 80, 100]) for (const second of [999, 32, 44, 58, 74])
      if (dash < 999 || second < 999) PLANS.push({ a, b, sw, jumpAt, hold: 28, dash, second });

  // 不跳，直接在地面衝刺。
  for (const at of [0, 6, 12, 24, 36]) PLANS.push({ a: GO, b: GO, sw: 0, jumpAt: 999, hold: 0, dash: at - 999, second: 999 });

  function evaluate(s0, L, plan, horizon, from = 0, held = false) {
    const s = C.clone(s0), deaths = s.deaths;
    let now = remaining(s, L), sum = 0, stand = -1, standAt = now;
    for (let k = 0; k < horizon; k++) {
      const i = intent(s, L, plan, k + from);
      C.tick(s, L, { dx: i.dx, dy: i.dy, hold: i.hold, jump: i.hold && !held, act: i.act, swap: i.swap, dash: i.dash, turn: false });
      held = i.hold;
      // 失敗前還有落腳點，就能在那裡重新決定，不算死路。
      if (s.deaths > deaths) return stand < 24 ? 1e6 - k * 1000 : sum / k * 0.6 + standAt + 40;
      if (s.won) return -5000 + k;
      if (k % 6 === 0) now = remaining(s, L);
      sum += now;
      if (s.onGround || s.ladder >= 0) { stand = k; standAt = now; }
    }
    return sum / horizon * 0.6 + now + (s.onGround || s.ladder >= 0 ? 0 : 25);
  }

  // current = { plan, k, held }：沿用原計畫，除非有明顯更好的選擇。
  function choose(s, L, current, horizon = L.double ? 168 : 132) {
    let best = null, score = Infinity;
    if (current && current.plan) {
      best = current.plan;
      score = evaluate(s, L, best, horizon, current.k, current.held) - 12;
    }
    let from = current ? current.k : 0;
    for (const plan of PLANS) {
      if (plan.dash < 999 && !L.dash || plan.second < 999 && !L.double) continue;
      if (s.ladder >= 0 && plan.a === STAY && plan.dash < 999) continue; // 不要為了等一下的衝刺而停在梯子上
      if (L.noJump && plan.jumpAt < 999) continue; // 測試用：確認不用跳也能過關
      if (plan.jumpAt === 0 && !s.onGround) continue;
      const v = evaluate(s, L, plan, horizon) + (plan.a === STAY ? 15 : 0); // 差不多時不要一直等
      if (v < score) { score = v; best = plan; from = 0; }
    }
    return { plan: best, k: from, score };
  }

  return { choose, intent, remaining };
})();
if (typeof module !== "undefined") module.exports = Bot;
