// 動態物件的繪圖：只讀取遊戲狀態，不影響規則。
// 圖案第一次用到時才畫成小張圖並快取，之後每幀只貼圖。
const Actors = (() => {
  "use strict";
  const { ink, gold, light, rect } = Px;
  const TAU = Math.PI * 2, DEAD = 0.55, RANGE = 440, FALL = Math.sqrt(2 * 88 / 1600);
  const { floor, round, sin, cos, abs, max, min, sqrt, PI } = Math;

  // 不用亂數產生器：同樣的輸入永遠得到同樣的 0..1。
  const hash = (i, k = 0) => { const v = sin(i * 127.1 + k * 311.7) * 43758.5453; return v - floor(v); };
  const mod = (a, b) => ((a % b) + b) % b;
  const even = v => 2 * round(v / 2);

  // ---------- 像素畫布：一格為 2x2，座標以碰撞範圍左上角為原點，可超出 pad 格 ----------
  const cache = new Map();
  function bake(key, w, h, pad, paint, outline = ink) {
    const old = cache.get(key);
    if (old) return old;
    const W = w + pad * 2, H = h + pad * 2, cells = new Array(W * H).fill(null), done = new Array(W * H).fill(null);
    const g = {
      w, h,
      get(x, y) { x += pad; y += pad; return x < 0 || y < 0 || x >= W || y >= H ? null : cells[y * W + x]; },
      set(c, x, y) {
        x = floor(x) + pad; y = floor(y) + pad;
        if (x >= 0 && y >= 0 && x < W && y < H) cells[y * W + x] = c;
      },
      rect(c, x, y, rw = 1, rh = 1) { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) g.set(c, x + i, y + j); },
      // 有明暗的方塊，ramp 由亮到暗四色。
      block(r, x, y, bw, bh) {
        g.rect(r[1], x, y, bw, bh);
        g.rect(r[2], x + bw - max(1, round(bw / 3)), y, max(1, round(bw / 3)), bh);
        g.rect(r[3], x, y + bh - 1, bw, 1);
        g.rect(r[0], x, y, bw, 1);
        g.rect(r[0], x, y, 1, max(1, bh - 1));
      },
      // 有明暗的橢圓，光從左上來，交界處用棋盤點過渡。
      oval(r, cx, cy, rx, ry, clip = 1e9) {
        for (let y = floor(cy - ry); y <= min(cy + ry, clip - 1); y++) for (let x = floor(cx - rx); x <= cx + rx; x++) {
          const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry;
          if (dx * dx + dy * dy > 1) continue;
          const v = dx * .9 + dy * 1.4 + ((x + y) & 1 ? .13 : -.13);
          g.set(r[v < -.85 ? 0 : v < .15 ? 1 : v < .95 ? 2 : 3], x, y);
        }
      },
      poly(c, pts) {
        const ys = pts.map(p => p[1]);
        for (let y = floor(min(...ys)); y <= max(...ys); y++) {
          const xs = [], q = y + .5;
          pts.forEach(([x1, y1], i) => {
            const [x2, y2] = pts[(i + 1) % pts.length];
            if ((y1 <= q) !== (y2 <= q)) xs.push(x1 + (q - y1) / (y2 - y1) * (x2 - x1));
          });
          xs.sort((a, b) => a - b);
          for (let k = 0; k + 1 < xs.length; k += 2)
            for (let x = round(xs[k]); x < round(xs[k + 1]); x++) g.set(c, x, y);
        }
      },
      line(c, x1, y1, x2, y2, t = 1) {
        const n = max(abs(x2 - x1), abs(y2 - y1), 1);
        for (let i = 0; i <= n; i++) g.rect(c, round(x1 + (x2 - x1) * i / n), round(y1 + (y2 - y1) * i / n), t, t);
      },
      // 完成一個部位：描邊後疊到成品上，下一個部位會蓋在它前面。
      edge(c = ink) {
        const solid = (x, y) => { const v = g.get(x, y); return v && v !== ink; }, add = [];
        for (let y = -pad; c && y < h + pad; y++) for (let x = -pad; x < w + pad; x++)
          if (!g.get(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) add.push([x, y]);
        for (const [x, y] of add) g.set(c, x, y);
        cells.forEach((v, i) => { if (v) done[i] = v; cells[i] = null; });
      }
    };
    paint(g);
    g.edge(outline);
    const im = document.createElement("canvas");
    im.width = W * 2; im.height = H * 2; im.pad = pad * 2;
    const c = im.getContext("2d");
    done.forEach((color, i) => { if (color) rect(c, color, i % W * 2, floor(i / W) * 2, 2, 2); });
    cache.set(key, im);
    return im;
  }

  function put(c, im, x, y, flip = false) {
    x = round(x) - im.pad; y = round(y) - im.pad;
    if (!flip) return c.drawImage(im, x, y);
    c.save();
    c.translate(x + im.width, y);
    c.scale(-1, 1);
    c.drawImage(im, 0, 0);
    c.restore();
  }

  // 全白剪影，受擊閃光用。
  function white(im) {
    if (im.white) return im.white;
    const w = document.createElement("canvas");
    w.width = im.width; w.height = im.height; w.pad = im.pad;
    const c = w.getContext("2d");
    c.drawImage(im, 0, 0);
    c.globalCompositeOperation = "source-in";
    rect(c, "#fffbe8", 0, 0, w.width, w.height);
    return im.white = w;
  }

  // 光暈只畫一次，之後縮放貼上。
  function glow(c, color, x, y, rx, ry, alpha) {
    const key = "glow" + color;
    let im = cache.get(key);
    if (!im) {
      im = document.createElement("canvas");
      im.width = im.height = 64;
      Px.glow(im.getContext("2d"), 32, 32, 32, color, "ff");
      cache.set(key, im);
    }
    c.globalAlpha = alpha;
    c.drawImage(im, x - rx, y - ry, rx * 2, ry * 2);
    c.globalAlpha = 1;
  }

  // ---------- 天氣 ----------
  const WEATHER = {
    snow: (c, i, a, b, n) => {
      rect(c, "#ffffff", even(mod(a * 960 + sin(n * .7 + i) * 18 - n * 10, 960)), even(mod(b * 540 + n * (22 + a * 22), 548) - 4), i % 5 ? 2 : 4, i % 5 ? 2 : 4);
    },
    ember: (c, i, a, b, n) => {
      rect(c, i % 3 ? "#ff8a3a" : "#ffd060", even(mod(a * 960 + sin(n + i) * 14, 960)), even(540 - mod(b * 540 + n * (18 + a * 30), 548)), 2, i % 4 ? 2 : 4);
    },
    spore: (c, i, a, b, n) => {
      c.globalAlpha *= .5 + .5 * sin(n * 1.6 + i * 2);
      rect(c, i % 3 ? "#9dffd8" : "#ffc4f4", even(mod(a * 960 + sin(n * .5 + i) * 26, 960)), even(540 - mod(b * 540 + n * (6 + a * 10), 548)), i % 4 ? 2 : 4, i % 4 ? 2 : 4);
    },
    bubble: (c, i, a, b, n) => {
      const x = even(a * 960 + sin(n * 1.4 + i) * 6), y = even(540 - mod(b * 540 + n * (20 + a * 24), 552)), r = i % 4 ? 2 : 4;
      c.fillStyle = "#c8fbff";
      c.fillRect(x, y - 2, r, 2); c.fillRect(x, y + r, r, 2); c.fillRect(x - 2, y, 2, r); c.fillRect(x + r, y, 2, r);
    },
    rain: (c, i, a, b, n) => {
      const y = mod(b * 540 + n * (420 + a * 160), 570) - 20;
      rect(c, "#a8c8ff", even(mod(a * 960 - y * .12, 960)), even(y), 2, 12);
    },
    leaf: (c, i, a, b, n) => {
      const x = even(mod(a * 960 + n * (14 + b * 16) + sin(n * 1.2 + i) * 16, 976) - 8), y = even(mod(b * 540 + n * (16 + a * 12), 556) - 8), f = floor(n * 3 + i) % 2;
      rect(c, i % 3 ? "#b9d977" : "#e6d67c", x, y, f ? 6 : 2, 2);
      rect(c, "#7fa850", x + 2, y + 2, f ? 2 : 4, 2);
    },
    dust: (c, i, a, b, n) => {
      rect(c, "#ffe6b0", even(mod(a * 1000 + n * (40 + b * 50), 1000) - 20), even(b * 540 + sin(n + i) * 8), i % 3 ? 4 : 10, 2);
    },
    star: (c, i, a, b, n) => {
      if (i < 2) { // 偶爾劃過的流星
        const p = mod(n / 7 + a, 1) * 9;
        if (p < 1) for (let k = 0; k < 7; k++) rect(c, "#e8f4ff", even(a * 700 + p * 260 - k * 6), even(20 + b * 90 + p * 70 - k * 2), 6, 2);
        return;
      }
      c.globalAlpha *= max(0, sin(n * (1 + a) + i * 3));
      const x = even(a * 960), y = even(b * 540);
      rect(c, "#f4f0ff", x, y, 2, 2);
      if (i % 5 === 0) { rect(c, "#cfc4ff", x - 2, y, 6, 2); rect(c, "#cfc4ff", x, y - 2, 2, 6); }
    }
  };
  function weather(c, kind, now) {
    const fn = WEATHER[kind];
    if (!fn) return;
    const alpha = kind === "rain" ? .28 : kind === "bubble" || kind === "dust" ? .3 : .5;
    for (let i = 0; i < 40; i++) { c.globalAlpha = alpha; fn(c, i, hash(i, 1), hash(i, 2), now); }
    c.globalAlpha = 1;
  }

  // ---------- 平台 ----------
  function mover(c, s, key, m, t) {
    // 軌道：讓人看出會移動到哪裡。
    for (let x = even(m.x1) + 4; x < m.x2 - 4; x += 12) { rect(c, "#1b183288", x, m.y + 4, 6, 4); rect(c, "#ffffff55", x + 1, m.y + 5, 4, 2); }
    const x = round(Core.moverX(m, t)), w = m.w / 2;
    const im = bake(`mover${key}${m.w}`, w, 6, 4, g => {
      for (const k of [6, w - 12]) { g.rect("#4a4668", k, 6, 6, 1); g.rect("#8f8ab0", k, 6, 2, 1); g.rect("#ffb347", k + 1, 7, 4, 1); }
      g.rect(s.soil[0], 1, 1, w - 2, 4);
      g.rect(s.soilLight, 1, 3, w - 2, 1);
      for (let i = 4; i < w - 4; i += 7) g.rect(s.soilDark, i, 4, 3, 1);
      g.rect(s.top[1], 1, 0, w - 2, 2);
      g.rect(s.top[2], 1, 0, w - 2, 1);
      g.rect(s.top[0], 1, 2, w - 2, 1);
      for (const k of [0, w - 4]) { g.rect(ink, k, 0, 4, 6); g.rect(gold, k + 1, 1, 2, 4); g.rect(light, k + 1, 1, 1, 2); }
    });
    c.globalAlpha = .5 + .3 * sin(t * 14);
    for (const k of [18, m.w - 18]) rect(c, "#ffcf66", x + k - 3, m.y + 16, 6, 4);
    c.globalAlpha = 1;
    put(c, im, x, m.y);
  }

  const JAG = [0, 1, 0, -1, 0, 1];
  function slab(s, key, w, only, hot) {
    const n = max(2, round(w / 8));
    return bake(`slab${key}${w}|${only}|${hot}`, w, 6, 1, g => {
      const part = (x, y) => max(0, min(n - 1, floor((x + JAG[y]) / w * n)));
      for (let y = 0; y < 6; y++) for (let x = 0; x < w; x++) {
        const k = part(x, y);
        if (only >= 0 && k !== only) continue;
        const crack = x > 0 && part(x - 1, y) !== k;
        const edge = x === 0 || x === w - 1 || y === 5;
        let color = y === 0 ? s.top[2] : y === 1 ? s.top[1] : y === 2 ? s.top[0] : s.soilLight;
        if (y > 2 && hash(x * 7 + y, 5) > .6) color = s.soil[0];
        if (y > 1 && hash(k, 3) > .7 && x === floor((k + .5) * w / n) + (y & 1)) color = ink;
        g.set(crack ? (hot ? "#ff6a2e" : ink) : edge ? ink : color, x, y);
      }
    }, null);
  }
  function crumble(c, s, key, o, at, t) {
    const w = o.w / 2, age = at < 0 ? 1e9 : t - at, n = max(2, round(w / 8));
    const { CRUMBLE_HOLD: hold, CRUMBLE_BACK: back } = Core;
    if (Core.crumbleSolid(at, t)) {
      const held = age < hold;
      put(c, slab(s, key, w, -1, held), o.x + (held ? (floor(age * 40) % 2 ? 2 : -2) : 0), o.y + (held && floor(age * 25) % 2 ? 1 : 0));
      if (held) for (let i = 0; i < 6; i++) {
        const p = mod(age * 3 + i / 6, 1);
        rect(c, i % 2 ? s.soilLight : s.top[1], even(o.x + 4 + hash(i, 8) * (o.w - 10)), even(o.y + 12 + p * 24), 4, 4);
      }
      if (!held && age < back + .3) { // 剛長回來的閃光
        c.globalAlpha = 1 - (age - back) / .3;
        rect(c, "#fffbe8", o.x, o.y, o.w, 12);
        c.globalAlpha = 1;
      }
      return;
    }
    const f = age - hold;
    if (f < .7) {
      c.globalAlpha = 1 - f / .7;
      for (let k = 0; k < n; k++) {
        const v = max(0, f - hash(k, 6) * .08), a = (hash(k, 7) - .5) * 5 * v, mx = o.x + (k + .5) * o.w / n, my = o.y + 6;
        c.save();
        c.translate(round(mx + (k - (n - 1) / 2) * 16 * v), round(my + 700 * v * v));
        c.rotate(a);
        c.drawImage(slab(s, key, w, k, true), round(o.x - 2 - mx), -8);
        c.restore();
      }
      c.globalAlpha = 1;
    }
    // 消失期間留下虛線位置，快恢復時變亮閃爍。
    const near = age > back - .5;
    c.globalAlpha = near ? (floor(age * 16) % 2 ? .9 : .45) : .4;
    c.fillStyle = near ? s.top[2] : "#ffffff";
    for (let x = 0; x < o.w; x += 10) { c.fillRect(o.x + x, o.y, 6, 2); c.fillRect(o.x + x, o.y + 10, 6, 2); }
    c.fillRect(o.x, o.y + 4, 2, 4); c.fillRect(o.x + o.w - 2, o.y + 4, 2, 4);
    c.globalAlpha = 1;
  }

  // ---------- 尖刺 ----------
  const STEEL = ["#ffffff", "#dfe6f5", "#9aa3c4", "#5f658c"];
  function spikes(c, o, down) {
    const w = floor(o.w / 2), n = max(1, round(w / 5.5));
    const im = bake(`spike${o.w}${down}`, w, 8, 1, g => {
      const Y = y => down ? 7 - y : y;
      for (let k = 0; k < n; k++) {
        const a = k * w / n, b = (k + 1) * w / n, m = (a + b) / 2;
        for (let y = 0; y < 7; y++) {
          const half = .5 + y / 6 * ((b - a) / 2 - .6);
          for (let x = floor(m - half + .5); x < floor(m + half + .5) || x === floor(m - half + .5); x++) {
            const r = x + .5 - m;
            g.set(y < 2 ? "#ff4040" : r < -.6 ? STEEL[0] : r < .7 ? STEEL[1] : STEEL[2], x, Y(y));
          }
        }
      }
      g.edge();
      g.rect(ink, 0, Y(7), w, 1);
      g.rect("#c22a3c", 1, Y(7), w - 2, 1);
    }, null);
    put(c, im, o.x, o.y);
  }

  // ---------- 火焰類圖案：以熱度場決定顏色 ----------
  const FIRE = ["#a81f2e", "#ee4426", "#ff8c2b", "#ffd24d", "#fffbe2"];
  const STYLE = {
    fire: { colors: FIRE, glow: "#ff7a2a" },
    bubble: { colors: ["#1f7fa8", "#38c6d2", "#8ff3ea", "#d8fff6", "#ffffff"], glow: "#7ff6ff" },
    laser: { colors: ["#a3104f", "#ff2468", "#ff6fa0", "#ffd0e2", "#ffffff"], glow: "#ff2f74" }
  };
  const jetStyle = theme => theme === "sea" ? "bubble" : theme === "neon" || theme === "space" ? "laser" : "fire";

  function column(style, f) {
    const { colors } = STYLE[style];
    return bake(`jet${style}${f}`, 9, 46, 4, g => {
      if (style === "laser") {
        for (let y = 0; y < 44; y++) for (let x = 0; x < 9; x++) {
          const d = abs(x - 4), wob = mod(y + f * 3, 12) < 3 ? 1 : 0;
          g.set(colors[d > 3 ? 0 : d > 2 ? 1 : d > 1 ? (wob ? 3 : 2) : 4], x, y);
        }
        return;
      }
      for (let y = -3; y < 46; y++) {
        const up = (46 - y) / 49, phase = y * .42 + f * PI / 2;
        const sway = sin(phase) * (.4 + up) * .8;
        const half = (style === "fire" ? 5 - up * .6 : 4.2 + up * .9) * min(1, (y + 4) / 9) + sin(phase * 1.7 + 1) * .55;
        for (let x = -3; x < 12; x++) {
          const d = abs(x + .5 - 4.5 - sway) / half;
          if (d > 1) continue;
          const heat = (1 - d) * (1.25 - up * .55) + sin(x * 2.1 + phase * 2) * .06;
          g.set(colors[heat < .16 ? 0 : heat < .36 ? 1 : heat < .6 ? 2 : heat < .82 ? 3 : 4], x, y);
        }
      }
      if (style === "bubble") for (let i = 0; i < 9; i++) {
        const y = mod(i * 5.3 - f * 1.3, 44), x = i % 2 ? 8 + hash(i, 4) * 2 : -1 - hash(i, 4) * 2;
        g.rect("#e8ffff", x, y, 2, 2); g.set("#5fd9e0", x + 1, y + 1);
      } else {
        g.rect(colors[1], 1 + f, -4, 1, 2); g.rect(colors[2], 7 - f, -2, 1, 2);
      }
    });
  }
  function vent(style) {
    return bake("vent" + style, 15, 6, 1, g => {
      if (style === "laser") {
        g.block(["#c9d3f0", "#8088b0", "#565c86", "#383b60"], 1, 2, 13, 3);
        g.rect(ink, 3, 1, 9, 2); g.rect("#ff2468", 4, 1, 7, 1); g.rect("#ffd0e2", 6, 1, 3, 1);
        g.rect(gold, 1, 4, 2, 1); g.rect(gold, 12, 4, 2, 1);
      } else {
        const r = style === "bubble" ? ["#e8b58e", "#b57a72", "#80506a", "#54385a"] : ["#b98d84", "#82585f", "#573b4c", "#38273a"];
        g.poly(r[2], [[0, 6], [2, 1], [13, 1], [15, 6]]);
        g.poly(r[1], [[1, 6], [3, 1], [6, 1], [5, 6]]);
        g.rect(r[0], 2, 1, 3, 1); g.rect(r[0], 11, 1, 2, 1);
        g.rect(ink, 4, 1, 7, 2); g.rect("#ff5a2a", 5, 2, 5, 1); g.rect("#ffc04a", 6, 2, 3, 1);
        g.rect(r[3], 8, 4, 2, 2);
      }
    });
  }
  function jet(c, theme, o, t) {
    const style = jetStyle(theme), phase = Core.jetPhase(o, t), { colors, glow: tint } = STYLE[style];
    const f = floor(t * 14) % 4, laser = style === "laser";
    if (phase === "on") {
      glow(c, tint, o.x, o.y - 46, 46, 66, .5);
      put(c, column(style, f), o.x - 9, o.y - 92);
      if (!laser) for (let i = 0; i < 6; i++) {
        const p = mod(t * 1.8 + i / 6, 1);
        rect(c, colors[2 + i % 3], even(o.x - 2 + sin(i * 2.4 + t * 3) * 14), even(o.y - 20 - p * 76), 4 - 2 * floor(p * 2), 4 - 2 * floor(p * 2));
      }
    } else if (phase === "warn") {
      const blink = floor(t * 18) % 2;
      glow(c, tint, o.x, o.y - 6, 26, 22, blink ? .8 : .4);
      if (laser) {
        c.globalAlpha = blink ? .95 : .4;
        rect(c, colors[1], o.x - 1, o.y - 90, 2, 86);
        c.globalAlpha = 1;
        rect(c, blink ? "#ffffff" : colors[1], o.x - 4, o.y - 12, 8, 4);
      } else for (let i = 0; i < 8; i++) {
        const p = mod(t * 1.5 + i / 8, 1), r = 4 + 2 * floor(p * 3), x = even(o.x + sin(i * 2.2 + p * 3) * 8), y = even(o.y - 10 - p * 50);
        c.globalAlpha = (1 - p) * .9;
        if (style === "bubble") { rect(c, ink, x - r / 2 - 2, y - 2, r + 4, r + 4); rect(c, "#d8fff6", x - r / 2, y, r, r); }
        else { rect(c, "#2c2638", x - r, y, r * 2, r * 2 - 2); rect(c, p < .35 ? "#ff8c2b" : "#b9aebb", x - r + 2, y + 2, r * 2 - 4, r); }
      }
      c.globalAlpha = 1;
    }
    if (laser) put(c, bake("lens", 11, 4, 1, g => {
      g.block(["#c9d3f0", "#8088b0", "#565c86", "#383b60"], 1, 0, 9, 3); g.rect("#ff2468", 3, 3, 5, 1);
    }), o.x - 11, o.y - 100);
    put(c, vent(style), o.x - 15, o.y - 8);
  }

  // ---------- 落下物 ----------
  function icicle(ice) {
    return bake("drop" + ice, 8, 15, 1, g => {
      const r = ice ? ["#ffffff", "#c8f4ff", "#76c8f0", "#3f86c8"] : ["#f0c8a8", "#b98585", "#7f5a74", "#553c5c"];
      for (let y = 0; y < 15; y++) {
        const half = max(.6, 4 * (1 - y / 15) + (y % 4 === 0 ? .4 : 0)), a = round(4 - half), b = max(a + 1, round(4 + half));
        for (let x = a; x < b; x++) { const q = (x - a) / (b - a); g.set(r[q < .25 ? 0 : q < .55 ? 1 : q < .8 ? 2 : 3], x, y); }
      }
      if (!ice) { g.rect("#ff7a5c", 2, 3, 2, 1); g.rect("#ffb08c", 5, 5, 1, 1); g.rect(r[3], 3, 8, 2, 1); }
      else g.rect("#ffffff", 3, 6, 1, 4);
      g.set("#ff4040", 4, 14); g.set("#ff4040", 4, 13);
    });
  }
  const covered = (level, x, y) => level.platforms.some(p => p.y === y && x >= p.x && x <= p.x + p.w);
  function chains(c, x, w, bottom) {
    for (const k of [x, x + w - 4]) for (let y = bottom - 8; y > -8; y -= 8) { rect(c, ink, k - 2, y, 8, 8); rect(c, y % 16 ? "#8f8ab0" : "#5c5880", k, y + 1, 4, 6); }
  }
  function drop(c, theme, level, o, t) {
    const ice = theme !== "sea", b = Core.dropBox(o, t), im = icicle(ice);
    if (!covered(level, o.x, o.top - 16)) { // 上方沒有樓板時，給它一個依附的東西
      if (!ice) chains(c, o.x - 18, 36, o.top - 8);
      put(c, bake("ledge" + ice, 28, 7, 1, g => {
        const r = ice ? ["#ffffff", "#dff2ff", "#a9cdec", "#7ba4d0"] : ["#d9a394", "#9a6f7c", "#694d68", "#473653"];
        g.oval(r, 8, 4, 7, 3.4); g.oval(r, 20, 4, 7, 3.4); g.oval(r, 14, 3.4, 8, 3.6);
        g.rect(r[3], 6, 6, 16, 1);
      }), o.x - 28, o.top - 10);
    }
    const cyc = (t + o.offset) % o.every, hitAt = o.every - .5 + sqrt(2 * (o.y - 30 - o.top) / 1500);
    const since = cyc >= hitAt ? cyc - hitAt : t + o.offset >= o.every ? cyc + o.every - hitAt : 9;
    if (since < .45) {
      const p = since / .45;
      c.globalAlpha = 1 - p * p;
      for (let i = 0; i < 9; i++) {
        const vx = (i - 4) * 16, h = 30 + hash(i, 9) * 44, x = even(o.x + vx * p * 1.6), y = even(o.y - 6 - h * 4 * p * (1 - p) * .8), z = i % 3 ? 4 : 6;
        rect(c, ink, x - 1, y - 1, z + 2, z + 2);
        rect(c, ice ? (i % 2 ? "#e6fbff" : "#76c8f0") : (i % 2 ? "#d9a394" : "#7f5a74"), x, y, z, z);
      }
      c.globalAlpha = 1;
    }
    if (b.gone) return;
    if (b.warn) { // 地面落點
      c.globalAlpha = floor(t * 14) % 2 ? .95 : .45;
      rect(c, ink, o.x - 13, o.y - 4, 26, 4);
      rect(c, "#ff4040", o.x - 12, o.y - 3, 24, 2);
      c.globalAlpha = 1;
    }
    const shake = b.warn && !b.falling ? (floor(t * 30) % 2 ? 2 : -2) : 0;
    if (b.falling) { c.globalAlpha = .4; rect(c, "#ffffff", o.x - 5, b.y - 22, 2, 18); rect(c, "#ffffff", o.x + 3, b.y - 30, 2, 26); c.globalAlpha = 1; }
    if (b.grow < 1) {
      const h = max(2, 2 * round(b.grow * 15));
      c.drawImage(im, 0, im.height - h - 2, im.width, h + 2, o.x - 10, b.y, im.width, h + 2);
    } else put(c, im, b.x + shake, b.y);
  }

  // ---------- 滾石 ----------
  const TURN = 16;
  function boulder(s, theme, k) {
    return bake(`ball${theme}${k}`, 16, 16, 0, g => {
      const ice = theme === "ice", neon = theme === "neon" || theme === "space";
      const r = ice ? ["#ffffff", "#cfeaff", "#8fbfe8", "#5b86bd"] : neon ? ["#dfe4ff", "#8d93c4", "#5a5e90", "#363a62"] : s.rock.slice(1);
      const hot = neon ? "#ff4fa8" : "#ff7a2e", core = neon ? "#ffd0e8" : "#ffd060";
      const a = -k / TURN * TAU, ca = cos(a), sa = sin(a);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const dx = x - 7.5, dy = y - 7.5, d = sqrt(dx * dx + dy * dy);
        if (d > 8.1) continue;
        if (d > 6.9) { g.set(ink, x, y); continue; }
        const u = dx * ca - dy * sa, v = dx * sa + dy * ca, ang = Math.atan2(v, u);
        const z = dx * .09 + dy * .13 + (hash(floor(u / 3) + 9, floor(v / 3) + 4) - .5) * .5;
        let color = r[z < -.65 ? 0 : z < .15 ? 1 : z < .75 ? 2 : 3];
        // 發亮裂縫會跟著滾動，方便看出方向與危險。
        const arm = abs(mod(ang + sin(d * .9) * .35, TAU / 3) - PI / 3) * d;
        if (arm < .8) color = d < 3.4 ? core : hot;
        g.set(color, x, y);
      }
    }, null);
  }
  function rolling(c, s, theme, level, b, t) {
    const top = b.y - 134;
    const wait = t < b.offset ? b.offset - t : b.every - (t - b.offset) % b.every, warn = wait < .5;
    if (!covered(level, b.from, top - 16)) chains(c, b.from - 18, 36, b.y - 126);
    const neon = theme === "neon" || theme === "space";
    const shake = warn ? (floor(t * 30) % 2 ? 1 : -1) : 0;
    put(c, bake(`hole${theme}`, 24, 24, 1, g => {
      const r = neon ? ["#c9d3f0", "#8088b0", "#565c86", "#383b60"] : s.rock.slice(1);
      g.oval(r, 12, 12, 12, 12);
      for (let i = 0; i < 10; i++) g.line(ink, round(11.5 + cos(i * TAU / 10) * 9), round(11.5 + sin(i * TAU / 10) * 9), round(11.5 + cos(i * TAU / 10) * 12), round(11.5 + sin(i * TAU / 10) * 12));
      for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
        const d = sqrt((x - 11.5) ** 2 + (y - 11.5) ** 2);
        if (d < 9) g.set(d > 8 ? ink : d > 6 ? "#2a2040" : "#0d0a1c", x, y);
      }
    }), b.from - 24 + shake, b.y - 128);
    if (warn) {
      const blink = floor(t * 14) % 2;
      glow(c, "#ff7a2e", b.from, b.y - 104, 24, 24, blink ? .9 : .5);
      rect(c, ink, b.from - 5, b.y - 118, 10, 28);
      rect(c, blink ? "#ffffff" : "#ff5038", b.from - 3, b.y - 116, 6, 14);
      rect(c, blink ? "#ffffff" : "#ff5038", b.from - 3, b.y - 98, 6, 6);
      for (let i = 0; i < 5; i++) {
        const p = mod(t * 2.4 + i / 5, 1);
        rect(c, s.rock[2], even(b.from - 18 + i * 8), even(b.y - 82 + p * 70 * p), 4, 4);
      }
    }
    const dir = b.to > b.from ? 1 : -1, roll = abs(b.to - b.from) / b.speed;
    for (const o of Core.boulderBoxes(b, t)) {
      const ground = o.y > b.y - 33;
      if (ground) {
        rect(c, "#1b183277", o.x + 2, b.y - 1, 28, 3);
        for (let i = 0; i < 4; i++) {
          const p = mod(t * 3 + i / 4, 1), z = 6 - 2 * floor(p * 3);
          c.globalAlpha = (1 - p) * .8;
          rect(c, s.rock[0], even(o.x + 16 - dir * (12 + p * 26)), even(b.y - 6 - p * 12 - i % 2 * 4), z, z);
        }
        c.globalAlpha = 1;
      }
      put(c, boulder(s, theme, mod(round(o.spin / TAU * TURN), TURN)), o.x, o.y);
    }
    // 滾到盡頭碎裂
    const gone = mod(t - b.offset - FALL - roll, b.every);
    if (t - b.offset > FALL + roll && gone < .4) burst(c, b.to, b.y - 16, gone / .4, [s.rock[1], s.rock[2], "#ff7a2e"], 10, 34);
  }

  function burst(c, x, y, p, colors, n, r, seed = 0) {
    c.globalAlpha = 1 - p * p;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + hash(i, 11 + seed) + seed, d = r * sqrt(p) * (.35 + hash(i, 12 + seed) * .9), z = (p < .4 ? 8 : p < .75 ? 6 : 4) - i % 2 * 2;
      const px = even(x + cos(a) * d - z / 2), py = even(y + sin(a) * d - z / 2 + p * p * 16);
      rect(c, ink, px - 2, py - 2, z + 4, z + 4);
      rect(c, colors[i % colors.length], px, py, z, z);
    }
    c.globalAlpha = 1;
  }

  // ---------- 小怪：一律面向右，f 為動作格 ----------
  const R = {
    green: ["#e8ffb0", "#8fe05a", "#4aa84a", "#2a6a48"],
    toxic: ["#f2ffa8", "#b8ec4a", "#6aae3c", "#3a6a3c"],
    pink: ["#ffe0f4", "#ff72c0", "#d83a96", "#8a2270"],
    red: ["#ffd0a0", "#ff6a48", "#d83a3e", "#8c2440"],
    cream: ["#fffbe0", "#ffe6b8", "#e0b088", "#a87468"],
    violet: ["#f0c8ff", "#b070e8", "#7a48b8", "#4a2c80"],
    stone: ["#e8e6f4", "#a9a8c6", "#74739a", "#4a4970"],
    metal: ["#f4f8ff", "#a8b4d8", "#6a749e", "#434a70"],
    dark: ["#8f98c4", "#565e8c", "#3a3f66", "#282a48"],
    bronze: ["#ffeaa0", "#e0a850", "#a86c40", "#6a4038"],
    yellow: ["#fff6b0", "#ffd040", "#d89028", "#8a5428"],
    space: ["#c8b8ff", "#7c68c8", "#513f94", "#33285e"],
    cyan: ["#ffffff", "#a8fff4", "#48d8e8", "#2888b8"]
  };
  // 憤怒的眼睛：斜眉、白底、紅瞳
  function eyes(g, x1, x2, y, size = 2) {
    for (const [x, d] of [[x1, 1], [x2, -1]]) {
      g.rect("#ffffff", x, y, size, size + 1);
      g.rect("#e0202c", x + 1, y + 1, size - 1, size);
      g.rect(ink, d > 0 ? x - 1 : x + 1, y - 1, size, 1);
      g.set(ink, d > 0 ? x + size - 1 : x, y);
    }
  }

  function slime(g, f, theme) {
    if (theme === "mushroom") {
      g.rect(R.cream[2], f ? 3 : 4, 10, 3, 2); g.rect(R.cream[2], f ? 10 : 9, 10, 3, 2);
      g.oval(R.cream, 8, 8, 5, 4);
      eyes(g, 7, 11, 8);
      g.edge();
      g.oval(R.red, 8, 6 + f * .5, 8, 6, 7 + f);
      for (const [x, y] of [[4, 3], [9, 1], [12, 4]]) { g.rect("#fffbe0", x, y + f, 2, 2); }
      g.rect(R.red[3], 1, 6 + f, 14, 1);
      return;
    }
    if (theme === "neon") {
      const y = f ? 2 : 1;
      g.block(R.pink, 2, y, 12, 11 - y);
      g.rect(R.pink[2], f ? 1 : 3, 11, 5, 1); g.rect(R.pink[2], f ? 10 : 9, 11, 5, 1);
      g.rect(ink, 5, y + 3, 9, 4); g.rect("#ff2030", 7, y + 4, 2, 2); g.rect("#ff2030", 11, y + 4, 2, 2);
      g.set("#6ff8ff", 3, y + 2); g.rect("#6ff8ff", 3, y + 7, 1, 2); g.rect("#ffffff", 6, 9, 1, 1); g.rect("#ffffff", 9, 9, 1, 1); g.rect("#ffffff", 12, 9, 1, 1);
      return;
    }
    const r = theme === "castle" ? R.toxic : theme === "space" ? R.violet : R.green, h = f ? 9 : 11;
    g.oval(r, 8, 12, 7.4, h, 12);
    g.rect(r[2], 1, 11, 14, 1);
    if (f) { g.set(r[1], 0, 11); g.set(r[1], 15, 11); }
    g.rect("#ffffff", 4, 14 - h, 2, 1); g.set("#ffffff", 3, 15 - h);
    eyes(g, 7, 11, 16 - h);
    g.rect(ink, 7, 10, 6, 1); g.set("#ffffff", 8, 10); g.set("#ffffff", 11, 10);
  }

  function spiny(g, f, theme) {
    if (theme === "sea") {
      for (let i = 0; i < 3; i++) { const k = (i + f) % 2; g.line(R.red[2], 5 - i, 7, 3 - i + k, 10); g.line(R.red[2], 12 + i, 7, 14 + i - k, 10); }
      g.line(R.red[2], 3, 5, 4, 6, 2); g.line(R.red[2], 13, 5, 12, 6, 2);
      g.edge();
      g.oval(R.red, 9, 6.5, 5.6, 3.6);
      for (const x of [6, 11]) { g.rect(R.red[1], x, 2, 1, 2); g.rect("#ffffff", x - (x < 9 ? 1 : 0), 0, 2, 2); g.set("#e0202c", x, 1); }
      for (const [x, d] of [[0, f], [14, 1 - f]]) { // 開合的大螯
        g.oval(R.red, x + 2, 3 + d, 2.4, 2.6);
        g.rect(ink, x + 1 + (x ? 0 : 1), d, 1, 2);
      }
      g.rect(ink, 7, 8, 4, 1); g.set("#ffffff", 8, 8); g.set("#ffffff", 10, 8);
      return;
    }
    const rows = [[2, 4], [5, 1], [9, 0], [13, 1], [16, 4]];
    const tip = theme === "neon" ? "#ff3f8c" : theme === "space" ? "#8ffcff" : "#ffffff";
    const r = theme === "neon" ? R.yellow : theme === "space" ? R.violet : ["#ffc4a0", "#c85a50", "#8c3444", "#582440"];
    for (const [x, y] of rows) {
      const bx = 9 + (x - 9) * .6;
      g.poly(theme === "space" ? "#48d8e8" : STEEL[1], [[bx - 2, 7], [x, y], [bx + 2, 7]]);
      g.rect(tip, min(16, x), y, 1, 2);
    }
    g.edge();
    if (theme === "neon") {
      g.block(r, 2, 5, 14, 4);
      for (let x = 3; x < 9; x += 3) g.line(ink, x, 7, x + 1, 6);
      g.rect(ink, 10, 5, 6, 3); g.rect("#ff2030", 12, 6, 3, 1); g.set("#ffffff", 14, 6);
      g.rect(ink, 1, 8, 16, 3);
      for (let i = 0; i < 4; i++) { g.rect("#8f98c4", 2 + i * 4, 9, 2, 1); g.set("#ffffff", 2 + i * 4 + f, 9); }
      return;
    }
    g.oval(r, 9, 9.5, 8, 5.5, 10);
    if (theme === "space") {
      g.rect(ink, 8, 6, 7, 4); g.rect("#ffffff", 9, 6, 5, 3); g.rect("#e0202c", 11 + f, 6, 2, 3);
    } else { eyes(g, 10, 14, 6); g.rect(ink, 11, 9, 4, 1); }
    for (let i = 0; i < 4; i++) g.rect(r[3], 2 + i * 4 + (i + f) % 2, 10, 2, 1);
  }

  function bat(g, f, theme) {
    if (theme === "sea") {
      const y = f ? 1 : -1;
      g.poly(R.yellow[2], [[5, 6], [0, 1 + y], [1, 6], [0, 11 + y]]);
      g.poly(R.yellow[1], [[4, 6], [0, 2 + y], [2, 6]]);
      g.poly(R.yellow[2], [[6, 3], [8, 0], [13, 2]]);
      g.oval(["#ffe6a0", "#ff9a3c", "#e05a34", "#94304a"], 10, 6.3, 6.6, 5);
      g.rect("#ffd9a8", 8, 9, 5, 1);
      g.poly(R.yellow[1], f ? [[5, 7], [9, 7], [6, 11]] : [[5, 7], [9, 6], [5, 9]]);
      g.rect("#ffffff", 11, 3, 3, 3); g.rect("#e0202c", 12, 4, 2, 2); g.rect(ink, 10, 2, 3, 1); g.set(ink, 13, 3);
      g.rect(ink, 11, 7, 6, 2); for (const x of [11, 13, 15]) g.set("#ffffff", x, 7); g.set("#ffffff", 12, 8); g.set("#ffffff", 14, 8);
      return;
    }
    if (theme === "neon") {
      g.line(R.metal[2], 3, 4, 13, 4, 1);
      for (const x of [3, 13]) { g.rect(R.metal[1], x, 2, 1, 3); g.rect(f ? "#8ffcff" : "#e8ffff", x - (f ? 3 : 1), 1, f ? 7 : 3, 1); }
      g.oval(["#ffffff", "#ffd040", "#e08a30", "#8a4a38"], 8.5, 6.5, 5.6, 4.4);
      g.rect(ink, 6, 5, 6, 4); g.rect("#ff2030", 7, 5, 4, 4); g.rect("#ffb0a0", 8 + f, 6, 2, 2);
      g.rect(R.metal[3], 4, 10, 1, 2); g.rect(R.metal[3], 12, 10, 1, 2);
      g.rect(f ? "#ff2468" : gold, 3, 6, 1, 2); g.rect(f ? gold : "#ff2468", 13, 6, 1, 2);
      return;
    }
    if (theme === "space") {
      g.oval(["#ffffff", "#c8fff0", "#78e0c8", "#48a0a8"], 8.5, 4.5, 4, 4.5, 6);
      g.oval(["#c8ff90", "#78d850", "#48a048", "#2a6040"], 8.5, 5, 2.6, 3, 6);
      g.rect("#e0202c", 7, 3, 1, 2); g.rect("#e0202c", 10, 3, 1, 2);
      g.oval(["#ffd8f4", "#e070d0", "#9c40a8", "#5c2878"], 8.5, 7.5, 8.4, 2.8);
      for (let i = 0; i < 4; i++) g.rect((i + f) % 2 ? "#fff48c" : "#ff3048", 2 + i * 4, 7, 2, 1);
      g.rect("#ffe070", 6, 10, 5, 1); g.rect(f ? "#ffffff" : "#ff9030", 7, 11, 3, 1);
      return;
    }
    const w = theme === "castle" ? ["#ff9ab0", "#e04868", "#a02c5c"] : ["#f0a0d8", "#b85ab0", "#743c88"];
    for (const m of [0, 1]) {
      const X = x => m ? 17 - x : x;
      const wing = f ? [[7, 4], [3, 4], [0, 8], [0, 12], [2, 10], [4, 12], [5, 9], [7, 10]] : [[7, 7], [4, 3], [0, 0], [0, 7], [2, 6], [3, 9], [5, 7], [7, 9]];
      g.poly(w[m ? 2 : 1], wing.map(([x, y]) => [X(x), y]));
      g.line(w[0], X(m ? 7 : 6), f ? 4 : 6, X(m ? 1 : 0), f ? 8 : 1);
    }
    g.edge();
    g.rect(R.violet[2], 6, 1, 2, 3); g.rect(R.violet[2], 10, 1, 2, 3);
    g.oval(R.violet, 9, 6.5, 3.6, 4.4);
    g.rect("#ffe84a", 7, 5, 2, 2); g.rect("#ffe84a", 10, 5, 2, 2); g.set("#e0202c", 8, 6); g.set("#e0202c", 11, 6);
    g.rect(ink, 7, 8, 5, 1); g.set("#ffffff", 7, 9); g.set("#ffffff", 11, 9);
  }

  // 巨人共用骨架：腳、手臂前後擺動；頭與裝飾各自畫。
  function limbs(g, r, f, foot) {
    for (const [x, lift] of [[3, f ? 2 : 0], [12, f ? 0 : 2]]) {
      g.block(r, x + 1, 38, 6, 13 - lift);
      g.rect(r[3], x + 1, 44 - lift, 6, 1);
      g.block(foot || r, x - 1, 51 - lift, 9, 5);
    }
    g.edge();
  }
  function arms(g, r, f, fist, w = 5) {
    for (const [x, d] of [[0, f ? 1 : -1], [22 - w, f ? -1 : 1]]) {
      g.block(r, x, 20, w, 12);
      g.rect(ink, x, 32, w, 1);
      g.block(r, x, 33 + d, w, 7);
      g.block(fist || r, x, 40 + d, w, 5);
      g.rect(ink, x + 1, 43 + d, 1, 2); g.rect(ink, x + 3, 43 + d, 1, 2);
    }
    g.edge();
  }
  function golem(g, f, theme, s) {
    if (theme === "castle") {
      const r = R.stone, m = ["#c05878", "#803458"];
      for (const k of [0, 1]) { // 收起的翅膀
        const X = x => k ? 22 - x : x;
        g.poly(m[k], [[8, 18], [3, 9 - f], [-1, 3 - f], [-2, 24], [-1, 47], [2, 40], [4, 46], [7, 36]].map(([x, y]) => [X(x), y]));
        g.line(r[1], X(k ? 1 : 0), 4 - f, X(k ? 5 : 4), 17); g.line(r[2], X(k ? 1 : 0), 5 - f, X(k ? 2 : 1), 38);
      }
      g.edge();
      limbs(g, r, f);
      for (const [x, l] of [[2, f ? 2 : 0], [11, f ? 0 : 2]]) for (let i = 0; i < 3; i++) g.rect("#fff4d0", x + 1 + i * 3, 55 - l, 1, 2);
      g.oval(r, 11, 28, 8.5, 13);
      g.rect(r[3], 11, 23, 1, 14); g.rect(r[3], 6, 27, 10, 1); g.rect(r[3], 7, 32, 8, 1); g.rect(r[3], 8, 36, 7, 1);
      g.line(ink, 5, 21, 8, 25); g.line(ink, 8, 25, 7, 28);
      g.edge();
      arms(g, r, f);
      for (const x of [0, 17]) for (let i = 0; i < 3; i++) g.rect("#fff4d0", x + i * 2, 45 + (f ? 1 : -1) * (x ? -1 : 1), 1, 2);
      g.poly("#fff0c8", [[4, 9], [1, 4], [2, 0], [4, 4], [8, 7]]); g.poly("#d8b890", [[18, 9], [21, 4], [20, 0], [18, 4], [14, 7]]);
      g.edge();
      g.oval(r, 11, 11.5, 7, 7);
      g.rect(r[3], 5, 8, 12, 1);
      g.poly(ink, [[5, 9], [10, 11], [10, 13], [5, 12]]); g.poly(ink, [[18, 9], [13, 11], [13, 13], [18, 12]]);
      g.rect("#ff3030", 6, 10, 3, 2); g.rect("#ff3030", 14, 10, 3, 2); g.set("#ffe070", 8, 11); g.set("#ffe070", 14, 11);
      g.rect(ink, 6, 15, 11, 2); for (const x of [6, 9, 13, 16]) g.rect("#ffffff", x, 15, 1, 2);
      return;
    }
    if (theme === "neon") {
      const r = R.metal, d = R.dark;
      limbs(g, d, f, r);
      g.rect("#ff3f9c", 5, 47, 3, 1); g.rect("#ff3f9c", 14, 47, 3, 1);
      g.block(r, 4, 19, 14, 18); g.block(d, 6, 37, 10, 3);
      g.rect(ink, 7, 23, 8, 8); g.rect("#28b8d8", 8, 24, 6, 6); g.rect("#a8fff4", 9, 25, 4, 4); g.rect("#ffffff", 10, 26, f ? 2 : 1, 2);
      for (let x = 5; x < 17; x += 4) { g.rect(gold, x, 34, 2, 2); g.rect(ink, x + 2, 34, 2, 2); }
      g.edge();
      arms(g, d, f, r);
      g.rect("#ff3f9c", 1, 24, 3, 1); g.rect("#ff3f9c", 18, 24, 3, 1);
      g.block(R.yellow, 0, 16, 7, 6); g.block(R.yellow, 15, 16, 7, 6);
      g.line(ink, 2, 20, 4, 18); g.line(ink, 17, 20, 19, 18);
      g.edge();
      g.rect(d[1], 9, 14, 4, 3);
      g.rect(r[2], 5, 0, 1, 5); g.rect(r[2], 16, 0, 1, 5); g.rect(f ? "#ff2030" : "#ffd0c0", 5, 0, 1, 2); g.rect(f ? "#ffd0c0" : "#ff2030", 16, 0, 1, 2);
      g.block(r, 3, 4, 16, 11);
      g.rect(ink, 4, 7, 15, 4); g.rect("#ff2030", 5, 8, 13, 2); g.rect("#fff0b0", 12 + f * 2, 8, 3, 2);
      for (let x = 6; x < 17; x += 2) g.rect(ink, x, 12, 1, 2);
      return;
    }
    if (theme === "sea") {
      const r = R.bronze, coral = ["#ffd0c0", "#ff7a78", "#d84868", "#8c2c58"];
      limbs(g, r, f);
      for (const x of [5, 14]) g.rect("#3cb890", x, 45, 1, 5);
      g.oval(r, 11, 28, 8.6, 12.5);
      g.rect(r[3], 4, 24, 14, 1); g.rect(r[3], 4, 33, 14, 1);
      g.oval(["#ffffff", "#a8fff4", "#38c8c8", "#207890"], 11, 28.5, 3.6, 3.6); g.rect("#ffffff", 10, 26, 1, 2);
      g.poly("#3cb890", [[4, 36], [18, 36], [16, 43], [14, 39], [12, 45], [9, 39], [7, 44]]);
      g.edge();
      arms(g, r, f);
      // 三叉戟
      const k = f ? -1 : 1;
      g.rect(ink, 18, 8 + k, 3, 47); g.rect("#fff0b0", 19, 9 + k, 1, 45);
      g.rect(ink, 15, 7 + k, 9, 3); g.rect(STEEL[1], 16, 8 + k, 7, 1);
      for (const x of [16, 19, 22]) { g.rect(ink, x - 1, k, 3, 8); g.rect(STEEL[0], x, 1 + k, 1, 7); }
      g.rect(r[1], 17, 41 + k, 5, 3); g.rect(r[3], 17, 44 + k, 5, 1);
      g.rect(coral[1], 3, 1, 2, 7); g.rect(coral[1], 1, 3, 2, 2); g.rect(coral[2], 7, 0, 2, 7); g.rect(coral[1], 11, 1, 2, 6); g.rect(coral[2], 13, 2, 2, 2);
      g.edge();
      g.oval(r, 8.5, 12, 7.5, 7);
      g.rect(ink, 4, 9, 11, 5); g.rect("#ffe84a", 5, 10, 9, 3); g.rect("#ffffff", 5, 10, 9, 1); g.rect("#c01838", 9 + f, 9, 3, 5);
      g.poly(r[3], [[2, 8], [16, 6], [16, 9], [9, 10]]);
      g.rect(ink, 4, 15, 10, 2); for (let x = 5; x < 14; x += 2) g.set("#ffffff", x, 15 + (x >> 1) % 2);
      return;
    }
    const cry = theme === "space", r = cry ? R.space : (s.rock || R.stone).slice(1);
    limbs(g, r, f);
    if (cry) for (const [x, y, h] of [[2, 18, 11], [5, 18, 15], [19, 18, 12], [16, 18, 14]]) {
      g.poly("#48d8e8", [[x - 2, y], [x, y - h], [x + 2.5, y]]); g.rect("#e0ffff", x - 1, y - h + 4, 1, h - 4);
    }
    g.edge();
    g.block(r, 3, 18, 16, 22);
    g.line(ink, 6, 32, 9, 36); g.line(ink, 9, 36, 14, 34); g.line(r[3], 14, 21, 17, 26);
    const c = cry ? ["#ffffff", "#ff9cf0", "#e048c8", "#7c2890"] : ["#fff0a0", "#ff9a3c", "#e04a2c", "#7c2438"];
    g.rect(ink, 7, 23, 8, 8); g.oval(c, 11, 27, 3.6, 3.6);
    g.edge();
    arms(g, r, f);
    g.block(r, 0, 16, 7, 6); g.block(r, 15, 16, 7, 6);
    if (!cry) { g.rect("#7cae4c", 0, 16, 6, 1); g.rect("#7cae4c", 16, 16, 5, 1); }
    else { g.poly("#ff9cf0", [[7, 6], [11, 0], [15, 6]]); g.rect("#ffffff", 10, 2, 1, 4); }
    g.edge();
    g.block(r, 4, cry ? 5 : 2, 14, cry ? 11 : 14);
    g.rect(r[3], 4, 7, 14, 1);
    g.rect(ink, 5, 8, 12, 4);
    const e = cry ? "#8ffcff" : "#ffd040";
    g.poly(e, [[6, 8], [10, 10], [10, 11], [6, 11]]); g.poly(e, [[17, 8], [13, 10], [13, 11], [17, 11]]);
    g.rect(ink, 7, 13, 9, 2); for (let x = 8; x < 16; x += 3) g.set("#ffffff", x, 13);
  }

  function boss(g, f) {
    const a = ["#a898e8", "#5c4ca8", "#3c2e78", "#261c50"], cape = ["#ff6078", "#c82850", "#841c4c"], y = ["#fff8c0", "#ffd040", "#d08828", "#8a5028"];
    // 斗篷
    g.poly(cape[2], [[7, 18], [25, 18], [32 + f, 59], [27, 57], [23, 61], [16, 57], [9, 61], [5, 57], [-1 - f, 59]]);
    g.poly(cape[1], [[7, 18], [11, 18], [7, 58], [5, 57], [-1 - f, 59]]);
    g.line(cape[0], 7, 20, 1, 54);
    g.line(cape[1], 25, 26, 28 + f, 56);
    g.edge();
    for (const [x, l] of [[8, f ? 2 : 0], [17, f ? 0 : 2]]) {
      g.block(a, x, 42, 7, 13 - l); g.rect(y[1], x, 47 - l, 7, 1); g.block(y, x - 2, 55 - l, 10, 6);
    }
    g.edge();
    g.block(a, 7, 22, 18, 22);
    g.poly(y[1], [[7, 22], [25, 22], [16, 33]]); g.poly(a[2], [[10, 22], [22, 22], [16, 30]]);
    g.rect(y[1], 7, 40, 18, 3); g.rect(y[0], 7, 40, 18, 1); g.rect(ink, 14, 39, 5, 5); g.rect("#ff3048", 15, 40, 3, 3); g.set("#ffffff", 15, 40);
    // 胸口的星核
    g.rect(ink, 13, 25, 7, 7); g.rect("#48d8e8", 14, 28, 5, 1); g.rect("#48d8e8", 16, 26, 1, 5); g.rect("#ffffff", f ? 15 : 16, 28, f ? 3 : 1, 1); g.rect("#a8fff4", 15, 27, 3, 3); g.set("#ffffff", 16, 28);
    g.edge();
    for (const [x, d] of [[1, f ? 1 : -1], [25, 0]]) {
      g.block(a, x, 24, 6, 16 + d); g.rect(y[1], x, 34 + d, 6, 2); g.block(["#ffd0e0", "#d868a0", "#983c80", "#5c2460"], x, 39 + d, 6, 5);
      for (let i = 0; i < 3; i++) g.rect("#fff4d0", x + i * 2, 44 + d, 1, 2);
    }
    g.edge();
    // 尖刺肩甲
    for (const [x, m] of [[4, -1], [28, 1]]) {
      g.poly("#fff4d0", [[x - 3, 20], [x + m * 3, 12], [x + 3, 20]]);
      g.oval(y, x, 22, 5, 4);
    }
    // 權杖
    g.rect(ink, 28, 17, 3, 44); g.rect(y[1], 29, 17, 1, 43);
    g.oval(["#ffffff", "#ffb0f0", "#e048c8", "#7c2890"], 29.5, 13.5, 3, 4); g.rect("#ffffff", 28, 11 + f, 1, 2);
    g.edge();
    // 角與臉
    g.poly("#fff0c8", [[10, 15], [4, 14], [2, 6], [5, 9], [10, 10]]); g.poly("#d8b890", [[22, 15], [27, 13], [28, 5], [25, 9], [22, 10]]);
    g.edge();
    const skin = ["#ffb0d0", "#c850a0", "#8a3088", "#561c60"];
    g.block(skin, 9, 9, 14, 12); g.rect(skin[2], 11, 21, 10, 1); g.rect(skin[3], 13, 22, 6, 1);
    g.poly(ink, [[9, 11], [15, 14], [15, 16], [9, 15]]); g.poly(ink, [[23, 11], [17, 14], [17, 16], [23, 15]]);
    g.rect("#ffe84a", 10, 13, 4, 2); g.rect("#ffe84a", 18, 13, 4, 2); g.rect("#ff2030", 12, 13, 1, 2); g.rect("#ff2030", 19, 13, 1, 2);
    g.rect(ink, 11, 17, 10, 3); for (let x = 11; x < 21; x += 2) g.set("#ffffff", x, 17); g.set("#ffffff", 12, 19); g.set("#ffffff", 19, 19);
    g.edge();
    // 王冠
    g.rect(y[1], 8, 6, 16, 4); g.rect(y[0], 8, 6, 16, 1); g.rect(y[2], 8, 9, 16, 1);
    for (const x of [8, 12, 16, 20]) g.poly(y[1], [[x, 6], [x + 2, x === 12 || x === 16 ? 0 : 1], [x + 4, 6]]);
    g.rect(y[0], 9, 3, 1, 3); g.rect(y[0], 13, 2, 1, 4);
    g.rect("#ff3048", 15, 7, 2, 2); g.rect("#48d8e8", 11, 7, 1, 2); g.rect("#48d8e8", 20, 7, 1, 2);
  }

  const PAINT = { slime, spiny, bat, golem, boss };
  const FPS = { slime: 5, spiny: 9, bat: 8, golem: 3, boss: 3 };
  const enemyImage = (e, f, theme, s) =>
    bake(`${e.type}${theme}${f}`, e.w / 2, e.h / 2, 2, g => PAINT[e.type](g, f, theme, s));

  // 記住血量變化的時間，用來畫受擊閃光與消滅爆散。
  const seen = { level: null, t: 0, hp: [], at: [], box: [] };
  function enemies(c, s, skin, level) {
    const { t } = s, { theme } = level;
    if (seen.level !== level || t < seen.t) Object.assign(seen, { level, hp: [...s.hp], at: [], box: [] });
    seen.t = t;
    level.enemies.forEach((e, i) => {
      if (s.hp[i] < seen.hp[i]) { seen.at[i] = t; seen.box[i] = Core.enemyBox(e, t); }
      seen.hp[i] = s.hp[i];
      const since = seen.at[i] === undefined ? 9 : t - seen.at[i], im = enemyImage(e, floor(t * FPS[e.type] + e.offset) % 2, theme, skin);
      if (s.hp[i] <= 0) {
        if (since < .5) {
          const b = seen.box[i], p = since / .5;
          if (p < .35) { c.globalAlpha = 1 - p * 2; put(c, white(im), b.x, b.y, b.dir < 0); }
          for (let y = b.h > 60 ? 24 : b.h / 2; y < b.h; y += 34) burst(c, b.x + b.w / 2, b.y + y, p, ["#fffbe2", "#ffd24d", "#ff8c2b", "#ee4426"], 9, max(30, b.w), y);
        }
        return;
      }
      const b = Core.enemyBox(e, t), tall = e.hp > 1;
      if (!e.fly) rect(c, "#1b183277", b.x + 1, e.y - 1, b.w - 2, 3);
      if (tall) glow(c, "#ff3850", b.x + b.w / 2, b.y + b.h / 2, b.w * .95, b.h * .66, .34 + .08 * sin(t * 4));
      put(c, since < .3 && floor(since * 20) % 2 === 0 ? white(im) : im, b.x, b.y, b.dir < 0);
      if (tall) {
        const x = round(b.x + b.w / 2 - e.hp * 7), y = b.y - 16;
        rect(c, ink, x - 2, y - 2, e.hp * 14 + 2, 12);
        for (let k = 0; k < e.hp; k++) {
          const on = k < s.hp[i];
          rect(c, on ? "#ff3d4c" : "#4a4260", x + k * 14, y, 12, 8);
          if (on) { rect(c, "#ffb0a0", x + k * 14, y, 12, 2); rect(c, "#a81f3a", x + k * 14, y + 6, 12, 2); }
        }
      }
    });
  }

  // ---------- 旗子（同第一版） ----------
  function flag(c, { x, y }, t) {
    for (let i = 0; i < 40; i += 2) {
      const wave = 2 * round(1.4 * sin(i / 8 - t * 5)), h = 24 - max(0, (i - 28) / 2), top = y + 8 + wave + (24 - h) / 2;
      rect(c, "#4a203e", x + 6 + i, top - 2, 4, h + 4);
      for (let j = 0; j < 3; j++)
        rect(c, (floor(i / 8) + j) % 2 ? "#ff4150" : "#fff4cb", x + 6 + i, top + j * 8, 2, min(8, h - j * 8));
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 4.6, sx = x + round(cos(a) * 35) + 12, sy = y + 16 + round(sin(a) * 40), r = round(2 + 2 * sin(t * 4 + i));
      rect(c, gold, sx - r, sy, r * 2 + 2, 2);
      rect(c, light, sx, sy - r, 2, r * 2 + 2);
    }
  }

  // ---------- 角色（同第一版，先畫成小圖） ----------
  function heroImage(pose) {
    const key = "hero" + pose, old = cache.get(key);
    if (old) return old;
    const im = document.createElement("canvas");
    im.width = 48; im.height = 48; im.pad = 10;
    const c = im.getContext("2d"), H = HERO, { hero } = H, air = pose === "jump", walking = pose === "walk";
    c.translate(10, 10);
    Px.sprite(c, H.helmet, hero);
    if (pose.startsWith("climb")) {
      const phase = Number(pose[5]);
      Px.sprite(c, H.back, hero, 0, 14);
      for (let side = 0; side < 2; side++) {
        const hand = side === phase ? 14 : 24, foot = side === phase ? 32 : 28;
        rect(c, ink, side * 22, hand, 6, 10); rect(c, light, side * 22 + 2, hand + 2, 2, 4);
        rect(c, ink, 4 + side * 12, foot, 8, 8); rect(c, "#cf7743", 6 + side * 12, foot + 4, 4, 2);
      }
    } else {
      const flutter = walking || air ? -2 : 2, arm = walking ? 6 : 12;
      rect(c, hero.d, -6, 22 + flutter, 12, 6);
      rect(c, hero.r, -8, 22 + flutter, 14, 4);
      Px.sprite(c, H.face, hero, 0, 14);
      Px.sprite(c, H.torso, hero, 0, 22);
      Px.sprite(c, air ? H.leap : walking ? H.stride : H.boots, hero, 0, 32);
      rect(c, ink, arm, 26, 8, 8); rect(c, hero.c, arm + 2, 26, 4, 4); rect(c, light, arm + 2, 30, 4, 2);
      if (air) { rect(c, ink, 24, 18, 6, 10); rect(c, light, 26, 20, 2, 4); }
    }
    cache.set(key, im);
    return im;
  }
  function player(c, s) {
    const x = round(s.x), y = round(s.y), flip = s.facing < 0;
    if (s.dead > 0) {
      const p = 1 - s.dead / DEAD, im = heroImage("jump");
      if (p < .5) { // 撞擊星芒
        const r = 14 + p * 50;
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8, z = p < .25 ? 6 : 4;
          rect(c, i % 2 ? "#fffbe2" : "#ff4040", even(x + 14 + cos(a) * r - z / 2), even(y + 20 + sin(a) * r - z / 2), z, z);
        }
      }
      c.save();
      c.globalAlpha = min(1, (1 - p) * 1.5);
      c.translate(round(x + 14 - s.facing * 46 * p), round(y + 20 - 150 * p * (1 - p) + 24 * p * p));
      c.rotate(-s.facing * round(p * 12) * PI / 6);
      c.scale(s.facing, 1);
      c.imageSmoothingEnabled = false;
      const hurt = p < .22 && floor(p * 30) % 2 === 0 ? white(im) : im;
      c.drawImage(hurt, -24, -30);
      if (hurt === im) { // 打叉的眼睛
        rect(c, "#fff7c9", -2, -6, 12, 6);
        for (const [i, j] of [[2, -6], [6, -6], [4, -4], [2, -2], [6, -2]]) rect(c, ink, i, j, 2, 2);
      }
      c.restore();
      return;
    }
    const pose = s.ladder >= 0 ? "climb" + mod(floor(s.y / 14), 2) : !s.onGround ? "jump" : s.vx && floor(s.t * 10) % 2 ? "walk" : "stand";
    const faint = s.safe > 0 && floor(s.safe * 14) % 2;
    if (s.onGround) rect(c, "#28193177", x - 2, y + 38, 32, 2);
    if (faint) c.globalAlpha = .35;
    const im = heroImage(pose);
    // 圖的左右留白都是 10，翻轉後仍對齊碰撞範圍。
    put(c, im, x, y, flip);
    c.globalAlpha = 1;
    if (s.cooldown > 0) {
      const w = 2 * round(13 * (1 - s.cooldown / Core.COOLDOWN));
      rect(c, ink, x - 1, y - 12, 30, 7);
      rect(c, "#5a4a5c", x + 1, y - 10, 26, 3);
      rect(c, "#ff8c2b", x + 1, y - 10, w, 3);
      rect(c, "#ffd24d", x + 1, y - 10, w, 1);
    }
  }

  // ---------- 烈焰衝擊波：往前捲的巨浪，浪頭像張口的火獸 ----------
  function flame(f) {
    return bake("wave" + f, 34, 37, 4, g => {
      const q = f * PI / 2, w = (k, a = 1) => sin(q + k) * a;
      const blobs = [
        [3, 32, 8], [9, 28, 11], [12, 22, 12], [15, 15, 12], [20, 10.5, 11], [25.5, 10.5, 8.5], [29.5, 14, 5.5], [31.5, 17 + w(2, .5), 3.6],
        [14, 31, 10], [21, 32, 9], [27, 33, 7], [32, 34.5, 4.5]
      ];
      // 往後上方飄的火舌：由粗到細的一串圓
      for (const [bx, by, dx, dy, r, k] of [[7, 26, -11, -2, 6, 0], [9, 19, -11, -7, 6.5, 2], [12, 12, -11, -10, 6.5, 4], [18, 6, -9, -9, 6, 1], [25, 6, -7, -8, 5, 3]])
        for (let i = 0; i < 7; i++) { const p = i / 6; blobs.push([bx + dx * p, by + dy * p + sin(q + k + p * 4) * 1.6 * p, r * (1 - p * .8)]); }
      for (let y = -4; y < 37; y++) for (let x = -4; x < 38; x++) {
        let heat = 0;
        for (const [bx, by, r] of blobs) {
          const d = 1 - ((x + .5 - bx) ** 2 + (y + .5 - by) ** 2) / (r * r);
          if (d > 0) heat += d * d * min(1, r / 9);
        }
        if (heat < .04) continue;
        heat += (sin(x * .8 + y * .5 + q) + sin(y * .9 - x * .4 - q)) * .06 * min(1, heat * 2);
        g.set(FIRE[heat < .2 ? 0 : heat < .5 ? 1 : heat < .95 ? 2 : heat < 1.95 ? 3 : 4], x, y);
      }
      // 眼睛與獠牙
      g.poly("#7a1428", [[20, 8], [23, 9], [29, 13], [27, 15], [22, 13]]); g.rect("#ffffff", 24, 12, 3, 1); g.rect("#ffd24d", 23, 11, 2, 1);
      for (const x of [23, 27]) g.poly("#fffbe2", [[x, 18], [x + 3, 18], [x + 2, 23]]);
      for (const x of [24, 28]) g.poly("#fffbe2", [[x, 29], [x + 2, 25], [x + 3, 29]]);
    }, "#6a1230");
  }
  function wave(c, w, t) {
    const fade = max(0, min(1, (RANGE - w.far) / 150)), left = w.dir < 0, f = floor(t * 16);
    const x = w.x - 34, y = w.y - 34;
    glow(c, "#ff7a2a", w.x, w.y + 4, 78, 62, .6 * fade);
    for (let k = 3; k > 0; k--) if (w.far > k * 18) {
      c.globalAlpha = fade * (.42 - k * .1);
      put(c, flame(mod(f - k, 4)), x - w.dir * k * 20, y, left);
    }
    // 地面火痕
    for (let i = 0; i < 9; i++) {
      const d = 24 + i * 11, h = 4 + 2 * floor(hash(i + floor(t * 12), 20) * 5) - floor(i / 3) * 2;
      if (d > w.far + 20 || h < 2) continue;
      c.globalAlpha = fade * (1 - i / 10);
      rect(c, FIRE[1], even(w.x - w.dir * d - 5), w.y + 40 - h, 10, h);
      rect(c, FIRE[3], even(w.x - w.dir * d - 2), w.y + 40 - h / 2, 4, h / 2);
    }
    c.globalAlpha = fade;
    put(c, flame(f % 4), x, y, left);
    for (let i = 0; i < 16; i++) {
      const p = mod(t * (1.6 + hash(i, 21)) + hash(i, 22), 1), z = p < .5 ? 4 : 2;
      c.globalAlpha = fade * (1 - p);
      rect(c, FIRE[2 + i % 3], even(w.x + w.dir * (16 - p * 92)), even(w.y + 34 - hash(i, 23) * 66 - p * 26), z, z);
    }
    c.globalAlpha = 1;
  }

  function draw(ctx, s, level, now) {
    const { theme } = level, { skin, weather: kind } = THEMES[theme], { t } = s;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    weather(ctx, kind, now);
    level.movers.forEach(m => mover(ctx, skin, theme, m, t));
    level.crumbles.forEach((o, i) => crumble(ctx, skin, theme, o, s.crumbled[i], t));
    level.spikes.forEach(o => spikes(ctx, o, false));
    level.hangs.forEach(o => spikes(ctx, o, true));
    level.jets.forEach(o => jet(ctx, theme, o, t));
    level.drops.forEach(o => drop(ctx, theme, level, o, t));
    level.boulders.forEach(o => rolling(ctx, skin, theme, level, o, t));
    enemies(ctx, s, skin, level);
    flag(ctx, level.flag, now);
    player(ctx, s);
    s.waves.forEach(w => wave(ctx, w, t));
    ctx.restore();
  }

  return { draw };
})();
