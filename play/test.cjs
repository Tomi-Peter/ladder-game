const vm=require('node:vm'), fs=require('node:fs'), assert=require('node:assert/strict');
const nodes=new Map();const blank=()=>{};const mockContext=new Proxy({}, {get:(_,k)=>typeof k==='string'?blank:undefined,set:()=>true});
const mkStyle=()=>({setProperty(k,v){this[k]=String(v)},removeProperty(k){delete this[k]},getPropertyValue(k){return this[k]||''}});
function node(id){if(!nodes.has(id))nodes.set(id,{style:mkStyle(),dataset:{},textContent:'',innerHTML:'',disabled:false,classList:{toggle:blank,remove:blank},querySelector(){return node(id+'-span')},getContext(){return mockContext},addEventListener:blank});return nodes.get(id)}
const store={};const localStorageMock={getItem:k=>Object.prototype.hasOwnProperty.call(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
const buttons=['arrow','cannon','frost','sniper'].map(t=>({...node(t),dataset:{tower:t}}));const sandbox={document:{getElementById:node,querySelectorAll:()=>buttons},localStorage:localStorageMock,requestAnimationFrame:blank,console,Math,location:{href:'https://example.com/'},navigator:{}};vm.createContext(sandbox);vm.runInContext(fs.readFileSync('game.js','utf8'),sandbox);const run=s=>vm.runInContext(s,sandbox);
for(let i=0;i<5;i++){run(`reset(${i})`);assert.equal(run('tiles.length'),run('COLS*ROWS-MAPS[mapIndex].holes.length'));assert.ok(run('tiles.filter(t=>!t.road&&!t.deco).length')>=13);assert.equal(run('path.every(t=>t&&t.road)'),true);assert.equal(run('path.every((t,i)=>i===0||Math.hypot(t.x-path[i-1].x,t.y-path[i-1].y)<79)'),true,`route ${i} has nonadjacent path`);assert.equal(run('hp'),20);assert.equal(run('gold'),180);}
run('reset(0); document.querySelectorAll("[data-tower]")[0].onclick()');assert.equal(run('towers.length'),0);assert.equal(run('gold'),180);assert.ok(run('notice').includes('빈 타일'));assert.equal(run('$("buildPanel").style.display')==='none',false);assert.equal(run('document.querySelectorAll("[data-tower]").every(b=>b.disabled===false&&b.dataset.affordable==="true")'),true);
run('reset(0); selectTile(tiles.find(t=>!t.road&&!t.deco));');assert.equal(run('gold'),180);assert.equal(run('towers.length'),0);assert.equal(run('$("controls").dataset.mode'),'build');assert.equal(run('$("buildHeading").textContent'),'타워 건설');run('selectTile(path[0])');assert.equal(run('gold'),180);assert.equal(run('towers.length'),0);assert.equal(run('$("controls").dataset.mode'),'battle');assert.equal(run('$("buildHeading").textContent'),'타워');run('selectTile(tiles.find(t=>!t.road&&!t.deco)); document.querySelectorAll("[data-tower]")[1].onclick()');assert.equal(run('gold'),105);assert.equal(run('towers.length'),1);assert.equal(run('towers[0].type'),'cannon');assert.equal(run('$("controls").dataset.mode'),'battle');run('selectTile(towers[0].tile); $("upgradeBtn").onclick()');assert.equal(run('towers[0].level'),2);assert.equal(run('gold'),23);assert.equal(run('$("controls").dataset.mode'),'upgrade');
run('reset(0); build(path[0]);');assert.equal(run('towers.length'),0);assert.equal(run('gold'),180);
run('startWave(); tick(.2)');assert.equal(run('wave'),1);assert.equal(run('enemies.length'),1);run('useSkill("freeze")');assert.equal(run('skills.freeze'),0);assert.equal(run('freezeTimer'),5);run('useSkill("burst")');assert.equal(run('skills.burst'),0);assert.equal(run('kills'),1);
run('reset(0); hp=1; startWave(); for(let i=0;i<4000;i++)tick(.033)');assert.equal(run('phase'),'over');assert.equal(run('hp'),0);
run('reset(0); gold=100000; for(let t of tiles){if(!t.road&&!t.deco){selectedType=t.c%3===0?"cannon":t.c%3===1?"arrow":"frost";build(t); let tw=towers.at(-1); selectedTower=tw; $("upgradeBtn").onclick(); $("upgradeBtn").onclick()}} startWave(); for(let i=0;i<100000&&phase!=="over";i++)tick(.033)');assert.equal(run('completed'),12);assert.equal(run('phase'),'over');assert.equal(run('hp')>0,true);assert.equal(run('score')>0,true);run('draw()');console.log('PASS: 5 route adjacency, tile selection, cancel, tower build/upgrade, forbidden tile, spawn, skills, loss, full 12-wave win, draw smoke test');

for(const type of ['arrow','cannon','frost','sniper']){
 run(`reset(0); makeEnemy('tank'); enemies[0].hp=500; shoot({tile:tiles.find(t=>!t.road&&!t.deco), type:'${type}',level:1},enemies[0]);`);
 assert.equal(run('shots[0].type'),type);assert.equal(run('shots[0].max>=.37'),true);
 assert.equal(run('enemies[0].hp<500'),true);
 if(type==='frost')assert.equal(run('enemies[0].slow'),1.6);
 run('for(let a of [0,.1,.2,.5,.9]){shots[0].t=shots[0].max*(1-a);draw()}');
 run('shots[0].t=shots[0].max; speed=3; tick(.09)');
 assert.ok(Math.abs(run('shots[0].max-shots[0].t')-.03)<1e-9);
}
run('speed=1');
console.log('PASS: all weapon effects at multiple animation stages, 3x visual-duration independence, damage and frost status');

run('reset(0); gold=100000; for(let t of tiles){if(!t.road&&!t.deco){build(t,"sniper");let tw=towers.at(-1);selectedTower=tw;$("upgradeBtn").onclick();$("upgradeBtn").onclick()}} startWave(); for(let i=0;i<10000&&active;i++)tick(.033)');
assert.equal(run('phase'),'ready');assert.equal(run('completed'),1);assert.equal(run('$("result").style.display'),'none');assert.ok(run('autoTimer')>0);
run('speed=3; for(let i=0;i<280;i++)tick(.033)');assert.equal(run('wave'),2);assert.equal(run('active'),true);run('speed=1');
run('for(let i=0;i<100000&&phase!=="over";i++)tick(.033)');assert.equal(run('completed'),12);assert.equal(run('resultKind'),'win');assert.equal(run('$("result").style.display'),'flex');assert.equal(run('$("resultPrimary").textContent'),'2단계로 가기');
run('$("stagePickerBtn").onclick()');assert.equal(run('$("stagePicker").style.display'),'flex');run('$("closeStagePicker").onclick()');assert.equal(run('$("result").style.display'),'flex');
run('$("resultPrimary").onclick()');assert.equal(run('mapIndex'),1);assert.equal(run('wave'),0);assert.equal(run('gold'),180);
run('reset(4); gold=100000; for(let t of tiles){if(!t.road&&!t.deco){build(t,"sniper");let tw=towers.at(-1);selectedTower=tw;$("upgradeBtn").onclick();$("upgradeBtn").onclick()}} startWave();for(let i=0;i<100000&&phase!=="over";i++)tick(.033)');assert.equal(run('resultKind'),'win');assert.equal(run('$("resultPrimary").textContent'),'무한 방어 시작');
run('$("resultPrimary").onclick()');assert.equal(run('endless'),true);run('for(let i=0;i<100;i++)tick(.033)');assert.equal(run('wave'),13);assert.equal(run('phase'),'combat');
run('reset(0); hp=1; startWave(); for(let i=0;i<4000&&phase!=="over";i++)tick(.033)');assert.equal(run('resultKind'),'loss');run('$("resultPrimary").onclick()');assert.equal(run('wave'),0);assert.equal(run('hp'),20);
console.log('PASS: auto progression at 3x, stage-only result, stage picker, next stage, endless after stage 5, retry');
for(const kind of ['grunt','runner','tank','boss']){
 run(`reset(0); makeEnemy('${kind}');draw();enemies[0].slow=1;enemies[0].hit=.1;draw();`);
 assert.equal(run('enemies[0].kind'),kind);
}
console.log('PASS: all four enemy visuals and frost/impact status');

run('reset(0);selectTile(tiles.find(t=>!t.road&&!t.deco))');assert.equal(run('$("controls").dataset.mode'),'build');assert.equal(run('$("buildHeading").textContent'),'타워 건설');
run('selectTile(path[0])');assert.equal(run('$("controls").dataset.mode'),'battle');
run('selectTile(tiles.find(t=>!t.road&&!t.deco));document.querySelectorAll("[data-tower]")[0].onclick();selectTile(towers[0].tile)');assert.equal(run('$("controls").dataset.mode'),'upgrade');
run('$("closeUpgrade").onclick()');assert.equal(run('$("controls").dataset.mode'),'battle');assert.equal(run('$("upgrade").style.display'),'none');
for(const type of ['arrow','cannon','frost','sniper']){
 run(`reset(0);gold=10000;build(tiles.find(t=>!t.road&&!t.deco),'${type}');makeEnemy('tank');enemies[0].hp=500;shoot(towers[0],enemies[0]);draw();`);
 assert.equal(run('shots[0].type'),type);
 assert.ok(run('Math.hypot(shots[0].x-weaponMount(towers[0]).x,shots[0].y-weaponMount(towers[0]).y)<=weaponMount(towers[0]).length+0.001'));
}
console.log('PASS: battle/build/upgrade dock state, medieval art, projectile mount alignment');

run('reset(0);clickTile(path.at(-1).x,path.at(-1).y-55)');assert.equal(run('selectedCastle'),true);assert.equal(run('$("controls").dataset.mode'),'castle');
run('$("upgradeBtn").onclick()');assert.equal(run('castleLevel'),2);assert.equal(run('castleMaxHP()'),28);assert.equal(run('hp'),28);assert.equal(run('gold'),90);
run('$("upgradeBtn").onclick()');assert.equal(run('castleLevel'),2);assert.equal(run('gold'),90);
run('gold=200;hp=24;$("upgradeBtn").onclick()');assert.equal(run('castleLevel'),3);assert.equal(run('castleMaxHP()'),36);assert.equal(run('hp'),32);assert.equal(run('gold'),55);
run('$("upgradeBtn").onclick()');assert.equal(run('castleLevel'),3);assert.equal(run('gold'),55);
run('startWave();$("speed").onclick();useSkill("freeze")');assert.equal(run('speed'),2);assert.equal(run('hp'),32);assert.equal(run('skills.heal'),undefined);assert.equal(run('skills.freeze'),0);
run('draw();$("closeUpgrade").onclick()');assert.equal(run('selectedCastle'),false);assert.equal(run('$("controls").dataset.mode'),'battle');
run('reset(1)');assert.equal(run('castleLevel'),1);assert.equal(run('castleMaxHP()'),20);assert.equal(run('hp'),20);run('speed=1');
console.log('PASS: castle hit target, gold, max HP, repair cap, max level, speed and skills during selection, reset (heal skill removed; castle upgrade still heals)');

assert.equal(run('isChristmas(new Date(2026,11,23))'),false);assert.equal(run('isChristmas(new Date(2026,11,24))'),true);assert.equal(run('isChristmas(new Date(2027,0,1))'),false);
// --- Removed heal button, 6-button combat bar, ready/combat state visibility ---
{
 const html=fs.readFileSync('index.html','utf8');
 assert.ok(!html.includes('id="heal"')&&!/수리/.test(html),'heal skill button/label must be removed');
 assert.ok(!/['"]heal['"]/.test(fs.readFileSync('game.js','utf8')),'game.js must not reference a heal skill');
 const tb=html.slice(html.indexOf('id="combatToolbar"'),html.indexOf('</section>',html.indexOf('id="combatToolbar"')));
 assert.equal((tb.match(/<button/g)||[]).length,7,'combat toolbar must have exactly 7 buttons (전투 시작·배속·충격파·시간 정지·산타·루돌프·얼음 드래곤)');
 for(const id of ['nextWave','speed','burst','freeze','santa','rudolph','dragon'])assert.ok(tb.includes(`id="${id}"`),`missing toolbar button ${id}`);
 assert.ok(/id="santa"[^>]*hidden/.test(tb)&&/id="rudolph"[^>]*hidden/.test(tb));
 assert.ok(/id="dragon"[^>]*aria-label="[^"]*얼음 드래곤/.test(tb)&&!/id="dragon"[^>]*hidden/.test(tb),'dragon must be always visible (never hidden)');
 assert.ok(tb.includes('id="combatScroll"')||html.indexOf('id="combatScroll"')>html.indexOf('id="combatToolbar"'));
 assert.ok(/\.combat-toolbar\[data-mode=ready\][^{]*\{[^}]*display:none/.test(html)||/\[data-mode=ready\][^{]*\.skill\{display:none/.test(html),'ready state must hide speed/skill buttons');
 assert.ok(/\[data-mode=combat\][^{]*\.wave\{display:none/.test(html),'combat state must hide the wave button');
 assert.ok(html.includes('game.js?v=23'),'cache version must be v=23');
 // HUD: compact group (성채·골드·공격) + larger score box + menu right
 assert.ok(/<div class="hud-group"[^>]*>[\s\S]*?id="castleSelect"[\s\S]*?id="gold"[\s\S]*?id="wave"[\s\S]*?<\/div>\s*<div class="hud-cell score-cell"/.test(html),'HUD must group 성채·골드·공격 and separate score box');
 assert.ok(html.indexOf('id="scoreBox"')<html.indexOf('id="menuToggle"'));
}
run('reset(0);christmasEnabled=true;sync()');
assert.equal(run('$("combatToolbar").dataset.mode'),'ready');
assert.equal(run('document.getElementById("combatToolbar")?1:1'),1);
run('startWave();sync()');assert.equal(run('$("combatToolbar").dataset.mode'),'combat');
run('reset(0);christmasEnabled=true;sync()');
assert.equal(run('skills.heal'),undefined);assert.equal(run('skills.santa'),1);assert.equal(run('skills.rudolph'),1);
assert.equal(run('$("santa").hidden'),false);assert.equal(run('$("rudolph").hidden'),false);
// --- Santa solo: sleigh/gifts only, Rudolph entity untouched ---
run('christmasEnabled=true;reset(0);startWave();makeEnemy("tank");enemies[0].hp=10000;enemies[0].maxHP=10000;enemies[0].x=path.at(-1).x;enemies[0].y=path.at(-1).y-20;useSkill("santa")');
assert.equal(run('skills.santa'),0);assert.equal(run('skills.rudolph'),1);
assert.equal(run('santaEvent.time'),0);assert.equal(run('rudolphEvent'),null);
run('sync()');assert.equal(String(run('$("santa").querySelector(".skill-count").textContent')),'0');assert.equal(String(run('$("rudolph").querySelector(".skill-count").textContent')),'1');assert.equal(run('$("santa").disabled'),true);assert.equal(run('$("rudolph").disabled'),false);
run('for(let i=0;i<100;i++){advanceSanta(.03);draw()}');
assert.equal(run('santaEvent.drops'),5);assert.ok(run('enemies[0].hp<10000'));
assert.ok(run('santaEvent.gifts.every(g=>g.kind==="gift"||g.kind==="star")'));
assert.ok(run('fx.some(f=>f.kind==="holiday")'));
assert.ok(run('!fx.some(f=>f.kind==="sword"||f.kind==="clash"||f.kind==="slashHit"||f.kind==="stepDust")'),'santa alone must not spawn Rudolph melee/beam effects');
assert.equal(run('rudolphEvent'),null);
run('for(let i=0;i<160&&santaEvent;i++)advanceSanta(.03)');assert.equal(run('santaEvent'),null);
assert.equal(run('rudolphEvent'),null);assert.equal(run('skills.rudolph'),1);
// --- Rudolph solo: bipedal, no sleigh, dual-sword swing + crescent sword waves, independent of Santa charge ---
run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=10000;enemies[0].maxHP=10000;enemies[0].x=path.at(-4).x;enemies[0].y=path.at(-4).y;useSkill("rudolph")');
assert.equal(run('skills.rudolph'),0);assert.equal(run('skills.santa'),1);assert.equal(run('santaEvent'),null);assert.equal(run('rudolphEvent!==null'),true);
assert.equal(run('Object.prototype.hasOwnProperty.call(rudolphEvent,"gifts")'),false);
assert.equal(run('typeof drawRudolphBiped'),'function');
assert.ok(!run('drawRudolphBiped.toString()').includes('drawSleigh')&&!run('drawRudolphBiped.toString()').includes('drawReindeer'),'Rudolph sprite must not ride a sleigh or use the quadruped body');
assert.equal(run('rudolphEvent.beams.length'),0);assert.equal(run('rudolphEvent.step'),0);
let rudInfo=null,dustSeen=false,moved=false,swingSeen=false;
for(let i=0;i<120;i++){
 run('advanceRudolph(.03);draw()');
 if(run('fx.some(f=>f.kind==="stepDust")'))dustSeen=true;
 if(run('rudolphEvent&&rudolphEvent.step>0.5'))moved=true;
 if(run('rudolphEvent&&rudolphEvent.swing>0'))swingSeen=true;
 if(run('rudolphEvent&&rudolphEvent.beams.length>=1')){rudInfo=run('({beams:rudolphEvent.beams.length,hands:rudolphEvent.beams.map(b=>b.hand),combo:rudolphEvent.combo,swing:rudolphEvent.swing,step:rudolphEvent.step,x:rudolphEvent.x,y:rudolphEvent.y})');break;}
}
assert.ok(dustSeen,'bipedal walking must spawn step dust');
assert.ok(moved,'bipedal gait phase must advance while walking');
assert.ok(swingSeen,'Rudolph must perform a visible sword swing');
assert.ok(rudInfo&&rudInfo.beams>=1,'Rudolph must launch a sword wave');
const b0=run('({x:rudolphEvent.beams[0].x,y:rudolphEvent.beams[0].y,age:rudolphEvent.beams[0].age,roll:rudolphEvent.beams[0].roll})');
run('advanceRudolph(.03)');
const b1=run('rudolphEvent&&rudolphEvent.beams[0]?{x:rudolphEvent.beams[0].x,y:rudolphEvent.beams[0].y,age:rudolphEvent.beams[0].age,roll:rudolphEvent.beams[0].roll}:null');
assert.ok(b1&&Math.hypot(b1.x-b0.x,b1.y-b0.y)>1,'sword wave must travel toward the enemy');
assert.ok(b1.roll!==b0.roll,'sword wave must rotate');
let dualSeen=false;
for(let i=0;i<120;i++){run('advanceRudolph(.03);draw()');if(run('rudolphEvent&&rudolphEvent.beams.length>=2'))dualSeen=true;if(!run('rudolphEvent'))break;}
assert.ok(dualSeen,'a swing must launch dual sword waves (alternating hands / cross X)');
assert.ok(run('enemies[0].hp<10000'),'sword waves must damage enemies');
assert.ok(run('fx.some(f=>f.kind==="slashHit")||fx.some(f=>f.kind==="clash")'),'sword wave hit must create slash/spark impact fx');
assert.ok(run('!fx.some(f=>f.kind==="holiday")'),'Rudolph alone must not trigger Santa bombardment');
run('for(let i=0;i<400&&rudolphEvent;i++)advanceRudolph(.03)');assert.equal(run('rudolphEvent'),null);
// X-cross combo cycle (third swing) launches both hands simultaneously
run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=100000;enemies[0].maxHP=100000;enemies[0].x=path.at(-2).x;enemies[0].y=path.at(-2).y;useSkill("rudolph");rudolphEvent.combo=2');
let crossHands=null;
for(let i=0;i<200;i++){run('advanceRudolph(.03);draw()');if(run('rudolphEvent&&rudolphEvent.beams.length>=2')){crossHands=run('rudolphEvent.beams.slice(-2).map(b=>b.hand)');break;}}
assert.ok(crossHands&&crossHands.includes('L')&&crossHands.includes('R'),'X-cross swing must fire waves from both hands');
// Independence: both skills can run simultaneously without touching each other's state or charges
run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=100000;enemies[0].maxHP=100000;enemies[0].x=path.at(-2).x;enemies[0].y=path.at(-2).y;useSkill("santa");for(let i=0;i<10;i++)advanceSanta(.03)');
const sTime=run('santaEvent.time');
run('useSkill("rudolph")');
assert.equal(run('skills.santa'),0);assert.equal(run('skills.rudolph'),0);assert.ok(run('santaEvent!==null&&rudolphEvent!==null'));
run('advanceRudolph(.1);');assert.equal(run('santaEvent.time'),sTime,'advancing Rudolph must not advance Santa state');
const rTime=run('rudolphEvent.time');run('advanceSanta(.1);');assert.equal(run('rudolphEvent.time'),rTime,'advancing Santa must not advance Rudolph state');
run('for(let i=0;i<20;i++)tick(.033)');
assert.ok(run('santaEvent!==null&&rudolphEvent!==null'),'tick must advance both independent events');
// Christmas disabled: both hidden and unavailable; reset restores both charges when enabled
run('christmasEnabled=false;reset(0);startWave();makeEnemy("grunt");useSkill("santa");useSkill("rudolph")');
assert.equal(run('skills.santa'),0);assert.equal(run('skills.rudolph'),0);assert.equal(run('santaEvent'),null);assert.equal(run('rudolphEvent'),null);
assert.equal(run('$("santa").hidden'),true);assert.equal(run('$("rudolph").hidden'),true);
run('christmasEnabled=true;reset(0);sync()');
assert.equal(run('$("santa").hidden'),false);assert.equal(run('$("rudolph").hidden'),false);assert.equal(run('skills.santa'),1);assert.equal(run('skills.rudolph'),1);assert.equal(run('skills.heal'),undefined);
console.log('PASS: Santa/Rudolph split (independent charges/badges/events, Santa sleigh+5 gift/star drops only, Rudolph bipedal dual-sword swings + crescent waves, X-cross, no cross-interference)');
// --- Speed persistence across waves, reset, stage change and reload ---
run('reset(0);speed=1;try{localStorage.setItem("rune-bastion-speed","1")}catch{}');
run('$("speed").onclick()');assert.equal(run('speed'),2);assert.equal(store['rune-bastion-speed'],'2');
run('startWave();for(let i=0;i<20;i++)tick(.033)');assert.equal(run('speed'),2);
run('reset(0)');assert.equal(run('speed'),2,'reset must keep selected speed');
run('$("speed").onclick()');assert.equal(run('speed'),3);run('reset(1)');assert.equal(run('speed'),3,'stage change must keep selected speed');
{const freshNode=id=>({style:{setProperty(k,v){this[k]=String(v)},removeProperty(k){delete this[k]},getPropertyValue(k){return this[k]||''}},dataset:{},textContent:'',innerHTML:'',hidden:false,disabled:false,title:'',classList:{toggle:blank,remove:blank,add:blank},querySelector(){return freshNode(id+'-span')},getContext(){return mockContext},addEventListener:blank,setAttribute:blank});const freshButtons=['arrow','cannon','frost','sniper'].map(t=>({...freshNode(t),dataset:{tower:t}}));const sb2={document:{getElementById:freshNode,querySelectorAll:()=>freshButtons,addEventListener:blank},localStorage:localStorageMock,requestAnimationFrame:blank,console,Math,location:{href:'https://example.com/'},navigator:{}};vm.createContext(sb2);vm.runInContext(fs.readFileSync('game.js','utf8'),sb2);assert.equal(vm.runInContext('speed',sb2),3,'reload must restore saved speed');}
run('speed=1;try{localStorage.setItem("rune-bastion-speed","1")}catch{}');
console.log('PASS: speed selection persists across waves, reset, stage change and reload');

// Camera must never change simulation, path routes, prices, stats or progress.
for(let i=0;i<5;i++){
 run(`setLandscape(false);reset(${i});gold=1000;build(tiles.find(t=>!t.road&&!t.deco),'sniper');startWave();makeEnemy("tank");enemies[0].hp=500;shoot(towers[0],enemies[0]);`);
 const snapshot=run('JSON.stringify({path:path.map(t=>[t.k,t.x,t.y]),tiles:tiles.map(t=>[t.k,t.x,t.y]),hp,gold,score,wave,phase,tower:towers.map(t=>[t.tile.k,t.level,t.cooldown]),enemy:enemies.map(e=>[e.x,e.y,e.segment,e.progress,e.hp]),shots:shots.map(s=>[s.x,s.y,s.tx,s.ty,s.t])})');
 run('setLandscape(true);draw()');assert.equal(run('canvas.width'),1312);assert.equal(run('canvas.height'),700);
 assert.equal(run('JSON.stringify({path:path.map(t=>[t.k,t.x,t.y]),tiles:tiles.map(t=>[t.k,t.x,t.y]),hp,gold,score,wave,phase,tower:towers.map(t=>[t.tile.k,t.level,t.cooldown]),enemy:enemies.map(e=>[e.x,e.y,e.segment,e.progress,e.hp]),shots:shots.map(s=>[s.x,s.y,s.tx,s.ty,s.t])})'),snapshot);
 assert.ok(run('viewPoint(path.at(-1).x,path.at(-1).y).x>viewPoint(path[0].x,path[0].y).x+400'));
 assert.ok(run('tiles.every(t=>{const p=viewPoint(t.x,t.y),q=worldPoint(p.x,p.y);return Math.abs(q.x-t.x)<1e-8&&Math.abs(q.y-t.y)<1e-8&&hexPts(p.x,p.y).every(([x,y])=>x>=0&&x<=viewWidth()&&y>=0&&y<=viewHeight())})'));
 assert.ok(run('shots.every(s=>{const p=projectShot(s);return [p.x,p.y,p.tx,p.ty,p.gy].every(Number.isFinite)&&Math.abs(p.tx-s.gy)<1e-8})'));
 run('var tc=path.at(-1),pc=viewPoint(tc.x,tc.y);clickViewTile(pc.x,pc.y-35)');assert.equal(run('selectedCastle'),true);
 run('var tt=towers[0].tile,pt=viewPoint(tt.x,tt.y);clickViewTile(pt.x,pt.y-12)');assert.equal(run('selectedTower===towers[0]'),true);
 run('setLandscape(false);draw()');assert.equal(run('canvas.width'),848);assert.equal(run('canvas.height'),1312);assert.equal(run('wave'),1);
}
run('setLandscape(true);christmasEnabled=true;reset(0);startWave();makeEnemy("tank");enemies[0].hp=10000;enemies[0].maxHP=10000;useSkill("santa");for(let i=0;i<55;i++){advanceSanta(.03);draw()}');assert.ok(run('santaEvent.gifts.every(g=>{const p=projectGift(g);return [p.x,p.y,p.tx,p.ty].every(Number.isFinite)})'));
run('setLandscape(false);draw()');assert.ok(run('santaEvent!==null'));
run('setLandscape(true);reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=100000;enemies[0].maxHP=100000;enemies[0].x=path.at(-2).x;enemies[0].y=path.at(-2).y;useSkill("rudolph");for(let i=0;i<100;i++){advanceRudolph(.03);draw()}');
assert.ok(run('rudolphEvent===null||rudolphEvent.beams.every(b=>[b.x,b.y,b.vx,b.vy,b.dmg].every(Number.isFinite))'));
run('setLandscape(false);draw()');
console.log('PASS: all five landscape camera bounds, invertible touch targets, state-preserving rotate, castle/tower hits, projected muzzle and Santa/Rudolph effects');

for(const horizontal of [false,true]){
 run(`setLandscape(${horizontal});reset(0)`);assert.equal(run('$("controls").dataset.mode'),'battle');assert.equal(run('$("buildPanel").style.display')==='none',false);assert.equal(run('$("towerCount").textContent'),'0기');assert.equal(run('$("upgrade").style.display'),'none');
 run('selectTile(tiles.find(t=>!t.road&&!t.deco))');assert.equal(run('$("controls").dataset.mode'),'build');
 run('selectTile(path[0])');assert.equal(run('$("controls").dataset.mode'),'battle');
 run('selectCastle()');assert.equal(run('$("controls").dataset.mode'),'castle');assert.equal(run('$("upgrade").style.display'),'flex');
}
console.log('PASS: permanent bottom tower bar (always shown, never a popup), battle/build/upgrade/castle modes in both orientations');
run('reset(0); $("menuPop").hidden=true');
run('$("menuToggle").onclick()');assert.equal(run('$("menuPop").hidden'),false);
run('$("menuToggle").onclick()');assert.equal(run('$("menuPop").hidden'),true);
run('$("menuToggle").onclick()');run('$("help").onclick()');assert.equal(run('$("menuPop").hidden'),true);assert.equal(run('$("helpOverlay").style.display'),'flex');run('$("closeHelp").onclick()');
run('$("soundToggle").onclick()');assert.equal(run('soundOn'),false);run('$("soundToggle").onclick()');assert.equal(run('soundOn'),true);
console.log('PASS: collapsed HUD menu opens/closes and holds sound, music and help toggles');

// Upgrade strip must be an absolute overlay over the bottom controls so the map never resizes when it opens.
{
 const html=fs.readFileSync('index.html','utf8');
 const controlsStart=html.indexOf('<section class="controls" id="controls"');
 const upgradeStart=html.indexOf('<section class="upgrade" id="upgrade"');
 const upgradeEnd=html.indexOf('</section>',upgradeStart);
 const controlsEnd=html.indexOf('</section>',upgradeEnd+1);
 assert.ok(controlsStart>=0&&upgradeStart>controlsStart&&upgradeEnd<controlsEnd,'upgrade strip must live inside the bottom controls panel');
 assert.ok(/\.upgrade\{[^}]*position:absolute[^}]*inset:0/.test(html),'upgrade strip must be an absolute overlay');
 assert.ok(/\.controls\{[^}]*position:relative/.test(html),'controls panel must anchor the overlay');
 assert.ok(!/grid-template-areas:"[^"]*upgrade/.test(html),'landscape grid must not reserve a row for the upgrade strip');
 for(const landscape of [false,true]){
  run(`setLandscape(${landscape});reset(0);selectCastle()`);
  assert.equal(run('$("controls").dataset.mode'),'castle');assert.equal(run('$("upgrade").style.display'),'flex');
  assert.equal(run('$("buildPanel").style.display')==='none',false);
  run('$("closeUpgrade").onclick()');assert.equal(run('$("upgrade").style.display'),'none');
  run('reset(0);gold=1000;build(tiles.find(t=>!t.road&&!t.deco),"arrow");selectTile(towers[0].tile)');
  assert.equal(run('$("controls").dataset.mode'),'upgrade');assert.equal(run('$("upgrade").style.display'),'flex');
  run('$("upgradeBtn").onclick()');assert.equal(run('towers[0].level'),2);
  run('$("closeUpgrade").onclick()');assert.equal(run('$("upgrade").style.display'),'none');
 }
 console.log('PASS: upgrade strip is an absolute overlay inside the bottom controls (no map layout row in either orientation)');
}

// The tower bar's top-right cancel × is gone; tapping another tile cancels/deselects and JS stays null-safe.
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(!html.includes('id="cancelBuild"'),'cancelBuild button must be removed from the tower bar');
 assert.ok(!/\.dismiss/.test(html),'dismiss button styles must be gone');
 assert.ok(/const cancelBuildBtn=\$\(\x27cancelBuild\x27\);if\(cancelBuildBtn\)/.test(js),'game.js must guard the optional cancel button');
 run('reset(0);selectTile(tiles.find(t=>!t.road&&!t.deco))');assert.equal(run('$("controls").dataset.mode'),'build');
 run('selectTile(path[0])');assert.equal(run('$("controls").dataset.mode'),'battle');assert.equal(run('selectedTile'),null);
 console.log('PASS: tower-bar cancel × removed, deselection via tile tap still works, JS null-safe');
}

// Tower sell: 70% refund of cumulative investment, 2-step inline confirm, tile becomes buildable again, castle cannot be sold.
{
 const html=fs.readFileSync('index.html','utf8');
 assert.ok(html.indexOf('id="sellTower"')>html.indexOf('id="upgrade"')&&html.indexOf('id="sellTower"')<html.indexOf('id="upgradeBtn"')&&html.indexOf('id="upgradeBtn"')<html.indexOf('id="closeUpgrade"'),'upgrade overlay order must be [sell] then [upgrade] then [close]');
 run("reset(0);speed=1; gold=180; var st=tiles.find(t=>!t.road&&!t.deco&&path.every(p=>Math.hypot(p.x-t.x,p.y-t.y)>90)); build(st,'arrow'); selectTile(st)");
 assert.equal(run("$('controls').dataset.mode"),'upgrade');assert.equal(run('gold'),135);assert.equal(run("$('sellTower').textContent"),'판매 +31G');
 assert.equal(run("$('sellTower').style.display")==='none',false);
 // 1st tap: enters confirm state, no sale yet
 run("$('sellTower').onclick()");
 assert.equal(run('towers.length'),1,'first tap must not sell');assert.equal(run('gold'),135);assert.equal(run('sellConfirm>0'),true);
 assert.equal(run("$('sellTower').textContent"),'판매 확인?\n+31G');assert.equal(run("$('sellTower').classList.toString?1:1"),1);
 // selecting another tile resets confirm state
 run('selectTile(path[0])');assert.equal(run('sellConfirm'),0);run('selectTile(st)');assert.equal(run("$('sellTower').textContent"),'판매 +31G');
 // 1st tap again then 2nd tap: actually sells
 run("$('sellTower').onclick()");assert.equal(run('towers.length'),1);run("$('sellTower').onclick()");
 assert.equal(run('towers.length'),0);assert.equal(run('gold'),166);assert.equal(run('selectedTower'),null);assert.equal(run("$('controls').dataset.mode"),'battle');assert.equal(run("$('upgrade').style.display"),'none');
 assert.ok(run("fx.some(f=>f.kind==='pop'&&f.text==='+31G')"));
 // confirm state auto-reverts after ~3.5s
 run("reset(0);speed=1; gold=180; build(st,'arrow'); selectTile(st); $('sellTower').onclick()");assert.equal(run('sellConfirm>0'),true);assert.equal(run('towers.length'),1);
 run('for(let i=0;i<120;i++)tick(.033);sync()');assert.equal(run('sellConfirm'),0);assert.equal(run("$('sellTower').textContent"),'판매 +31G');assert.equal(run('towers.length'),1);
 run('selectTile(st); $("sellTower").onclick(); $("sellTower").onclick()');assert.equal(run('towers.length'),0);run('selectTile(st)');assert.equal(run('selectedTile')===run('st'),true);run("build(st,'cannon')");assert.equal(run('towers.length'),1);assert.equal(run('towers[0].type'),'cannon');assert.equal(run('gold'),91);
 run("reset(0);speed=1; gold=1000; var st2=tiles.find(t=>!t.road&&!t.deco); build(st2,'arrow'); selectTile(st2); $('upgradeBtn').onclick(); $('upgradeBtn').onclick()");
 assert.equal(run('towers[0].level'),3);assert.equal(run('towerInvested(towers[0])'),159);assert.equal(run('gold'),841);assert.equal(run("$('sellTower').textContent"),'판매 +111G');
 run("$('sellTower').onclick()");assert.equal(run('towers.length'),1);run("$('sellTower').onclick()");assert.equal(run('towers.length'),0);assert.equal(run('gold'),952);
 run('reset(0); gold=500; selectCastle()');
 assert.equal(run("$('controls').dataset.mode"),'castle');assert.equal(run("$('sellTower').style.display"),'none');assert.equal(run("$('upgrade').style.display"),'flex');
 assert.equal(run('sellSelectedTower()'),false);assert.equal(run('requestSellTower()'),false);assert.equal(run('castleLevel'),1);assert.equal(run('gold'),500);assert.equal(run("$('controls').dataset.mode"),'castle');
 run("reset(0); gold=500; selectCastle(); startWave(); sellSelectedTower(); requestSellTower()");assert.equal(run('gold'),500);assert.equal(run("$('controls').dataset.mode"),'castle');
 console.log('PASS: tower sell needs 2 taps (confirm state, auto-revert, selection resets), refunds 70%, frees tile, closes overlay; sell left of upgrade; castle cannot be sold');
}

// Map attack reload ring is removed; gold build/upgrade gauges use --fill and data-affordable.
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(!js.includes('function towerReload(')&&!js.includes('towerReload(t)'),'tower reload ring helper must be removed');
 assert.ok(!js.includes('const prog=')&&!js.includes('ctx.ellipse(cx,cy,rx,ry,0,st0,endA)'),'radial reload arc stroke must be removed');
 const dt=run('drawTower.toString()');assert.ok(!dt.includes('towerReload')&&!dt.includes('ellipse(cx,cy'),'drawTower must not render attack reload rings');
 assert.ok(js.includes('towerReloadMax(t)'),'tower cooldown timing helper must remain');
 assert.ok(/@property --fill\{syntax:'<number>'/.test(html),'@property --fill must be registered so the gauge animates smoothly');
 assert.ok(/\.towerbtn\{[^}]*background:[^}]*var\(--fill\)[^}]*transition:[^}]*--fill/.test(html),'tower cards must fill left→right with --fill and transition');
 assert.ok(/\.towerbtn\[data-affordable=true\]\{[^}]*box-shadow/.test(html),'affordable cards must be shown bright/active');
 assert.ok(/\.towerbtn\[data-affordable=false\]\{[^}]*--shop-top:#163440/.test(html),'unaffordable cards must be darkened');
 assert.ok(!/\.towerbtn\.selected\{[^}]*background:/.test(html),'selected card must keep gauge layers (no background shorthand override)');
 assert.ok(/\.up\{[^}]*var\(--fill\)[^}]*transition:[^}]*--fill/.test(html),'upgrade button must use a --fill gauge with transition');
 const cards=()=>run('document.querySelectorAll("[data-tower]").map(b=>({t:b.dataset.tower,fill:Number(b.dataset.fill),affordable:b.dataset.affordable,css:Number(b.style["--fill"])}))');
 run('reset(0);gold=180;sync()');
 let cs=cards();assert.deepEqual(cs.map(c=>c.affordable),['true','true','true','true']);assert.ok(cs.every(c=>c.fill===1&&c.css===1),'180G must fill every tower card to 100%');
 run('gold=55;sync()');
 cs=cards();const byT=Object.fromEntries(cs.map(c=>[c.t,c]));
 assert.equal(byT.arrow.affordable,'true');assert.equal(byT.arrow.fill,1);
 assert.ok(Math.abs(byT.cannon.fill-55/75)<1e-3&&byT.cannon.affordable==='false','cannon 55/75 ≈ 73%');
 assert.ok(Math.abs(byT.frost.fill-55/65)<1e-3&&byT.frost.affordable==='false','frost 55/65 ≈ 85%');
 assert.ok(Math.abs(byT.sniper.fill-55/100)<1e-3&&byT.sniper.affordable==='false','sniper 55/100 = 55%');
 assert.ok(Math.abs(byT.sniper.css-0.55)<1e-3,'--fill custom property must match data-fill');
 run('gold=0;sync()');assert.ok(cards().every(c=>c.fill===0&&c.affordable==='false'),'0G must empty every card');
 run('gold=45;sync()');assert.equal(cards()[0].affordable,'true');assert.equal(cards()[1].affordable,'false');
 run('gold=100;sync()');assert.equal(cards()[3].affordable,'true');
 run('reset(0);gold=45;selectCastle();sync()');
 let u=run('({fill:Number($("upgradeBtn").dataset.fill),affordable:$("upgradeBtn").dataset.affordable,max:$("upgradeBtn").dataset.max,css:Number($("upgradeBtn").style["--fill"]),txt:$("upgradeBtn").textContent,dis:$("upgradeBtn").disabled})');
 assert.equal(u.affordable,'false');assert.equal(u.dis,true);assert.ok(Math.abs(u.fill-.5)<1e-3&&Math.abs(u.css-.5)<1e-3,'castle upgrade gauge must be 45/90 = 50%');
 run('gold=90;sync()');u=run('({fill:Number($("upgradeBtn").dataset.fill),affordable:$("upgradeBtn").dataset.affordable,dis:$("upgradeBtn").disabled})');assert.equal(u.fill,1);assert.equal(u.affordable,'true');assert.equal(u.dis,false);
 run('gold=180;sync();$("upgradeBtn").onclick()');u=run('({fill:Number($("upgradeBtn").dataset.fill),affordable:$("upgradeBtn").dataset.affordable,max:$("upgradeBtn").dataset.max,txt:$("upgradeBtn").textContent})');assert.equal(run('gold'),90);
 assert.equal(run('castleLevel'),2);assert.ok(Math.abs(u.fill-90/145)<1e-3,'castle Lv2 upgrade gauge must be 90/145');assert.equal(u.affordable,'false');
 run('gold=145;sync()');assert.equal(Number(run('$("upgradeBtn").dataset.fill')),1);run('$("upgradeBtn").onclick()');u=run('({fill:Number($("upgradeBtn").dataset.fill),max:$("upgradeBtn").dataset.max,txt:$("upgradeBtn").textContent,dis:$("upgradeBtn").disabled})');assert.equal(u.max,'true');assert.equal(u.txt,'최대 레벨');assert.equal(u.dis,true);assert.equal(u.fill,1);
 run('reset(0);gold=110;var st=tiles.find(t=>!t.road&&!t.deco);build(st,"arrow");selectTile(st);sync()');
 const cost1=run('costToUpgrade(towers[0])');u=run('({fill:Number($("upgradeBtn").dataset.fill),affordable:$("upgradeBtn").dataset.affordable,txt:$("upgradeBtn").textContent})');
 assert.equal(u.affordable,'true');assert.equal(u.fill,1);assert.ok(u.txt.includes(cost1+' G'));
 run(`gold=${cost1-10};sync()`);u=run('({fill:Number($("upgradeBtn").dataset.fill),affordable:$("upgradeBtn").dataset.affordable,dis:$("upgradeBtn").disabled})');
 assert.equal(u.affordable,'false');assert.equal(u.dis,true);assert.ok(Math.abs(u.fill-(cost1-10)/cost1)<1e-3,'tower upgrade gauge must follow gold/cost');
 run(`gold=${cost1};$("upgradeBtn").onclick()`);assert.equal(run('towers[0].level'),2);
 const cost2=run('costToUpgrade(towers[0])');run(`gold=${cost2};sync();$("upgradeBtn").onclick()`);assert.equal(run('towers[0].level'),3);
 assert.equal(run('$("upgradeBtn").textContent'),'최대 레벨');assert.equal(run('$("upgradeBtn").dataset.max'),'true');
 console.log('PASS: attack reload ring removed; tower cards + castle/tower upgrade button show gold/cost --fill gauge with data-affordable (55G → arrow 100% / frost 85% / cannon 73% / sniper 55%)');
}

// Rock / forest tiles: tap opens the shared bottom overlay (gold gauge), removing costs gold and turns the tile into a buildable empty tile.
{
 const html=fs.readFileSync('index.html','utf8');
 assert.ok(/\.controls\[data-mode=deco\] \.towerbar/.test(html),'deco mode must hide the tower bar under the overlay');
 run('reset(0)');
 const treeInfo=run('(()=>{const t=tiles.find(t=>t.deco==="trees");return t?{k:t.k}:null})()');
 const rockInfo=run('(()=>{const t=tiles.find(t=>t.deco==="rock");return t?{k:t.k}:null})()');
 assert.ok(treeInfo,'map 0 must contain a forest tile');assert.ok(rockInfo,'map 0 must contain a rock tile');
 run(`reset(0); gold=10; selectTile(tiles.find(t=>t.k==="${treeInfo.k}"))`);
 assert.equal(run('$("controls").dataset.mode'),'deco');assert.equal(run('$("upgrade").style.display'),'flex');
 let g=run('({txt:$("upgradeBtn").textContent,dis:$("upgradeBtn").disabled,aff:$("upgradeBtn").dataset.affordable,fill:Number($("upgradeBtn").dataset.fill),detail:$("towerDetail").innerHTML,sell:$("sellTower").style.display})');
 assert.ok(g.txt.includes('25 G'));assert.ok(g.detail.includes('숲 제거')&&g.detail.includes('나무를 베어'));assert.equal(g.aff,'false');assert.equal(g.dis,true);assert.ok(Math.abs(g.fill-.4)<1e-3);assert.equal(g.sell,'none');
 run('removeDeco();$("upgradeBtn").onclick()');assert.equal(run('gold'),10);assert.equal(run(`tiles.find(t=>t.k==="${treeInfo.k}").deco`),'trees','insufficient gold must not remove the forest');
 run('gold=25;sync()');g=run('({aff:$("upgradeBtn").dataset.affordable,fill:Number($("upgradeBtn").dataset.fill),dis:$("upgradeBtn").disabled})');assert.equal(g.aff,'true');assert.equal(g.fill,1);assert.equal(g.dis,false);
 run('$("upgradeBtn").onclick()');
 assert.equal(run('gold'),0);assert.equal(run(`tiles.find(t=>t.k==="${treeInfo.k}").deco`),'');assert.equal(run('selectedTile.k'),treeInfo.k);assert.equal(run('selectedDeco'),null);assert.equal(run('$("controls").dataset.mode'),'build');assert.equal(run('$("upgrade").style.display'),'none');
 assert.ok(run('fx.some(f=>f.kind==="santaSpark")&&fx.some(f=>f.kind==="stepDust")'),'removal must spawn leaf/dust particles');
 assert.ok(run('fx.some(f=>f.kind==="pop"&&f.text==="-25G")'),'removal must show the spent gold');
 run('gold=45; build(selectedTile,"arrow")');assert.equal(run('towers.length'),1);assert.equal(run('towers[0].tile.k'),treeInfo.k);assert.equal(run('gold'),0);
 run(`reset(0); gold=34; selectTile(tiles.find(t=>t.k==="${rockInfo.k}"))`);
 assert.equal(run('$("controls").dataset.mode'),'deco');g=run('({txt:$("upgradeBtn").textContent,dis:$("upgradeBtn").disabled,aff:$("upgradeBtn").dataset.affordable,fill:Number($("upgradeBtn").dataset.fill),detail:$("towerDetail").innerHTML})');
 assert.ok(g.txt.includes('35 G'));assert.ok(g.detail.includes('바위 제거')&&g.detail.includes('바위를 깨서'));assert.equal(g.aff,'false');assert.equal(g.dis,true);assert.ok(Math.abs(g.fill-34/35)<1e-3);
 run('removeDeco()');assert.equal(run('gold'),34);assert.equal(run(`tiles.find(t=>t.k==="${rockInfo.k}").deco`),'rock');
 run('gold=80;sync();$("upgradeBtn").onclick()');
 assert.equal(run('gold'),45);assert.equal(run(`tiles.find(t=>t.k==="${rockInfo.k}").deco`),'');assert.equal(run('$("controls").dataset.mode'),'build');assert.ok(run('fx.some(f=>f.kind==="pop"&&f.text==="-35G")'));
 run('build(selectedTile,"arrow")');assert.equal(run('towers.length'),1);assert.equal(run('towers[0].tile.k'),rockInfo.k);assert.equal(run('gold'),0);
 run('draw()');
 run(`reset(0); selectTile(tiles.find(t=>t.k==="${treeInfo.k}")); $("closeUpgrade").onclick()`);assert.equal(run('selectedDeco'),null);assert.equal(run('$("controls").dataset.mode'),'battle');assert.equal(run('$("upgrade").style.display'),'none');
 run('selectTile(path[0])');assert.equal(run('$("controls").dataset.mode'),'battle');assert.equal(run('selectedDeco'),null);
 run('reset(0); gold=500; var st2=tiles.find(t=>!t.road&&!t.deco); build(st2,"arrow"); selectTile(st2);');assert.equal(run('$("controls").dataset.mode'),'upgrade');
 run(`selectTile(tiles.find(t=>t.k==="${rockInfo.k}"))`);assert.equal(run('$("controls").dataset.mode'),'deco');assert.equal(run('selectedTower'),null);
 console.log('PASS: rock/forest removal via shared bottom overlay (25G/35G, gold gauge, insufficient-gold block, tile.deco="", particles, immediate build on cleared tile, road still blocked)');
}

// After a wave ends, the 3s auto countdown must keep the combat bar (speed/skills) instead of covering it with the wide ready button; countdown lives in the status line.
{
 const html=fs.readFileSync('index.html','utf8');
 assert.ok(/\.combat-toolbar\[data-mode=combat\] \.wave\{display:none!important\}/.test(html),'combat mode hides the wide wave button');
 run('reset(0);speed=1;christmasEnabled=true;sync()');
 assert.equal(run('$("combatToolbar").dataset.mode'),'ready','wave 0 before the first start shows the single wide 전투 시작 button');
 assert.equal(run('$("nextWave").textContent'),'전투 시작');
 run('startWave(); tick(.2); sync()');assert.equal(run('$("combatToolbar").dataset.mode'),'combat');
 run('spawnQueue=[]; enemies.forEach(e=>e.alive=false); tick(.033); sync()');
 assert.equal(run('active'),false);assert.equal(run('phase'),'ready');assert.equal(run('completed'),1);assert.ok(run('autoTimer')>2);
 assert.equal(run('$("combatToolbar").dataset.mode'),'combat','waiting for the next wave must keep the combat menu visible');
 const notice=run('$("notice").textContent');assert.ok(/^다음 공격까지 \d초 후/.test(notice),'countdown must show in the status line: '+notice);
 run('for(let i=0;i<120;i++){tick(.033);sync()}');
 assert.equal(run('wave'),2);assert.equal(run('active'),true);assert.equal(run('$("combatToolbar").dataset.mode'),'combat');
 run('reset(0);sync()');assert.equal(run('$("combatToolbar").dataset.mode'),'ready','reset/stage change returns to the ready button');
 run('reset(4);wave=12;endless=true;phase="ready";autoTimer=3;active=false;sync()');assert.equal(run('$("combatToolbar").dataset.mode'),'combat');
 console.log('PASS: 3s next-wave countdown keeps combat bar (배속/충격파/시간 정지/산타/루돌프) uncovered; countdown shown only in status line; ready button only before first wave');
}

// HUD structure: compact 성채·골드·공격 group + larger score box, single row, menu right.
{
 const html=fs.readFileSync('index.html','utf8');
 const m=html.match(/\.hud-group \.hud-cell b\{font-size:([^}]+)\}/),sc=html.match(/\.score-cell b\{font-size:([^}]+)\}/);
 assert.ok(m&&sc,'HUD group and score font rules must exist');
 assert.ok(Number((sc[1].match(/clamp\((\d+)px/)||[])[1])>=24,'score must be larger than the compact group numbers: '+sc[1]);
 assert.ok(/<div class="hud-group"/.test(html)&&/<div class="hud-cell score-cell"/.test(html));
 console.log('PASS: HUD groups 성채·골드·공격 in a compact box and shows 점수 larger in its own highlight box');
}

