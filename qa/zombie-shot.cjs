// 「殭屍來了！」截圖與量速度：直接讀原始檔，不用先打包。在版本庫根目錄執行：
//   node qa/zombie-shot.cjs <輸出資料夾> [名稱=]<場景>[+<場景>…] […]
// 一個參數是一張圖，用 + 連接的場景（最多 9 個）拼在同一張。場景：
//   <關卡>:<秒數>[:rage]            機器人玩到第幾秒（從開始算，含選門）；rage 在 1 秒前開大招
//   gate:<門,門,門>[:關卡[:第幾波]]  指定三道門，例如 gate:gun3,ice1,repair、gate:blast1*firework,pierce2,cannon3
//   boss:<5|10>:<招式>:<秒>[:階段]   BOSS 做出招式後第幾秒；招式見 API.md，階段 0–2
//   kinds[:關卡]                    每種殭屍排成一列；盾牌有完整、裂開、快破三種
//   guns:<槍>[:強化][:進化][:rage]   例如 guns:3:pierce2,rapid2；塔固定是 1、2、3 級
//   field[:關卡]                    鐵網搖晃與倒下、快漏的那一路、兩種道具、換路箭頭
//   full:<關卡>                     機器人從頭玩到結束，途中切換三種畫質，檢查有沒有錯誤
//   perf:<關卡>[:槍]                 塞滿殭屍，量 240 格的耗時（不拼圖）
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process'), { pathToFileURL } = require('url');
const [out, ...shots] = process.argv.slice(2), root = path.resolve(__dirname, '..'), dir = path.join(os.tmpdir(), 'pixel-rush-qa', 'zombie-shot');
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(dir, { recursive: true });
const url = f => pathToFileURL(path.join(root, f)).href, bot = fs.readFileSync(path.join(__dirname, 'zombie-bot.js'), 'utf8').replace(/^const C = .*$/m, 'const C = ZombieCore;').replace('module.exports = make;', 'return make;');

