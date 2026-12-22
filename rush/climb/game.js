// 十境山徑主程式：按鍵、時間、紀錄、介面與特效。規則在 core.js，關卡在 levels.js。
// 由 arcade.js 呼叫 open()、close()；載入時不碰畫面，沒有開啟時不處理按鍵也不繪圖。
const Climb = (() => {
  "use strict";
  const $ = id => document.getElementById(id);
  let canvas, ctx, active = false, request = 0;
  const { rect, ink, gold, light } = Px;
  const levels = LEVELS.map((raw, i) => Core.build(raw, i));
  const sceneries = [];
  const SAVE = "climb-game-v2";
  const MEDALS = { gold: ["金牌", "#ffc931", "#fff0a8", "#b9780f"], silver: ["銀牌", "#cdd7e8", "#ffffff", "#7c88a3"],
    bronze: ["銅牌", "#d8844a", "#ffc797", "#8a4722"] };
  const GAME_KEYS = new Set(["KeyA", "KeyD", "KeyW", "KeyS", "Space", "KeyR", "Escape"]);
  const NEXT_DELAY = 600; // 過關後這段時間（毫秒）內忽略空白鍵，避免誤跳過過關畫面

  let save = { best: [] };
  try {
    const stored = JSON.parse(localStorage.getItem(SAVE));
    if (stored && Array.isArray(stored.best)) save = { best: stored.best };
  } catch { /* 無法讀取紀錄時從空白開始 */ }
  function store() {
    try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch { /* 無法儲存仍可遊玩 */ }
  }

  let index = 0, level = levels[0], s = Core.create(level);
  let started, last, accumulator, result, particles, flash, shake, banner, stepY, wonAt;
  const held = new Set();
  let pressed = {}, lastX = 0;

  function clearInput() {
    held.clear();
    pressed = {};
    accumulator = 0;
    last = null;
  }

  function choose(i) {
    index = i;
    level = levels[i];
    reset();
    $("trailStage").textContent = `第 ${i + 1} 關　${level.name}`;
    $("trailSkill").classList.toggle("off", !level.skill);
    refresh();
  }

  function reset() {
    clearInput();
    s = Core.create(level);
    started = false;
    result = null;
    particles = [];
    flash = shake = 0;
    banner = 0;
    stepY = s.y;
  }

  function refresh() {
    $("trailBest").textContent = save.best[index] ? formatTime(save.best[index]) : "--";
    [...$("trailLevels").children].forEach((b, i) => {
      b.setAttribute("aria-current", i === index);
      const medal = save.best[i] ? Core.medal(levels[i], save.best[i]) : "";
      b.innerHTML = `${i + 1}${medal ? `<i class="${medal}"></i>` : ""}`;
      b.title = levels[i].name + (medal ? `：${MEDALS[medal][0]} ${formatTime(save.best[i])}` : "");
      b.setAttribute("aria-label", `第 ${i + 1} 關 ${b.title}`);
    });
  }

  function press(key) {
    Sound.start();
    if (held.has(key)) return;
    if (key === "Escape") return reset();
    if (s.won) {
      if (key !== "Space") return;
      held.add(key);
      // choose() 會清空輸入，所以這次按鍵不會讓新關卡開始計時或起跳。
      if (performance.now() - wonAt >= NEXT_DELAY) choose((index + 1) % levels.length);
      return;
    }
    started = true;
    held.add(key);
    if (key === "Space") pressed.jump = true;
    if (key === "KeyR") pressed.skill = true;
    if (key === "KeyA" || key === "KeyD") {
      lastX = key === "KeyD" ? 1 : -1;
      pressed.turn = true;
    }
  }

  function setup() {
    canvas = $("trailGame");
    ctx = canvas.getContext("2d");
    levels.forEach((_, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.addEventListener("click", () => { choose(i); focus(); });
      $("trailLevels").append(b);
    });
    document.querySelectorAll("#trailTouch button").forEach(b => {
      const key = b.dataset.key;
      b.onpointerdown = event => { event.preventDefault(); b.setPointerCapture(event.pointerId); press(key); };
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => held.delete(key);
      b.oncontextmenu = event => event.preventDefault();
    });
    window.addEventListener("keydown", event => {
      const key = event.code;
      if (!active || event.ctrlKey || event.metaKey || event.altKey) return;
      if (key === "KeyM") {
        event.preventDefault();
        if (!event.repeat) commands.sound();
        return;
      }
      if (!GAME_KEYS.has(key)) return;
      // 用 Tab 選到按鈕時，保留空白鍵的原本功能。
      if (event.target.tagName === "BUTTON" && key === "Space") return;
      event.preventDefault();
      if (!event.repeat) press(key);
    });
    window.addEventListener("keyup", event => held.delete(event.code));
    window.addEventListener("blur", clearInput);
    window.addEventListener("focus", clearInput);
    document.addEventListener("visibilitychange", clearInput);
  }

  function open() {
    if (!canvas) setup();
    active = true;
    choose(index);
    focus();
    cancelAnimationFrame(request);
    request = requestAnimationFrame(frame);
  }

  function close() {
    if (!active) return;
    active = false;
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
    const right = held.has("KeyD"), left = held.has("KeyA");
    const now = { dx: right && left ? lastX : right - left, dy: held.has("KeyS") - held.has("KeyW"),
      jump: Boolean(pressed.jump), hold: held.has("Space"), skill: Boolean(pressed.skill), turn: Boolean(pressed.turn) };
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

  const DUST = ["#fff4dc", "#d8c9b8", "#a8998f"], FIRE = ["#fff7c9", "#ffce60", "#ff8a2a", "#ff3d34"];
  function react(event) {
    const feet = s.y + Core.H, mid = s.x + Core.W / 2;
    if (Array.isArray(event)) {
      const [, i, hp] = event, b = Core.enemyBox(level.enemies[i], s.t);
      burst(b.x + b.w / 2, b.y + b.h / 2, hp > 0 ? 14 : 34, FIRE, hp > 0 ? 160 : 260, 0.6);
      shake = hp > 0 ? 0.12 : 0.25;
      return Sound.play(hp > 0 ? "hit" : "kill");
    }
    Sound.play(event);
    if (event === "jump" || event === "land") burst(mid, feet, event === "jump" ? 5 : 8, DUST, 60, 0.3, 20);
    if (event === "crumble") burst(mid, feet + 4, 8, DUST, 70, 0.4);
    if (event === "hurt") { burst(mid, s.y + 20, 22, ["#ff4150", "#fff4cb", "#ffce60"], 190, 0.6); shake = 0.2; }
    if (event === "skill") { flash = 0.16; shake = 0.3; banner = 0.8; burst(mid, s.y + 20, 24, FIRE, 240, 0.5); }
    if (event === "win") finish();
  }

  function finish() {
    const previous = save.best[index], medal = Core.medal(level, s.t);
    const better = !previous || s.t < previous;
    if (better) {
      save.best[index] = s.t;
      store();
    }
    result = { medal, previous, better };
    wonAt = performance.now();
    // 過關當下還按著的空白鍵要記住，放開後重新按下才能進下一關。
    const space = held.has("Space");
    held.clear();
    if (space) held.add("Space");
    burst(level.flag.x + 20, level.flag.y + 20, 50, [gold, light, "#ff4150", "#7fe3ff"], 280, 1.1, 60);
    setTimeout(() => { if (active && s.won) Sound.play("medal"); }, 550);
    refresh();
  }

  function step() {
    if (!started || s.won) return;
    Core.tick(s, level, input());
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

  function text(value, x, y, size, color, align = "center") {
    ctx.font = `bold ${size}px "Microsoft JhengHei", sans-serif`;
    ctx.textAlign = align;
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(4, size / 5);
    ctx.strokeStyle = ink;
    ctx.strokeText(value, x, y);
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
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
    panel(240, 214, 480, 104);
    text(`第 ${index + 1} 關　${level.name}`, 480, 254, 26, light);
    text(level.tip, 480, 284, 17, "#e6e0ff");
    text(`金牌 ${level.medals[0]} 秒　銀牌 ${level.medals[1]} 秒　按任意操作鍵開始`, 480, 308, 14, THEMES[level.theme].accent);
  }

  function victory(now) {
    rect(ctx, "#0f1024a6", 0, 0, 960, 540);
    panel(260, 96, 440, 336);
    const { medal, previous, better } = result, final = index === levels.length - 1;
    const grow = Math.min(1, (now - wonAt) / 350), done = levels.every((_, i) => save.best[i]);
    text(final ? "最終關突破！" : "成功過關！", 480, 146, 32, light);
    medalIcon(480, 216, Math.max(4, 2 * Math.round(17 * (grow < 1 ? grow * 1.2 : 1))), medal);
    text(MEDALS[medal][0], 480, 278, 20, MEDALS[medal][1]);
    text(formatTime(s.t), 480, 314, 30, gold);
    const diff = previous ? Math.abs(s.t - previous).toFixed(2) : "";
    text(!previous ? "首次過關，已記錄最佳時間" : better ? `新紀錄！快了 ${diff} 秒` : `最佳 ${formatTime(previous)}，差 ${diff} 秒`,
      480, 342, 16, better ? "#9dffb0" : "#e6e0ff");
    const goal = medal === "gold" ? "已達最高評價" : medal === "silver" ? `金牌目標 ${level.medals[0]} 秒` : `銀牌目標 ${level.medals[1]} 秒`;
    text(`${goal}　失敗 ${s.deaths} 次`, 480, 366, 14, "#bdb6da");
    rect(ctx, "#403958", 300, 380, 360, 2);
    text(`空白鍵 ${final ? "回到第 1 關" : "下一關"}　　ESC 再玩一次`, 480, 409, 18, "#fff5dc");
    if (final && done) text(`十關總時間 ${formatTime(save.best.reduce((a, b) => a + b, 0))}`, 480, 470, 20, gold);
  }

  function effects(dt) {
    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      rect(ctx, p.color, Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
    particles = particles.filter(p => p.life > 0);
    if (flash > 0) {
      ctx.globalAlpha = Math.min(0.55, flash * 4);
      rect(ctx, "#fff0b0", 0, 0, 960, 540);
      ctx.globalAlpha = 1;
      flash -= dt;
    }
    if (banner > 0) {
      ctx.globalAlpha = Math.min(1, banner * 3);
      text("烈焰衝擊波！", Math.max(110, Math.min(850, s.x + 14)), s.y < 70 ? s.y + 78 : s.y - 24, 24, "#ffb03a");
      ctx.globalAlpha = 1;
      banner -= dt;
    }
  }

  function label(id, value) {
    if ($(id).textContent !== value) $(id).textContent = value;
  }

  function frame(now) {
    const dt = last === null || document.hidden ? 0 : Math.min((now - last) / 1000, 0.1);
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
    effects(dt);
    ctx.restore();
    if (s.won) victory(now);
    else if (!started) intro();
    label("trailTime", formatTime(s.t));
    label("trailDeaths", String(s.deaths));
    request = requestAnimationFrame(frame);
  }

  return { open, close, focus, summary,
    mute(value) { Sound.muted = value; },
    // 測試用：只能讀取，不能改變遊戲。
    state: () => ({ ...Core.clone(s), started, index }), level: () => level };
})();
