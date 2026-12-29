// 遊戲規則：不碰畫面與聲音，因此瀏覽器和 Node 測試共用同一份。
// 機關的位置全部由關卡時間算出，所以每次重玩的節奏都相同。
const Core = (() => {
  "use strict";

  const STEP = 1 / 120, W = 28, H = 40, WIDTH = 960;
  const SPEED = 200, CLIMB = 140, GRAVITY = 1600, JUMP = 560;
  const SHORT_JUMP = 330;      // 放開跳躍鍵後，上升速度最多剩這麼多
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
    golem: { w: 44, h: 114, hp: 2, moves: ["slam"] },
    knight: { w: 40, h: 64, hp: 2, shield: true, moves: ["thrust"] },
    // 鐵球兵：站著不動，甩動的鐵球打得很遠，要站在範圍外用弓箭射。
    flail: { w: 44, h: 64, hp: 2, moves: ["spin"] },
    // boss：打倒就過關，會一直面向玩家；slow 為出招間隔的倍數。
    magma: { w: 72, h: 100, hp: 12, boss: true, slow: 1.1, moves: ["slam", "dive", "fireball", "meteor"] },
    star: { w: 72, h: 100, hp: 14, boss: true, slow: 1, moves: ["breath", "sky", "fireball", "dive", "meteor"] },
    dragon: { w: 108, h: 100, hp: 20, boss: true, slow: 0.9, moves: ["fireball", "dive", "breath", "sky", "slam", "meteor"] },
    // 練習關的對手（tame）：不會傷人，碰到也沒事。木頭人連挨幾下才會暴氣逃跑；光球老師打不到，躲過它的光波就算一次。
    dummy: { w: 44, h: 60, hp: 24, boss: true, tame: true, moves: [] },
    orb: { w: 48, h: 48, hp: 5, boss: true, tame: true, fly: 0, moves: [] }
  };
  // 敵人的招式：near 為發動距離，windup 為蓄力，end 為收招，wait 為下次出招前的間隔（秒）。
  const MOVES = {
    slam: { near: 170, windup: 0.75, end: 1.15, wait: 2 },               // 震波往兩側，跳過
    thrust: { near: 115, windup: 0.65, stop: 0.85, end: 1.2, wait: 1.6, reach: 58 }, // 突刺，後退
    spin: { near: 420, windup: 0.9, stop: 3.9, end: 3.9, wait: 0, reach: 130 },     // 甩鐵球，開始後不會停，左右兩側都打得到；弓箭射程約 220，比它遠
    fireball: { near: 1000, windup: 0.6, end: 1.1, wait: 1 },              // 貼地火球，跳過
    breath: { near: 1000, windup: 1.3, stop: 2, end: 2.2, wait: 1, reach: 170 },    // 吐息，退開或繞到背後
    meteor: { near: 1000, windup: 0.6, end: 1.1, wait: 1.4 },              // 隕石，避開地上的標記
    // 以下只有 BOSS 會用。up、lock、fall、land：飛出畫面、鎖定落點、開始俯衝、落地的時間。
    dive: { near: 1000, windup: 0.5, up: 0.85, lock: 1.45, fall: 1.95, land: 2.13, end: 3, wait: 0.9 }, // 飛天俯衝，離開紅色落點再跳過震波
    sky: { near: 1000, windup: 0.6, up: 1.1, fall: 3.5, end: 4, wait: 1 }, // 飛到空中橫越場地，一路往下丟隕石
    ult: { windup: 1.6, stop: 11.6, end: 12.4, wait: 1.6 },               // 大絕招：升到畫面中央，攻擊全地圖約 10 秒
    cast: { windup: 1, end: 1.3, wait: 0.6 },                              // 光球老師放出高光波，要二段跳
    burst: { windup: 0, blow: 0.4, end: 0.8 },                             // 木頭人暴氣：把玩家推開，接著跳走
    evade: { windup: 0, end: 0.5, wait: 0.35 }                             // 連續挨打後跳開，途中打不到也不傷人
  };
  // 血量低於 30% 進入狂暴：先停頓吼叫，之後蓄力、走路和出招間隔都變快，火球與震波多一發，隕石多兩顆。
  const RAGE = { below: 0.3, roar: 0.9, windup: 1.3, walk: 1.8, wait: 0.4, again: 0.45 };
  // 大絕招：血量降到 at 的每個比例時各使用一次，期間打不到 BOSS，只能閃躲。
  //   熔岩怪：地面輪流噴發，每 beat 秒一次，先標示 warn 秒；只有 safe 格是安全的，每次移動 steps 格。
  //   星星怪：貼地光波從一側掃過全場，一波接一波，要跳過。
  //   巨龍：整片火海，只有會移動的安全區沒有火，還要跳過火波；tall 列出的那幾道特別高，要二段跳才過得去。dragon 是火波抵達安全區中央的時間，
  //     發射時間由此倒推，所以間隔固定，不會兩道同時到。
  const ULT = { at: [0.6, 0.2], time: 10, high: 250, cell: 60, safe: 3, beat: 1.65, warn: 1.2, burn: 0.4, steps: [0, 2, 3, -2, -3, 2],
    zone: 160, drift: 105, star: [0, 1.1, 2.2, 4.9, 6, 7.1], dragon: [4, 6.4, 8.8], tall: [1], height: 106, rush: 420, speed: 330 };
  // 第二次（狂暴中）更難：噴發更快更多波、光波更快更多道、安全區移動更快且火波更多。
  const FURY = { ...ULT, beat: 1.25, warn: 0.9, burn: 0.3, steps: [0, 2, -3, 2, 3, -2, -3, 2], drift: 140,
    star: [0, 0.9, 1.8, 2.7, 5.1, 6, 6.9, 7.8], dragon: [3.2, 4.8, 6.4, 8, 9.6], tall: [1, 3, 4], speed: 400 };
  const ultimate = foe => foe.ult > 1 ? FURY : ULT;
  // BOSS 的行動：和玩家保持距離，連挨 combo 下就跳開。edge 為飛行與落地離畫面邊緣的最小距離，留給玩家躲。
  const BOSS = { walk: 70, close: 100, far: 230, combo: 3, edge: 110, high: 230, away: 520, hop: 150, drop: 110 };
  // 練習關：木頭人平常用 jog 的速度來回跑，挨打時頓一下（stun 秒）；每次挨打 hits 下就暴氣，用 run 的速度逃跑 time 秒；光球漂浮的高度、移動速度與光波速度。
  const TAME = { hits: [3, 4, 5], jog: 95, stun: 0.25, run: 165, time: 2.4, lift: 190, glide: 520, wave: 280 };
  // BOSS 關玩家有 5 格血：被打到扣一格、往後彈開並短暫無敵，扣完就整關重來。
  const LIFE = 5, KNOCK = { time: 0.18, speed: 330, hop: 260 };
  // 打倒 BOSS 後，寶物從天而降，碰到就過關；沒有寶物時，倒下的動畫播完就過關。
  const PRIZE = { speed: 170, rest: 34, size: 44, end: 1.3 };
  const SHOCK = { speed: 380, range: 150 }, BALL = { speed: 260, range: 620 }, METEOR = { warn: 0.85, fall: 0.3 };
  const ARROW = { gravity: 900, stay: 0.5 };
  // every：出手間隔；from、to：有效的時間；reach：攻擊距離。弓箭在 from 時射出。
  const WEAPONS = {
    sword: { name: "長劍", damage: 1, every: 0.32, from: 0.04, to: 0.16, reach: 46, life: 0.22 },
    bow: { name: "弓箭", damage: 1, every: 0.6, from: 0.12, to: 0.12, life: 0.3, speed: 640, range: 220 },
    axe: { name: "戰斧", damage: 2, every: 0.7, from: 0.18, to: 0.32, reach: 54, life: 0.44 }
  };
  // 依關卡自動配備，任選關卡也能通過；取得的那一關要自己拿。索引從 0 起算。
  const GEAR = [["sword", 3], ["bow", 7], ["axe", 12]], DASH_FROM = 5, DOUBLE_FROM = 10;

  function build(raw, index) {
    if (raw.no) index = raw.no - 1; // 裝備與技能依關卡編號決定，BOSS 關與前一關相同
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
      no: index + 1, code: raw.code, arena: Boolean(raw.arena), practice: Boolean(raw.practice), name: raw.name, theme: raw.theme, tip: raw.tip, medals: raw.medals,
      dash: index >= DASH_FROM, double: index >= DOUBLE_FROM,
      gear: GEAR.filter(([, from]) => index >= from).map(([name]) => name),
      grants: !raw.arena || raw.practice ? null : index === DASH_FROM - 1 ? "dash" : index === DOUBLE_FROM - 1 ? "double" : null,
      floors, platforms,
      walls: list("walls", ([x, y, w, h]) => ({ x: X(x, w), y, w, h })),
      ladders: list("ladders", ([x, from, to]) => {
        const low = floors[from].y > floors[to].y ? from : to, high = low === from ? to : from;
        return { x: X(x, 40), w: 40, top: floors[high].y, bottom: floors[low].y, low, high };
      }),
      rocks: list("rocks", ([x, f]) => ({ x: X(x, 40), y: floors[f].y - 36, w: 40, h: 36, f })),
      spikes: list("spikes", ([x, w, f]) => ({ x: X(x, w), y: floors[f].y - 16, w, h: 16, f })),
      hangs: list("hangs", ([x, w, f, clear = 118]) => {
        const top = ceiling(floors[f]);
        return { x: X(x, w), y: top, w, h: floors[f].y - clear - top, f };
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
      flag: raw.arena ? null : { x: X(raw.flag, 6), y: last.y - 70, w: 6, h: 70, f: floors.length - 1 } // BOSS 關沒有旗子
    };
    level.solidsBy = floors.map((_, f) => [...level.rocks, ...level.walls, ...level.blocks].filter(b => b.f === undefined || b.f === f));
    level.boss = level.enemies.findIndex(e => e.boss);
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

  // 敵人目前的位置；出招時會停下腳步並面向玩家。
  function foeBox(s, level, i) {
    const e = level.enemies[i], foe = s.foes[i], b = enemyBox(e, foe.clock);
    if (e.boss) Object.assign(b, { x: foe.x, y: e.y - e.h - foe.lift }); // BOSS 自己決定位置，不照固定路線巡邏
    if (foe.act || e.boss) b.dir = foe.dir;
    return b;
  }
  // 突刺與吐息的攻擊範圍，沒有作用時為 null。
  function reachBox(s, level, i) {
    const { act, t, dir } = s.foes[i], m = MOVES[act];
    if (!m || !m.reach || t < m.windup || t > m.stop) return null;
    const b = foeBox(s, level, i);
    if (act === "spin") return { x: b.x - m.reach, y: b.y + b.h - 56, w: b.w + 2 * m.reach, h: 56 };
    const h = act === "breath" ? 44 : 20;
    return { x: dir > 0 ? b.x + b.w : b.x - m.reach, y: b.y + b.h - (act === "breath" ? h : 36), w: m.reach, h };
  }
  function shotBox(o) {
    if (o.type === "meteor") return { x: o.x - 14, y: o.y - 28 - 260 * Math.max(0, 1 - (o.t - METEOR.warn) / METEOR.fall), w: 28, h: 28 };
    if (o.type === "wave") { const h = o.tall ? ULT.height : 30; return { x: o.x - 13, y: o.y - h, w: 26, h }; }
    const size = o.type === "shock" ? 24 : 26;
    return { x: o.x - size / 2, y: o.y - size, w: size, h: size };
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
      ladder: -1, floor: 0, mover: -1, buffer: 0, coyote: 0, rising: false, detached: false, mount: false, walk: 0, over: 0, prizeX: 0, life: level.arena && !level.practice ? LIFE : 0, lost: false, knock: 0, push: 0,
      dead: 0, safe: 0, cooldown: 0, attack: null, arrows: [], owned: [...level.gear], weapon: level.gear[0] || null,
      dash: 0, dashWait: 0, airDash: true, airJump: true,
      hp: level.enemies.map(e => e.hp), shots: [],
      foes: level.enemies.map(e => ({ clock: 0, dir: -1, act: null, t: 0, wait: e.boss && e.type !== "dummy" ? 1 : 0, next: 0,
        x: (e.x1 + e.x2 - e.w) / 2, lift: 0, combo: 0, from: 0, to: 0, aim: 0, stun: 0, ult: 0, dance: false })), shield: level.enemies.map(e => Boolean(e.shield)),
      broken: level.cracks.map(() => false), taken: level.pickups.map(() => false),
      crumbled: level.crumbles.map(() => -1), deaths: 0, won: false, events: [] };
  }

  function clone(s) {
    return { ...s, attack: s.attack && { ...s.attack, hit: [...s.attack.hit] }, arrows: s.arrows.map(a => ({ ...a })),
      foes: s.foes.map(f => ({ ...f })), shots: s.shots.map(o => ({ ...o })),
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
    s.walk = dx; // 被石頭或牆擋住時速度是 0，仍要有走路動作
    if (s.knock > 0) { // 被打到往後彈開，這段時間不能走動
      s.knock -= STEP;
      shiftX(s, level, s.push * KNOCK.speed * STEP);
    } else if (dx && shiftX(s, level, s.vx * STEP)) s.vx = 0;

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
    if (s.dash <= 0) { // 衝刺時高度完全不變，才能直接衝過坑洞落到對面
      s.y += s.vy * STEP + GRAVITY / 2 * STEP * STEP;
      s.vy += GRAVITY * STEP;
    }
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

  // BOSS 關被打到：還有血就留在原地附近繼續打。
  function wound(s, level) {
    if (level.practice) { // 練習關不扣血，只彈開；這道光波不算躲過
      const wave = s.shots.find(o => !o.hit && !o.done);
      s.shots.forEach(o => { o.hit = true; });
      s.deaths++;
      s.safe = SAFE;
      knock(s, wave ? wave.dir < 0 : s.facing > 0);
      s.events.push("hurt");
      return;
    }
    s.life--;
    if (s.life <= 0) {
      s.lost = true;
      s.shots = [];
      die(s, "hurt");
      s.events.push("lose");
      return;
    }
    // 大絕招時往安全的方向彈開，其他時候遠離 BOSS。
    const b = foeBox(s, level, level.boss), zone = blaze(s, level), left = zone ? s.x + W / 2 > zone.x + zone.w / 2 : s.x + W / 2 < b.x + b.w / 2;
    s.deaths++;
    s.safe = SAFE;
    knock(s, left);
    s.events.push("hurt");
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

  // 只有玩家回到該層起點；敵人的動作與場上的攻擊照常進行，不中斷。
  function respawn(s, level) {
    const f = level.floors[s.floor];
    Object.assign(s, { x: f.cp, y: f.y - H, vx: 0, vy: 0, onGround: true, facing: f.dir, dead: 0,
      safe: SAFE, rising: false, detached: false, coyote: COYOTE,
      dashWait: 0, airDash: true, airJump: true });
    s.events.push("respawn");
  }

  function knock(s, left) {
    s.knock = KNOCK.time;
    s.push = left ? -1 : 1;
    s.vy = -KNOCK.hop;
    s.dash = 0;
    s.rising = s.onGround = false;
  }

  function dangerous(s, level) {
    const zone = blaze(s, level), mid = s.x + W / 2;
    if (zone && zone.on && (mid < zone.x - 6 || mid > zone.x + zone.w + 6)) return true;
    const me = { x: s.x + 5, y: s.y + 6, w: W - 10, h: H - 8 };
    // 只算同一層的危險；爬樓梯時也算目的地那一層。
    const high = s.ladder >= 0 ? level.ladders[s.ladder].high : -1, near = b => b.f === s.floor || b.f === high;
    return level.spikes.some(b => near(b) && hit(me, { x: b.x + 2, y: b.y + 4, w: b.w - 4, h: b.h })) ||
      level.hangs.some(b => near(b) && hit(me, { x: b.x + 2, y: b.y, w: b.w - 4, h: b.h - 2 })) ||
      level.jets.some(j => near(j) && jetPhase(j, s.t) === "on" && hit(me, { x: j.x - 9, y: j.y - 92, w: 18, h: 92 })) ||
      level.drops.some(d => { if (!near(d)) return false; const b = dropBox(d, s.t); return b.falling && !b.gone && hit(me, b); }) ||
      level.boulders.some(b => near(b) && boulderBoxes(b, s.t).some(o => hit(me, { x: o.x + 4, y: o.y + 4, w: 24, h: 28 }))) ||
      level.enemies.some((e, i) => {
        if (s.hp[i] <= 0 || e.tame || !near(e)) return false;
        if (s.foes[i].act === "evade" || s.foes[i].act === "ult") return false;
        const b = foeBox(s, level, i), reach = reachBox(s, level, i);
        return hit(me, { x: b.x + 3, y: b.y + 3, w: b.w - 6, h: b.h - 3 }) || Boolean(reach && hit(me, reach));
      }) ||
      s.shots.some(o => {
        if (!near(o) || (o.type === "meteor" && (o.t < METEOR.warn || o.t > METEOR.warn + METEOR.fall))) return false;
        const b = shotBox(o);
        return hit(me, { x: b.x + 4, y: b.y + 4, w: b.w - 8, h: b.h - 4 });
      });
  }

  const raging = (s, level, i) => Boolean(level.enemies[i].boss) && !level.enemies[i].tame && s.hp[i] > 0 && s.hp[i] < level.enemies[i].hp * RAGE.below;
  // 從天而降的寶物，還沒出現時為 null。
  function prizeBox(s, level) {
    if (!level.grants || s.over <= 0) return null;
    const y = Math.min(level.floors[0].y - PRIZE.rest, -30 + PRIZE.speed * s.over), half = PRIZE.size / 2;
    return { x: s.prizeX - half, y: y - half, w: PRIZE.size, h: PRIZE.size };
  }

  // BOSS 沒出招時：太近就後退，太遠就靠近，一直面向玩家。
  const inside = (e, x) => Math.max(BOSS.edge, Math.min(WIDTH - BOSS.edge - e.w, x));
  function walk(e, foe, away, rage) {
    if (Math.abs(away) > 30) foe.dir = Math.sign(away);
    const gap = Math.abs(away) - e.w / 2, step = BOSS.walk * (rage ? RAGE.walk : 1) * STEP;
    const want = foe.x < e.x1 ? 1 : foe.x > e.x2 - e.w ? -1 : gap < BOSS.close ? -foe.dir : gap > BOSS.far ? foe.dir : 0;
    const x = foe.x + want * step;
    if (want && (x >= e.x1 || want > 0) && (x <= e.x2 - e.w || want < 0)) foe.x = x;
  }
  // 飛天俯衝：飛出畫面後，落點跟著玩家移動，鎖定後停住，再直衝下來。
  function dive(s, e, foe, m, impact, at) {
    const { t } = foe;
    if (t < m.windup) return;
    if (t < m.fall) foe.lift = BOSS.away * Math.min(1, (t - m.windup) / (m.up - m.windup)) ** 2;
    else foe.lift = BOSS.away * Math.max(0, 1 - (t - m.fall) / (m.land - m.fall));
    if (t >= m.up && t < m.lock) foe.x = inside(e, s.x + W / 2 - e.w / 2);
    if (at(m.land)) impact();
  }
  // 空中轟炸：升空後橫越到對面，每隔一段距離丟下一顆，其中一顆對準起飛時玩家的位置。
  function sky(s, e, foe, m, rage) {
    const { t } = foe, before = foe.x;
    if (t < m.windup) return;
    if (foe.to === foe.from) foe.to = inside(e, foe.from + e.w / 2 < WIDTH / 2 ? WIDTH : 0);
    const ease = p => p * p * (3 - 2 * p), part = (a, b) => ease(Math.max(0, Math.min(1, (t - a) / (b - a))));
    foe.lift = BOSS.high * (part(m.windup, m.up) - part(m.fall, m.end));
    const p = Math.max(0, Math.min(1, (t - m.up) / (m.fall - m.up)));
    foe.x = foe.from + (foe.to - foe.from) * p;
    foe.dir = Math.sign(foe.to - foe.from);
    const gap = rage ? BOSS.drop * 0.8 : BOSS.drop, n = x => Math.floor((x + e.w / 2 - foe.aim) / gap);
    if (n(before) !== n(foe.x)) {
      const x = foe.aim + Math.max(n(before), n(foe.x)) * gap;
      s.shots.push({ type: "meteor", x, y: e.y, f: e.f, t: METEOR.warn - 0.5 });
      s.events.push("drop");
    }
  }
  // 火海中安全區的中心：先往比較寬的那一側移動，碰到邊緣就折返。u 為大絕招開始後的秒數。
  function refuge(foe, plan, u) {
    const low = ULT.zone / 2 + 10, span = WIDTH - 2 * low, start = Math.max(0, Math.min(span, foe.aim - low));
    const at = ((start < span / 2 ? start : 2 * span - start) + plan.drift * Math.max(0, u)) % (2 * span);
    return low + (at < span ? at : 2 * span - at);
  }
  // 大絕招的動作：升到畫面中央，時間到再降落；光波在這裡發出。
  function unleash(s, level, i, m, at) {
    const e = level.enemies[i], foe = s.foes[i], { t } = foe, plan = ultimate(foe);
    const part = (a, b) => { const p = Math.max(0, Math.min(1, (t - a) / (b - a))); return p * p * (3 - 2 * p); };
    if (at(m.stop)) foe.to = s.x + W / 2 < WIDTH / 2 ? e.x2 - e.w : e.x1; // 降落在離玩家較遠的一側，不會壓到人
    const middle = WIDTH / 2 - e.w / 2;
    foe.x = t < m.stop ? foe.from + (middle - foe.from) * part(0.3, 1.4) : middle + (foe.to - middle) * part(m.stop, m.end);
    foe.lift = ULT.high * (part(0.3, 1.4) - part(m.stop, m.end));
    foe.dir = s.x + W / 2 < WIDTH / 2 ? -1 : 1;
    const wave = (dir, tall = false) => { s.shots.push({ type: "wave", look: e.type, x: dir > 0 ? -20 : WIDTH + 20, y: e.y, f: e.f, dir, far: 0, tall, speed: e.type === "star" ? plan.speed : ULT.rush }); s.events.push("wave"); };
    if (e.type === "star") plan.star.forEach((v, n) => { if (at(m.windup + v)) wave((foe.aim < WIDTH / 2 ? -1 : 1) * (n < plan.star.length / 2 ? 1 : -1)); });
    if (e.type === "dragon") {
      plan.dragon.forEach((v, n) => { // 從離安全區較遠的一側發射，留時間反應
        const x = refuge(foe, plan, v), dir = x < WIDTH / 2 ? -1 : 1, far = (dir > 0 ? x : WIDTH - x) + 20;
        if (at(m.windup + v - far / ULT.rush)) wave(dir, plan.tall.includes(n));
      });
      for (let v = 0; v < ULT.time; v++) if (at(m.windup + v)) s.events.push("burn");
    }
    if (e.type === "magma") for (let k = 0; k < plan.steps.length; k++) if (at(m.windup + k * plan.beat + plan.warn)) s.events.push("erupt");
  }
  // 大絕招的安全範圍：on 表示範圍外正在受攻擊，否則是預告，p 為預告進度。沒有範圍攻擊時為 null。
  function blaze(s, level) {
    const i = level.boss, foe = s.foes[i];
    if (i < 0 || foe.act !== "ult" || s.lost) return null;
    const { type } = level.enemies[i], u = foe.t - MOVES.ult.windup, plan = ultimate(foe), { steps } = plan;
    if (type === "magma") {
      const k = Math.floor(u / plan.beat), c = u - k * plan.beat, last = WIDTH / ULT.cell - ULT.safe;
      if (u < 0 || k >= steps.length || c > plan.warn + plan.burn) return null;
      let cell = Math.max(0, Math.min(last, Math.round(foe.aim / ULT.cell - ULT.safe / 2)));
      for (let n = 0; n <= k; n++) cell += cell + steps[n] < 0 || cell + steps[n] > last ? -steps[n] : steps[n];
      return { x: cell * ULT.cell, w: ULT.safe * ULT.cell, on: c >= plan.warn, p: Math.min(1, c / plan.warn) };
    }
    if (type === "dragon") {
      if (u < -1.2 || u > ULT.time) return null;
      return { x: refuge(foe, plan, u) - ULT.zone / 2, w: ULT.zone, on: u >= 0, p: Math.min(1, (u + 1.2) / 1.2) };
    }
    return null;
  }
  // 玩家輸了：BOSS 回到地面開心跳舞，直到整關重來。
  function dance(s, foe) {
    if (!foe.dance) Object.assign(foe, { dance: true, act: null, t: 0 });
    foe.lift = Math.max(0, foe.lift - 700 * STEP);
    if (foe.lift > 0) return;
    if (foe.t === 0) s.events.push("dance");
    foe.t += STEP;
    foe.dir = Math.floor(foe.t / 0.42) % 2 ? 1 : -1;
  }
  // 連續挨打就跳開：背後有空間往後跳，沒有就從玩家頭上越過去。
  function evade(s, e, foe) {
    const me = s.x + W / 2, side = Math.sign(foe.x + e.w / 2 - me) || 1, back = foe.x + side * 260;
    const to = inside(e, back) === back ? back : inside(e, side > 0 ? me - 170 - e.w : me + 170);
    Object.assign(foe, { act: "evade", t: 0, combo: 0, from: foe.x, to });
    s.events.push("evade");
  }

  // 木頭人：平常在場上跑來跑去，挨打幾下後暴氣（見 strike），往反方向逃跑一陣子，wait 為剩下的逃跑時間。
  function flee(s, e, foe, away) {
    if (foe.wait <= 0) {
      if (foe.stun > 0) { foe.stun -= STEP; return; }
      const x = inside(e, foe.x + foe.dir * TAME.jog * STEP);
      if (x === foe.x) foe.dir = -foe.dir; // 跑到底就折返
      foe.x = x;
      return;
    }
    foe.dir = Math.sign(away) || 1;
    foe.wait = Math.max(0, foe.wait - STEP);
    const x = inside(e, foe.x - foe.dir * TAME.run * STEP);
    if (x !== foe.x) foe.dir = -foe.dir;
    foe.x = x;
  }
  // 光球老師：飄到離玩家較遠的一側，放出一道高光波，等它走完再放下一道。
  function teach(s, e, foe, i, at) {
    const me = s.x + W / 2;
    foe.lift = TAME.lift + 8 * Math.sin(s.t * 3);
    foe.dir = me < foe.x + e.w / 2 ? -1 : 1;
    for (const o of s.shots) if (!o.hit && !o.done && (me - o.x) * o.dir < -30) {
      o.done = true;
      s.hp[i]--;
      s.events.push(s.hp[i] > 0 ? "dodge" : ["enemy", i, 0]);
      if (s.hp[i] <= 0) { s.shots = []; return; }
    }
    if (foe.act) {
      if (at(MOVES.cast.windup)) {
        s.shots.push({ type: "wave", look: "orb", x: foe.dir > 0 ? -20 : WIDTH + 20, y: e.y, f: e.f, dir: foe.dir, far: 0, tall: true, speed: TAME.wave });
      }
      return;
    }
    if (s.shots.length) { foe.to = 0; return; }
    if (!foe.to) foe.to = me < WIDTH / 2 ? WIDTH - 50 - e.w : 50;
    const step = TAME.glide * STEP, gap = foe.to - foe.x;
    foe.x += Math.max(-step, Math.min(step, gap));
    foe.wait = Math.max(0, foe.wait - STEP);
    if (Math.abs(gap) > step || foe.wait > 0) return;
    Object.assign(foe, { act: "cast", t: 0 });
    s.events.push("warn");
  }

  // 血量兩格以上的敵人：玩家在同一層且夠近就蓄力出招，其餘時間照常巡邏；BOSS 會主動走位。
  function moveFoes(s, level) {
    level.enemies.forEach((e, i) => {
      const foe = s.foes[i];
      if (s.hp[i] <= 0) return;
      if (s.lost && e.boss) return dance(s, foe);
      if (!e.moves) { foe.clock += STEP; return; }
      const b = foeBox(s, level, i), away = s.x + W / 2 - b.x - b.w / 2, rage = raging(s, level, i);
      const seen = e.f === s.floor && s.ladder < 0; // 玩家被打到或剛復活時也照常行動
      if (e.type === "orb" && !foe.act) return teach(s, e, foe, i);
      if (e.type === "dummy" && !foe.act) { foe.clock += STEP; return flee(s, e, foe, away); }
      if (!foe.act) {
        foe.clock += STEP;
        if (e.boss && seen) walk(e, foe, away, rage);
        if (seen) foe.wait = Math.max(0, foe.wait - STEP);
        if (!seen || foe.wait > 0) return;
        // 輪流出招；太遠打不到的先跳過，玩家背後沒有退路時不吐息。
        const room = away > 0 ? WIDTH - b.x - b.w : b.x;
        const usable = act => Math.abs(away) - b.w / 2 <= MOVES[act].near && (act !== "breath" || !level.arena || room >= MOVES.breath.reach + W + 40);
        const skip = e.moves.findIndex((_, k) => usable(e.moves[(foe.next + k) % e.moves.length]));
        if (skip < 0) return;
        Object.assign(foe, { act: e.moves[(foe.next + skip) % e.moves.length], t: 0, dir: Math.sign(away) || foe.dir, next: foe.next + skip + 1,
          from: foe.x, to: foe.x, aim: s.x + W / 2 });
        s.events.push("warn");
        return;
      }
      const m = MOVES[foe.act], before = foe.t, at = time => before < time && foe.t >= time;
      // 狂暴時蓄力和飛行都變快；俯衝鎖定落點之後不加快，留時間讓玩家躲。
      foe.t += STEP * (rage && (foe.t < (m.lock || m.windup) || foe.act === "sky") ? RAGE.windup : 1);
      const again = rage && at(m.windup + RAGE.again), front = foe.dir > 0 ? b.x + b.w : b.x;
      const shock = () => { for (const dir of [-1, 1]) s.shots.push({ type: "shock", x: foeBox(s, level, i).x + b.w / 2 + dir * b.w / 2, y: e.y, f: e.f, dir, far: 0 }); };
      if (at(m.windup) || (again && (foe.act === "slam" || foe.act === "fireball"))) {
        s.events.push(foe.act);
        if (foe.act === "slam") shock();
        if (foe.act === "fireball") s.shots.push({ type: "ball", x: front, y: e.y, f: e.f, dir: foe.dir, far: 0 });
        // 落點以玩家為中心散開，中間留有空隙；入口附近不會落下。
        if (foe.act === "meteor") (rage ? [0, -1, 1, -2, 2, -3, 3] : [0, -1, 1, -2, 2]).forEach((k, n) => {
          const x = s.x + W / 2 + k * 115;
          if (x > 120 && x < WIDTH - 20) s.shots.push({ type: "meteor", x, y: e.y, f: e.f, t: -n * 0.12 });
        });
      }
      if (foe.act === "spin" && foe.t >= m.end) { foe.t = m.windup; s.events.push("spin"); return; }
      if (foe.act === "cast") teach(s, e, foe, i, at);
      if (foe.act === "dive") dive(s, e, foe, m, () => { s.events.push("slam"); shock(); }, at);
      if (foe.act === "sky") sky(s, e, foe, m, rage);
      if (foe.act === "ult") unleash(s, level, i, m, at);
      if (foe.act === "burst") {
        if (at(m.blow) && Math.abs(away) < 150 && s.floor === e.f) knock(s, away < 0); // 只推開，不受傷
        if (foe.t >= m.end) evade(s, e, foe);
        return;
      }
      if (foe.act === "evade") {
        const p = Math.min(1, foe.t / m.end);
        foe.x = foe.from + (foe.to - foe.from) * p;
        foe.lift = 4 * BOSS.hop * p * (1 - p);
      }
      if (foe.t >= m.end) Object.assign(foe, { act: null, t: 0, lift: 0, wait: e.tame && foe.act === "evade" ? TAME.time : foe.act === "evade" ? m.wait : m.wait * (e.slow || 1) * (rage ? RAGE.wait : 1) });
    });
    for (const o of s.shots) {
      if (o.type === "meteor") { o.t += STEP; continue; }
      const { speed } = o.type === "shock" ? SHOCK : o.type === "wave" ? o : BALL;
      o.x += o.dir * speed * STEP;
      o.far += speed * STEP;
    }
    if (s.shots.length) s.shots = s.shots.filter(o => o.type === "wave" ? o.x > -40 && o.x < WIDTH + 40 : o.type === "meteor" ? o.t < METEOR.warn + METEOR.fall + 0.25 :
      o.far < (o.type === "shock" ? SHOCK : BALL).range && (o.type === "shock" || (o.x > 110 && o.x < WIDTH)));
  }

  // 盾牌只擋正面，而且只有戰斧能破；破盾的那一下不扣血。from 為攻擊來的方向，與敵人面向相同就是背後。
  function strike(s, level, i, weapon, from) {
    const e = level.enemies[i], foe = s.foes[i];
    if (e.boss && (foe.act === "evade" || foe.act === "burst" || foe.act === "ult" || foe.lift > 0)) return; // 跳開、暴氣、放大絕招或在空中時打不到
    if (s.shield[i] && from !== foeBox(s, level, i).dir) {
      if (weapon === "axe") s.shield[i] = false;
      s.events.push([weapon === "axe" ? "shield" : "block", i]);
      return;
    }
    const before = raging(s, level, i);
    s.hp[i] = Math.max(0, s.hp[i] - WEAPONS[weapon].damage);
    if (!before && raging(s, level, i)) {
      Object.assign(foe, { act: null, t: 0, combo: 0, wait: RAGE.roar });
      s.events.push("rage");
    } else if (e.tame) {
      foe.stun = TAME.stun;
      if (s.hp[i] > 0 && foe.wait <= 0 && ++foe.combo >= TAME.hits[foe.next % TAME.hits.length]) {
        Object.assign(foe, { act: "burst", t: 0, combo: 0, next: foe.next + 1 });
        s.events.push("burst");
      }
    } else if (e.boss && level.arena && s.hp[i] > 0 && s.hp[i] <= e.hp * ULT.at[foe.ult]) {
      Object.assign(foe, { act: "ult", ult: foe.ult + 1, t: 0, combo: 0, from: foe.x, aim: s.x + W / 2 });
      s.shots = [];
      s.events.push("ult");
    } else if (e.boss && s.hp[i] > 0 && ++foe.combo >= BOSS.combo) evade(s, e, foe);
    if (i === level.boss && s.hp[i] <= 0) { // 場上的火球與隕石一起消失，寶物落在玩家旁邊較寬的那一側
      s.shots = [];
      s.prizeX = s.x + W / 2 + (s.x < WIDTH / 2 ? 130 : -130);
    }
    s.events.push(["enemy", i, s.hp[i]]);
  }

  function shoot(s) {
    s.arrows.push({ x: s.x + W / 2 + s.facing * 16, y: s.y + 18, dir: s.facing, vx: WEAPONS.bow.speed, vy: -90, far: 0, f: s.floor, stuck: 0 });
  }

  // 箭先微微上揚再下墜，站著射剛好在射程附近落地；從高處射時，超過射程後減速落下。
  function moveArrows(s, level) {
    const { range } = WEAPONS.bow;
    for (const a of s.arrows) {
      if (a.stuck) { a.stuck += STEP; continue; }
      if (a.far > range) a.vx *= 1 - 12 * STEP;
      a.vy += ARROW.gravity * STEP;
      a.x += a.dir * a.vx * STEP;
      a.y += a.vy * STEP;
      a.far += a.vx * STEP;
      const box = { x: a.x - 8, y: a.y - 4, w: 16, h: 8 }, ground = level.floors[a.f].y;
      if (solids(s, level).some(b => hit(box, b))) { a.stuck = ARROW.stay; continue; }
      const i = level.enemies.findIndex((e, n) => s.hp[n] > 0 && e.f === a.f && hit(box, foeBox(s, level, n)));
      if (i >= 0) { strike(s, level, i, "bow", a.dir); a.stuck = ARROW.stay; continue; }
      // 落地後插在地上一下子，不再傷人；缺口上方則繼續往下掉。
      if (a.y >= ground - 2 && a.y < ground + 12 && level.platforms.some(p => p.f === a.f && a.x >= p.x && a.x <= p.x + p.w)) {
        a.y = ground - 2;
        a.stuck = STEP;
      } else if (a.y > ground + 60) a.stuck = ARROW.stay;
    }
    if (s.arrows.length) s.arrows = s.arrows.filter(a => a.stuck < ARROW.stay);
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
      if (before < w.from && a.t >= w.from) shoot(s);
      return;
    }
    if (a.t < w.from || a.t > w.to) return;
    // 從身體中間開始算，貼身的敵人也打得到。
    const box = { x: s.facing > 0 ? s.x + W / 2 : s.x + W / 2 - W / 2 - w.reach, y: s.y - 24, w: W / 2 + w.reach, h: H + 24 };
    level.enemies.forEach((e, i) => {
      if (s.hp[i] <= 0 || e.f !== s.floor || a.hit.includes(i) || !hit(box, foeBox(s, level, i))) return;
      a.hit.push(i);
      strike(s, level, i, a.type, Math.sign(foeBox(s, level, i).x + e.w / 2 - s.x - W / 2) || s.facing);
    });
    if (a.type === "axe") level.cracks.forEach((b, i) => {
      if (s.broken[i] || b.f !== s.floor || !hit(box, b)) return;
      s.broken[i] = true;
      s.events.push(["crack", i]);
    });
  }

  // input：dx、dy 為 -1/0/1；jump、act、dash、swap、turn 只在按下的那一刻為 true；hold 為跳躍鍵是否按著。
  function tick(s, level, input) {
    if (s.won) return;
    s.t += STEP;
    s.walk = 0;
    s.safe = Math.max(0, s.safe - STEP);
    s.cooldown = Math.max(0, s.cooldown - STEP);
    s.dashWait = Math.max(0, s.dashWait - STEP);
    moveFoes(s, level);
    moveArrows(s, level);
    if (s.dead > 0) {
      s.dead = Math.max(s.lost ? 1e-6 : 0, s.dead - STEP); // 血扣完就停在這裡，等整關重來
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
      // 剛踩出坑洞邊緣才按也算在地面上衝刺，對小朋友寬容一點。
      const ground = level.floors[s.floor].y - H;
      if (!s.onGround && s.coyote > 0 && s.vy >= 0 && s.y > ground && s.y < ground + 8) s.y = ground;
      s.dash = DASH_TIME;
      s.dashWait = DASH_WAIT;
      s.airDash = s.rising = false;
      s.events.push("dash");
    }

    // 爬梯時身體有一半以上高過樓板，按左右就順勢爬上去；還不到一半則離開梯子。
    s.mount = s.ladder >= 0 && dy <= 0 && (s.mount || dx !== 0 && s.y + H / 2 <= level.ladders[s.ladder].top);
    if (s.ladder >= 0 && !s.mount && (input.jump || (input.turn && dx))) {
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
        s.vy = s.mount ? -CLIMB * 2 : dy * CLIMB;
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
    if (s.safe <= 0 && dangerous(s, level)) return level.arena ? wound(s, level) : die(s, "hurt");
    const me = { x: s.x, y: s.y, w: W, h: H }, { flag } = level;
    if (level.boss >= 0 && s.hp[level.boss] <= 0) s.over += STEP;
    const prize = prizeBox(s, level);
    if (flag ? s.floor === flag.f && hit(me, flag) : level.grants ? prize && hit(me, prize) : s.over > PRIZE.end) {
      s.won = true;
      s.vx = s.vy = s.walk = 0;
      s.events.push("win");
    }
  }

  function medal(level, time) {
    return time <= level.medals[0] ? "gold" : time <= level.medals[1] ? "silver" : "bronze";
  }

  return { STEP, W, H, WEAPONS, DASH_TIME, DASH_WAIT, MOVES, METEOR, SHOCK, BOSS, ULT, FURY, blaze, LIFE, RAGE, raging, prizeBox, TAME, reachable, foeBox, reachBox, shotBox, CRUMBLE_HOLD, CRUMBLE_BACK, build, create, clone, tick, medal, moverX,
    enemyBox, boulderBoxes, jetPhase, dropBox, crumbleSolid };
})();
if (typeof module !== "undefined") module.exports = Core;
