'use strict';
// Everything that flies at the paper plane, seen from the front. rx, ry are the contact radii at s=1.
const flyers={
 sparrow:{name:'麻雀',rx:15,ry:14,chapter:0},
 swallow:{name:'燕子',rx:14,ry:12,chapter:1},
 pigeon:{name:'鴿子',rx:18,ry:17,chapter:0},
 crow:{name:'烏鴉',rx:21,ry:18,chapter:2},
 bee:{name:'蜜蜂',rx:15,ry:16,chapter:0},
 ladybug:{name:'瓢蟲',rx:16,ry:15,chapter:0},
 dragonfly:{name:'蜻蜓',rx:15,ry:13,chapter:1},
 butterfly:{name:'蝴蝶',rx:20,ry:17,chapter:0},
 beetle:{name:'獨角仙',rx:20,ry:18,chapter:2},
 balloon:{name:'氣球',rx:24,ry:25,chapter:1},
 kite:{name:'風箏',rx:20,ry:24,chapter:1},
 drone:{name:'無人機',rx:25,ry:14,chapter:3}
};
const drawFlyer=(()=>{
 // Each pose is drawn once as vectors at its final size, snapped to its own palette, outlined, then cached.
 const scratch=document.createElement('canvas');scratch.width=scratch.height=640;
 const c=scratch.getContext('2d',{willReadFrequently:true});
 const cache=new Map(),limit=7e6;
 let stored=0,palette,fine;

 const ink=col=>{palette.add(col);return col};
 function oval(x,y,rx,ry,col,turn=0){
  c.fillStyle=ink(col);c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),turn,0,tau);c.fill();
 }
 function shape(pts,col){
  c.fillStyle=ink(col);c.beginPath();pts.forEach(q=>c.lineTo(...q));c.closePath();c.fill();
 }
 // Closed curve that rounds every corner of pts.
 function blob(pts,col){
  const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],n=pts.length;
  c.fillStyle=ink(col);c.beginPath();c.moveTo(...mid(pts[n-1],pts[0]));
  pts.forEach((q,i)=>c.quadraticCurveTo(...q,...mid(q,pts[(i+1)%n])));c.fill();
 }
 function line(pts,col,w=1){
  c.strokeStyle=ink(col);c.lineWidth=w;c.lineCap=c.lineJoin='round';
  c.beginPath();pts.forEach(q=>c.lineTo(...q));c.stroke();
 }
 // Four-step ball, lit from the upper left. ramp runs dark to light.
 function ball(x,y,rx,ry,ramp){
  oval(x,y,rx,ry,ramp[0]);oval(x-rx*.09,y-ry*.11,rx*.89,ry*.87,ramp[1]);
  oval(x-rx*.23,y-ry*.27,rx*.62,ry*.58,ramp[2]);
  if(fine&&ramp[3])oval(x-rx*.36,y-ry*.46,rx*.27,ry*.2,ramp[3]);
 }
 function both(draw){
  for(const j of [-1,1]){c.save();c.scale(j,1);draw(j);c.restore()}
 }
 function eyes(x,y,r,iris,at=0){
  for(const j of [-1,1]){
   const ex=at+j*x;
   if(!fine){oval(ex,y,r*1.15,r*1.15,'#15122b');continue}
   oval(ex,y,r*1.25,r*1.25,'#15122b');
   if(iris){oval(ex,y,r*.95,r*.95,iris);oval(ex+at*.12,y+.2,r*.55,r*.62,'#15122b')}
   oval(ex-r*.38,y-r*.42,r*.42,r*.42,'#ffffff');
  }
 }
 function beak(x,y,w,h,[dark,mid,light]){
  shape([[x-w-.8,y-h*.35],[x,y-h-.8],[x+w+.8,y-h*.35],[x,y+h+1]],'#2a1a2c');
  shape([[x-w*.7,y],[x+w*.7,y],[x,y+h]],dark);
  shape([[x-w,y-h*.3],[x,y-h],[x+w,y-h*.3],[x,y+h*.45]],mid);
  shape([[x-w*.8,y-h*.3],[x,y-h*.9],[x,y+h*.2]],light);
 }

 // Shoulder, wrist and tip swing separately, so the wing folds on the way up and spreads on the way down.
 function wings(q,o){
  const rise=Math.max(0,Math.cos(q)),fold=1-.2*rise;
  const A=o.lift+.72*Math.sin(q),B=o.lift-.1+.95*Math.sin(q-.95)-.25*rise;
  both(j=>{
   const [edge,dark,mid,light]=j<0?o.ramp:[o.ramp[0],o.ramp[0],o.ramp[1],o.ramp[2]];
   const sx=o.x,sy=o.y,wx=sx+o.arm*Math.cos(A),wy=sy-o.arm*Math.sin(A),len=o.hand*fold;
   const feather=(x,y,a,l,w,col)=>{
    const dx=Math.cos(a),dy=-Math.sin(a),leaf=(l,w)=>[[x-dy*w*.6,y+dx*w*.6],[x+dx*l*.6-dy*w,y+dy*l*.6+dx*w],[x+dx*l,y+dy*l],
     [x+dx*l*.6+dy*w,y+dy*l*.6-dx*w],[x+dy*w*.6,y-dx*w*.6]];
    if(fine)shape(leaf(l+1,w+.8),edge);
    shape(leaf(l,w),col);
   };
   const n=o.fingers,m=4;
   for(let i=0;i<m;i++){
    const u=(i+.3)/m;
    feather(sx+(wx-sx)*u,sy+(wy-sy)*u,-1.32+.13*i+A*.35,o.chord*(.82+.06*i),o.arm/m*.95,i%2?dark:mid);
   }
   for(let i=n-1;i>=0;i--)feather(wx,wy,B-i*o.fan,len*(1-i*o.taper),o.width,i<2&&o.tip?o.tip:i%2?dark:mid);
   if(o.bar&&fine)for(const k of o.bar.at)line([[sx+2,sy+o.chord*k],[wx-1,wy+o.chord*k]],o.bar.col,o.bar.w);
   const hx=wx+Math.cos(B)*len*.45,hy=wy-Math.sin(B)*len*.45;
   shape([[sx-2,sy-2],[wx,wy-1.6],[hx,hy-.6],[wx+1,wy+o.chord*.34],[sx-1,sy+o.chord*.5]],mid);
   if(fine)shape([[sx-2,sy-2],[wx,wy-1.6],[hx,hy-.6],[wx,wy+o.chord*.13],[sx,sy+o.chord*.2]],light);
  });
 }

 const art={
  sparrow:{box:[48,42,36],frames:12,rate:3.4,draw(q,turn){
   wings(q,{x:8,y:-3,lift:.12,arm:12,hand:21,chord:15,fingers:5,fan:.3,taper:.09,width:3,
    ramp:['#41241f','#7a4526','#ab6a35','#dc9d58'],bar:{at:[.52],col:'#fff0cf',w:1.7}});
   for(const i of [-1,1,0])shape([[i*3-2,8],[i*3+2,8],[i*5+2,21-Math.abs(i)*3],[i*5-2,21-Math.abs(i)*3]],i?'#7a4526':'#ab6a35');
   ball(0,3,14,13,['#a5805f','#dcc09a','#fbebcf','#fffaf0']);
   if(fine)both(()=>{line([[6,15],[7,18],[9,18]],'#d97b4a',1.6);line([[9,8],[12,4]],'#a5805f',1.4)});
   const x=turn*2;
   ball(x,-5,11.5,10.5,['#c9b49c','#efe2cd','#fffaf0','#ffffff']);
   blob([[x-12.5,-3],[x-12,-13],[x-5,-17.5],[x+5,-17.5],[x+12,-13],[x+12.5,-3],[x+8,-6],[x+4,-9],[x,-4],[x-4,-9],[x-8,-6]],'#81401f');
   if(fine){blob([[x-10,-9],[x-8,-14],[x-1,-16],[x+4,-14],[x,-12],[x-6,-10]],'#c07038');
    both(j=>oval(j*x+8.4,-.6,2,2.3,'#3a2430'))}
   shape([[x-4.6,.6],[x+4.6,.6],[x+2.6,4],[x,5.2],[x-2.6,4]],'#5e3a30');
   eyes(5.6,-5.4,2,0,x);beak(x,-1.6,2.9,2.9,['#8a5a2c','#d9973f','#ffd98a']);
  }},
  swallow:{box:[56,46,38],frames:12,rate:2.7,draw(q,turn){
   both(j=>{shape([[1,4],[6,4],[15,27+2*Math.sin(q-1)],[7,17]],j<0?'#2e53b8':'#1c2f7d')});
   wings(q,{x:7,y:-2,lift:.16,arm:12,hand:34,chord:10,fingers:4,fan:.17,taper:.2,width:2.3,
    ramp:['#141c4e','#1f379a','#2f62d6','#6fb2ff']});
   ball(0,3,fine?12:15,fine?11:14,['#9aa5cf','#dfe6fa','#ffffff','#ffffff']);
   const x=turn*2;
   blob([[-13,1],[x-9,-7],[x,-4],[x+9,-7],[13,1],[6,4],[0,5],[-6,4]],'#1f379a');
   ball(x,-5,10.5,9,['#141c4e','#1f379a','#2f62d6','#8fcaff']);
   blob([[x-7,0],[x-3,-4],[x+3,-4],[x+7,0],[x+4,5],[x-4,5]],'#a62d24');
   blob([[x-5,0],[x-1,-3],[x+3,-1],[x+2,3],[x-3,3]],'#ee5b35');
   if(fine)blob([[x-4,-8],[x,-11],[x+4,-8],[x,-6]],'#ee5b35');
   eyes(5.6,-5.6,1.8,0,x);beak(x,-2.6,3.4,2.4,['#2a1a2c','#4d4668','#8f8bb0']);
  }},
  pigeon:{box:[60,52,46],frames:12,rate:2.3,draw(q,turn){
   for(const i of [-2,2,-1,1,0])shape([[i*3-2.5,8],[i*3+2.5,8],[i*5+2.4,26-i*i*1.6],[i*5-2.4,26-i*i*1.6]],i%2?'#6d7ba3':'#98a7c9');
   wings(q,{x:10,y:-3,lift:.14,arm:16,hand:27,chord:19,fingers:5,fan:.27,taper:.08,width:3.7,
    ramp:['#363e63','#6d7ba3','#a3b3d3','#e3ecfa'],tip:'#56618a',bar:{at:[.52,.74],col:'#363e63',w:2.2}});
   ball(0,4,17,15.5,['#5d6991','#8c9bc0','#b9c7e2','#e3ecfa']);
   if(fine)both(()=>line([[6,18],[7,21],[10,21]],'#f0607a',2));
   const x=turn*2.4;
   ball(x*.6,-2,11.5,9.5,['#3f2f77','#8a49a8','#2f9e86','#7be3b2']);
   if(fine)line([[x-7,2],[x-3,5],[x+3,5],[x+7,2]],'#c678d8',1.6);
   ball(x,-11,8.8,8.6,['#46507c','#7584b0','#a3b3d3','#e3ecfa']);
   eyes(5.2,-11.5,2.3,'#ff8a2b',x);
   beak(x,-6.6,2.8,4,['#4a3a52','#7c6a80','#b9a4b0']);
   oval(x-1.4,-9.6,1.7,1.3,'#ffffff');oval(x+1.4,-9.6,1.7,1.3,'#e3ecfa');
  }},
  crow:{box:[74,62,52],frames:12,rate:1.8,edge:'#17102f',rim:'#a9a5ff',draw(q,turn){
   for(const i of [-2,2,-1,1,0])shape([[i*3-3,8],[i*3+3,8],[i*6+3,27-Math.abs(i)*2],[i*6-3,27-Math.abs(i)*2]],i%2?'#2c2556':'#453b80');
   wings(q,{x:12,y:-4,lift:.18,arm:21,hand:35,chord:22,fingers:6,fan:.25,taper:.06,width:3.3,
    ramp:fine?['#191334','#342c66','#50479a','#8b86dd']:['#453b80','#5a52a8','#7a74cc','#a9a5ff']});
   ball(0,4,20,17,['#191334','#2c2556','#453b80','#6d67bd']);
   if(fine)for(const [a,b] of [[-8,9],[0,12],[8,9],[-4,5],[5,5]])line([[a-3,b],[a,b+3],[a+3,b]],'#191334',1.3);
   const x=turn*2.6;
   ball(x,-8,13,12,['#191334','#342c66','#50479a','#a9a5ff']);
   eyes(7.2,-9,3,'#ffd23d',x);
   both(j=>line([[j*x+2.8,-10.4],[j*x+11,-13.8]],'#191334',2.4));
   beak(x,-1.5,5.4,11,['#2b2937','#585670','#aeb0cc']);
  }},
  bee:{box:[40,38,34],frames:4,rate:11,glass(q){
   both(()=>{for(let i=0;i<2;i++){
    const a=-.55+.5*Math.sin(q+i*2.4);
    oval(20,-12,17,6.5,i?'rgba(255,255,255,.5)':'rgba(190,232,255,.55)',a);
    oval(15,-1,11,4.5,'rgba(222,244,255,.45)',a+.7);
   }});
  },draw(q,turn){
   ball(-turn*2,10,12,13,['#b35a10','#f0a01c','#ffcf3a','#fff0a0']);
   for(const y of [8.5,14.5])line([[-turn*2-11,y-1],[-turn*2-5,y+2],[-turn*2+5,y+2],[-turn*2+11,y-1]],'#33203a',3.4);
   shape([[-turn*2-2,21],[-turn*2+2,21],[-turn*2,27]],'#33203a');
   ball(0,-1,13.5,12,['#a85312','#e8921a','#ffc83a','#fff0a0']);
   if(fine)for(let i=0;i<9;i++){const a=i*tau/9;line([[Math.cos(a)*12,Math.sin(a)*10-1],[Math.cos(a)*14.5,Math.sin(a)*12.5-1]],i>2&&i<8?'#ffc83a':'#a85312',2)}
   const x=turn*2;
   both(j=>{line([[j*x+3,-10],[j*x+5,-17],[j*x+10,-19]],'#33203a',1.7);oval(j*x+10,-19,1.9,1.9,'#33203a')});
   ball(x,-3,10,9,['#c4781c','#ffc83a','#ffe37a','#fff6cf']);
   both(j=>{oval(j*x+7,-3.6,4.2,6,'#33203a',.2);
    if(fine){oval(j*x+7.4,-2.4,2.6,4,'#6b3f70',.2);oval(j*x+7-j*1.4,-6.2,1.5,1.8,'#ffffff')}});
   if(fine){line([[x-2.4,1.6],[x,3],[x+2.4,1.6]],'#33203a',1.3);both(()=>line([[7,9],[11,15],[10,18]],'#33203a',1.8))}
  }},
  ladybug:{box:[44,36,28],frames:4,rate:10,glass(q){
   both(()=>{for(let i=0;i<2;i++)oval(22,3,18,6,i?'rgba(255,255,255,.5)':'rgba(255,224,190,.55)',-.15+.5*Math.sin(q+i*2.4))});
  },draw(q,turn){
   ball(0,2,12,12,['#1b1430','#33284e','#4d4070']);
   both(j=>{
    const r=j<0?['#7d0f2a','#dd2333','#ff5546','#ffb09a']:['#7d0f2a','#b81a32','#e8323b','#ff7a63'];
    c.save();c.translate(3,-6);c.rotate(-.62+.05*Math.sin(q));
    blob([[-3,-5],[8,-13],[25,-9],[29,2],[20,9],[4,8]],r[0]);blob([[-1,-4],[8,-11],[23,-8],[26,1],[18,6],[5,5]],r[1]);
    blob([[3,-5],[9,-10],[20,-8],[21,-3],[10,-1]],r[2]);
    for(const [a,b,s] of [[8,1,2.8],[17,-5,3],[19,3.4,2.4]])oval(a,b,s,s,'#1b1430');
    if(fine)oval(9,-7.2,3.2,1.3,r[3],-.2);
    c.restore();
   });
   if(fine)both(()=>{line([[8,8],[13,12],[13,16]],'#1b1430',2);line([[5,11],[7,16],[6,19]],'#1b1430',2)});
   const x=turn*2;
   ball(x*.5,1,12.5,9.5,['#1b1430','#33284e','#4d4070','#8175ad']);
   both(j=>{oval(j*x*.5+8.6,-1,2.9,3.7,'#fff4df',-.4);line([[j*x+3,2],[j*x+6,-9],[j*x+9,-11]],'#1b1430',1.5);oval(j*x+9,-11,1.6,1.6,'#1b1430')});
   ball(x,6,8,6.6,['#1b1430','#33284e','#4d4070']);
   if(fine){eyes(4,5,2.4,'#fff4df',x);line([[x-2,9.6],[x,10.6],[x+2,9.6]],'#ff7a63',1.2)}
   else both(j=>oval(j*x+4,5,2,2,'#fff4df'));
  }},
  dragonfly:{box:[60,40,34],frames:4,rate:9,glass(q){
   both(()=>{for(let i=0;i<2;i++){
    const f=.2*Math.sin(q+i*2.2);
    for(const [a,y,l] of [[-.36+f,-7,46],[.16-f,-1,41]]){
     c.save();c.translate(5,y);c.rotate(a);
     blob([[0,-1],[l*.5,-5],[l*1.02,-4],[l*1.06,3],[l*.6,5.5],[0,2]],i?'rgba(255,255,255,.42)':'rgba(150,240,255,.5)');
     line([[0,-1],[l*.5,-3.4],[l*.95,-3]],'rgba(24,84,120,.6)',1);
     if(!i)shape([[l*.8,-3.6],[l*.93,-3.4],[l*.93,-.8],[l*.8,-1]],'rgba(214,62,60,.85)');
     c.restore();
    }
   }});
  },draw(q,turn){
   // The tail trails away behind the thorax, shrinking with distance.
   for(let i=6;i>=0;i--){const y=9+i*3.1,x=-turn*i*1.5;oval(x,y,4.4-i*.32,3.1,'#0d4a52');oval(x-.7,y-.5,3-i*.22,1.9,i%2?'#1f9c86':'#5fe0a0')}
   ball(0,-1,9.5,10,['#0d4a52','#17786f','#2fbd86','#b4ffb0']);
   if(fine)both(()=>{line([[3,-6],[6,3]],'#0d4a52',1.6);line([[5,7],[9,12],[7,15]],'#123a45',1.7)});
   const x=turn*2;
   oval(x,2,8,7,'#0d4a52');
   both(j=>{const r=j<0?['#0e5c8c','#16a6c9','#5ff0e0']:['#0b4270','#1282b0','#36cfd6'];
    oval(j*x+7,-2,7.6,8.4,r[0],.35);oval(j*x+7-j*.7,-3,6.1,6.7,r[1],.35);oval(j*x+7-j*1.8,-4.8,3.5,3.6,r[2],.35);
    if(fine)oval(j*x+7-j*2.6,-6.2,1.5,1.4,'#ffffff')});
   oval(x,4.6,5,4,'#ffe06a');if(fine){oval(x,3.4,3.4,1.6,'#fff7bd');line([[x-3,6.4],[x,7.4],[x+3,6.4]],'#0d4a52',1.2)}
  }},
  butterfly:{box:[50,44,40],frames:12,rate:2.2,draw(q,turn){
   const open=.69+.31*Math.sin(q),lift=5*Math.cos(q);
   both(j=>{
    const r=j<0?['#c21f6e','#ff5a8d','#ffa04d','#ffe27a']:['#a01a68','#e8417f','#f5833f','#ffc95e'];
    c.save();c.translate(1.5,0);c.scale(open,1);c.transform(1,-lift*.022,0,1,0,0);
    blob([[0,2],[14,1],[27,9],[25,22],[17,31],[10,21],[2,12]],'#3a1645');
    blob([[2,3],[14,4],[23,10],[21,19],[15,23],[9,17]],r[0]);blob([[2,4],[12,5],[18,11],[14,17],[7,12]],r[1]);
    blob([[0,3],[4,-16],[22,-34],[42,-28],[40,-10],[27,3],[10,6]],'#3a1645');
    blob([[2,0],[7,-14],[23,-28],[36,-24],[34,-10],[24,0],[10,3]],r[1]);
    blob([[3,-1],[9,-13],[22,-22],[29,-16],[23,-5],[11,0]],r[2]);
    blob([[4,-2],[9,-10],[18,-14],[19,-8],[11,-3]],r[3]);
    if(fine){
     for(const [a,b] of [[24,-26],[34,-18]])line([[4,-3],[a,b]],'#3a1645',1.1);line([[4,3],[20,18]],'#3a1645',1);
     for(const [a,b,s] of [[35,-25,1.7],[37,-18,1.6],[34,-10,1.4],[29,-28,1.5],[22,14,1.4],[18,22,1.4]])oval(a,b,s,s,'#ffffff');
     oval(15,11,2.6,2.6,'#ffe27a');oval(15,11,1.3,1.3,'#3a1645');
    }
    c.restore();
   });
   const x=turn*1.2;
   ball(-x*.5,7,3.6,11,['#2a1236','#5a2c63','#8d569a']);
   ball(x*.4,-1,5,6,['#2a1236','#5a2c63','#8d569a','#d9a9df']);
   both(j=>{line([[j*x+1.5,-10],[j*x+5,-19],[j*x+10,-22]],'#2a1236',1.3);oval(j*x+10,-22,1.6,1.6,'#ffc95e')});
   ball(x,-7,5.4,4.9,['#2a1236','#5a2c63','#8d569a']);
   if(fine){eyes(3.4,-7,1.9,'#fff4df',x);line([[x-1.2,-3.6],[x+1.2,-3.6]],'#ffc95e',1.1)}
  }},
  beetle:{box:[58,40,32],frames:4,rate:8,glass(q){
   both(()=>{for(let i=0;i<2;i++)oval(29,3,24,8,i?'rgba(255,238,190,.5)':'rgba(255,190,90,.5)',-.1+.42*Math.sin(q+i*2.4))});
  },draw(q,turn){
   both(j=>{
    const r=j<0?['#3a1322','#7a2c22','#b44d28','#f5a35c']:['#3a1322','#5f2020','#8e3a24','#cf7038'];
    c.save();c.translate(5,-4);c.rotate(-.5+.04*Math.sin(q));
    blob([[-4,-5],[8,-13],[29,-10],[37,1],[26,9],[2,9]],r[0]);blob([[-1,-4],[9,-11],[27,-8],[33,0],[24,5],[4,5]],r[1]);
    blob([[4,-5],[11,-10],[25,-7],[25,-3],[11,-2]],r[2]);if(fine)oval(13,-7.4,5,1.3,r[3],.05);
    c.restore();
   });
   both(()=>{for(const [a,b,d] of [[14,8,21],[10,13,14]])line([[8,7],[a+3,b-2],[d+2,b+6],[d,b+11]],'#3a1322',2.6)});
   ball(0,5,16,13,['#2b0f1f','#4f1b20','#7a2c22','#b44d28']);
   const x=turn*2;
   ball(x*.5,-2,17,12,['#3a1322','#7a2c22','#b44d28','#ffc07a']);
   line([[x*.5,-6],[x*.5,-14],[x*.5-3.5,-18]],'#3a1322',4);line([[x*.5,-14],[x*.5+3.5,-18]],'#3a1322',4);
   ball(x,7,9.5,7,['#2b0f1f','#5f2020','#8e3a24','#cf7038']);
   both(j=>{oval(j*x+9,6,2.9,3.1,'#2b0f1f');if(fine){oval(j*x+9,5.7,2,2.1,'#ffd257');oval(j*x+9,6,1,1.3,'#2b0f1f')}else oval(j*x+9,5.7,1.7,1.7,'#ffd257')});
   // The forked horn points out at the player, so it rises in front of everything else.
   line([[x,6],[x,-26]],'#2b0f1f',7);both(j=>line([[j*x,-25],[j*x+8,-35],[j*x+13,-35]],'#2b0f1f',5.6));
   line([[x-.6,5],[x-.6,-25]],'#8e3a24',4.2);both(j=>line([[j*x,-26],[j*x+8,-35],[j*x+12.5,-35]],'#8e3a24',2.8));
   line([[x-1.4,3],[x-1.4,-25],[x-8.4,-35]],'#f5a35c',1.4);
   if(fine)both(j=>line([[j*x+3,12],[j*x+6,16],[j*x+9,15]],'#cf7038',1.5));
  }},
  balloon:{box:[42,40,64],frames:12,rate:.55,draw(q,turn){
   const sway=k=>Math.sin(q-k)*3.4;
   const list=[[13,-6,14,17,['#1558b8','#2388ee','#58bdff','#d5f3ff'],1.2],[-13,-8,14,17,['#c97a10','#ffb921','#ffe159','#fffbd0'],2.4],
    [0,4,16,19,['#a3123f','#ea2a4c','#ff6464','#ffe0d8'],0]];
   const kx=sway(.8)*1.4,ky=38;
   for(const [x,y,,ry,,k] of list)line([[x+sway(k),y+ry],[x*.55+sway(k+.6),y+ry+(ky-y-ry)*.5],[kx,ky]],'#fff4df',fine?1.2:1.8);
   line([0,1,2,3,4].map(i=>[kx+sway(1.4+i*.9)*(.3+i*.35),ky+i*5]),'#fff4df',fine?1.2:1.8);
   if(fine){both(j=>{shape([[j*kx,ky],[j*kx+7,ky-4],[j*kx+7,ky+4]],j<0?'#ff6464':'#ea2a4c')});oval(kx,ky,2,2,'#a3123f')}
   for(const [x,y,rx,ry,r,k] of list){
    const bx=x+sway(k)+turn*(k?0:1),by=y+sway(k+1.3)*.5;
    oval(bx,by,rx+1.3,ry+1.3,'#2a1a45');
    shape([[bx,by+ry-2],[bx-4,by+ry+4],[bx+4,by+ry+4]],r[0]);
    ball(bx,by,rx,ry,r);
    if(fine){line([[bx-rx*.66,by-ry*.2],[bx-rx*.6,by-ry*.42],[bx-rx*.42,by-ry*.63]],'#ffffff',2);
     line([[bx+rx*.45,by+ry*.68],[bx+rx*.68,by+ry*.4]],r[2],1.4)}
   }
  }},
  kite:{box:[42,42,72],frames:12,rate:.8,draw(q,turn){
   c.rotate(.11*Math.sin(q));
   const w=k=>Math.sin(q-k),tx=turn*2;
   const tail=[...Array(10)].map((_,i)=>[tx+w(i*.62)*(1+i*.95),27+i*4]);
   line(tail,'#fff1cf',fine?1.4:2.2);
   for(const i of [2,5,8]){const [x,y]=tail[i],col=['#ffd23d','#35c9d8','#ff5a6c'][(i-2)/3];
    shape([[x,y],[x-6,y-3.4+w(i)],[x-6,y+3.4+w(i)]],col);shape([[x,y],[x+6,y-3.4-w(i)],[x+6,y+3.4-w(i)]],col)}
   both(j=>line([0,1,2,3].map(i=>[25+i*2.6,-4+i*5+w(i*.8+(j>0?1:0))*1.6]),j<0?'#ffd23d':'#35c9d8',2.6));
   const top=[tx+w(.3),-33],low=[tx,30],left=[-27+w(0)*1.2,-5],right=[27+w(0)*1.2,-5+w(1)],mid=[tx,-5];
   shape([top,right,low,left],'#33183f');
   const inset=(a,k)=>[mid[0]+(a[0]-mid[0])*k,mid[1]+(a[1]-mid[1])*k];
   const [t,r,l,s]=[top,right,low,left].map(a=>inset(a,.92));
   shape([t,mid,s],'#ff6a5e');shape([t,r,mid],'#e23450');shape([s,mid,l],'#ffd95c');shape([mid,r,l],'#f0a52e');
   if(fine){
    shape([inset(top,.92),inset(left,.92),inset(left,.66),inset(top,.66)],'#ffa08c');
    line([t,l],'#8b2340',1.5);line([s,r],'#8b2340',1.5);
   }
   // Painted warrior face: the kite stares straight at the player.
   const x=tx;
   both(j=>{oval(j*x+9,-6,6,5,'#33183f');oval(j*x+9,-6,4.9,3.9,'#ffffff');oval(j*x+8.2,-5.4,2.4,2.6,'#33183f');
    if(fine)oval(j*x+8.2-j*.8,-6.4,.9,.9,'#ffffff');line([[j*x+3,-10],[j*x+10,-14],[j*x+16,-12]],'#33183f',fine?3:2)});
   blob([[x-9,5],[x,3],[x+9,5],[x+5,13],[x-5,13]],'#33183f');
   if(fine){shape([[x-5.5,6],[x+5.5,6],[x+4,8.6],[x-4,8.6]],'#ffffff');oval(x,11,3,1.5,'#ff5a6c')}
  }},
  drone:{box:[60,30,30],frames:4,rate:7,glass(q){
   both(j=>{for(const [x,y,r] of [[29,-13,17],[39,-3,20]]){
    oval(x,y,r,r*.24,'rgba(220,240,255,.42)');oval(x,y,r*.7,r*.15,'rgba(110,150,200,.4)');
    const a=q/2+x*j,dx=Math.cos(a)*r,dy=Math.sin(a)*r*.24;line([[x-dx,y-dy],[x+dx,y+dy]],'rgba(30,40,80,.75)',2);
   }
    oval(39,8,6,5,j<0?'rgba(255,80,90,.4)':'rgba(80,255,160,.4)');
   });
  },draw(q,turn){
   both(()=>{line([[8,-3],[29,-9]],'#242b4a',4);line([[9,-4],[28,-10]],'#7685ad',1.6);shape([[26.5,-13],[31.5,-13],[31,-6],[27,-6]],'#4a5680')});
   both(()=>{line([[9,9],[14,18]],'#242b4a',2.6);line([[8,19],[19,19]],'#242b4a',3)});
   both(j=>{
    line([[9,2],[39,4]],'#242b4a',7);line([[9,1],[38,3]],j<0?'#dfe8fa':'#a4b3d6',4);
    shape([[35,-3],[43,-3],[42.5,8],[35.5,8]],'#242b4a');shape([[36.4,-1.6],[39.5,-1.6],[39.5,5],[36.8,5]],j<0?'#7685ad':'#4a5680');
    oval(39,8,2.8,2.4,j<0?'#ff3b52':'#2dff94');if(fine)oval(38.4,7.4,1.1,1,'#ffffff');
   });
   const x=turn*2;
   blob([[-19,2],[-14,-10],[0,-15],[14,-10],[19,2],[14,12],[0,14],[-14,12]],'#242b4a');
   blob([[-17,1],[-12,-9],[0,-13],[12,-9],[17,1],[12,10],[0,12],[-12,10]],'#8fa0c8');
   blob([[-17,-1],[-12,-9],[0,-13],[10,-9],[13,-2],[0,0],[-10,1]],'#dfe8fa');
   if(fine){blob([[-11,-5],[-8,-9],[0,-11],[5,-9],[-2,-7]],'#ffffff');shape([[x-3,-13],[x+3,-13],[x+2.4,-7],[x-2.4,-7]],'#ff8a2b');
    both(j=>{line([[j*x+11,-1],[j*x+14,-2]],'#38f0ff',2)})}
   oval(x,3,9.4,8.8,'#242b4a');oval(x,3,7.4,6.9,'#4a5680');oval(x,3,5.8,5.4,'#10142e');
   oval(x-.4,2.6,4,3.8,'#1672d8');oval(x-.8,2,2.4,2.2,'#38f0ff');
   if(fine){oval(x-2.6,.2,1.5,1.3,'#ffffff');oval(x+8,-6,1.4,1.4,Math.sin(q)>0?'#ff3b52':'#7d1a38')}
  }}
 };

 function layer(w,h,s,cx,cy,bank,draw){
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);c.translate(cx,cy);c.rotate(bank);c.scale(s,s);
  palette=new Set();c.save();draw();c.restore();
  return c.getImageData(0,0,w,h);
 }
 const rgb=col=>[1,3,5].map(i=>parseInt(col.slice(i,i+2),16));
 function nearest(cols,r,g,b){
  let best=1e9,pick=0;
  for(let i=0;i<cols.length;i++){
   const n=cols[i],e=(n[0]-r)**2+(n[1]-g)**2+(n[2]-b)**2;
   if(e<best){best=e;pick=n;if(!e)break}
  }
  return pick;
 }
 function render(kind,s,frame,turn,bank){
  const a=art[kind],[hw,up,down]=a.box,cos=Math.cos(bank),sin=Math.abs(Math.sin(bank));
  const cx=Math.ceil((hw*cos+Math.max(up,down)*sin)*s)+2,cy=Math.ceil((up*cos+hw*sin)*s)+2;
  const w=cx*2,h=cy+Math.ceil((down*cos+hw*sin)*s)+2;
  const q=frame/a.frames*tau,img=document.createElement('canvas');img.width=w;img.height=h;
  fine=s>=.25;
  const back=a.glass&&layer(w,h,s,cx,cy,bank,()=>a.glass(q)).data;
  const image=layer(w,h,s,cx,cy,bank,()=>a.draw(q,turn)),d=image.data,cols=[...palette].map(rgb);
  const edge=rgb(a.edge||'#241a3d'),rim=rgb(a.rim||'#fff6dc'),solid=new Uint8Array(w*h);
  for(let i=0,k=3;i<w*h;i++,k+=4)solid[i]=d[k]>110?1:0;
  // The two-pixel margin keeps every neighbour lookup inside the picture.
  for(let i=0,k=0;i<w*h;i++,k+=4){
   if(solid[i]){
    const col=nearest(cols,d[k],d[k+1],d[k+2]);
    // Sunlit edge above and to the left, except on painted outlines.
    const lit=fine&&!(solid[i-w]&&solid[i-1])&&col[0]+col[1]+col[2]>180?.38:0;
    for(let j=0;j<3;j++)d[k+j]=col[j]+(rim[j]-col[j])*lit;
    d[k+3]=255;
   }else if(solid[i-1]||solid[i+1]||solid[i-w]||solid[i+w]){
    d[k]=edge[0];d[k+1]=edge[1];d[k+2]=edge[2];d[k+3]=s<.12?150:255;
   }else if(back&&back[k+3]>40){
    // Clear wings get a soft blue edge so they still show against white clouds.
    const lip=fine&&!(back[k-1]>40&&back[k+7]>40&&back[k+3-w*4]>40&&back[k+3+w*4]>40);
    d[k]=lip?70:back[k];d[k+1]=lip?112:back[k+1];d[k+2]=lip?176:back[k+2];d[k+3]=lip?170:Math.round(back[k+3]/40)*40;
   }else d[k+3]=0;
  }
  img.getContext('2d').putImageData(image,0,0);
  return {img,cx,cy,area:w*h};
 }
 return (kind,x,y,s,{t=0,phase=0,side=1,bank=0}={})=>{
  const a=art[kind];
  // Sizes advance by one pixel when far away and by 5% up close.
  s=clamp(s,.05,2.5);s=s<.5?Math.round(s*40)/40:.5*1.05**Math.round(Math.log(s*2)/Math.log(1.05));
  // Distant ones need fewer poses.
  const far=s<.3,turn=far||side>0?1:-1,skip=far&&a.frames>4?2:1,turns=t*a.rate+phase/tau;
  const frame=Math.floor((turns-Math.floor(turns))*a.frames/skip)*skip;
  const step=far?4:9,tilt=Math.round(clamp(bank,-1.2,1.2)*step)/step,key=[kind,frame,s,turn,tilt].join();
  let pose=cache.get(key);
  if(!pose){
   cache.set(key,pose=render(kind,s,frame,turn,tilt));stored+=pose.area;
   for(const [old,{area}] of cache){if(stored<limit&&cache.size<3000)break;cache.delete(old);stored-=area}
  }
  p.drawImage(pose.img,Math.round(x)-pose.cx,Math.round(y)-pose.cy);
 };
})();
