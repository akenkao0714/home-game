// 關卡資料。座標為像素，畫布 960 x 540；mirror 會把整關左右翻轉。
// floors 依路線順序排列：cp 是失敗後退回的位置，dir 是前進方向。
//   ladders  [x, 樓層, 樓層]             rocks   [x, 樓層]
//   spikes   [x, 寬, 樓層]               hangs   [x, 寬, 樓層, 離地高度]（吊刺，要短跳；離地 60 時完全不能跳，只能走或衝刺）
//   movers   [左, 右, 寬, 樓層, 週期]    crumbles [x, 寬, 樓層]（踩了會塌）
//   boulders [起點, 終點, 樓層, 速度, 間隔, 延遲]
//   jets     [x, 樓層, 噴發秒數, 停歇秒數, 延遲]
//   drops    [x, 樓層, 間隔, 延遲]
//   enemies  [種類, 左, 右, 樓層, 速度, 延遲]
//   pickups  [武器, x, 樓層]             blocks  [x, 樓層]（高牆，要二段跳）
//   cracks   [x, 樓層]（裂牆，要戰斧）
// 給小朋友玩：敵人巡邏範圍內不放機關，玩家走過來的那一側至少留 90 像素空地（測試會檢查）。
// 能跨越的缺口寬度：一般跳躍約 180、衝刺約 300、二段跳約 280、衝刺加二段跳約 400。
// 地面直接衝刺（不跳）約 150，練習用的坑洞做 80 到 110。
// 第 5、10、15 關之後各接一個 BOSS 關（arena）。no 是關卡編號，BOSS 關沿用前一關的編號與裝備，打倒 BOSS 才會學到新技能。
// 練習關（practice）放在拿到武器或技能之後，一次只練一件事；沿用下一關的編號與裝備，不扣血。
// code 是關卡代號，紀錄與測試都用它：5 是第 5 關，B5 是第 5 關後的 BOSS 關，P6、P6b 是第 6 關前的練習關。
// medals 為 [金, 銀] 秒數上限，其餘過關為銅牌。
const LEVELS = (() => {
  "use strict";
  // 往上折返，最後爬下來到終點（第一版的路線）。
  const loop = (g0, g1, g2) => ({
    floors: [
      { y: 480, x: [0, 700], cp: 40, dir: 1, gaps: g0 },
      { y: 330, x: [0, 700], cp: 626, dir: -1, gaps: g1 },
      { y: 180, x: [0, 960], cp: 86, dir: 1, gaps: g2 },
      { y: 330, x: [720, 960], cp: 786, dir: 1 }
    ],
    walls: [[700, 180, 20, 300]], ladders: [[620, 0, 1], [80, 1, 2], [780, 2, 3]], flag: 900
  });
  // 一路往上。
  const up = (g0, g1, g2) => ({
    floors: [
      { y: 480, x: [0, 960], cp: 40, dir: 1, gaps: g0 },
      { y: 330, x: [0, 960], cp: 866, dir: -1, gaps: g1 },
      { y: 180, x: [0, 960], cp: 66, dir: 1, gaps: g2 }
    ],
    ladders: [[860, 0, 1], [60, 1, 2]], flag: 900
  });
  // 從頂樓一路往下。
  const down = (g0, g1, g2) => ({
    floors: [
      { y: 180, x: [0, 960], cp: 40, dir: 1, gaps: g0 },
      { y: 330, x: [0, 960], cp: 866, dir: -1, gaps: g1 },
      { y: 480, x: [0, 960], cp: 66, dir: 1, gaps: g2 }
    ],
    ladders: [[860, 0, 1], [60, 1, 2]], flag: 900
  });
  // 從中間出發，先上再繞到最底層。
  const around = (g1, g2, g3) => ({
    floors: [
      { y: 330, x: [0, 300], cp: 30, dir: 1 },
      { y: 180, x: [0, 960], cp: 226, dir: 1, gaps: g1 },
      { y: 330, x: [320, 960], cp: 866, dir: -1, gaps: g2 },
      { y: 480, x: [300, 960], cp: 366, dir: 1, gaps: g3 }
    ],
    walls: [[300, 180, 20, 300]], ladders: [[220, 0, 1], [860, 1, 2], [360, 2, 3]], flag: 910
  });

  // BOSS 關：一整層平地，只有玩家和 BOSS，沒有旗子。BOSS 兩側都要留比吐息更寬的空間，玩家才不會被逼到角落躲不掉。
  const arena = (enemy, x1, x2) => ({ arena: true, floors: [{ y: 480, x: [0, 960], cp: 40, dir: 1 }], enemies: [[enemy, x1, x2, 0, 40]] });

  // 練習對手的場地：同樣是一整層平地，但不會受傷。
  const coach = (enemy, x1, x2) => ({ ...arena(enemy, x1, x2), practice: true });
  // 只能衝刺的坑：上方有低矮的吊刺，跳起來會碰到，走過去或衝刺沒事。參數同 [缺口 x, 寬, 樓層]。
  const low = (...gaps) => gaps.map(([x, w, f]) => [x - 40, w + 80, f, 60]);

  const list = [
    { name: "暮色山徑", theme: "dusk", medals: [16, 21], ...loop(),
      tip: "跳過石頭，走到旗子",
      rocks: [[220, 0], [400, 0], [420, 1], [240, 1], [300, 2], [520, 2]] },

    { name: "晨霧竹林", theme: "bamboo", medals: [17, 23], mirror: true,
      ...loop([], [[430, 80], [230, 90]]),
      tip: "小心缺口、滾石",
      rocks: [[220, 0], [420, 0]], boulders: [[700, 200, 2, 130, 2.9]] },

    { name: "沙漠遺跡", theme: "desert", medals: [19, 27],
      ...up([], [[640, 90], [240, 250]]),
      tip: "按 X 撿長劍，再按 X 攻擊",
      pickups: [["sword", 150, 0]],
      spikes: [[270, 50, 0]],
      crumbles: [[390, 60, 1], [280, 60, 1]],
      boulders: [[800, 560, 2, 150, 2.5]],
      enemies: [["slime", 480, 720, 0, 45], ["slime", 220, 440, 2, 45]] },

    { name: "攻擊練習", theme: "bamboo", medals: [30, 45], ...coach("dummy", 260, 860), tip: "追上木頭人，按 X 攻擊" },

    { name: "冰雪峽谷", theme: "ice", medals: [20, 30],
      ...down([], [[330, 270]], [[260, 90]]),
      tip: "小心冰柱掉下來",
      drops: [[240, 0, 2.4], [400, 0, 2.4, 0.8]],
      movers: [[330, 600, 84, 1, 4]],
      spikes: [[730, 40, 1], [450, 40, 2]],
      enemies: [["slime", 580, 820, 0, 45], ["slime", 610, 860, 2, 45]] },

    { name: "熔岩洞窟", theme: "lava", medals: [20, 30],
      ...around([], [[690, 90], [480, 90]]),
      tip: "小心噴火、小怪",
      rocks: [[130, 0]],
      jets: [[390, 1, 1, 1.5], [710, 1, 1, 1.5, 1.6], [630, 2, 0.9, 1.4]],
      enemies: [["slime", 490, 670, 1, 45], ["slime", 490, 620, 3, 45], ["slime", 715, 850, 3, 45]] },

    { name: "熔岩怪", theme: "lava", medals: [55, 75], ...arena("magma", 400, 720), tip: "打倒熔岩怪，拿到靴子" },

    { name: "衝刺練習", theme: "desert", medals: [16, 24], practice: true,
      ...up([[400, 80]], [[560, 90], [260, 100]], [[320, 100], [620, 110]]),
      tip: "不要跳，按 C 衝過去",
      hangs: low([400, 80, 0], [560, 90, 1], [260, 100, 1], [320, 100, 2], [620, 110, 2]) },

    { name: "衝刺闖關", theme: "lava", medals: [20, 30], practice: true, mirror: true,
      ...up([[280, 100], [620, 100]], [[420, 110]], [[250, 100], [610, 110]]),
      tip: "等火停了，再按 C 衝刺",
      hangs: low([280, 100, 0], [620, 100, 0], [420, 110, 1], [250, 100, 2], [610, 110, 2]),
      jets: [[500, 0, 0.8, 1.6], [680, 1, 0.8, 1.6, 0.5], [240, 1, 0.8, 1.6], [480, 2, 0.8, 1.6]] },

    { name: "螢光菇林", theme: "mushroom", medals: [18, 25], mirror: true,
      ...loop([[190, 100]], [[330, 110]]),
      tip: "按 C 衝過坑洞",
      hangs: low([190, 100, 0], [330, 110, 1]),
      enemies: [["slime", 470, 610, 0, 45], ["slime", 230, 420, 2, 50], ["slime", 560, 740, 2, 50]] },

    { name: "月夜古堡", theme: "castle", medals: [20, 30], mirror: true,
      ...up([[470, 80]], [[450, 110]], []),
      tip: "撿弓箭，按 R 換武器",
      hangs: low([450, 110, 1]),
      pickups: [["bow", 140, 0]],
      enemies: [["bat", 290, 450, 0, 50], ["bat", 650, 820, 0, 60], ["slime", 120, 270, 1, 50],
        ["golem", 460, 800, 2, 40]] },

    { name: "跳加衝刺", theme: "sea", medals: [16, 24], practice: true,
      ...up([[420, 200]], [[400, 220]], [[380, 240]]),
      tip: "跳起來，再按 C 衝刺" },

    { name: "深海神殿", theme: "sea", medals: [21, 31], mirror: true,
      ...down([], [[580, 240], [230, 200]], [[380, 90]]),
      tip: "小心海流、螃蟹",
      drops: [[230, 0, 2.2], [390, 0, 2.2, 1.1]],
      crumbles: [[300, 60, 1]],
      jets: [[250, 2, 0.9, 1.4]],
      enemies: [["spiny", 510, 760, 0, 80], ["golem", 610, 850, 2, 40]] },

    { name: "霓虹都市", theme: "neon", medals: [18, 28], mirror: true,
      ...around([[330, 240]], [[470, 260]]),
      tip: "小心雷射、機器人",
      jets: [[150, 0, 0.8, 1.3], [450, 3, 0.8, 1.4]],
      enemies: [["golem", 690, 840, 1, 30], ["spiny", 580, 820, 3, 70]] },

    { name: "星空王座", theme: "space", medals: [24, 36],
      ...up([[200, 90]], [[590, 250], [220, 190]], []),
      tip: "小心雷射、缺口",
      crumbles: [[285, 60, 1]],
      jets: [[390, 0, 0.8, 1.4], [500, 1, 0.8, 1.4, 0.6], [240, 2, 0.8, 1.5]],
      enemies: [["golem", 520, 790, 0, 40], ["spiny", 480, 600, 2, 50], ["golem", 690, 850, 2, 35]] },

    { name: "星星怪", theme: "space", medals: [60, 85], ...arena("star", 370, 700), tip: "打倒星星怪，拿到翅膀" },

    { name: "二段跳練習", theme: "cloud", medals: [40, 60], ...coach("orb", 500, 900), tip: "空中再按 Z，跳過光波" },

    { name: "翻牆練習", theme: "ice", medals: [18, 27], practice: true, mirror: true,
      ...up([], [], []),
      tip: "空中再按 Z，跳過高牆",
      blocks: [[300, 0], [600, 0], [600, 1], [300, 1], [260, 2], [470, 2], [680, 2]] },

    { name: "雲海浮島", theme: "cloud", medals: [24, 36],
      ...up([[640, 90]], [[220, 240]], [[200, 90]]),
      tip: "空中再按 Z，跳更高",
      blocks: [[250, 0], [690, 1], [390, 2]],
      enemies: [["slime", 400, 610, 0, 50], ["golem", 550, 830, 2, 40]] },

    { name: "地底礦坑", theme: "mine", medals: [28, 42],
      ...down([], [[350, 240]], []),
      tip: "撿戰斧，打破裂牆",
      pickups: [["axe", 150, 0]],
      cracks: [[290, 0], [220, 2]], blocks: [[720, 0], [720, 1], [720, 2]],
      enemies: [["knight", 450, 670, 0, 40], ["slime", 120, 240, 1, 45], ["knight", 380, 640, 2, 45]] },

    { name: "機械鐘塔", theme: "clock", medals: [28, 42], mirror: true,
      ...up([[130, 270]], [[330, 320]], []),
      tip: "二段跳，再按 C 衝刺",
      movers: [[130, 400, 80, 0, 3.6]], blocks: [[490, 0], [270, 2]],
      jets: [[230, 1, 0.8, 1.5]],
      enemies: [["knight", 630, 830, 0, 40], ["golem", 450, 820, 2, 45]] },

    { name: "雷雨天空城", theme: "storm", medals: [28, 42], mirror: true,
      ...around([[380, 320]], [[480, 90]], [[430, 90]]),
      tip: "小心地上的閃電",
      rocks: [[130, 0]], blocks: [[680, 2]],
      jets: [[330, 1, 0.8, 1.4], [790, 2, 0.8, 1.5, 0.7]],
      enemies: [["golem", 640, 870, 3, 35]] },

    { name: "龍之巔", theme: "dragon", medals: [34, 50],
      ...up([[560, 200]], [[240, 310]], []),
      tip: "打破裂牆，登上山頂",
      blocks: [[110, 0]], cracks: [[760, 1]],
      enemies: [["slime", 245, 325, 0, 45], ["knight", 420, 545, 0, 40], ["golem", 565, 665, 1, 35], ["spiny", 100, 148, 1, 30],
        ["slime", 190, 390, 2, 55], ["knight", 520, 670, 2, 40], ["golem", 770, 870, 2, 35]] },

    { name: "巨龍", theme: "dragon", medals: [70, 100], ...arena("dragon", 340, 700), tip: "打倒巨龍！" }
  ];
  let no = 0;
  const used = new Set();
  return list.map(l => {
    if (!l.arena && !l.practice) no++;
    const n = l.practice ? no + 1 : no;
    let code = (l.practice ? "P" : l.arena ? "B" : "") + n;
    if (used.has(code)) code += "b";
    used.add(code);
    return { ...l, no: n, code };
  });
})();
if (typeof module !== "undefined") module.exports = LEVELS;
