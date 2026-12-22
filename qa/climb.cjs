'use strict';
// 十境山徑：機器人用正式規則跑完十關，並確認高大守衛一定要用絕招。各關平行執行。
const assert=require('assert'),{fork}=require('child_process');
const Core=require('../rush/climb/core.js'),LEVELS=require('../rush/climb/levels.js'),Bot=require('./climb-bot.js');

function play(n,skill){
 const L=Core.build(LEVELS[n],n),s=Core.create(L);
 L.skill=L.skill&&skill;
 let plan,k=0,held=false;
 for(let i=0;!s.won&&s.t<40;i++){
  if(i%12===0){const c=Bot.choose(s,L,{plan,k,held});plan=c.plan;k=c.k}
  const a=Bot.intent(s,L,plan,k++);
  Core.tick(s,L,{dx:a.dx,dy:a.dy,hold:a.hold,jump:a.hold&&!held,skill:a.skill});
  held=a.hold;s.events.length=0;
 }
 return {won:s.won,time:s.t,deaths:s.deaths,medal:Core.medal(L,s.t)};
}

if(process.send)process.on('message',({n,skill})=>process.send({n,skill,...play(n,skill)},()=>process.exit()));
else{
 assert.equal(LEVELS.length,10);
 assert.equal(new Set(LEVELS.map(l=>l.theme)).size,10,'每關背景都不同');
 LEVELS.forEach((l,n)=>assert.equal(Boolean(l.enemies),n>=5,'第 6 關起才有小怪'));
 const jobs=LEVELS.map((_,n)=>({n,skill:true})).concat([6,7,8,9].map(n=>({n,skill:false}))),done=[];
 const next=()=>{
  if(!jobs.length)return;
  const child=fork(__filename);
  child.on('message',r=>done.push(r));child.on('exit',next);child.send(jobs.shift());
 };
 for(let i=0;i<4;i++)next();
 process.on('exit',code=>{
  if(code)return;
  assert.equal(done.length,14);
  for(const r of done){
   if(r.skill)assert(r.won&&r.medal==='gold','第 '+(r.n+1)+' 關應能拿金牌：'+JSON.stringify(r));
   else assert(!r.won,'第 '+(r.n+1)+' 關不用絕招不應過關');
  }
  console.log('Climb: 10 levels cleared with gold; guards in levels 7-10 require the skill.');
 });
}
