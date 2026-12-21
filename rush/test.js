// Run from the repo root. Exercise the real game loops with a simulated player and no display.
const fs=require('fs'),assert=require('assert');
const ctx=new Proxy({},{get:(obj,key)=>obj[key]||(()=>ctx)});
const canvas={getContext:()=>ctx},doc={querySelector:()=>canvas,createElement:()=>canvas};
let random=704;
const math=Object.create(Math);
math.random=()=>{random=random*16807%2147483647;return random/2147483647};
const code=['art','scenery','flight','spin','swarm'].map(n=>{
 return fs.readFileSync('rush/'+n+'.js','utf8');
}).join('\n');
const {makers,tickFx,paint}=Function('document','Math',code+'\nreturn {makers:[flight,spin,swarm],tickFx,paint}')(doc,math);
let victories=[0,0,0],defeats=[0,0,0],fails=[],weaponsSeen=new Set(),bossCount=0;
let times=[],arrivals=0;
function run(id,l,d,play,style=0){
 const g=makers[id](l,d),data={keys:new Set(),aim:{x:240,y:120},fire:false,stick:null};
 assert.equal(g.boss,l%5===0);
 if(id===1)g.press('Space',data);
 let arrival=0;
 for(let frame=0;frame<60*160;frame++){
  tickFx(1/60);
  if(id===1&&frame===Math.round(60/(1.06+.26*g.rank+.1*d)))g.release('Space');
  if(play){
   // In a boss fight, save the stomp until the queen is inside its circle.
   if(g.energy>=100&&!(id===2&&g.read().bossActive))g.press('KeyE',data);
   if(id===1&&g.mode()==='clash'&&frame%7===0)g.press('Space',data);
   if(id===0){
    if(frame%5===0){
     const {ship,obstacles}=g.read();
     const batch=obstacles.filter(o=>o.eta<obstacles[0].eta+.05);
     const points=[64,152,240,328,416].flatMap(x=>[65,130,204].map(y=>({x,y})));
     const safe=points.filter(q=>batch.every(o=>Math.hypot((o.x-q.x)/o.rx,(o.y-q.y)/o.ry)>1.35));
     const distance=q=>Math.hypot(ship.x-q.x,ship.y-q.y);
     if(batch.length&&safe.length)data.aim=safe.sort((a,b)=>distance(a)-distance(b))[0];
    }
   }
   if(id===2){
    const {player,bugs,drops,queen,weapon,bossActive,slam,slamRadius}=g.read();
    weaponsSeen.add(weapon);
    const crate=drops.find(item=>!item.alt&&!(g.boss&&[1,4].includes(item.kind)));
    if(crate)data.stick={x:(crate.x-player.x)/12,y:(crate.y-player.y)/12};
    else data.stick={x:Math.sin(g.time*1.7+style),y:Math.cos(g.time*1.7+style)};
    if(bossActive){
     // Short-range weapons need to close in on the queen; a full meter is saved for a stomp next to her.
     const d=Math.hypot(queen.x-player.x,queen.y-player.y),toQueen={x:(queen.x-player.x)/d,y:(queen.y-player.y)/d};
     if(g.energy>=100&&d<110)g.press('KeyE',data);
     else if(!slam&&(g.energy>=100||[1,4].includes(weapon)&&d>75))data.stick=toQueen;
    }
    // Step out of the boss's red circle once it starts glowing.
    if(slam){const d=Math.hypot(player.x-queen.x,player.y-queen.y)||1;if(d<slamRadius+24)data.stick={x:(player.x-queen.x)/d*2,y:(player.y-queen.y)/d*2}}
    const dir=a=>Math.hypot(a.x-player.x,a.y-player.y);
    const nearest=bugs.slice().sort((a,b)=>dir(a)-dir(b))[0];
    if(nearest){
     data.fire=true;data.aim=bossActive&&dir(nearest)>(style===0?20:55)?queen:nearest;
     if(dir(nearest)<19)g.press('ShiftLeft',data);
     // Roll through boss bullets that are about to hit.
     if(bossActive&&g.read().hazards.some(z=>z.vx!==undefined&&dir(z)<22&&(player.x-z.x)*z.vx+(player.y-z.y)*z.vy>0))g.press('ShiftLeft',data);
    }
   }
  }
  if(frame%300===0&&play)paint(g,0);
  const result=g.step(1/60,data);
  if(id===2){
   const s=g.read();
   if(s.bossActive&&!arrival){arrival=g.time;assert(Math.abs(arrival-60)<.001)}
   if(g.boss&&!s.bossActive)assert(!s.bugs.includes(s.queen));
   if(result?.won){
    assert(g.time>=60&&s.finalWave);
    if(g.boss){assert(s.queen.hp<=0&&arrival);arrivals++}
    else {assert.equal(s.bugs.length,0);assert.equal(s.kills,s.spawnNo);assert(g.time>=59+l)}
    times.push(g.time);
   }
  }
  if(result){assert(Number.isFinite(result.score));return result.won}
 }
 throw Error('timeout '+[id,l,d,play]);
}
for(let id=0;id<3;id++)for(let l=1;l<=20;l++)for(let d=0;d<3;d++){
 if(l%5===0)bossCount++;
 // The swarm bot is crude and the late extreme bosses are meant to be hard, so it gets up to five movement patterns.
 if(run(id,l,d,true)||run(id,l,d,true,1)||id===2&&[2,3,4].some(style=>run(id,l,d,true,style)))victories[id]++;else fails.push([id,l,d,'win']);
 if(!run(id,l,d,false))defeats[id]++;else fails.push([id,l,d,'loss']);
}
console.log({arrivals,shotRange:[Math.min(...times),Math.max(...times)],victories,defeats,bossCount,weaponsSeen,fails});
assert(weaponsSeen.size>=5,'weapons picked up: '+[...weaponsSeen]);
assert.strictEqual(fails.length,0);
assert.equal(arrivals,12);
