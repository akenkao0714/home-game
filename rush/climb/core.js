// 遊戲規則：不碰畫面與聲音，因此瀏覽器和 Node 測試共用同一份。
// 機關的位置全部由關卡時間算出，所以每次重玩的節奏都相同。
const Core = (() => {
  "use strict";

  const STEP = 1 / 120, W = 28, H = 40, WIDTH = 960;
  const SPEED = 200, CLIMB = 140, GRAVITY = 1600, JUMP = 560;
  const SHORT_JUMP = 330;      // 放開空白鍵後，上升速度最多剩這麼多
  const BUFFER = 0.12;         // 落地前這段時間內按跳也算數
  const COYOTE = 0.08;         // 剛離開平台邊緣仍可起跳
  const DEAD = 0.55, SAFE = 1.2;
  const DASH_TIME = 0.15, DASH_SPEED = 800, DASH_WAIT = 0.5;
  const JUMP2 = 380;           // 兩跳合計約 143 像素，低於樓層間距 150
  const REACH = 40;            // 離武器多近可以拾取
  const JET_WARN = 0.45, DROP_WARN = 0.55, DROP_G = 1500;
  const CRUMBLE_HOLD = 0.45, CRUMBLE_BACK = 2.4;
  const ENEMIES = {
    slime: { w: 32, h: 24, hp: 1 },
    spiny: { w: 36, h: 22, hp: 1 },
    bat: { w: 34, h: 24, hp: 1, fly: 44 },
    golem: { w: 44, h: 114, hp: 2 },
    knight: { w: 40, h: 64, hp: 2, shield: true },
    dragon: { w: 108, h: 100, hp: 6 }
  };
  // every：出手間隔；from、to：有效的時間；reach：攻擊距離。弓箭在 from 時射出。
  const WEAPONS = {
    sword: { name: "長劍", damage: 1, every: 0.32, from: 0.04, to: 0.16, reach: 46, life: 0.22 },
    bow: { name: "弓箭", damage: 1, every: 0.6, from: 0.12, to: 0.12, life: 0.3, speed: 640, range: 430 },
    axe: { name: "戰斧", damage: 2, every: 0.7, from: 0.18, to: 0.32, reach: 54, life: 0.44 }
  };
  // 依關卡自動配備，任選關卡也能通過；取得的那一關要自己拿。索引從 0 起算。
  const GEAR = [["sword", 3], ["bow", 7], ["axe", 12]], DASH_FROM = 5, DOUBLE_FROM = 10;

  function build(raw, index) {
    const flip = raw.mirror;
    const X = (x, w = 0) => flip ? WIDTH - x - w : x;
    const range = (a, b) => flip ? [WIDTH - b, WIDTH - a] : [a, b];
    const floors = raw.floors.map(f => {
      const [x1, x2] = range(...f.x);
      return { y: f.y, x1, x2, cp: X(f.cp, W), dir: f.dir * (flip ? -1 : 1),
        gaps: (f.gaps || []).map(([x, w]) => ({ x: X(x, w), w })).sort((a, b) => a.x - b.x) };
    });
    const platforms = [];
    floors.forEach((f, i) => {
      let x = f.x1;
      for (const g of [...f.gaps, { x: f.x2, w: 0 }]) {
        if (g.x > x) platforms.push({ x, y: f.y, w: g.x - x, h: 16, f: i });
        x = g.x + g.w;
      }
    });
    const list = (name, fn) => (raw[name] || []).map(fn);
    const last = floors[floors.length - 1];
    const level = {
      index, name: raw.name, theme: raw.theme, tip: raw.tip, medals: raw.medals,
      dash: index >= DASH_FROM, double: index >= DOUBLE_FROM,
      gear: GEAR.filter(([, from]) => index >= from).map(([name]) => name),
      grants: index === DASH_FROM - 1 ? "dash" : index === DOUBLE_FROM - 1 ? "double" : null,
      floors, platforms,
      walls: list("walls", ([x, y, w, h]) => ({ x: X(x, w), y, w, h })),
      ladders: list("ladders", ([x, from, to]) => {
        const low = floors[from].y > floors[to].y ? from : to, high = low === from ? to : from;
        return { x: X(x, 40), w: 40, top: floors[high].y, bottom: floors[low].y, low, high };
      }),
      rocks: list("rocks", ([x, f]) => ({ x: X(x, 40), y: floors[f].y - 36, w: 40, h: 36, f })),
      spikes: list("spikes", ([x, w, f]) => ({ x: X(x, w), y: floors[f].y - 16, w, h: 16, f })),
      hangs: list("hangs", ([x, w, f]) => {
        const top = ceiling(floors[f]);
        return { x: X(x, w), y: top, w, h: floors[f].y - 118 - top, f };
      }),
      movers: list("movers", ([a, b, w, f, period, phase = 0]) => {
        const [x1, x2] = range(a, b);
        return { x1, x2, w, h: 12, y: floors[f].y, f, period, phase };
      }),
      crumbles: list("crumbles", ([x, w, f]) => ({ x: X(x, w), y: floors[f].y, w, h: 12, f })),
      boulders: list("boulders", ([from, to, f, speed, every, offset = 0]) =>
        ({ from: X(from), to: X(to), f, y: floors[f].y, speed, every, offset })),
      jets: list("jets", ([x, f, on, off, offset = 0]) =>
        ({ x: X(x), y: floors[f].y, on, off, offset, f })),
      drops: list("drops", ([x, f, every, offset = 0]) =>
        ({ x: X(x), y: floors[f].y, top: ceiling(floors[f]), every, offset, f })),
      enemies: list("enemies", ([type, a, b, f, speed, offset = 0]) => {
        const [x1, x2] = range(a, b);
        return { type, x1, x2, y: floors[f].y, speed, offset, f, ...ENEMIES[type] };
      }),
      // 高牆：要二段跳才上得去。
      blocks: list("blocks", ([x, f, w = 40, h = 114]) => ({ x: X(x, w), y: floors[f].y - h, w, h, f })),
      // 裂牆：頂到上一層，只能用戰斧打碎。
      cracks: list("cracks", ([x, f]) => ({ x: X(x, 36), y: floors[f].y - 150, w: 36, h: 150, f })),
      pickups: list("pickups", ([type, x, f]) => ({ type, x: X(x), y: floors[f].y, f })),
      start: { x: floors[0].cp, y: floors[0].y - H },
      flag: { x: X(raw.flag, 6), y: last.y - 70, w: 6, h: 70, f: floors.length - 1 }
    };
    level.solidsBy = floors.map((_, f) => [...level.rocks, ...level.walls, ...level.blocks].filter(b => b.f === undefined || b.f === f));
    level.boss = level.enemies.findIndex(e => e.type === "dragon");
    return level;
  }

  function ceiling(floor) { return Math.max(0, floor.y - 134); }

  function moverX(m, t) {
    return m.x1 + (m.x2 - m.x1 - m.w) * (0.5 - 0.5 * Math.cos(2 * Math.PI * (t / m.period + m.phase)));
  }

  function enemyBox(e, t) {
    const span = Math.max(1, e.x2 - e.x1 - e.w);
    const d = (t * e.speed + e.offset) % (2 * span);
    const lift = e.fly ? e.fly + 14 * Math.sin(t * 3 + e.offset) : 0;
    return { x: e.x1 + (d < span ? d : 2 * span - d), y: e.y - e.h - lift, w: e.w, h: e.h,
      dir: d < span ? 1 : -1 };
  }

  const FALL = Math.sqrt(2 * 88 / GRAVITY);
  function boulderBoxes(b, t) {
    const boxes = [], roll = Math.abs(b.to - b.from) / b.speed;
    for (let age = (t - b.offset) % b.every; age < FALL + roll; age += b.every) {
      if (age < 0 || age > t - b.offset + 1e-9) break;
      const along = Math.max(0, age - FALL) * b.speed * Math.sign(b.to - b.from);
      const y = b.y - 32 - (age < FALL ? 88 - GRAVITY / 2 * age * age : 0);
      boxes.push({ x: b.from + along - 16, y, w: 32, h: 32, spin: along / 16 });
    }
    return boxes;
  }

  // 巨龍固定時間朝入口方向吐火球，貼地前進，可以跳過。
  const BALL = { every: 2.6, speed: 240, end: 130, warn: 0.6 };
  function fireballs(e, t) {
    const boxes = [];
    for (let at = Math.floor(t / BALL.every) * BALL.every; at > 0; at -= BALL.every) {
      const x = enemyBox(e, at).x - BALL.speed * (t - at);
      if (x < BALL.end) break;
      boxes.push({ x, y: e.y - 28, w: 26, h: 26 });
    }
    return boxes;
  }

  function jetPhase(j, t) {
    const c = (t + j.offset) % (j.on + j.off);
    return c >= j.off ? "on" : c >= j.off - JET_WARN ? "warn" : "off";
  }

  // 冰柱先晃動預警再落下，碎掉後慢慢長回來。
  function dropBox(d, t) {
    const c = (t + d.offset) % d.every - (d.every - DROP_WARN - 0.5);
    const fall = Math.max(0, c - DROP_WARN);
    const y = d.top + DROP_G / 2 * fall * fall;
    return { x: d.x - 8, y, w: 16, h: 30, warn: c > 0, falling: fall > 0, gone: y + 30 > d.y,
      grow: Math.min(1, ((t + d.offset) % d.every) / 0.6) };
  }

  function crumbleSolid(at, t) {
    return at < 0 || t - at < CRUMBLE_HOLD || t - at > CRUMBLE_BACK;
  }

  function create(level) {
    return { t: 0, x: level.start.x, y: level.start.y, vx: 0, vy: 0, onGround: true, facing: 1 * level.floors[0].dir,
      ladder: -1, floor: 0, mover: -1, buffer: 0, coyote: 0, rising: false, detached: false,
      dead: 0, safe: 0, cooldown: 0, attack: null, arrows: [], owned: [...level.gear], weapon: level.gear[0] || null,
      dash: 0, dashWait: 0, airDash: true, airJump: true,
      hp: level.enemies.map(e => e.hp), shield: level.enemies.map(e => Boolean(e.shield)),
      broken: level.cracks.map(() => false), taken: level.pickups.map(() => false),
      crumbled: level.crumbles.map(() => -1), deaths: 0, won: false, events: [] };
  }

  function clone(s) {
    return { ...s, attack: s.attack && { ...s.attack, hit: [...s.attack.hit] }, arrows: s.arrows.map(a => ({ ...a })),
      owned: [...s.owned], hp: [...s.hp], shield: [...s.shield], broken: [...s.broken], taken: [...s.taken],
      crumbled: [...s.crumbled], events: [] };
  }

  const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const overX = (s, b) => s.x < b.x + b.w && s.x + W > b.x;

  // 障礙物只擋同一層的人；隔牆沒有樓層，永遠有效。
  function solids(s, level) {
    const still = level.solidsBy[s.floor];
    return level.cracks.length ? still.concat(level.cracks.filter((b, i) => b.f === s.floor && !s.broken[i])) : still;
  }

  function shiftX(s, level, dx) {
    s.x += dx;
    let blocked = false;
    for (const b of solids(s, level)) {
      if (overX(s, b) && s.y < b.y + b.h && s.y + H > b.y) {
        s.x = dx > 0 ? b.x - W : b.x + b.w;
        blocked = true;
      }
    }
    const x = Math.max(0, Math.min(s.x, WIDTH - W));
    if (x !== s.x) { s.x = x; blocked = true; }
    return blocked;
  }

  function move(s, level, dx, takeoff) {
    if (s.dash > 0) {            // 衝刺：固定方向、暫時不下墜
      s.dash = Math.max(0, s.dash - STEP);
      dx = s.facing;
      s.vy = 0;
    }
    s.vx = (s.dash > 0 ? DASH_SPEED : SPEED) * dx;
    if (dx) s.facing = dx;
    if (dx && shiftX(s, level, s.vx * STEP)) s.vx = 0;

    if (takeoff) {
      s.vy = takeoff === 2 ? -JUMP2 : -JUMP;
      s.rising = takeoff !== 2;
      s.buffer = s.coyote = s.dash = 0;
      if (takeoff === 2) s.airJump = false;
      s.events.push(takeoff === 2 ? "double" : "jump");
    }
    const before = s.y, wasGround = s.onGround, speed = s.vy;
    s.onGround = false;
    s.mover = -1;
    s.y += s.vy * STEP + GRAVITY / 2 * STEP * STEP;
    s.vy += GRAVITY * STEP;
    // 跳躍不能越過上一層樓板，上樓一定要走樓梯。
    const here = level.floors[s.floor].y;
    const above = Math.max(...level.floors.map(f => f.y < here ? f.y : -Infinity));
    const top = above > 0 ? above + 6 - H : -8;
    if (s.y < top) { s.y = top; s.vy = Math.max(0, s.vy); }
    if (s.vy >= 0) {
      s.rising = false;
      const land = (b, floor) => {
        if (s.onGround || (floor !== undefined && level.floors[floor].y < here) || !overX(s, b) || before + H > b.y || s.y + H < b.y) return false;
        s.y = b.y - H;
        s.vy = 0;
        s.onGround = true;
        if (floor !== undefined) s.floor = floor;
        return true;
      };
      for (const b of level.platforms) land(b, b.f);
      for (const b of solids(s, level)) land(b, b.f);
      level.movers.forEach((m, i) => {
        if (land({ x: moverX(m, s.t), y: m.y, w: m.w }, m.f)) s.mover = i;
      });
      level.crumbles.forEach((c, i) => {
        if (crumbleSolid(s.crumbled[i], s.t) && land(c, c.f) &&
            (s.crumbled[i] < 0 || s.t - s.crumbled[i] > CRUMBLE_BACK)) {
          s.crumbled[i] = s.t;
          s.events.push("crumble");
        }
      });
      if (s.onGround && !wasGround && speed > 120) s.events.push("land");
    } else {
      for (const b of solids(s, level)) {
        if (overX(s, b) && before >= b.y + b.h && s.y <= b.y + b.h) {
          s.y = b.y + b.h;
          s.vy = 0;
        }
      }
    }
    s.coyote = s.onGround ? COYOTE : Math.max(0, s.coyote - STEP);
    if (s.onGround) s.airDash = s.airJump = true;
  }

  function die(s, cause) {
    s.dead = DEAD;
    s.deaths++;
    s.ladder = s.mover = -1;
    s.vx = s.vy = 0;
    s.buffer = s.dash = 0;
    s.attack = null;
    s.events.push(cause === "fall" ? "fall" : "hurt");
  }

  function respawn(s, level) {
    const f = level.floors[s.floor];
    Object.assign(s, { x: f.cp, y: f.y - H, vx: 0, vy: 0, onGround: true, facing: f.dir, dead: 0,
      safe: SAFE, rising: false, detached: false, coyote: COYOTE,
      dashWait: 0, airDash: true, airJump: true });
    s.events.push("respawn");
  }

  function dangerous(s, level) {
    const me = { x: s.x + 5, y: s.y + 6, w: W - 10, h: H - 8 };
    // 只算同一層的危險；爬樓梯時也算目的地那一層。
    const high = s.ladder >= 0 ? level.ladders[s.ladder].high : -1, near = b => b.f === s.floor || b.f === high;
    return level.spikes.some(b => near(b) && hit(me, { x: b.x + 2, y: b.y + 4, w: b.w - 4, h: b.h })) ||
      level.hangs.some(b => near(b) && hit(me, { x: b.x + 2, y: b.y, w: b.w - 4, h: b.h - 2 })) ||
      level.jets.some(j => near(j) && jetPhase(j, s.t) === "on" && hit(me, { x: j.x - 9, y: j.y - 92, w: 18, h: 92 })) ||
      level.drops.some(d => { if (!near(d)) return false; const b = dropBox(d, s.t); return b.falling && !b.gone && hit(me, b); }) ||
      level.boulders.some(b => near(b) && boulderBoxes(b, s.t).some(o => hit(me, { x: o.x + 4, y: o.y + 4, w: 24, h: 28 }))) ||
      level.enemies.some((e, i) => {
        if (s.hp[i] <= 0 || !near(e)) return false;
        const b = enemyBox(e, s.t);
        return hit(me, { x: b.x + 3, y: b.y + 3, w: b.w - 6, h: b.h - 3 }) ||
          (e.type === "dragon" && fireballs(e, s.t).some(o => hit(me, { x: o.x + 4, y: o.y + 4, w: 18, h: 20 })));
      });
  }

  // 盾牌只有戰斧能破，破盾的那一下不扣血。
  function strike(s, i, weapon) {
    if (s.shield[i]) {
      if (weapon === "axe") s.shield[i] = false;
      s.events.push([weapon === "axe" ? "shield" : "block", i]);
      return;
    }
    s.hp[i] = Math.max(0, s.hp[i] - WEAPONS[weapon].damage);
    s.events.push(["enemy", i, s.hp[i]]);
  }

  // 朝前方同一層最近的敵人瞄準，仰角有限；沒有目標就平射。
  function shoot(s, level) {
    const { speed, range } = WEAPONS.bow, x = s.x + W / 2 + s.facing * 16, y = s.y + 18;
    let best = range, slope = 0;
    level.enemies.forEach((e, i) => {
      if (s.hp[i] <= 0 || e.f !== s.floor) return;
      const b = enemyBox(e, s.t), away = (b.x + b.w / 2 - x) * s.facing;
      const aim = (Math.max(b.y + 8, Math.min(y, b.y + b.h - 8)) - y) / Math.max(1, away);
      if (away > 0 && away < best && Math.abs(aim) < 0.8) { best = away; slope = aim; }
    });
    s.arrows.push({ x, y, dir: s.facing, slope, far: 0, f: s.floor, vx: s.facing * speed });
  }

  function moveArrows(s, level) {
    const { range } = WEAPONS.bow;
    for (const a of s.arrows) {
      a.x += a.vx * STEP;
      a.y += Math.abs(a.vx) * a.slope * STEP;
      a.far += Math.abs(a.vx) * STEP;
      const box = { x: a.x - 8, y: a.y - 4, w: 16, h: 8 };
      if (solids(s, level).some(b => hit(box, b))) { a.far = Infinity; continue; }
      const i = level.enemies.findIndex((e, n) => s.hp[n] > 0 && e.f === a.f && hit(box, enemyBox(e, s.t)));
      if (i >= 0) { strike(s, i, "bow"); a.far = Infinity; }
    }
    if (s.arrows.length) s.arrows = s.arrows.filter(a => a.far < range);
  }

  function reachable(s, level) {
    if (s.ladder >= 0 || !s.onGround) return -1;
    return level.pickups.findIndex((p, i) => !s.taken[i] && p.f === s.floor && Math.abs(p.x - s.x - W / 2) < REACH);
  }

  function fight(s, level, input) {
    if (input.swap && !s.attack && s.owned.length > 1) {
      s.weapon = s.owned[(s.owned.indexOf(s.weapon) + 1) % s.owned.length];
      s.events.push("swap");
    }
    if (input.act) {
      const i = reachable(s, level);
      if (i >= 0) {
        s.taken[i] = true;
        s.weapon = level.pickups[i].type;
        if (!s.owned.includes(s.weapon)) s.owned.push(s.weapon);
        s.events.push("pickup");
      } else if (s.weapon && s.cooldown <= 0 && s.ladder < 0) {
        s.attack = { type: s.weapon, t: 0, hit: [] };
        s.cooldown = WEAPONS[s.weapon].every;
        s.events.push(s.weapon);
      }
    }
    const a = s.attack;
    if (!a) return;
    const w = WEAPONS[a.type], before = a.t;
    a.t += STEP;
    if (s.ladder >= 0 || a.t > w.life) { s.attack = null; return; }
    if (a.type === "bow") {
      if (before < w.from && a.t >= w.from) shoot(s, level);
      return;
    }
    if (a.t < w.from || a.t > w.to) return;
    // 從身體中間開始算，貼身的敵人也打得到。
    const box = { x: s.facing > 0 ? s.x + W / 2 : s.x + W / 2 - W / 2 - w.reach, y: s.y - 24, w: W / 2 + w.reach, h: H + 24 };
    level.enemies.forEach((e, i) => {
      if (s.hp[i] <= 0 || e.f !== s.floor || a.hit.includes(i) || !hit(box, enemyBox(e, s.t))) return;
      a.hit.push(i);
      strike(s, i, a.type);
    });
    if (a.type === "axe") level.cracks.forEach((b, i) => {
      if (s.broken[i] || b.f !== s.floor || !hit(box, b)) return;
      s.broken[i] = true;
      s.events.push(["crack", i]);
    });
  }

  // input：dx、dy 為 -1/0/1；jump、act、dash、swap、turn 只在按下的那一刻為 true；hold 為空白鍵是否按著。
  function tick(s, level, input) {
    if (s.won) return;
    s.t += STEP;
    s.safe = Math.max(0, s.safe - STEP);
    s.cooldown = Math.max(0, s.cooldown - STEP);
    s.dashWait = Math.max(0, s.dashWait - STEP);
    moveArrows(s, level);
    if (s.dead > 0) {
      s.dead -= STEP;
      if (s.dead <= 0) respawn(s, level);
      return;
    }
    const { dx, dy } = input;
    s.buffer = input.jump ? BUFFER : Math.max(0, s.buffer - STEP);
    if (!dy) s.detached = false;
    if (s.mover >= 0) {
      const m = level.movers[s.mover];
      shiftX(s, level, moverX(m, s.t) - moverX(m, s.t - STEP));
    }

    fight(s, level, input);
    if (input.dash && level.dash && s.dashWait <= 0 && s.ladder < 0 && (s.onGround || s.airDash)) {
      if (dx) s.facing = dx;
      s.dash = DASH_TIME;
      s.dashWait = DASH_WAIT;
      s.airDash = s.rising = false;
      s.events.push("dash");
    }

    if (s.ladder >= 0 && (input.jump || (input.turn && dx))) {
      s.detached = Boolean(dy);
      s.vy = 0;
      s.ladder = -1;
      move(s, level, dx, input.jump ? 1 : 0);
    } else {
      const feet = s.y + H, center = s.x + W / 2;
      if (s.ladder < 0 && dy && !s.detached && !input.jump) {
        s.ladder = level.ladders.findIndex(l => center >= l.x && center <= l.x + l.w &&
          (dy < 0 ? feet > l.top && feet <= l.bottom : feet >= l.top && feet < l.bottom));
      }
      if (s.ladder >= 0) {
        const l = level.ladders[s.ladder];
        s.x = l.x + (l.w - W) / 2;
        s.vx = 0;
        s.vy = dy * CLIMB;
        s.onGround = s.rising = false;
        s.mover = -1;
        s.floor = l.low;
        s.airDash = s.airJump = true;
        s.dash = 0;
        s.y += s.vy * STEP;
        if (s.y + H <= l.top || s.y + H >= l.bottom) {
          s.floor = s.y + H <= l.top ? l.high : l.low;
          s.y = level.floors[s.floor].y - H;
          s.vy = 0;
          s.onGround = true;
          s.ladder = -1;
        }
      } else {
        if (s.rising && !input.hold) {
          s.vy = Math.max(s.vy, -SHORT_JUMP);
          s.rising = false;
        }
        const first = s.buffer > 0 && (s.onGround || s.coyote > 0);
        const second = !first && input.jump && level.double && s.airJump && !s.onGround;
        move(s, level, dx, first ? 1 : second ? 2 : 0);
      }
    }

    if (s.ladder < 0 && s.y + H > level.floors[s.floor].y + 30) return die(s, "fall");
    if (s.safe <= 0 && dangerous(s, level)) return die(s, "hurt");
    if (s.floor === level.flag.f && !locked(s, level) && hit({ x: s.x, y: s.y, w: W, h: H }, level.flag)) {
      s.won = true;
      s.vx = s.vy = 0;
      s.events.push("win");
    }
  }

  // 魔王還活著時終點不開放。
  function locked(s, level) { return level.boss >= 0 && s.hp[level.boss] > 0; }

  function medal(level, time) {
    return time <= level.medals[0] ? "gold" : time <= level.medals[1] ? "silver" : "bronze";
  }

  return { STEP, W, H, WEAPONS, DASH_TIME, DASH_WAIT, BALL, locked, reachable, fireballs, CRUMBLE_HOLD, CRUMBLE_BACK, build, create, clone, tick, medal, moverX,
    enemyBox, boulderBoxes, jetPhase, dropBox, crumbleSolid };
})();
if (typeof module !== "undefined") module.exports = Core;
