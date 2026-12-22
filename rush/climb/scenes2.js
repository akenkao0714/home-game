// 第 5 到 7 關背景：熔岩洞窟、螢光菇林、月夜古堡。
(() => {
  "use strict";
  const { rand, rect, sky, glow, disc, ridge } = Px;
  const even = n => 2 * Math.round(n / 2);

  // ---------- 熔岩洞窟 ----------

  // 上下粗、中間細的岩柱，lit 為受光側（1 右、-1 左）。
  function pillar(c, x, w, waist, color, edge, lit) {
    for (let y = 0; y < 540; y += 4) {
      const d = Math.abs(y - waist) / 300;
      const half = even(w * (.4 + d * d * .9) + Math.sin(y / 17 + x) * 4 + Math.sin(y / 41 + x) * 5 + rand(4));
      rect(c, color, x - half, y, half * 2, 4);
      const e = 4 + 2 * rand(4);
      rect(c, edge, lit > 0 ? x + half - e : x - half, y, e, 4);
      if (rand(7) === 0) rect(c, edge, x - half + 2 * rand(half), y, 6 + 2 * rand(5), 2);
    }
  }

  // 洞頂與鐘乳石。
  function ceiling(c, base, gap, len, color, edge) {
    for (let x = 0; x < 960; x += 4) {
      const y = even(base + Math.sin(x / 70 + base) * base * .35 + Math.sin(x / 19) * 4 + rand(5));
      rect(c, color, x, 0, 4, y);
      rect(c, edge, x, y - 2, 4, 2);
    }
    for (let x = rand(gap); x < 960; x += gap / 2 + rand(gap)) {
      const n = len * .4 + rand(len * .6), w = 6 + n / 7, cx = even(x);
      for (let j = 0; j < n + base; j += 4) {
        const half = even(Math.max(2, w * Math.pow(1 - j / (n + base), 1.3) + rand(3)));
        rect(c, color, cx - half, j, half * 2, 4);
        if (j > base * .7) rect(c, edge, cx + half - 2, j, 2, 4);
      }
    }
  }

  function lavafall(c, x, top, bottom, w, colors, halo) {
    glow(c, x, (top + bottom) / 2, (bottom - top) * .6, "#ff5a20", halo);
    for (let i = -w; i < w; i += 2) {
      const y0 = top + 2 * rand(4);
      rect(c, colors[Math.abs(i) > w * .6 ? 0 : 1], x + i, y0, 2, bottom - y0);
      for (let y = y0; y < bottom; y += 14 + 2 * rand(14))
        rect(c, colors[Math.abs(i) > w * .6 ? 1 : 2], x + i, y, 2, Math.min(bottom - y, 6 + 2 * rand(9)));
    }
    glow(c, x, bottom, w * 5, "#ff9a40", halo);
    for (let i = 0; i < 16; i++) rect(c, colors[2], x + even(rand(w * 5) - w * 2.5), bottom - 2 * rand(6), 4, 2);
  }

  function lava(c) {
    sky(c, ["#1e0a1a", "#3a1128", "#521a2a", "#5c1f2a", "#561c28", "#5c1e24", "#7c2c20"]);
    glow(c, 470, 170, 400, "#c04a30", "50");
    // 遠方洞壁的層理。
    for (let i = 0; i < 190; i++) {
      const x = rand(480) * 2, y = 60 + rand(200) * 2, w = 8 + 2 * rand(18);
      rect(c, i % 3 ? "#58182733" : "#c0523022", x, y, w, 2);
      rect(c, "#58182722", x + 6, y + 2, w, 4);
    }
    for (const [x, w, waist] of [[250, 22, 230], [372, 14, 200], [566, 18, 260], [668, 26, 210], [806, 16, 240]])
      pillar(c, x, w, waist, "#4c1828", "#6a2630", x < 470 ? 1 : -1);
    ceiling(c, 34, 46, 92, "#421426", "#64242e");
    
    lavafall(c, 470, 92, 462, 14, ["#6e2628", "#84322a", "#9c442e"], "20");
    ridge(c, 400, 26, 1, "#461526", 14);
    lavafall(c, 760, 130, 420, 6, ["#662428", "#782c2a", "#8c3a2c"], "18");
    for (const [x, w, waist] of [[164, 34, 250], [884, 44, 220]])
      pillar(c, x, w, waist, "#341024", "#5c1e2c", x < 470 ? 1 : -1);
    ridge(c, 436, 22, 4, "#321022", 18, (x, y) => { if (rand(3)) rect(c, "#5c1e2c", x, y, 6, 2); });

    // 熔岩湖：愈近愈亮，表面有冷卻的黑殼。
    glow(c, 480, 540, 470, "#ff6a24", "55");
    ["#5c1e22", "#742820", "#a03c20", "#cc5822", "#e67228", "#f58c30", "#ffa63e"].forEach((color, i) => {
      const y = [456, 466, 478, 490, 502, 514, 528][i];
      for (let x = 0; x < 960; x += 8) rect(c, color, x, y + even(Math.sin(x / 37 + i * 2) * 2 + rand(3)), 8, 540 - y);
    });
    for (let i = 0; i < 170; i++) {
      const d = rand(40), y = 460 + d * 2, w = 6 + 2 * rand(4 + d * .5);
      rect(c, d > 20 ? "#ffd772" : d > 10 ? "#e8803a" : "#b04a28", rand(480) * 2, y, w, 2);
    }
    for (let i = 0; i < 34; i++) {
      const y = 496 + 2 * rand(20), w = 18 + 2 * rand(24), x = rand(480) * 2;
      rect(c, "#59192a", x, y, w, 4);
      rect(c, "#7e2826", x + 4, y - 2, w - 10, 2);
      rect(c, "#ffd772", x + 2, y + 4, w - 4, 2);
    }

    // 亮的熔岩瀑布只放在左下角，那裡沒有樓面，不會和噴火機關混淆。
    lavafall(c, 190, 340, 494, 16, ["#c4501e", "#f08430", "#ffd06a"], "58");

    // 近景：洞頂、兩側岩壁。
    ceiling(c, 16, 74, 58, "#1d0a19", "#4e1828");
    for (const side of [0, 1]) for (let y = 0; y < 540; y += 4) {
      const w = even(20 + Math.pow(Math.abs(y - 270) / 270, 2) * 44 + Math.sin(y / 23 + side) * 6 + rand(6));
      rect(c, "#1d0a19", side ? 960 - w : 0, y, w, 4);
      rect(c, y > 400 ? "#a83e26" : "#4e1828", side ? 960 - w : w - 2, y, 2, 4);
      if (rand(5) === 0) rect(c, "#35111f", side ? 960 - w + 8 : 2 * rand(8), y, 8, 2);
    }
  }

  // ---------- 螢光菇林 ----------

  // 圓頂蘑菇。y 為傘緣高度，p: 傘暗、傘中、傘亮、菌褶、柄、柄亮、斑點。
  function shroom(c, x, y, r, h, foot, p, halo) {
    const lean = (rand(9) - 4) * r / 60;
    const stem = Math.max(4, r * .15);
    if (halo) glow(c, x, y, r * 2.1, p[3], halo);
    for (let j = y; j < foot; j += 2) {
      const t = (j - y) / (foot - y), sx = even(x + Math.sin(t * 3) * lean * 3);
      const half = even(stem * (.8 + t * t * .8) + Math.max(0, 1 - (j - y) / (r * .35)) * stem * .7);
      rect(c, p[4], sx - half, j, half * 2, 2);
      rect(c, p[5], sx - half + 2, j, Math.max(2, even(half * .4)), 2);
      if (rand(9) === 0) rect(c, p[5], sx + 2, j, even(half * .5), 2);
    }
    // 傘下發光的菌褶。
    const lip = r * .17;
    for (let j = 0; j < lip; j += 2) {
      const half = even(r * .94 * Math.sqrt(1 - (j / lip) ** 2));
      rect(c, p[3], x - half, y + j, half * 2, 2);
      for (let i = -half; i < half; i += 8) rect(c, p[0], x + i, y + j, 2, 2);
    }
    for (let j = 0; j < h; j += 2) {
      const t = 1 - j / h, half = even(r * Math.pow(1 - t ** 2.3, .5));
      const top = y - h + j;
      rect(c, p[1], x - half, top, half * 2, 2);
      const dark = even(half * (.35 + .3 * j / h) + rand(5));
      rect(c, p[0], x + half - dark, top, dark, 2);
      if (j < h * .75) rect(c, p[2], x - half + 2 * rand(2), top, even(half * .34 * (1 - j / h) + 4), 2);
    }
    rect(c, p[2], x - even(r) + 4, y - 2, even(r * 2) - 8, 2);
    for (const [u, v, s] of [[-.45, .45, .13], [.02, .7, .16], [.42, .4, .12], [-.12, .25, .08], [.68, .16, .07], [-.76, .16, .07]]) {
      const w = even(r * s), sy = y - even(h * v);
      if (w < 2) continue;
      rect(c, p[6], x + even(r * u) - w, sy - even(w * .5), w * 2, Math.max(2, even(w)));
      rect(c, p[6], x + even(r * u) - w + 2, sy - even(w * .5) - 2, Math.max(2, w * 2 - 4), Math.max(2, even(w)) + 4);
    }
  }

  function vine(c, x, len, color, leaf, bud) {
    for (let y = 0; y < len; y += 4) {
      const vx = x + even(Math.sin(y / 26 + x) * 5);
      rect(c, color, vx, y, 2, 4);
      if (y % 12 === 0) rect(c, leaf, y % 24 ? vx + 2 : vx - 6, y, 6, 4);
      if (y % 12 === 0) rect(c, color, y % 24 ? vx + 2 : vx - 4, y + 4, 4, 2);
    }
    if (bud) {
      const vx = x + even(Math.sin(len / 26 + x) * 5);
      glow(c, vx, len + 4, 22, bud, "66");
      rect(c, bud, vx - 2, len, 6, 6);
      rect(c, "#e6fff0", vx, len + 2, 2, 2);
    }
  }

  function fern(c, x, y, size, color) {
    for (const d of [-1, -.6, -.2, .3, .7, 1]) for (let i = 0; i < size; i += 2) {
      const t = i / size, fx = x + even(d * i * .9), fy = y - even(size * Math.sin(t * 2.3) * (1.15 - Math.abs(d) * .5));
      rect(c, color, fx, fy, 4, 4);
      if (i % 6 === 0) rect(c, color, fx - 2, fy + 2, 4, 6 - even(t * 4));
    }
  }

  function mushroom(c) {
    sky(c, ["#0b1838", "#103050", "#1a5068", "#226474", "#1b5166", "#143c54", "#0e2a42", "#091c30"]);
    glow(c, 400, 150, 380, "#5ad0c0", "50");
    for (let i = 0; i < 70; i++) rect(c, "#a8f0e066", rand(480) * 2, rand(70) * 2, 2, 2);
    // 遠處高聳的樹幹。
    for (let i = 0; i < 17; i++) {
      const x = i * 60 + rand(30), w = 10 + 2 * rand(8);
      for (let y = 0; y < 420; y += 4)
        rect(c, "#17465d", x + even(Math.sin(y / 60 + i) * 5), y, w + even(Math.max(0, 40 - y) / 4), 4);
    }
    // 薄霧中的遠菇，只有剪影。
    const haze = ["#205a70", "#266678", "#33788a", "#4a98a0", "#205a70", "#2c6e80", "#3b8492"];
    for (const [x, y, r, h] of [[60, 128, 42, 36], [176, 84, 34, 32], [560, 112, 46, 40], [664, 66, 30, 28], [906, 120, 48, 40]])
      shroom(c, x, y, r, h, 420, haze, "30");
    ridge(c, 262, 22, 1, "#174a60", 10);

    // 主角巨菇與同伴。
    const violet = ["#3c3a78", "#54509a", "#7a74c0", "#4a9ca6", "#285870", "#3a7488", "#9c9ada"];
    const teal = ["#1e5672", "#287088", "#3e92a0", "#52a89e", "#21506a", "#30687e", "#74bcb8"];
    shroom(c, 800, 118, 88, 74, 470, teal, "48");
    shroom(c, 356, 104, 138, 90, 500, violet, "58");
    ridge(c, 322, 24, 3, "#133d54", 12, (x, y) => { if (rand(3) === 0) rect(c, "#1f586a", x, y, 6, 2); });
    const dimV = ["#26305e", "#303c70", "#40508a", "#3a8090", "#1a4258", "#24546a", "#566aa0"];
    const dimT = ["#164258", "#1c5266", "#286a7a", "#3e8e8e", "#17405a", "#20526a", "#3c8088"];
    shroom(c, 110, 292, 74, 52, 500, dimT, "34");
    shroom(c, 584, 284, 66, 50, 500, dimV, "34");
    shroom(c, 214, 430, 48, 34, 540, dimV, "2c");
    shroom(c, 700, 432, 60, 42, 540, dimT, "2c");
    ridge(c, 436, 20, 5, "#0e2c42", 12, (x, y) => {
      if (rand(3) === 0) rect(c, "#184a5a", x, y, 6, 2);
      if (rand(9) === 0) fern(c, x, y + 4, 14 + rand(10), "#0e2c42");
    });
    for (let i = 0; i < 46; i++) {
      const x = rand(480) * 2, y = 200 + rand(160) * 2;
      rect(c, i % 3 ? "#4aa89a88" : "#8088c888", x, y, 2, 2);
    }

    // 近景：底部草叢與小菇、兩側樹幹、垂藤。
    ridge(c, 516, 6, 2, "#071626", 8);
    for (let x = 10; x < 960; x += 34 + rand(30)) fern(c, x, 528, 16 + rand(14), "#071626");
    for (let i = 0; i < 15; i++) {
      const x = 24 + i * 64 + 2 * rand(14), r = 8 + 2 * rand(4);
      shroom(c, x, 518 + 2 * rand(4), r, r, 540,
        i % 2 ? ["#2c7a88", "#48b4ac", "#a4f0d0", "#d0ffe0", "#4a8a98", "#8accc8", "#e0fff0"]
          : ["#5c4c9c", "#8872cc", "#c4b0f4", "#b0f0e8", "#5a6a9c", "#96a4d0", "#f0e4ff"], "60");
    }
    for (const side of [0, 1]) for (let y = 0; y < 540; y += 4) {
      const w = even(16 + Math.pow(Math.abs(y - 230) / 270, 2) * 26 + Math.sin(y / 31 + side * 2) * 5 + rand(4));
      rect(c, "#071626", side ? 960 - w : 0, y, w, 4);
      rect(c, "#14404e", side ? 960 - w : w - 2, y, 2, 4);
    }
    for (let x = 0; x < 960; x += 6) {
      const h = even(12 + Math.sin(x / 44) * 6 + Math.sin(x / 13) * 4 + rand(8));
      rect(c, "#071626", x, 0, 6, h);
      if (rand(3) === 0) rect(c, "#14404e", x, h - 2, 6, 2);
    }
    for (let i = 0; i < 21; i++)
      vine(c, 20 + i * 46 + 2 * rand(12), 26 + 2 * rand(28), "#0a2436", "#164a52", i % 3 ? null : "#8af0c0");
  }

  // ---------- 月夜古堡 ----------

  // 塔樓，p: 牆、受光、暗縫、屋頂、屋頂受光。月亮在左，左側受光。
  function tower(c, x, top, w, foot, roof, p) {
    rect(c, p[0], x, top, w, foot - top);
    rect(c, p[1], x, top, 4, foot - top);
    for (let i = 0; i < (foot - top) * w / 420; i++)
      rect(c, rand(3) ? p[2] : p[1], x + 4 + 2 * rand(w / 2 - 6), top + 8 + 2 * rand((foot - top) / 2 - 6), 6, 2);
    rect(c, p[0], x - 4, top, w + 8, 10);
    rect(c, p[1], x - 4, top, w + 8, 2);
    rect(c, p[2], x, top + 10, w, 2);
    if (roof) {
      for (let j = 0; j < roof; j += 2) {
        const half = even((w / 2 + 8) * Math.pow(j / roof, 1.15));
        rect(c, p[3], x + w / 2 - half, top - roof + j, half * 2, 2);
        rect(c, p[4], x + w / 2 - half, top - roof + j, Math.max(2, even(half * .4)), 2);
        if (j % 10 === 8) rect(c, p[2], x + w / 2 - half + 2, top - roof + j, half * 2 - 2, 2);
      }
      rect(c, p[3], x + w / 2 - 1, top - roof - 14, 2, 16);
      rect(c, p[4], x + w / 2 + 1, top - roof - 14, 10, 4);
      rect(c, p[4], x + w / 2 + 1, top - roof - 10, 6, 2);
    } else for (let i = x - 4; i < x + w; i += 12) {
      rect(c, p[0], i, top - 8, 8, 8);
      rect(c, p[1], i, top - 8, 8, 2);
    }
  }

  function windowLit(c, x, y, w, h, halo = "50") {
    if (halo) glow(c, x + w / 2, y + h / 2, h * 1.6, "#ffb050", halo);
    rect(c, "#1c1238", x - 2, y - 2, w + 4, h + 4);
    rect(c, "#f0a048", x, y, w, h);
    rect(c, "#ffd880", x, y + 2, w, even(h / 2));
    rect(c, "#1c1238", x, y, 2, 2);
    rect(c, "#1c1238", x + w - 2, y, 2, 2);
    if (w > 4) rect(c, "#8c4c38", x + even(w / 2) - (w % 4 ? 1 : 0), y, 2, h);
  }

  function branch(c, x, y, len, angle, w, color) {
    let a = angle;
    for (let i = 0; i < len; i += 2) {
      a += (rand(7) - 3) * .05;
      x += Math.cos(a) * 2;
      y += Math.sin(a) * 2;
      const t = Math.max(2, even(w * (1 - i / len * .6)));
      rect(c, color, even(x - t / 2), even(y), t, t);
    }
    if (w > 2) for (const d of w > 8 ? [-.75, -.15, .6] : [-.55, .5])
      branch(c, x, y, len * (.55 + rand(20) / 100), a + d, w * .55, color);
  }

  // 墓碑只放在遠丘與最底部，不靠近樓面。
  function grave(c, x, y, s, kind, color, edge) {
    if (kind) {
      rect(c, color, x - s / 5, y - s * 1.7, s * .4, s * 1.8);
      rect(c, color, x - s * .6, y - s * 1.3, s * 1.2, s * .4);
      rect(c, edge, x - s * .6, y - s * 1.3, s * 1.2, 2);
      rect(c, edge, x - s / 5, y - s * 1.7, 2, s * 1.7);
    } else {
      rect(c, color, x - s * .6, y - s, s * 1.2, s * 1.1);
      rect(c, color, x - s * .4, y - s * 1.3, s * .8, s * .4);
      rect(c, edge, x - s * .4, y - s * 1.3, s * .8, 2);
      rect(c, edge, x - s * .6, y - s, 2, s);
    }
  }

  function fog(c, y, color, n) {
    for (let i = 0; i < n; i++) {
      const cx = rand(480) * 2, w = 90 + rand(120), h = 10 + rand(14), cy = y + rand(24);
      for (let j = -h; j < h; j += 4) {
        const half = even(w * Math.sqrt(1 - (j / h) ** 2) + rand(24));
        rect(c, color, cx - half, even(cy + j), half * 2, 4);
      }
    }
  }

  function castle(c) {
    sky(c, ["#150f38", "#2c1c5c", "#4c2f80", "#6c4498", "#5a3c88", "#40306e", "#2c2454", "#1a1838"]);
    for (let i = 0; i < 120; i++) {
      const x = rand(480) * 2, y = rand(84) * 2;
      rect(c, i % 4 ? "#d8c8ff88" : "#fff4d8cc", x, y, 2, 2);
      if (i % 17 === 0) { rect(c, "#e8dcff88", x - 2, y, 6, 2); rect(c, "#e8dcff88", x, y - 2, 2, 6); }
    }
    glow(c, 270, 96, 300, "#c8a8f0", "88");
    disc(c, 270, 96, 78, "#d8c8ec");
    disc(c, 266, 92, 72, "#f0e6f4");
    for (const [x, y, r] of [[240, 70, 14], [296, 112, 18], [250, 128, 10], [304, 62, 8], [222, 106, 8], [276, 88, 6]]) {
      disc(c, x, y, r, "#d4c4e6");
      disc(c, x + 2, y + 2, r - 4, "#e0d2ec");
    }
    // 掠過月亮的雲。
    for (const [x, y, w] of [[130, 60, 170], [250, 138, 210], [-40, 120, 180], [430, 44, 150], [880, 76, 150]]) {
      for (let i = 0; i < w; i += 4) {
        const h = even(Math.max(2, Math.sin(i / w * Math.PI) * (9 + 3 * Math.sin(i / 13) + 2 * Math.sin(i / 6))));
        rect(c, "#5c3f90", x + i, y - h, 4, h);
        rect(c, "#a486cc", x + i, y - h, 4, 2);
      }
      rect(c, "#5c3f90", x - 18, y, w + 30, 2);
      rect(c, "#5c3f90", x + w / 3, y + 4, w / 3, 2);
    }
    ridge(c, 176, 26, 4, "#583c88", 10);
    ridge(c, 216, 24, 1, "#4a3478", 10);

    // 城堡：背後的塔較淡，前方較深。
    const far = ["#40306e", "#5c468e", "#362860", "#38285f", "#54407f"];
    const near = ["#2c2150", "#4c3a78", "#221a42", "#241a48", "#483672"];
    tower(c, 566, 96, 30, 300, 48, far);
    tower(c, 742, 62, 34, 300, 44, far);
    tower(c, 850, 104, 30, 300, 46, far);
    for (const [x, y] of [[578, 118], [756, 84], [862, 126]]) windowLit(c, x, y, 6, 12, "30");
    // 城堡所在的山崖。
    for (let x = 440; x < 960; x += 4) {
      const y = even(236 + Math.pow(Math.max(0, 560 - x) / 12, 1.7) + Math.sin(x / 21) * 5 + rand(6));
      rect(c, "#33275c", x, y, 4, 540 - y);
      if (rand(2)) rect(c, "#483672", x, y, 4, 2);
      if (rand(4) === 0) rect(c, "#3d2f68", x, y + 10 + 2 * rand(40), 4, 8 + 2 * rand(12));
    }
    tower(c, 600, 134, 236, 262, 0, near);
    tower(c, 660, 82, 60, 262, 66, near);
    tower(c, 584, 112, 40, 268, 0, near);
    tower(c, 794, 98, 44, 268, 58, near);
    tower(c, 890, 150, 40, 272, 40, near);
    rect(c, near[0], 834, 184, 60, 80);
    for (let x = 836; x < 890; x += 12) rect(c, near[0], x, 176, 8, 8);
    for (const [x, y, w, h] of [[684, 100, 12, 20], [672, 146, 6, 14], [702, 146, 6, 14], [600, 130, 8, 14],
      [812, 118, 8, 16], [812, 152, 8, 14], [638, 154, 6, 12], [744, 154, 6, 12], [768, 154, 6, 12], [906, 166, 8, 12]])
      windowLit(c, x, y, w, h, y < 135 ? "50" : "20");
    for (const [x, y] of [[600, 214], [640, 210], [812, 212], [860, 214], [906, 212]]) windowLit(c, x, y, 6, 10, "28");
    // 城門。
    for (const [r, top, color] of [[20, 212, "#5a4684"], [16, 216, "#150f2c"]])
      for (let y = top; y < 262; y += 2) {
        const half = even(y < top + r ? r * Math.sqrt(1 - ((top + r - y - 1) / r) ** 2) : r);
        rect(c, color, 690 - half, y, half * 2, 2);
      }
    for (let x = 680; x < 704; x += 8) rect(c, "#3c2f60", x, 222, 2, 40);
    rect(c, "#3c2f60", 676, 238, 28, 2);

    fog(c, 262, "#8a68b412", 12);
    // 墓園遠丘。
    ridge(c, 290, 18, 2, "#2f2556", 6, (x, y) => { if (rand(3) === 0) rect(c, "#43346e", x, y, 6, 2); });
    for (const [x, s, k] of [[132, 10, 0], [172, 8, 1], [330, 10, 1], [368, 8, 0], [404, 10, 0], [560, 8, 1]]) {
      const y = 290 + 18 * Math.sin(x / 123 + 2) + 5.4 * Math.sin(x / 48);
      grave(c, x, even(y) + 2, s, k, "#2f2556", "#4a3a78");
    }
    branch(c, 246, 306, 34, -1.5, 8, "#2f2556");
    ridge(c, 384, 24, 0, "#241d47", 8, (x, y) => {
      if (rand(3) === 0) rect(c, "#352a5c", x, y, 6, 2);
      if (rand(5) === 0) rect(c, "#241d47", x, y - 6, 2, 8);
    });
    branch(c, 520, 380, 44, -1.7, 12, "#241d47");
    branch(c, 800, 394, 36, -1.4, 10, "#241d47");
    // 鐵柵欄，藏在低霧裡。
    for (let x = 0; x < 960; x += 16) {
      const y = 434 + even(Math.sin(x / 90) * 6);
      rect(c, "#1b1638", x, y, 4, 70);
      rect(c, "#1b1638", x - 2, y + 4, 8, 2);
      rect(c, "#1b1638", x, y + 14, 16, 2);
    }
    fog(c, 420, "#7a62a812", 14);
    ridge(c, 470, 12, 3, "#1a1636", 8);
    fog(c, 486, "#8a74bc16", 16);

    // 近景：底部墓碑與兩側枯樹。
    ridge(c, 528, 5, 1, "#0e0b22", 6);
    for (let x = 60; x < 930; x += 54 + rand(50)) grave(c, even(x), 532, 14 + 2 * rand(3), rand(3) === 0, "#0e0b22", "#4a3c74");
    fog(c, 530, "#a08cd01c", 14);
    branch(c, 6, 540, 60, -1.5, 18, "#0e0b22");
    branch(c, 0, 290, 46, -1.2, 10, "#1c1638");
    branch(c, 950, 540, 84, -1.6, 20, "#0e0b22");
  }

  THEMES.lava = {
    paint: lava,
    weather: "ember",
    accent: "#ff9a48",
    skin: {
      edge: "#120812",
      soil: ["#3c3444", "#352e3e", "#453b4c"], soilLight: "#645468", soilDark: "#221c2a",
      top: ["#8c7078", "#c8a498", "#ffe4c0"],
      blades: false, speck: "#ffb050",
      ladder: ["#53607c", "#7488a4", "#a4bcd0", "#f0fcff"],
      rock: ["#e8e0e4", "#aca4b4", "#7c7890", "#545268", "#363448"],
      wall: ["#2e2838", "#4a4052", "#7c6c7c"],
      sign: ["#4c4668", "#8c86ac"]
    }
  };
  THEMES.mushroom = {
    paint: mushroom,
    weather: "spore",
    accent: "#7af0c8",
    skin: {
      edge: "#080e20",
      soil: ["#4a3658", "#42304e", "#533e62"], soilLight: "#74567e", soilDark: "#2a1e38",
      top: ["#2c8c78", "#5cd0a0", "#ccffd0"],
      blades: true, speck: "#f0b8ff",
      ladder: ["#a4583c", "#c47c48", "#f4b060", "#fff0a8"],
      rock: ["#e0ecec", "#a8b8c8", "#7888a4", "#50607c", "#344058"],
      wall: ["#3a3054", "#584a74", "#8c7ca4"],
      sign: ["#7c4440", "#c88454"]
    }
  };
  THEMES.castle = {
    paint: castle,
    weather: "none",
    accent: "#c8a4ff",
    skin: {
      edge: "#0c0a1c",
      soil: ["#585878", "#50506e", "#626284"], soilLight: "#8080a4", soilDark: "#363650",
      top: ["#7c80a4", "#b4b8d8", "#f4f4ff"],
      blades: false, speck: null,
      ladder: ["#9c5030", "#b86c38", "#eca048", "#ffe490"],
      rock: ["#ece8f0", "#b8b8cc", "#8888a8", "#5c5c80", "#3c3c5c"],
      wall: ["#444462", "#64648a", "#9898bc"],
      sign: ["#703848", "#b86c58"]
    }
  };
})();
