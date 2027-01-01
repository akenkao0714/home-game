// 小不點真實瀏覽器測試：在 Chrome 或 Edge 開啟離線檔，只用鍵盤事件和按鈕操作。在版本庫根目錄執行：
//   node qa/climb-browser.cjs ui            介面、按鍵、音樂開關與紀錄轉移
//   node qa/climb-browser.cjs live          錄下遊戲進行中真正送到喇叭的聲音
//   node qa/climb-browser.cjs sound         算出攻擊音效的音量，確認比音樂清楚
//   node qa/climb-browser.cjs 3 12 B5       機器人用鍵盤玩指定關卡，各開一個瀏覽器同時進行；B5 是第 5 關後面的 BOSS 關，P6 是第 6 關前面的練習關
//   node qa/climb-browser.cjs 1-silver      同上，但指定拿到的獎牌，用來看過關畫面
// 頁面把結果傳回只接受本機連線的暫時伺服器。暫存檔固定放在系統暫存區的 pixel-rush-qa，每次覆寫。
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { spawn } = require('child_process'), { pathToFileURL } = require('url');
const root = path.resolve(__dirname, '..'), jobs = process.argv.slice(2);
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));

// ---------- 以下三段在頁面裡執行 ----------
const common = `
const $$ = q => document.querySelector(q), wait = ms => new Promise(r => setTimeout(r, ms));
const key = (code, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true }));
const tap = async code => { key(code, true); await wait(60); key(code, false); await wait(60); };
const check = (name, ok) => { if (!ok) errors.push('檢查失敗：' + name); };
const find = code => LEVELS.findIndex(l => l.code === String(code));
const pick = code => document.querySelectorAll('#trailLevels button')[find(code)].click();
const enter = async () => { $$('[data-do=select][data-i="3"]').click(); $$('#modal [data-do=start]').click(); await wait(200); };
`;
const ui = `
await enter();
check('開始畫面沒有按鍵說明', !$$('#modal .row'));
const buttons = [...document.querySelectorAll('#trailLevels button')], saved = () => JSON.parse(localStorage.getItem('climb-game-v5') || '{}');
check('15 關、3 個 BOSS 關與 6 個練習關', buttons.map(b => b.classList.contains('practice') ? '練' : b.textContent).join() === '1,2,3,練,4,5,BOSS,練,練,6,7,練,8,9,10,BOSS,練,練,11,12,13,14,15,BOSS');
check('選關鈕的字沒有超出按鈕', buttons.every(b => { const r = document.createRange(); r.selectNodeContents(b.firstChild); return r.getBoundingClientRect().width <= b.clientWidth; }));
check('練習兩字的注音沒有超出按鈕', buttons.filter(b => b.classList.contains('practice')).every(b => b.firstChild.getBoundingClientRect().height <= b.clientHeight));
check('可任選關卡', buttons.every(b => !b.disabled));
check('舊紀錄只留前兩關', Climb.summary().startsWith('2 / 24'));
for (const [n, i] of [[1, 0], [6, 1], [11, 2], [15, 2], ['P4', 0], ['P11', 2], ['B5', 3]]) {
  pick(n);
  for (let k = 0; k < 200 && !Climb.music().sounding; k++) await wait(100);
  check('第 ' + n + ' 關音樂', Climb.music().playing === i && Climb.music().sounding);
}
await tap('KeyN');
check('N 關閉音樂', !Climb.music().sounding && $$('#trailMusic').classList.contains('off') && !Sound.muted);
check('記住音樂設定', saved().music === false);
$$('#trailMusic').click(); await wait(300);
check('按鈕開啟音樂', Climb.music().sounding);
await tap('KeyM');
check('M 只關音效', Sound.muted && Climb.music().sounding);
await tap('KeyM');
pick(3); await tap('KeyX');
check('沒有劍不能攻擊', !Climb.state().attack && $$('#trailAct').classList.contains('off'));
pick(6); await tap('KeyC');
for (let k = 0; k < 40 && Climb.state().x === Climb.level().start.x; k++) await wait(50); // 第一次畫背景較慢，等畫面更新
check('C 衝刺', Climb.state().x !== Climb.level().start.x);
check('第 6 關起顯示衝刺', !$$('#trailDash').classList.contains('off'));
check('按鍵說明', [...document.querySelectorAll('#trailControls kbd')].map(k => k.textContent).join('') === '←→↑↓空ㄎㄨㄥˋ白ㄅㄞˊ鍵ㄐㄧㄢˋXCR');
pick(13); await wait(100);
const row = [...document.querySelectorAll('#trailControls > span')].map(e => e.getBoundingClientRect());
check('按鍵說明排成一行', row.length === 6 && row.every(r => r.width && Math.abs(r.top - row[0].top) < 3) && row[5].right <= innerWidth);
check('整頁不用捲動', document.documentElement.scrollHeight <= innerHeight);
await tap('Space'); check('空白鍵跳', !Climb.state().onGround);
pick(13); await tap('KeyR');
check('R 切換弓箭', Climb.state().weapon === 'bow');
key('KeyX', true); let shotSeen = false;
for (let k = 0; k < 60 && !shotSeen; k++) { await wait(20); shotSeen = Boolean(Climb.state().attack || Climb.state().arrows.length); } // 電腦忙時等畫面更新
key('KeyX', false);
check('X 射箭', shotSeen);
pick('B5'); await tap('Space');
let low = 5;
for (let k = 0; k < 400 && !Climb.state().lost; k++) { const s = Climb.state(); low = Math.min(low, s.life); key('ArrowRight', s.life > 0); await wait(100); }
key('ArrowRight', false);
check('BOSS 關血扣完就輸', Climb.state().lost && low === 1);
await wait(300); const shot = $$('#trailGame').toDataURL(); await wait(1200); const party = $$('#trailGame').toDataURL(); check('BOSS 跳舞', Climb.state().foes[0].dance); await wait(3200);
check('整關重來', !Climb.state().lost && !Climb.state().started && Climb.state().life === 5 && Climb.state().hp[0] === Climb.level().enemies[0].hp);
pick(13); await tap('Space');
await tap('Escape');
check('Esc 重來', Climb.state().t === 0);
for (const old of ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyJ', 'KeyK', 'KeyL', 'KeyZ', 'MetaLeft', 'MetaRight']) await tap(old);
check('舊按鍵與 Win 鍵不會觸發遊戲', !Climb.state().started && Climb.state().t === 0);
const b = $$('#trailTouch [data-act=dash]');
b.setPointerCapture = () => {};
b.onpointerdown({ preventDefault() {}, pointerId: 1 }); await wait(80); b.onpointerup();
check('觸控衝刺', Climb.state().dashWait > 0);
// 按鍵設定
pick(13); await tap('ArrowRight');
$$('#trailSetup').click(); await wait(100);
const stopped = Climb.state().t, cap = a => $$('#trailKeysList [data-act=' + a + '] kbd').textContent, set = async (a, code) => { $$('#trailKeysList [data-act=' + a + ']').click(); await tap(code); };
await wait(300);
check('設定時遊戲暫停', $$('#trailKeys').open && Climb.state().t === stopped);
check('設定視窗不用捲動', $$('#trailKeys').scrollHeight <= $$('#trailKeys').clientHeight + 1);
await set('jump', 'KeyZ'); check('跳改成 Z', cap('jump') === 'Z');
await set('jump', 'KeyX'); check('重複時兩個按鍵交換', cap('jump') === 'X' && cap('act') === 'Z');
await set('dash', 'KeyM'); check('聲音鍵不能用', cap('dash') === '?' && !Sound.muted);
await tap('Escape'); check('Esc 取消', cap('dash') === 'C' && $$('#trailKeys').open);
check('記住按鍵', JSON.parse(localStorage.getItem('climb-keys-v1')).jump === 'KeyX');
$$('#trailKeysDone').click(); await wait(100);
pick(13); await tap('Space'); check('改掉的空白鍵沒有作用', !Climb.state().started);
await tap('KeyX'); check('新按鍵可以跳', !Climb.state().onGround);
pick('P11'); await wait(100); await tap('ArrowUp'); check('提示跟著改', Climb.state().hint === '空中再按 X');
check('按鍵列跟著改', [...document.querySelectorAll('#trailControls kbd')].map(k => k.textContent).join('') === '←→↑↓XZCR');
$$('#trailSetup').click(); $$('#trailKeysReset').click(); check('恢復預設', cap('jump').startsWith('空') && cap('act') === 'X');
$$('#trailKeysDone').click(); await wait(100);
check('每個字都有注音：' + [...Zhuyin.missing].join(''), !Zhuyin.missing.size);
$$('#trail [data-do=home]').click(); await wait(100);
check('回主畫面停止音樂', Climb.music().playing === -1);
return { shot, views: [party] };
`;
const sound = `
const audio = ${JSON.stringify(fs.readFileSync(path.join(root, 'rush/climb/audio.js'), 'utf8'))};
// 最大聲的 0.1 秒平均音量。
const loud = (data, scale, rate) => { let top = 0; const n = rate / 10; for (let i = 0; i + n <= data.length; i += 441) { let sum = 0; for (let k = 0; k < n; k++) sum += data[i + k] ** 2; top = Math.max(top, Math.sqrt(sum / n) * scale); } return +top.toFixed(3); };
const volume = {}, rate = 44100;
for (const name of ['sword', 'bow', 'axe', 'hit', 'bosshit', 'kill', 'hurt', 'warn', 'slam', 'thrust', 'fireball', 'breath', 'meteor', 'rage', 'bossdown', 'lose', 'dive', 'sky', 'drop', 'evade', 'spin', 'burst', 'cast', 'dodge', 'ult', 'erupt', 'wave', 'burn', 'dance']) {
  let context;
  const fake = { AudioContext: function () { context = new OfflineAudioContext(1, rate * 1.5, rate); context.resume = () => {}; return context; } };
  const kit = new Function('window', audio + ';return Sound')(fake);
  kit.start(); kit.play(name);
  const data = (await context.startRendering()).getChannelData(0);
  volume[name] = loud(data, 1, rate);
  check(name + ' 沒有破音', data.every(v => Math.abs(v) < 1));
}
const maker = makeMusic();
let music = 0;
for (const i of [0, 3]) { const d = maker.render(maker.SONGS[i], 11025); let sum = 0; for (const v of d) sum += v * v; music = Math.max(music, Math.sqrt(sum / d.length) * ${fs.readFileSync(path.join(root, 'rush/climb/music.js'), 'utf8').match(/VOLUME = ([\d.]+)/)[1]}); }
volume.music = +music.toFixed(3);
for (const name in volume) if (name !== 'music') check(name + ' 比音樂清楚', volume[name] > music * 1.3);
return { volume };
`;
// 遊戲進行中的實際輸出：關掉音樂，逐一做動作並錄下送到喇叭的最大音量。
const live = `
const taps = [], connect = AudioNode.prototype.connect;
AudioNode.prototype.connect = function (to, ...rest) {
  if (to === this.context.destination) { const a = this.context.createAnalyser(); a.fftSize = 8192; connect.call(this, a); taps.push(a); }
  return connect.call(this, to, ...rest);
};
const played = [], original = Sound.play;
Sound.play = name => { played.push(name); return original(name); };
const peak = async ms => {
  const buffer = new Float32Array(8192), end = performance.now() + ms;
  let top = 0;
  while (performance.now() < end) { for (const t of taps) { t.getFloatTimeDomainData(buffer); for (const v of buffer) top = Math.max(top, Math.abs(v)); } await wait(40); }
  return +top.toFixed(3);
};
await enter(); pick('B5'); await tap('KeyN'); await wait(600);
const heard = {};
for (const [name, code] of [['jump', 'Space'], ['sword', 'KeyX']]) { key(code, true); heard[name] = await peak(400); key(code, false); await wait(600); }
played.length = 0; heard.boss = await peak(5000); heard.bossSounds = [...new Set(played)];
check('其他遊戲關掉的音效不影響小不點', !Sound.muted); check('跳躍有聲音', heard.jump > 0.02); check('揮刀有聲音', heard.sword > 0.02); check('BOSS 攻擊有聲音', heard.boss > 0.02);
return { heard, muted: Sound.muted, context: Sound.state };
`;
const play = n => `
await enter(); pick('${n}'); await tap('ArrowUp'); // 按一下開始計時
const down = new Set(), set = (code, on) => { if (on !== down.has(code)) { on ? down.add(code) : down.delete(code); key(code, on); } };
const hints = [], views = [], moments = new Set();
const snap = (name, now) => { if (now && !moments.has(name)) { moments.add(name); views.push($$('#trailGame').toDataURL()); } }; // BOSS 狂暴與寶物落下的畫面
let plan, k = 0, base = 0, held = false, next = 0;
const begin = performance.now();
while (!Climb.state().won && !Climb.state().lost && performance.now() - begin < 65000) {
  const s = Climb.state(), L = Climb.level(), tick = Math.round(s.t * 120);
  if (tick >= next) {
    const c = Bot.choose(s, L, { plan, k: tick - base, held });
    if (c.k === 0) { plan = c.plan; base = tick; }
    next = tick + 12;
  }
  const a = Bot.intent(s, L, plan, tick - base), air = tick - base - plan.jumpAt;
  set('ArrowLeft', a.dx < 0); set('ArrowRight', a.dx > 0); set('ArrowUp', a.dy < 0); set('ArrowDown', a.dy > 0); set('Space', a.hold);
  set('KeyC', air >= plan.dash && air < plan.dash + 6); // 畫面每幀才判斷一次，容許幾個刻度的誤差
  set('KeyX', Boolean(a.act) && !down.has('KeyX')); set('KeyR', Boolean(a.swap) && !down.has('KeyR'));
  held = a.hold;
  await new Promise(requestAnimationFrame);
  if (L.practice) { snap('early', s.t > 1.5); snap('later', s.t > 5); snap('wall', s.shots.some(o => o.tall && Math.abs(o.x - s.x) < 160)); }
  if (L.arena) { { const f = s.foes[L.boss]; snap('dive', f.act === 'dive' && f.t > 1.5); snap('ult', f.act === 'ult' && f.t > 4.9); snap('burst', f.act === 'ult' && (Core.blaze(s, L) || {}).on); snap('tall', s.shots.some(o => o.tall && Math.abs(o.x - s.x) < 160)); snap('sky', f.act === 'sky' && f.t > 2.2); }
    snap('rage', Core.raging(s, L, L.boss) && s.foes[L.boss].act); snap('prize', s.over > 1.2); snap('hurt', !L.practice && s.life < 5 && s.safe > 0.6); }
  if (s.hint && !hints.includes(s.hint)) { hints.push(s.hint); await new Promise(requestAnimationFrame); views.push($$('#trailGame').toDataURL()); }
}
const s = Climb.state();
check('通關', s.won); check('武器提示：' + hints, hints.join() === ({ 3: '按 X 攻擊小怪', 7: '站遠一點射箭,按 R 換武器', 12: '用戰斧打破牆壁,用戰斧打破盾牌', P4: '按 X 攻擊', P6: '按 C 衝過去', P6b: '按 C 衝過去', P8: '跳起來，再按 C', P11: '空中再按空白鍵', P11b: '空中再按空白鍵' }['${n}'] || '')); await wait(700);
check('每個字都有注音：' + [...Zhuyin.missing].join(''), !Zhuyin.missing.size);
return { life: s.life, time: +s.t.toFixed(2), deaths: s.deaths, owned: s.owned, views, shot: $$('#trailGame').toDataURL() };
`;

