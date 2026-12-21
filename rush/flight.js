'use strict';

// The pointer and the predicted points of contact share the 480 × 270 field.
function flight(level,diff){
 const g=core(level,diff), rank=g.rank, chapter=g.chapter, boss=g.boss;
 const ship={x:240,y:165}, trail=[], obstacles=[];
 const duration=32+Math.floor(rank*15)+(boss?10:0);
 const interval=2.32-rank*.66-diff*.21-(boss?.14:0);
 const lead=2.21-rank*.41-diff*.15;
 const intro=level===1?2.14:0, release=.72*1.36;
 const launchX=95,launchY=244,scale=3.5;
 let elapsed=0,roll=0,pitch=0,inv=0,spawn=.32,wave=0,combo=0,passed=0;
 g.hp=g.maxHP=[6,4,3][diff];
 g.energy=0;
 g.press=()=>{};
 g.read=()=>({
  phase:g.time<intro?'launch':'flight',ship:{...ship},elapsed,duration,passed,
  obstacles:obstacles.filter(a=>a.eta>0).map(({kind,x,y,rx,ry,eta})=>({kind,x,y,rx,ry,eta}))
 });

 function sendWave(){
  // Lock the hazard to the old pointer position. Moving after the cue is always safe.
  const n=wave++, sign=(n+level)%2?1:-1;
  const net=boss?n%3!==1:n%5===2;
  const kind=net?'net':(n+level)%3===1?'bird':'bug';
  const targetX=ship.x,targetY=ship.y;
  const radius=net?(boss?56+chapter*4:44+chapter*3):kind==='bird'?32:25;
  function add(k,x,y,rx,ry,side){
   obstacles.push({kind:k,x,y,rx,ry,side,eta:lead,phase:n*1.27});
  }
  add(kind,targetX,targetY,radius,radius*.78,sign);
  if(boss&&chapter>=1&&net&&n%2===0){
   const x=targetX+(targetX>240?-1:1)*135;
   const y=chapter>=2?270-targetY:targetY;
   add('net',x,y,radius*.9,radius*.74,-sign);
  }else if(!net&&(n%4===3||chapter>=2||boss)){
   const other=kind==='bird'?'bug':'bird';
   add(other,targetX+(targetX>240?-1:1)*90,targetY,28,21,-sign);
   if(chapter===3)add('bug',targetX,targetY+(targetY>135?-85:85),25,20,-sign);
  }
  if(net)tone(490,195,.19,'triangle',.045);
 }

 function judge(){
  const group=obstacles.filter(a=>a.eta<=0&&!a.done);
  if(!group.length)return;
  let closest=Infinity;
  for(const a of group){
   a.done=true;
   closest=Math.min(closest,Math.hypot((ship.x-a.x)/a.rx,(ship.y-a.y)/a.ry));
  }
  passed++;
  if(closest<=1){
   if(inv<=0){
    inv=.95;g.hp--;combo=0;
    hit(ship.x,ship.y,red,.82);shout('機翼受損',red,240,62,12,.65);
   }
  }else{
   const graze=closest<1.62;
   combo++;g.score+=(graze?450:170)+Math.min(24,combo)*19;
   if(graze){
    sparks(ship.x,ship.y,gold,9,49);
    shout('擦身而過  +450',gold,240,65,11,.7);
    tone(850,1440,.12,'triangle',.05);
   }else tone(490,740,.08,'triangle',.03);
  }
 }

 g.step=(dt,input)=>{
  const last=g.time;
  g.time+=dt;
  if(intro&&last<release&&g.time>=release)tone(235,975,.39,'triangle',.09);
  if(g.time<intro)return;
  elapsed+=dt;inv-=dt;
  const dx=clamp(input.aim.x,34,446)-ship.x;
  const dy=clamp(input.aim.y,48,226)-ship.y;
  const amount=Math.min(1,dt*14,dt*475/Math.max(1,Math.hypot(dx,dy)));
  ship.x+=dx*amount;ship.y+=dy*amount;
  roll+=(clamp(dx/91,-.56,.56)-roll)*dt*11;
  pitch+=(clamp(dy/90,-.36,.36)-pitch)*dt*11;
  trail.unshift({x:ship.x,y:ship.y,roll});
  if(trail.length>11)trail.pop();
  if((spawn-=dt)<=0&&elapsed+lead<duration-.22){
   sendWave();spawn+=interval;
  }
  for(const a of obstacles)a.eta-=dt;
  judge();
  while(obstacles[0]?.eta<-.33)obstacles.shift();
  if(g.hp<=0)return g.result(false,'飛行 '+Math.floor(elapsed)+' 秒　遭遇 '+passed+' 波障礙');
  if(elapsed>=duration){
   if(boss)g.score+=3500;
   g.score+=Math.round(g.hp/g.maxHP*2000);
   return g.result(true,(boss?'甩開捕手':'抵達終點')+'　飛行 '+duration+' 秒');
  }
 };

 function paper(x,y,angle,s,tilt){
  p.save();p.translate(x,y);p.rotate(angle);p.scale(s,s*(1-tilt));
  poly([[-31,10],[0,-17],[31,10],[6,8],[0,17],[-6,8]],'#122546');
  for(let j of [-1,1]){
   poly([[0,-15],[j*27,8],[j*4,6]],j===1?'#c0dff8':white);
   poly([[0,-15],[j*4,6],[0,14]],j===1?'#335b99':'#729fd6');
   poly([[j*12,-3],[j*25,8],[j*19,7]],'#ff472c');
   seg(j*7,-7,j*24,7,'#fff8de',1);
  }
  p.restore();
 }

 function launch(){
  const t=g.time,u=clamp((t-release)/(intro-release),0,1);
  const out=clamp((u-.32)/.68,0,1);
  const phase=Math.min(1,t/1.36);
  drawThrower(launchX-158*out*out,launchY+32*out,scale,phase);
  if(t<release)return;
  const ease=1-(1-u)**2;
  const x0=launchX+18*scale,y0=launchY-32*scale;
  const x=x0+(ship.x-x0)*ease+35*Math.sin(Math.PI*ease);
  const y=y0+(ship.y-y0)*u-48*Math.sin(Math.PI*u);
  paper(x,y,1.13*(1-ease),1.08+.33*Math.sin(Math.PI*u)-.08*u,.25*(1-u));
 }

 function bird(a,s,x,y){
  p.save();p.translate(x,y);p.scale(s*a.side,s);
  const flap=Math.cos(g.time*14+a.phase);
  const wing=flap*12;
  const ink='#19223c';
  poly([[-10,-1],[-19,-8],[-17,-1],[-22,4],[-8,4]],ink);
  poly([[-5,0],[-15,wing-7],[-3,wing-5],[7,1]],'#34476a');
  disk(0,0,13,ink,7);disk(0,0,11,'#487fa7',5);
  disk(4,2,8,'#ffe6b3',4);disk(9,-5,7,ink);disk(9,-5,5,'#599cc6');
  rect(10,-8,4,4,white);rect(12,-7,2,3,black);
  poly([[14,-5],[22,-2],[14,0]],ink);poly([[14,-4],[20,-2],[14,-1]],'#ffbc26');
  poly([[4,0],[-9,wing-5],[-22,wing-10],[-15,wing+1],[-18,wing+3],[-5,5]],ink);
  poly([[2,0],[-9,wing-3],[-19,wing-7],[-11,wing+2],[-5,3]],'#4279ae');
  seg(-15,wing-4,-7,wing-2,'#98dcf9',2);
  p.restore();
 }
 function insect(a,s,x,y){
  p.save();p.translate(x,y);p.scale(s*a.side,s);
  const f=Math.sin(g.time*35+a.phase)*3;
  for(let j of [-1,1]){
   disk(-4+j*5,-6-f,5,'#23455a',7);disk(-4+j*5,-6-f,3.5,'#d8ffff',5);
   seg(5,-3,5+j*5,-10,'#301931',1.4);
  }
  disk(0,0,11,'#281b27',7);disk(-1,0,9,'#ffb419',5);
  rect(-6,-5,3,10,'#342031');rect(0,-5,3,10,'#342031');
  disk(7,-1,6,'#321d30');rect(8,-4,3,3,white);rect(-5,-3,4,1,'#ffed6a');
  p.restore();
 }

 function net(a,s,x,y){
  const side=a.side,edge=side>0?-12:492;
  const rx=a.rx*.89*s,ry=a.ry*.87*s;
  const hx=edge+(x-edge)*.23,hy=249+(y-249)*.23;
  const rimX=x-side*rx*.7,rimY=y+ry*.7;
  // The sleeve, fist and shaft wind up from outside the field.
  seg(edge,249,hx,hy,'#301e31',25);seg(edge,249,hx,hy,'#c17445',21);
  seg(edge,244,hx,hy-4,'#ffbe78',13);
  seg(edge,249,edge+(hx-edge)*.45,249+(hy-249)*.45,'#234675',30);
  seg(edge,245,edge+(hx-edge)*.41,245+(hy-249)*.41,'#4490bf',21);
  seg(hx-side*16,hy+14,rimX,rimY,'#472a26',7);
  seg(hx-side*16,hy+14,rimX,rimY,'#cf7935',4);
  seg(hx-side*16,hy+12,rimX,rimY-2,'#ffd186',1);
  rect(hx-11,hy-10,22,21,'#4c2322');
  rect(hx-10,hy-8,20,18,'#c47747');rect(hx-9,hy-8,18,13,'#ffc385');
  for(let i=-6;i<9;i+=5)rect(hx+i,hy+1,1,6,'#b55a39');
  rect(hx-8,hy-11,15,5,'#ffd599');
  p.save();
  disk(x,y,rx,ry,'#d5fbff72');p.clip();
  for(let i=-2;i<=2;i+=.29){
   seg(x-rx,y+ry*(i-1),x+rx,y+ry*(i+1),'#f8fcff',1.5);
   seg(x-rx,y+ry*(i+1),x+rx,y+ry*(i-1),'#ebfdff',1.5);
  }
  p.restore();
  ring(x,y,rx,'#48222b',7,ry);ring(x,y,rx,'#ff5b2b',4,ry);
  ring(x,y,rx-1,'#ffda8c',1,ry-1,Math.PI,2*Math.PI);
 }

 function hazard(a){
  const q=clamp(1-a.eta/lead,0,1);
  const gone=clamp(-a.eta/.33,0,1),isNet=a.kind==='net';
  const approach=q*q*(3-2*q);
  let x,y,s;
  if(isNet){
   const sweep=clamp((q-.34)/.66,0,1);
   x=a.x+((a.side>0?-55:535)-a.x)*(1-sweep)**2;
   y=a.y+(247-a.y)*(1-sweep)**2+gone*gone*156;
   s=.5+.5*sweep;
  }else{
   const sx=240-a.side*116;
   const wobble=a.kind==='bug'?Math.sin(g.time*9+a.phase)*28:Math.sin(q*Math.PI)*-38;
   x=sx+(a.x-sx)*approach+gone*gone*a.side*126;
   y=180+(a.y-180)*approach+wobble*(1-q)+gone*gone*88;
   s=.29+.71*q*q+gone*.54;
  }
  p.save();
  p.globalAlpha=1-gone;
  if(isNet)net(a,s,x,y);
  else if(a.kind==='bird')bird(a,s,x,y);
  else insect(a,s,x,y);
  p.restore();
 }
 function cue(a){
  if(a.done)return;
  const q=clamp(a.eta/lead,0,1);
  const unsafe=Math.hypot((ship.x-a.x)/a.rx,(ship.y-a.y)/a.ry)<=1;
  const col=unsafe?'#ff3144':'#ffa637';
  disk(a.x,a.y,a.rx,col+(unsafe?'48':'22'),a.ry);
  ring(a.x,a.y,a.rx,'#491c3ec0',2.7,a.ry);
  ring(a.x,a.y,a.rx,col,1.4,a.ry);
  ring(a.x,a.y,a.rx+3,white,2,a.ry+3,-Math.PI/2,-Math.PI/2+tau*q);
  if(unsafe&&q>.28)text(a.kind==='net'?'捕蟲網！':'！',a.x,Math.max(34,a.y-a.ry-10),10,'#ffe46f');
 }

 g.draw=()=>{
  drawValley(elapsed,ship.x,ship.y);
  if(g.time<intro){launch();return}
  for(let i=0;i<25;i++){
   const a=i*2.4,z=(i*.36+elapsed*(.9+rank*.53))%1;
   const r=95+z*188,dx=Math.cos(a),dy=Math.sin(a)*.59;
   seg(240+dx*r,150+dy*r,240+dx*(r+z*15),150+dy*(r+z*15),'#ffffff90',1);
  }
  for(let i=obstacles.length-1;i>=0;i--)hazard(obstacles[i]);
  for(const a of obstacles)cue(a);
  for(let i=trail.length-1;i>0;i--){
   const a=trail[i],b=trail[i-1];
   for(const j of [-1,1]){
    const x=a.x+20*j,y=a.y+6+i*3+a.roll*20*j;
    const xx=b.x+20*j,yy=b.y+3+i*3+b.roll*20*j;
    seg(x,y,xx,yy,'#4cd4ff91',5-.36*i);seg(x,y,xx,yy,'#ffffffcb',2.5-.18*i);
   }
  }
  p.save();
  if(inv>0&&Math.sin(g.time*29)>0)p.globalAlpha=.42;
  paper(ship.x,ship.y,roll,1,pitch);
  p.restore();
  if(inv>0)ring(ship.x,ship.y,29,white,1,18);
  status(g,boss?'BOSS   逃離捕手':'飛行距離  '+Math.floor(elapsed/duration*100)+'%',cyan);
  bar(142,20,196,3,elapsed/duration,boss?gold:green);
  rect(0,249,480,21,'#080521eb');
  text('連續閃避  × '+combo,10,259,10,gold,'left');
  text(boss?'甩開捕蟲網':'避開標記範圍',240,259,9,white);
  text('剩餘 '+Math.max(0,Math.ceil(duration-elapsed))+' 秒',470,259,10,cyan,'right');
 };
 return g;
}
