'use strict';

function flight(level,diff){
 const g=core(level,diff),{rank,chapter,boss}=g;
 const ship={x:240,y:165},trail=[],obstacles=[];
 const kinds=Object.keys(flyers).filter(k=>flyers[k].chapter<=chapter);
 const birds=['sparrow','pigeon','swallow','crow'].filter(k=>kinds.includes(k));
 const duration=60,lead=3.88-1.24*rank,interval=1.4-.52*rank-(boss?.07:0);
 const intro=level===1?1.3:0,release=.73;
 let elapsed=0,roll=0,pitch=0,inv=0,spawn=.15,wave=0,combo=0,passed=0;
 g.hp=g.maxHP=3;
 g.energy=0;
 g.press=()=>{};
 g.read=()=>({
  phase:g.time<intro?'launch':'flight',ship:{...ship},elapsed,duration,passed,
  // x and y are where the flight paths will meet the player's depth.
  obstacles:obstacles.filter(a=>!a.done).map(({kind,x,y,rx,ry,eta})=>({kind,x,y,rx,ry,eta}))
 });

 function sendWave(){
  const n=wave++,seed=level*37+n*13;
  const net=boss&&n%2===0,formation=n%5===1&&!net;
  const side=(net?Math.floor(n/2)+level:seed)%2?1:-1;
  // Unique species per wave except deliberate V formations of birds.
  const available=kinds.slice(),recent=new Set(obstacles.filter(o=>o.eta>lead-interval*1.5).map(o=>o.kind));
  function pick(){
   const fresh=available.filter(k=>!recent.has(k)),pool=fresh.length?fresh:available;
   const k=pool[(seed+available.length*7)%pool.length];
   available.splice(available.indexOf(k),1);
   return k;
  }
  const kind=formation?birds[(level+Math.floor(n/5))%birds.length]:net?'net':pick();
  const x=clamp(ship.x+14*Math.sin(seed),32,448),y=clamp(ship.y+6*Math.cos(seed),48,224);
  const dir=x<240?1:-1,up=y<136?1:-1;
  function add(k,tx,ty,path,phase){
   const body=k==='net'?{rx:44+chapter*3,ry:35+chapter*2}:flyers[k];
   // Expand the incoming silhouette by the central folded part of the plane.
   obstacles.push({kind:k,x:tx,y:ty,rx:body.rx+18,ry:body.ry+9,side,path,phase:phase%tau,
    eta:spawn+lead-elapsed});
  }
  add(kind,x,y,net?3:n%3,seed);
  if(formation){
   for(const j of [-1,1]){
    const tx=x+j*82;
    add(kind,tx<28||tx>452?x+dir*164:tx,y+up*40,n%3,seed);
   }
  }else{
   add(pick(),x+dir*(108+seed%58),clamp(y+32*Math.sin(seed),52,222),(n+1)%3,seed+5);
   if(n%3===2||chapter>=2)add(pick(),x+dir*49,y+up*82,2,seed+2);
   if(chapter===3&&n%2===0)add(pick(),x+dir*195,y+up*76,0,seed+3);
  }
 }
 const distance=a=>Math.hypot((ship.x-a.x)/a.rx,(ship.y-a.y)/a.ry);
 function judge(){
  let closest=Infinity;
  for(const a of obstacles){
   if(a.done||a.eta>0)continue;
   a.done=true;closest=Math.min(closest,distance(a));
  }
  if(closest===Infinity)return;
  passed++;
  if(closest<=1){
   if(inv<=0){
    inv=1.28;g.hp--;combo=0;
    hit(ship.x,ship.y,red,.92);shout('機翼受損',red,240,58,13,.66);
   }
  }else{
   const graze=closest<1.58;
   combo++;g.score+=(graze?450:170)+Math.min(24,combo)*19;
   if(graze){
    sparks(ship.x,ship.y,gold,9,49);
    shout('擦身而過  +450',gold,240,58,11,.62);
    tone(850,1440,.12,'triangle',.05);
   }
  }
 }
 g.step=(dt,input)=>{
  const last=g.time;
  g.time+=dt;
  if(intro&&last<release&&g.time>=release)tone(235,975,.39,'triangle',.09);
  if(g.time<intro)return;
  elapsed=clamp(g.time-intro,0,duration);
  if(duration-elapsed<1e-8)elapsed=duration;
  inv-=dt;
  const dx=clamp(input.aim.x,34,446)-ship.x,dy=clamp(input.aim.y,48,224)-ship.y;
  const amount=Math.min(1,dt*14,dt*475/Math.max(1,Math.hypot(dx,dy)));
  ship.x+=dx*amount;ship.y+=dy*amount;
  roll+=(clamp(dx/91,-.59,.59)-roll)*Math.min(1,dt*11);
  pitch+=(clamp(dy/90,-.35,.35)-pitch)*Math.min(1,dt*11);
  trail.unshift({x:ship.x,y:ship.y,roll});
  if(trail.length>15)trail.pop();
  for(const a of obstacles)a.eta-=dt;
  while(elapsed>=spawn&&spawn+lead<duration-1.5){
   sendWave();spawn+=interval;
  }
  judge();
  while(obstacles[0]?.eta<-.56)obstacles.shift();
  if(g.hp<=0)return g.result(false,'飛行 '+Math.floor(elapsed)+' 秒　遭遇 '+passed+' 波');
  if(elapsed===duration){
   if(boss)g.score+=3500;
   g.score+=Math.round(g.hp/g.maxHP*2000);
   return g.result(true,(boss?'甩開捕手':'抵達終點')+'　飛行 60 秒');
  }
 };

 function paper(x,y,angle,s,tilt){
  p.save();p.translate(x,y);p.rotate(angle);p.scale(s,s);
  const tip=[tilt*3,-21-tilt*14],keel=[0,16-tilt*6],ink='#132549';
  const shape=[tip,[31,11],[6,8],keel,[-6,8],[-31,11]];
  p.save();p.translate(0,3);poly(shape,'#0124535e');p.restore();
  p.lineJoin='round';poly(shape,ink);p.lineWidth=3;p.strokeStyle=ink;p.stroke();
  for(const j of [-1,1]){
   const wing=[j*31,11],fold=[j*5,7];
   poly([tip,fold,keel],j<0?'#6c9acc':'#26437e');
   poly([tip,wing,fold],j<0?'#faffff':'#bad8ff');
   poly([tip,[j*23,10],fold],j<0?'#daedff':'#eff9ff');
   poly([tip,[j*9,7],fold],j<0?'#a2caef':'#789ed5');
   poly([[j*14,tip[1]*.55+5],[j*20,tip[1]*.35+7],[j*16,9],[j*11,8]],j<0?'#ff4732':'#e32840');
   seg(...tip,...wing,'#fffef3',1.1);seg(...tip,...fold,white,.8);
  }
  seg(...tip,...keel,ink,1.35);
  p.restore();
 }
 function launch(){
  const t=g.time,u=clamp((t-release)/(intro-release),0,1),ease=1-(1-u)**2;
  const x=108-242*u*u,y=255+48*u;
  drawThrower(x,y,4,Math.min(1,t/release*.72),paper);
  if(t<release)return;
  const arc=Math.sin(Math.PI*u);
  paper(172+68*ease+31*arc,135+30*ease-40*arc,1.25*(1-ease),1+.45*arc,.30*(1-u));
 }
 function plane(){
  const wind=(a,k,j)=>[a.x+j*(26+.66*k)*Math.cos(a.roll)+Math.sin(elapsed*7-k*.42)*k*.27,
   a.y+10+k*3.8+26*j*Math.sin(a.roll)];
  for(let i=trail.length-1;i>0;i--){
   const a=trail[i],b=trail[i-1],q=1-i/15;
   for(const j of [-1,1]){
    const u=wind(a,i,j),v=wind(b,i-1,j);
    seg(...u,...v,'#8fedff65',5*q);seg(...u,...v,'#fffefaef',2*q);
   }
  }
  p.save();
  if(inv>0){
   glow(ship.x,ship.y,41,'#ffffffdb');
   p.globalAlpha=.66+.32*Math.sin(g.time*28);
  }
  paper(ship.x,ship.y,roll+.04*Math.sin(elapsed*3),1,pitch+.05*Math.sin(elapsed*5));
  p.restore();
 }

 function net(a){
  const w=a.rx-18,h=a.ry-9;
  p.save();p.scale(a.side,1);p.lineCap='round';
  // The catcher's glove grips the shaft from behind.
  p.save();p.translate(-130,120);p.rotate(-.78);
  for(const [width,col] of [[31,'#231934'],[25,'#1a388b'],[16,'#2672d0']])
   seg(-1800,195,-7,10,col,width);
  seg(-41,9,-20,7,'#63d6ff',4);
  rect(-26,-6,9,27,'#241c38');rect(-24,-4,5,23,gold);
  disk(-5,2,17,'#271830',15);disk(-5,2,14,'#d8d6f6',12);
  p.restore();
  // Lacquered bamboo handle and a knotted, tapered mesh behind the mouth.
  for(const [width,col] of [[11,'#301b35'],[8,'#a2492a'],[5,'#e98a37'],[2,'#ffe686']])
   seg(-156,144,-w*.66,h*.7,col,width);
  p.save();p.translate(-130,120);p.rotate(-.78);
  for(let i=-13;i<=7;i+=7){
   seg(i,-8,i,2,'#281730',10);seg(i,-8,i,2,'#bbbde4',7);seg(i,-8,i,-2,white,6);
  }
  seg(0,11,9,5,'#281730',11);seg(0,11,9,5,'#d7d9ef',8);seg(3,8,9,4,white,5);
  p.restore();
  const dx=-w*.71,dy=h*.71;
  seg(dx-10,dy+10,dx,dy,'#232441',14);seg(dx-10,dy+10,dx,dy,'#4e739a',10);
  for(let i=2;i<=10;i+=4)seg(dx-i-3,dy+i-3,dx-i+3,dy+i+3,'#bedbef',2);
  disk(0,0,w,'#0a405e66',h);
  p.save();p.clip();
  for(const j of [-1,1])for(let i=-10;i<=10;i++){
   p.beginPath();p.moveTo(i*10-w*j,-h);
   p.quadraticCurveTo(i*6-14,5,i*10+w*j,h);
   p.strokeStyle='#17406799';p.lineWidth=2.5;p.stroke();
   p.strokeStyle='#defaff';p.lineWidth=1;p.stroke();
  }
  p.restore();
  ring(0,0,w,'#311d39',8,h);ring(0,0,w,'#db2943',5,h);
  ring(0,-1,w,'#ff9060',2,h);
  for(let i=0;i<20;i++){
   const a=i*tau/20;
   seg((w-3)*Math.cos(a),(h-3)*Math.sin(a),(w+3)*Math.cos(a),(h+3)*Math.sin(a),'#ffe7bd',2);
  }
  p.restore();
 }
 function hazard(a){
  // Pinhole projection. z=1 at contact. All paths converge smoothly to (x,y).
  const u=a.eta/lead,q=Math.max(u,0),gone=Math.max(0,-a.eta/.56);
  const z=1+u*(2.55+3.8*q*q),s=1/z,arc=Math.sin(q*Math.PI);
  let dx=0,dy=-252*q-(79+58*Math.cos(a.phase))*arc;
  if(a.path===1)dx=175*arc*Math.sin(q*tau*1.4);
  if(a.path===2){
   dx=182*arc*Math.sin(q*tau+.6);dy+=72*arc*Math.cos(q*tau+.6);
  }
  if(a.path===3){dx=-243*arc;dy+=62*arc}
  const settle=clamp(q*4.5,0,1);
  dx*=settle*(2-settle);
  dy*=clamp((a.y+12)/166,.37,1)*(.3+.7*settle*(2-settle));
  const vx=240-(ship.x-240)*.04,vy=174-(ship.y-165)*.025;
  const x=vx+(a.x-vx+a.side*dx)*s,y=vy+(a.y-vy+dy+gone*38)*s;
  const bank=clamp((dx*.002+.09*Math.sin(elapsed*4+a.phase))*a.side,-.39,.39);
  p.save();
  p.globalAlpha=(1-gone*gone)*(.68+.32*Math.min(1,s*2));
  if(a.kind==='net'){
   p.translate(x,y);p.scale(s,s);p.rotate(bank);net(a);
  }else drawFlyer(a.kind,x,y,s,{t:elapsed,phase:a.phase,side:a.side,bank});
  p.restore();
 }
 function cue(a){
  if(a.done||a.eta>1.04)return;
  const danger=distance(a)<=1&&inv<=0;
  if(!danger&&distance(a)>1.72)return;
  const col=danger?'#ff3653':white;
  p.save();p.globalAlpha=Math.min(1,(1.04-a.eta)*4)*(danger?1:.55);
  for(const j of [-1,1]){
   const x=a.x+j*a.rx;
   for(const [c,w] of [['#2a254a',4],[col,2]]){
    for(const k of [-1,1])seg(x,a.y,x+4*j,a.y+k*5,c,w);
   }
  }
  if(danger){
   const y=ship.y+(ship.y<64?26:-30)+Math.sin(elapsed*17)*2;
   disk(ship.x,y,7,'#471636');disk(ship.x,y,6,col);
   rect(ship.x-1,y-4,2,5,white);rect(ship.x-1,y+2,2,2,white);
  }
  p.restore();
 }

 function finishLine(){
  const remaining=duration-elapsed;
  if(remaining>5)return;
  const s=1.45/(1+remaining*2.04);
  p.save();p.globalAlpha=clamp((5-remaining)*3,0,1);
  p.translate(240,181);p.scale(s,s);
  for(const j of [-1,1]){
   const x=j*224;
   rect(x-6,-166,12,255,'#3d2248');rect(x-4,-166,8,255,'#fff8e5');
   for(let y=-166;y<82;y+=22)rect(x-4,y,8,11,'#ef304a');
   disk(x,-169,9,'#65384d');disk(x,-169,7,gold);disk(x-2,-171,3,white);
   poly([[x,-154],[x+48*j,-136],[x,-120]],'#ff3c4a');
   rect(x-17,72,34,17,'#153960');rect(x-14,72,28,5,cyan);
  }
  rect(-224,-159,448,24,'#13294d');
  for(let i=0;i<42;i++)for(let j=0;j<2;j++)if((i+j)%2)rect(-210+10*i,-157+j*10,10,10,white);
  for(let i=0;i<20;i++){
   const x=-220+22*i;
   poly([[x,-135],[x+20,-135],[x+10+5*Math.sin(6*elapsed+i),-113]],['#ff3554',gold,cyan,green][i%4]);
  }
  p.restore();
 }
 function panel(){
  rect(0,0,480,25,'#091533e8');
  for(let i=0;i<3;i++){
   const x=10+i*18,col=g.hp>i?'#ff375b':'#465474';
   sprite(['.##.##.','#wh#hh#','#hhhhh#','.#####.','..###..','...#...'],x+6,12,{'#':col,h:col,w:g.hp>i?'#ffe9de':col},2);
  }
  text(boss?'捕手追擊':'第 '+level+' 關',95,12,10,boss?gold:white);
  const x=144+165*elapsed/duration;
  rect(144,11,165,3,'#4e6290');rect(144,11,x-144,3,cyan);
  rect(309,6,1,14,white);
  for(let i=0;i<4;i++)for(let j=0;j<3;j++)if((i+j)%2)rect(310+i*3,6+j*3,3,3,white);
  poly([[x-6,6],[x+9,12],[x-6,18],[x-3,12]],gold);
  text(Math.ceil(duration-elapsed-1e-8)+' 秒',352,12,11,elapsed>55?gold:cyan);
  text(String(Math.round(g.score)).padStart(7,'0'),470,12,12,gold,'right');
  if(combo>1)text('連續閃避  × '+combo,12,257,10,gold,'left');
 }
 g.draw=()=>{
  drawValley(elapsed,ship.x,ship.y,chapter);
  if(g.time<intro){launch();return}
  finishLine();
  // Waves are appended in arrival order. Near misses pass in front of the plane.
  for(let i=obstacles.length-1;i>=0;i--)if(!obstacles[i].done)hazard(obstacles[i]);
  plane();
  for(let i=obstacles.length-1;i>=0;i--)if(obstacles[i].done)hazard(obstacles[i]);
  for(const a of obstacles)cue(a);
  panel();
 };
 return g;
}
