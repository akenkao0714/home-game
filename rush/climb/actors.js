// 動態物件的繪圖：只讀取遊戲狀態，不影響規則。
// 圖案第一次用到時才畫成小張圖並快取，之後每幀只貼圖。
const Actors = (() => {
  "use strict";
  const { ink, gold, light, rect } = Px;
  const TAU = Math.PI * 2, DEAD = 0.55, FALL = Math.sqrt(2 * 88 / 1600);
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

  // 衝刺殘影用的單色剪影。
  function tint(im) {
    if (im.tint) return im.tint;
    const w = document.createElement("canvas");
    w.width = im.width; w.height = im.height; w.pad = im.pad;
    const c = w.getContext("2d");
    c.drawImage(im, 0, 0);
    c.globalCompositeOperation = "source-in";
    rect(c, "#8ff3ea", 0, 0, w.width, w.height);
    return im.tint = w;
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

  // 吊刺：離地近的上面還有一段石柱，頂樓的用鐵鍊吊著。
  function hanging(c, skin, o) {
    const { rock } = skin, h = o.h - 16;
    if (h > 0) {
      if (o.y > 0 && o.y < 100) for (const x of [o.x + 16, o.x + o.w - 22]) for (let y = 0; y < o.y; y += 10) { rect(c, ink, x, y, 8, 10); rect(c, STEEL[1], x + 2, y + 2, 4, 5); }
      rect(c, ink, o.x, o.y, o.w, h + 2);
      rect(c, rock[2], o.x + 2, o.y + 2, o.w - 4, h - 2);
      for (let y = 0, n = 0; y < h - 4; y += 16, n++) {
        rect(c, rock[1], o.x + 2, o.y + 2 + y, o.w - 4, 2); rect(c, rock[3], o.x + 2, o.y + 16 + y, o.w - 4, 2);
        for (let x = n % 2 ? 18 : 34; x < o.w - 6; x += 32) rect(c, rock[3], o.x + x, o.y + 2 + y, 2, min(16, h - 2 - y));
      }
      rect(c, "#ffce3a", o.x + 2, o.y + h - 6, o.w - 4, 6); // 黃黑警示條
      for (let x = 2; x < o.w - 10; x += 16) rect(c, ink, o.x + x, o.y + h - 6, 8, 6);
    }
    spikes(c, { x: o.x, y: o.y + h, w: o.w }, true);
  }

  // ---------- 火焰類圖案：以熱度場決定顏色 ----------
  const FIRE = ["#a81f2e", "#ee4426", "#ff8c2b", "#ffd24d", "#fffbe2"];
  const STYLE = {
    fire: { colors: FIRE, glow: "#ff7a2a" },
    bubble: { colors: ["#1f7fa8", "#38c6d2", "#8ff3ea", "#d8fff6", "#ffffff"], glow: "#7ff6ff" },
    laser: { colors: ["#a3104f", "#ff2468", "#ff6fa0", "#ffd0e2", "#ffffff"], glow: "#ff2f74" },
    bolt: { colors: ["#3a4ce0", "#6c8cff", "#a8c4ff", "#e4eeff", "#ffffff"], glow: "#8ca8ff" }
  };
  const jetStyle = theme => theme === "sea" ? "bubble" : theme === "storm" ? "bolt" : theme === "neon" || theme === "space" ? "laser" : "fire";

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
      if (style === "bolt") { // 每一格的折線都不同，看起來會閃動
        const at = y => 4 + round((hash(floor(y / 6), f + 40) * (1 - y % 6 / 6) + hash(floor(y / 6) + 1, f + 40) * (y % 6 / 6)) * 8 - 4);
        for (const [c, w] of [[0, 3], [1, 2], [4, 1]]) for (let y = 0; y < 46; y++) g.rect(colors[c], at(y) - w + 1, y, w * 2 - 1, 1);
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
      if (style === "laser" || style === "bolt") {
        g.block(["#c9d3f0", "#8088b0", "#565c86", "#383b60"], 1, 2, 13, 3);
        g.rect(ink, 3, 1, 9, 2); g.rect(STYLE[style].colors[1], 4, 1, 7, 1); g.rect(STYLE[style].colors[3], 6, 1, 3, 1);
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
    const f = floor(t * 14) % 4, laser = style === "laser" || style === "bolt";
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
    if (laser) put(c, bake("lens" + style, 11, 4, 1, g => {
      g.block(["#c9d3f0", "#8088b0", "#565c86", "#383b60"], 1, 0, 9, 3); g.rect(colors[1], 3, 3, 5, 1);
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
    const ice = theme === "ice", b = Core.dropBox(o, t), im = icicle(ice);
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

  // 持盾兵：盾牌在前方，破盾後改舉劍。
  function knight(g, f, theme, s, on) {
    const a = theme === "dragon" ? R.red : theme === "storm" ? R.violet : R.metal, d = R.dark;
    g.poly(R.red[2], [[5, 11], [9, 11], [6, 28], [1 - f, 27]]);
    g.edge();
    for (const [x, l] of [[5, f ? 2 : 0], [11, f ? 0 : 2]]) { g.block(d, x, 22, 4, 8 - l); g.block(a, x - 1, 29 - l, 6, 3); }
    g.edge();
    g.block(a, 5, 11, 10, 12); g.rect(gold, 5, 20, 10, 2); g.rect(ink, 9, 20, 2, 2); g.block(a, 3, 11, 5, 5);
    g.edge();
    g.block(a, 5, 2, 11, 9); g.rect(ink, 9, 5, 7, 3); g.rect("#ff3030", 10, 6, 2, 1); g.rect("#ff3030", 14, 6, 2, 1);
    for (let x = 10; x < 16; x += 2) g.rect(ink, x, 9, 1, 2);
    g.rect(R.red[1], 6, 0, 6, 2); g.rect(R.red[2], 3, 1, 4, 3);
    g.edge();
    if (on) {
      const k = f ? 1 : 0;
      g.poly(R.cyan[3], [[12, 10 + k], [20, 10 + k], [20, 23 + k], [16, 29 + k], [12, 23 + k]]);
      g.poly(R.cyan[2], [[13, 11 + k], [19, 11 + k], [19, 22 + k], [16, 27 + k], [13, 22 + k]]);
      g.rect(gold, 15, 11 + k, 2, 14); g.rect(gold, 13, 16 + k, 6, 2); g.rect("#ffffff", 13, 11 + k, 1, 8);
    } else { g.block(a, 13, 15, 4, 4); g.rect(gold, 16, 13, 1, 7); g.rect(STEEL[0], 17, 16, 3, 1); g.rect(STEEL[2], 17, 17, 3, 1); }
  }

  // 巨龍：一律面向入口。hot 為吐火前的蓄力。
  function dragon(g, f, theme, s, hot) {
    const r = ["#ffb088", "#e0483c", "#a82a40", "#641c3c"], belly = ["#fff0b8", "#ffd070", "#d89048", "#94583c"], web = ["#ffb24a", "#c85a30", "#7c2c38"];
    // 遠側翅膀
    g.poly(web[2], f ? [[24, 22], [34, 2], [46, 8], [40, 12], [42, 18], [34, 18], [30, 25]] : [[24, 22], [38, 6], [50, 16], [42, 17], [42, 23], [34, 21], [30, 26]]);
    g.edge();
    // 尾巴：由粗到細
    for (let i = 0; i < 12; i++) { const k = i / 11; g.oval(r, 12 - k * 12, 38 + sin(k * 4 + f) * 3 - k * 4, 6 - k * 4.4, 5 - k * 3.6); }
    g.poly(gold, [[-1, 36], [-5, 30], [2, 32]]);
    g.edge();
    for (const [x, l] of [[13, f ? 1 : 0], [28, f ? 0 : 1]]) { // 腿
      g.oval(r, x + 3, 40, 6, 7); g.block(r, x, 42, 7, 6 - l); g.block(r, x - 1, 46 - l, 11, 4);
      for (let i = 0; i < 3; i++) g.rect("#fff4d0", x + 2 + i * 3, 48 - l, 2, 2);
    }
    g.edge();
    g.oval(r, 22, 33, 14, 11); g.oval(belly, 27, 36, 8, 7.5);
    for (let y = 31; y < 43; y += 3) g.rect(belly[3], 22, y, 12, 1);
    for (let i = 0; i < 9; i++) g.rect(r[3], 10 + i * 2, 27 + (i % 3) * 3, 2, 1);
    g.edge();
    // 脖子
    for (let i = 0; i < 9; i++) { const k = i / 8; g.oval(r, 31 + k * 9, 28 - k * 13, 6.5 - k * 1.5, 6 - k * 1.2); }
    for (let i = 0; i < 5; i++) g.rect(belly[1], 36 + i, 29 - i * 3, 4, 2);
    for (let i = 0; i < 5; i++) g.poly(gold, [[24 + i * 3, 25 - i * 4], [25 + i * 3, 19 - i * 4], [28 + i * 3, 23 - i * 4]]);
    g.edge();
    // 近側翅膀
    const wing = f ? [[18, 25], [12, 1], [-1, -3], [2, 5], [-4, 9], [3, 13], [1, 20], [9, 19], [14, 28]] : [[18, 25], [8, 7], [-6, 6], [0, 12], [-5, 18], [3, 20], [3, 27], [10, 24], [15, 29]];
    g.poly(web[1], wing);
    for (const k of [2, 4, 6]) g.line(web[2], 18, 25, wing[k][0] + 1, wing[k][1] + 1);
    g.line(r[0], 18, 24, wing[1][0], wing[1][1], 2); g.line(r[1], wing[1][0], wing[1][1], wing[2][0], wing[2][1], 2);
    g.edge();
    // 頭
    g.poly("#fff0c8", [[39, 9], [33, 1], [31, -4], [40, 1], [44, 7]]);
    g.edge();
    g.oval(r, 43, 12, 7, 6); g.block(r, 45, 11, 9, 5);
    const jaw = hot ? 4 : 1;
    if (hot) { g.rect("#7a1428", 44, 16, 9, jaw); g.rect("#ffd24d", 46, 17, 7, 2); g.rect("#fffbe2", 48, 17, 4, 1); }
    g.block(r, 43, 16 + jaw, 9, 3);
    for (const x of [46, 49, 52]) g.rect("#ffffff", x, 16, 1, 2);
    g.poly(ink, [[41, 8], [48, 11], [47, 13], [41, 12]]); g.rect("#ffe84a", 43, 10, 4, 2); g.rect("#e0202c", 45, 10, 1, 2);
    g.rect(ink, 52, 12, 1, 1); g.rect(r[0], 46, 10, 6, 1);
  }

  // 第 5 關小魔王：熔岩巨人。hot 為出招前張嘴發亮。
  function magma(g, f, theme, s, hot) {
    const r = ["#a07c88", "#6a5064", "#443048", "#281c30"], lava = ["#fff6b8", "#ffc040", "#f0642c", "#a02838"], k = f ? 1 : 0;
    for (const [x, l] of [[7, k], [20, 1 - k]]) { g.block(r, x, 37, 9, 9 - l); g.block(r, x - 1, 45 - l, 11, 5); g.rect(lava[2], x + 1, 41, 6, 1); }
    g.edge();
    g.poly(lava[2], [[4, 18], [2, 9 + k], [9, 15]]); g.poly(lava[2], [[32, 18], [34, 9 + k], [27, 15]]); // 肩上的火
    g.poly(lava[1], [[5, 18], [4, 12 + k], [8, 16]]); g.poly(lava[1], [[31, 18], [32, 12 + k], [28, 16]]);
    g.edge();
    g.oval(r, 18, 28, 14, 13);
    for (const [a, b, c, d] of [[8, 24, 12, 29], [12, 29, 9, 35], [27, 22, 25, 28], [25, 28, 28, 34], [16, 38, 20, 36]]) g.line(lava[1], a, b, c, d);
    g.edge(null);
    g.oval([r[3], r[3], r[3], r[3]], 18.5, 28, 6, 6); g.oval(lava, 18.5, 28, 4.6, 4.6); g.rect("#ffffff", 16, 25, 2, 2);
    g.edge();
    for (const [x, d] of [[0, k], [28, 1 - k]]) { // 手臂與拳頭
      g.block(r, x, 17, 8, 14 + d); g.block(r, x - 1, 30 + d, 10, 9);
      g.rect(lava[2], x + 1, 24, 5, 1); for (let i = 0; i < 3; i++) g.rect(lava[1], x + 1 + i * 3, 35 + d, 1, 3);
    }
    g.edge();
    g.poly("#fff0c8", [[11, 8], [5, 5], [5, -1], [9, 3], [13, 5]]); g.poly("#fff0c8", [[26, 8], [32, 5], [32, -1], [28, 3], [24, 5]]);
    g.edge();
    g.block(r, 10, 4, 17, 14); g.poly(lava[2], [[12, 5], [14, k], [17, 4], [19, -1 + k], [22, 4], [24, 1 - k], [25, 5]]);
    g.rect(ink, 12, 8, 14, 4); g.poly(lava[0], [[13, 8], [18, 10], [18, 12], [13, 12]]); g.poly(lava[0], [[26, 8], [21, 10], [21, 12], [26, 12]]);
    const jaw = hot ? 4 : 2;
    g.rect(ink, 13, 14, 12, jaw); if (hot) g.rect(lava[1], 14, 15, 10, 2);
    for (let x = 14; x < 25; x += 3) g.rect("#ffffff", x, 14, 1, 1);
  }

  // 第 10 關小魔王：星星獨眼怪。hot 為出招前眼睛發亮。
  function star(g, f, theme, s, hot) {
    const r = R.violet, d = R.space, k = f ? 1 : 0;
    g.poly(d[3], [[8, 18], [28, 18], [35, 44 + k], [28, 41], [24, 47 - k], [18, 42], [12, 47 + k], [8, 41], [1, 44 - k]]); // 披風
    g.edge();
    for (const [x, l] of [[10, k], [19, 1 - k]]) { g.block(d, x, 38, 7, 8 - l); g.block(R.bronze, x - 1, 45 - l, 10, 4); }
    g.edge();
    g.block(d, 9, 23, 18, 16); g.rect(gold, 9, 35, 18, 2); g.rect(R.cyan[2], 16, 34, 4, 4); g.rect("#ffffff", 17, 35, 1, 1);
    for (const [x, y] of [[12, 27], [22, 30], [15, 31], [24, 26]]) g.rect("#ffffff", x, y, 1, 1);
    g.edge();
    for (const [x, l] of [[1, k], [28, 1 - k]]) { // 手臂與光球
      g.block(d, x, 23, 7, 10); g.oval(R.cyan, x + 3.5, 35 + l, 4.2, 4.2);
      g.poly(gold, [[x - 1, 25], [x + 3, 19], [x + 8, 25]]);
    }
    g.edge();
    for (let i = 0; i < 5; i++) { // 星形的頭
      const a = i * TAU / 5 - PI / 2, b = .62;
      g.poly(r[i === 0 || i === 4 ? 1 : 2], [[18 + cos(a) * 17, 13 + sin(a) * 15], [18 + cos(a + b) * 9, 13 + sin(a + b) * 8], [18 + cos(a - b) * 9, 13 + sin(a - b) * 8]]);
    }
    g.oval(r, 18, 13, 10, 9);
    g.edge();
    g.oval(["#ffffff", "#ffffff", "#e4e0ff", "#b8b0e0"], 19, 13, 6.5, 6.5);
    g.oval(hot ? ["#ffffff", "#ffb0e8", "#ff4fb0", "#c01878"] : R.cyan, 21, 13, 4, 4); g.rect(ink, 21, 11, 2, 4); g.rect("#ffffff", 19, 10, 2, 2);
    g.line(ink, 12, 6, 25, 8, 2); // 生氣的眉毛
  }

  // 鐵球兵：矮壯的牛角盔甲兵，雙手舉高抓著鐵鍊。
  function flail(g, f) {
    const a = R.bronze, d = R.dark;
    for (const [x, l] of [[5, 0], [13, 0]]) { g.block(d, x, 25, 5, 5 - l); g.block(a, x - 1, 28, 7, 4); }
    g.edge();
    g.oval(a, 11, 20, 8.5, 7.5); g.rect(ink, 4, 21, 14, 2); g.rect(gold, 9, 20, 4, 4);
    g.edge();
    for (const x of [0, 18]) { g.block(d, x, 9 + f, 4, 9); g.block(a, x, 7 + f, 4, 4); }
    g.edge();
    g.poly("#fff0c8", [[5, 6], [1, 4], [0, 0], [4, 2], [8, 3]]); g.poly("#d8b890", [[17, 6], [21, 4], [22, 0], [18, 2], [14, 3]]);
    g.edge();
    g.block(a, 5, 3, 12, 11); g.rect(ink, 7, 7, 10, 4); g.rect("#ff3030", 9, 8, 2, 2); g.rect("#ff3030", 14, 8, 2, 2);
  }
  // 甩鐵球：地上的紅色範圍就是打得到的地方，範圍外很安全；鐵球繞著身體轉，收招時落在腳邊。
  function flailing(c, e, b, foe, move, t) {
    const spin = foe.act === "spin", x = b.x + b.w / 2, half = b.w / 2 + move.reach, ready = spin ? min(1, foe.t / move.windup) : 0, on = spin && foe.t >= move.windup && foe.t <= move.stop;
    c.globalAlpha = on ? .34 + .1 * sin(t * 20) : .16 + .2 * ready;
    rect(c, "#ff2a2a", x - half, e.y - 10, half * 2, 10);
    c.globalAlpha = 1;
    for (const d of [-1, 1]) { rect(c, ink, x + d * half - 4, e.y - 16, 8, 16); rect(c, on ? "#ff4040" : "#ffd24d", x + d * half - 2, e.y - 14, 4, 14); }
    const down = spin && foe.t > move.stop ? min(1, (foe.t - move.stop) / .3) : spin ? 0 : 1, a = t * 11, r = on ? half - 14 : 26 + (half - 40) * ready * ready * (1 - down);
    const bx = even(down === 1 ? x + b.dir * 34 : x + cos(a) * r), by = even(down === 1 ? e.y - 12 : b.y + 30 + sin(a) * 12), sx = x + (down === 1 ? b.dir * 18 : 0), sy = b.y + 22;
    if (on) for (let k = 1; k < 6; k++) { c.globalAlpha = .4 - k * .06; rect(c, "#ffffff", even(x + cos(a - k * .13) * r) - 6, even(b.y + 30 + sin(a - k * .13) * 12) - 6, 12, 12); }
    c.globalAlpha = 1;
    const n = max(2, floor(Math.abs(bx - sx) / 12) + 1);
    for (let k = 0; k < n; k++) { const cx = even(sx + (bx - sx) * k / n), cy = even(sy + (by - sy) * k / n); rect(c, ink, cx - 4, cy - 3, 9, 7); rect(c, STEEL[k % 2], cx - 2, cy - 1, 5, 3); }
    put(c, bake("flailball", 15, 15, 1, g => {
      for (const [px, py] of [[7, 0], [7, 14], [0, 7], [14, 7], [2, 2], [12, 2], [2, 12], [12, 12]]) g.rect(STEEL[0], px - (px > 7 ? 1 : 0), py - (py > 7 ? 1 : 0), 2, 2);
      g.oval(R.dark, 7.5, 7.5, 5.5, 5.5); g.rect("#c8d0f0", 5, 4, 2, 2);
    }), bx - 15, by - 15);
    if (spin && foe.t > move.stop + .3) for (let k = 0; k < 3; k++) { const q = t * 5 + k * 2.1; rect(c, "#ffe27a", even(x + cos(q) * 20), even(b.y - 10 + sin(q) * 5), 4, 4); } // 轉到頭暈
  }

  // 練習用的木頭人：圓木身體、胸前畫著靶，張大嘴巴跑來跑去。
  function dummy(g, f, theme, s, mad) {
    const wood = mad ? ["#ffd0a0", "#ff7a4a", "#c8402e", "#6a2028"] : ["#ffe2a8", "#dca35c", "#a86e3c", "#6a4028"];
    for (const [x, l] of [[5, f ? 3 : 0], [13, f ? 0 : 3]]) { g.block(wood, x, 22, 4, 6 - l); g.rect("#4a2a20", x - (l ? 1 : 0), 27 - l, 6, 3); }
    g.edge();
    for (const [x, y] of [[0, f ? 11 : 15], [18, f ? 15 : 11]]) g.block(wood, x, y, 4, 4);
    g.edge();
    g.block(wood, 3, 3, 16, 21);
    g.oval(["#fff0c8", "#f2cf94", "#f2cf94", "#dca35c"], 11, 3.5, 8, 3); g.rect(wood[2], 8, 3, 6, 1);
    g.oval(["#ffffff", "#ffffff", "#ffffff", "#e4d8d8"], 11, 18, 5, 5); g.oval(["#ff6a5a", "#ff3d4c", "#ff3d4c", "#c22a3c"], 11, 18, 3.4, 3.4); g.rect("#ffffff", 10, 17, 2, 2);
    for (const x of [6, 12]) { g.rect("#ffffff", x, 7, 4, 4); g.rect(ink, x + 2, 8, 2, 2); }
    g.rect(ink, 9, 11 + f, 4, 2);
    if (mad) { g.line(ink, 5, 5, 9, 7); g.line(ink, 16, 5, 13, 7); }
  }
  // 光球老師：帶著笑臉的紫色光球，戴學士帽。
  function orb(g, f) {
    g.oval(R.violet, 12, 14, 9.5, 9);
    g.edge();
    g.poly("#3a3168", [[12, 1], [23, 5], [12, 9], [1, 5]]); g.rect("#5a4ea0", 5, 5, 14, 1); g.rect("#3a3168", 7, 7, 10, 2);
    g.rect(gold, 20, 5, 1, 6 + f); g.rect(gold, 19, 10 + f, 3, 2);
    for (const x of [7, 14]) { g.rect("#ffffff", x, 11, 4, 5); g.rect(ink, x + 2, 12, 2, 3); }
    g.rect(ink, 10, 18, 5, 1); g.rect(ink, 9, 17, 1, 1); g.rect(ink, 15, 17, 1, 1);
    g.rect("#ff9ad0", 4, 16, 2, 1); g.rect("#ff9ad0", 18, 16, 2, 1);
  }

  const PAINT = { slime, spiny, bat, golem, knight, magma, star, dragon, dummy, orb, flail };
  const FPS = { slime: 5, spiny: 9, bat: 8, golem: 3, knight: 4, magma: 3, star: 3, dragon: 3, dummy: 9, orb: 3, flail: 2 };
  const enemyImage = (e, f, theme, s, mode) =>
    bake(`${e.type}${theme}${f}${mode}`, e.w / 2, e.h / 2, e.boss ? 8 : 2, g => PAINT[e.type](g, f, theme, s, mode));

  const turned = (e, b) => b.dir < 0;

  // 記住血量變化的時間，用來畫受擊閃光與消滅爆散。
  const seen = { level: null, t: 0, hp: [], at: [], box: [] };
  function enemies(c, s, skin, level) {
    const { t } = s, { theme } = level;
    if (seen.level !== level || t < seen.t) Object.assign(seen, { level, hp: [...s.hp], at: [], box: [] });
    seen.t = t;
    level.enemies.forEach((e, i) => {
      if (s.hp[i] < seen.hp[i]) { seen.at[i] = t; seen.box[i] = Core.foeBox(s, level, i); }
      seen.hp[i] = s.hp[i];
      const since = seen.at[i] === undefined ? 9 : t - seen.at[i],
        foe = s.foes[i], act = foe.act, move = Core.MOVES[act],
        charging = Boolean(act) && foe.t < move.windup, rage = Core.raging(s, level, i), hot = rage || e.boss && !e.tame && Boolean(act) && foe.t < (move.stop || move.windup + .3),
        mad = e.type === "dummy" && (foe.act === "burst" || foe.act === "evade" || foe.wait > 0),
        im = enemyImage(e, floor((foe.lift > 0 ? t * 3 : act ? 0 : t) * FPS[e.type] + e.offset) % 2, theme, skin, s.shield[i] || hot || mad);
      if (s.hp[i] <= 0) {
        if (since < .5) {
          const b = seen.box[i], p = since / .5;
          if (p < .35) { c.globalAlpha = 1 - p * 2; put(c, white(im), b.x, b.y, turned(e, b)); }
          for (let y = b.h > 60 ? 24 : b.h / 2; y < b.h; y += 34) burst(c, b.x + b.w / 2, b.y + y, p, ["#fffbe2", "#ffd24d", "#ff8c2b", "#ee4426"], 9, max(30, b.w), y);
        }
        return;
      }
      const b = Core.foeBox(s, level, i), tall = e.hp > 1;
      if (foe.dance) return dancing(c, im, e, b, foe, t + foe.t);
      const posture = pose(e, foe, move);
      if (!e.fly) rect(c, "#1b183277", b.x + 1, e.y - 1, b.w - 2, 3);
      if (act === "dive") landing(c, e, foe, move, t);
      if (e.type === "orb") { // 漂浮的光暈，快放光波時變亮
        glow(c, "#b070ff", b.x + 24, b.y + 26, 80 + (charging ? 50 * foe.t / move.windup : 0), 80, .6 + .2 * sin(t * (charging ? 24 : 4)));
        for (let k = 0; k < 6; k++) { const a = t * 1.6 + k * TAU / 6; rect(c, k % 2 ? "#ffe27a" : "#e8d0ff", even(b.x + 22 + cos(a) * 40), even(b.y + 26 + sin(a) * 30), 4, 4); }
      }
      if (mad) { // 暴氣：金紅色氣焰往上衝，剛爆發時地上有一圈衝擊波
        const big = act === "burst" ? 1 : .55, q = foe.t / .8;
        glow(c, "#ffb020", b.x + b.w / 2, b.y + b.h / 2, 90 * big + 30, 90 * big + 30, .6 + .2 * sin(t * 30));
        for (let k = 0; k < 18; k++) { const p = mod(t * 2.4 + k / 18, 1), w = even(4 + 8 * (1 - p)); c.globalAlpha = (1 - p) * .9; rect(c, ["#fff3b0", "#ffce3a", "#ff7a2a"][k % 3], even(b.x - 8 + mod(k * 23, b.w + 16)), even(b.y + b.h - p * (70 + 70 * big)), w / 2 + 2, w + 6); }
        if (act === "burst") { c.globalAlpha = max(0, 1 - q); for (const d of [-1, 1]) rect(c, "#fff3b0", even(b.x + b.w / 2 + d * (20 + q * 130)) - 4, e.y - 26, 8, 26); }
        c.globalAlpha = 1;
      }
      if (e.type === "dummy" && !mad) for (let k = 0; k < 3; k++) { // 緊張到冒汗
        const p = mod(t * 1.6 + k / 3, 1);
        c.globalAlpha = 1 - p;
        rect(c, "#8fe0ff", even(b.x + b.w / 2 - b.dir * (16 + p * 18) + k * 4), even(b.y + 2 - 22 * p + 40 * p * p), 4, 6);
        c.globalAlpha = 1;
      }
      if (tall && !e.tame) glow(c, "#ff3850", b.x + b.w / 2, b.y + b.h / 2, b.w * .95, b.h * .66, .34 + .08 * sin(t * 4));
      if (rage) { // 狂暴：全身紅光閃動，火星往上竄
        glow(c, "#ff2010", b.x + b.w / 2, b.y + b.h / 2, b.w * 1.25, b.h * .95, .6 + .25 * sin(t * 16));
        for (let k = 0; k < 14; k++) { const p = mod(t * 1.5 + k / 14, 1); c.globalAlpha = 1 - p; rect(c, k % 2 ? "#ffd24d" : "#ff5a2a", even(b.x + mod(k * 37, b.w)), even(b.y + b.h - p * 150), 4, 6); }
        c.globalAlpha = 1;
      }
      put(c, since < .3 && floor(since * 20) % 2 === 0 ? white(im) : im, b.x + posture.x, b.y + posture.y, turned(e, b));
      if (hot) glow(c, e.type === "star" ? "#7ff6ff" : "#ff7a2a", b.dir < 0 ? b.x + 4 : b.x + b.w - 4, b.y + 34, 40, 40, .5 + .3 * sin(t * 30));
      if (e.type === "flail") flailing(c, e, b, foe, Core.MOVES.spin, t);
      if (act === "slam" && charging) for (const d of [-1, 1]) glow(c, "#ffb347", b.x + b.w / 2 + d * 22, b.y + 90, 24, 24, .5 + .4 * sin(t * 30));
      if (act === "thrust") {
        const out = Core.reachBox(s, level, i) ? 30 : charging ? -10 : 6, hx = b.x + b.w / 2 + b.dir * (12 + out), hy = b.y + b.h - 26;
        if (out === 30) for (let k = 0; k < 3; k++) { c.globalAlpha = .6 - k * .15; rect(c, "#ffffff", b.dir > 0 ? hx - 16 : hx - 34, hy - 10 + k * 8, 50, 2); c.globalAlpha = 1; }
        hold(c, "sword", hx, hy, 0, b.dir);
      }
      if (act === "breath") {
        const area = Core.reachBox(s, level, i);
        const colors = e.type === "star" ? STYLE.bubble.colors : FIRE, mouth = b.y + (e.type === "star" ? 26 : 38);
        if (area) breath(c, area, b.dir, t, mouth, colors);
        else if (charging) breathWarning(c, b.dir > 0 ? b.x + b.w : b.x, e.y, b.dir, move.reach, foe.t / move.windup, t, mouth, colors);
      }
      if (charging) { // 驚嘆號：快要出招了
        const x = round(b.x + b.w / 2), y = b.y - (tall ? 52 : 34) + (floor(t * 12) % 2) * 2;
        rect(c, ink, x - 7, y, 14, 30); rect(c, "#ff4040", x - 5, y + 2, 10, 26); rect(c, "#ffffff", x - 2, y + 5, 4, 12); rect(c, "#ffffff", x - 2, y + 20, 4, 4);
      }
      if (tall && !e.boss) { // BOSS 的血量畫在畫面上方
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
  // 大絕招的範圍：預告時紅色由下往上升，攻擊時整片噴發；安全區有綠色地面和往下的箭頭。
  function blaze(c, s, level, t) {
    const z = Core.blaze(s, level);
    if (!z) return;
    const ground = level.floors[0].y, magma = level.enemies[level.boss].type === "magma";
    for (const [x, w] of [[0, z.x], [z.x + z.w, 960 - z.x - z.w]]) {
      if (w <= 0) continue;
      if (!z.on) {
        const h = even(ground * z.p);
        c.globalAlpha = .2; rect(c, "#ff2a2a", x, 0, w, ground);
        c.globalAlpha = .3 + .15 * sin(t * 24); rect(c, "#ff5a1f", x, ground - h, w, h);
        c.globalAlpha = 1;
      } else {
        c.globalAlpha = magma ? .75 : .42; rect(c, magma ? "#c8321e" : "#d8321e", x, 0, w, ground);
        c.globalAlpha = 1;
        for (let k = 0; k < w; k += 12) { // 火焰或岩漿柱，每一條高度不同
          const n = hash(floor((x + k) / 12), 7), top = magma ? 40 + n * 90 : 130 + n * 150, h = even(ground - top - 40 * sin(t * (9 + n * 8) + n * 20)), q = min(12, w - k);
          rect(c, FIRE[1], x + k, ground - h, q, h);
          rect(c, FIRE[2], x + k, ground - h * .8, q, h * .8);
          rect(c, FIRE[3], x + k + 2, ground - h * .5, max(0, q - 4), h * .5);
          rect(c, FIRE[4], x + k + 4, ground - h * .2, max(0, q - 8), h * .2);
        }
      }
      for (let k = 0; k < w; k += 24) rect(c, floor(k / 24 + t * 6) % 2 ? "#ffe08a" : "#ff4040", x + k, ground - 4, min(24, w - k), 6);
    }
    c.globalAlpha = .16 + .06 * sin(t * 8); rect(c, "#7dffa0", z.x, 0, z.w, ground); c.globalAlpha = 1;
    rect(c, "#4fd66a", z.x, ground - 4, z.w, 6); rect(c, "#d8ffe0", z.x, ground - 4, z.w, 2);
    for (const x of [z.x, z.x + z.w - 4]) rect(c, "#d8ffe0", x, 0, 4, ground);
    for (let k = 0; k < 6; k++) { // 安全區的箭頭
      const y = ground - 190 + 6 * round(sin(t * 7)) + k * 5, half = 5 * (6 - k), mid = even(z.x + z.w / 2);
      rect(c, ink, mid - half - 2, y - 2, half * 2 + 4, 9); rect(c, "#8dffab", mid - half, y, half * 2, 5);
    }
  }
  // 玩家輸了：BOSS 左右轉身、邊跳邊搖，身旁飄出音符。
  function dancing(c, im, e, b, foe, t) {
    const beat = foe.t * PI / .42, hop = abs(sin(beat)) * 26, lean = sin(beat) * .16;
    rect(c, "#1b183277", b.x + 6, e.y - 1, b.w - 12, 3);
    c.save();
    c.translate(round(b.x + b.w / 2), round(b.y + b.h - hop));
    c.rotate(lean);
    c.scale(1 + .06 * cos(beat * 2), 1 - .06 * cos(beat * 2));
    c.translate(-round(b.w / 2), -b.h);
    put(c, im, 0, 0, turned(e, b));
    c.restore();
    for (let i = 0; i < 6; i++) { // 音符
      const p = mod(t * .55 + i / 6, 1), x = even(b.x + b.w / 2 + (i % 2 ? 1 : -1) * (44 + i * 9) + 10 * sin(t * 4 + i)), y = even(b.y + 30 - p * 110);
      c.globalAlpha = 1 - p;
      rect(c, ink, x - 2, y - 2, 12, 8); rect(c, ink, x + 6, y - 20, 6, 24); rect(c, ink, x + 8, y - 20, 12, 8);
      const color = ["#ffd24d", "#7fe3ff", "#ff8ad0"][i % 3];
      rect(c, color, x, y, 8, 4); rect(c, color, x + 8, y - 18, 2, 20); rect(c, color, x + 10, y - 18, 8, 4);
    }
    c.globalAlpha = 1;
  }
  function player(c, s) {
    animate(s);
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
    const pose = s.ladder >= 0 ? "climb" + mod(floor(s.y / 14), 2) : !s.onGround ? "jump" : s.walk && floor(s.t * 10) % 2 ? "walk" : "stand";
    const faint = s.safe > 0 && floor(s.safe * 14) % 2;
    if (s.onGround) rect(c, "#28193177", x - 2, y + 38, 32, 2);
    if (faint) c.globalAlpha = .35;
    const im = heroImage(pose);
    if (s.dash > 0 || s.dashWait > .3) for (let k = 3; k > 0; k--) { // 衝刺殘影
      c.globalAlpha = (.5 - k * .12) * (s.dash > 0 ? 1 : (s.dashWait - .3) / .05);
      if (c.globalAlpha > 0 && c.globalAlpha < 1) put(c, tint(im), x - s.facing * k * 24, y, flip);
      c.globalAlpha = 1;
    }
    ring(c, s);
    if (tumbling(s)) { roll(c, s, x, y); c.globalAlpha = 1; return; }
    const behind = lag(s) > .5; // 甩到身後時由身體遮住握把
    if (behind) weapon(c, s, x, y);
    // 圖的左右留白都是 10，翻轉後仍對齊碰撞範圍。
    put(c, im, x, y, flip);
    c.globalAlpha = 1;
    if (!behind) weapon(c, s, x, y);
  }

  // 蓄力時身體往上或往後，出手時落下或前衝。
  function pose(e, foe, move) {
    if (!move) return { x: 0, y: 0 };
    const p = min(1, foe.t / move.windup), done = foe.t >= move.windup;
    if (foe.act === "dive" || foe.act === "sky" || foe.act === "evade" || foe.act === "ult" || foe.act === "spin") return { x: done ? 0 : 2 * (floor(foe.t * 30) % 2), y: 0 };
    if (foe.act === "slam") return { x: 0, y: done ? 0 : -round(p * 5) * 2 };
    if (foe.act === "thrust") return { x: foe.dir * (done ? (foe.t < move.stop ? 12 : 4) : -round(p * 4) * 2), y: 0 };
    return { x: done ? 0 : -foe.dir * round(p * 3) * 2, y: 0 };
  }
  // 俯衝預警：地上的紅色區塊是落點，跟著玩家移動；鎖定後快速閃動，箭頭往下指。
  function landing(c, e, foe, move, t) {
    if (foe.t < move.up || foe.t > move.land) return;
    const locked = foe.t >= move.lock, x = round(foe.x) - 6, w = e.w + 12, mid = x + w / 2;
    c.globalAlpha = locked ? (floor(t * 16) % 2 ? .5 : .28) : .2;
    rect(c, "#ff2a2a", x, 0, w, e.y);
    c.globalAlpha = 1;
    rect(c, "#ff4040", x, e.y - 6, w, 6); rect(c, "#ffe08a", x, e.y - 6, w, 2);
    for (let n = 0; n < 3; n++) for (let k = 0; k < 5; k++) { // 往下移動的箭頭
      const y = e.y - 150 + even(mod(n * 40 + t * (locked ? 200 : 90), 120)) + k * 4, half = 4 * (5 - k);
      rect(c, ink, mid - half - 2, y - 2, half * 2 + 4, 7); rect(c, locked ? "#ffffff" : "#ffd24d", mid - half, y, half * 2, 4);
    }
    if (foe.t > move.fall) for (const [dx, k] of [[-.4, 90], [-.1, 140], [.2, 110], [.42, 80]]) rect(c, "#ffffff", even(mid + dx * w), even(e.y - e.h - foe.lift - k), 4, k); // 俯衝的風切線
  }
  // 吐息預警：紅色區塊是會燒到的範圍，由龍嘴往外填滿就噴火；箭頭指向安全的方向。
  function breathWarning(c, front, ground, dir, reach, p, t, mouth, colors) {
    const h = 48, top = ground - h, bar = (from, w, y, k, color) => rect(c, color, dir > 0 ? front + from : front - from - w, y, w, k);
    c.globalAlpha = .4;
    bar(0, reach, top, h, "#ff2a2a");
    c.globalAlpha = .55;
    bar(0, even(reach * p), top, h, "#ff8a1f");
    c.globalAlpha = 1;
    for (let k = 0; k < reach; k += 20) bar(k, 12, top, 4, "#ffe08a");
    bar(0, reach, ground - 4, 4, "#ff4040");
    for (let n = 0; n < 3; n++) { // 往外移動的箭頭
      const x = 14 + even(mod(n * 44 + t * 90, 132));
      for (let k = 0; k < 6; k++) {
        const far = k < 3 ? k : 5 - k;
        bar(x + far * 6 - 2, 14, top + 8 + k * 5, 7, ink);
        bar(x + far * 6, 10, top + 9 + k * 5, 5, "#ffffff");
      }
    }
    for (let k = 0; k < 7; k++) bar(reach - 4, 8, top - 8 + k * 8, 8, k % 2 ? ink : "#ffd24d"); // 安全線
    const size = 16 + p * 34; // 龍嘴聚火
    glow(c, colors[2], front, mouth, size * 1.6, size * 1.6, .8);
    for (let i = 0; i < 14; i++) {
      const q = 1 - mod(t * 1.8 + hash(i, 43), 1), a = hash(i, 44) * TAU;
      rect(c, colors[q < .4 ? 4 : 2], even(front + cos(a) * q * size), even(mouth + sin(a) * q * size), 6, 6);
    }
  }
  // 從嘴巴（mouth 高度）斜噴到地面，再往前捲。
  function breath(c, a, dir, t, mouth, colors) {
    const start = dir > 0 ? a.x : a.x + a.w;
    glow(c, colors[2], a.x + a.w / 2, a.y + a.h / 2, a.w * .7, 60, .7);
    for (let i = 0; i < 130; i++) {
      const p = mod(t * 2.6 + hash(i, 41), 1), z = 6 + 2 * floor(p * 5), spread = 6 + p * (a.h - 14);
      c.globalAlpha = p > .85 ? .5 : 1;
      rect(c, colors[p < .2 ? 4 : p < .45 ? 3 : p < .75 ? 2 : 1], even(start + dir * p * (a.w - 6) - z / 2), even(mouth + (a.y + a.h / 2 - mouth) * min(1, p / .35) + (hash(i, 42) - .5) * spread - z / 2), z, z);
    }
    c.globalAlpha = 1;
  }
  function shot(c, s, theme, o, t) {
    const b = Core.shotBox(o);
    if (o.type === "wave") { // 貼地的光波：越前面越高。巨龍的火波也用藍色並加深色外框，在橘色火海裡才看得清楚
      const colors = STYLE.bubble.colors;
      if (o.tall) { // 高火波：紫色火牆，要二段跳
        const violet = ["#3a1470", "#7a3cf0", "#c08aff", "#f0dcff"];
        glow(c, "#a060ff", o.x, o.y - 54, 80, 90, .8);
        for (let k = 0; k < 7; k++) {
          const h = even((k ? 116 - k * 13 : 100) + 5 * sin(t * 18 + k * 2)), x = even(o.x + o.dir * (12 - k * 10));
          rect(c, "#1a0838", x - 8, o.y - h - 4, 16, h + 4);
          rect(c, violet[1], x - 5, o.y - h, 10, h); rect(c, violet[2], x - 3, o.y - h + 8, 6, h - 8); if (k < 4) rect(c, violet[3], x - 1, o.y - h * .8, 4, h * .8);
        }
        return;
      }
      if (o.look === "dragon") for (let k = 0; k < 9; k++) rect(c, "#10204a", even(o.x + o.dir * (12 - k * 9)) - 9, o.y - (k < 2 ? 30 + k * 8 : 42 - k * 3), 18, k < 2 ? 30 + k * 8 : 42 - k * 3);
      glow(c, "#7ff6ff", o.x, o.y - 14, 60, 44, .7);
      for (let k = 0; k < 9; k++) {
        const h = even((k < 2 ? 22 + k * 8 : 34 - k * 3) + 4 * sin(t * 20 + k)), x = even(o.x + o.dir * (12 - k * 9));
        c.globalAlpha = 1 - k * .09;
        rect(c, colors[1], x - 5, o.y - h, 10, h); rect(c, colors[3], x - 3, o.y - h + 4, 6, h - 4); rect(c, colors[4], x - 1, o.y - h + 8, 4, h - 8);
      }
      c.globalAlpha = 1;
      return;
    }
    if (o.type === "ball") return fireball(c, b, t, o.dir);
    if (o.type === "shock") {
      const { rock } = THEMES[theme].skin;
      c.globalAlpha = min(1, (Core.SHOCK.range - o.far) / 40 + .3);
      for (let k = 0; k < 4; k++) {
        const h = max(4, 26 - k * 7), x = even(o.x - o.dir * k * 11);
        rect(c, ink, x - 6, o.y - h - 2, 12, h + 2); rect(c, rock[1], x - 4, o.y - h, 8, h); rect(c, "#ffe08a", x - 4, o.y - h, 8, 4);
      }
      c.globalAlpha = 1;
      return;
    }
    const { warn, fall } = Core.METEOR;
    if (o.t < 0) return;
    if (o.t < warn + fall) { // 落點標記
      c.globalAlpha = floor(t * 14) % 2 ? 1 : .7;
      rect(c, ink, o.x - 22, o.y - 10, 44, 10); rect(c, "#fff07a", o.x - 20, o.y - 8, 40, 6); rect(c, "#ff4040", o.x - 14, o.y - 6, 28, 2);
      for (let y = o.y - 28; y > o.y - 140; y -= 18) { rect(c, ink, o.x - 3, y - 1, 6, 12); rect(c, "#fff07a", o.x - 2, y, 4, 10); }
      c.globalAlpha = 1;
      if (o.t < warn) return;
      for (let k = 1; k < 7; k++) { c.globalAlpha = 1 - k / 7; rect(c, FIRE[max(0, 4 - k)], b.x + k * 2, b.y - k * 14, 28 - k * 4, 14); }
      c.globalAlpha = 1;
      put(c, boulder(s, theme, mod(floor(t * 20), TURN)), b.x - 2, b.y - 2);
    } else burst(c, o.x, o.y - 10, min(1, (o.t - warn - fall) / .25), ["#fffbe2", "#ffd24d", "#ff8c2b", "#7f5a74"], 10, 40);
  }

  function fireball(c, { x, y }, t, dir) {
    glow(c, "#ff7a2a", x + 13, y + 13, 40, 34, .6);
    for (let i = 0; i < 5; i++) {
      const p = mod(t * 4 + i / 5, 1);
      c.globalAlpha = 1 - p;
      rect(c, FIRE[1 + i % 3], even(x + 10 - dir * (10 + p * 34)), even(y + 6 + i * 4 - p * 8), 6, 4);
    }
    c.globalAlpha = 1;
    put(c, bake("fireball" + floor(t * 12) % 2, 13, 13, 1, g => {
      const f = floor(t * 12) % 2;
      g.oval([FIRE[2], FIRE[1], FIRE[1], FIRE[0]], 6.5, 6.5, 6.5, 6.5); g.oval([FIRE[4], FIRE[3], FIRE[3], FIRE[2]], 5.5 + f, 6.5, 4, 4);
    }, "#6a1230"), x, y);
  }

  // ---------- 武器：圖案朝右，握把在 (0, 0) ----------
  const TOOLS = {
    sword: g => { g.rect("#8a5428", 0, 4, 4, 2); g.rect(gold, 4, 1, 2, 8); g.rect(STEEL[1], 6, 3, 15, 4); g.rect(STEEL[0], 6, 3, 15, 1); g.rect(STEEL[2], 6, 6, 14, 1); g.rect(STEEL[1], 21, 4, 2, 2); },
    axe: g => {
      g.rect("#a86c40", 0, 4, 22, 2); g.rect("#e0a850", 0, 4, 22, 1);
      g.poly(STEEL[1], [[15, 4], [12, -3], [23, -3], [20, 4]]); g.poly(STEEL[2], [[15, 6], [12, 13], [23, 13], [20, 6]]);
      g.rect(STEEL[0], 12, -3, 11, 1); g.rect(STEEL[0], 12, 12, 11, 1); g.rect(gold, 15, 3, 5, 4);
    },
    bow: g => {
      for (let y = -6; y <= 15; y++) { const k = (y - 4.5) / 10.5, x = round(8 - k * k * 7); g.rect(abs(k) < .25 ? "#ff6a48" : "#c88a48", x, y, 2, 1); g.set("#ffe0a0", x, y); }
      g.line("#fff7e0", 1, -6, 1, 15);
    },
    arrow: g => { g.rect("#e0b070", 0, 2, 12, 1); g.poly(STEEL[1], [[11, 0], [16, 2.5], [11, 5]]); g.rect("#ff6a48", -1, 1, 3, 1); g.rect("#ff6a48", -1, 3, 3, 1); }
  };
  const tool = type => bake("tool" + type, type === "arrow" ? 16 : 24, type === "arrow" ? 5 : 10, 7, TOOLS[type]);
  function hold(c, type, x, y, angle, dir) {
    const im = tool(type);
    c.save();
    c.translate(round(x), round(y));
    c.scale(dir, 1);
    c.rotate(angle);
    c.drawImage(im, -im.pad - 2, -im.pad - (type === "arrow" ? 5 : 10));
    c.restore();
  }
  // 衝刺的慣性：武器甩到身後的程度，0 為平常拿法，1 為完全拖在後方；衝刺結束後慢慢擺回。
  function lag(s) {
    if (s.attack || s.dashWait <= 0) return 0;
    const { DASH_WAIT: all, DASH_TIME: time } = Core, p = s.dash > 0 ? min(1, (all - s.dashWait) / .04) : max(0, 1 - (all - time - s.dashWait) / .16);
    return p * p * (3 - 2 * p);
  }
  // 只影響畫面的動作：sway 是武器上下的慣性（彈簧），at 是二段跳的時間。
  const motion = { t: -1, sway: 0, speed: 0, ready: true, at: -9, x: 0, y: 0 };
  function animate(s) {
    const m = motion, dt = s.t - m.t, still = s.onGround || s.ladder >= 0 || s.dead > 0 || s.dash > 0;
    const goal = still ? 0 : max(-1, min(1, -s.vy / 420)); // 往上跳時武器往下沉，下墜時往上飄
    if (dt < 0 || dt > .2) Object.assign(m, { sway: goal, speed: 0, at: -9, ready: s.airJump });
    else for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const h = min(left, 1 / 120);
      m.speed += ((goal - m.sway) * 420 - m.speed * 17) * h;
      m.sway += m.speed * h;
    }
    if (m.ready && !s.airJump && !s.onGround) Object.assign(m, { at: s.t, x: s.x + 14, y: s.y + 40 });
    m.ready = s.airJump;
    m.t = s.t;
  }
  // 二段跳的翻滾：縮成一團往前轉一圈，共 12 格。先縮小成一格一像素再旋轉，像素才不會歪斜。
  const ROLL = .42, TURNS = 12;
  function rollImage(step) {
    const key = "roll" + step, old = cache.get(key);
    if (old) return old;
    const sheet = size => { const im = document.createElement("canvas"); im.width = im.height = size; return [im, im.getContext("2d")]; };
    let base = cache.get("rollbase");
    if (!base) { // 先畫好沒有旋轉的姿勢
      const [im, c] = sheet(56), H = HERO, { hero } = H;
      c.translate(14, 12);
      rect(c, hero.d, -6, 18, 12, 6); rect(c, hero.r, -8, 18, 14, 4);
      Px.sprite(c, H.torso, hero, 0, 18);
      Px.sprite(c, H.leap, hero, 0, 26);
      Px.sprite(c, H.face, hero, 0, 12);
      Px.sprite(c, H.helmet, hero);
      rect(c, ink, 16, 22, 10, 8); rect(c, light, 18, 24, 6, 4); // 抱住膝蓋的手
      cache.set("rollbase", base = im);
    }
    const [im, c] = sheet(28);
    c.imageSmoothingEnabled = false;
    c.translate(14, 14);
    c.rotate(step * TAU / TURNS);
    c.drawImage(base, -14, -14, 28, 28);
    cache.set(key, im);
    return im;
  }
  const tumbling = s => {
    const age = s.t - motion.at;
    return age >= 0 && age < ROLL && !s.onGround && s.ladder < 0 && !s.attack && s.dash <= 0 && s.dead <= 0;
  };
  function roll(c, s, x, y) {
    const step = floor((s.t - motion.at) / ROLL * TURNS) % TURNS, angle = step * TAU / TURNS;
    if (s.weapon) hold(c, s.weapon, x + 14 + s.facing * cos(angle + .3) * 8, y + 20 + sin(angle + .3) * 8, angle + (s.weapon === "bow" ? 0 : -.4), s.facing);
    c.save();
    c.imageSmoothingEnabled = false;
    c.translate(x + 14, y + 20);
    c.scale(s.facing * 2, 2);
    c.drawImage(rollImage(step), -14, -14);
    c.restore();
  }
  // 起跳處踩出一圈光環。
  function ring(c, s) {
    const p = (s.t - motion.at) / .3;
    if (p < 0 || p >= 1 || s.dead > 0) return;
    const wide = 12 + (1 - (1 - p) ** 2) * 40;
    c.globalAlpha = 1 - p;
    for (let i = -wide; i <= wide; i += 4) {
      const h = Math.sqrt(max(0, 1 - (i / wide) ** 2)) * wide * .24;
      for (const d of [-1, 1]) rect(c, d < 0 ? "#8ff3ea" : "#ffffff", even(motion.x + i), even(motion.y + d * h), 4, 4);
    }
    c.globalAlpha = 1;
  }
  function weapon(c, s, x, y) {
    if (!s.weapon || s.ladder >= 0) return;
    const { facing: dir, attack } = s, hx = x + 14 + dir * 9, hy = y + 29;
    if (!attack) {
      const back = lag(s), bow = s.weapon === "bow";
      const sway = motion.sway * (1 - back);
      return hold(c, s.weapon, hx - dir * back * (bow ? 26 : 16), hy - back * 2 + sway * 5, bow ? -back * .7 + sway * .6 : -1 - back * 1.9 + sway * (sway > 0 ? 1.15 : .9), dir);
    }
    const w = Core.WEAPONS[attack.type], k = attack.t;
    if (attack.type === "bow") {
      hold(c, "bow", hx + dir * 4, hy - 4, 0, dir);
      if (k < w.from) hold(c, "arrow", hx - dir * k * 60, hy - 8, 0, dir);
      return;
    }
    // 由上往前下方揮；戰斧先往後舉。
    const big = attack.type === "axe", p = max(0, min(1, (k - w.from) / (w.to - w.from)));
    const angle = -2.1 - (big ? min(1, k / w.from) * .4 : 0) + p * (big ? 3.1 : 2.8);
    if (p > 0) for (let i = 0; i < 12; i++) { // 刀光
      const a = angle - i * .13, fade = (1 - i / 12) * (k > w.to ? max(0, 1 - (k - w.to) / (w.life - w.to)) : 1);
      if (a < -2.3) break;
      c.globalAlpha = fade * .85;
      const z = big ? 8 : 6;
      for (const q of [w.reach - 2, w.reach - 12]) rect(c, q > w.reach - 5 ? "#ffffff" : big ? "#ffb060" : "#9fe8ff", even(hx + dir * cos(a) * q - z / 2), even(hy - 4 + sin(a) * q - z / 2), z, z);
    }
    c.globalAlpha = 1;
    hold(c, attack.type, hx, hy - 4, angle, dir);
  }

  function pickup(c, o, t) {
    const y = o.y - 34 + round(sin(t * 3) * 3);
    glow(c, "#ffe08a", o.x, y, 46, 46, .75);
    for (let i = 0; i < 5; i++) { const p = mod(t * .7 + i / 5, 1); c.globalAlpha = 1 - p; rect(c, i % 2 ? gold : "#ffffff", even(o.x - 20 + i * 10), even(o.y - 6 - p * 48), 2, 4); }
    c.globalAlpha = 1;
    rect(c, "#1b183277", o.x - 16, o.y - 1, 32, 3);
    hold(c, o.type, o.x - (o.type === "bow" ? 8 : 16), y + (o.type === "bow" ? 0 : 14), o.type === "bow" ? 0 : -.75, 1);
    rect(c, ink, o.x - 10, y - 46, 20, 18); rect(c, "#fff4bc", o.x - 8, y - 44, 16, 14); for (let i = 0; i < 5; i++) for (const q of [i, 4 - i]) rect(c, ink, o.x - 5 + q * 2, y - 42 + i * 2, 2, 2); // X
  }

  // ---------- 技能寶物：懸在終點上方，過關頁也用同一個圖示 ----------
  const RELICS = {
    dash: g => { // 疾風之靴
      const wing = ["#ffffff", "#c8f4ff", "#7fd0f0"];
      for (const [i, [x, y, w]] of [[0, 3, 9], [1, 6, 8], [3, 9, 6]].entries()) { g.rect(wing[1], x, y, w, 3); g.rect(wing[0], x, y, w, 1); g.rect(wing[2], x + 1, y + 2, w - 1, 1); if (i < 2) g.set(wing[0], x - 1, y); }
      g.edge();
      g.block(R.red, 8, 3, 8, 11); g.block(R.red, 8, 11, 13, 6); g.rect(R.red[0], 17, 11, 3, 1);
      g.rect(gold, 7, 2, 10, 3); g.rect(light, 7, 2, 10, 1); g.rect(gold, 10, 9, 6, 2); g.rect("#48d8e8", 12, 9, 2, 2);
      g.rect("#8a5428", 7, 17, 15, 2); g.rect("#e0a850", 7, 17, 15, 1);
    },
    double: g => { // 雲之羽翼
      for (const m of [0, 1]) {
        const X = (x, w) => m ? 22 - x - w : x;
        for (const [x, y, w] of [[0, 2, 9], [0, 5, 9], [1, 8, 8], [2, 11, 7], [4, 14, 5]]) { g.rect("#d8f0ff", X(x, w), y, w, 3); g.rect("#ffffff", X(x, w), y, w, 1); g.rect("#8fb8ec", X(x, w), y + 2, w, 1); }
        g.rect("#ffffff", X(1, 3), 0, 3, 2);
      }
      g.edge();
      g.oval(R.cyan, 11, 9, 4, 5.5); g.rect("#ffffff", 9, 6, 2, 2);
      g.rect(gold, 8, 3, 6, 2); g.rect(light, 8, 3, 6, 1); g.rect(gold, 9, 14, 4, 2);
    }
  };
  // size 是放大倍數，座標為中心。
  function relic(c, kind, x, y, size, t) {
    const im = bake("relic" + kind, 22, 19, 1, RELICS[kind]);
    glow(c, kind === "dash" ? "#ffb060" : "#8fe0ff", x, y, 46 * size, 42 * size, .75 + .15 * sin(t * 4));
    for (let i = 0; i < 8; i++) { // 環繞的星光
      const a = t * 1.4 + i * TAU / 8, z = i % 2 ? 2 : 4;
      c.globalAlpha = .55 + .45 * sin(t * 5 + i * 2);
      rect(c, i % 2 ? "#ffffff" : gold, even(x + cos(a) * 34 * size - z / 2), even(y + sin(a) * 25 * size - z / 2), z, z);
    }
    c.globalAlpha = 1;
    c.save();
    c.imageSmoothingEnabled = false;
    c.drawImage(im, round(x - im.width * size / 2), round(y - im.height * size / 2), im.width * size, im.height * size);
    c.restore();
  }

  // 裂牆：頂到上層樓板，裂縫發亮。
  function crack(c, s, o, t) {
    const [dark, mid, lit] = s.wall, top = o.y + 16, h = o.h - 16;
    rect(c, ink, o.x - 2, top, o.w + 4, h);
    for (let j = 0, y = top; y < o.y + o.h; j++, y += 16) for (const [x, w] of j % 2 ? [[0, 10], [12, 24]] : [[0, 22], [24, 12]]) {
      const k = min(14, o.y + o.h - y);
      rect(c, mid, o.x + x, y, w, k); rect(c, lit, o.x + x, y, w, 2); rect(c, dark, o.x + x, y + k - 2, w, 2);
    }
    c.globalAlpha = .75 + .25 * sin(t * 4);
    let x = o.x + 16;
    for (let y = top + 8, i = 0; y < o.y + o.h - 8; y += 8, i++) {
      const next = o.x + 8 + even(hash(i, 31) * 18);
      rect(c, ink, min(x, next), y, abs(next - x) + 4, 4); rect(c, ink, next, y, 4, 10); rect(c, "#ffb347", next, y + 2, 2, 6);
      x = next;
    }
    c.globalAlpha = 1;
  }

  // 寶物從天而降：上方一道光柱，落地前地上有光圈指出位置。
  function prize(c, s, level, t) {
    const b = Core.prizeBox(s, level);
    if (!b) return;
    const x = b.x + b.w / 2, y = b.y + b.h / 2, ground = level.floors[0].y;
    for (const [w, a] of [[72, .1], [48, .14], [24, .2]]) { c.globalAlpha = a + .04 * sin(t * 6); rect(c, "#fff3b0", x - w / 2, 0, w, ground); }
    c.globalAlpha = .6 + .4 * sin(t * 8);
    rect(c, gold, x - 34, ground - 4, 68, 4);
    c.globalAlpha = 1;
    relic(c, level.grants, x, y + 2 * round(sin(t * 3) * 2), 1.7, t);
  }

  function draw(ctx, s, level, now) {
    const { theme } = level, { skin, weather: kind } = THEMES[theme], { t } = s;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    weather(ctx, kind, now);
    level.movers.forEach(m => mover(ctx, skin, theme, m, t));
    level.crumbles.forEach((o, i) => crumble(ctx, skin, theme, o, s.crumbled[i], t));
    level.spikes.forEach(o => spikes(ctx, o, false));
    level.hangs.forEach(o => hanging(ctx, skin, o));
    level.jets.forEach(o => jet(ctx, theme, o, t));
    level.drops.forEach(o => drop(ctx, theme, level, o, t));
    level.boulders.forEach(o => rolling(ctx, skin, theme, level, o, t));
    level.cracks.forEach((o, i) => { if (!s.broken[i]) crack(ctx, skin, o, now); });
    level.pickups.forEach((o, i) => { if (!s.taken[i]) pickup(ctx, o, now); });
    blaze(ctx, s, level, now);
    enemies(ctx, s, skin, level);
    if (level.flag) flag(ctx, level.flag, now);
    if (!s.won) prize(ctx, s, level, now);
    player(ctx, s);
    s.shots.forEach(o => shot(ctx, skin, theme, o, t));
    s.arrows.forEach(a => {
      const angle = Math.atan2(a.vy, a.vx); // 箭頭朝著飛行方向，尖端對準實際位置
      hold(ctx, "arrow", a.x - a.dir * cos(angle) * 14, a.y - sin(angle) * 14, angle, a.dir);
    });
    ctx.restore();
  }

  return { draw, relic };
})();
