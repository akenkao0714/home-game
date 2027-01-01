// 小不點主程式：按鍵、時間、紀錄、介面與特效。規則在 core.js，關卡在 levels.js。
// 由 arcade.js 呼叫 open()、close()；載入時不碰畫面，沒有開啟時不處理按鍵也不繪圖。
const Climb = (() => {
  "use strict";
  const $ = id => document.getElementById(id);
  let canvas, ctx, active = false, request = 0;
  const { rect, ink, gold, light } = Px;
  const levels = LEVELS.map((raw, i) => Core.build(raw, i));
  const sceneries = [];
  const SAVE = "climb-game-v5"; // 依關卡代號存，之後插入新關卡也不會錯位
  // 舊紀錄只沿用沒變的關卡（第 6、7 關已改版）：v4 還沒有練習關，v3 是 BOSS 還在第 5、10、15 關裡的時候，v2 只有前 2 關地形相同。
  const same = l => !l.practice && (l.arena || l.no !== 6 && l.no !== 7);
  const OLD = [
    ["climb-game-v4", l => same(l) && levels.filter(v => !v.practice).indexOf(l)],
    ["climb-game-v3", l => same(l) && !l.arena && l.no % 5 !== 0 && l.no - 1],
    ["climb-game-v2", l => same(l) && !l.arena && l.no <= 2 && l.no - 1]
  ];
  const MEDALS = { gold: ["金牌", "#ffc931", "#fff0a8", "#b9780f"], silver: ["銀牌", "#cdd7e8", "#ffffff", "#7c88a3"],
    bronze: ["銅牌", "#d8844a", "#ffc797", "#8a4722"] };
  // 玩家可以自訂的動作與預設按鍵。文字裡的 {jump} 等記號會換成目前的按鍵名稱。
  const ACTIONS = { left: ["往左走", "ArrowLeft"], right: ["往右走", "ArrowRight"], up: ["往上爬", "ArrowUp"], down: ["往下爬", "ArrowDown"],
    jump: ["跳", "Space"], act: ["攻擊", "KeyX"], dash: ["衝刺", "KeyC"], swap: ["換武器", "KeyR"] };
  const KEYS = "climb-keys-v1";
  const KEY_NAMES = { ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Space: "空白鍵", Enter: "Enter", Comma: ",", Period: ".", Slash: "/",
    Semicolon: ";", Quote: "'", BracketLeft: "[", BracketRight: "]", Backslash: "\\", Minus: "-", Equal: "=" };
  // 正式發布時改為 true：過關才解鎖下一關。
  const LOCKED = false;
  const SKILLS = {
    dash: { name: "衝刺", how: "按 {dash} 往前衝" },
    double: { name: "二段跳", how: "空中再按 {jump}" }
  };
  const HINTS = { hit: "按 {act} 攻擊小怪", change: "按 {swap} 換武器", far: "站遠一點射箭", wall: "用戰斧打破牆壁", shield: "用戰斧打破盾牌", swap: "按 {swap} 換戰斧",
    chase: "按 {act} 攻擊", dash: "按 {dash} 衝過去", leap: "跳起來，再按 {dash}", again: "空中再按 {jump}" };
  // BOSS 大絕招的名字，發動時顯示在血條下方。
  const ULTIMATE = { magma: "火山大爆發！", star: "星光大海嘯！", dragon: "烈焰火海！" };
  const PRAISE = { gold: "太強了！你是高手！", silver: "你好強！", bronze: "你好棒！" };
  const RETRY_DELAY = 4200, SKIP_DELAY = 1500; // BOSS 關血扣完後，BOSS 跳舞到 RETRY（毫秒）整關重來；過了 SKIP 可以按跳躍鍵提早重來
  const NEXT_DELAY = 600; // 過關後這段時間（毫秒）內忽略跳躍鍵，避免誤跳過過關畫面

  let save = { best: [], music: true };
  try {
    const stored = JSON.parse(localStorage.getItem(SAVE));
    if (stored && stored.best) save = { best: levels.map(l => stored.best[l.code] || null), music: stored.music !== false };
    else for (const [key, from] of OLD) {
      const old = JSON.parse(localStorage.getItem(key));
      if (!old || !Array.isArray(old.best)) continue;
      save = { best: levels.map(l => { const i = from(l); return i !== false && old.best[i] || null; }), music: old.music !== false };
      break;
    }
  } catch { /* 無法讀取紀錄時從空白開始 */ }
  function store() {
    try { localStorage.setItem(SAVE, JSON.stringify({ ...save, best: Object.fromEntries(levels.map((l, i) => [l.code, save.best[i]]).filter(v => v[1])) })); } catch { /* 無法儲存仍可遊玩 */ }
  }

  // 可以使用的按鍵：M、N 是聲音開關，Esc 是重來，Shift、Ctrl、Tab 等系統按鍵容易誤觸，都不開放。
  const keyName = code => /^Key[A-LO-Z]$/.test(code) ? code[3] : /^Digit\d$/.test(code) ? code[5] : Object.hasOwn(KEY_NAMES, code) ? KEY_NAMES[code] : "";
  const defaults = () => Object.fromEntries(Object.entries(ACTIONS).map(([a, v]) => [a, v[1]]));
  let keys = defaults(), waiting = "", swallow = "";
  try {
    const stored = JSON.parse(localStorage.getItem(KEYS)), codes = Object.keys(ACTIONS).map(a => stored[a]);
    if (codes.every(keyName) && new Set(codes).size === codes.length) keys = Object.fromEntries(Object.keys(ACTIONS).map((a, i) => [a, codes[i]]));
  } catch { /* 沒有設定或設定壞掉時使用預設按鍵 */ }
  const actionOf = code => code === "Escape" ? "retry" : Object.keys(keys).find(a => keys[a] === code);
  // 把 {動作} 換成按鍵名稱；名稱是國字時不留空格。
  const say = value => value.replace(/( ?)\{(\w+)\}( ?)/g, (_, a, action, b) => { const name = keyName(keys[action]); return /[\u4e00-\u9fff]/.test(name) ? name : a + name + b; });

  let index = 0, level = levels[0], s = Core.create(level);
  let swapped = false, started, last, accumulator, result, particles, flash, shake, banner, stepY, wonAt, lostAt;
  const held = new Set();
  let pressed = {}, lastX = 0;

  function clearInput() {
    held.clear();
    pressed = {};
    accumulator = 0;
    last = null;
  }

  const title = l => l.practice ? "練習關" : l.arena ? "BOSS 關" : `第 ${l.no} 關`;
  const open = i => !LOCKED || i === 0 || Boolean(save.best[i - 1]);

  function choose(i) {
    if (!open(i)) return;
    index = i;
    level = levels[i];
    reset();
    $("trailStage").innerHTML = Zhuyin.html(`${title(level)}　${level.name}`);
    Tunes.play(level.arena && !level.practice ? 3 : Math.floor((level.no - 1) / 5));
    refresh();
  }

  function reset() {
    clearInput();
    s = Core.create(level);
    started = swapped = false;
    result = null;
    particles = [];
    flash = shake = 0;
    banner = null;
    stepY = s.y;
    gear();
  }

  // 說明列的文字：按鍵畫成鍵帽。
  const keycaps = value => value.split(" ").map(v => /^\{\w+\}$/.test(v) ? `<kbd>${Zhuyin.html(say(v))}</kbd>` : Zhuyin.html(v)).join("");

  // 說明列：沒有的能力變淡，並顯示手上的武器。
  function gear() {
    const near = Core.reachable(s, level) >= 0, act = near ? `{act} 撿${Core.WEAPONS[level.pickups[Core.reachable(s, level)].type].name}` : "{act} 攻擊";
    if ($("trailAct").dataset.text !== act) {
      $("trailAct").dataset.text = act;
      $("trailAct").innerHTML = keycaps(act);
    }
    $("trailAct").classList.toggle("off", !near && !s.weapon);
    $("trailSwap").classList.toggle("off", s.owned.length < 2);
    $("trailDash").classList.toggle("off", !level.dash);
  }

  function refresh() {
    [...$("trailLevels").children].forEach((b, i) => {
      b.setAttribute("aria-current", i === index);
      b.disabled = !open(i);
      const medal = save.best[i] ? Core.medal(levels[i], save.best[i]) : "";
      b.classList.toggle("boss", levels[i].arena && !levels[i].practice);
      b.classList.toggle("practice", levels[i].practice);
      b.innerHTML = `${levels[i].practice ? `<span>${Zhuyin.html("練習")}</span>` : levels[i].arena ? "BOSS" : levels[i].no}${medal ? `<i class="${medal}"></i>` : ""}`;
      b.title = levels[i].name + (medal ? `：${MEDALS[medal][0]} ${formatTime(save.best[i])}` : "");
      b.setAttribute("aria-label", `${title(levels[i])} ${b.title}`);
    });
  }

  function wake() {
    Sound.start();
    if (Sound.context) Tunes.start(Sound.context);
  }

  function music() {
    save.music = !save.music;
    store();
    showMusic();
  }
  function showMusic() {
    Tunes.off = !save.music;
    const b = $("trailMusic"), title = save.music ? "關閉音樂" : "開啟音樂";
    b.classList.toggle("off", !save.music);
    b.title = title;
    b.setAttribute("aria-label", title);
  }

  // ---------- 按鍵設定：點一個動作，再按想用的按鍵。開著的時候遊戲暫停 ----------
  const note = value => { $("trailKeysNote").innerHTML = Zhuyin.html(value); };
  function showKeys() {
    document.querySelectorAll("#trail [data-zh]").forEach(e => { e.innerHTML = keycaps(e.dataset.zh); });
    $("trailAct").dataset.text = ""; // 讓 gear() 重畫
    [...$("trailKeysList").children].forEach(b => {
      const a = b.dataset.act;
      b.setAttribute("aria-pressed", a === waiting);
      b.setAttribute("aria-label", `${ACTIONS[a][0]}：${keyName(keys[a])}`);
      b.innerHTML = `<span>${Zhuyin.html(ACTIONS[a][0])}</span>${a === waiting ? "<kbd>?</kbd>" : keycaps(`{${a}}`)}`;
    });
  }
  function wait(action) {
    waiting = action;
    note(action ? "請按想用的鍵" : "點一個動作，再按想用的鍵");
    showKeys();
  }
  function storeKeys() {
    try { localStorage.setItem(KEYS, JSON.stringify(keys)); } catch { /* 無法儲存仍可遊玩 */ }
  }
  // 按鍵已經有別的動作在用時，兩個動作交換按鍵，不會有動作沒有按鍵可用。
  function assign(code) {
    if (code === "Escape") return wait("");
    if (!keyName(code)) return note("這個鍵不能用，請換一個");
    const action = waiting, other = actionOf(code);
    if (other && other !== action) keys[other] = keys[action];
    keys[action] = code;
    storeKeys();
    wait("");
    note(other && other !== action ? `和「${ACTIONS[other][0]}」交換了` : "改好了！");
  }

  function press(key) {
    wake();
    if (held.has(key)) return;
    if (key === "retry") return reset();
    if (s.won) {
      if (key !== "jump") return;
      held.add(key);
      // choose() 會清空輸入，所以這次按鍵不會讓新關卡開始計時或起跳。
      if (performance.now() - wonAt >= NEXT_DELAY) choose((index + 1) % levels.length);
      return;
    }
    if (s.lost) {
      if (key === "jump" && performance.now() - lostAt > SKIP_DELAY) { reset(); held.add(key); }
      return;
    }
    started = true;
    held.add(key);
    pressed[key] = true;
    if (key === "left" || key === "right") {
      lastX = key === "right" ? 1 : -1;
      pressed.turn = true;
    }
  }

  function setup() {
    canvas = $("trailGame");
    ctx = canvas.getContext("2d");
    for (const a in ACTIONS) {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.act = a;
      b.addEventListener("click", () => wait(a));
      $("trailKeysList").append(b);
    }
    showKeys();
    $("trailSetup").addEventListener("click", () => { clearInput(); wait(""); $("trailKeys").showModal(); });
    $("trailKeysDone").addEventListener("click", () => $("trailKeys").close());
    $("trailKeysReset").addEventListener("click", () => { keys = defaults(); storeKeys(); wait(""); note("恢復預設了"); });
    $("trailKeys").addEventListener("close", () => { waiting = ""; clearInput(); focus(); });
    levels.forEach((_, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.addEventListener("click", () => { choose(i); focus(); });
      $("trailLevels").append(b);
    });
    document.querySelectorAll("#trailTouch button").forEach(b => {
      const key = b.dataset.act;
      b.onpointerdown = event => { event.preventDefault(); b.setPointerCapture(event.pointerId); press(key); };
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => held.delete(key);
      b.oncontextmenu = event => event.preventDefault();
    });
    window.addEventListener("keydown", event => {
      const key = event.code;
      if (active && $("trailKeys").open) {
        if (!waiting) return;
        event.preventDefault();
        if (!event.repeat) { swallow = key; assign(key); }
        return;
      }
      if (!active || event.ctrlKey || event.metaKey || event.altKey) return;
      if (key === "KeyM") {
        event.preventDefault();
        if (!event.repeat) commands.sound();
        return;
      }
      if (key === "KeyN") {
        event.preventDefault();
        if (!event.repeat) music();
        return;
      }
      // 用 Tab 選到按鈕時，空白鍵和 Enter 保留原本功能；其他時候空白鍵不讓網頁捲動。
      if ((key === "Space" || key === "Enter") && event.target.tagName === "BUTTON") return;
      if (key === "Space") event.preventDefault();
      const action = actionOf(key);
      if (!action) return;
      event.preventDefault();
      if (!event.repeat) press(action);
    });
    window.addEventListener("keyup", event => {
      if (swallow === event.code) { swallow = ""; event.preventDefault(); } // 剛設定的空白鍵放開時，不要又點到按鈕
      held.delete(actionOf(event.code));
    });
    window.addEventListener("blur", clearInput);
    window.addEventListener("focus", clearInput);
    document.addEventListener("visibilitychange", () => { clearInput(); Tunes.away = document.hidden; });
    $("trailMusic").addEventListener("click", () => { wake(); music(); focus(); });
    showMusic();
  }

  function enter() {
    if (!canvas) setup();
    active = true;
    wake();
    choose(index);
    focus();
    cancelAnimationFrame(request);
    request = requestAnimationFrame(frame);
  }

  function close() {
    if (!active) return;
    active = false;
    Tunes.stop();
    cancelAnimationFrame(request);
    clearInput();
  }

  function focus() {
    canvas.focus({ preventScroll: true });
  }

  function summary() {
    const times = levels.map((_, i) => save.best[i]).filter(Boolean);
    const golds = levels.filter((l, i) => save.best[i] && Core.medal(l, save.best[i]) === "gold").length;
    return `${times.length} / ${levels.length} 關　金牌 ${golds} 面`;
  }

  function input() {
    const right = held.has("right"), left = held.has("left");
    const now = { dx: right && left ? lastX : right - left, dy: held.has("down") - held.has("up"),
      jump: Boolean(pressed.jump), hold: held.has("jump"), act: Boolean(pressed.act),
      dash: Boolean(pressed.dash), swap: Boolean(pressed.swap), turn: Boolean(pressed.turn) };
    pressed = {};
    return now;
  }

  function burst(x, y, count, colors, speed = 120, life = 0.5, up = 0) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, life, max: life,
        size: 2 + 2 * Math.floor(Math.random() * 3), color: colors[i % colors.length] });
    }
  }

  // 煙塵與雲朵：由小變大、慢慢飄散。streak 為衝刺的風切線。
  function puff(x, y, vx, vy, size, colors, life) {
    particles.push({ x, y, vx, vy, life, max: life, size, puff: true, g: -30, color: colors[Math.floor(Math.random() * colors.length)] });
  }
  function streak(x, y, w, color, life = 0.2) {
    particles.push({ x, y, vx: -s.facing * 60, vy: 0, life, max: life, size: 2, w, g: 0, color });
  }
  const SAND = ["#e8c98c", "#cfa262", "#a87b48", "#f6e2b4"], CLOUD = ["#ffffff", "#e4f6ff", "#bfe6ff"];
  // 衝刺：在地上揚起沙塵，在空中只有風切線。
  function dashing(first) {
    const back = s.x + Core.W / 2 - s.facing * 12, feet = s.y + Core.H;
    if (s.onGround) {
      for (let i = 0; i < (first ? 16 : 4); i++)
        puff(back - s.facing * Math.random() * 14, feet - 3 - Math.random() * 8, -s.facing * (30 + Math.random() * (first ? 210 : 90)), -10 - Math.random() * (first ? 80 : 45), 24 + Math.random() * 22, SAND, 0.45 + Math.random() * 0.45);
      for (let i = 0; i < (first ? 14 : 2); i++) // 踢起的小石子
        particles.push({ x: back, y: feet - 4, vx: -s.facing * (80 + Math.random() * 220), vy: -60 - Math.random() * 160, life: 0.5, max: 0.5, size: 4, g: 700, color: SAND[i % 3] });
    }
    if (first || Math.random() < 0.6) for (let i = 0; i < (first ? 5 : 1); i++)
      streak(back - s.facing * (10 + Math.random() * 30), s.y + 4 + Math.random() * 30, 26 + Math.random() * 40, i % 2 ? "#8ff3ea" : "#ffffff");
  }

  const DUST = ["#fff4dc", "#d8c9b8", "#a8998f"], FIRE = ["#fff7c9", "#ffce60", "#ff8a2a", "#ff3d34"];
  function react(event) {
    const feet = s.y + Core.H, mid = s.x + Core.W / 2;
    if (Array.isArray(event)) {
      const [kind, i, hp] = event, b = kind === "crack" ? level.cracks[i] : Core.foeBox(s, level, i);
      const x = b.x + b.w / 2, y = b.y + b.h / 2;
      if (kind === "block") {
        burst(s.x + Core.W / 2 + s.facing * 34, s.y + 14, 8, ["#ffffff", "#dfe6f5", "#ffd24d"], 150, 0.3);
        if (s.owned.includes("axe") && !hint()) banner = { text: HINTS.shield, life: 2 };
        return Sound.play("block");
      }
      if (kind === "shield" || kind === "crack") {
        const { rock } = THEMES[level.theme].skin;
        for (let k = 0; k < 3; k++) burst(x, b.y + b.h * (k + 0.5) / 3, 14, kind === "crack" ? rock.slice(0, 4) : ["#ffffff", "#8fb4e8", "#ffd24d"], 220, 0.7, 40);
        shake = 0.25;
        return Sound.play(kind);
      }
      burst(x, y, hp > 0 ? 12 : 34, FIRE, hp > 0 ? 160 : 260, 0.6);
      shake = hp > 0 ? 0.08 : 0.2;
      if (hp <= 0 && i === level.boss) { flash = 0.2; shake = 0.7; banner = { text: level.practice ? "做得好！" : level.grants ? "接住寶物！" : "打倒巨龍！", life: 2.4 }; burst(x, y, 60, FIRE, 420, 1.2, 80); }
      return Sound.play(hp <= 0 ? i === level.boss ? "bossdown" : "kill" : level.enemies[i].boss ? "bosshit" : "hit");
    }
    Sound.play(event);
    if (event === "jump" || event === "land") burst(mid, feet, event === "jump" ? 5 : 8, DUST, 60, 0.3, 20);
    if (event === "crumble") burst(mid, feet + 4, 8, DUST, 70, 0.4);
    if (event === "hurt") { burst(mid, s.y + 20, 22, ["#ff4150", "#fff4cb", "#ffce60"], 190, 0.6); shake = 0.2; }
    if (event === "double") { // 踩出一朵雲，灑下閃亮的羽毛
      for (let i = 0; i < 12; i++) puff(mid + (i - 5.5) * 4, feet + 2, (i - 5.5) * 20, 20 + Math.random() * 30, 18 + Math.random() * 14, CLOUD, 0.45 + Math.random() * 0.25);
      burst(mid, feet, 8, ["#ffffff", "#8ff3ea", "#ffe27a"], 130, 0.5);
    }
    if (event === "dash") { dashing(true); shake = Math.max(shake, 0.06); }
    if (event === "pickup") { banner = { text: `得到${Core.WEAPONS[s.weapon].name}！`, life: 1.6 }; burst(mid, s.y + 10, 24, [gold, light, "#ffffff"], 170, 0.7, 40); }
    if (event === "slam" && level.arena) { // BOSS 落地揚起塵土
      const b = Core.foeBox(s, level, level.boss);
      for (let i = 0; i < 18; i++) puff(b.x + Math.random() * b.w, b.y + b.h - 4, (Math.random() - 0.5) * 320, -20 - Math.random() * 60, 22 + Math.random() * 20, DUST, 0.5 + Math.random() * 0.3);
      shake = 0.4;
    }
    if (event === "slam" || event === "breath" || event === "meteor") shake = Math.max(shake, 0.2);
    if (event === "burst") { shake = 0.5; flash = 0.12; }
    if (event === "dodge") { banner = { text: "好棒！", life: 0.9 }; burst(mid, s.y + 10, 16, [gold, light, "#ffffff"], 170, 0.6, 40); }
    if (event === "lose") { lostAt = performance.now(); banner = { text: "再試一次！", life: 9, top: true }; }
    if (event === "ult") { banner = { text: ULTIMATE[level.enemies[level.boss].type], life: 2.6, top: true }; flash = 0.2; shake = 1; }
    if (event === "erupt" || event === "burn") shake = Math.max(shake, 0.25);
    if (event === "rage") { banner = { text: "BOSS 狂暴了！", life: 1.8, top: true }; flash = 0.15; shake = 0.8; }
    if (event === "swap") swapped = true;
    if (event === "swap") banner = { text: Core.WEAPONS[s.weapon].name, life: 0.7 };
    if (event === "win") finish();
  }

  function finish() {
    const previous = save.best[index], medal = Core.medal(level, s.t);
    const better = !previous || s.t < previous;
    if (better) {
      save.best[index] = s.t;
      store();
    }
    result = { medal };
    wonAt = performance.now();
    // 過關當下還按著的跳躍鍵要記住，放開後重新按下才能進下一關。
    const jump = held.has("jump");
    held.clear();
    if (jump) held.add("jump");
    const { x, y } = level.flag || s;
    burst(x + 20, y + 20, 50, [gold, light, "#ff4150", "#7fe3ff"], 280, 1.1, 60);
    setTimeout(() => { if (active && s.won) Sound.play(level.grants ? "ability" : "medal"); }, 550);
    refresh();
  }

  function step() {
    if (!started || s.won) return;
    Core.tick(s, level, input());
    if (s.dash > 0 && Math.floor(s.t * 60) !== Math.floor((s.t - Core.STEP) * 60)) dashing(false);
    if (s.ladder >= 0 && Math.abs(s.y - stepY) > 14) {
      stepY = s.y;
      Sound.play("climb");
    }
    const events = s.events;
    s.events = [];
    events.forEach(react);
  }

  function formatTime(t) {
    const two = n => String(Math.floor(n)).padStart(2, "0");
    const cs = Math.floor(t * 100 + 1e-7);
    return two(cs / 6000) + ":" + two(cs / 100 % 60) + "." + two(cs % 100);
  }

  // 國字右邊直排注音，聲調在注音右側。超過 max 寬度時縮小。
  const FONT = '"Microsoft JhengHei", "Noto Sans TC", sans-serif';
  function text(value, x, y, size, color, align = "center", max = 940) {
    const small = size * 0.4, side = small * 1.7, step = small * 0.88;
    ctx.lineJoin = "round";
    ctx.textAlign = "left";
    ctx.font = `bold ${size}px ${FONT}`;
    const items = Zhuyin.split(value).map(([char, sound]) => ({ char, sound, w: ctx.measureText(char).width + (sound ? side : 0) }));
    const total = items.reduce((sum, i) => sum + i.w, 0);
    if (total > max) return text(value, x, y, Math.floor(size * max / total) - 1, color, align, max);
    if (align === "center") x -= total / 2;
    const put = (char, px, py, width) => {
      ctx.lineWidth = width;
      ctx.strokeStyle = ink;
      ctx.strokeText(char, px, py);
      ctx.fillStyle = color;
      ctx.fillText(char, px, py);
    };
    for (const { char, sound, w } of items) {
      ctx.font = `bold ${size}px ${FONT}`;
      put(char, x, y, Math.max(4, size / 6));
      if (sound) {
        const { letters, tone } = Zhuyin.parts(sound), left = x + w - side + 1;
        const top = y - size * 0.38 - letters.length * step / 2 + step * 0.92;
        ctx.font = `bold ${small}px ${FONT}`;
        letters.forEach((v, k) => put(v, left, top + k * step, 3));
        ctx.font = `bold ${small * 1.5}px ${FONT}`;
        if (tone === "˙") put(tone, left - small * 0.2, top - step * 0.45, 3);
        else if (tone) put(tone, left + small * 0.8, top + (letters.length - 1) * step + small * 0.1, 3);
      }
      x += w;
    }
  }

  function panel(x, y, w, h) {
    rect(ctx, ink, x - 8, y - 8, w + 16, h + 16);
    rect(ctx, THEMES[level.theme].accent, x - 4, y - 4, w + 8, h + 8);
    rect(ctx, "#262342", x, y, w, h);
  }

  function medalIcon(x, y, r, medal) {
    const [, base, shine, dark] = MEDALS[medal];
    for (const side of [-1, 1]) {
      rect(ctx, ink, x + side * r * 0.45 - r * 0.32, y - r * 1.75, r * 0.64, r * 1.3);
      rect(ctx, side < 0 ? "#e2404c" : "#4c86e2", x + side * r * 0.45 - r * 0.24, y - r * 1.7, r * 0.48, r * 1.2);
    }
    Px.disc(ctx, x, y, r + 4, ink);
    Px.disc(ctx, x, y, r, dark);
    Px.disc(ctx, x, y - 2, r - 2, base);
    Px.disc(ctx, x, y - 1, Math.round(r * 0.66), dark);
    Px.disc(ctx, x, y - 2, Math.round(r * 0.6), base);
    rect(ctx, shine, x - r * 0.5, y - r * 0.6, r * 0.28, 4);
    ctx.fillStyle = shine;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2, q = r * (i % 2 ? 0.2 : 0.46);
      ctx.lineTo(x + Math.cos(a) * q, y - 1 + Math.sin(a) * q);
    }
    ctx.fill();
  }

  function intro() {
    panel(130, 190, 700, 160);
    text(`${title(level)}　${level.name}`, 480, 252, 42, light);
    text(say(level.tip), 480, 320, 36, "#ffffff", "center", 670);
  }

  // 過關的慶祝效果：金牌有旋轉光芒和滿滿的彩帶，銀牌彩帶少一些，銅牌最少。
  function celebrate(medal, now) {
    const t = now / 1000, count = { gold: 80, silver: 30, bronze: 10 }[medal];
    const colors = ["#ff5a6a", "#ffd24d", "#7fe3ff", "#8ff3a0", "#d78bff"];
    ctx.save();
    ctx.beginPath();
    ctx.rect(170, 36, 620, 468);
    ctx.clip();
    if (medal === "gold") {
      ctx.fillStyle = "#ffd24d";
      ctx.globalAlpha = 0.13;
      for (let i = 0; i < 12; i++) {
        const a = t * 0.4 + i * Math.PI / 6;
        ctx.beginPath();
        ctx.moveTo(480, 230);
        ctx.lineTo(480 + Math.cos(a) * 480, 230 + Math.sin(a) * 480);
        ctx.lineTo(480 + Math.cos(a + 0.26) * 480, 230 + Math.sin(a + 0.26) * 480);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1, spot = (i * 0.618) % 1, fall = (t * (0.16 + (i % 5) * 0.03) + i * 0.377) % 1;
      const x = 480 + side * (90 + spot * 215) + Math.sin(t * 2 + i) * 8, turn = Math.abs(Math.sin(t * 4 + i));
      rect(ctx, colors[i % 5], 2 * Math.round(x / 2), 36 + 2 * Math.round(fall * 195), 8, 2 + 2 * Math.round(turn * 4));
    }
    ctx.restore();
  }

  function victory(now) {
    rect(ctx, "#0f1024a6", 0, 0, 960, 540);
    const final = index === levels.length - 1, skill = SKILLS[level.grants], { medal } = result;
    const grow = Math.min(1, (now - wonAt) / 350), pop = grow < 1 ? grow * 1.2 : 1;
    panel(170, 36, 620, 468);
    celebrate(medal, now);
    text("過關！", 480, 98, 48, light);
    const praise = PRAISE[medal], beat = medal === "gold" ? 1 + 0.05 * Math.sin(now / 140) : 1;
    if (skill) { // 學會技能的關卡：寶物放正中間，稱讚放在寶物上方
      text(praise, 480, 154, 38 * beat, MEDALS[medal][1]);
      Actors.relic(ctx, level.grants, 480, 238, 2.6 * pop, now / 1000);
      text(`學會${skill.name}！`, 480, 352, 44, "#8ff3ea");
      text(say(skill.how), 480, 408, 40, "#ffffff", "center", 590);
    } else {
      medalIcon(480, 226, Math.max(4, 2 * Math.round(29 * pop)), medal);
      text(MEDALS[medal][0], 480, 334, 36, MEDALS[medal][1]);
      text(praise, 480, 402, (medal === "gold" ? 39 : 44) * beat, medal === "gold" ? "#ffe27a" : "#ffffff");
    }
    rect(ctx, "#403958", 210, 426, 540, 2);
    text(`${keyName(keys.jump)}：${final ? "第 1 關" : levels[index + 1].practice ? "練習關" : levels[index + 1].arena ? "BOSS 關" : "下一關"}　ESC：再玩`, 480, 476, 30, "#fff5dc", "center", 590);
  }

  // 拿到長劍的那一關：教攻擊第一隻小怪。拿到弓箭的那一關：教換武器。拿到戰斧的那一關：在同一層依序教打破裂牆、打破盾牌，做到了才消失。
  function hint() {
    const got = type => level.pickups.findIndex((v, i) => v.type === type && s.taken[i] && v.f === s.floor);
    if (s.won) return null;
    if (level.practice) return lesson();
    if (got("sword") >= 0) {
      const i = level.enemies.findIndex((e, n) => e.f === s.floor && s.hp[n] > 0);
      if (i < 0) return null;
      const b = Core.foeBox(s, level, i);
      return { x: b.x + b.w / 2, y: level.floors[s.floor].y, top: b.y, text: HINTS.hit };
    }
    if (got("bow") >= 0) { // 遇到鐵球兵：教玩家站在紅色範圍外射箭；拿著別的武器時提示換回弓箭
      const i = level.enemies.findIndex((e, n) => e.type === "flail" && e.f === s.floor && s.hp[n] > 0);
      const b = i >= 0 && Core.foeBox(s, level, i);
      if (b && Math.abs(b.x - s.x) < 420) return { x: b.x + b.w / 2, y: level.floors[s.floor].y, top: b.y - 30, text: s.weapon === "bow" ? HINTS.far : HINTS.change };
    }
    if (got("bow") >= 0) return swapped ? null : { x: s.x + Core.W / 2, y: level.floors[s.floor].y, text: HINTS.change };
    const p = level.pickups.find(v => v.type === "axe");
    if (!p || !s.owned.includes("axe") || s.floor !== p.f || s.won) return null;
    const wall = level.cracks.findIndex((b, i) => b.f === p.f && !s.broken[i]);
    const foe = level.enemies.findIndex((e, i) => e.f === p.f && s.hp[i] > 0 && s.shield[i]);
    if (wall < 0 && foe < 0) return null;
    const b = wall >= 0 ? level.cracks[wall] : Core.foeBox(s, level, foe);
    return { x: b.x + b.w / 2, y: level.floors[p.f].y, text: s.weapon !== "axe" ? HINTS.swap : wall >= 0 ? HINTS.wall : HINTS.shield };
  }

  // 練習關的提示：指著第一層下一個要克服的東西，做過一兩次就不再顯示。
  function lesson() {
    const foe = level.enemies[level.boss], f = level.floors[0];
    if (foe) {
      if (s.hp[level.boss] <= foe.hp - 2) return null;
      if (foe.type === "orb") return { x: 480, y: f.y, text: HINTS.again };
      const b = Core.foeBox(s, level, level.boss);
      return { x: b.x + b.w / 2, y: f.y, top: b.y, text: HINTS.chase };
    }
    if (s.floor) return null;
    const ahead = [...f.gaps, ...level.blocks.filter(b => b.f === 0)].map(b => ({ x: b.x + b.w / 2, top: b.h ? b.y : f.y })).filter(b => (b.x - s.x - Core.W / 2) * f.dir > 0)
      .sort((a, b) => (a.x - b.x) * f.dir)[0];
    return ahead ? { ...ahead, y: f.y, text: level.blocks.length ? HINTS.again : level.hangs.length ? HINTS.dash : HINTS.leap } : null;
  }

  // 提示框放在樓板下方，箭頭往上指著目標；最下層沒有空間時，改放上方、箭頭往下指。
  function drawHint(now) {
    const h = hint();
    if (!h) return;
    const w = 540, x = Math.max(24, Math.min(936 - w, h.x - w / 2)), below = h.y < 400, top = below ? h.y + 52 : h.y - 256, bob = Math.round(Math.sin(now / 130) * 2) * 2;
    panel(x, top, w, 70);
    text(say(h.text), x + w / 2, top + 50, 42, "#ffd24d", "center", 510);
    if (!below && h.top === undefined) return; // 沒有要指的目標
    const tip = below ? h.y + 14 + bob : h.top - 14 + bob, way = below ? 1 : -1, bar = (color, at, half, k) => rect(ctx, color, h.x - half, below ? at : at - k, half * 2, k);
    for (let i = 0; i < 5; i++) bar(ink, tip + way * i * 5, 8 + i * 5, 9);
    for (let i = 0; i < 4; i++) bar("#ffd24d", tip + way * (4 + i * 5), 4 + i * 5, 5);
  }

  // 武器上方的鍵帽：寫著目前的攻擊（拾取）按鍵。
  function pickupKeys(now) {
    const name = keyName(keys.act), wide = Math.max(24, Zhuyin.split(name).reduce((n, [c, sound]) => n + (sound ? 32 : c.length * 14), 10));
    level.pickups.forEach((o, i) => {
      if (s.taken[i]) return;
      const y = o.y - 82 + Math.round(Math.sin(now / 1000 * 3) * 3), x = Math.round(o.x - wide / 2);
      rect(ctx, ink, x - 2, y - 2, wide + 4, 28);
      rect(ctx, "#fff4bc", x, y, wide, 24);
      rect(ctx, ink, x + 2, y + 2, wide - 4, 20);
      text(name, o.x, y + 18, 18, "#fff4bc");
    });
  }

  // BOSS 關玩家的血條：長條分成 5 格，畫在角色頭上，跟著角色移動；剛失去的那一格會閃爍，剩越少顏色越紅。
  function lifeBar(now) {
    const cell = 18, wide = Core.LIFE * (cell + 2) + 2, left = Math.round(Math.max(6, Math.min(954 - wide, s.x + Core.W / 2 - wide / 2))), y = Math.round(s.y) - 38;
    const [base, shine] = s.life > 2 ? ["#4fd66a", "#c8ffd0"] : s.life > 1 ? ["#ffb02e", "#ffe9a8"] : ["#ff3d4c", "#ffb8b0"];
    rect(ctx, "#ffffff", left - 2, y - 2, wide + 4, 18);
    rect(ctx, ink, left, y, wide, 14);
    for (let i = 0; i < Core.LIFE; i++) {
      const x = left + 2 + i * (cell + 2), just = i === s.life && s.safe > 0 && now % 200 < 100;
      rect(ctx, i < s.life ? base : just ? "#ffffff" : "#4a4260", x, y + 2, cell, 10);
      if (i < s.life) rect(ctx, shine, x, y + 2, cell, 3);
    }
  }

  // 大絕招的躲法提示：安全區上方寫字並跟著移動；沒有安全區的光波則提示跳過。
  function safety(now) {
    const foe = s.foes[level.boss], zone = Core.blaze(s, level), bob = 2 * Math.round(Math.sin(now / 130) * 2);
    if (s.shots.some(o => o.tall)) text("二段跳！", 480, 132, 44, "#d9b0ff");
    if (zone) text("安全區", zone.x + zone.w / 2, 276 + bob, 28, "#8dffab");
    else if (foe.act === "ult" && level.enemies[level.boss].type === "star" && foe.t < Core.MOVES.ult.stop) text("跳過光波！", 480, 290 + bob, 36, "#8ff3ea");
  }

  // BOSS 的血條放在畫面上方，白線是進入狂暴的位置；狂暴時畫面邊緣泛紅。
  function bossBar(now) {
    const hp = s.hp[level.boss], { hp: full } = level.enemies[level.boss], rage = Core.raging(s, level, level.boss);
    if (hp <= 0) return;
    if (rage) for (let i = 0; i < 4; i++) {
      ctx.globalAlpha = 0.1 + 0.05 * Math.sin(now / 110);
      const k = 10 + i * 10;
      for (const box of [[0, 0, 960, k], [0, 540 - k, 960, k], [0, 0, k, 540], [960 - k, 0, k, 540]]) rect(ctx, "#ff2020", ...box);
    }
    ctx.globalAlpha = 1;
    text(level.name, 480, 42, 30, rage && now % 400 < 200 ? "#ff7a5a" : "#fff5dc");
    rect(ctx, ink, 236, 54, 488, 24);
    rect(ctx, "#4a4260", 240, 58, 480, 16);
    const w = 2 * Math.round(240 * hp / full);
    rect(ctx, rage ? "#ff7a1f" : "#ff3d4c", 240, 58, w, 16);
    rect(ctx, rage ? "#ffe08a" : "#ffb0a0", 240, 58, w, 4);
    if (!level.practice) rect(ctx, "#ffffff", 240 + 480 * Core.RAGE.below, 54, 2, 24);
  }

  function effects(dt) {
    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.g === undefined ? 300 : p.g) * dt;
      const left = Math.max(0, p.life / p.max), x = Math.round(p.x), y = Math.round(p.y);
      ctx.globalAlpha = p.puff ? Math.min(0.9, left * 1.5) : left;
      if (p.puff) { // 十字形的像素雲團
        p.vx *= 1 - 3 * dt;
        const r = 4 * Math.round(p.size * (1 - left * left * 0.65) / 4), k = 2 * Math.round(r / 8);
        rect(ctx, p.color, x - r / 2, y - r / 2 + k, r, r - k * 2);
        rect(ctx, p.color, x - r / 2 + k, y - r / 2, r - k * 2, r);
      } else if (p.w) rect(ctx, p.color, s.facing > 0 ? x - p.w : x, y, p.w * left, p.size);
      else rect(ctx, p.color, x, y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    particles = particles.filter(p => p.life > 0);
    if (flash > 0) {
      ctx.globalAlpha = Math.min(0.55, flash * 4);
      rect(ctx, "#fff0b0", 0, 0, 960, 540);
      ctx.globalAlpha = 1;
      flash -= dt;
    }
    if (banner) {
      const half = Math.max(150, banner.text.length * 30 + 10);
      ctx.globalAlpha = Math.min(1, banner.life * 3);
      if (banner.top) text(banner.text, 480, 132, 44, "#ff8a5a"); // 放在血條下方，不擋住 BOSS
      else text(banner.text, Math.max(half, Math.min(960 - half, s.x + 14)), s.y < 80 ? s.y + 90 : s.y - (level.arena ? 60 : 26), 34, "#ffd24d");
      ctx.globalAlpha = 1;
      if ((banner.life -= dt) <= 0) banner = null;
    }
  }

  function label(id, value) {
    if ($(id).textContent !== value) $(id).textContent = value;
  }

  function frame(now) {
    const dt = last === null || document.hidden || $("trailKeys").open ? 0 : Math.min((now - last) / 1000, 0.1);
    accumulator += dt;
    while (accumulator >= Core.STEP) {
      step();
      accumulator -= Core.STEP;
    }
    last = now;
    ctx.save();
    if (shake > 0) {
      ctx.translate(Math.round(Math.random() * 6 - 3), Math.round(Math.random() * 6 - 3));
      shake -= dt;
    }
    ctx.drawImage(sceneries[index] || (sceneries[index] = Px.scenery(level)), 0, 0);
    Actors.draw(ctx, s, level, now / 1000);
    pickupKeys(now);
    effects(dt);
    ctx.restore();
    if (level.arena && started && !s.won) bossBar(now);
    if (level.arena && !s.won) { safety(now); if (!level.practice) lifeBar(now); }
    if (s.lost && now - lostAt > RETRY_DELAY) reset();
    if (s.won) victory(now);
    else if (!started) intro();
    else drawHint(now);
    label("trailTime", formatTime(s.t));
    gear();
    request = requestAnimationFrame(frame);
  }

  return { open: enter, close, focus, summary,
    mute(value) {
      Sound.muted = value;
      if (active) banner = { text: value ? "音效關掉了" : "音效打開了", life: 1.6 };
    },
    // 測試用：只能讀取，不能改變遊戲。
    music: () => Tunes.state,
    state: () => ({ ...Core.clone(s), started, index, hint: say((hint() || { text: "" }).text) }), level: () => level };
})();
