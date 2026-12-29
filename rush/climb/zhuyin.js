// 注音：畫面上給小朋友看的字都要在這裡登記。聲調寫在最後，輕聲「˙」也寫在最後。
const Zhuyin = (() => {
  "use strict";
  const TABLE = `第ㄉㄧˋ 關ㄍㄨㄢ 暮ㄇㄨˋ 色ㄙㄜˋ 山ㄕㄢ 徑ㄐㄧㄥˋ 晨ㄔㄣˊ 霧ㄨˋ 竹ㄓㄨˊ 林ㄌㄧㄣˊ 沙ㄕㄚ 漠ㄇㄛˋ 遺ㄧˊ 跡ㄐㄧ
    冰ㄅㄧㄥ 雪ㄒㄩㄝˇ 峽ㄒㄧㄚˊ 谷ㄍㄨˇ 熔ㄖㄨㄥˊ 岩ㄧㄢˊ 洞ㄉㄨㄥˋ 窟ㄎㄨ 螢ㄧㄥˊ 光ㄍㄨㄤ 菇ㄍㄨ 月ㄩㄝˋ 夜ㄧㄝˋ 古ㄍㄨˇ 堡ㄅㄠˇ
    深ㄕㄣ 海ㄏㄞˇ 神ㄕㄣˊ 殿ㄉㄧㄢˋ 霓ㄋㄧˊ 虹ㄏㄨㄥˊ 都ㄉㄨ 市ㄕˋ 星ㄒㄧㄥ 空ㄎㄨㄥ 王ㄨㄤˊ 座ㄗㄨㄛˋ 雲ㄩㄣˊ 浮ㄈㄨˊ 島ㄉㄠˇ
    地ㄉㄧˋ 底ㄉㄧˇ 礦ㄎㄨㄤˋ 坑ㄎㄥ 機ㄐㄧ 械ㄒㄧㄝˋ 鐘ㄓㄨㄥ 塔ㄊㄚˇ 雷ㄌㄟˊ 雨ㄩˇ 天ㄊㄧㄢ 城ㄔㄥˊ 龍ㄌㄨㄥˊ 之ㄓ 巔ㄉㄧㄢ
    跳ㄊㄧㄠˋ 過ㄍㄨㄛˋ 石ㄕˊ 走ㄗㄡˇ 路ㄌㄨˋ 到ㄉㄠˋ 旗ㄑㄧˊ 小ㄒㄧㄠˇ 心ㄒㄧㄣ 缺ㄑㄩㄝ 口ㄎㄡˇ 滾ㄍㄨㄣˇ 按ㄢˋ 撿ㄐㄧㄢˇ 長ㄔㄤˊ 劍ㄐㄧㄢˋ 再ㄗㄞˋ
    攻ㄍㄨㄥ 擊ㄐㄧˊ 柱ㄓㄨˋ 掉ㄉㄧㄠˋ 下ㄒㄧㄚˋ 來ㄌㄞˊ 躲ㄉㄨㄛˇ 開ㄎㄞ 噴ㄆㄣ 火ㄏㄨㄛˇ 拿ㄋㄚˊ 靴ㄒㄩㄝ 起ㄑㄧˇ 衝ㄔㄨㄥ 刺ㄘˋ
    弓ㄍㄨㄥ 箭ㄐㄧㄢˋ 換ㄏㄨㄢˋ 武ㄨˇ 器ㄑㄧˋ 流ㄌㄧㄡˊ 螃ㄆㄤˊ 蟹ㄒㄧㄝˋ 射ㄕㄜˋ 人ㄖㄣˊ 震ㄓㄣˋ 波ㄅㄛ 翅ㄔˋ 膀ㄅㄤˇ 中ㄓㄨㄥ 白ㄅㄞˊ 鍵ㄐㄧㄢˋ
    更ㄍㄥˋ 高ㄍㄠ 戰ㄓㄢˋ 斧ㄈㄨˇ 打ㄉㄚˇ 破ㄆㄛˋ 裂ㄌㄧㄝˋ 牆ㄑㄧㄤˊ 二ㄦˋ 段ㄉㄨㄢˋ 上ㄕㄤˋ 的ㄉㄜ˙ 閃ㄕㄢˇ 電ㄉㄧㄢˋ 倒ㄉㄠˇ 巨ㄐㄩˋ
    學ㄒㄩㄝˊ 會ㄏㄨㄟˋ 新ㄒㄧㄣ 技ㄐㄧˋ 能ㄋㄥˊ 往ㄨㄤˇ 前ㄑㄧㄢˊ 了ㄌㄜ˙ 登ㄉㄥ 頂ㄉㄧㄥˇ 成ㄔㄥˊ 功ㄍㄨㄥ 金ㄐㄧㄣ 銀ㄧㄣˊ 銅ㄊㄨㄥˊ 牌ㄆㄞˊ
    一ㄧ 玩ㄨㄢˊ 得ㄉㄜˊ 終ㄓㄨㄥ 點ㄉㄧㄢˇ 爬ㄆㄚˊ 樓ㄌㄡˊ 梯ㄊㄧ 重ㄔㄨㄥˊ 十ㄕˊ 五ㄨˇ 境ㄐㄧㄥˋ 始ㄕˇ 遊ㄧㄡˊ 戲ㄒㄧˋ
    用ㄩㄥˋ 壁ㄅㄧˋ 盾ㄉㄨㄣˋ 就ㄐㄧㄡˋ 不ㄅㄨˋ 你ㄋㄧˇ 好ㄏㄠˇ 棒ㄅㄤˋ 強ㄑㄧㄤˊ 太ㄊㄞˋ 是ㄕˋ 手ㄕㄡˇ 狂ㄎㄨㄤˊ 暴ㄅㄠˋ 接ㄐㄧㄝ 住ㄓㄨˋ 寶ㄅㄠˇ 大ㄉㄚˋ 爆ㄅㄠˋ 發ㄈㄚ 嘯ㄒㄧㄠˋ 烈ㄌㄧㄝˋ 焰ㄧㄢˋ 安ㄢ 全ㄑㄩㄢˊ 區ㄑㄩ 試ㄕˋ 次ㄘˋ 音ㄧㄣ 效ㄒㄧㄠˋ 怪ㄍㄨㄞˋ 物ㄨˋ`;
  // 同一個字在這些詞裡讀音不同。
  const WORDS = { "空白": ["ㄎㄨㄥˋ", "ㄅㄞˊ"], "石頭": ["ㄕˊ", "ㄊㄡ˙"], "旗子": ["ㄑㄧˊ", "ㄗ˙"], "靴子": ["ㄒㄩㄝ", "ㄗ˙"], "一關": ["ㄧˋ", "ㄍㄨㄢ"] };
  const sounds = new Map(TABLE.split(/\s+/).map(v => [v[0], v.slice(1)])), missing = new Set();

  // 拆成 [字, 注音]；不是國字時注音為空字串。
  function split(text) {
    const out = [];
    for (let i = 0; i < text.length; i++) {
      const word = WORDS[text.slice(i, i + 2)];
      if (word) { out.push([text[i], word[0]], [text[i + 1], word[1]]); i++; continue; }
      const sound = sounds.get(text[i]) || "";
      if (!sound && /[\u4e00-\u9fff]/.test(text[i])) missing.add(text[i]);
      out.push([text[i], sound]);
    }
    return out;
  }
  // 注音本體與聲調分開，方便直排。
  const parts = sound => ({ letters: [...sound.replace(/[ˊˇˋ˙]/g, "")], tone: (sound.match(/[ˊˇˋ˙]/) || [""])[0] });
  const html = text => split(text).map(([char, sound]) => {
    if (!sound) return char;
    const { letters, tone } = parts(sound);
    return `<span class="zh">${char}<i${tone === "˙" ? ' class="light"' : ""}>${letters.map(v => `<em>${v}</em>`).join("")}${tone ? `<u>${tone}</u>` : ""}</i></span>`;
  }).join("");

  return { split, parts, html, missing };
})();
if (typeof module !== "undefined") module.exports = Zhuyin;
