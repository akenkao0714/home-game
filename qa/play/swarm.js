// Simulated gunner. The bot is crude, so every stage gets several movement patterns.
const assert=require('assert');
const weaponsSeen=new Set(),times=[];let arrivals=0;
module.exports={attempts:8,player(g,{level,play,style}){
 const data={keys:new Set(),aim:{x:240,y:120},fire:false,stick:null};
 let arrival=0;
 return {data,before(){
  if(!play)return;
  const {player,bugs,drops,queen,weapon,bossActive,slam,slamRadius,stompRadius}=g.read();
  // A stomp is rare: spend it on a crowd, and keep the last one for the queen once she is close.
  const crowd=bugs.filter(b=>Math.hypot(b.x-player.x,(b.y-player.y)*1.4)<stompRadius).length;
  if(g.energy>=100&&!bossActive&&!(g.boss&&g.time>48)&&crowd>=2)g.press('KeyE',data);
  weaponsSeen.add(weapon);
  const crate=drops.find(item=>!item.alt&&!(g.boss&&[1,4].includes(item.kind)));
  if(crate)data.stick={x:(crate.x-player.x)/12,y:(crate.y-player.y)/12};
  else data.stick={x:Math.sin(g.time*1.7+style),y:Math.cos(g.time*1.7+style)};
  if(bossActive){
   // Short-range weapons need to close in on the queen; a full meter is saved for a stomp next to her.
   const d=Math.hypot(queen.x-player.x,queen.y-player.y),toQueen={x:(queen.x-player.x)/d,y:(queen.y-player.y)/d};
   if(g.energy>=100&&d<85)g.press('KeyE',data);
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
 },after(result){
  const s=g.read();
  if(s.bossActive&&!arrival){arrival=g.time;assert(Math.abs(arrival-60)<.001)}
  if(g.boss&&!s.bossActive)assert(!s.bugs.includes(s.queen));
  if(!result?.won)return;
  assert(g.time>=60&&s.finalWave);
  if(g.boss){assert(s.queen.hp<=0&&arrival);arrivals++}
  else{assert.equal(s.bugs.length,0);assert.equal(s.kills,s.spawnNo);assert(g.time>=59+level)}
  times.push(g.time);
 }};
},summary:()=>({arrivals,shotRange:[Math.min(...times),Math.max(...times)],weaponsSeen}),
finish(){assert(weaponsSeen.size>=5,'weapons picked up: '+[...weaponsSeen]);assert.equal(arrivals,12)}};
