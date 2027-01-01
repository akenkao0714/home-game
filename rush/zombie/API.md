# core.js 介面（給畫面與介面用）

2027-01-02 定案。`core.js` 已是 10 關新玩法；**舊的能量塔、空投、槍塔二選一、流星雨全部移除**。
所以下列舊欄位已不存在，用到的地方都要拿掉：`s.tower s.drop s.choice s.ult s.gun s.twr s.missing`、`s.line.forts s.line.mods s.line.evo`、`C.TOWER C.TOWERS C.MAX_TOWER C.HOLD C.HOLD_R C.gunLook C.WAVES`、`C.LEVELS[i].line`（現在每一關都是防守線，`s.line` 一定存在）。

座標：x 左右、z 前後（負值是遠方）、y 高度，單位約一公尺；角度 `a` 是 `atan2(vz, vx)`，正前方為 `-π/2`。每格固定 `C.STEP`＝1/60 秒。

## 呼叫方式

```js
const s = ZombieCore.create(level, build);   // level 1–10；build 省略或看不懂時自動用該關的合理配置
ZombieCore.tick(s, { x, z, fire, ult });     // x、z 是 -1…1；每格一次
for (const e of s.events) …; s.events.length = 0;   // 事件用完要自己清空
```

- `s.done` 變 true 才顯示結算（過關或失敗後會再演 2.2 秒），`s.won` 是結果。
- 獎牌 `C.medal(s)`：`'gold'`（剩 8 格以上）、`'silver'`（5 以上）、`'bronze'`。

## 強化配置（存檔格式）

```js
build = {
  gun: 0,                                            // 0–4，見 C.GUNS
  mods: { pierce: 0, blast: 0, spread: 0, rapid: 0 },// 各 0–3 級
  evos: [],                                          // 已有的進化，可同時多種：'firework' 'laser' 'blades'
  forts: [null, { id: 'ice', lv: 1 }, null]          // 左、中、右路的塔；id：'ice' 'cannon' 'zap'，lv 1–3
}
```

- 過關才存：`loads[level + 1] = C.copy(s.build)`。輸了或重玩：用開始這關時的同一份 build 再 `create` 一次（`create` 會複製，不會改到傳入的物件）。
- 讀存檔：`C.clean(存檔)` 正確就回傳配置，舊格式 `{gun, tower}` 或壞掉的回傳 `null`。直接丟給 `create` 也安全。
- `C.expected(level)` 是任選關卡時的配置；`C.blank()` 是空的；`C.MAX_GUN`＝4、`C.MAX_LV`＝3。

## s 的欄位

| 欄位 | 說明 |
|---|---|
| `s.level s.def s.t` | 關卡、`C.LEVELS[level-1]`、經過秒數 |
| `s.build` | 目前的強化配置（同上，門選了就變） |
| `s.p` | 玩家：`x z vx vz`、`hp`（最多 `C.PLAYER_HP`＝5）、`inv` 無敵剩餘秒、`down` 倒地剩餘秒、`aim` 射擊角度、`fire`、`kick` 後座力 1→0、`side` ±1 左右交替、`spin` 0–1 槍管旋轉、`walk` 走路距離、`lock` 有對準敵人 |
| `s.zs` | 所有敵人（含 BOSS、石頭），見下方 |
| `s.boss` | BOSS 物件，也在 `s.zs` 裡；沒有就是 null。第一波開打才出現 |
| `s.shots` | 玩家子彈：`x z a vx vz t life gun hot tone r blast`。`tone` 0 一般、1 爆炸、5 穿透、2–4 煙火三色 |
| `s.marks` | 地面預告，見 BOSS |
| `s.fences` | 鐵網：`side` ±1、`i`、`z`、`state` `'up' 'shake' 'down'`、`t` 該狀態經過秒數（shake 共 3 秒） |
| `s.energy` | 大招能量，滿是 `C.ULT_NEED`（有小數） |
| `s.combo s.best s.kills s.queue` | 連擊、最高連擊、打倒數、還沒出場的殭屍 |

### s.line

