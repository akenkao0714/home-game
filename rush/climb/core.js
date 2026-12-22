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
  const COOLDOWN = 2, WAVE_SPEED = 640, WAVE_RANGE = 440;
  const JET_WARN = 0.45, DROP_WARN = 0.55, DROP_G = 1500;
  const CRUMBLE_HOLD = 0.45, CRUMBLE_BACK = 2.4;
  const ENEMIES = {
    slime: { w: 32, h: 24, hp: 1 },
    spiny: { w: 36, h: 22, hp: 1 },
    bat: { w: 34, h: 24, hp: 1, fly: 44 },
    golem: { w: 44, h: 114, hp: 2 },
    boss: { w: 64, h: 124, hp: 3 }
  };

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
      skill: Boolean(raw.enemies), floors, platforms,
      walls: list("walls", ([x, y, w, h]) => ({ x: X(x, w), y, w, h })),
      ladders: list("ladders", ([x, from, to]) => {
        const low = floors[from].y > floors[to].y ? from : to, high = low === from ? to : from;
        return { x: X(x, 40), w: 40, top: floors[high].y, bottom: floors[low].y, low, high };
      }),
      rocks: list("rocks", ([x, f]) => ({ x: X(x, 40), y: floors[f].y - 36, w: 40, h: 36, f })),
      spikes: list("spikes", ([x, w, f]) => ({ x: X(x, w), y: floors[f].y - 16, w, h: 16 })),
      hangs: list("hangs", ([x, w, f]) => {
        const top = ceiling(floors[f]);
        return { x: X(x, w), y: top, w, h: floors[f].y - 118 - top };
      }),
      movers: list("movers", ([a, b, w, f, period, phase = 0]) => {
        const [x1, x2] = range(a, b);
        return { x1, x2, w, h: 12, y: floors[f].y, f, period, phase };
      }),
      crumbles: list("crumbles", ([x, w, f]) => ({ x: X(x, w), y: floors[f].y, w, h: 12, f })),
      boulders: list("boulders", ([from, to, f, speed, every, offset = 0]) =>
        ({ from: X(from), to: X(to), f, y: floors[f].y, speed, every, offset })),
      jets: list("jets", ([x, f, on, off, offset = 0]) =>
        ({ x: X(x), y: floors[f].y, on, off, offset })),
      drops: list("drops", ([x, f, every, offset = 0]) =>
        ({ x: X(x), y: floors[f].y, top: ceiling(floors[f]), every, offset })),
      enemies: list("enemies", ([type, a, b, f, speed, offset = 0]) => {
        const [x1, x2] = range(a, b);
        return { type, x1, x2, y: floors[f].y, speed, offset, ...ENEMIES[type] };
      }),
      start: { x: floors[0].cp, y: floors[0].y - H },
      flag: { x: X(raw.flag, 6), y: last.y - 70, w: 6, h: 70 }
    };
    level.solids = [...level.rocks, ...level.walls];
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
      dead: 0, safe: 0, cooldown: 0, waves: [], hp: level.enemies.map(e => e.hp),
      crumbled: level.crumbles.map(() => -1), deaths: 0, won: false, events: [] };
  }

  function clone(s) {
    return { ...s, waves: s.waves.map(w => ({ ...w, hit: [...w.hit] })), hp: [...s.hp],
      crumbled: [...s.crumbled], events: [] };
  }

  const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const overX = (s, b) => s.x < b.x + b.w && s.x + W > b.x;

  function shiftX(s, level, dx) {
    s.x += dx;
    let blocked = false;
    for (const b of level.solids) {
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
    s.vx = SPEED * dx;
    if (dx) s.facing = dx;
    if (dx && shiftX(s, level, s.vx * STEP)) s.vx = 0;

    if (takeoff) {
      s.vy = -JUMP;
      s.rising = true;
      s.buffer = s.coyote = 0;
      s.events.push("jump");
    }
    const before = s.y, wasGround = s.onGround, speed = s.vy;
    s.onGround = false;
    s.mover = -1;
    s.y += s.vy * STEP + GRAVITY / 2 * STEP * STEP;
    s.vy += GRAVITY * STEP;
    if (s.vy >= 0) {
      s.rising = false;
      const land = (b, floor) => {
        if (s.onGround || !overX(s, b) || before + H > b.y || s.y + H < b.y) return false;
        s.y = b.y - H;
        s.vy = 0;
        s.onGround = true;
        if (floor !== undefined) s.floor = floor;
        return true;
      };
      for (const b of level.platforms) land(b, b.f);
      for (const b of level.solids) land(b, b.f);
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
      for (const b of level.solids) {
        if (overX(s, b) && before >= b.y + b.h && s.y <= b.y + b.h) {
          s.y = b.y + b.h;
          s.vy = 0;
        }
      }
    }
    s.coyote = s.onGround ? COYOTE : Math.max(0, s.coyote - STEP);
  }

  function die(s, cause) {
    s.dead = DEAD;
    s.deaths++;
    s.ladder = s.mover = -1;
    s.vx = s.vy = 0;
    s.buffer = 0;
    s.events.push(cause === "fall" ? "fall" : "hurt");
  }

  function respawn(s, level) {
    const f = level.floors[s.floor];
    Object.assign(s, { x: f.cp, y: f.y - H, vx: 0, vy: 0, onGround: true, facing: f.dir, dead: 0,
      safe: SAFE, rising: false, detached: false, coyote: COYOTE });
    s.events.push("respawn");
  }

  function dangerous(s, level) {
    const me = { x: s.x + 5, y: s.y + 6, w: W - 10, h: H - 8 };
    return level.spikes.some(b => hit(me, { x: b.x + 2, y: b.y + 4, w: b.w - 4, h: b.h })) ||
      level.hangs.some(b => hit(me, { x: b.x + 2, y: b.y, w: b.w - 4, h: b.h - 2 })) ||
      level.jets.some(j => jetPhase(j, s.t) === "on" && hit(me, { x: j.x - 9, y: j.y - 92, w: 18, h: 92 })) ||
      level.drops.some(d => { const b = dropBox(d, s.t); return b.falling && !b.gone && hit(me, b); }) ||
      level.boulders.some(b => boulderBoxes(b, s.t).some(o => hit(me, { x: o.x + 4, y: o.y + 4, w: 24, h: 28 }))) ||
      level.enemies.some((e, i) => {
        if (s.hp[i] <= 0) return false;
        const b = enemyBox(e, s.t);
        return hit(me, { x: b.x + 3, y: b.y + 3, w: b.w - 6, h: b.h - 3 });
      });
  }

  function moveWaves(s, level) {
    for (const w of s.waves) {
      w.x += w.dir * WAVE_SPEED * STEP;
      w.far += WAVE_SPEED * STEP;
      const box = { x: w.x - 24, y: w.y - 34, w: 48, h: H + 34 };
      if (level.walls.some(b => hit(box, b))) w.far = Infinity;
      level.enemies.forEach((e, i) => {
        if (s.hp[i] <= 0 || w.hit.includes(i) || !hit(box, enemyBox(e, s.t))) return;
        w.hit.push(i);
        s.hp[i]--;
        s.events.push(["enemy", i, s.hp[i]]);
      });
    }
    s.waves = s.waves.filter(w => w.far < WAVE_RANGE);
  }

  // input：dx、dy 為 -1/0/1；jump、skill、turn 只在按下的那一刻為 true；hold 為空白鍵是否按著。
  function tick(s, level, input) {
    if (s.won) return;
    s.t += STEP;
    s.safe = Math.max(0, s.safe - STEP);
    s.cooldown = Math.max(0, s.cooldown - STEP);
    moveWaves(s, level);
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

    if (input.skill && level.skill && s.cooldown <= 0 && s.ladder < 0) {
      s.cooldown = COOLDOWN;
      s.waves.push({ x: s.x + W / 2 + s.facing * 20, y: s.y, dir: s.facing, far: 0, hit: [] });
      s.events.push("skill");
    }

    if (s.ladder >= 0 && (input.jump || (input.turn && dx))) {
      s.detached = Boolean(dy);
      s.vy = 0;
      s.ladder = -1;
      move(s, level, dx, input.jump);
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
        move(s, level, dx, s.buffer > 0 && (s.onGround || s.coyote > 0));
      }
    }

    if (s.ladder < 0 && s.y + H > level.floors[s.floor].y + 30) return die(s, "fall");
    if (s.safe <= 0 && dangerous(s, level)) return die(s, "hurt");
    if (hit({ x: s.x, y: s.y, w: W, h: H }, level.flag)) {
      s.won = true;
      s.vx = s.vy = 0;
      s.events.push("win");
    }
  }

  function medal(level, time) {
    return time <= level.medals[0] ? "gold" : time <= level.medals[1] ? "silver" : "bronze";
  }

  return { STEP, W, H, COOLDOWN, CRUMBLE_HOLD, CRUMBLE_BACK, build, create, clone, tick, medal, moverX,
    enemyBox, boulderBoxes, jetPhase, dropBox, crumbleSolid };
})();
if (typeof module !== "undefined") module.exports = Core;
