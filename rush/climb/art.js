// 共用繪圖工具、地形外觀，以及第 1 關背景。其他背景在 bg-*.js 用 THEMES.名稱 = {...} 註冊。
const THEMES = {};
const Px = (() => {
  "use strict";
  const ink = "#1b1832", gold = "#ffce60", light = "#fff4bc";
  let bg, seed = 121;

  // 固定亂數：同一關每次畫出來都一樣。
  function rand(n) {
    seed = (seed * 16807) % 2147483647;
    return Math.floor(n * seed / 2147483647);
  }
  function rect(c, color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  // 像素圖：每格畫成 2x2，palette 沒有的字元為透明。
  function sprite(c, rows, palette, x = 0, y = 0) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++)
        if (palette[row[i]]) rect(c, palette[row[i]], x + i * 2, y + j * 2, 2, 2);
    });
  }
  // 由上到下的漸層天空。
  function sky(c, colors) {
    const g = c.createLinearGradient(0, 0, 0, 540);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    rect(c, g, 0, 0, 960, 540);
  }
  // 圓形光暈，顏色用 #rrggbb，alpha 為 0-255 的十六進位字串。
  function glow(c, x, y, r, color, alpha = "aa") {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color + alpha);
    g.addColorStop(1, color + "00");
    rect(c, g, x - r, y - r, r * 2, r * 2);
  }
  // 鋸齒邊緣的像素圓。
  function disc(c, x, y, r, color) {
    for (let j = -r; j < r; j += 2) {
      const w = 2 * Math.round(Math.sqrt(Math.max(0, r * r - (j + 1) ** 2)) / 2);
      rect(c, color, x - w, y + j, w * 2, 2);
    }
  }
  // 起伏地平線，下方填滿。decorate(x, y) 可在稜線上加東西。
  function ridge(c, base, amp, phase, color, rough = 6, decorate) {
    for (let x = 0; x < 960; x += 6) {
      const y = base + 2 * Math.floor((amp * Math.sin(x / 123 + phase) + amp * .3 * Math.sin(x / 48) + rand(rough)) / 2);
      rect(c, color, x, y, 6, 540 - y);
      if (decorate) decorate(x, y);
    }
  }

  const ROCK = [
    "......########......","....##llllllhh#.....","...#llhhhhhhaah#....",
    "..#lhhhhhhhaaaah#...","..#lhhhhhaahhaaa#...",".#lhhhhaaaaaaaaaa#..",
    ".#hhhaaaaaaaaaddaa#.",".#hhaaaahaaaadddaa#.","#haaaahhaaaaddddaa#.",
    "#haaaaaaaaaadddddd#.","#ahaaaaaaaadddddddd#","#aaaaaaadddddddddsd#",
    "#aaaddddddddddssssd#","#addddddddddsssssss#","#dddddddddsssssssss#",
    "#dddddsssssssssssss#",".#ssssssssssssssss#.",".##################."
    ];


  function pine(x, y, size, color) {
    rect(bg, color, x - 2, y - size, 4, size);
    for (let h = 0; h < size * .9; h += 4) {
      const r = 2 + 2 * Math.floor((h * .22 + rand(5)) * (.65 + h % 20 / 35));
      rect(bg, color, x - r, y - size + h, 2 * r, 4);
    }
  }

  function dusk() {
    const sky = bg.createLinearGradient(0, 0, 0, 540);
    ["#524881", "#ae689d", "#ff977d", "#ffbf83", "#a66e99", "#5f5185",
      "#433e73", "#23264c", "#131931"].forEach((color, i) => sky.addColorStop(i / 8, color));
    rect(bg, sky, 0, 0, 960, 540);
    const halo = bg.createRadialGradient(656, 108, 30, 656, 108, 260);
    halo.addColorStop(0, "#ffda85bb");
    halo.addColorStop(1, "#ff946000");
    rect(bg, halo, 0, 0, 960, 370);
    for (let i = 0; i < 86; i++) {
      const x = rand(480) * 2, y = rand(45) * 2;
      rect(bg, "#ffedc8aa", x, y, 2, 2);
      if (i % 10 === 0) {
        rect(bg, "#ffe8b990", x - 2, y, 6, 2);
        rect(bg, "#ffe8b990", x, y - 2, 2, 6);
      }
    }
    for (let y = -44; y < 44; y += 2) {
      const r = 2 * Math.round(Math.sqrt(44 ** 2 - (y + 1) ** 2) / 2);
      rect(bg, y < 16 ? "#fff6c3" : "#ffe39b", 656 - r, 108 + y, r * 2, 2);
    }
    for (const [x, y, w] of [[-50,60,230],[148,98,174],[310,36,104],[440,84,168],
      [552,122,118],[696,104,278],[814,50,244],[8,122,206],[350,136,210]]) {
      for (let i = 0; i < w; i += 4) {
        const h = 2 * Math.round(Math.max(1, Math.sin(i / w * Math.PI) *
          (8 + 3 * Math.sin(i / 17) + 2 * Math.sin(i / 7))));
        rect(bg, y < 76 ? "#d884a5" : "#ffad90", x + i, y - h, 4, h);
        rect(bg, "#ffcb9a", x + i, y - h, 4, 2);
      }
      rect(bg, "#ffc69e", x - 22, y, w + 38, 2);
      rect(bg, "#ffc59e", x + w / 2, y + 6, w / 3, 2);
    }
    // Lit ridges and shadowed slopes, receding into the valley.
    for (const [cx, cy, slope, shade, sun] of [
      [522,144,.54,"#ab6e96","#ee968b"],[844,114,.68,"#a7678d","#f7a287"],
      [20,104,.63,"#986190","#df8b98"],[208,76,.81,"#80588b","#ef9394"],
      [368,134,.61,"#745489","#d9899b"],[938,84,.73,"#725486","#db8896"]
    ]) {
      for (let x = cx - 310; x <= cx + 310; x += 4) {
        const d = x - cx;
        const rough = Math.sin(x / 13) * 5 + Math.sin(x / 7) * 3 + rand(4);
        const y = cy + 2 * Math.round((Math.abs(d) * slope + rough) / 2);
        rect(bg, shade, x, y, 4, 240);
        if (d * (656 - cx) > 0) {
          const h = 2 * Math.floor(4 + Math.abs(d) * (.23 + .13 * Math.sin(d / 8)));
          rect(bg, sun, x, y, 4, h);
        }
        if (Math.abs(d) < 34 + rand(9)) {
          rect(bg, d * (656 - cx) > 0 ? "#ffdbac" : "#c393b3", x, y, 4, 2 * rand(7) + 4);
        }
      }
    }
    for (const [base, amp, phase, color] of [[206,42,2,"#635183"], [256,46,4,"#4b4376"],
      [310,48,0,"#3c3866"], [398,50,2,"#292d56"], [466,44,5,"#191f42"], [530,22,3,"#10162e"]]) {
      for (let x = 0; x < 960; x += 6) {
        const y = base + 2 * Math.floor((amp * Math.sin(x / 123 + phase)
          + 13 * Math.sin(x / 48) + rand(6)) / 2);
        rect(bg, color, x, y, 6, 540 - y);
        if (rand(3) === 0) pine(x, y + 6, 18 + rand(base / 9), color);
      }
      if (base >= 310 && base < 530) {
        for (let i = 0; i < 8; i++) {
          const x = rand(470) * 2, y = base + 6 + 2 * rand(25);
          for (let j = 0; j < rand(8); j++)
            rect(bg, "#ffb278aa", x + rand(24) * 2, y + rand(5) * 2, 4, 2);
        }
      }
    }
    for (const x of [0,30,56,922,950]) pine(x, 536, 156 + rand(90), "#111831");
  }


  // skin 決定地形外觀，欄位見 THEMES.dusk。
  function platform(c, s, { x, y, w }) {
    rect(c, s.edge, x, y, w, 16);
    for (let i = x; i < x + w; i += 32) {
      const len = Math.min(30, x + w - i);
      rect(c, s.soil[rand(3)], i, y + 6, len, 8);
      rect(c, s.soilLight, i, y + 6, len, 2);
      if (rand(2)) rect(c, s.soilDark, i + 2, y + 10, 6, 4);
    }
    rect(c, s.top[0], x, y, w, 6);
    rect(c, s.top[2], x, y, w, 2);
    for (let i = x; i < x + w - 8; i += 6) {
      const h = 2 * rand(4);
      rect(c, s.top[1], i, y + 2, 6, 2);
      if (rand(3) === 0) rect(c, s.top[0], i, y + 4, 4, h);
      if (s.blades && rand(4) === 0) rect(c, s.top[2], i, y - h, 2, h);
      if (s.speck && rand(8) === 0) rect(c, s.speck, i + 4, y - 2, 4, 2);
    }
  }

  function ladder(c, s, { x, w, top, bottom }) {
    const [dark, mid, bright, shine] = s.ladder;
    for (let y = bottom - 14; y > top; y -= 14) {
      rect(c, ink, x, y - 2, w, 10);
      rect(c, mid, x, y, w, 6);
      rect(c, shine, x, y, w, 2);
    }
    for (const rail of [x, x + w - 8]) {
      rect(c, ink, rail - 2, top - 8, 12, bottom - top + 8);
      rect(c, dark, rail, top - 6, 8, bottom - top + 4);
      rect(c, bright, rail, top - 6, 6, bottom - top + 4);
      rect(c, shine, rail, top - 6, 2, bottom - top + 4);
    }
  }

  function wall(c, s, { x, y, w, h }) {
    rect(c, ink, x, y, w, h);
    for (let j = y; j < y + h; j += 18) {
      const k = Math.min(14, y + h - j);
      rect(c, s.wall[1], x + 2, j, w - 4, k);
      rect(c, s.wall[2], x + 2, j, w - 4, 2);
      rect(c, s.wall[0], x + w - 6, j + 2, 4, Math.max(0, k - 2));
    }
  }

  function rock(c, s, { x, y }) {
    const [l, h, a, d, dark] = s.rock;
    sprite(c, ROCK, { "#": ink, l, h, a, d, s: dark }, x, y);
  }

  // dir：1 右、-1 左、0 下、2 上
  function sign(c, s, x, y, dir) {
    rect(c, ink, x - 4, y - 36, 8, 36);
    rect(c, s.sign[1], x - 2, y - 32, 4, 32);
    rect(c, ink, x - 18, y - 40, 36, 24);
    rect(c, s.sign[0], x - 16, y - 38, 32, 20);
    rect(c, s.sign[1], x - 16, y - 38, 32, 2);
    c.save();
    c.translate(x, y - 28);
    if (dir === 0) c.rotate(Math.PI / 2);
    else if (dir === 2) c.rotate(-Math.PI / 2);
    else c.scale(dir, 1);
    rect(c, light, -10, -2, 18, 4);
    for (let j = 0; j < 3; j++) {
      rect(c, light, 2 + j * 2, -8 + j * 2, 4, 4);
      rect(c, light, 2 + j * 2, 4 - j * 2, 4, 4);
    }
    c.restore();
  }

  // 靜態畫面：背景、地形、樓梯、石頭、路牌、旗桿。每關只畫一次。
  function scenery(level) {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 540;
    const c = bg = canvas.getContext("2d"), theme = THEMES[level.theme], s = theme.skin;
    seed = 121;
    theme.paint(c);
    // 缺口下方的深色陷落，提醒會掉下去。
    for (const f of level.floors) for (const g of f.gaps) {
      const fade = c.createLinearGradient(0, f.y, 0, f.y + 52);
      fade.addColorStop(0, "#ff4a4a88");
      fade.addColorStop(1, "#ff4a4a00");
      rect(c, fade, g.x, f.y + 2, g.w, 50);
    }
    level.walls.forEach(o => wall(c, s, o));
    level.platforms.forEach(o => platform(c, s, o));
    level.blocks.forEach(o => {
      wall(c, s, o);
      rect(c, ink, o.x - 4, o.y, o.w + 8, 12);
      rect(c, s.top[1], o.x - 2, o.y, o.w + 4, 8);
      rect(c, s.top[2], o.x - 2, o.y, o.w + 4, 2);
    });
    level.ladders.forEach(o => ladder(c, s, o));
    level.rocks.forEach(o => rock(c, s, o));
    level.floors.forEach((f, i) => {
      const next = level.ladders.find(l => (l.low === i && l.high === i + 1) || (l.high === i && l.low === i + 1));
      const x = f.cp + 14 + f.dir * 72;
      const blocked = [...level.pickups, ...level.blocks, ...level.cracks].some(o => o.f === i && Math.abs(o.x + (o.w || 0) / 2 - x) < 46);
      if (!blocked && (next || level.flag && Math.abs(x - level.flag.x) > 90)) sign(c, s, x, f.y, f.dir); // 不擋住旗子
      if (next && next.high === i) sign(c, s, next.x + 20 - f.dir * 54, f.y, 0);
    });
    if (!level.flag) return canvas;
    const { x, y, h } = level.flag;
    rect(c, ink, x - 2, y - 2, 10, h + 2);
    rect(c, "#dfa65b", x, y, 6, h);
    rect(c, light, x, y, 2, h);
    rect(c, ink, x - 4, y - 8, 14, 12);
    rect(c, gold, x - 2, y - 6, 10, 8);
    rect(c, ink, x - 8, y + h - 6, 22, 6);
    rect(c, gold, x - 6, y + h - 4, 18, 4);
    return canvas;
  }

  THEMES.dusk = {
    paint: dusk,
    weather: "none",            // none / snow / ember / spore / bubble / rain / leaf / dust / star
    accent: "#ffce60",          // 介面強調色
    skin: {
      edge: "#15142d",                                  // 平台外框
      soil: ["#604155", "#56394e", "#684454"], soilLight: "#956050", soilDark: "#382943",
      top: ["#609054", "#95bc5e", "#d8e580"],           // 平台表面：暗、中、亮
      blades: true, speck: "#fff399",                   // 是否長草、表面小點（null 為無）
      ladder: ["#ab5435", "#bc6a3d", "#f49d47", "#ffde82"], // 暗、橫桿、直桿、亮邊
      rock: ["#ebddc8", "#b3aabe", "#817f9f", "#575575", "#393858"], // 由亮到暗
      wall: ["#453b5a", "#5f5470", "#8c7890"],          // 暗、中、亮
      sign: ["#884338", "#cd7944"]                      // 底、亮邊
    }
  };

  return { ink, gold, light, rand, rect, sprite, sky, glow, disc, ridge, scenery };
})();