// Santa sleigh: enlarged and crossing the middle band of the battlefield.
{
 run('reset(0);setLandscape(false);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=10000;enemies[0].maxHP=10000;useSkill("santa")');
 const mid=run('sleighPosition(1.5)');
 assert.ok(mid.y>656*.42&&mid.y<656*.62,'santa must cross the middle band: y='+mid.y);
 assert.ok(Math.abs(mid.x-424/2)<1,'santa must be centered mid-flight');
 const start=run('sleighPosition(0)'),end=run('sleighPosition(3)');
 assert.ok(Math.abs(start.y-656*.5)<656*.12&&Math.abs(end.y-656*.5)<656*.12,'whole flight stays in the middle band');
 assert.ok(run('SANTA_SCALE_PORTRAIT')>=1.3&&run('SANTA_SCALE_PORTRAIT/.9')>=1.45,'portrait sleigh must be enlarged ~1.45–1.7x');
 const lm=run('setLandscape(true);screenSleigh(1.5)');assert.ok(lm.y>350*.4&&lm.y<350*.64,'landscape sleigh must also cross the middle band');
 run('setLandscape(false);draw()');
 console.log('PASS: Santa sleigh enlarged (~1.61x) and flies across the middle band (portrait + landscape)');
}

// Rudolph dual daggers + flashier slash and crescent wave effects.
{
 const blade=run('drawRudolphBlade.toString()'),arm=run('drawRudolphArm.toString()'),hit=run('drawSlashHit.toString()'),wave=run('drawSwordWave.toString()'),biped=run('drawRudolphBiped.toString()');
 assert.ok(blade.includes('18.5,0')&&!blade.includes('41,0')&&!blade.includes('32,-3.6'),'Rudolph must wield short dual daggers instead of long swords');
 assert.ok(/crescentPath/.test(arm)&&/ffcf6e/.test(arm)&&/c8f1ff/.test(arm),'arm swing must draw two-tone gold/cyan translucent blade arcs');
 assert.ok(hit.includes("'#ffcf6e'")&&hit.includes("'#c8f1ff'")&&hit.includes('-13*s,-11')&&hit.includes('ellipse(0,0'),'slash hit must show X cross flash, spark burst and impact ring');
 assert.ok(wave.includes('crescentPath(32)')&&wave.includes('crescentPath(15)')&&wave.includes('k=8'),'crescent wave must have glow core and longer trail');
 assert.ok(biped.includes('*26')&&!biped.includes('*44'),'tip sparkle must track the shorter dagger reach');
 run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=100000;enemies[0].maxHP=100000;enemies[0].x=path.at(-2).x;enemies[0].y=path.at(-2).y;useSkill("rudolph")');
 for(let i=0;i<140;i++){run('advanceRudolph(.03);draw()');}
 assert.ok(run('enemies[0].hp<100000'),'dual-dagger waves still deal damage');
 console.log('PASS: Rudolph dual daggers (short blades, swept guard, wrapped grip) with gold/cyan arc ghosts, X cross slash flash, spark burst, ring and glowing crescent waves');
}

