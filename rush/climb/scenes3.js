// 第 8～10 關背景：深海神殿、霓虹都市、星空王座。
(() => {
  "use strict";
  const { rand, rect, sky, glow, disc, ridge } = Px;
  const FLOORS = [180, 330, 480];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const even = v => 2 * Math.round(v / 2);
  const hex = a => Math.max(0, Math.min(255, Math.round(a))).toString(16).padStart(2, "0");
  // 角色活動的高度：這裡的細節要壓暗。
  const busy = y => FLOORS.some(f => y > f - 104 && y < f);
  const dither = (x, y, s) => (BAYER[(y / s & 3) * 4 + (x / s & 3)] + .5) / 16 - .5;

  // 逐格上色，fn 傳回顏色或 null。
  function cells(c, x0, y0, x1, y1, s, fn) {
    for (let y = y0; y < y1; y += s) for (let x = x0; x < x1; x += s) {
      const color = fn(x, y);
      if (color) rect(c, color, x, y, s, s);
    }
  }
  // 平滑雜訊，傳回 0～1。
  function noise() {
    const grid = Array.from({ length: 4096 }, () => rand(1000) / 1000);
    const one = (x, y) => {
      const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
      const at = (a, b) => grid[(b & 63) * 64 + (a & 63)];
      const p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v);
      return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q;
    };
    return (x, y) => one(x, y) * .55 + one(x * 2 + 9, y * 2 + 5) * .28 + one(x * 4 + 3, y * 4 + 17) * .17;
  }
  // 放大的單色圖形，每格 s 像素。
  function icon(c, rows, color, x, y, s) {
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === "#") rect(c, color, x + i * s, y + j * s, s, s); });
  }

  // ───────── 深海神殿 ─────────
  function column(c, x, top, bottom, w, [dark, mid, lit], broken) {
    rect(c, mid, x, top, w, bottom - top);
    const flute = Math.max(4, even(w / 6));
    for (let i = flute; i < w - 2; i += flute * 2) rect(c, dark, x + i, top, even(flute / 2) || 2, bottom - top);
    rect(c, lit, x, top, 2, bottom - top);
    rect(c, dark, x + w - 4, top, 4, bottom - top);
    for (let y = top + 38; y < bottom - 10; y += 46) rect(c, dark, x, y, w, 2);
    if (broken) {
      for (let i = 0; i < w; i += 4) {
        const h = 2 * rand(6) + even(i * .5);
        rect(c, mid, x + i, top - h, 4, h);
        rect(c, lit, x + i, top - h, 4, 2);
      }
    } else {
      rect(c, mid, x - 4, top, w + 8, 6);
      rect(c, mid, x - 8, top - 8, w + 16, 8);
      rect(c, lit, x - 8, top - 8, w + 16, 2);
      rect(c, dark, x - 4, top + 6, w + 8, 2);
    }
    rect(c, mid, x - 6, bottom - 10, w + 12, 10);
    rect(c, lit, x - 6, bottom - 10, w + 12, 2);
  }
  function weed(c, x, y, h, color, tip) {
    const p = rand(60) / 10, lean = (rand(9) - 4) / 60;
    for (let i = 0; i < h; i += 4) {
      const k = i / h, w = k > .85 ? 2 : k > .5 ? 4 : 6;
      const sx = x + even(Math.sin(i / 17 + p) * (2 + 7 * k) + i * lean);
      rect(c, color, sx, y - i, w, 4);
      // 柔軟的葉片：貼著莖往上翹
      if (i % 16 === 8 && k < .85) {
        const d = i % 32 === 8 ? -1 : 1, e = d < 0 ? sx - 4 : sx + w;
        rect(c, color, e, y - i - 2, 4, 6); rect(c, color, e + d * 2, y - i - 8, 4, 6);
      }
      if (tip && k > .55 && i % 8 === 0) rect(c, tip, sx, y - i, 2, 4);
    }
  }
  function coral(c, x, y, len, dir, color, lit, depth = 0) {
    const w = Math.max(4, 10 - depth * 2);
    let px = x;
    for (let i = 0; i < len; i += 4) {
      px = x + even(dir * i * .6);
      rect(c, color, px - w / 2, y - i - 4, w, 4);
      rect(c, lit, px - w / 2, y - i - 4, 2, 4);
    }
    if (depth < 3) for (const d of [-1, 1]) coral(c, px, y - len, len * (.55 + rand(3) / 10), dir * .4 + d * (.7 + rand(4) / 10), color, lit, depth + 1);
    else rect(c, lit, px - 4, y - len - 6, 6, 4);
  }
  function fishes(c, cx, cy, n, rx, ry, color, dir) {
    for (let i = 0; i < n; i++) {
      const a = rand(628) / 100, r = Math.sqrt(rand(100) / 100);
      const x = cx + even(Math.cos(a) * r * rx), y = cy + even(Math.sin(a) * r * ry + Math.cos(a) * r * rx * .16);
      rect(c, color, x, y, 8, 4);
      rect(c, color, x + (dir > 0 ? 8 : -2), y + 2, 2, 2);
      rect(c, color, x + (dir > 0 ? -4 : 10), y - 2, 2, 8);
      rect(c, color, x + (dir > 0 ? -2 : 8), y, 2, 4);
    }
  }

  function sea(c) {
    const n = noise();
    sky(c, ["#a8f4dc", "#58cdd0", "#2f9fbd", "#227da6", "#1b608c", "#164a75", "#10355c", "#0b2344", "#07152e"]);
    glow(c, 300, -30, 420, "#efffd8", "bb");
    // 水面波光
    cells(c, 0, 0, 960, 56, 4, (x, y) => {
      const v = Math.abs(n(x / 90, y / 9) - .5);
      return v < .03 * (1 - y / 60) ? "#f6ffe6" + hex(210 - y * 3) : null;
    });
    // 最遠的海山
    ridge(c, 150, 22, 1, "#2b8fae", 5);
    ridge(c, 196, 30, 3.6, "#22799c", 5);
    fishes(c, 690, 74, 44, 104, 24, "#2a86a5", -1);
    fishes(c, 120, 100, 20, 60, 16, "#2f8fac", 1);

    // 主神殿：基座在 y=312，山牆聳立於頂樓後方
    const far = ["#1c6a90", "#23779b", "#3f9cb4"], cx = 452;
    glow(c, cx, 190, 250, "#7fe3dc", "44");
    for (let h = 0; h < 62; h += 4) {
      const w = even(12 + h * 3.1);
      if (h > 14) rect(c, far[1], cx - w, 36 + h, w * 2, 4);
      else rect(c, far[1], cx - w, 36 + h, w * 2 - 10 - rand(4) * 2, 4);
      rect(c, far[2], cx - w, 36 + h, 12, 2);
      rect(c, far[2], cx + w - 12, 36 + h, 12, 2);
      if (h > 22 && h < 56) rect(c, far[0], cx - w + 34, 36 + h, w * 2 - 68, 4);
    }
    disc(c, cx, 80, 12, far[2]);                      // 山牆上的太陽圓徽
    disc(c, cx, 80, 6, far[0]);
    rect(c, far[1], cx - 206, 98, 412, 20);
    rect(c, far[2], cx - 206, 98, 412, 2);
    rect(c, far[0], cx - 200, 116, 400, 4);
    for (let i = -192; i < 192; i += 24) { rect(c, far[0], cx + i, 104, 4, 10); rect(c, far[0], cx + i + 8, 104, 4, 10); }
    rect(c, "#19618a", cx - 184, 120, 368, 192);      // 殿內
    glow(c, cx, 236, 100, "#8ff5dc", "55");
    rect(c, "#2f8fa8", cx - 26, 172, 52, 140);        // 發亮的門
    rect(c, "#2f8fa8", cx - 18, 164, 36, 8);
    rect(c, "#46a9b7", cx - 14, 186, 28, 126);
    for (const i of [-190, -128, -66, 38, 100, 162]) {
      if (i === 100) { column(c, cx + i, 214, 312, 28, far, true); rect(c, far[1], cx + i, 120, 28, 20); continue; }
      column(c, cx + i, 130, 312, 28, far);
    }
    rect(c, far[1], cx - 220, 312, 440, 60);
    // 斜射光束，由水面往右下散開
    for (const [x, w, a, len] of [[40, 34, 78, 330], [150, 60, 92, 430], [292, 26, 84, 360], [390, 74, 74, 400], [566, 36, 62, 330], [700, 58, 50, 300]])
      for (let y = 0; y < len; y += 4) {
        const l = x + even(y * .46), k = w + even(y * .16), alpha = a * (1 - y / len);
        rect(c, "#dcffe4" + hex(alpha * .6), l, y, k, 4);
        rect(c, "#dcffe4" + hex(alpha * .5), l + even(k * .25), y, even(k * .4), 4);
      }

    // 中景：傾頹的石柱與海床
    ridge(c, 318, 20, 5, "#195b82", 6, (x, y) => { if (rand(5) === 0) weed(c, x, y + 4, 16 + rand(26), "#195b82"); });
    const mid = ["#134468", "#174f75", "#256b8d"];
    column(c, 34, 226, 420, 40, mid, true);
    column(c, 214, 290, 430, 40, mid, true);
    column(c, 694, 216, 430, 44, mid);
    column(c, 812, 258, 430, 44, mid, true);
    rect(c, mid[1], 680, 196, 120, 14);
    for (let i = 0; i < 40; i += 4) rect(c, mid[1], 800 + i, 196 + 2 * rand(3), 4, 14 - even(i / 4));
    fishes(c, 560, 226, 14, 54, 12, "#1a5379", 1);
    ridge(c, 408, 20, 1.6, "#123e62", 6, (x, y) => { if (rand(4) === 0) weed(c, x, y + 4, 20 + rand(40), "#123e62"); });
    // 倒臥的柱身
    for (let i = 0; i < 5; i++) { disc(c, 340 + i * 34, 428 + i * 4, 20, "#103858"); rect(c, "#17496c", 332 + i * 34, 410 + i * 4, 18, 2); }

    // 近景：珊瑚礁與海草
    ridge(c, 464, 14, 4, "#0c2a4a", 6, (x, y) => { if (rand(5) === 0) weed(c, x, y + 4, 24 + rand(44), "#0c2a4a"); });
    for (const [x, y, l, a, b] of [[150, 486, 24, "#2c2c58", "#3e3a68"], [590, 490, 28, "#38294f", "#4e365e"], [772, 488, 22, "#233f66", "#2f5a7c"]]) coral(c, x, y, l, 0, a, b);
    ridge(c, 516, 6, 2, "#06142c", 5);
    for (let x = 14; x < 960; x += 26 + rand(30)) {
      const k = rand(4);
      if (k === 0 && (x < 296 || x > 414)) coral(c, x, 540, 16, 0, "#8f3a60", "#d96c80");
      else if (k === 1) { disc(c, x, 536, 14, "#7a3f7e"); for (let i = -8; i < 10; i += 6) rect(c, "#b567a5", x + i, 526 + Math.abs(i), 2, 4); }
      else for (let i = 0; i < 4; i++) weed(c, x + i * 7 - 10, 540, 18 + rand(24), "#1c6a68", "#3fae8c");
    }
    for (const x of [2, 18, 34, 934, 950]) weed(c, x, 540, 120 + rand(90), "#081c36", "#0f3350");
    // 浮光微粒
    for (let i = 0; i < 90; i++) { const x = rand(480) * 2, y = 60 + rand(230) * 2; rect(c, busy(y) ? "#9fe8e030" : "#b8fff080", x, y, 2, 2); }
  }

  // ───────── 霓虹都市 ─────────
  const ICONS = {
    bowl: ["..#..#..#...", "...#..#..#..", "..#..#..#...", "............", "############", "#..........#", ".#........#.", "..#......#..", "...######..."],
    cat: ["#........#", "##......##", "#.######.#", "#........#", "#.##..##.#", "#........#", "#...##...#", ".#......#.", "..######.."],
    bolt: [".....###", "....###.", "...###..", "..######", "....###.", "...###..", "..##....", ".#......"],
    heart: [".##...##.", "#..#.#..#", "#...#...#", "#.......#", ".#.....#.", "..#...#..", "...#.#...", "....#...."],
    glass: ["#########", ".#.....#.", ".#######.", "..#####..", "...###...", "....#....", "....#....", "..#####.."],
    fish: ["...####...#", ".##....#.##", "#.#.....#.#", "#.......#.#", ".##....#.##", "...####...#"],
    moon: ["...###..", ".##.....", "##....#.", "##...###", "##....#.", "###.....", ".###..##", "...###.."]
  };
  function neonSign(c, name, x, y, s, color, core, power = 1) {
    const rows = ICONS[name], w = rows[0].length * s + s * 6, h = rows.length * s + s * 6;
    glow(c, x + w / 2, y + h / 2, w * 1.15, color, hex(110 * power));
    rect(c, "#170c2c", x, y, w, h);
    c.globalAlpha = .45 + .55 * power;
    rect(c, color, x + s, y + s, w - s * 2, s); rect(c, color, x + s, y + h - s * 2, w - s * 2, s);
    rect(c, color, x + s, y + s, s, h - s * 2); rect(c, color, x + w - s * 2, y + s, s, h - s * 2);
    icon(c, rows, core, x + s * 3, y + s * 3, s);
    c.globalAlpha = 1;
  }
  // 垂直燈條；活動區內自動轉暗。
  function tube(c, x, y, h, color) {
    for (let j = 0; j < h; j += 4) {
      const dim = busy(y + j);
      rect(c, color + (dim ? "18" : "38"), x - 4, y + j, 10, 4);
      rect(c, color + (dim ? "66" : "ee"), x, y + j, 2, 4);
    }
  }
  function skyline(c, { ground, low, high, wmin, wmax, wall, side, lit, dim, step, chance, seed }) {
    let x = -rand(30);
    while (x < 960) {
      const w = even(wmin + rand(wmax - wmin)), h = even(low + rand(high - low)), y = ground - h;
      rect(c, wall, x, y, w, 540 - y);
      rect(c, side, x, y, 4, 540 - y);
      rect(c, side, x, y, w, 2);
      const kind = rand(5);
      if (kind === 0) { rect(c, wall, x + even(w / 2), y - 30, 2, 30); rect(c, wall, x + even(w / 2) - 4, y - 14, 10, 2); rect(c, "#ff5a7a", x + even(w / 2), y - 32, 2, 2); }
      else if (kind === 1) { rect(c, wall, x + 8, y - 10, w - 16, 10); rect(c, wall, x + 16, y - 18, w - 32, 8); }
      else if (kind === 2) for (let i = 0; i < w; i += 4) rect(c, wall, x + i, y - even(i * .5), 4, even(i * .5));
      else if (kind === 3) { rect(c, wall, x + 6, y - 16, 16, 12); rect(c, wall, x + 8, y - 4, 2, 4); rect(c, wall, x + 18, y - 4, 2, 4); }
      const style = rand(3), color = lit[rand(lit.length)];
      for (let j = y + 10; j < ground - 4; j += step) {
        if (style === 2 && rand(3) === 0) { rect(c, busy(j) ? dim : color, x + 8, j, w - 16, 2); continue; }
        for (let i = x + 8; i < x + w - 6; i += style ? step : step - 2) {
          const r = rand(100);
          if (r < chance) rect(c, busy(j) ? dim : r < chance / 4 ? lit[rand(lit.length)] : color, i, j, 4, style ? 4 : 6);
          else if (r < 60) rect(c, side, i, j, 4, style ? 4 : 6);
        }
      }
      x += w + 2 * rand(seed);
    }
  }

  function neon(c) {
    const n = noise();
    sky(c, ["#1c1046", "#4a1a6c", "#96297f", "#d9487f", "#c8407f", "#6a2266", "#2c1444", "#170c2e"]);
    // 巨大的朦朧月亮
    glow(c, 690, 92, 250, "#ff9ab0", "88");
    disc(c, 690, 92, 70, "#f58ba6");
    disc(c, 690, 92, 64, "#ffa9ae");
    cells(c, 626, 28, 754, 156, 2, (x, y) => Math.hypot(x - 689, y - 91) < 62 && n(x / 26, y / 26) + dither(x, y, 2) * .06 > .56 ? "#ee849f" : null);
    // 被城市照亮的雲帶
    cells(c, 0, 0, 960, 240, 4, (x, y) => {
      const v = n(x / 130, y / 26) + dither(x, y, 4) * .07 - Math.abs(y - 90) / 700;
      return v > .63 ? "#ff8fa860" : v > .53 ? "#e0568a55" : v < .3 ? "#2a125044" : null;
    });
    for (let i = 0; i < 50; i++) rect(c, "#ffd9f0aa", rand(480) * 2, rand(24) * 2, 2, 2);
    // 探照燈
    for (const [x, d, a] of [[150, .5, 44], [236, -.35, 34], [866, -.62, 38]])
      for (let y = 250; y > 0; y -= 4) { const w = 6 + even((250 - y) * .16); rect(c, "#ffc4e8" + hex(a * 1.7 * (.25 + y / 330)), even(x + (250 - y) * d - w / 2), y, w, 4); }

    skyline(c, { ground: 300, low: 110, high: 196, wmin: 26, wmax: 60, wall: "#8a2f7c", side: "#a03c86", lit: ["#e87aa0", "#f79aa4"], dim: "#ab4a8c", step: 10, chance: 26, seed: 5 });
    // 地標：雙環尖塔
    const T = 420;
    glow(c, T, 70, 130, "#ff70c8", "55");
    for (let y = 10; y < 330; y += 4) { const w = y < 40 ? 2 : even(4 + (y - 40) * .075); rect(c, "#5a2470", T - w, y, w * 2, 4); rect(c, "#7a3388", T - w, y, 2, 4); }
    for (const [y, r, color] of [[62, 34, "#6ff4ff"], [44, 20, "#ff8be0"]]) {
      cells(c, T - r - 4, y - 12, T + r + 4, y + 12, 2, (x, j) => { const d = Math.hypot((x + 1 - T) / r, (j + 1 - y) / (r * .24)); return d < 1 && d > .74 ? color : null; });
    }
    rect(c, "#5a2470", T - 4, 34, 8, 24);
    rect(c, "#ffe0f4", T - 2, 6, 4, 6);
    skyline(c, { ground: 390, low: 150, high: 262, wmin: 44, wmax: 86, wall: "#54216a", side: "#642a78", lit: ["#ffb46e", "#ff7fb8", "#74dff0"], dim: "#743880", step: 10, chance: 24, seed: 14 });
    neonSign(c, "moon", 238, 14, 4, "#ff5fc4", "#ffd0f0", .8);
    neonSign(c, "bolt", 850, 20, 4, "#4fe3ff", "#d8ffff", .8);
    for (const [x, y] of [[120, 60], [556, 90], [936, 60]]) { rect(c, "#54216a", x - 14, y - 6, 30, 330); rect(c, "#54216a", x - 6, y - 14, 14, 8); rect(c, "#743880", x - 14, y - 6, 30, 2); }
    tube(c, 120, 60, 260, "#4fe3ff"); tube(c, 556, 90, 220, "#ff5fc4"); tube(c, 936, 60, 250, "#ffb84f");

    skyline(c, { ground: 440, low: 120, high: 226, wmin: 60, wmax: 112, wall: "#311750", side: "#3d1d5e", lit: ["#ffcf7a", "#ff76b4", "#6fd8ee"], dim: "#4b2768", step: 12, chance: 24, seed: 26 });
    neonSign(c, "cat", 60, 198, 2, "#ff5fc4", "#ffe0f4", .9);
    neonSign(c, "fish", 452, 200, 2, "#4fe3ff", "#d8ffff", .9);
    neonSign(c, "glass", 742, 198, 2, "#ffb84f", "#fff0c0", .9);
    tube(c, 176, 200, 200, "#ff5fc4"); tube(c, 330, 198, 180, "#8c7bff"); tube(c, 890, 198, 220, "#4fe3ff");

    // 街邊店面
    skyline(c, { ground: 452, low: 40, high: 100, wmin: 90, wmax: 150, wall: "#1e1038", side: "#2a1648", lit: ["#ff9a7a", "#5fc8e0"], dim: "#331b50", step: 14, chance: 18, seed: 10 });
    neonSign(c, "bowl", 120, 346, 2, "#ffb84f", "#fff0c0", .8);
    neonSign(c, "heart", 694, 346, 2, "#ff5fc4", "#ffe0f4", .8);
    neonSign(c, "bolt", 832, 346, 2, "#8c7bff", "#e6e0ff", .8);
    for (const [x, w, color] of [[20, 90, "#ff5fc4"], [262, 70, "#4fe3ff"], [420, 100, "#ffb84f"], [640, 80, "#4fe3ff"], [880, 70, "#ff5fc4"]]) { rect(c, color + "22", x - 4, 424, w + 8, 28); rect(c, color + "70", x, 428, w, 2); }

    // 濕地面與倒影
    const road = c.createLinearGradient(0, 452, 0, 540);
    road.addColorStop(0, "#2b1748"); road.addColorStop(1, "#0d0820");
    rect(c, road, 0, 452, 960, 88);
    rect(c, "#4a2968", 0, 452, 960, 2);
    for (const [x, w, color] of [[64, 34, "#ff5fc4"], [122, 14, "#4fe3ff"], [206, 40, "#ffb84f"], [284, 30, "#4fe3ff"], [330, 12, "#8c7bff"], [420, 26, "#ff8be0"], [470, 36, "#4fe3ff"],
      [566, 34, "#ff5fc4"], [668, 40, "#ff9ab0"], [752, 28, "#ffb84f"], [836, 34, "#8c7bff"], [886, 16, "#4fe3ff"], [936, 18, "#ffb84f"]])
      for (let y = 456; y < 540; y += 4) {
        const k = 1 - (y - 456) / 120, sway = even(Math.sin(y / 5 + x) * 5), a = (y < 480 ? 60 : 165) * k;
        if (rand(6) === 0) continue;
        rect(c, color + hex(a * .5), x + sway - 6, y, w + 12, 2);
        rect(c, color + hex(a), x + sway + rand(4) * 2, y, even(w * .6), 2);
      }
    for (let i = 0; i < 26; i++) { const x = rand(480) * 2, y = 500 + rand(19) * 2, w = 12 + rand(18) * 2; rect(c, "#ffc4e840", x, y, w, 2); rect(c, "#ffc4e822", x + 6, y + 4, w - 10, 2); }
  }

  // ───────── 星空王座 ─────────
  function crystal(c, x, base, h, w, lean, [dark, mid, lit]) {
    for (let i = 0; i < h; i += 2) {
      const k = i / h, r = Math.max(2, even(k > .72 ? w * (1 - k) / .28 : w * (.75 + .35 * k))), sx = even(x + i * lean);
      rect(c, mid, sx - r, base - i, r * 2, 2);
      rect(c, lit, sx - r, base - i, Math.max(2, even(r * .5)), 2);
      rect(c, dark, sx + even(r * .3), base - i, r - even(r * .3), 2);
    }
  }
  // 漂浮島：起伏的頂面與倒錐形岩底，用霧色避免像平台。
  function island(c, x, y, r, depth, [dark, mid, lit]) {
    for (let i = -r; i < r; i += 4) {
      const k = 1 - Math.abs(i / r), top = y - even(Math.sin(i / 11 + x) * 3 + k * 9);
      const h = even(depth * Math.pow(k, 1.25) * (.72 + .28 * Math.sin(i / 6 + x)) + 4 + rand(5));
      rect(c, mid, x + i, top, 4, h + y - top);
      rect(c, lit, x + i, top, 4, 2 + 2 * rand(3));
      if (i > r * .1 || rand(4) === 0) rect(c, dark, x + i, top + 8 + 2 * rand(4), 4, Math.max(0, h - 10));
    }
    for (let i = 0; i < r / 10; i++) rect(c, dark, x - r / 2 + 2 * rand(r / 2), y + depth + 2 * rand(12) - 10, 4 + 2 * rand(3), 4);
  }

  function space(c) {
    const n = noise();
    sky(c, ["#0a0a26", "#171043", "#271a60", "#2c1f68", "#231a5a", "#191546", "#100f32", "#090920"]);
    // 星雲：沿對角線延伸的帶狀雲氣
    cells(c, 0, 0, 960, 540, 4, (x, y) => {
      const band = 1 - Math.min(1, Math.abs((y - 30) - (960 - x) * .4) / 250);
      const v = n(x / 120, y / 90) * .75 + band * .42 + dither(x, y, 4) * .08;
      const calm = y > 190;
      if (v > .86) return calm ? "#5a3690" : "#d873b0";
      if (v > .77) return calm ? "#4a3088" : "#a04fa4";
      if (v > .67) return calm ? "#3d2b7c" : "#6c3c98";
      if (v > .57) return "#36297499";
      if (n(x / 90 + 30, y / 80 + 11) + dither(x, y, 4) * .14 > .64) return "#1f4a8055";
      return null;
    });
    for (let i = 0; i < 330; i++) {
      const x = rand(480) * 2, y = rand(270) * 2, dim = busy(y);
      rect(c, (["#ffffff", "#ffe6b8", "#a8e4ff"])[rand(3)] + (dim ? "55" : "cc"), x, y, 2, 2);
      if (i % 14 === 0 && !dim) { rect(c, "#ffffff70", x - 4, y, 10, 2); rect(c, "#ffffff70", x, y - 4, 2, 10); }
    }
    // 皇冠星座
    const crown = [[70, 74], [54, 26], [92, 48], [120, 12], [148, 48], [186, 26], [170, 74], [70, 74]];
    crown.forEach(([x, y], i) => {
      if (!i) return;
      const [a, b] = crown[i - 1], m = Math.max(Math.abs(x - a), Math.abs(y - b));
      for (let j = 6; j < m - 4; j += 6) rect(c, "#a8d8ff80", even(a + (x - a) * j / m), even(b + (y - b) * j / m), 2, 2);
      glow(c, x + 1, y + 1, 12, "#fff0b8", "88");
      rect(c, "#fff6d0", x - 2, y, 6, 2); rect(c, "#fff6d0", x, y - 2, 2, 6);
    });

    // 帶環的巨大行星
    const X = 640, Y = 96, R = 128, tilt = -.24, cos = Math.cos(tilt), sin = Math.sin(tilt);
    glow(c, X - 30, Y - 20, 260, "#ff9fc0", "66");
    const globe = ["#231a58", "#33236e", "#4e2f84", "#7a4298", "#b05fa2", "#e08aa4", "#ffbe9e", "#ffe4b4"];
    const ring = (x, y) => {
      const dx = x + 1 - X, dy = y + 1 - Y, u = dx * cos + dy * sin, v = (dy * cos - dx * sin) / .2;
      return { d: Math.hypot(u, v) / R, front: v > 0, u };
    };
    cells(c, 340, -40, 960, 260, 2, (x, y) => {
      const dx = (x + 1 - X) / R, dy = (y + 1 - Y) / R, q = dx * dx + dy * dy, o = ring(x, y);
      const inBall = q < 1, isRing = o.d > 1.28 && o.d < 2.2 && !(o.d > 1.72 && o.d < 1.8) && !(o.d > 1.42 && o.d < 1.45);
      if (isRing && (o.front || !inBall)) {
        const s = Math.sin(o.d * 34) * .5 + dither(x, y, 2) * .8 - (o.u > 0 ? o.u / 300 : 0);
        const low = y > 112;
        return s > .3 ? (low ? "#8a5c9c" : "#ffe0b0") : s > -.3 ? (low ? "#70488e" : "#e0a0a8") : low ? "#583a80" : "#a86aa0";
      }
      if (!inBall) return null;
      const z = Math.sqrt(1 - q), lat = dy * cos - dx * sin;
      let l = -dx * .52 - dy * .66 + z * .42;
      l += Math.sin(lat * 15 + n(x / 40, y / 14) * 5) * .1 + dither(x, y, 2) * .13;
      l -= Math.max(0, y - 84) / 60 * .32;                         // 活動區內壓暗
      if (Math.abs(lat - .16) < .05) l -= .22;                    // 環的影子
      return globe[Math.max(0, Math.min(7, Math.floor(l * 6.2 + 1.7)))];
    });
    disc(c, 884, 40, 14, "#8fb4e8"); disc(c, 888, 44, 10, "#5a78c0");

    // 遠方島群
    const haze = ["#33276e", "#3f3080", "#6a4fa4"];
    island(c, 128, 126, 48, 44, haze); island(c, 262, 96, 28, 26, haze); island(c, 890, 112, 40, 40, haze);

    // 水晶王座：坐落在中央大島
    const K = 380, stone = ["#221a54", "#2e2368", "#6a50ac"], gem = ["#3b2f86", "#5344a4", "#a99cf0"];
    glow(c, K, 58, 170, "#9fe8ff", "77");
    for (let i = -3; i <= 3; i++) for (let j = 0; j < 90; j += 4) rect(c, "#d8f6ff" + hex(44 * (1 - j / 90)), even(K + i * (8 + j * .34)), even(70 - j), 4, 4);
    island(c, K, 142, 112, 104, stone);
    for (const [d, h, w, l] of [[96, 34, 6, .2], [80, 58, 8, .14], [60, 84, 10, .08], [40, 108, 10, .03]])
      for (const s of [-1, 1]) crystal(c, K + d * s, 138, h, w, l * s, gem);
    // 高椅背、扶手、座面與基座
    const back = ["#2a1f66", "#4a3a9a", "#d0c6ff"], seat = "#8a3f7c";
    for (let y = 26; y < 136; y += 2) {
      const w = even(y < 58 ? 4 + (y - 26) * .62 : 24);
      rect(c, back[1], K - w, y, w * 2, 2); rect(c, back[2], K - w, y, 2, 2); rect(c, back[0], K + w - 4, y, 4, 2);
    }
    for (const s of [-1, 1]) crystal(c, K + s * 24, 134, 100, 6, s * .06, back);
    rect(c, "#5c2c70", K - 14, 64, 28, 50); rect(c, seat, K - 12, 66, 24, 46);
    for (let j = 72; j < 106; j += 12) for (const i of [-6, 4]) rect(c, "#c06a98", K + i, j, 2, 2);
    rect(c, back[0], K - 26, 112, 52, 24); rect(c, seat, K - 24, 108, 48, 8); rect(c, "#c06a98", K - 24, 108, 48, 2);
    for (const s of [-1, 1]) { rect(c, back[1], K + s * 32 - 6, 98, 12, 38); rect(c, back[2], K + s * 32 - 8, 94, 16, 4); rect(c, back[0], K + s * 32 + 2, 100, 4, 36); }
    rect(c, back[0], K - 48, 132, 96, 8); rect(c, back[1], K - 48, 132, 96, 2);
    glow(c, K, 44, 34, "#fff0b0", "cc");
    for (let i = 0; i < 10; i += 2) { rect(c, "#ffe9a0", K - i, 34 + i, i * 2 + 2, 2); rect(c, "#ffc870", K - i, 54 - i, i * 2 + 2, 2); }
    rect(c, "#ffffff", K - 2, 40, 4, 6);

    // 中景：島群沉入星霧，頂面壓暗
    const deep = ["#1b1648", "#241c5a", "#3d3080"];
    island(c, 150, 250, 92, 70, deep); island(c, 640, 268, 124, 84, deep); island(c, 884, 228, 60, 50, deep);
    for (const [x, y, h, l] of [[118, 246, 38, -.1], [140, 244, 56, 0], [164, 246, 32, .12], [604, 262, 44, -.08], [632, 260, 64, .02], [662, 262, 40, .1], [886, 222, 34, .05]])
      crystal(c, x, y, h, 6, l, ["#221a56", "#2c2268", "#443890"]);
    // 星光瀑布
    for (const [x, y, h] of [[196, 256, 150], [706, 272, 150], [430, 200, 110]])
      for (let j = 0; j < h; j += 4) for (let i = 0; i < 10; i += 2) if (rand(3)) rect(c, "#9fdcff" + hex((busy(y + j) ? 34 : 70) * (1 - j / h)), x + i + even(Math.sin(j / 20) * 2), y + j, 2, 4);

    // 下方星雲海
    for (const [base, amp, p, color, edge] of [[412, 16, 1, "#2a1f62", "#3a2b78"], [448, 14, 4, "#1f1850", "#2d2266"], [492, 8, 2, "#151038", "#4a3490"]])
      for (let x = 0; x < 960; x += 4) {
        const y = even(base + amp * Math.sin(x / 110 + p) - 12 * Math.abs(Math.sin(x / 34 + p)) - 5 * Math.abs(Math.sin(x / 13)));
        rect(c, color, x, y, 4, 540 - y); rect(c, edge, x, y, 4, 2);
        if (rand(3) === 0) rect(c, edge, x, y + 4, 4, 2);
      }
    // 近景水晶叢
    for (let x = 6; x < 960; x += 34 + rand(40)) for (let i = 0; i < 3; i++)
      crystal(c, x + i * 11, 540, 12 + rand(26), 4 + 2 * rand(2), (i - 1) * .16, ["#26336e", "#34508e", "#6aa4cc"]);
    for (const [x, l] of [[4, .1], [24, .2], [956, -.1], [936, -.2]]) crystal(c, x, 540, 90 + rand(60), 10, l, ["#0b0a26", "#131038", "#2a2460"]);
  }

  THEMES.sea = {
    paint: sea, weather: "bubble", accent: "#7df5dc",
    skin: {
      edge: "#06122a",
      soil: ["#8c6a62", "#7c5c5c", "#99766a"], soilLight: "#c49a7c", soilDark: "#523f4e",
      top: ["#c4925c", "#eac684", "#fff3c4"], blades: false, speck: "#ff9fa8",
      ladder: ["#a62f4c", "#cc4a58", "#ff7d6c", "#ffd8b8"],
      rock: ["#e6f4e4", "#a9c8c4", "#74989f", "#4c6c80", "#304a62"],
      wall: ["#4c4a62", "#75707e", "#b3a89c"], sign: ["#8c3a50", "#e87a70"]
    }
  };
  THEMES.neon = {
    paint: neon, weather: "rain", accent: "#ff6fcb",
    skin: {
      edge: "#0a0718",
      soil: ["#34405e", "#2c3654", "#3c4a6a"], soilLight: "#5f7698", soilDark: "#1a2038",
      top: ["#168aa4", "#2fd0e0", "#c8fff8"], blades: false, speck: null,
      ladder: ["#a8740e", "#d09a1c", "#ffd53a", "#fffab8"],
      rock: ["#e4ecf8", "#a4b2cc", "#74819f", "#4c5674", "#30364f"],
      wall: ["#2a3450", "#465474", "#7fa0bc"], sign: ["#2a3a66", "#4fe3ff"]
    }
  };
  THEMES.space = {
    paint: space, weather: "star", accent: "#ffd978",
    skin: {
      edge: "#07061a",
      soil: ["#5c5690", "#524c84", "#68629c"], soilLight: "#958fc8", soilDark: "#322c5c",
      top: ["#c08434", "#f4bc4c", "#fff4bc"], blades: false, speck: "#ffffff",
      ladder: ["#1c7ca8", "#38aace", "#74ecf4", "#eeffff"],
      rock: ["#f4ecff", "#c0b2e0", "#8c80b8", "#5e548c", "#3c3466"],
      wall: ["#3c3668", "#5c5690", "#a49cd4"], sign: ["#4a3a8c", "#f4bc4c"]
    }
  };
})();
