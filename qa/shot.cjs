// Real screenshots of one game, played by its bot in headless Chrome. Run from the repo root:
//   node qa/shot.cjs <flight|spin|swarm> <level> <outDir> <seconds,seconds,...> ["extra js, run once before play"]
// Prints one PNG path per moment. Loads only that game's files, so other unfinished games cannot break it.
const fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process'),{pathToFileURL}=require('url');
const [game,level,out,times,extra='']=process.argv.slice(2),root=path.resolve(__dirname,'..');
const files={flight:['flyers','flight'],spin:['spin'],swarm:['swarm']}[game];
const chrome=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f=>fs.existsSync(f));
const url=f=>pathToFileURL(path.join(root,f)).href;
fs.mkdirSync(out,{recursive:true});
for(const at of times.split(',').map(Number)){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'rush-shot-')),page=path.join(temp,'page.html');
 const png=path.resolve(out,game+'-L'+level+'-'+at+'s.png');
 fs.writeFileSync(page,`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#000}canvas{display:block}</style>
<img hidden id="rooms" src="${url('rush/rooms.png')}"><img hidden id="valley" src="${url('rush/valley.png')}">
<canvas id="game" width="960" height="540"></canvas><script>let mute=true;const module={};const require=()=>Object.assign(()=>{},{equal(){}});</script>
${['art','scenery',...files].map(f=>`<script src="${url('rush/'+f+'.js')}"></script>`).join('\n')}
<script>{${fs.readFileSync(path.join(root,'qa/play/'+game+'.js'),'utf8')}}</script>
<script>onload=()=>{try{
 const g=${game}(${+level},1),bot=module.exports.player(g,{level:${+level},play:true,style:0});
 ${extra}
 for(let f=0;f<${Math.round(at*60)};f++){tickFx(1/60);bot.before(f);if(g.step(1/60,bot.data)){document.title='ended';break}}
 paint(g,0);
}catch(e){document.body.innerHTML='<pre style="color:#fff;font-size:18px">'+e.stack+'</pre>'}}</script>`);
 spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--hide-scrollbars','--allow-file-access-from-files','--user-data-dir='+path.join(temp,'profile'),
  '--window-size=960,540','--timeout=20000','--screenshot='+png,pathToFileURL(page).href],{stdio:'ignore',cwd:temp})
  .on('exit',()=>{console.log(fs.existsSync(png)?png:'FAILED '+png);try{fs.rmSync(temp,{recursive:true,force:true})}catch{}});
}