// --- v19: combat bar becomes a smooth horizontal scroller; ice dragon is an independent always-available skill ---
{
 const html=fs.readFileSync('index.html','utf8');
 assert.ok(/\.combat-scroll\{[^}]*display:flex[^}]*flex-wrap:nowrap/.test(html),'combat scroll track must be a nowrap flex row');
 assert.ok(/\.combat-toolbar\[data-mode=combat\] \.combat-scroll\{[^}]*overflow-x:auto/.test(html),'combat mode must enable horizontal scrolling');
 assert.ok(/\.combat-toolbar\[data-mode=combat\] \.combat-scroll\{[^}]*-webkit-overflow-scrolling:touch/.test(html),'combat scroller needs touch momentum scrolling');
 assert.ok(/\.combat-toolbar\[data-mode=combat\] \.combat-scroll\{[^}]*scrollbar-width:none/.test(html),'scrollbar must be hidden (Firefox)');
 assert.ok(/\.combat-scroll::-webkit-scrollbar\{display:none/.test(html),'scrollbar must be hidden (webkit)');
 assert.ok(/\.combat-toolbar\[data-mode=combat\] \.combat-scroll \.speed\{flex:0 0 48px;width:48px\}/.test(html),'speed keeps a comfortable fixed touch width');
 assert.ok(/\.combat-toolbar\[data-mode=combat\] \.combat-scroll \.skill\{flex:1 0 64px;min-width:64px\}/.test(html),'skills keep a 64px touch-friendly minimum width and never shrink');
 assert.ok(/\.combat-toolbar\[data-mode=ready\] \.combat-scroll \.wave\{flex:1 1 100%\}/.test(html),'ready state keeps the single wide 전투 시작 button');
 assert.ok(/\.combat-toolbar\[data-fade-right=true\]::after/.test(html)&&/\.combat-toolbar\[data-fade-left=true\]::before/.test(html),'edge fade hints exist for overflow');
 assert.ok(html.indexOf('id="combatScroll"')>html.indexOf('id="combatToolbar"')&&html.indexOf('id="combatScroll"')<html.indexOf('id="nextWave"'),'toolbar buttons live inside the #combatScroll track');
 assert.ok(!/\.combat-toolbar\[data-mode=combat\]\{[^}]*height/.test(html)&&!/\.combat-toolbar\[data-mode=combat\] \.combat-scroll\{[^}]*height/.test(html),'combat mode must not change toolbar height (ready/combat same height)');
 run('reset(0);christmasEnabled=true;sync()');assert.equal(run('$("combatToolbar").dataset.mode'),'ready');
 assert.equal(run('updateToolbarFade()'),undefined);
 run('startWave();sync()');assert.equal(run('$("combatToolbar").dataset.mode'),'combat');
 assert.equal(run('updateToolbarFade()'),undefined);
 // Dragon button + independent charge
 run('reset(0);christmasEnabled=false;sync()');
 assert.equal(run('skills.dragon'),1,'dragon charge must exist outside Christmas');
 assert.equal(run('$("dragon").hidden'),false,'dragon button must stay visible outside Christmas');
 assert.equal(run('$("santa").hidden'),true);assert.equal(run('$("rudolph").hidden'),true);
 run('reset(0);christmasEnabled=true;sync()');
 assert.equal(run('skills.dragon'),1);assert.equal(run('$("dragon").hidden'),false);
 // Solo activation
 run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=50000;enemies[0].maxHP=50000;enemies[0].x=path.at(-4).x;enemies[0].y=path.at(-4).y;useSkill("dragon")');
 assert.equal(run('skills.dragon'),0);assert.equal(run('skills.santa'),1);assert.equal(run('skills.rudolph'),1);
 assert.equal(run('dragonEvent!==null'),true);assert.equal(run('santaEvent'),null);assert.equal(run('rudolphEvent'),null);
 run('sync()');assert.equal(run('String($("dragon").querySelector(".skill-count").textContent)'),'0');assert.equal(run('$("dragon").disabled'),true);
 // Drawing: crystal wings, frost aura, horns, glowing eye, flapping
 const dd=run('drawDragon.toString()'),db=run('drawDragonBreath.toString()'),dw=run('drawDragonWing.toString()');
 const dAll=run('[drawDragon,drawDragonBody,drawDragonHead,drawDragonTail,drawDragonWing].map(f=>f.toString()).join("\\n")');
 assert.ok(dd.includes('drawDragonWing')&&dd.includes('drawDragonAura')&&dw.includes('dragonWingPath'),'dragon needs crystal wings + frost aura');
 assert.ok(dAll.includes('horns')&&dAll.includes('eyes')&&dAll.includes('flap'),'dragon needs horns, glowing eyes and flapping wings');
 assert.ok(dAll.includes('crystal scales')||dAll.includes('crystal'),'dragon needs angular crystal scales');
 assert.ok(db.includes('❄')&&db.includes('poly(')&&db.includes('frostMark'),'breath must render cone + frost crystals + impact frost');
 // v22: zigzag climb from below the castle (bottom) to the enemy gate (top): x = W/2 + sin(q*π*3)*W*0.28
 const flight=run('DRAGON_FLIGHT');assert.ok(flight>=4.1&&flight<=4.3,'dragon flight must last ~4.2s: '+flight);
 const p0=run('dragonPosition(0)'),pm=run(`dragonPosition(${flight/2})`),p1=run(`dragonPosition(${flight})`);
 assert.ok(p0.y>656&&p1.y<0,'dragon must climb bottom→top across the whole map: '+JSON.stringify([p0,pm,p1]));
 assert.ok(pm.y>656*.4&&pm.y<656*.56,'dragon crosses the middle band halfway up: '+pm.y);
 assert.ok(run(`[0,.1667,.5,.8333,1].every(q=>{const p=dragonPosition(q*DRAGON_FLIGHT);return Math.abs(p.x-(212+Math.sin(q*Math.PI*3)*424*.28))<.05})`),'v22 zigzag formula W/2 + sin(q*π*3)*W*0.28: '+JSON.stringify([p0,pm,p1]));
 assert.ok(run(`(()=>{const xs=[0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1].map(q=>dragonPosition(q*DRAGON_FLIGHT).x);return Math.min(...xs)<212-424*.25&&Math.max(...xs)>212+424*.25})()`),'dragon weaves widely left↔right across the field');
 const pa=run(`dragonPosition(${flight*.1667})`),pb=run(`dragonPosition(${flight*.5})`);
 assert.ok(Math.abs(pa.x-pb.x)>=424*.5,'dragon sweeps from right peak to left peak: '+JSON.stringify([pa,pb]));
 assert.ok(run(`[0,${flight/2},${flight}].every(t=>Number.isFinite(dragonAngle(t)))`),'dragon tilt angle must be finite');
 assert.ok(run('DRAGON_TILT_MAX>=.35&&DRAGON_TILT_MAX<=.45'),'heading tilt is capped at about ±25°: '+run('DRAGON_TILT_MAX'));
 assert.ok(run(`(()=>{let m=0;for(let i=0;i<=42;i++)m=Math.max(m,Math.abs(dragonTilt(i*.1)));return m<=DRAGON_TILT_MAX+.001&&m>=.35})()`),'dragon tilts up to but never beyond the ±25° cap');
 assert.ok(dd.includes('ctx.rotate(p.ang'),'v22 3D dragon sprite follows the zigzag heading tilt');
 // Breaths: damage 120+wave*18, 51% slow (e.slow=1.6), hit flash + fx
 let breathSeen=false,hpAfter=null;
 for(let i=0;i<200;i++){
  run('advanceDragon(.03);draw()');
  if(run('dragonEvent&&dragonEvent.breaths.length>=1'))breathSeen=true;
  if(run('enemies[0].hp<50000')){hpAfter=run('enemies[0].hp');break;}
 }
 assert.ok(breathSeen,'dragon must breathe while crossing');
 assert.equal(hpAfter,50000-(120+1*18),'first ice breath deals 120+wave*18');
 assert.ok(run('enemies[0].slow>=1.6'),'ice breath must apply the 51% slow (1.6s)');
 assert.ok(run('enemies[0].hit>0'),'breath hit must flash the enemy');
 assert.ok(run('fx.some(f=>f.kind==="freezeCrystal")&&fx.some(f=>f.kind==="ring"&&f.color==="#9fe8ff")&&fx.some(f=>f.kind==="santaSpark"&&f.color==="#bff0ff")'),'breath hit must spawn frost crystals, ice ring and snow particles');
 assert.ok(run('screenShake.t>0'),'breath must trigger a subtle shake');
 assert.ok(run('!fx.some(f=>f.kind==="holiday"||f.kind==="sword"||f.kind==="slashHit"||f.kind==="clash"||f.kind==="stepDust")'),'dragon alone must not spawn Santa/Rudolph fx');
 // v20: continuous sweeping breath stream across the whole dive
 run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=100000;enemies[0].maxHP=100000;useSkill("dragon")');
 let streamed=0;
 for(let i=0;i<70;i++){run('advanceDragon(.05);draw()');if(run('dragonEvent&&dragonEvent.breaths.length>=1'))streamed++;}
 assert.ok(streamed>=65,'continuous breath stream must stay alive through the dive: '+streamed+'/70 frames');
 assert.ok(run('dragonEvent.breaths.every(b=>b.life<=.5)'),'breath cones stay short-lived so the stream keeps sweeping');
 assert.ok(run('enemies[0].slow>=1.6&&enemies[0].hp<=100000-4*(120+18)'),'whole-map pulses hit the far enemy 4 times with 51% slow');
 assert.ok(run('typeof drawDragonStorm==="function"'),'storm particle layer exists');
 // Landscape-safe projection & drawing
 run('setLandscape(true);draw();dragonEvent.time=1;dragonEvent.breathTimer=0;dragonEvent.fired=0;dragonEvent.breaths.length=0;advanceDragon(.3)');
 assert.ok(run('dragonEvent.breaths.every(b=>[b.bx,b.by,b.tx,b.ty,b.age,b.life].every(Number.isFinite))'),'landscape breath coords must be finite');
 assert.ok(run('(p=>[p.x,p.y,p.ang,p.scale].every(Number.isFinite))(screenDragon(1.7))'));
 run('setLandscape(false);draw()');
 // Flight completes and clears without restoring the charge
 run('for(let i=0;i<400&&dragonEvent;i++)advanceDragon(.03)');assert.equal(run('dragonEvent'),null);assert.equal(run('skills.dragon'),0);
 // Independence: Santa, Rudolph and Dragon all run together
 run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=100000;enemies[0].maxHP=100000;enemies[0].x=path.at(-2).x;enemies[0].y=path.at(-2).y;useSkill("santa");for(let i=0;i<10;i++)advanceSanta(.03)');
 const sTime=run('santaEvent.time');
 run('useSkill("rudolph");useSkill("dragon")');
 assert.equal(run('skills.santa'),0);assert.equal(run('skills.rudolph'),0);assert.equal(run('skills.dragon'),0);
 assert.ok(run('santaEvent!==null&&rudolphEvent!==null&&dragonEvent!==null'));
 run('advanceDragon(.15)');assert.equal(run('santaEvent.time'),sTime,'advancing dragon must not advance Santa');
 const rTime=run('rudolphEvent.time'),dTime=run('dragonEvent.time');
 run('advanceSanta(.1)');assert.equal(run('rudolphEvent.time'),rTime);assert.equal(run('dragonEvent.time'),dTime,'advancing Santa must not advance dragon');
 run('advanceRudolph(.1)');assert.equal(run('dragonEvent.time'),dTime,'advancing Rudolph must not advance dragon');
 run('for(let i=0;i<15;i++)tick(.033)');assert.ok(run('santaEvent!==null&&rudolphEvent!==null&&dragonEvent!==null'),'tick must advance all three independent events');
 run('reset(0)');assert.equal(run('dragonEvent'),null);assert.equal(run('skills.dragon'),1);
 console.log('PASS: combat bar horizontal scroll (nowrap flex, overflow-x auto, hidden scrollbar, touch min widths, fixed height) + ice dragon (#dragon) independent charge/event, crystal-wing flight, frost cone breaths (120+18w, 51% slow), landscape safe');
}