for (const job of jobs) {
  const temp = path.join(os.tmpdir(), 'pixel-rush-qa', 'browser-' + job), page = path.join(temp, 'page.html');
  fs.mkdirSync(temp, { recursive: true });
  let browser, timer;
  const finish = (ok, text) => {
    clearTimeout(timer);
    console.log((ok ? '通過 ' : '失敗 ') + job + ' ' + text);
    if (!ok) process.exitCode = 1;
    browser.kill();
    server.close();
  };
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', d => body += d).on('end', () => {
      res.end();
      if (req.method !== 'POST') return;
      const r = JSON.parse(body);
      (r.views || []).forEach((v, i) => fs.writeFileSync(path.join(temp, `hint-${i}.png`), Buffer.from(v.split(',')[1], 'base64')));
      delete r.views;
      if (r.shot) {
        const png = path.join(temp, 'win.png');
        fs.writeFileSync(png, Buffer.from(r.shot.split(',')[1], 'base64'));
        r.shot = png;
      }
      finish(!r.errors.length, JSON.stringify(r));
    });
  }).listen(0, '127.0.0.1', () => {
    const old = JSON.stringify(JSON.stringify({ best: [13, 14, 15, 16] }));
    const setup = `<script>const errors = []; addEventListener('error', e => errors.push(e.message)); localStorage.clear(); localStorage.setItem('pixel-rush-survival-v2', JSON.stringify({ mute: true, records: {} })); localStorage.setItem('climb-game-v2', ${old});</script>`;
    const bot = fs.readFileSync(path.join(__dirname, 'climb-bot.js'), 'utf8');
    const test = `<script>${bot}</script><script>${common}
(async () => {
  let r = {};
  try { r = await (async () => { ${job === 'ui' ? ui : job === 'live' ? live : job === 'sound' ? sound : (job.includes('-') ? `Core.medal = () => '${job.split('-')[1]}';` : '') + play(job.split('-')[0])} })(); } catch (e) { errors.push(e.stack); }
  fetch('http://127.0.0.1:${server.address().port}', { method: 'POST', mode: 'no-cors', body: JSON.stringify({ ...r, errors }) });
})();</script>`;
    fs.writeFileSync(page, fs.readFileSync(path.join(root, 'PIXEL RUSH.html'), 'utf8')
      .replace('<body>', () => '<body>' + setup).replace('</body></html>', () => test + '</body></html>'));
    browser = spawn(chrome, ['--headless=new', '--disable-gpu', '--mute-audio', '--no-first-run', '--autoplay-policy=no-user-gesture-required',
      '--user-data-dir=' + path.join(temp, 'profile'), '--window-size=1280,800', pathToFileURL(page).href], { stdio: 'ignore', cwd: temp });
    timer = setTimeout(() => finish(false, '逾時'), 80000);
  });
}