| 欄位 | 說明 |
|---|---|
| `hp max` | 防線剩幾格、目前上限。一開始 10／10；補防線的門會加 2，**可能超過 10，最多 16** |
| `saved` | 最後保險是否用掉；`hurt` 剛被扣格，0.5→0 |
| `wave phase at` | 第幾波 0–2、`'gate'` 選門或 `'wave'` 開打、這階段經過秒數 |
| `gates` | 選門時是三個選項的陣列；選完變 null，但 `phase` 仍是 `'gate'`，再約 2.4 秒開打 |
| `limit` | 選門階段總秒數；選門倒數剩 `limit - C.LINE.rest - at` |
| `focus` | 下一波（或這一波）主攻哪幾路，例如 `[0, 2]`（0 左、1 中、2 右） |
| `size` | 這一波總隻數；進度＝`1 - (queue.length + zs.length) / size`。BOSS 關請改看 BOSS 血量 |
| `danger[3]` | 每一路大於 0 就是快漏了 |
| `items` | 道具：`kind` `'freeze'` 或 `'nuke'`、`x z t`（8 秒消失，最後 2.8 秒 `soon`＝true 要閃） |
| `rage freeze` | 火力全開、全場冰凍剩餘秒數。冰凍只凍 z > -21 的殭屍 |
| `bolts` | 塔的子彈：`id lv lane x z a vx vz r hot t` |
| `cool[3] kick[3]` | 各路塔的冷卻、後座力 1→0 |
| `beam` | 貫穿雷射：0 沒有、1 正在射、1.5 火力全開。從玩家往正前方，半寬 0.7×beam |
| `blades` | 迴旋飛刃：`x z t side big`，半徑 1.3（big 為 1.9），1.5 秒內飛出再回來 |

常數在 `C.LINE`：`z` 4.4 防守線、`lanes` [-9.2, 0, 9.2]、`half` 4.3、`gateZ` -2.9、`towers` 三座塔的 [x, z]、`max`、`rage`、`freeze`、`itemLife`、`rest`。

## 門的選項

`{ id, lane, x, lv, fort, evo, armed }`，`lane` 就是門的位置 0–2，門在 `(x, C.LINE.gateZ)`。

| `id` | 畫面 | `lv` |
|---|---|---|
| `gun` | 新槍，用 3D 槍模型 | 換成第幾把（直接對應 `C.GUNS[lv]`，1–4） |
| `pierce` `blast` `spread` `rapid` | 穿透、爆炸、散射、射速圖示＋星星 | 選了之後的等級 1–3 |
| `ice` `cannon` `zap`（`fort: true`） | 塔圖示＋星星；塔蓋在這道門的那一路 | 選了之後的等級 1–3，大於 1 是升級 |
| `repair` | 防線補 2 格（盾牌＋） | 0 |
| `charge` | 大招集滿（R 或火焰） | 0 |

`evo` 不是 null 就是「選了會進化」，值是進化代號，要特別顯眼；這種門的 `lv` 可能和目前等級相同（只進化、不加級）。強化全拿滿時三道門可能有兩道都是 `repair`。

進化（`C.EVOS`）：`firework` 煙火大砲＝散射1＋爆炸1（一次至少 5 發彩色爆炸彈）、`laser` 貫穿雷射＝穿透2＋射速2（看 `line.beam`）、`blades` 迴旋飛刃＝散射2＋穿透2（看 `line.blades`）。三種可以同時存在。

`C.EVOS[代號].from` 是最早出現的關卡：3、6、8。該關至少出現一次進化門，材料不足時選了會直接補齊；沒選以後還會再出現。湊齊材料不會自動進化，一定要選進化門。`create` 會略過超過該關進度的進化。

## 敵人 s.zs

共同欄位：`id kind x z y hp max r s`（`s` 是體型倍數）、`face` 面向角度（0 是朝玩家走來，±π/2 橫著走）、`hurt` 大於 0 要閃白、`slow` 大於 0 是冰凍塔減速、`v` 速度、`lane` 目前在哪一路、`side` 不是 0 表示正從倒下的鐵網走進來、`phase look` 走路相位與外觀亂數、`dead`。

| `kind` | 首次出現 | 特徵與狀態 | 過線扣 |
|---|---|---|---|
| `walker` | 1 | 普通 | 1 |
| `big` | 1（最後一波） | 大塊頭，s 1.9 | 3 |
| `runner` | 2 | 衝得快 | 1 |
| `bucket` | 3 | 頭戴鐵桶；`bare`＝true 桶子已被打掉 | 1 |
| `shield` | 4 | 正面盾牌；`plate` 大於 0 有盾，`plateMax` 是滿的；破了變 ≤0 | 1 |
| `giant` | 5 | BOSS，s 2.9 | 衝撞扣 3 |
| `spitter` | 6 | 吐毒；`spit` 倒數到 0 就吐，共 3 次（`spits`） | 1 |
| `bomber` | 7 | 自爆，被打倒會炸 3.4 公尺 | 2 |
| `hopper` | 8 | 換路；`hop` 不是 null：`{ to, t, x }`，`t` < 0.9 站著預告（畫箭頭指向 `to`），之後橫衝 | 1 |
| `king` | 10 | BOSS，s 2.7 | 石彈扣 1 |
| `rock` | 5、10 | BOSS 丟的東西，可打爆；`orb` true 是魔法彈、false 是石頭；`y` 高度；`lane` 會落在哪一路；`ft / dur` 飛行進度 | 1 |

前 15 公尺外（z < -15）殭屍會用跑的衝進畫面。同時最多約 125 隻。

## BOSS（s.boss）

`act` 目前動作、`at` 這動作經過秒數、`stage` 0–2（暈倒過幾次）、`rage` 狂暴、`guard` true 時打不到、`walk` 走路距離、`hp / max`。BOSS 不會走過防守線。

