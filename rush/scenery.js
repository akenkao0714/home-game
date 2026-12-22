'use strict';
// The room sheet has a shared seam at the midpoint. Inset each source by two pixels.
const roomArt=$('#rooms'),skyArt=$('#valley');
const roomNames=['居家客廳','餐廳廚房','學校洗手間','學校教室'];
function drawRoom(chapter){
 if(!roomArt.naturalWidth){rect(0,0,480,270,'#334359');return}
 const w=Math.floor(roomArt.naturalWidth/2),h=Math.floor(roomArt.naturalHeight/2);
 p.drawImage(roomArt,(chapter%2)*w+2,Math.floor(chapter/2)*h+2,w-4,h-4,0,0,480,270);
 grad(0,62,480,185,'#1713270a','#150b2333');
}
function drawValley(t,x=240,y=165,chapter=0){
 if(!skyArt.naturalWidth){grad(0,0,480,270,'#087dea','#a7f9fa');return}
 const offset=(x-240)*.04,v=240-offset,h=201-(y-165)*.025;
 const night=chapter===3,dusk=chapter===2;
 p.save();p.imageSmoothingEnabled=false;
 p.drawImage(skyArt,v-251,h-207,502,282);
 // Tint sky and terrain separately so the horizon stays bright.
 if(chapter){
  p.globalCompositeOperation='multiply';
  grad(0,0,480,270,['','#ffffc3','#ffa496','#38367e'][chapter],['','#ffcf95','#ac587c','#20336a'][chapter]);
  p.globalCompositeOperation='screen';
  grad(0,0,480,h-17,['','#05455d','#431743','#09092b'][chapter],['','#ffd57790','#ff8834','#615aba'][chapter]);
  grad(0,h-17,480,86,['','#ffd57790','#ff8834','#615aba'][chapter],['','#8c310500','#63113022','#132a4222'][chapter]);
  p.globalCompositeOperation='source-over';
 }
 if(night){
  for(let i=0;i<92;i++){
   const xx=(i*173.8)%480-offset*.4,yy=(i*i*17.7)%146+20;
   p.globalAlpha=.6+.38*Math.sin(t*2+i);
   rect(xx,yy,1,1,white);
   if(i%8===0){rect(xx-1,yy,3,1,'#aeccff');rect(xx,yy-1,1,3,white)}
  }
  p.globalAlpha=1;
  glow(v+110,68,48,'#9feeff80');disk(v+110,68,16,'#ddf7ff');
  disk(v+102,63,3,'#bcdcf5');disk(v+112,77,4,'#bcdcf5');disk(v+119,65,2,'#bcdcf5');
 }else if(chapter){
  const xx=v+(dusk?-82:104),yy=dusk?143:69;
  glow(xx,yy,83,'#ffbf50cc');disk(xx,yy,18,'#fffac0');
  if(dusk)for(let i=0;i<4;i++)rect(xx-19,yy+4+i*4,38,1,'#ff9164');
 }
 // Near cloud fragments expand outward past the edges.
 for(let j of [-1,1])for(let i=0;i<4;i++){
  const z=((t*.093+i*.25+j*.06+1)%1)**2;
  const xx=v+j*(70+280*z),yy=h-(40+i*12)*(1+z*1.48);
  p.save();p.translate(xx,yy);p.scale(.2+z,.2+z);
  p.globalAlpha=Math.min(.64,z*6);
  const col=[white,'#fff4b9','#ffbf8f','#998cda'][chapter];
  rect(-46,0,98,3,col);rect(-35,-4,66,4,col);rect(-16,-9,35,5,col);
  rect(-9,-13,16,4,col);rect(-31,-6,9,2,col);rect(37,-4,8,3,col);
  p.restore();
 }
 // Ripples, banks and trees share a perspective fan along the river.
 for(let i=0;i<84;i++){
  const z=((i*.137+t*.48)%1)**3;
  const xx=v+Math.sin(i*12.73)*(12+132*z);
  rect(xx,h+9+61*z,1+z*11,1,night?'#8af8ff9f':dusk?'#ffec88c0':'#deffffce');
 }
 const leaf=['#a4ed28','#ffd339','#ff7451','#52bfbe'][chapter];
 for(const j of [-1,1]){
  for(let i=0;i<24;i++){
   const z=((t*.43+i*.203)%1)**3;
   const xx=v+j*(23+z*237),yy=h+6+z*(72+Math.sin(i*2)*10);
   seg(xx,yy,xx+j*z*12,yy+3*z,leaf,1+z);
  }
  for(let i=0;i<6;i++){
   const z=((t*.26+i/6+j*.04+1)%1)**3;
   const xx=v+j*(51+300*z),yy=h+5+79*z;
   p.save();p.translate(xx,yy);p.scale(j*(.08+z*1.8),.08+z*1.8);
   p.globalAlpha=Math.min(1,z*7);
   const dark=['#075639','#12644a','#591e47','#0b1636'][chapter];
   const mid=['#1c9f42','#76942b','#a83740','#184477'][chapter];
   const shade=['#0a773f','#537338','#802244','#112756'][chapter];
   rect(-2,-20,5,21,dark);rect(-2,-16,1,15,shade);
   for(const [u,b] of [[-1,-30],[-7,-24],[7,-23],[0,-20]]){
    rect(u-9,b-4,19,10,dark);rect(u-6,b-7,13,15,dark);
    rect(u-9,b-5,16,8,shade);rect(u-7,b-8,11,12,shade);
    rect(u-8,b-5,9,6,mid);rect(u-5,b-8,10,5,mid);
    rect(u-10,b-4,4,2,leaf);rect(u-6,b-7,5,3,leaf);rect(u-2,b-9,5,2,leaf);
    rect(u-4,b-2,2,2,leaf);rect(u+3,b-4,3,3,mid);rect(u+6,b,2,2,mid);
   }
   p.restore();
  }
 }
 for(let i=0;i<28;i++){
  const z=((i*.319+t*.55)%1)**3,j=i%2?1:-1;
  const xx=v+j*(32+z*(200+100*Math.sin(i*5))),yy=h+z*(119*Math.cos(i*4)-19);
  p.save();p.translate(xx,yy);p.rotate(t*4+i);
  p.globalAlpha=Math.min(.9,z*4);
  if(night){glow(0,0,8*z,'#75f8ffd0');disk(0,0,1.6*z,'#e6ff91')}
  else{
   poly([[-7*z,0],[0,-3*z],[7*z,0],[0,3*z]],i%3?leaf:'#fff4b7');
   seg(-6*z,0,5*z,0,'#6c62198a');
  }
  p.restore();
 }
 p.restore();
}
const boyPalette={'#':'#140e24',h:'#302741',l:'#51425b',o:'#ff8b0c',a:'#ffca38',t:'#c25219',s:'#ffbf79',d:'#db784d',f:'#ffe0a8',w:'#fff',b:'#245af4',j:'#192b8a',c:'#54caff'};
const boyHead=[
 '.........##..........',
 '...####..#h##...#....',
 '....#ll####lh###h#...',
 '..###hlllhhhlhhh#h#..',
 '.#llhhhhhhhhhhhhh#...',
 '..#hhhhhh###ooooo###.',
 '###hh###ooaaaaoooo#..',
 '.#h##ooaaoottt##hh##.',
 '..#oooot##h##ff#h##..',
 '..#tthh#sh#fsfss#h#..',
 '...##hh#dsff#sfs#s#..',
 '...#dss#dsss#wss#w#..',
 '...#dsshddss##ss###..',
 '....##dhdsdsssssss#..',
 '......##ddsssw##s#...',
 '........#ddssss##....',
 '.........######......'];
