// Run with node rush/test.js. Attach observation hooks only to the in-memory simulation.
const fs=require('fs'),assert=require('assert');
const ctx=new Proxy({},{get:(obj,key)=>obj[key]||(()=>ctx)});
const canvas={getContext:()=>ctx},doc={querySelector:()=>canvas,createElement:()=>canvas};
let random=704;
const math=Object.create(Math);
math.random=()=>{random=random*16807%2147483647;return random/2147483647};
const code=['art','flight','spin','swarm'].map(n=>{
 let src=fs.readFileSync('rush/'+n+'.js','utf8');
 if(n==='flight')src=src.replace('g.draw=()=>','g.read=()=>({ship,gates,shots});g.draw=()=>');
 if(n==='swarm')src=src.replace('g.draw=()=>','g.read=()=>({player,drops,bugs,queen,buff});g.draw=()=>');
 return src;
}).join('\n');
const {makers,tickFx,paint}=Function('document','Math',code+'\nreturn {makers:[flight,spin,swarm],tickFx,paint}')(doc,math);
let victories=[0,0,0],defeats=[0,0,0],fails=[],buffs=new Set(),bossCount=0;
function run(id,l,d,play,style=0){
 const g=makers[id](l,d),data={keys:new Set(),aim:{x:240,y:120},fire:false,stick:null};
 assert.equal(g.boss,l%5===0);
 if(id===1)g.press('Space',data);
 for(let frame=0;frame<60*100;frame++){
  tickFx(1/60);
  if(id===1&&frame===Math.round(60/(1.06+.26*g.rank+.1*d)))g.release('Space');
  if(play){
   if(g.energy>=100)g.press('KeyE',data);
   if(id===1&&g.mode()==='clash'&&frame%7===0)g.press('Space',data);
   if(id===0){
    const {ship,gates,shots}=g.read();
    let gate=gates[0];
    if(gate){
     const targetX=gate.cx,targetY=gate.cy;
     data.stick={x:Math.sign(targetX-ship.x),y:Math.sign(targetY-ship.y)};
     if(Math.abs(targetX-ship.x)<4)data.stick.x=0;
     if(Math.abs(targetY-ship.y)<4)data.stick.y=0;
    }
    if(g.boss)data.fire=true;
    if(shots.some(a=>a.max-a.t<.13&&!a.hit))g.press('ShiftLeft',data);
    if(style===1&&g.dashTime>0){
     const threat=shots.find(a=>!a.hit&&a.max-a.t<.44);
     if(threat){
      const ax=ship.x-threat.x,ay=ship.y-threat.y;
      if(shots.some(a=>a.line===1)&&Math.abs(ax)<36)data.stick.x=threat.x<240?1:-1;
      if(Math.abs(ay)<52)data.stick.y=threat.y<140?1:-1;
     }
    }
   }
   if(id===2){
    const {player,bugs,drops,queen,buff}=g.read();
    buff.forEach((t,i)=>{if(t>0)buffs.add(i)});
    const crate=drops[0];
    if(crate)data.stick={x:(crate.x-player.x)/12,y:(crate.y-player.y)/12};
    else data.stick={x:Math.sin(g.time*1.7+style),y:Math.cos(g.time*1.7+style)};
    const dir=a=>Math.hypot(a.x-player.x,a.y-player.y);
    const nearest=bugs.slice().sort((a,b)=>dir(a)-dir(b))[0];
    if(nearest){
     data.fire=true;data.aim=g.boss&&dir(nearest)>(style===0?20:55)?queen:nearest;
     if(dir(nearest)<19)g.press('ShiftLeft',data);
    }
   }
  }
  if(frame%300===0&&play)paint(g,0);
  const result=g.step(1/60,data);
  if(result){assert(Number.isFinite(result.score));return result.won}
 }
 throw Error('timeout '+[id,l,d,play]);
}
for(let id=0;id<3;id++)for(let l=1;l<=20;l++)for(let d=0;d<3;d++){
 if(l%5===0)bossCount++;
 if(run(id,l,d,true)||run(id,l,d,true,1))victories[id]++;else fails.push([id,l,d,'win']);
 if(!run(id,l,d,false))defeats[id]++;else fails.push([id,l,d,'loss']);
}
console.log({victories,defeats,bossCount,buffs,fails});
assert.strictEqual(buffs.size,3);
assert.strictEqual(fails.length,0);
