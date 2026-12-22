// Launch once, then answer at 1.5 s. Reserve one replay for exact frame boundaries.
const assert=require('assert'),checks=[],rounds=[],pool=new Set();
let replay=0,blocked,miss;
module.exports={attempts:1,player(g,{level,play}){
 const data={keys:new Set(),aim:{x:240,y:120},fire:false,stick:null};
 const probe=play&&level===1&&replay++===1;
 const frames=[60,61,120,121,179,90];
 let count=0,asked=0,letters=[],options;
 g.press('Space',data);
 return {data,before(frame){
  if(frame===Math.round(60/(1.06+.26*g.rank+.1*g.diff)))g.release('Space');
  if(g.mode()!=='clash')return;
  const {index,prompt,choices,age,results}=g.read();
  if(!prompt){
   assert.equal(choices.length,0);
   if(!play&&!miss)miss=[age,results[index]];
   return;
  }
  const t=Math.round(age*60);
  if(!t){
   if(!index){letters=[];count++}
   letters.push(prompt);options=choices.join('');
   assert.equal(new Set(letters).size,index+1);
   assert.equal(new Set(choices).size,4);assert(choices.includes(prompt));
   for(const ch of choices)pool.add(ch);
  }
  assert.equal(choices.join(''),options);
  if(!play)return;
  if(probe&&asked===5&&t===72){
   g.press('Key'+choices.find(ch=>ch!==prompt),data);
  }
  if(probe&&asked===5&&t===89){
   g.press('Key'+prompt,data);
   blocked=g.read().prompt===prompt;
  }
  if(t===(probe?frames[asked]||90:90)){
   g.press('Key'+prompt,data);g.release('Key'+prompt);
   if(probe&&asked<frames.length)checks.push([t,g.read().results[index]]);
   asked++;
  }
 },after(result){if(result)rounds.push(count)}};
},summary(){return {clashes:[Math.min(...rounds),Math.max(...rounds)]}},
finish(){
 assert.deepStrictEqual(checks,[[60,'PERFECT'],[61,'GOOD'],[120,'GOOD'],[121,'NICE'],[179,'NICE'],[90,'GOOD']]);
 assert(blocked,'wrong key must block for 18 frames');
 assert.deepStrictEqual(miss,[3,'MISS']);
 assert(!pool.has('P'));assert.equal([...pool].sort().join(''),'ABCDEFGHIJKLMNOQRSTUVWXYZ');
}};