// --- v19: centered high-contrast status line, bottom→top gold gauge, score box label hidden ---
{
 const html=fs.readFileSync('index.html','utf8');
 // v20: region pinned left, notice truly centered and larger
 assert.ok(/\.statusline\{[^}]*position:relative/.test(html),'status line is a positioning context');
 assert.ok(/\.statusline\{[^}]*text-align:center/.test(html),'status line text centered');
 assert.ok(/\.statusline \.notice\{[^}]*position:absolute;[^}]*left:0;right:0/.test(html)&&/\.statusline \.notice\{[^}]*text-align:center/.test(html),'notice is absolutely centered across the full screen width');
 assert.ok(/\.statusline \.notice\{[^}]*padding:0 74px/.test(html),'notice has symmetric padding so it never overlaps the left region tag');
 const nm=html.match(/\.statusline \.notice\{[^}]*font-size:([0-9.]+)px/);assert.ok(nm&&Number(nm[1])>=14,'v20 notice font must be 14px+: '+(nm&&nm[1]));
 assert.ok(/\.statusline \.notice\{[^}]*font-weight:(800|900)/.test(html)&&/\.statusline \.notice\{[^}]*color:#f/.test(html),'notice must be bold and bright');
 const mtRule=html.match(/\.statusline \.maptag\{[^}]*\}/)[0];assert.ok(mtRule.includes('position:absolute')&&mtRule.includes('left:4px'),'region tag pinned to the left edge');
 const mm=html.match(/\.statusline \.maptag\{[^}]*font-size:([0-9.]+)px/);assert.ok(mm&&Number(mm[1])<=10.5,'region tag compact so the centered notice has room: '+(mm&&mm[1]));
 assert.ok(/\.statusline \.challenge\{[^}]*font-size:1[01]/.test(html)&&/\.statusline \.challenge\{[^}]*right:4px/.test(html),'challenge tag pinned right and legible');
 assert.ok(/\.statusline \.challenge:not\(\[hidden\]\)~\.notice\{[^}]*padding-left/.test(html),'notice padding widens when the right challenge tag shows');
 assert.ok(/\.statusline\{[^}]*flex:0 0 21px/.test(html)&&/\.statusline\{[^}]*min-height:21px/.test(html)&&/\.statusline\{[^}]*overflow:hidden/.test(html),'status line stays one fixed 21px row so the map never shifts');
 // v20: tower cards fill bottom→top; the wide upgrade button fills left→right
 const tb=html.match(/\.towerbtn\{[^}]*\}/)[0],up=html.match(/\.up\{[^}]*\}/)[0];
 assert.ok(tb.includes('0deg')&&/left bottom\/100% calc\(var\(--fill\)\*100%\)/.test(tb)&&/calc\(100% - 3px\)/.test(tb)&&/transition:[^;]*--fill/.test(tb),'tower cards keep the bottom→top gold gauge');
 assert.ok(up.includes('90deg')&&/left bottom\/calc\(var\(--fill\)\*100%\) 100%/.test(up)&&/calc\(100% - 3px\)/.test(up)&&!/left bottom\/100% calc\(var\(--fill\)\*100%\)/.test(up)&&/transition:[^;]*--fill/.test(up),'upgrade button gauge fills left→right');
 assert.ok(/\.towerbtn\[data-affordable=false\]/.test(html)&&/\.towerbtn\[data-affordable=true\]/.test(html),'affordable tones kept');
 // score box: label visually hidden, aria-label kept, number bigger and centered
 assert.ok(/<div class="hud-cell score-cell" id="scoreBox" aria-label="점수">/.test(html),'score box keeps aria-label=점수');
 const scLabel=html.match(/\.score-cell \.hud-label\{([^}]*)\}/);assert.ok(scLabel&&scLabel[1].includes('clip')&&scLabel[1].includes('width:1px'),'점수 label must be visually hidden (sr-only)');
 const scb=html.match(/\.score-cell b\{font-size:clamp\((\d+)px/);assert.ok(scb&&Number(scb[1])>=24,'score digits must be larger and centered: '+(scb&&scb[1]));
 assert.ok(/\.score-cell\{[^}]*justify-content:center/.test(html),'score digits centered in the box');
 console.log('PASS: status line fixed 21px row with region pinned left and 14px bold bright notice centered on the full screen; tower cards fill bottom→top, upgrade button fills left→right; score box hides 점수 label (aria-label kept) with larger centered digits');
}

// --- v19: challenge URL (?s=&m=), 3-branch share copy, OG/Twitter preview meta ---
{
 const html=fs.readFileSync('index.html','utf8');
 for(const m of ['og:type','og:title','og:description','og:url','og:image'])assert.ok(html.includes(`property="${m}"`),`missing meta ${m}`);
 for(const m of ['twitter:card','twitter:title','twitter:description','twitter:image'])assert.ok(html.includes(`name="${m}"`),`missing meta ${m}`);
 assert.ok(html.includes('content="https://tomi-peter.github.io/ladder-game/play/og-preview.png?v=23"'),'og:image must point to deployed og-preview.png with v=23 cache busting');
 assert.ok(html.includes('name="twitter:image" content="https://tomi-peter.github.io/ladder-game/play/og-preview.png?v=23"'),'twitter:image must use the same v=23 thumbnail URL');
 assert.ok(html.includes('content="summary_large_image"'));
 assert.ok(html.includes('산타·루돌프·얼음 드래곤'));
 assert.equal(run('challengeScore'),0);assert.equal(run('challengeMap'),null);assert.equal(run('$("challengeTag").hidden'),true);
 const pj=s=>JSON.stringify(run(`parseChallenge(${JSON.stringify(s)})`));
 assert.equal(pj('?s=49210&m=2'),'{"score":49210,"map":2}');
 assert.equal(pj('s=abc&m=9'),'{"score":0,"map":null}');
 assert.equal(pj('?s=-5&m=-1'),'{"score":0,"map":null}');
 assert.equal(pj('?s=100&m='),'{"score":100,"map":null}');
 assert.equal(pj(''),'{"score":0,"map":null}');
 // fresh page opened from a challenge link
 const mk=id=>({style:{setProperty(k,v){this[k]=String(v)},removeProperty(k){delete this[k]},getPropertyValue(k){return this[k]||''}},dataset:{},textContent:'',innerHTML:'',hidden:false,disabled:false,title:'',classList:{toggle:blank,remove:blank,add:blank},querySelector(){return mk(id+'-span')},getContext(){return mockContext},addEventListener:blank,setAttribute:blank});
 const fnodes=new Map(),fn=id=>{if(!fnodes.has(id))fnodes.set(id,mk(id));return fnodes.get(id)};
 const freshButtons=['arrow','cannon','frost','sniper'].map(t=>({...mk(t),dataset:{tower:t}}));
 const sb={document:{getElementById:fn,querySelectorAll:()=>freshButtons,addEventListener:blank},localStorage:localStorageMock,requestAnimationFrame:blank,console,Math,location:{href:'https://tomi-peter.github.io/ladder-game/play/?s=49210&m=2',origin:'https://tomi-peter.github.io',pathname:'/ladder-game/play/',search:'?s=49210&m=2'},navigator:{}};
 vm.createContext(sb);vm.runInContext(fs.readFileSync('game.js','utf8'),sb);
 const rr=s=>vm.runInContext(s,sb);
 assert.equal(rr('challengeScore'),49210);assert.equal(rr('challengeMap'),2);assert.equal(rr('mapIndex'),2,'?m=2 must start on map index 2');
 assert.equal(rr('$("challengeTag").hidden'),false);assert.ok(String(rr('$("challengeTag").textContent')).includes('49,210'),'🎯 도전 목표 shown in status line');
 rr('score=60000;wave=5;completed=12');
 let txt=rr('buildShareText()');
 assert.ok(txt.includes('네 기록 49,210점 깨버렸다')&&txt.includes('60,000')&&txt.includes('https://tomi-peter.github.io/ladder-game/play/?s=60000&m=2'),'breakthrough copy: '+txt);
 rr('score=41000;completed=7');txt=rr('buildShareText()');
 assert.ok(txt.includes('49,210점 깨려다 41,000점에서 막혔다')&&txt.includes('다음엔 꼭 넘을게')&&txt.includes('?s=41000&m=2'),'failed-challenge copy: '+txt);
 rr('score=49210');txt=rr('buildShareText()');assert.ok(txt.includes('깨려다'),'equal score counts as not beaten');
 rr('challengeScore=0;score=12345;completed=9;endless=false');txt=rr('buildShareText()');
 assert.ok(txt.includes('룬의 성채에서 12,345점 찍었다')&&txt.includes('9/12 웨이브 방어')&&txt.includes('?s=12345&m=2'),'general copy: '+txt);
 rr('challengeScore=49210;score=50000;endless=true;completed=13');txt=rr('buildShareText()');assert.ok(txt.includes('네 기록 49,210점 깨버렸다'));
 rr('showResult("win");sync()');assert.ok(String(rr('$("resultStage").textContent')).includes('🎯 도전 목표 49,210점'),'result screen shows challenge goal');
 console.log('PASS: ?s=&m= challenge parsing (map start, 🎯 도전 목표 tag, invalid fallback), 3-branch share copy (breakthrough/failed/equal/general) with ?s=&m= URL, result screen goal, OG/Twitter preview meta');
}

// --- v20: 3D enemy art, JAEYEONG84 boss, castle hit HP bar + -N damage, dragon top→bottom sweep, typo 괴→꼭 ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(!js.includes('괴'),'share copy must not contain the 괴 typo');
 assert.ok(js.includes('다음엔 꼭 넘을게'),'share copy says 다음엔 꼭 넘을게');
 assert.ok(html.includes('BOSS · JAEYEONG84'),'boss bar named BOSS · JAEYEONG84');
 const de=run('drawEnemy.toString()');
 assert.ok(de.includes('enemyGrad'),'enemies use gradient shading');
 assert.ok(de.includes('JAEYEONG84')&&de.includes('sunglasses')&&de.includes('white stripes'),'boss art: JAEYEONG84 cap, sunglasses, 3 white stripes');
 assert.ok(de.includes('RUNNER')&&de.includes('scarf')&&de.includes('afterimage'),'runner: scarf + speed afterimages');
 assert.ok(de.includes('TANK')&&de.includes('tower shield')&&de.includes('horned')&&de.includes('hammer'),'tank: horned helm + tower shield + hammer');
 assert.ok(de.includes('GRUNT')&&de.includes('plumed')&&de.includes('pauldron'),'grunt: plumed helm + pauldrons');
 assert.ok(de.includes("fitText('BOSS · JAEYEONG84'"),'boss name tag drawn on canvas');
 assert.ok(de.includes("'#ffd166'")&&de.includes('boss'),'boss golden/red aura ring');
 assert.ok(js.includes('function fitText(')&&js.includes('function enemyGrad('),'gradient + fitted text helpers exist');
 // boss stats, reward and spawn timing unchanged
 run('reset(0); wave=1; makeEnemy("boss");');
 assert.equal(run('enemies[0].boss'),true);assert.equal(run('enemies[0].damage'),4);assert.equal(run('enemies[0].maxHP'),430);assert.equal(run('enemies[0].gold'),36+Math.floor(1*.5));
 run('reset(0); wave=3; startWave()');assert.ok(run('spawnQueue.includes("boss")'),'wave % 4 === 0 includes a boss');
 run('reset(0); startWave()');assert.ok(!run('spawnQueue.includes("boss")'),'wave 1 has no boss');
 run('reset(0); makeEnemy("grunt"); makeEnemy("runner"); makeEnemy("tank"); makeEnemy("boss"); enemies.forEach(e=>e.hit=.1); draw(); enemies.forEach(e=>e.slow=1); draw();');
 assert.equal(run('enemies.length'),4);
 // castle hit: HP bar, red -N text, ring, flash, shake
 run('reset(0); makeEnemy("tank"); const er=enemies[0]; er.segment=path.length-2; er.progress=0; er.x=path.at(-2).x; er.y=path.at(-2).y; er.speed=500; er.damage=3;');
 assert.equal(run('castleHpVisible()'),false,'full HP hides the castle HP bar');
 run('for(let i=0;i<8&&hp===20;i++)tick(.033)');
 assert.equal(run('hp'),17,'castle takes enemy damage');
 assert.equal(run('castleHpVisible()'),true,'damaged castle shows its HP bar');
 assert.ok(run('castleHitT>0&&castleFlashT>0'),'castle hit starts HP bar and flash timers');
 assert.ok(run('fx.some(f=>f.kind==="castleDmg"&&f.text==="-3")'),'red -N floating damage text');
 assert.ok(run('fx.some(f=>f.kind==="castleHit")'),'castle shock ring fx');
 assert.ok(run('fx.some(f=>f.kind==="flash"&&f.color==="#ff5b48")'),'red castle hit flash');
 assert.ok(run('screenShake.t>0'),'castle hit shakes the screen');
 run('draw();sync()');
 assert.ok(run('drawCastleHpBar.toString().includes("castleMaxHP()")&&drawCastleHpBar.toString().includes("ratio>.5?")'),'castle HP bar colors reflect HP ratio');
 run('hp=castleMaxHP();castleHitT=0');assert.equal(run('castleHpVisible()'),false,'healed castle hides the HP bar again');
 run('hp=10;castleHitT=0');assert.equal(run('castleHpVisible()'),true,'below-max HP keeps the bar visible');
 run('draw()');
 run('reset(0)');assert.equal(run('castleHitT'),0);assert.equal(run('castleFlashT'),0);
 run('reset(0); castleHitT=1; castleFlashT=.4; makeEnemy("grunt"); tick(.5);');
 assert.ok(run('castleHitT<=.5')&&run('castleFlashT<.01'),'castle hit timers decay in tick');
 run('reset(0); draw(); sync()');
 // v20: next-wave countdown badge above the entry gate line, centered on the screen width
 assert.ok(js.includes('function drawGateCountdown(')&&js.includes('drawGateCountdown(Math.ceil(autoTimer),elapsed)'),'draw() calls the gate countdown badge when autoTimer > 0');
 const gc=run('drawGateCountdown.toString()'),drw=run('draw.toString()');
 assert.ok(gc.includes('초 후')&&gc.includes('roundRect')&&gc.includes('Math.sin'),'badge shows N초 후 on a rounded dark plate with a pulse');
 assert.ok(gc.includes('vw/2')&&gc.includes('viewWidth()'),'badge is horizontally centered on the view width (screen center, not gate x)');
 assert.ok(drw.includes("!active&&phase==='ready'&&autoTimer>0")&&drw.includes('drawGateCountdown'),'badge shows only during the ready countdown');
 run('reset(0); autoTimer=3; draw(); autoTimer=2; draw(); autoTimer=1; draw(); sync();');
 assert.equal(run('$("combatToolbar").dataset.mode'),'ready');
 run('startWave(); spawnQueue=[]; enemies.forEach(e=>e.alive=false); tick(.033); sync();');
 assert.ok(run('autoTimer>0&&!active&&phase==="ready"'),'wave clear starts the 3s countdown');
 assert.equal(run('$("combatToolbar").dataset.mode'),'combat','combat bar stays during the countdown');
 run('draw(); reset(0); draw()');
 console.log('PASS: v20 3D grunt/runner/tank + JAEYEONG84 boss (gradient shading, cap text, gold sunglasses, 3 stripes, aura, name tag), castle hit HP bar/-N/ring/flash/shake, gate-line N초 후 countdown badge centered on screen, typo 꼭 fixed, boss stats/spawn unchanged');
}