// 以下在瀏覽器裡執行
function run(list, make) {
  const C = ZombieCore, canvas = document.getElementById('g'), v = ZombieView.make(canvas), cols = Math.ceil(Math.sqrt(list.length)), sheet = document.getElementById('s'), pen = sheet.getContext('2d'), W = sheet.width / cols, H = sheet.height / Math.ceil(list.length / cols);
  const step = (s, input, show) => { C.tick(s, input); if (show) { for (const e of s.events) v.event(e, s); v.draw(s, C.STEP, s.t); } s.events.length = 0; };
  const start = (level, build) => { let seed = 77; const s = C.create(level, build, () => (seed = seed * 16807 % 2147483647) / 2147483647); v.reset(level); return s; };
  const wave = s => { s.line.gates = null; s.line.phase = 'wave'; s.line.at = 0; s.line.drops = []; };
  const crowd = (s, n, level) => { const kinds = Object.keys(C.KINDS).filter(k => !['giant', 'king', 'rock'].includes(k)).slice(0, level < 3 ? 2 : 8); for (let i = 0; i < n; i++) { const kind = i % 3 ? 'walker' : kinds[i / 3 % kinds.length | 0], k = C.KINDS[kind], lane = i % 3; s.zs.push({ id: ++s.id, kind, x: C.LINE.lanes[lane] + (i * 2.7 % 7.8) - 3.9, z: -24 + i * 7.3 % 23, y: 0, hp: 1e9, max: 1e9, r: k.r, s: k.s, kx: 0, kz: 0, hurt: 0, slow: 0, side: 0, phase: i, look: i * 7919, face: 0, v: 0, goal: 0, lane, plate: k.plate ? 1e9 : undefined, plateMax: 1e9 }); } };
  const scenes = {
    gate([a, level = 5, w = 0]) { const s = start(+level), l = s.line; l.wave = +w; l.gates = a.split(',').map((t, lane) => { const [, id, lv, evo] = t.match(/^([a-z]+)(\d?)\*?(\w*)$/); return { id, lane, x: C.LINE.lanes[lane], lv: +lv || 0, fort: C.FORTS.includes(id), evo: evo || null, armed: true }; }); l.limit = 99; for (let i = 0; i < 40; i++) step(s, {}, true); return s; },
    boss([level, act, at, stage = 0]) {
      const s = start(+level); wave(s); s.line.wave = +stage; s.zs.push(s.boss = { id: ++s.id, kind: s.def.boss, x: 0, z: -12, y: 0, r: C.KINDS[s.def.boss].r, s: C.KINDS[s.def.boss].s, kx: 0, kz: 0, hurt: 0, slow: 0, side: 0, phase: 1, look: 5, face: 0, v: 2.6, lane: 1, hp: s.def.bossHp * (1 - stage * .33), max: s.def.bossHp, act, at: 0, next: 0, fired: 0, stage: +stage, ults: 0, rage: +stage === 2, taken: 0 });
      const b = s.boss; s.p.x = 5; if (act === 'run') { b.act = 'charge'; for (let i = 0; i < 500 && b.act !== 'run'; i++) step(s, {}, false); } if (act === 'trip') { b.z = -2; b.x = 9.2; } if (act === 'faint') { b.z = 1; b.guard = true; s.line.phase = 'gate'; s.line.limit = 99; s.line.gates = ['gun3', 'zap2', 'rapid2'].map((t, lane) => ({ id: t.slice(0, -1), lane, x: C.LINE.lanes[lane], lv: +t.slice(-1), fort: t[0] === 'z', evo: null, armed: true })); } if (act === 'ult') { b.guard = true; b.pulse = 0; b.ults = 1; b.safe = { x: 5, z: 1 }; }
      for (let i = 0; i < at * 60; i++) { s.p.hp = 5; s.p.down = 0; step(s, { fire: +stage > 0 && i % 2 > 0 && act !== 'faint' }, true); } return s;
    },
    kinds([level = 8]) { const s = start(+level); wave(s); s.p.z = 2.8; const list = ['walker', 'runner', 'bucket', 'shield', 'shield', 'shield', 'shield', 'spitter', 'bomber', 'hopper', 'big']; list.forEach((kind, i) => { const k = C.KINDS[kind]; s.zs.push({ id: ++s.id, kind, x: -12 + i * 2.35, z: -5, y: 0, hp: 9, max: 9, r: k.r, s: k.s, kx: 0, kz: 0, hurt: 0, slow: 0, side: 0, phase: i, look: i * 7919, face: 0, v: 2, goal: 0, lane: 1, plate: k.plate ? [1, .5, .2, 0][i - 3] : undefined, plateMax: 1, spits: 3, spit: .3 }); }); const z = s.zs[9]; s.zs.push({ ...z, id: ++s.id, x: 5, z: -11, hop: { to: 1, t: .4, x: -2 } }); s.t = 3; v.draw(s, 1 / 60, 3); return s; },
    guns([gun, mods = '', ...more]) { const b = C.blank(); b.gun = +gun; for (const m of mods.split(',')) if (m) b.mods[m.slice(0, -1)] = +m.slice(-1); b.evos = Object.keys(C.EVOS).filter(k => Object.entries(C.EVOS[k].need).every(([m, n]) => b.mods[m] >= n)); b.forts = [{ id: 'ice', lv: 1 }, { id: 'cannon', lv: 2 }, { id: 'zap', lv: 3 }]; const s = start(3, b); wave(s); crowd(s, 42, 1); if (more.includes('rage')) s.energy = 99; for (let i = 0; i < 70; i++) { s.p.hp = 5; s.p.inv = 0; s.p.z = 1; step(s, { fire: true, ult: more.includes('rage') && i === 20 }, true); } return s; },
    // 鐵網左搖右倒、中路快漏、兩種道具、換路、補滿的火力全開
    field([level = 9]) { const s = start(+level); wave(s); crowd(s, 24, 9); for (const z of s.zs) { if (z.lane !== 1) z.z -= 4; } for (let i = 0; i < 4; i++) s.zs.push({ ...s.zs[1], id: ++s.id, x: 7 + i * 1.6, z: 1, lane: 2, look: i * 7919 }); s.line.size = 0; s.line.items.push({ kind: 'freeze', x: -8, z: -1, t: 1 }, { kind: 'nuke', x: -2, z: -3, t: 1 }); s.p.x = 3; s.zs.push({ ...s.zs[1], id: ++s.id, kind: 'hopper', x: 4, z: -4, s: 1, lane: 1 , hop: { to: 0, t: 0, x: -8 } }); for (const f of s.fences) if (f.i === 1) f.at = f.side > 0 ? 0 : 3; for (let i = 0; i < 250; i++) { for (const z of s.zs) { if (z.hop) { z.hop.t = .3; z.x = 4; z.z = -4; } } for (const o of s.line.items) o.t = 1; s.p.hp = 5; s.p.inv = 0; step(s, {}, i > 40); } return s; },
    full([level]) { const s = start(+level), go = make('good'); let n = 0; while (!s.done && s.t < 400) { const show = ++n % 4 === 0; C.tick(s, go(s)); for (const e of s.events) v.event(e, s); s.events.length = 0; if (show) v.draw(s, C.STEP * 4, s.t); if (n === 2000) v.setQuality(1); if (n === 2600) v.setQuality(0); if (n === 3200) v.setQuality(2); } console.log(`SHOT full ${level} ${s.won ? '過關' : '失敗'} t=${s.t.toFixed(0)} 剩${s.line.hp}`); return s; },
    play([level, at, rage]) { const s = start(+level), go = make('good'); while (s.t < at && !s.done) { const i = go(s); if (rage) { i.ult = s.t > at - 1; if (i.ult) s.energy = Math.max(s.energy, s.line.rage > 0 ? 0 : C.ULT_NEED); } step(s, i, s.t > at - 2); } return s; },
    perf([level, gun = 3]) {
      const b = C.blank(); b.gun = +gun; for (const m of C.MODS) b.mods[m] = 3; b.evos = Object.keys(C.EVOS); b.forts = [{ id: 'ice', lv: 3 }, { id: 'cannon', lv: 3 }, { id: 'zap', lv: 3 }]; const s = start(+level, b); wave(s); crowd(s, 125, +level); s.energy = 99; const js = [], all = [], gl = v.renderer.getContext(), px = new Uint8Array(4), once = n => { for (let i = 0; i < n; i++) { s.p.hp = 5; s.p.inv = 0; const a = performance.now(); step(s, { fire: true, ult: i === 5 }, true); js.push(performance.now() - a); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); all.push(performance.now() - a); } };
      once(60); js.length = all.length = 0; once(240); const f = a => { a = [...a].sort((x, y) => x - y); return `中位 ${a[a.length >> 1].toFixed(1)} 最慢5% ${a[a.length * .95 | 0].toFixed(1)}`; }; console.log(`SHOT perf zs=${s.zs.length} shots=${s.shots.length} 送出前 ${f(js)} ms；含顯示卡 ${f(all)} ms`); return s;
    }
  };
  list.forEach((spec, i) => { const [a, ...rest] = spec.split(':'), s = scenes[a] ? scenes[a](rest) : scenes.play([a, ...rest]); if (!scenes[a]) v.draw(s, 1 / 60, s.t); pen.drawImage(canvas, i % cols * W, Math.floor(i / cols) * H, W, H); console.log(`SHOT ${spec} zs=${s.zs.length} ${s.boss ? s.boss.act : s.line.phase + s.line.wave}`); });
  console.log('SHOT peak ' + JSON.stringify(v.peak) + ' calls=' + v.renderer.info.render.calls);
}
function one(arg) {
  const at = arg.indexOf('='), name = 'zombie-' + (at > 0 ? arg.slice(0, at) : arg.replace(/[^\w.-]+/g, '-')), list = arg.slice(at + 1).split('+'), page = path.join(dir, name + '.html'), png = path.resolve(out, name + '.png'), [w, h] = list.length > 1 ? [1600, 900] : [1280, 720], perf = arg.includes('perf');
  fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#000}#s{display:block}#g{display:none}pre{color:#fff}</style><canvas id="s" width="${w}" height="${h}"></canvas><canvas id="g" width="1280" height="720"></canvas>
<script src="${url('rush/zombie/three.js')}"></script><script src="${url('rush/zombie/core.js')}"></script><script src="${url('rush/zombie/view.js')}"></script>
<script>onerror=(m,f,l,c,e)=>{document.body.innerHTML='<pre>'+m+' '+l+'</pre>';console.error('PAGE '+m+' '+l+' '+(e&&e.stack||'').split('\\n').slice(1,3).join(' '))};
(${run})(${JSON.stringify(list)},(()=>{${bot}})());</script>`);
  return new Promise(done => { const t = Date.now(), p = spawn(chrome, ['--headless=new', '--no-first-run', '--hide-scrollbars', '--use-angle=' + (process.env.GL || 'd3d11'), '--enable-unsafe-swiftshader', '--allow-file-access-from-files', '--enable-logging=stderr', '--user-data-dir=' + path.join(dir, 'p-' + name), `--window-size=${w},${h}`, '--timeout=45000', ...(perf ? [] : ['--virtual-time-budget=3000']), '--screenshot=' + png, pathToFileURL(page).href]); let log = ''; p.stderr.on('data', d => log += d); const kill = setTimeout(() => p.kill(), 60000); p.on('exit', () => { clearTimeout(kill); console.log(name, ((Date.now() - t) / 1000).toFixed(0) + 's', (log.match(/(SHOT|PAGE|Uncaught|THREE)[^\n]*?(?=", source|\n|$)/g) || ['?']).slice(0, 14).join(' | ')); done(); }); });
}
(async () => { const q = [...shots]; await Promise.all([0, 1, 2].map(async () => { while (q.length) await one(q.shift()); })); })();
