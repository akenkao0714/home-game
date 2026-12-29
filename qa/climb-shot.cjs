// 小不點截圖：機器人玩到指定秒數的真實畫面。在版本庫根目錄執行：
//   node qa/climb-shot.cjs <輸出資料夾> <關卡:秒數[:武器]> [...]
// 每個時間點輸出一張 PNG。需要 Chrome 或 Edge。暫存檔固定放在系統暫存區的 pixel-rush-qa，每次覆寫。
const fs=require('fs'),os=require('os'),path=require('path'),{execFile}=require('child_process'),{pathToFileURL}=require('url');
const Core=require('../rush/climb/core.js'),LEVELS=require('../rush/climb/levels.js'),Bot=require('./climb-bot.js');
const [out,...shots]=process.argv.slice(2),root=path.resolve(__dirname,'..');
const chrome=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f=>fs.existsSync(f));
const files=['core','levels','art','scenes1','scenes2','scenes3','scenes4','hero','actors'];
fs.mkdirSync(out,{recursive:true});
for(const shot of shots){
 const [number,time,tool]=shot.split(':'),at=Number(time),n=LEVELS.findIndex(l=>(l.arena?'B':'')+l.no===number),L=Core.build(LEVELS[n],n),s=Core.create(L);
 let plan,k=0,held=false;
 for(let i=0;!s.won&&s.t<at;i++){
  if(i%12===0){const c=Bot.choose(s,L,{plan,k,held});plan=c.plan;k=c.k}
  const a=Bot.intent(s,L,plan,k++);
  Core.tick(s,L,{dx:a.dx,dy:a.dy,hold:a.hold,jump:a.hold&&!held,dash:a.dash,act:a.act,swap:a.swap});
  held=a.hold;s.events.length=0;
 }
 if(tool)s.weapon=tool;
 const temp=path.join(os.tmpdir(),'pixel-rush-qa',`shot-${number}-${at}${tool||''}`),page=path.join(temp,'page.html'),png=path.resolve(out,`climb-L${number}-${at}s${tool||''}.png`);
 fs.mkdirSync(temp,{recursive:true});
 fs.writeFileSync(page,`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#000}canvas{display:block}</style><canvas id="g" width="960" height="540"></canvas>
${files.map(f=>`<script src="${pathToFileURL(path.join(root,'rush/climb/'+f+'.js')).href}"></script>`).join('\n')}
<script>onload=()=>{try{const L=Core.build(LEVELS[${n}],${n}),s=${JSON.stringify(s)},c=document.getElementById('g').getContext('2d');
c.drawImage(Px.scenery(L),0,0);Actors.draw(c,s,L,s.t)}catch(e){document.body.innerHTML='<pre style="color:#fff">'+e.stack+'</pre>'}}</script>`);
 execFile(chrome,['--headless=new','--disable-gpu','--no-first-run','--hide-scrollbars','--allow-file-access-from-files','--user-data-dir='+path.join(temp,'profile'),
  '--window-size=960,540','--timeout=15000','--screenshot='+png,pathToFileURL(page).href],{cwd:temp},()=>{
  console.log(fs.existsSync(png)?png:'FAILED '+png);
 });
}