const hoodie=[
 '...####...###...',
 '..#cbbc###sb#...',
 '.#cbbjbssssjb#..',
 '.#bbjbbbaajbb#..',
 '..#jbbbbobjbb#..',
 '..#bjbbcobcbb#..',
 '..#bjbbboobbb#..',
 '..#jbjbbobbbj#..',
 '..#jjbbbobjjj#..',
 '..#oooooaoooo#..',
 '...##########...'];
function limb(a,b,c,width,base,light){
 for(const [n,color] of [[width+2,boyPalette['#']],[width,base],[width-2,light]]){
  seg(...a,...b,color,n);seg(...b,...c,color,n);
 }
}
function boyBody(step,lean,flag){
 const k=boyPalette;
 p.save();p.lineCap='round';
 for(let j of [-1,1]){
  const d=j*(4+step),foot=[d,-3+(j<0?Math.min(0,step/2):0)],knee=[d*.75+1,-8];
  limb([j*2,-12],knee,foot,4,k.d,k.s);
  limb([j*2,-12],[j*3,-11],knee,5,'#191738','#3c3a5e');
  rect(foot[0]-2,foot[1]-3,4,2,k.w);
  sprite(['.#####...','#rwrbr#..','#rrwrr##.','#trrrrwr#','#wwwwwww#','.#######.'],foot[0]+1,foot[1]+1,
   {'#':k['#'],r:'#ef3d41',t:'#a41b31',w:k.w,b:'#ffb583'},1,j<0);
 }
 p.translate(lean,0);
 rect(-11,-20,8,10,k['#']);rect(-10,-19,6,8,k.t);rect(-10,-18,4,5,k.o);rect(-9,-18,3,1,k.a);
 rect(-10,-15,5,1,k['#']);rect(-9,-15,1,2,k.a);
 sprite(hoodie,0,-17,k);
 for(let i=0;i<2;i++){
  const end=[-18+2*i,-32+flag+7*i];
  limb([-6,-31],[-12,-33+4*i],end,2.3,k.o,k.a);
 }
 sprite(boyHead,1,-30,k);p.restore();
}
function drawGunner(x,y,aim,walk,fire){
 const side=Math.cos(aim)<0?-1:1,run=walk?Math.sin(walk*15):0;
 p.save();p.translate(Math.round(x),Math.round(y));p.scale(side*.82,.82);
 p.save();p.translate(0,17-Math.abs(run)*1.5);
 boyBody(run*3,0,run*2);p.restore();
 // The tank, supporting hand and muzzle pivot together.
 p.rotate(Math.atan2(Math.sin(aim),Math.abs(Math.cos(aim))));
 p.translate(fire?-1:0,0);
 rect(1,-4,22,9,black);rect(4,-8,13,6,black);
 rect(5,-7,11,4,'#0eb5e7');rect(6,-7,8,1,'#c4ffff');
 rect(2,-2,19,5,'#ed580d');rect(2,-3,19,3,'#ffa91e');rect(6,-2,11,1,'#fff477');
 rect(19,-4,6,8,black);rect(20,-3,4,6,'#1545cb');rect(20,-3,3,2,'#6ef4ff');
 rect(13,2,6,4,black);rect(14,2,4,3,boyPalette.s);
 limb([-5,-2],[-3,4],[6,2],4,boyPalette.d,boyPalette.s);
 rect(-7,-4,6,6,'#152875');rect(-7,-4,5,4,'#306fff');
 if(fire){glow(26,0,10,'#6ff9ffc9');poly([[24,-2],[28,-4],[33,0],[28,4],[24,2]],'#ceffff')}
 p.restore();
}
function drawThrower(x,y,scale,phase,paper){
 const k=boyPalette,ink=k['#'];
 function ease(start,end){
  const q=clamp((phase-start)/(end-start),0,1);
  return q*q*(3-2*q);
 }
 const wind=Math.sin(Math.PI*clamp(phase/.6,0,1)),turn=ease(.31,.72),follow=ease(.72,1);
 const lean=Math.round(4*turn-2-2*wind);
 // Rotate the two segments independently. The wrist trails the elbow until release.
 function reach([x,y],length,degrees){
  const a=degrees*tau/360;
  return [x+length*Math.cos(a),y+length*Math.sin(a)];
 }
 function arm(shoulder,upper,lower){
  const elbow=reach(shoulder,6.5,upper),hand=reach(elbow,5.5,lower);
  for(const [w,col] of [[5,ink],[3.3,k.d],[2,k.s]]){
   seg(...shoulder,...elbow,col,w);
   seg(...elbow,...hand,col,w-.4);
  }
  p.save();p.translate(...shoulder);p.rotate(upper*tau/360);
  seg(0,0,3.5,0,ink,6.2);seg(0,0,3.5,0,k.j,4.6);
  seg(0,-.6,3.5,-.6,k.b,3.5);seg(0,-1.5,3,-1.5,k.c,1);
  rect(3,-2,2,4,k.o);rect(3,-2,2,2,k.a);
  p.restore();
  return hand;
 }
 function palm([x,y],open){
  p.save();p.translate(Math.round(x*scale)/scale,Math.round(y*scale)/scale);p.scale(.5,.5);
  sprite(open?[
   '.....##........','....#ff#..####.','....#sf###fff#.',
   '...#fssffffss##','..#fssssssssss#','..#sssssss####.',
   '..#dsssssssss#.','...#ddssss###..','....##ddds#....','......####.....'
  ]:[
   '..######..','.#ffffss#.','#fssssssd#','#ssddddd#.',
   '#sssffff#.','#dssssss#.','.#ddssss#.','..######..'
  ],0,0,k);
  p.restore();
 }
 p.save();p.translate(Math.round(x),Math.round(y));p.scale(scale,scale);p.lineCap='round';
 disk(0,0,16,'#03223666',2.5);
 p.translate(0,Math.round(7*wind)/scale);
 const grip=arm([lean-1+3.5*turn,-20.5],-167-14*wind+143*turn+39*follow,
  -109-23*wind+75*ease(.49,.72)+28*follow);
 boyBody(4+3*turn,lean,Math.sin(phase*14)*2);
 if(phase<.72){
  // Keep the plane in front of the trailing ribbons but behind the boy's face.
  paper(grip[0]+turn,grip[1]-3.8,1.25-.3*wind,1/scale,.3);
  palm(grip,false);
  sprite(boyHead,lean+1,-30,k);
 }else palm(grip,true);
 const balance=arm([lean-1-3*turn,-19],29+114*turn,-19+188*turn);
 palm(balance,false);
 p.restore();
}
