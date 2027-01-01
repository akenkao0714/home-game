// 「殭屍來了！」真實瀏覽器測試：在 Chrome 或 Edge 開啟離線檔，用真正的鍵盤事件操作。先打包，再於版本庫根目錄執行：
//   node qa/zombie-browser.cjs ui         介面、按鍵、大招、暫停、過關、失敗、設定與存檔
//   node qa/zombie-browser.cjs 1 5 10     機器人用鍵盤即時玩完指定關卡，各開一個瀏覽器同時進行
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process'), { pathToFileURL } = require('url');
const root = path.resolve(__dirname, '..'), jobs = process.argv.slice(2), out = path.join(__dirname, 'screens'), wait = ms => new Promise(r => setTimeout(r, ms));
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const bot = fs.readFileSync(path.join(__dirname, 'zombie-bot.js'), 'utf8').replace(/^const C = .*$/m, 'const C = ZombieCore;').replace('module.exports = make;', 'return make;');
fs.mkdirSync(out, { recursive: true });
async function browse(name, run) {
  const dir = path.join(os.tmpdir(), 'pixel-rush-qa', 'zombie-' + name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const child = spawn(chrome, ['--headless=new', '--no-first-run', '--remote-debugging-port=0', '--use-angle=d3d11', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--user-data-dir=' + dir, '--window-size=1366,768', 'about:blank'], { stdio: 'ignore' }), errors = [];
  try {
    let port; for (let i = 0; i < 100 && !port; i++) { await wait(100); try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { /* 還沒開好 */ } }
    const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(p => p.type === 'page'), ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
    let id = 0; const calls = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { calls.get(m.id)(m); calls.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' ')); };
    const send = (method, params = {}) => new Promise(r => { calls.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    const t = {
      js: async code => { const r = await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw Error(name + ' ' + (r.result.exceptionDetails.exception?.description || code)); return r.result.result.value; },
      key: (code, down) => send('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key: code === 'Space' ? ' ' : code.replace('Key', '').toLowerCase(), windowsVirtualKeyCode: { Space: 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Escape: 27 }[code] || code.charCodeAt(3) }),
      tap: async code => { await t.key(code, 1); await wait(70); await t.key(code, 0); await wait(70); },
      shot: async n => fs.writeFileSync(path.join(out, 'zombie-ui-' + n + '.png'), Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64')),
      size: (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }),
      check: (text, ok) => { if (!ok) errors.push('檢查失敗：' + text); }
    };
    await send('Runtime.enable'); await send('Page.enable'); await t.size(1366, 768); await send('Page.navigate', { url: pathToFileURL(path.join(root, 'PIXEL RUSH.html')).href });
    for (let i = 0; i < 100; i++) { await wait(100); if (await t.js('document.readyState==="complete"&&typeof Zombie!=="undefined"').catch(() => 0)) break; }
    await run(t);
  } catch (e) { errors.push(e.stack); } finally { child.kill(); }
  if (errors.length) { process.exitCode = 1; console.log(name, '失敗\n ' + [...new Set(errors)].slice(0, 12).join('\n ')); } else console.log(name, '通過');
}
const enter = async t => { await t.js(`document.querySelector('[data-do=select][data-i="4"]').click()`); await wait(200); };
const S = 'Zombie.state', text = (t, q) => t.js(`document.querySelector('${q}').innerText`);
async function ui(t) {
  t.check('首頁有五款遊戲', await t.js('document.querySelectorAll(".cart").length') === 5); await t.shot('home');
  t.check('首頁沒有捲軸', await t.js('document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight+1'));
  await enter(t); await t.shot('select'); await t.js(`document.querySelector('#modal [data-do=start]').click()`); await wait(700);
  t.check('進入第 1 關', await t.js('Zombie.mode==="play"&&Zombie.state.level===1')); t.check('畫面沒有超出視窗', await t.js('document.documentElement.scrollHeight<=innerHeight+1')); await t.shot('start');
  await t.key('ArrowRight', 1); await wait(500); await t.key('ArrowRight', 0); t.check('方向鍵移動', await t.js(S + '.p.x>1.5'));
  await t.key('Space', 1); await wait(4500); await t.shot('fire'); t.check('按住空白鍵打倒殭屍', await t.js(S + '.kills>4')); await t.key('Space', 0);
  await t.js(S + '.energy=ZombieCore.ULT_NEED'); await t.tap('KeyX'); await wait(900); t.check('X 放大招', await t.js(`!!${S}.ult&&${S}.energy<40`)); await t.shot('ult');
  await t.tap('Escape'); t.check('Esc 暫停', await t.js('Zombie.mode==="pause"')); const at = await t.js(S + '.t'); await wait(300); t.check('暫停時時間不動', await t.js(S + '.t') === at); await t.shot('pause'); await t.tap('Escape'); t.check('再按繼續', await t.js('Zombie.mode==="play"'));
  // 空投：直接把時間撥到投下前，再走過去
  await t.js(`${S}.t=19.9;${S}.queue=[];${S}.zs=[];${S}.queue.push({t:200,kind:'walker',x:0,z:-30})`); for (let i = 0; i < 60 && !(await t.js(`!!${S}.drop?.landed`)); i++) await wait(100); t.check('空投落地', await t.js(`!!${S}.drop&&${S}.drop.landed`));
  await t.js(`${S}.p.x=${S}.drop.x;${S}.p.z=${S}.drop.z+1.2`); await wait(1500); t.check('光圈累積時間', await t.js(`${S}.drop.hold>1`)); await t.shot('drop'); await wait(2400); t.check('開箱二選一', await t.js(`${S}.choice?.list.map(o=>o.what).join()`) === 'gun,tower'); await t.shot('choice');
  await t.js(`{const o=${S}.choice.list[0];${S}.p.x=o.x;${S}.p.z=o.z}`); await wait(500); t.check('槍升級', await t.js(S + '.gun') === 1);
  await t.js(`${S}.queue=[];${S}.zs=[]`); await wait(3200); t.check('過關', await t.js('Zombie.mode') === 'won'); t.check('金牌稱讚', (await text(t, '#zOver')).includes('高手')); await t.shot('won'); await wait(600);
  await t.tap('Space'); await wait(300); t.check('空白鍵進下一關並保留武器', await t.js(`${S}.level===2&&${S}.gun===1&&${S}.twr===0`));
  await t.js(`${S}.over=.001;${S}.won=false`); await wait(3000); t.check('失敗畫面', (await text(t, '#zOver')).includes('再試一次')); await t.shot('lost'); await t.tap('Space'); await wait(300); t.check('重打同一關、等級保留', await t.js(`Zombie.mode==="play"&&${S}.level===2&&${S}.gun===1`));
  await t.js(`document.querySelector('#zSetup').click()`); await wait(200); t.check('設定時暫停', await t.js('Zombie.mode') === 'pause'); await t.js(`document.querySelector('[data-key=ult]').click()`); await t.tap('KeyZ'); t.check('改成 Z', (await text(t, '[data-key=ult] kbd')) === 'Z'); await t.shot('keys');
  await t.js(`document.querySelector('[data-key=fire]').click()`); await t.tap('KeyZ'); t.check('重複時交換', (await text(t, '[data-key=ult] kbd')) === '空白鍵'); await t.js(`document.querySelector('[data-key=fire]').click()`); await t.tap('KeyM'); t.check('保留鍵不能用', (await text(t, '#zKeysNote')).includes('不能用')); await t.js(`document.querySelector('#zKeysReset').click();document.querySelector('#zKeysDone').click()`); await wait(200); t.check('恢復預設並繼續', await t.js('Zombie.mode==="play"&&document.querySelector("#zControls").innerText.includes("空白鍵")'));
  await t.js(`document.querySelector('[data-level="10"]').click()`); await wait(400); t.check('任選第 10 關給滿級裝備', await t.js(`${S}.level===10&&${S}.gun===5&&${S}.twr===4`)); t.check('BOSS 音樂', await t.js('ZombieSound.song') === 'boss'); await wait(3200); await t.shot('king');
  t.check('音效開著', !(await t.js('ZombieSound.muted'))); await t.js(`document.querySelector('#zombie .audio').click()`); t.check('音效可關', await t.js('ZombieSound.muted')); await t.size(1920, 1080); await wait(300); await t.shot('1080');
  await t.js(`document.querySelector('#zombie [data-do=home]').click()`); await wait(200); t.check('回首頁', await t.js(`Zombie.mode==="off"&&!document.querySelector('#home').hidden&&document.querySelector('#zombie').hidden&&!ZombieSound.song`)); t.check('戰績', (await t.js('Zombie.summary()')).startsWith('1 / 10'));
  await t.js(`document.querySelector('[data-do=select][data-i="3"]').click();document.querySelector('#modal [data-do=start]').click()`); await wait(300); t.check('小不點仍可開啟', await t.js(`!document.querySelector('#trail').hidden`));
}
const play = n => async t => {
  await enter(t); await t.js(`document.querySelector('#modal [data-do=start]').click()`); await wait(200);
  await t.js(`{const go=(()=>{${bot}})()('good');const keys={left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',fire:'Space',ult:'KeyX'},on={};const set=(a,v)=>{if(!!on[a]===!!v)return;on[a]=v;dispatchEvent(new KeyboardEvent(v?'keydown':'keyup',{code:keys[a],bubbles:true}))};
    Zombie.begin(${n});window.log={frames:0,slow:0,worst:0};let last=performance.now();const loop=t=>{const d=t-last;last=t;log.frames++;if(d>40)log.slow++;log.worst=Math.max(log.worst,d);if(Zombie.mode==='play'){const i=go(Zombie.state);set('left',i.x<0);set('right',i.x>0);set('up',i.z<0);set('down',i.z>0);set('fire',i.fire);set('ult',i.ult)}requestAnimationFrame(loop)};requestAnimationFrame(loop)}`);
  const begun = Date.now(); let mode = 'play', shot = 0; while (mode === 'play' && Date.now() - begun < 170000) { await wait(1000); mode = await t.js('Zombie.mode'); if (++shot === 30) await t.shot('play' + n); }
  const r = await t.js(`({...log,t:${S}.t,hp:${S}.tower.hp,kills:${S}.kills,q:Zombie.view.quality})`); t.check(`第 ${n} 關結果 ${mode}`, mode === 'won'); await t.shot('end' + n);
  console.log(`第 ${n} 關 ${mode} 遊戲 ${r.t.toFixed(0)}s 實際 ${((Date.now() - begun) / 1000).toFixed(0)}s 塔 ${r.hp.toFixed(0)} 打倒 ${r.kills} 平均 ${(r.frames / (Date.now() - begun) * 1000).toFixed(0)}fps 慢格 ${r.slow}/${r.frames} 畫質 ${r.q}`);
};
Promise.all(jobs.map(j => browse(j, j === 'ui' ? ui : play(+j)))).then(() => process.exit());
