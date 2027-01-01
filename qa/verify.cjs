'use strict';
// Game simulation + in-memory integration tests for the actual offline page controller.
const assert=require('assert'), fs=require('fs'),vm=require('vm');
require('../rush/test.js');
require('./climb.cjs');
require('child_process').execFileSync(process.execPath,[require('path').join(__dirname,'zombie.cjs')],{stdio:'inherit'});
const noop=()=>{};
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>ctx)});
function element(){
 return {hidden:false,style:{},dataset:{},getContext:()=>ctx,focus:noop,addEventListener:noop,
 insertAdjacentHTML:noop,setAttribute:noop,querySelector:element,showModal(){this.open=true},close(){this.open=false}};
}
const fields=new Map();
const dom={hidden:false,createElement:element,addEventListener:noop,querySelectorAll:()=>[],
 querySelector(k){if(!fields.has(k))fields.set(k,element());return fields.get(k)}};
const sandbox={document:dom,performance:{now:()=>0},requestAnimationFrame:noop,window:{addEventListener:noop,scrollTo:noop},
 localStorage:{getItem:()=>null,setItem:noop},assert};
const scripts=Array.from(fs.readFileSync('PIXEL RUSH.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
assert.equal(scripts.length,25);
vm.createContext(sandbox);
for(let s of scripts)vm.runInContext(s,sandbox);
vm.runInContext(`
 for(let i=0;i<3;i++){
  commands.select(i);
  assert.equal(level,1);
  commands.start();
  for(let n=1;n<=20;n++){
   assert.equal(level,n);assert.equal(scene,'play');
   assert.equal(game.level,n);assert.equal(game.chapter,Math.floor((n-1)/5));
   assert.equal(game.boss,n%5===0);
   outcome=game.result(true,'ok');finish();
   if(n<20){
    assert.equal(scene,'advance');
    document.hidden=true;frame(100);assert.equal(advanceIn,2.8);
    document.hidden=false;
    for(let j=2;j<=30&&scene==='advance';j++)frame(j*100);
    assert.equal(scene,'play');
   }
  }
  assert.equal(scene,'result');assert.equal(level,20);
  commands.restart();assert.equal(level,1);assert.equal(runScore,0);
  level=12;start();outcome=game.result(false,'fail');finish();
  if(i===2){
   assert(!modal.innerHTML.includes('data-do="start"'));
   assert(modal.innerHTML.includes('data-do="restart"'));
   commands.restart();assert.equal(level,1);assert.equal(game.level,1);
  }else{commands.start();assert.equal(game.level,12)}
  commands.home();commands.select(i);assert.equal(level,1);
 }
 const f1=flight(1,1),f2=flight(1,1);
 for(let i=0;i<235;i++){
  let aim={x:330,y:80};
  f1.step(1/60,{aim,keys:new Set()});
  f2.press('KeyE');f2.press('ShiftLeft');
  f2.step(1/60,{aim,keys:new Set(['KeyA','Space']),fire:true});
 }
 assert.deepStrictEqual(f1.read(),f2.read());
 assert(Math.abs(f1.read().ship.x-330)<1);
`,sandbox);
console.log('Campaign transitions, restarts, pause on hidden, and mouse flight passed.');
