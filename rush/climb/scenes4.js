// 第 11～15 關背景：雲海浮島、地底礦坑、機械鐘塔、雷雨天空城、龍之巔。
(() => {
  "use strict";
  const { rand, rect, sky, glow, disc, ridge } = Px;
  const TAU = Math.PI * 2, { sin, cos, abs, floor, round } = Math;
  const even = v => 2 * round(v / 2);

  // 積雲：上亮下暗的圓堆，底部切平。
  function puff(c, x, y, w, [lit, mid, dark]) {
    const n = Math.max(3, round(w / 26)), balls = [];
    for (let i = 0; i < n; i++) { const k = i / (n - 1) * 2 - 1; balls.push([even(x + k * w / 2), even(10 + (1 - k * k) * w * .16 + rand(8))]); }
    balls.forEach(([bx, r]) => half(c, bx, y, r, dark, 0));
    balls.forEach(([bx, r]) => half(c, bx - 2, y, r, mid, 6));
    balls.forEach(([bx, r]) => half(c, bx - 4, y, r, lit, Math.max(10, r)));
  }
  function half(c, x, y, r, color, lift) {
    for (let j = -r; j < 0; j += 2) { if (j > -lift) break; const w = even(Math.sqrt(r * r - j * j)); rect(c, color, x - w, y + j, w * 2, 2); }
  }
  // 浮島：頂面有草，下方收成尖岩。
  function isle(c, x, y, w, h, [top, lit, mid, dark]) {
    for (let j = 0; j < h; j += 4) {
      const half = even(w / 2 * (1 - (j / h) ** 1.4) + rand(6));
      rect(c, mid, x - half, y + j, half * 2, 4); rect(c, lit, x - half, y + j, even(half * .4), 4); rect(c, dark, x + even(half * .4), y + j, even(half * .6), 4);
    }
    rect(c, top, x - w / 2 - 4, y - 4, w + 8, 6);
    for (let i = -w / 2; i < w / 2; i += 6) rect(c, top, x + i, y, 4, 2 + 2 * rand(4));
  }
  function gear(c, x, y, r, teeth, [lit, mid, dark], turn = 0) {
    for (let i = 0; i < teeth; i++) { const a = i / teeth * TAU + turn, z = even(r * .24) + 2; rect(c, mid, even(x + cos(a) * r - z / 2), even(y + sin(a) * r - z / 2), z, z); }
    disc(c, x, y, even(r), dark); disc(c, x - 2, y - 2, even(r - 4), mid); disc(c, x, y, even(r * .66), dark);
    for (let i = 0; i < 6; i++) for (let q = 0; q < r * .72; q += 4) rect(c, mid, even(x + cos(i * TAU / 6 + turn) * q) - 2, even(y + sin(i * TAU / 6 + turn) * q) - 2, 6, 6);
    disc(c, x, y, even(r * .24), lit); disc(c, x, y, even(r * .1), dark);
  }
  // 尖峰：左亮右暗。
  function peak(c, x, top, base, slope, [lit, mid, dark]) {
    for (let y = top; y < base; y += 4) {
      const w = even((y - top) * slope + rand(6)), m = even(sin(y / 17) * 6);
      rect(c, dark, x - w, y, w * 2 + 2, 4); rect(c, mid, x - w, y, Math.max(2, w + m), 4); if (rand(3)) rect(c, lit, x - w, y, 4 + 2 * rand(4), 4);
    }
  }
  function bolt(c, x, y, end, color, core) {
    while (y < end) {
      const nx = x + 2 * (rand(17) - 8), h = 12 + 2 * rand(8);
      for (let j = 0; j < h; j += 2) { const k = even(x + (nx - x) * j / h); rect(c, color, k - 2, y + j, 6, 2); rect(c, core, k, y + j, 2, 2); }
      if (rand(5) === 0) for (let j = 0, d = rand(2) ? 1 : -1; j < 26; j += 2) rect(c, color, even(nx + d * j * .8), y + h + j, 2, 2);
      x = nx; y += h;
    }
  }

  // ───────── 雲海浮島 ─────────
  function cloud(c) {
    sky(c, ["#3f7fd0", "#6aa8e6", "#9ccff0", "#d2e8ee", "#ffe2c4", "#f6b9b0"]);
    glow(c, 760, 80, 250, "#fff4c8", "cc"); disc(c, 760, 80, 38, "#fff8dc"); disc(c, 756, 76, 30, "#ffffff");
    for (const [x, y, w] of [[120, 96, 190], [420, 66, 130], [600, 130, 170], [900, 150, 150]]) puff(c, x, y, w, ["#ffffff", "#e6f2fc", "#b9d6f0"]);
    const far = ["#9cc8b0", "#a8b8d8", "#8ea4cc", "#7890be"];
    isle(c, 270, 150, 90, 56, far); isle(c, 520, 208, 70, 44, far); isle(c, 850, 226, 110, 62, far);
    // 主島：瀑布與小神殿
    const near = ["#6cae7c", "#a89cb4", "#8580a4", "#625e8a"];
    isle(c, 420, 246, 210, 96, near); isle(c, 110, 268, 130, 70, near); isle(c, 740, 300, 150, 76, near);
    for (let i = 0; i < 5; i++) { rect(c, "#c8bcd4", 360 + i * 26, 196, 10, 48); rect(c, "#f2e8ee", 360 + i * 26, 196, 4, 48); }
    rect(c, "#b4a6c8", 350, 184, 134, 12); rect(c, "#f2e8ee", 350, 184, 134, 4);
    for (let j = 0; j < 9; j++) rect(c, "#cfc2da", 360 + j * 6, 182 - j * 2, 114 - j * 12, 2);
    for (const [x, y, h] of [[494, 246, 150], [70, 268, 120], [796, 300, 110]]) for (let j = 0; j < h; j += 4) for (let i = 0; i < 14; i += 2) if (rand(4)) rect(c, i < 5 ? "#ffffffaa" : "#bfe4ff99", x + i, y + j, 2, 4);
    for (const [y, a, b] of [[400, "#e8f0fa", "#c4d6ee"], [452, "#d4e0f4", "#a9bfe2"], [512, "#b8c8ea", "#8ea6d6"]])
      for (let x = -30; x < 1000; x += 70) puff(c, x + rand(40), y + 40, 110 + rand(50), [a, a, b]);
    rect(c, "#8ea6d6", 0, 532, 960, 8);
  }

  // ───────── 地底礦坑 ─────────
  function mine(c) {
    rect(c, "#1c1624", 0, 0, 960, 540);
    for (let y = 0; y < 540; y += 14) for (let x = -(y % 28); x < 960; x += 28) {
      const v = rand(5); rect(c, ["#251c2c", "#2a2030", "#302434", "#221a2a", "#2c2232"][v], x, y, 28 - 2 * rand(3), 14 - 2 * rand(2));
      if (v === 2) rect(c, "#3c2e40", x + 2, y, 14, 2);
    }
    // 深處的隧道
    for (const [x, y, r] of [[250, 250, 92], [700, 118, 76], [640, 420, 84]]) { disc(c, x, y, r + 8, "#3e2f3e"); disc(c, x, y, r, "#120e1a"); glow(c, x, y + 20, r, "#ff9a3c", "50"); }
    // 木支架
    const beam = (x, y, w, h) => { rect(c, "#2e1c1c", x - 2, y, w + 4, h); rect(c, "#5c3a2a", x, y, w, h); rect(c, "#80543a", x, y, w > h ? w : 4, w > h ? 4 : h); };
    for (const x of [44, 330, 560, 880]) { beam(x, 0, 18, 540); for (const y of [44, 196, 346]) { beam(x - 44, y, 106, 12); for (let i = 0; i < 30; i += 2) { rect(c, "#4a2e24", x - 8 - i, y + 40 - i, 6, 4); rect(c, "#4a2e24", x + 20 + i, y + 40 - i, 6, 4); } } }
    // 礦石與水晶
    for (const [x, y, a, b] of [[150, 90, "#48d8e8", "#1f7fa8"], [470, 60, "#ffd040", "#a8702c"], [800, 220, "#e070d0", "#7c2890"], [130, 400, "#ffd040", "#a8702c"], [460, 300, "#78d850", "#2a6a48"], [800, 400, "#48d8e8", "#1f7fa8"]]) {
      glow(c, x, y, 54, a, "55");
      for (let i = 0; i < 9; i++) { const px = x + 2 * (rand(33) - 16), py = y + 2 * (rand(21) - 10), z = 4 + 2 * rand(4); rect(c, "#14101c", px - 2, py - 2, z + 4, z + 4); rect(c, b, px, py, z, z); rect(c, a, px, py, z - 2, 2); }
    }
    for (const [x, y] of [[190, 60], [440, 208], [720, 208], [200, 358], [520, 358], [830, 60]]) {
      rect(c, "#14101c", x + 3, y - 60, 2, 60); glow(c, x + 4, y + 8, 80, "#ffb04a", "99");
      rect(c, "#14101c", x - 4, y, 16, 20); rect(c, "#ffd878", x - 2, y + 4, 12, 12); rect(c, "#fff8dc", x + 2, y + 6, 4, 8);
    }
    // 礦車
    rect(c, "#14101c", 600, 446, 72, 34); rect(c, "#54506c", 604, 448, 64, 26); rect(c, "#7c7898", 604, 448, 64, 4);
    for (let i = 0; i < 9; i++) disc(c, 612 + i * 6, 444 - 2 * rand(4), 6, i % 2 ? "#ffd040" : "#c88a30");
    rect(c, "#0e0a14", 0, 500, 960, 40);
    for (let x = 0; x < 960; x += 36) rect(c, "#4a2e24", x, 516, 22, 8);
    rect(c, "#8a86a4", 0, 510, 960, 4);
  }

  // ───────── 機械鐘塔 ─────────
  function clock(c) {
    sky(c, ["#16243c", "#1f3850", "#2c4c5c", "#30424e", "#231f33"]);
    for (let y = 0; y < 540; y += 20) for (let x = y % 40 ? -20 : 0; x < 960; x += 40) if (rand(3)) rect(c, "#ffffff" + (rand(2) ? "06" : "0b"), x, y, 38, 18);
    const brass = ["#e8c070", "#8c6a48", "#54403c"], dim = ["#7c6a5c", "#4c4648", "#34323e"];
    gear(c, 110, 130, 100, 16, dim); gear(c, 256, 56, 58, 12, dim, .2); gear(c, 860, 420, 120, 18, dim, .1); gear(c, 706, 470, 62, 12, dim); gear(c, 70, 430, 76, 14, dim, .15); gear(c, 890, 130, 70, 14, dim);
    // 大鐘面
    const X = 500, Y = 232, R = 176;
    glow(c, X, Y, 270, "#ffd890", "77");
    disc(c, X, Y, R + 14, "#2a2430"); disc(c, X, Y, R + 8, brass[1]); disc(c, X - 2, Y - 2, R + 2, brass[0]); disc(c, X, Y, R - 6, "#b8a488"); disc(c, X, Y, R - 12, "#cdbb9c");
    disc(c, X, Y, 104, "#bfac90"); disc(c, X, Y, 98, "#c8b698");
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * TAU, big = i % 5 === 0;
      for (let q = R - (big ? 48 : 26); q < R - 18; q += 4) rect(c, big ? "#54403c" : "#94826c", even(X + cos(a) * q) - (big ? 4 : 1), even(Y + sin(a) * q) - (big ? 4 : 1), big ? 8 : 2, big ? 8 : 2);
    }
    const hand = (a, len, w) => { for (let q = -20; q < len; q += 2) { const z = q > len - 24 ? Math.max(2, even(w * (len - q) / 16)) : w; rect(c, "#4c3a44", even(X + cos(a) * q - z / 2), even(Y + sin(a) * q - z / 2), z, z); } };
    hand(-TAU / 4 + TAU * .93, 88, 12); hand(-TAU / 4 + TAU * .16, 136, 8);
    disc(c, X, Y, 14, "#54403c"); disc(c, X - 2, Y - 2, 8, brass[0]);
    gear(c, 262, 330, 66, 12, brass, .1); gear(c, 356, 410, 44, 10, brass); gear(c, 742, 324, 54, 12, brass, .2); gear(c, 760, 60, 48, 10, brass);
    // 管線與鐘擺
    for (const [x, w] of [[14, 14], [180, 10], [812, 10], [934, 14]]) { rect(c, "#1c1a28", x - 2, 0, w + 4, 540); rect(c, "#6c5a50", x, 0, w, 540); rect(c, "#a08868", x, 0, 4, 540); for (let y = 30; y < 540; y += 90) rect(c, "#8c7458", x - 4, y, w + 8, 10); }
    for (const x of [430, 580]) { rect(c, "#54403c", x, 400, 6, 90); disc(c, x + 3, 496, 20, "#54403c"); disc(c, x + 1, 494, 16, brass[1]); disc(c, x - 2, 490, 6, brass[0]); }
    rect(c, "#14121c", 0, 520, 960, 20);
  }

  // ───────── 雷雨天空城 ─────────
  function storm(c) {
    sky(c, ["#15142e", "#252350", "#3b3670", "#4e4a82", "#37345e", "#1c1b38"]);
    glow(c, 650, 150, 260, "#a8b8ff", "66");
    const dark = ["#5a5690", "#403c70", "#2a284e"], low = ["#3c3a66", "#2e2c54", "#201f3e"];
    for (let x = -20; x < 1000; x += 90) puff(c, x + rand(40), 46 + rand(30), 170 + rand(60), dark);
    bolt(c, 250, 40, 150, "#4c4e90", "#8088d0"); bolt(c, 806, 50, 140, "#4c4e90", "#8088d0"); bolt(c, 560, 60, 130, "#44467e", "#6c74b8");
    glow(c, 250, 80, 110, "#c0ccff", "88"); glow(c, 806, 80, 110, "#c0ccff", "88");
    // 空中城堡
    const tower = (x, top, w, base) => {
      rect(c, "#1b1a38", x - 2, top, w + 4, base - top); rect(c, "#383663", x, top, w, base - top); rect(c, "#54528a", x, top, 4, base - top);
      for (let i = 0; i < w; i += 10) rect(c, "#383663", x + i, top - 6, 6, 6);
      for (let j = 0; j < w * .9; j += 2) { const k = even(j * .56); rect(c, "#4a3468", x + w / 2 - k, top - 8 - w * .9 + j, k * 2 + 2, 2); }
      for (let y = top + 18; y < base - 16; y += 34) { glow(c, x + w / 2, y + 5, 18, "#ffd070", "88"); rect(c, "#ffdc88", x + w / 2 - 3, y, 6, 12); }
    };
    tower(470, 130, 44, 290); tower(430, 180, 30, 290); tower(526, 170, 34, 290); tower(396, 220, 26, 290); tower(572, 212, 28, 290);
    rect(c, "#2c2a54", 390, 246, 216, 50); rect(c, "#54528a", 390, 246, 216, 4); for (let i = 0; i < 216; i += 16) rect(c, "#2c2a54", 390 + i, 238, 10, 8);
    isle(c, 498, 296, 260, 90, ["#4c5a80", "#46446e", "#36345c", "#262448"]);
    isle(c, 130, 250, 100, 56, ["#3f4c70", "#3c3a62", "#302e54", "#222042"]); tower(116, 180, 28, 250);
    isle(c, 850, 330, 120, 60, ["#3f4c70", "#3c3a62", "#302e54", "#222042"]); tower(832, 262, 30, 330);
    for (const y of [420, 470, 530]) for (let x = -20; x < 1000; x += 80) puff(c, x + rand(40), y + 24, 130 + rand(60), low);
    rect(c, "#201f3e", 0, 530, 960, 10);
  }

  // ───────── 龍之巔 ─────────
  function dragon(c) {
    sky(c, ["#2a0f2c", "#5c1c3c", "#a8343c", "#e8683c", "#a83c40", "#481c38", "#1c1028"]);
    glow(c, 320, 170, 280, "#ffc060", "aa"); disc(c, 320, 170, 84, "#ffb85c"); disc(c, 316, 166, 74, "#ffd888"); disc(c, 312, 162, 58, "#ffecb8");
    for (const [x, y, w] of [[80, 70, 220], [420, 50, 180], [720, 84, 260], [930, 40, 160], [560, 150, 150]]) puff(c, x, y, w, ["#c84c48", "#8c2c40", "#561c38"]);
    // 掠過夕陽的龍影
    for (const [x, y, k] of [[340, 130, 1], [236, 96, .6], [560, 70, .5]]) for (let i = -40; i <= 40; i += 2) { const h = 2 + even((1 - abs(i) / 40) * 8 * k); rect(c, "#3a1430", even(x + i * k), even(y - abs(sin(i / 13)) * 20 * k), 2, h); if (abs(i) < 6) rect(c, "#3a1430", even(x + i * k), even(y - 2), 2, even(16 * k)); }
    const far = ["#8c3440", "#6c2840", "#4e1e38"], near = ["#5c2840", "#401c38", "#2a142e"];
    for (const [x, t, l] of [[60, 190, .5], [470, 160, .46], [600, 210, .5], [930, 170, .5]]) peak(c, x, t, 540, l, far);
    peak(c, 760, 96, 540, .56, near); // 火山口
    rect(c, "#ffd24d", 742, 98, 38, 4); glow(c, 760, 92, 120, "#ff8c2b", "bb");
    for (const [x, d, n] of [[752, -1, 100], [768, 1, 120]]) for (let i = 0, k = x; i < n; i += 2) { k += d * (rand(3) - .4); const w = 4 + 2 * rand(3); rect(c, "#d8402c", even(k), 100 + i * 2, w + 4, 4); rect(c, "#ff9c3c", even(k) + 2, 100 + i * 2, w - 2, 4); }
    peak(c, 200, 270, 540, .8, near); peak(c, 500, 310, 540, .9, near); peak(c, 900, 290, 540, .7, near);
    // 巨龍骸骨
    for (let i = 0; i < 9; i++) for (let j = 0; j < 72 - abs(i - 4) * 9; j += 2) { const x = 250 + i * 34 + even(sin(j / 26) * 14); rect(c, "#5c3c50", x + 2, 462 - j, 6, 2); rect(c, "#8a6470", x, 462 - j, 4, 2); }
    // 古老石柱
    for (const [x, t] of [[30, 330], [110, 380], [850, 350], [920, 310]]) { rect(c, "#1c1028", x - 4, t, 36, 210); rect(c, "#44263c", x, t, 28, 210); rect(c, "#6c3c4c", x, t, 6, 210); rect(c, "#5c3044", x - 8, t - 8, 44, 10); glow(c, x + 14, t - 16, 36, "#ff8c2b", "cc"); for (let i = 0; i < 9; i++) rect(c, i % 2 ? "#ffd24d" : "#ff7a2a", x + 4 + 2 * rand(10), t - 10 - 2 * rand(9), 4, 6); }
    ridge(c, 490, 10, 2, "#1c1028", 8);
    for (let i = 0; i < 26; i++) { const x = rand(480) * 2; rect(c, "#d8402c", x, 512 + 2 * rand(12), 10 + 2 * rand(12), 2); }
  }

  THEMES.cloud = { paint: cloud, weather: "leaf", accent: "#8fe0ff", skin: {
    edge: "#2c3a66", soil: ["#a89cc0", "#9a8eb4", "#b4a8ca"], soilLight: "#dcd2e8", soilDark: "#74699a",
    top: ["#4ca06c", "#7cce80", "#dcffb0"], blades: true, speck: "#ffffff",
    ladder: ["#c8783c", "#e09a4c", "#ffc870", "#fff0b8"], rock: ["#ffffff", "#d4d8ec", "#a4aace", "#7a80ac", "#565c8a"],
    wall: ["#74699a", "#a096bc", "#e6def0"], sign: ["#8c5a48", "#e0a868"] } };
  THEMES.mine = { paint: mine, weather: "dust", accent: "#ffc04a", skin: {
    edge: "#0c0812", soil: ["#6c5048", "#604640", "#785a50"], soilLight: "#9c7860", soilDark: "#3c2a30",
    top: ["#8a6440", "#bc9058", "#f0cc88"], blades: false, speck: "#ffe08a",
    ladder: ["#9c5c30", "#b87440", "#e8a058", "#ffdc98"], rock: ["#e0d0cc", "#a8949c", "#7c6878", "#584a5c", "#3a3044"],
    wall: ["#54424c", "#806868", "#bca08c"], sign: ["#6c4030", "#d89850"] } };
  THEMES.clock = { paint: clock, weather: "none", accent: "#ffd070", skin: {
    edge: "#14121c", soil: ["#7c5844", "#704e3e", "#88624a"], soilLight: "#b88c5c", soilDark: "#483230",
    top: ["#a87830", "#e4b450", "#fff0b0"], blades: false, speck: "#fff8dc",
    ladder: ["#2c7884", "#3c9ca4", "#68d0cc", "#d4fff4"], rock: ["#f4e4c4", "#c4a888", "#94785c", "#685444", "#443838"],
    wall: ["#54403c", "#8c6a48", "#e0b468"], sign: ["#2c5c68", "#7cd4cc"] } };
  THEMES.storm = { paint: storm, weather: "rain", accent: "#a8b8ff", skin: {
    edge: "#0c0c20", soil: ["#5c5a88", "#52507c", "#686694"], soilLight: "#8c8abc", soilDark: "#34325c",
    top: ["#6c80c8", "#a0b4f0", "#f0f6ff"], blades: false, speck: "#ffffff",
    ladder: ["#a87c20", "#d0a030", "#ffd858", "#fffac8"], rock: ["#f0f0ff", "#b0b0d8", "#8080b0", "#585888", "#383860"],
    wall: ["#403e6c", "#6664a0", "#b0b4e8"], sign: ["#3c3870", "#a0b4f0"] } };
  THEMES.dragon = { paint: dragon, weather: "ember", accent: "#ff9c4a", skin: {
    edge: "#140a1c", soil: ["#643848", "#583040", "#704050"], soilLight: "#a05c58", soilDark: "#381c30",
    top: ["#a83c34", "#ec7c40", "#ffe08c"], blades: false, speck: "#ffd24d",
    ladder: ["#8c7c94", "#a89cb0", "#dcd4e0", "#ffffff"], rock: ["#ffd8c0", "#c88c88", "#945c6c", "#643c54", "#40243c"],
    wall: ["#4c2840", "#7c4454", "#d88060"], sign: ["#6c2438", "#ff9c4a"] } };
})();
