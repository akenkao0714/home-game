// 「殭屍來了！」截圖：機器人玩到指定秒數的真實畫面。在版本庫根目錄執行：
//   node qa/zombie-shot.cjs <輸出資料夾> <關卡:秒數[:槍:塔[:ult]]> [...]
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process'), { pathToFileURL } = require('url');
const [out, ...shots] = process.argv.slice(2), root = path.resolve(__dirname, '..'), dir = path.join(os.tmpdir(), 'pixel-rush-qa', 'zombie-shot');
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(dir, { recursive: true });
const url = f => pathToFileURL(path.join(root, f)).href, bot = fs.readFileSync(path.join(__dirname, 'zombie-bot.js'), 'utf8').replace(/^const C = .*$/m, 'const C = ZombieCore;').replace('module.exports = make;', 'return make;');
function one(shot) {
  const [level, at, gun, tower, ult] = shot.split(':'), name = 'zombie-' + shot.replace(/:/g, '-'), page = path.join(dir, name + '.html'), png = path.resolve(out, name + '.png');
  fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#000}canvas{display:block}pre{color:#fff}</style><canvas id="g" width="1280" height="720"></canvas>
<script src="${url('rush/zombie/three.js')}"></script><script src="${url('rush/zombie/core.js')}"></script><script src="${url('rush/zombie/view.js')}"></script>
<script>onerror=(m,f,l)=>{document.body.innerHTML='<pre>'+m+' '+l+'</pre>';console.error('PAGE '+m+' '+l)};
const make=(()=>{${bot}})();let seed=77;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const load=${gun ? `{gun:${gun},tower:${tower}}` : `ZombieCore.expected(${level})`},s=ZombieCore.create(${level},load,rnd),go=make('good'),v=ZombieView.make(document.getElementById('g'));v.reset(${level});
let started=${ult ? 'false' : 'true'};while(s.t<${at}&&!s.done){if(!started&&s.t>${at}-1.5){started=true;s.energy=ZombieCore.ULT_NEED}const i=go(s);if(started&&${!!ult})i.ult=true;ZombieCore.tick(s,i);if(s.t>${at}-3){for(const e of s.events)v.event(e,s);s.events.length=0;if(s.t<${at}-.1){v.quiet=1;v.draw(s,1/60,s.t)}else v.draw(s,1/60,s.t)}else s.events.length=0}
const t0=performance.now();v.draw(s,1/60,s.t);console.log('SHOT zs='+s.zs.length+' calls='+v.renderer.info.render.calls+' js='+(performance.now()-t0).toFixed(1)+'ms');</script>`);
  return new Promise(done => { const p = spawn(chrome, ['--headless=new', '--no-first-run', '--hide-scrollbars', '--use-angle=' + (process.env.GL || 'd3d11'), '--enable-unsafe-swiftshader', '--allow-file-access-from-files', '--enable-logging=stderr', '--user-data-dir=' + path.join(dir, 'p-' + name), '--window-size=1280,720', '--timeout=45000', '--virtual-time-budget=3000', '--screenshot=' + png, pathToFileURL(page).href]); let log = ''; p.stderr.on('data', d => log += d); const kill = setTimeout(() => p.kill(), 60000); p.on('exit', () => { clearTimeout(kill); console.log(name, (log.match(/(SHOT|PAGE|Uncaught|THREE)[^"]*/g) || ['?']).slice(0, 4).join(' | ')); done(); }); });
}
(async () => { const q = [...shots]; await Promise.all([0, 1, 2].map(async () => { while (q.length) await one(q.shift()); })); })();