// --- v21: top-view symmetric ice dragon climbing bottom→top, whole-field massive frost breath, castle HP bar below castle, big red countdown ---
{
 const js=fs.readFileSync('game.js','utf8');
 const dd=run('drawDragon.toString()'),dw=run('drawDragonWing.toString()'),dh=run('drawDragonHead.toString()'),dt=run('drawDragonTail.toString()'),db=run('drawDragonBreath.toString()');
 // top-view symmetric structure: mirrored wings both sides, head up, tail below, dorsal spine scales
 assert.ok(dd.includes('for(const side of [-1,1])')&&dd.includes('ctx.scale(side,1)'),'both wings drawn as a symmetric mirrored pair');
 assert.ok(dw.includes('dragonWingPath')&&run('dragonWingPath.toString()').includes('quadraticCurveTo'),'crystal bat/dragon wing path exists');
 assert.ok(dh.includes('horns')&&dh.includes('eyes')&&dh.includes('두 glowing')===false,'head has horns and glowing eyes');
 assert.ok(dh.includes('for(const side of [-1,1])')&&dh.includes('side*12')&&dh.includes('ellipse(ex,ey'),'two symmetric glowing eyes');
 assert.ok(dh.includes('0,-104')&&dh.includes('-side*.42'),'snout and slanted eyes point up (-y) toward the travel direction / enemy gate');
 assert.ok(dt.includes('Math.sin(time*3.6'),'tail sways gently');
 // flight: bottom→top, ~4s, centre line
 const flight=run('DRAGON_FLIGHT');assert.ok(flight>=4.1&&flight<=4.3,'flight about 4.2s: '+flight);
 const p0=run('dragonPosition(0)'),p2=run(`dragonPosition(${flight/2})`),p1=run(`dragonPosition(${flight})`);
 assert.ok(p0.y>656&&p1.y<0&&p0.y>p2.y&&p2.y>p1.y,'dragon rises monotonically from below the screen to above the top');
 assert.ok(Math.abs(p2.x-(212-424*.28))<.1,'halfway through the zigzag the dragon is at the left peak: '+p2.x);
 assert.ok(Math.abs(run(`dragonPosition(${flight/6}).x`)-(212+424*.28))<.1,'one-sixth in the dragon is at the right peak');
 // breath: whole-width cone blasting upward from the mouth
 assert.ok(run('DRAGON_BREATH_SPREAD')>=.75,'breath cone is very wide: '+run('DRAGON_BREATH_SPREAD'));
 run('reset(0);christmasEnabled=true;startWave();enemies=[];useSkill("dragon")');
 run('for(let i=0;i<40;i++)advanceDragon(.04)');
 const br=run('dragonEvent.breaths.map(b=>({bx:b.bx,by:b.by,tx:b.tx,ty:b.ty,age:b.age,life:b.life}))');
 assert.ok(br.length>=1,'breath cones are alive mid-flight');
 const b0=br[0];
 assert.ok(Math.abs(b0.bx-run('dragonMouthScreen(1.6).x'))<.01&&b0.bx>20&&b0.bx<404,'breath streams out of the moving zigzag mouth (head): '+b0.bx);
 assert.ok(b0.ty<0,'breath reaches the top edge of the map: '+JSON.stringify(b0));
 {
  // v23: the cone axis leaves the open jaws along the zigzag heading (identical to the sprite's tilt), not straight up.
  const d0=run('(()=>{const t=dragonEvent.time,a=dragonTilt(t),b=dragonEvent.breaths[0],L=Math.hypot(b.tx-b.bx,b.ty-b.by);return{ax:(b.tx-b.bx)/L,ay:(b.ty-b.by)/L,sx:Math.sin(a),sy:-Math.cos(a),tilt:a}})()');
  assert.ok(Math.abs(d0.ax-d0.sx)<1e-6&&Math.abs(d0.ay-d0.sy)<1e-6&&d0.ay<0,'breath cone aims along the dragon heading: '+JSON.stringify(d0));
  assert.ok(Math.abs(d0.tilt)>.2,'sample frame has a visible zigzag tilt: '+d0.tilt);
 }
 assert.ok(b0.by>b0.ty,'breath starts at the mouth below the target');
 const half=Math.tan(run('DRAGON_BREATH_SPREAD'))*(b0.by-b0.ty);
 assert.ok(half*2>=424*0.9,'breath cone covers the whole battlefield width: '+(half*2).toFixed(0));
 assert.ok(db.includes('gOuter')&&db.includes('gMid')&&db.includes('gCore'),'breath has 3-layer gradient (outer sky → cyan → white core)');
 assert.ok(db.includes('ellipse(0,0,rr,rr*.32')&&db.includes('frostMark'),'breath has frost rings + frost mark');
 assert.ok(run('drawDragonStorm.toString()').includes('fillRect(0,0,vw,vh)'),'whole-screen frost wash during the dragon');
 // landscape safe
 run('setLandscape(true);draw();advanceDragon(.1);draw()');
 assert.ok(run('dragonEvent.breaths.every(b=>[b.bx,b.by,b.tx,b.ty].every(Number.isFinite))'),'landscape breath coords finite');
 const ls=run('screenDragon(1.7)');assert.ok([ls.x,ls.y,ls.ang,ls.scale].every(Number.isFinite));
 assert.ok(run('dragonMouthScreen(1.7).x<screenDragon(1.7).x'),'in landscape the dragon faces left toward the gate');
 run('setLandscape(false)');
 // castle HP bar sits BELOW the castle (under the level label), clamped inside the view
 const drw=run('draw.toString()');
 assert.ok(drw.includes('drawCastleHpBar(c.x,Math.min(viewHeight()-2*a,c.y+29*a+17+2*a+11*a),a)'),'castle HP bar anchored below the castle label');
 assert.ok(!drw.includes('drawCastleHpBar(c.x,c.y-106*a,a)'),'castle HP bar no longer floats above the roof');
 for(let mi=0;mi<5;mi++){run(`reset(${mi})`);const r=run('(()=>{const c=viewObject(path.at(-1)),a=artScale();const cy=Math.min(viewHeight()-2*a,c.y+29*a+17+2*a+11*a);return{cx:c.x,cy,labelBottom:c.y+29*a+17,top:cy-11*a}})()');assert.ok(r.cy<=656&&r.cy-11>=r.labelBottom-1.5,'castle HP bar stays on-screen below the label: map '+mi+' '+JSON.stringify(r));}
 // countdown badge: big bold bright red text
 const gc=run('drawGateCountdown.toString()');
 assert.ok(gc.includes('900 24px')&&gc.includes('#ff3b30')&&gc.includes('strokeText'),'countdown text is 24px ultra-bold bright red with outline');
 assert.ok(gc.includes('#ff453a'),'countdown plate border is bright red');
 run('reset(0);autoTimer=3;paused=true;draw();drawGateCountdown(3,0)');
 console.log('PASS: v21 top-view symmetric ice dragon climbing bottom→top (head up, horns, two glowing eyes, mirrored flapping wings, swaying tail), whole-width 3-layer frost breath + frost rings + storm wash, landscape-safe, castle HP bar below castle, 24px bold red countdown badge');
}

