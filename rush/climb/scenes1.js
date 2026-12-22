// 第 2～4 關背景：晨霧竹林、沙漠遺跡、冰雪峽谷。欄位說明見 art-base.js 的 THEMES.dusk。
(() => {
  "use strict";
  const { rand, rect, sky, glow, disc, ridge } = Px;
  const even = n => 2 * Math.round(n / 2);

  // ---------- 晨霧竹林 ----------

  // 一層薄霧：上緣起伏，往下分段變淡。color 需含透明度。
  function mist(c, y, h, color, phase) {
    for (let x = 0; x < 960; x += 8) {
      const top = y + even(8 * Math.sin(x / 90 + phase) + 4 * Math.sin(x / 31 + phase));
      for (let k = 0; k < 4; k++) rect(c, color, x, top + k * 6, 8, h - k * h / 4);
    }
  }

  // 石灰岩尖山：圓頂、陡壁，右側受光。
  function karst(c, cx, top, half, base, shade, lit) {
    let wobble = 0;
    for (let y = top; y < base; y += 4) {
      const t = (y - top) / (base - top);
      wobble = Math.max(-6, Math.min(6, wobble + 2 * (rand(3) - 1)));
      const w = even(half * (Math.min(1, Math.sqrt(t * 3.2)) * .62 + t * .38)) + wobble;
      rect(c, shade, cx - w, y, w * 2, 4);
      const l = even(w * (.35 + .25 * Math.sin(y / 17)));
      rect(c, lit, cx + w - l, y, l, 4);
      if (rand(3) === 0) rect(c, lit, cx - w + rand(w) * 2, y, 4, 4);
    }
  }

  function pagoda(c, x, y, color, lit) {
    for (let i = 0; i < 4; i++) {
      const w = 60 - i * 10, top = y - 22 - i * 22;
      rect(c, color, x - w / 2 + 10, top, w - 20, 22);
      for (let k = -1; k < 2; k++) rect(c, lit, x + k * 10 - 2, top + 10, 4, 8);
      // 翹起的屋簷
      for (let k = 0; k < 4; k++) rect(c, color, x - w / 2 + k * 4, top + 4 - k * 2, w - k * 8, 4);
      rect(c, color, x - w / 2 - 4, top + 2, 6, 2);
      rect(c, color, x + w / 2 - 2, top + 2, 6, 2);
      rect(c, lit, x - w / 2 + 12, top - 4, w - 24, 2);
    }
    rect(c, color, x - 2, y - 112, 4, 26);
    rect(c, color, x - 4, y - 104, 8, 2);
  }

  function leaf(c, x, y, dir, len, color) {
    for (let i = 0; i < len; i += 2)
      rect(c, color, x + dir * i, y + even(i * i / len * .7), 2, i > 2 && i < len * .65 ? 4 : 2);
  }

  function spray(c, x, y, size, colors) {
    for (let i = 0; i < 5; i++)
      leaf(c, x + 2 * (rand(5) - 2), y + 2 * rand(4), rand(2) ? 1 : -1, size + 2 * rand(size / 3), colors[rand(colors.length)]);
  }

  // 竹稈由下往上畫，lean 為整枝的水平偏移。colors：暗、中、亮、節
  function bamboo(c, x, w, colors, { top = -10, base = 540, lean = 0, leaves = 0 } = {}) {
    const [dark, mid, lit, node] = colors, seg = 30 + w * 2 + 2 * rand(6);
    const at = y => x + even(lean * ((base - y) / 540) ** 2);
    for (let y = base; y > top; y -= 2) {
      const px = at(y);
      rect(c, mid, px, y - 2, w, 2);
      rect(c, dark, px, y - 2, Math.max(2, even(w * .3)), 2);
      if (w > 5) rect(c, lit, px + w - 4, y - 2, 2, 2);
    }
    let side = rand(2) ? 1 : -1;
    for (let y = base - 2 * rand(seg / 2); y > top; y -= seg) {
      const px = at(y);
      rect(c, node, px - 2, y, w + 4, 2);
      rect(c, lit, px, y + 2, w, 2);
      rect(c, dark, px, y - 2, w, 2);
      if (leaves && rand(3) < 2) {
        const n = 10 + 2 * rand(8), sx = side > 0 ? px + w : px - 2;
        for (let i = 0; i < n; i += 2) rect(c, node, sx + side * i, y - 2 - even(i * .7), 2, 2);
        spray(c, sx + side * n, y - 2 - even(n * .7), leaves, [dark, mid, lit]);
        side = -side;
      }
    }
  }

  // 太陽與寶塔前面不長竹子，留出視線
  const clearing = x => Math.abs(x - 270) < 44 || Math.abs(x - 640) < 52;

  function bambooGrove(c) {
    sky(c, ["#a9d8c4", "#d2ebcb", "#f3f3cf", "#dcecc8", "#b9dbbf", "#94c3ab", "#78ab98"]);
    glow(c, 270, 96, 330, "#fff6c0", "ee");
    disc(c, 270, 96, 40, "#fff3c4");
    disc(c, 270, 96, 32, "#fffbe2");
    // 遠山
    for (const [x, top, half, base] of [[90, 78, 62, 300], [420, 104, 46, 300], [505, 52, 60, 310], [890, 66, 74, 310], [770, 112, 54, 300]])
      karst(c, x, top, half, base, "#a9d0be", "#c6e2c6");
    mist(c, 150, 90, "#eef6d822", 1);
    for (const [x, top, half, base] of [[640, 132, 84, 360], [190, 168, 80, 360], [965, 140, 70, 360], [10, 150, 56, 360]])
      karst(c, x, top, half, base, "#8fc0ae", "#aed5b8");
    pagoda(c, 640, 138, "#5f9789", "#b9dcb8");
    ridge(c, 292, 18, 1, "#88bba6", 5);
    mist(c, 226, 110, "#eaf5d628", 3);
    // 由遠到近的竹林
    for (let x = 6; x < 960; x += 16 + 2 * rand(12))
      if (!clearing(x)) bamboo(c, x, 4, ["#86b9a0", "#92c4a7", "#a3cfae", "#7bb097"], { lean: 2 * (rand(9) - 4), leaves: 8 });
    mist(c, 296, 130, "#dff0cf20", 5);
    ridge(c, 408, 14, 4, "#76ac93", 6);
    for (let x = 20; x < 960; x += 44 + 2 * rand(26))
      if (!clearing(x)) bamboo(c, x, 8, ["#5f9c80", "#70ad8a", "#8cc298", "#54907a"], { lean: 2 * (rand(13) - 6), leaves: 12 });
    // 斜射晨光
    for (const [x, w] of [[300, 46], [400, 26], [500, 64], [650, 34]])
      for (let y = 0; y < 460; y += 4) rect(c, y < 300 ? "#fffbd01c" : "#fffbd00e", x + even(y * .55), y, w + even(y * .08), 4);
    mist(c, 396, 120, "#cfe8c61c", 2);
    ridge(c, 500, 10, 2, "#437f6b", 8, (x, y) => {
      if (rand(3) === 0) leaf(c, x, y - 6, rand(2) ? 1 : -1, 10, "#5b987a");
    });
    ridge(c, 524, 6, 5, "#2f6558", 6, (x, y) => {
      if (rand(3) === 0) leaf(c, x, y - 6, rand(2) ? 1 : -1, 12, "#3f7a66");
    });
    // 竹筍
    for (const [x, h] of [[96, 30], [118, 20], [196, 26], [560, 24], [580, 34], [806, 28]])
      for (let j = 0; j < h; j += 2) {
        const w = even((h - j) * .24) + 2;
        rect(c, j % 8 < 2 ? "#5b987a" : "#275a50", x - w, 540 - j, w * 2, 2);
        rect(c, "#4b8a70", x + w - 2, 540 - j, 2, 2);
      }
    // 最近的竹子只放在兩側與少數位置，形成畫框
    const near = ["#27594d", "#37735c", "#5c9a6c", "#1f4a43"];
    for (const [x, w, lean] of [[-4, 16, 14], [24, 12, -20], [918, 12, 26], [944, 16, -10]])
      bamboo(c, x, w, near, { lean, leaves: 18 });
    // 頂端垂下的竹葉
    for (let x = 0; x < 960; x += 12) {
      const d = Math.min(x, 960 - x), n = d < 230 ? 3 : rand(2);
      for (let i = 0; i < n; i++) spray(c, x, 2 * rand(d < 230 ? 28 - d / 10 : 4) - 4, 16, near.slice(0, 3));
    }
  }

  THEMES.bamboo = {
    paint: bambooGrove, weather: "leaf", accent: "#c8f08a",
    skin: {
      edge: "#1d2b2c",
      soil: ["#6b4a3a", "#5f4236", "#765341"], soilLight: "#a0734e", soilDark: "#402c2b",
      top: ["#2f7a4a", "#58ab4e", "#c4ec72"], blades: true, speck: "#fdfbe0",
      ladder: ["#96352c", "#b8472f", "#e8693c", "#ffc27a"],
      rock: ["#eef0dc", "#b4beb4", "#84948f", "#586b6c", "#394a50"],
      wall: ["#33504c", "#4d6f64", "#86a78c"],
      sign: ["#7c3f2c", "#c9793f"]
    }
  };

  // ---------- 沙漠遺跡 ----------

  // 太陽在左上：左面受光，右面是陰影。
  function pyramid(c, cx, top, base, slope, [lit, litLine, shade, shadeLine, edge]) {
    const course = 10;
    for (let y = top; y < base; y += 2) {
      const row = Math.floor((y - top) / course), w = even((row * course + 6) * slope);
      const split = cx + even((y - top) * .16), line = (y - top) % course === course - 2;
      rect(c, line ? litLine : lit, cx - w, y, split - cx + w, 2);
      rect(c, line ? shadeLine : shade, split, y, cx + w - split, 2);
      rect(c, edge, split - 2, y, 2, 2);
      if ((y - top) % course === 0) {
        rect(c, edge, cx - w, y, 8, 2);
        for (let x = cx - w + 12 + row % 2 * 12; x < cx + w - 6; x += 24)
          if (rand(3)) rect(c, x < split ? litLine : shadeLine, x, y, 2, course - 2);
      }
    }
    // 風化的缺角
    for (let i = 0; i < 16; i++) {
      const y = top + 20 + course * rand((base - top - 30) / course), w = (y - top) * slope;
      const x = cx + even((rand(200) / 100 - 1) * w * .85);
      rect(c, x < cx ? litLine : shadeLine, x, y, 8 + 2 * rand(6), 4);
    }
  }

  // 一排新月形沙丘。peaks：[峰x, 峰y, 左寬, 右寬]
  function dunes(c, base, peaks, [lit, shade, crest, ripple]) {
    const line = [];
    for (let x = 0; x < 960; x += 4) {
      let y = base + 4 * Math.sin(x / 70), top = null;
      for (const p of peaks) {
        const [px, py, l, r] = p, t = x < px ? (px - x) / l : (x - px) / r;
        if (t >= 1) continue;
        const h = py + (base - py) * (x < px ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 1.6);
        if (h < y) { y = h; top = x >= px ? p : null; }
      }
      line.push([even(y), top]);
    }
    line.forEach(([y, top], i) => {
      const x = i * 4;
      rect(c, lit, x, y, 4, 540 - y);
      for (let j = 12; j < 90; j += 12)   // 風紋
        if (!top && Math.sin(x / 23 + j * 1.7) > .45) rect(c, ripple, x, y + j + even(3 * Math.sin(x / 15 + j)), 4, 2);
    });
    // 背光面：從峰頂沿稜線彎下來，往右收尖
    for (const p of peaks) {
      const run = line.map((v, i) => v[1] === p ? i : -1).filter(i => i >= 0);
      if (!run.length) continue;
      const from = run[0], n = run[run.length - 1] - from + 1, deep = (base - p[1]) * 1.3;
      for (let i = -9; i < n; i++) {
        if (!line[from + i]) continue;
        const y = line[from + i][0], u = i / n;
        const start = i < 0 ? even(deep * .9 * Math.sqrt(-i / 9)) : 0;
        const end = even(deep * (i < 0 ? 1 : (1 - u) ** .8));
        if (end > start) rect(c, shade, (from + i) * 4, y + start, 4, end - start);
      }
    }
    line.forEach(([y], i) => rect(c, crest, i * 4, y, 4, 2));
  }

  // 躺在沙裡的石柱：斷成幾節的圓筒，右端是圓形斷面。colors：亮、中、暗、縫
  function fallen(c, x, y, drums, len, h, tilt, [lit, mid, dark, seam]) {
    for (let k = 0; k < drums; k++) {
      const x0 = x + k * (len + 4), drop = k === drums - 1 ? 6 : 0;
      for (let j = 0; j < h; j += 2) {
        // 兩端都是同一條弧線，看起來才像圓筒
        const bow = even(h * .22 * Math.sqrt(1 - ((j + 1) * 2 / h - 1) ** 2)), t = j / h;
        const color = t < .16 ? lit : t < .6 ? mid : dark;
        for (let i = 0; i < len; i += 4) rect(c, color, x0 + bow + i, y - h + j + drop - even((k * len + i) * tilt), 4, 2);
        const ex = x0 + len, ey = y - h + j + drop - even((k * len + len) * tilt);
        rect(c, dark, ex - bow, ey, bow * 2 + 2, 2);
        if (bow > 2) rect(c, k === drums - 1 ? lit : mid, ex - bow + 2, ey, bow * 2 - 2, 2);
        if (j % 8 === 6 && j < h - 4) rect(c, seam, x0 + bow + 4, ey + even(len * tilt), len - bow * 2 - 6, 2);
      }
    }
  }

  // 立著的斷柱；capital 為真時保留柱頭
  function pillar(c, x, top, base, w, [lit, mid, dark, seam], capital) {
    for (let i = 0; i < w; i += 2) {
      const t = capital ? top : top + 2 * rand(3) + even(i * .7);
      rect(c, i < w * .25 ? lit : i > w * .65 ? dark : mid, x + i, t, 2, base - t);
    }
    for (let y = base - 26; y > top + 18; y -= 26) rect(c, seam, x, y, w, 2);
    const slab = (y, e, h) => {
      rect(c, mid, x - e, y, w + e * 2, h);
      rect(c, lit, x - e, y, w + e * 2, 2);
      rect(c, dark, x + even(w * .7), y + 2, even(w * .3) + e, h - 2);
    };
    slab(base - 8, 4, 8);
    if (capital) { slab(top, 4, 6); slab(top - 6, 8, 6); }
  }

  function cactus(c, x, y, h, w, [lit, mid, dark]) {
    const stem = (sx, top, bottom, sw) => {
      rect(c, mid, sx + 2, top, sw - 4, 2);
      rect(c, mid, sx, top + 2, sw, bottom - top - 2);
      rect(c, lit, sx, top + 2, 2, bottom - top - 2);
      rect(c, dark, sx + sw - 4, top + 2, 4, bottom - top - 2);
      for (let j = top + 6; j < bottom - 4; j += 8) rect(c, lit, sx + even(sw / 2) - 2, j, 2, 4);
    };
    const a = even(w * .7), g = even(w * .8);
    rect(c, mid, x - g - 2, y - even(h * .42), g + 2, a);
    stem(x - g - a, y - even(h * .74), y - even(h * .42) + a, a);
    rect(c, dark, x + w, y - even(h * .54), g + 2, a);
    stem(x + w + g, y - even(h * .84), y - even(h * .54) + a, a);
    stem(x, y - h, y, w);
  }

  function desertRuins(c) {
    sky(c, ["#2f93ac", "#58b7ba", "#98d3bd", "#dfe2b0", "#f6d48a", "#eab766", "#d99b52"]);
    glow(c, 150, 74, 250, "#fff3b8", "dd");
    disc(c, 150, 74, 34, "#ffe9a0");
    disc(c, 150, 74, 28, "#fffbe0");
    // 被風拉長的薄雲
    for (const [x, y, w] of [[230, 42, 190], [420, 88, 130], [740, 36, 200], [840, 104, 150], [-30, 128, 150], [300, 134, 90]])
      for (let k = 0; k < 5; k++) {
        const l = even(w * (1 - Math.abs(k - 3) * .24));
        rect(c, k < 2 ? "#f4f7dcaa" : "#d9ecd088", x + even((w - l) * .5) + 2 * rand(12), y + k * 4, l, 2 + 2 * (k % 2));
      }
    // 遠方平頂岩山
    for (const [x, y, w] of [[-20, 214, 130], [170, 226, 90], [470, 220, 80], [880, 206, 120]])
      for (let i = 0; i < w; i += 4) {
        const e = Math.min(i, w - i), t = y + (e < 16 ? 40 - even(e * 2.4) : 0) + 2 * rand(3);
        rect(c, "#c9b48c", x + i, t, 4, 320 - t);
        if (i > w * .6) rect(c, "#b59c80", x + i, t, 4, 320 - t);
      }
    pyramid(c, 838, 118, 310, 1.05, ["#e7c587", "#dcb679", "#bf9870", "#b48c68", "#f0d398"]);
    pyramid(c, 330, 142, 310, 1.1, ["#e9c480", "#dcb471", "#ba8f68", "#af8460", "#f3d596"]);
    pyramid(c, 612, 34, 330, 1, ["#eebf6c", "#deab5b", "#a97752", "#9c6b4b", "#fbdc92"]);
    dunes(c, 300, [[120, 252, 190, 130], [470, 276, 160, 120], [760, 266, 170, 130], [1000, 262, 150, 90]],
      ["#e2ac56", "#c18848", "#f4cd7c", "#d59d4d"]);
    const far = ["#dca862", "#c68f50", "#a87445", "#99683f"];
    pillar(c, 172, 232, 316, 20, far, true);
    pillar(c, 224, 262, 318, 20, far);
    pillar(c, 728, 238, 316, 20, far, true);
    dunes(c, 356, [[250, 304, 230, 170], [620, 318, 220, 150], [900, 300, 190, 140]],
      ["#cd9049", "#aa713f", "#e2ad62", "#c08342"]);
    cactus(c, 500, 362, 50, 10, ["#a99a55", "#8f8249", "#7a6c42"]);
    cactus(c, 716, 346, 38, 8, ["#a99a55", "#8f8249", "#7a6c42"]);
    dunes(c, 420, [[90, 362, 200, 160], [440, 376, 240, 170], [800, 358, 230, 200]],
      ["#b27440", "#925a38", "#c98d50", "#a6693b"]);
    const mid = ["#c08850", "#a87044", "#8c583a", "#7e4e36"];
    fallen(c, 690, 414, 3, 38, 28, .1, mid);
    pillar(c, 640, 366, 424, 24, mid);
    cactus(c, 330, 424, 62, 12, ["#7f7544", "#6c633d", "#5b5036"]);
    dunes(c, 482, [[180, 424, 260, 200], [600, 440, 260, 180], [960, 420, 240, 100]],
      ["#8f5637", "#744231", "#a66b41", "#834d34"]);
    dunes(c, 532, [[70, 500, 180, 180], [420, 506, 220, 190], [820, 498, 230, 190]],
      ["#5f3530", "#4a282b", "#80493a", "#54302d"]);
    const near = ["#a5694a", "#7f4c3c", "#5a3431", "#43262a"];
    fallen(c, 470, 530, 3, 44, 26, .04, near);
    cactus(c, 14, 540, 150, 18, ["#5f7a4c", "#43603f", "#2f4636"]);
    cactus(c, 926, 540, 124, 16, ["#5f7a4c", "#43603f", "#2f4636"]);
  }

  THEMES.desert = {
    paint: desertRuins, weather: "dust", accent: "#ffd166",
    skin: {
      edge: "#2c1a24",
      soil: ["#b98a5c", "#ab7c52", "#c49765"], soilLight: "#e6c088", soilDark: "#7c5440",
      top: ["#1f7f88", "#43b7ae", "#d0fbe4"], blades: false, speck: null,
      ladder: ["#1f4c80", "#2c70a6", "#46a8d8", "#c9f5ff"],
      rock: ["#ffeccb", "#d8b594", "#a98474", "#77585c", "#4d3a46"],
      wall: ["#6b4238", "#8f5f48", "#c8946a"],
      sign: ["#6d2f3a", "#b4574a"]
    }
  };

  // ---------- 冰雪峽谷 ----------

  // 極光簾幕：沿著曲線往上拉出直條。
  function aurora(c, base, amp, phase, height, color) {
    for (let x = 0; x < 960; x += 4) {
      const y = even(base + amp * Math.sin(x / 150 + phase) + amp * .4 * Math.sin(x / 47 + phase * 2));
      const pulse = .45 + .55 * Math.abs(Math.sin(x / 88 + phase)) * (.7 + .3 * Math.sin(x / 9));
      const h = even(height * pulse) + 2 * rand(6);
      for (let k = 0; k < 6; k++)
        rect(c, color + ["58", "48", "38", "28", "1a", "0e"][k], x, y - even(h * (k + 1) / 6), 4, even(h * (k + 1) / 6) - even(h * k / 6));
      // 下緣也淡出，才不會像山稜
      for (let k = 0; k < 5; k++) rect(c, color + ["48", "36", "24", "14", "08"][k], x, y + k * 6, 4, 6);
    }
  }

  // 尖峰：月光從右上來。slope 越大越陡。
  function spire(c, cx, top, base, slope, [shade, face, snow, snowShade]) {
    let l = 0, r = 0, split = 0;
    for (let y = top; y < base; y += 4) {
      const w = (y - top) / slope;
      l += 2 * (rand(3) - 1); r += 2 * (rand(3) - 1); split += 2 * (rand(3) - 1);
      l = Math.max(-8, Math.min(8, l)); r = Math.max(-8, Math.min(8, r)); split = Math.max(-10, Math.min(10, split));
      const x0 = cx - even(w) + (w > 8 ? l : 0) - 2, x1 = cx + even(w) + (w > 8 ? r : 0) + 2;
      const m = Math.max(x0, Math.min(x1, cx + split - even(w * .12)));
      rect(c, shade, x0, y, m - x0, 4);
      rect(c, face, m, y, x1 - m, 4);
      // 雪頂往下裂成一道道雪溝
      const d = y - top, cap = (base - top) * .3;   // 雪溝不延伸到樓面底下，免得像吊刺
      for (let x = x0; x < x1; x += 4) {
        const reach = cap * (.7 + .5 * Math.sin((x - cx) / 6) + .35 * Math.sin((x - cx) / 2.7));
        if (d < reach && (top > 180 ? d < 44 : y < 180)) rect(c, x < m ? snowShade : snow, x, y, Math.min(4, x1 - x), 4);
      }
      if (rand(4) === 0 && w > 20) rect(c, snowShade, m + 2 * rand((x1 - m) / 3), y, 6 + 2 * rand(5), 2);
    }
  }

  function snowPine(c, x, y, size, [dark, mid, snow]) {
    rect(c, dark, x - 2, y - 8, 4, 8);
    for (let h = 0; h < size - 6; h += 2) {
      const k = h % 14, r = 2 + even(h * .26 * (.55 + k / 24) + rand(2) * 2), top = y - size + h;
      rect(c, dark, x - r, top, r * 2, 2);
      rect(c, mid, x, top, Math.max(2, r - 4), 2);
      if (k < 6) rect(c, snow, x - r + 2 * rand(3), top, even(r * (1.5 - k * .16)), 2);
    }
  }

  // 冰晶：斜切頂的六角柱
  function crystal(c, x, y, w, h, lean, [dark, mid, lit, shine]) {
    for (let j = 0; j < h; j += 2) {
      const tip = Math.min(1, (h - j) / (w * 1.1)), k = Math.max(2, even(w * tip));
      const px = x + even(lean * j) + even((w - k) / 2);
      rect(c, mid, px, y - j - 2, k, 2);
      rect(c, dark, px, y - j - 2, even(k * .35), 2);
      rect(c, lit, px + k - even(k * .3), y - j - 2, even(k * .3), 2);
      if (k > 6 && j % 26 > 8) rect(c, shine, px + even(k * .5), y - j - 2, 2, 2);
    }
  }

  // 兩側峽谷岩壁，side 為 1 在左、-1 在右；越往下越寬。
  function cliff(c, side, top, width, [rock, line, snow]) {
    let step = 0;
    for (let y = top; y < 540; y += 4) {
      if (rand(7) === 0) step = 2 * rand(12);
      const w = even(width * (.45 + .55 * (y - top) / (540 - top))) + step + 2 * rand(2);
      rect(c, rock, side > 0 ? 0 : 960 - w, y, w, 4);
      rect(c, line, side > 0 ? w - 6 : 960 - w, y, 6, 4);
      if (rand(6) === 0) rect(c, line, side > 0 ? 2 * rand(w / 2) : 960 - 2 * rand(w / 2), y, 2, 16 + 4 * rand(6));
      if (y === top || rand(11) === 0) {
        const l = even(w * .5);
        rect(c, snow, side > 0 ? w - l : 960 - w, y, l, 4);
        for (let i = 0; i < l - 4; i += 4) rect(c, snow, (side > 0 ? w - l : 960 - w) + i, y + 4, 4, 2 * rand(5));
      }
    }
  }

  function iceCanyon(c) {
    sky(c, ["#0b1033", "#13224f", "#1d3c69", "#28547c", "#24486f", "#1a3258", "#101f3f"]);
    for (let i = 0; i < 120; i++) {
      const x = 2 * rand(480), y = 2 * rand(75);
      rect(c, i % 4 ? "#a9c8ee88" : "#f1f8ffcc", x, y, 2, 2);
      if (i % 17 === 0) { rect(c, "#cfe6ff66", x - 2, y, 6, 2); rect(c, "#cfe6ff66", x, y - 2, 2, 6); }
    }
    aurora(c, 84, 22, 4, 90, "#8a6cf0");
    aurora(c, 118, 26, 1, 120, "#3fe0a8");
    aurora(c, 146, 16, 2.6, 70, "#4fd0e0");
    // 殘月
    glow(c, 742, 58, 90, "#cfeaff", "66");
    for (let j = -20; j < 20; j += 2) for (let i = -20; i < 20; i += 2)
      if (Math.hypot(i + 1, j + 1) < 20 && Math.hypot(i + 9, j + 5) > 18) rect(c, "#eef8ff", 742 + i, 58 + j, 2, 2);
    // 遠、中層尖峰
    const far = ["#2c4d7a", "#3b6390", "#a5cbe0", "#6f9abf"];
    for (const [x, y, s] of [[60, 118, 1.5], [190, 92, 1.9], [300, 142, 1.6], [640, 128, 1.7], [760, 98, 1.8], [900, 116, 1.5]])
      spire(c, x, y, 330, s, far);
    ridge(c, 262, 12, 2, "#345a86", 6);
    const mid = ["#1f3b66", "#2b4e7b", "#6d99bd", "#4a759f"];
    for (const [x, y, s] of [[120, 164, 1.7], [236, 206, 1.9], [400, 214, 1.6], [560, 204, 1.7], [690, 176, 1.9], [846, 158, 1.8]])
      spire(c, x, y, 400, s, mid);
    // 谷底冰河，映著極光
    ridge(c, 330, 8, 1, "#2a4d78", 5);
    for (let y = 344; y < 540; y += 4) {
      const t = (y - 344) / 196, w = even(60 + 330 * t), x = 480 - even(60 * Math.sin(t * 3.4));
      rect(c, "#24496f", x - w, y, w * 2, 4);
      rect(c, "#2b5a7c", x - even(w * .55), y, w, 4);
      if (rand(3) === 0) rect(c, "#3a7a8c", x - even(w * .5) + 2 * rand(w / 2), y, 12 + 2 * rand(14), 2);
      rect(c, "#34608a", x - w, y, 12, 4);
      rect(c, "#34608a", x + w - 12, y, 12, 4);
    }
    // 兩岸覆雪松林
    for (const [base, size, colors] of [[352, 44, ["#1f3c63", "#28496f", "#5f8bb0"]], [420, 66, ["#18305a", "#203c63", "#527da4"]], [496, 92, ["#11244a", "#182f55", "#436c96"]]])
      for (let x = 4; x < 960; x += 16 + 2 * rand(size / 5)) {
        const gap = 90 + (base - 344) * 1.7;
        if (Math.abs(x - 470) > gap) snowPine(c, x, base + 2 * rand(8), size + 2 * rand(size / 4), colors);
      }
    cliff(c, 1, 210, 74, ["#13264c", "#1d3661", "#5d88ae"]);
    cliff(c, -1, 196, 78, ["#13264c", "#1d3661", "#5d88ae"]);
    ridge(c, 516, 8, 3, "#3d6890", 5, (x, y) => rect(c, "#7fabc9", x, y, 6, 2));
    const gem = ["#2a5f92", "#3f86b4", "#74bfd8", "#c8f3fa"];
    for (const [x, w, h, lean] of [[26, 14, 60, -.2], [40, 18, 92, .06], [60, 12, 48, .3], [906, 12, 44, -.3], [918, 18, 84, -.08], [938, 14, 58, .16]])
      crystal(c, x, 540, w, h, lean, gem);
    ridge(c, 532, 4, 1, "#5f8db0", 4, (x, y) => rect(c, "#b4d7e6", x, y, 6, 2));
  }

  THEMES.ice = {
    paint: iceCanyon, weather: "snow", accent: "#8ff0ff",
    skin: {
      edge: "#0c1430",
      soil: ["#4a86b8", "#3f78ab", "#5793c2"], soilLight: "#9fd8ee", soilDark: "#2a5688",
      top: ["#a9d4ea", "#e2f5fc", "#ffffff"], blades: false, speck: "#ffffff",
      ladder: ["#a04c28", "#c0662f", "#f59a45", "#ffe49a"],
      rock: ["#ffffff", "#bcdcf0", "#83a9cc", "#54779f", "#344f78"],
      wall: ["#2b4a78", "#44709f", "#94c6de"],
      sign: ["#7d3b34", "#c8703f"]
    }
  };
})();
