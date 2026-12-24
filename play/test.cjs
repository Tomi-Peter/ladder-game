const vm=require('node:vm'), fs=require('node:fs'), assert=require('node:assert/strict');
const nodes=new Map();const blank=()=>{};const mockContext=new Proxy({}, {get:(_,k)=>typeof k==='string'?blank:undefined,set:()=>true});
function node(id){if(!nodes.has(id))nodes.set(id,{style:{},textContent:'',innerHTML:'',disabled:false,classList:{toggle:blank,remove:blank},querySelector(){return node(id+'-span')},getContext(){return mockContext},addEventListener:blank});return nodes.get(id)}
const buttons=['arrow','cannon','frost'].map(t=>({...node(t),dataset:{tower:t}}));const sandbox={document:{getElementById:node,querySelectorAll:()=>buttons},localStorage:{getItem:()=>0,setItem:blank},requestAnimationFrame:blank,console,Math,location:{href:'https://example.com/'},navigator:{}};vm.createContext(sandbox);vm.runInContext(fs.readFileSync('game.js','utf8'),sandbox);const run=s=>vm.runInContext(s,sandbox);
for(let i=0;i<3;i++){run(`reset(${i})`);assert.equal(run('tiles.length'),77);assert.equal(run('path.every(t=>t&&t.road)'),true);assert.equal(run('path.every((t,i)=>i===0||Math.hypot(t.x-path[i-1].x,t.y-path[i-1].y)<79)'),true,`route ${i} has nonadjacent path`);assert.equal(run('hp'),20);assert.equal(run('gold'),180);}
run('reset(0); selectTile(tiles.find(t=>!t.road&&!t.deco));');assert.equal(run('gold'),180);assert.equal(run('towers.length'),0);assert.equal(run('$("buildPanel").style.display'),'block');run('$("cancelBuild").onclick()');assert.equal(run('gold'),180);assert.equal(run('towers.length'),0);assert.equal(run('$("buildPanel").style.display'),'none');run('selectTile(tiles.find(t=>!t.road&&!t.deco)); document.querySelectorAll("[data-tower]")[1].onclick()');assert.equal(run('gold'),105);assert.equal(run('towers.length'),1);assert.equal(run('towers[0].type'),'cannon');assert.equal(run('$("buildPanel").style.display'),'none');run('selectTile(towers[0].tile); $("upgradeBtn").onclick()');assert.equal(run('towers[0].level'),2);assert.equal(run('gold'),23);assert.equal(run('$("buildPanel").style.display'),'none');
run('reset(0); build(path[0]);');assert.equal(run('towers.length'),0);assert.equal(run('gold'),180);
run('startWave(); tick(.2)');assert.equal(run('wave'),1);assert.equal(run('enemies.length'),1);run('useSkill("freeze")');assert.equal(run('skills.freeze'),0);assert.equal(run('freezeTimer'),5);run('useSkill("burst")');assert.equal(run('skills.burst'),0);assert.equal(run('kills'),1);
run('reset(0); hp=1; startWave(); for(let i=0;i<4000;i++)tick(.033)');assert.equal(run('phase'),'over');assert.equal(run('hp'),0);
run('reset(0); gold=100000; for(let t of tiles){if(!t.road&&!t.deco){selectedType=t.c%3===0?"cannon":t.c%3===1?"arrow":"frost";build(t); let tw=towers.at(-1); selectedTower=tw; $("upgradeBtn").onclick(); $("upgradeBtn").onclick()}} for(let n=0;n<12;n++){startWave(); for(let i=0;i<10000&&active;i++)tick(.033)}');assert.equal(run('completed'),12);assert.equal(run('phase'),'over');assert.equal(run('hp')>0,true);assert.equal(run('score')>0,true);run('draw()');console.log('PASS: 3 route adjacency, tile selection, cancel, tower build/upgrade, forbidden tile, spawn, skills, loss, full 12-wave win, draw smoke test');

for(const type of ['arrow','cannon','frost']){
 run(`reset(0); makeEnemy('tank'); enemies[0].hp=500; shoot({tile:tiles.find(t=>!t.road&&!t.deco), type:'${type}',level:1},enemies[0]);`);
 assert.equal(run('shots[0].type'),type);assert.equal(run('shots[0].max>=.37'),true);
 assert.equal(run('enemies[0].hp<500'),true);
 if(type==='frost')assert.equal(run('enemies[0].slow'),1.6);
 run('for(let a of [0,.1,.2,.5,.9]){shots[0].t=shots[0].max*(1-a);draw()}');
 run('shots[0].t=shots[0].max; speed=3; tick(.09)');
 assert.ok(Math.abs(run('shots[0].max-shots[0].t')-.03)<1e-9);
}
console.log('PASS: all weapon effects at multiple animation stages, 3x visual-duration independence, damage and frost status');