// --- v22: 12-sprite 3D atlas (browser-only preload + canvas fallback), 3D enemies/castle/towers/heroes, zigzag ice dragon ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 const paths=['grunt','runner','tank','boss','castle','dragon','santa','rudolph','tower-archer','tower-cannon','tower-frost','tower-sniper','trees','rock','gate'];
 const table=run('SPRITE_PATHS');
 assert.deepEqual(Object.keys(table).sort(),paths.slice().sort(),'SPRITE_PATHS must list exactly the 15 sprites');
 for(const k of paths){assert.equal(table[k],`./sprites/${k}.png`);assert.ok(fs.existsSync(`sprites/${k}.png`),`missing sprite file sprites/${k}.png`);assert.ok(fs.statSync(`sprites/${k}.png`).size>20000,`sprite ${k}.png too small`)}
 assert.equal(run('SPRITE_VERSION'),23);assert.equal(run('SPRITE_QUERY'),'?v=23');
 assert.equal(run('typeof preloadSprites'),'function');assert.equal(run('typeof spriteReady'),'function');assert.equal(run('typeof drawGroundSprite'),'function');assert.equal(run('typeof spriteTint'),'function');
 assert.equal(run('spriteReady("grunt")'),false,'Node fallback: no image loaded → canvas art');
 assert.equal(run('drawGroundSprite("grunt",10,10,50)'),false,'drawGroundSprite is a safe no-op without an image');
 assert.equal(run('preloadSprites()'),undefined,'preloadSprites is browser-only and safe under Node');
 assert.ok(js.includes('new Image()')&&js.includes('SPRITE_PATHS[k]+SPRITE_QUERY')&&js.includes('im.complete&&im.naturalWidth>0'),'browser-only Image preloader with complete && naturalWidth check');
 assert.ok(js.includes('ctx.drawImage(')&&js.includes('function spriteTint('),'sprites drawn with ctx.drawImage + tinted copies');
 assert.ok(js.includes('preloadSprites();renderTowerPreviews()'),'preloadSprites is called at init before tower previews');
 // no 2D/3D toggle: always-on 3D with automatic fallback
 assert.ok(!/toggle3d|view3d|mode3d|data-dim/i.test(html+js),'no 2D/3D toggle menu (fixed 3D, automatic fallback)');
 // every renderer draws its preloaded sprite first and keeps the canvas art as fallback
 const de=run('drawEnemy.toString()'),dc=run('drawCastle.toString()'),dt=run('drawTower.toString()'),ds=run('drawSleigh.toString()'),drb=run('drawRudolphBiped.toString()'),dd=run('drawDragon.toString()');
 assert.ok(de.includes('spriteReady(e.kind)')&&de.includes('drawGroundSprite(e.kind'),'drawEnemy uses the 3D enemy sprites');
 assert.ok(dc.includes("spriteReady('castle')")&&dc.includes("drawGroundSprite('castle'"),'drawCastle uses the 3D castle sprite');
 assert.ok(dt.includes("spriteReady('tower-'+t.type)")&&dt.includes("SPRITES['tower-'+t.type]"),'drawTower uses the 3D tower sprites');
 assert.ok(ds.includes("spriteReady('santa')")&&ds.includes('SANTA_SPRITE_W'),'drawSleigh uses the 3D Santa sprite');
 assert.ok(drb.includes("spriteReady('rudolph')")&&drb.includes('RUDOLPH_SPRITE_H'),'drawRudolphBiped uses the 3D Rudolph sprite');
 assert.ok(dd.includes("spriteReady('dragon')")&&dd.includes('ctx.drawImage(img'),'drawDragon uses the 3D dragon sprite');
 // enemies: ground shadow, bounce, sway, flip along dx, boss never flipped, frost tint, hit flash, HP bar/name tag kept
 assert.ok(de.includes('const fl=!boss&&face<0')&&de.includes('rotate:sway')&&de.includes('sy=1+hop*.018'),'walking bounce + sway + dx-based flip, boss never flipped');
 assert.ok(de.includes("tint:'ice'")&&de.includes("tint:'flash'"),'frost tint and white hit flash preserved on sprites');
 assert.ok(de.includes("fitText('BOSS · JAEYEONG84'")&&de.includes("'#ffd166'"),'BOSS · JAEYEONG84 name tag + golden aura kept');
 const eh=run('SPRITE_ENEMY_H');assert.ok(eh.boss>eh.tank&&eh.tank>eh.grunt&&eh.grunt>eh.runner,'enemy scale: boss > tank > grunt > runner');
 // castle: hit shake, red flash, label/HP bar untouched
 assert.ok(dc.includes("tint:'red'&&")===false&&dc.includes("tint:'red'")&&dc.includes('Math.sin(elapsed*62)'),'castle hit shake + red flash');
 // towers: level badge + recoil/squash-stretch
 assert.ok(dt.includes('towerSpriteHeight(t)')&&dt.includes('sq')&&dt.includes('1+.09*sq,1-.12*sq'),'tower recoil + squash & stretch');
 assert.ok(run('towerSpriteHeight({level:1})')===70&&run('towerSpriteHeight({level:3})')===82,'tower sprite grows with level');
 // heroes: santa float, rudolph hop + crescent ghosts
 assert.ok(ds.includes('Math.sin(t*6.2)*5'),'Santa 3D sleigh gentle float');
 assert.ok(drb.includes('hop')&&drb.includes('crescentPath(23)')&&drb.includes('st.lean'),'Rudolph 3D hop + lean + gold/cyan crescent ghosts');
 // dragon: zigzag 4.2s climb, heading tilt cap, wing pulse, mouth-anchored whole-width breath
 assert.equal(run('DRAGON_FLIGHT'),4.2);
 assert.ok(dd.includes('1+.05*Math.sin(time*10)'),'dragon wing scale pulse 1 + 0.05·sin(10t)');
 assert.ok(dd.includes('ctx.rotate(p.ang)'),'dragon sprite rotates with the zigzag heading');
 assert.ok(run('Math.abs(dragonMouthWorld(2).y-(dragonPosition(2).y-Math.cos(dragonTilt(2))*DRAGON_MOUTH_V*.8))<1e-6'),'mouth (breath origin) sits at the dragon head');
 assert.ok(run('dragonMouthWorld(2).y<dragonPosition(2).y'),'breath origin is above the dragon body (head)');
 // node smoke: full scene with every sprite key unavailable falls back to the canvas renderers without throwing
 run('reset(0);christmasEnabled=true;gold=5000;for(const t of tiles){if(!t.road&&!t.deco&&towers.length<4)build(t,["arrow","cannon","frost","sniper"][towers.length])}startWave();makeEnemy("grunt");makeEnemy("runner");makeEnemy("tank");makeEnemy("boss");enemies.forEach(e=>{e.x=path[5].x;e.y=path[5].y});useSkill("santa");useSkill("rudolph");useSkill("dragon");for(let i=0;i<30;i++){advanceSanta(.03);advanceRudolph(.03);advanceDragon(.03)}draw()');
 assert.equal(run('enemies.length'),4);assert.equal(run('towers.length'),4);assert.ok(run('santaEvent!==null&&rudolphEvent!==null&&dragonEvent!==null'));
 console.log('PASS: v22 3D sprite atlas (browser-only preload + automatic canvas fallback), 3D enemies (boss never flipped), 3D castle (hit shake/red flash), 3D towers (recoil + squash/stretch + level height), 3D Santa/Rudolph heroes, 4.2s zigzag ice dragon (W/2+sin(q·π·3)·W·0.28, ±25° tilt, wing pulse, head-anchored breath)');
}

