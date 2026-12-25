// Run from the repo root. Plays the real game loops with a simulated player and no display.
//   node rush/test.js                     all games, in parallel
//   node rush/test.js flight|spin|swarm   one game; loads only that game's files
const fs=require('fs'),assert=require('assert'),{spawn}=require('child_process');
// Source files each game needs besides art.js and scenery.js. The bots live in qa/play/<game>.js.
const games={flight:['flyers','flight'],spin:['spin'],swarm:['swarm']};
const only=require.main===module?process.argv[2]:null;
if(!only){
 for(const name of Object.keys(games))spawn(process.execPath,[__filename,name],{stdio:'inherit'})
  .on('exit',code=>{if(code!==0){console.error(name+' simulation FAILED');process.exitCode=1}});
}else{
 assert(games[only],'unknown game '+only);
 const ctx=new Proxy({},{get:(obj,key)=>obj[key]||(()=>ctx)});
 const canvas={getContext:()=>ctx},doc={querySelector:()=>canvas,createElement:()=>canvas};
 let random=704;
 const math=Object.create(Math);
 math.random=()=>{random=random*16807%2147483647;return random/2147483647};
 const code=['art','scenery',...games[only]].map(n=>fs.readFileSync('rush/'+n+'.js','utf8')).join('\n');
 const {make,tickFx,paint}=Function('document','Math',code+'\nreturn {make:'+only+',tickFx,paint}')(doc,math);
 const bot=require('../qa/play/'+only+'.js');
 // A bot exports attempts and player(g,{level,play,style}), which returns {data,before(frame),after(result)}.
 function run(level,play,style){
  const g=make(level,1);
  assert.equal(g.boss,level%5===0);
  const player=bot.player(g,{level,play,style});
  for(let frame=0;frame<60*200;frame++){
   tickFx(1/60);player.before(frame);
   if(frame%300===0&&play)paint(g,0);
   const result=g.step(1/60,player.data);
   player.after?.(result);
   if(result){assert(Number.isFinite(result.score));return result.won}
  }
  throw Error('timeout '+[only,level,play]);
 }
 const wins=[],losses=[],fails=[],begun=Date.now();
 for(let level=1;level<=20;level++)for(let round=0;round<3;round++){
  let won=false;
  for(let style=0;style<bot.attempts&&!won;style++)won=run(level,true,style);
  (won?wins:fails).push([level,round,'win']);
  (run(level,false,0)?fails:losses).push([level,round,'loss']);
 }
 console.log(only,{wins:wins.length,losses:losses.length,fails,seconds:(Date.now()-begun)/1000,...bot.summary?.()});
 assert.strictEqual(fails.length,0);
 bot.finish?.();
}