| `act` | 誰 | 說明 |
|---|---|---|
| `enter` | 兩個 | 從遠處走進來，`guard` |
| `idle` | 兩個 | 左右走動，準備下一招 |
| `rock`／`orb` | 巨人／王 | 前 0.9 秒舉手，再丟出 1–3 顆 `rock` |
| `stomp` | 兩個 | 踏地，`stomp` 圓圈預告約 1.45 秒後落下 |
| `charge` → `run` | 巨人 | `charge` 1.8 秒站到某一路並畫出路線（`lane2` 就是那個 mark），`run` 往前衝；路線在 `run` 期間還在 |
| `trip` | 巨人 | 衝撞被打斷跌倒 2.2 秒 |
| `back` | 兩個 | 退回遠處 |
| `laser` | 王 | 半場雷射，狂暴時左右各一次 |
| `call` | 王 | 0.6 秒後召喚 18 隻（狂暴 24 隻） |
| `ult` | 王 | 全場大絕招，要躲綠色安全區，連續 2–3 次，`guard` |
| `faint` | 兩個 | 血量到 2/3、1/3 時暈倒，同時進入選門，`guard` |
| `wake` | 兩個 | 選完門醒來 0.9 秒，`guard` |

地面預告 `s.marks`，`t / delay` 是進度，`t ≥ delay` 生效並有 `on`＝true，維持 `hold` 秒：

| `kind` | `shape` | 欄位 |
|---|---|---|
| `spit` | 無（圓） | `x z r`，`sx sz` 是吐的人，毒液飛行用 |
| `stomp` | 無（圓） | `x z r` 3.6 |
| `charge` | `'lane'` | `x r z0 z1`，長條路線；本身不造成傷害 |
| `laser` | `'half'` | `side` -1 左半、1 右半 |
| `ult` | `'safe'` | `x z r` 安全圈，圈外全部受傷 |

`C.inside(mark, { x, z })` 可判斷有沒有在危險範圍。

## 事件（`e.type`）

| 類別 | 事件與欄位 |
|---|---|
| 選門 | `gateOpen {focus wave x z}`、`hurry {n}`（3、2、1）、`gatePick {id lane lv fort evo auto x z}`、`evolve`（欄位同 gatePick，`evo` 是代號；緊接在 gatePick 後）、`breathe {x z}` |
| 波次 | `waveStart {wave focus last x z}`、`won`、`lost` |
| 防線 | `leak` 扣 1、`leakBig` 扣 2 以上 `{x z n lane}`、`danger {lane x z}`、`rescue {x z}` 最後保險 |
| 玩家 | `shot {gun a side x z hot path?}`（`path` 只有電漿砲有，可能是空陣列）、`blade {x z}`、`ouch {x z}`、`down {x z}`、`up {x z}`、`heal` |
| 大招 | `ready`、`rageOn {x z}`、`rageEnd {x z}` |
| 塔 | `turretIce` `turretFire` `turretZap` `{x z a lane hot}`、`iceHit {x z r}` |
| 電 | `zap {from path x z}`：`from {x y z}`，`path` 每點 `{x y z s}`（`y` 是高度），塔和多道電漿共用 |
| 道具 | `itemDrop` `itemSoon` `itemPick` `{kind x z}`、`freezeAll {x z}` |
| 敵人 | `hit {x z s kind how}`、`kill {z dx dz knock how}`（`e.z` 是整個敵人物件，位置用 `e.z.x e.z.z`）、`poof {z}`（BOSS 暈倒時小怪消失，不算打倒）、`bucket {x z dx dz}` 桶子掉、`clang {x z}` 打在盾上、`plate {x z dx dz}` 盾破、`hop {x z dir}`、`spit {x z}`、`comboEnd {n}` |
| 爆炸 | `boom {x z r how}` |
| 鐵網 | `rattle {f x z}`、`fence {f x z}` 倒下 |
| 預告 | `warn {kind shape x z}`（`shape` 為 `circle lane half safe`）、`strike {m}` 生效 |
| BOSS | `boss {kind x z}` 登場、`roar {x z}`、`throw {x z orb lane}`、`slam {x z}` 撞到防線、`trip {x z}`、`summon {x z lane}`、`kingUlt {x z}`、`tired {x z}` 暈倒、`rage {x z}` **BOSS 狂暴（不是玩家大招）**、`bossDown {x z kind}` |

`how`：`shot`、`boom`、`zap`、`laser`、`blade`、`ice`、`rage`（火力全開打倒）、`meteor`（清場炸彈或最後保險）。
`boom` 的 `how`：`bomb` 輕量爆炸（很頻繁，特效要省）、`bomber` 自爆、`nova` 玩家爬起來、`rock` 石頭砸到防線。

舊事件已移除：`drop open gone upgrade ult tide` 等。