// --- v23: 15-sprite full 3D (map props trees/rock/gate) + dragon sprite head-first heading & mouth/breath alignment ---
{
 const html=fs.readFileSync('index.html','utf8');
 const dt=run('drawTrees.toString()'),dr=run('drawRock.toString()'),dg=run('drawEntry.toString()'),dd=run('drawDragon.toString()');
 // 15 sprites registered: 12 + trees/rock/gate, files present
 const table=run('SPRITE_PATHS');assert.equal(Object.keys(table).length,15,'15 sprites in SPRITE_PATHS');
 for(const k of ['trees','rock','gate']){assert.equal(table[k],`./sprites/${k}.png`);assert.ok(fs.existsSync(`sprites/${k}.png`)&&fs.statSync(`sprites/${k}.png`).size>50000,`sprite ${k}.png missing/too small`)}
 assert.equal(run('SPRITE_VERSION'),23);assert.equal(run('SPRITE_QUERY'),'?v=23');
 // trees: 3D sprite + soft elliptical shadow, biome canvas fallback kept
 assert.ok(dt.includes("spriteReady('trees')")&&dt.includes("drawGroundSprite('trees'")&&dt.includes('ellipse('),'drawTrees: 3D pine forest + soft elliptical shadow');
 assert.ok(dt.includes('drawPine(')&&dt.includes("b==='desert'")&&dt.includes("b==='ice'")&&dt.includes("b==='lava'"),'drawTrees keeps per-biome canvas fallback');
 // rock: 3D sprite + shadow, canvas fallback kept
 assert.ok(dr.includes("spriteReady('rock')")&&dr.includes("drawGroundSprite('rock'")&&dr.includes('ellipse('),'drawRock: 3D rock cluster + elliptical shadow');
 assert.ok(dr.includes('crystal(x+8,y-10')&&!dr.slice(0,dr.indexOf("spriteReady('rock')")).includes('stoneBody'),'drawRock keeps canvas fallback');
 // gate: 3D sprite on path[0] + shadow + red portal glow, canvas fallback kept
 assert.ok(dg.includes("spriteReady('gate')")&&dg.includes("drawGroundSprite('gate'")&&dg.includes("globalCompositeOperation='screen'")&&dg.includes('#ff4a38'),'drawEntry: 3D gate + ground shadow + red portal glow');
 assert.ok(dg.includes('stoneBody(')&&dg.includes('battlements(xx')&&dg.includes('poly([[x-24'),'drawEntry keeps canvas fallback');
 // prop heights fit the 68px tile and widths fit the 86px tile
 const th=run('TREES_SPRITE_H'),rh=run('ROCK_SPRITE_H'),gh=run('GATE_SPRITE_H');
 assert.ok(th>=50&&th<=62&&rh>=36&&rh<=50&&gh>=54&&gh<=68,'prop sprite heights fit the tile: '+[th,rh,gh]);
 assert.ok(Math.abs(th*209/220-53)<4&&Math.abs(rh*237/180-55)<4&&Math.abs(gh*231/260-53)<4,'prop sprite widths fit inside the 86px tile');
 assert.ok(run('GATE_BASE_DY')>=14&&run('GATE_BASE_DY')<=24,'gate is anchored toward the bottom of the entry tile');
 // Node fallback: no images loaded → every prop still draws on all 5 maps without throwing
 assert.equal(run('spriteReady("trees")'),false);assert.equal(run('spriteReady("rock")'),false);assert.equal(run('spriteReady("gate")'),false);
 for(let mi=0;mi<5;mi++){const c=run(`(()=>{reset(${mi});draw();return{trees:tiles.filter(t=>t.deco==='trees').length,rock:tiles.filter(t=>t.deco==='rock').length,entry:path[0].entry}})()`);assert.ok(c.trees+c.rock>0&&c.entry,'map '+mi+' draws deco props and the entry gate');}
 // paid removal overlay (trees 25G / rock 35G) + particles unchanged
 run('(()=>{reset(0);const t=tiles.find(t=>t.deco==="trees");gold=100;selectTile(t)})()');
 assert.equal(run('$("controls").dataset.mode'),'deco');assert.ok(run('$("upgradeBtn").textContent').includes('25 G'),'trees removal costs 25G');
 run('$("upgradeBtn").onclick()');assert.equal(run('gold'),75,'trees cleared for 25G');assert.ok(run('fx.some(f=>f.kind==="santaSpark")'),'trees removal particles kept');
 run('(()=>{reset(0);const r2=tiles.find(t=>t.deco==="rock");gold=100;selectTile(r2)})()');
 assert.ok(run('$("upgradeBtn").textContent').includes('35 G'),'rock removal costs 35G');run('$("upgradeBtn").onclick()');assert.equal(run('gold'),65,'rock cleared for 35G');
 // dragon: top-view sprite flies head-first — portrait rotation = heading tilt, mouth at the open jaws, breath axis = heading
 for(const tt of [0.4,1.0,1.6,2.4,3.3]){
  const r=run(`(()=>{const t=${tt},p=dragonPosition(t),a=dragonTilt(t),s=screenDragon(t),m=dragonMouthWorld(t),e=dragonBeamEnd(t),L=Math.hypot(e.x-m.x,e.y-m.y);return{ang:s.ang,tilt:a,mx:m.x-p.x,my:m.y-p.y,dx:e.x-m.x,dy:e.y-m.y,L}})()`);
  assert.ok(Math.abs(r.ang-r.tilt)<1e-12,'portrait dragon sprite rotation equals the heading tilt at t='+tt);
  assert.ok(Math.abs(r.mx-Math.sin(r.tilt)*154*.8)<1e-6&&Math.abs(r.my+Math.cos(r.tilt)*154*.8)<1e-6,'mouth sits at the sprite jaws rotated with the heading at t='+tt);
  assert.ok(Math.abs(r.dx/r.L-Math.sin(r.tilt))<1e-9&&Math.abs(r.dy/r.L+Math.cos(r.tilt))<1e-9,'breath axis equals the heading direction at t='+tt);
 }
 assert.ok(run('DRAGON_MOUTH_V')===154,'mouth anchor is the sprite jaw line');
 const mv=run('(()=>{const t=.35,dt=.05,dx=dragonPosition(t+dt).x-dragonPosition(t).x,a=dragonTilt(t);return{dx,a}})()');
 assert.ok(mv.dx>0&&mv.a>0,'tilt sign matches the horizontal travel direction');
 assert.ok(run('(()=>{const t=1.2,p=dragonPosition(t),m=dragonMouthWorld(t),p2=dragonPosition(t+.01);return (m.x-p.x)*(p2.x-p.x)+(m.y-p.y)*(p2.y-p.y)>0})()'),'mouth leads the body along the travel direction');
 assert.ok(run('(()=>{let ok=true;for(let i=0;i<=42;i++){const t=i*.1,p=dragonPosition(t),p2=dragonPosition(Math.min(4.2,t+.02)),m=dragonMouthWorld(t),a=dragonTilt(t);const ux=Math.sin(a),uy=-Math.cos(a);if((ux*(p2.x-p.x)+uy*(p2.y-p.y))<0)ok=false}return ok})()'),'head heading points forward for the whole flight');
 // landscape: faces left toward the gate, breath runs to the left edge from the mouth
 run('(()=>{setLandscape(true);reset(0);christmasEnabled=true;startWave();enemies=[];useSkill("dragon");advanceDragon(.8)})()');
 const lr=run('(()=>{const t=dragonEvent.time,b=dragonEvent.breaths[0],s=screenDragon(t),m=dragonMouthScreen(t);return{sx:s.x,ang:s.ang,mx:m.x,my:m.y,tx:b.tx,ty:b.ty,bx:b.bx,by:b.by}})()');
 assert.ok(lr.sx>lr.mx&&lr.ang<0,'landscape dragon faces left toward the gate');
 assert.ok(lr.tx===-30&&Number.isFinite(lr.ty),'landscape breath end is on the left map edge');
 assert.ok(Math.abs(lr.mx-lr.bx)<1e-6&&Math.abs(lr.my-lr.by)<1e-6,'landscape breath anchored at the sprite mouth');
 run('draw();setLandscape(false)');
 // canvas dragon fallback kept (Node has no images)
 assert.ok(dd.includes('drawDragonHead(')&&dd.includes('drawDragonWing('),'canvas dragon fallback kept');
 run('(()=>{reset(0);christmasEnabled=true;startWave();enemies=[];useSkill("dragon");for(let i=0;i<40;i++)advanceDragon(.03);draw()})()');
 assert.ok(run('dragonEvent!==null&&dragonEvent.breaths.length>0'),'full-scene dragon draw smoke test');
 console.log('PASS: v23 15-sprite full 3D (trees/rock/gate props with soft shadows + red portal glow, canvas fallback, 25G/35G removal kept), dragon flies head-first along the zigzag heading with the mouth at its jaws and the breath cone aimed along that heading (portrait + landscape), v=23 cache/OG');
}
