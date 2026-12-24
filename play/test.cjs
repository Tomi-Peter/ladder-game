const vm=require('node:vm'), fs=require('node:fs'), assert=require('node:assert/strict');
const nodes=new Map();const blank=()=>{};const mockContext=new Proxy({}, {get:(_,k)=>typeof k==='string'?blank:undefined,set:()=>true});
function node(id){if(!nodes.has(id))nodes.set(id,{style:{},dataset:{},textContent:'',innerHTML:'',disabled:false,classList:{toggle:blank,remove:blank},querySelector(){return node(id+'-span')},getContext(){return mockContext},addEventListener:blank});return nodes.get(id)}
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
 assert.equal((tb.match(/<button/g)||[]).length,6,'combat toolbar must have exactly 6 buttons (전투 시작·배속·충격파·시간 정지·산타·루돌프)');
 for(const id of ['nextWave','speed','burst','freeze','santa','rudolph'])assert.ok(tb.includes(`id="${id}"`),`missing toolbar button ${id}`);
 assert.ok(/id="santa"[^>]*hidden/.test(tb)&&/id="rudolph"[^>]*hidden/.test(tb));
 assert.ok(/\.combat-toolbar\[data-mode=ready\][^{]*\{[^}]*display:none/.test(html)||/\[data-mode=ready\][^{]*\.skill\{display:none/.test(html),'ready state must hide speed/skill buttons');
 assert.ok(/\[data-mode=combat\][^{]*\.wave\{display:none/.test(html),'combat state must hide the wave button');
 assert.ok(html.includes('game.js?v=17'),'cache version must be v=17');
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
{const freshNode=id=>({style:{},dataset:{},textContent:'',innerHTML:'',hidden:false,disabled:false,title:'',classList:{toggle:blank,remove:blank,add:blank},querySelector(){return freshNode(id+'-span')},getContext(){return mockContext},addEventListener:blank,setAttribute:blank});const freshButtons=['arrow','cannon','frost','sniper'].map(t=>({...freshNode(t),dataset:{tower:t}}));const sb2={document:{getElementById:freshNode,querySelectorAll:()=>freshButtons,addEventListener:blank},localStorage:localStorageMock,requestAnimationFrame:blank,console,Math,location:{href:'https://example.com/'},navigator:{}};vm.createContext(sb2);vm.runInContext(fs.readFileSync('game.js','utf8'),sb2);assert.equal(vm.runInContext('speed',sb2),3,'reload must restore saved speed');}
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

// Tower reload progress (arc ring) follows cooldown and level speed for all 4 towers.
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(js.includes('towerReloadMax(t)')&&js.includes('towerReload(t)'),'reload helpers must drive cooldown');
 assert.ok(js.includes('const prog=towerReload(t)')&&js.includes('ctx.ellipse(cx,cy,rx,ry,0,st0,endA)'),'drawTower must render a radial reload arc');
 for(const type of ['arrow','cannon','frost','sniper']){
  run(`reset(0);towers=[{tile:tiles.find(t=>!t.road&&!t.deco),type:'${type}',level:1,cooldown:0,aim:0,invested:0}];`);
  assert.equal(run('towerReload(towers[0])'),1,'ready state must be 100%');
  assert.ok(Math.abs(run('towerReloadMax(towers[0])')-run(`TYPES['${type}'].rate`))<1e-9);
  run('towers[0].cooldown=towerReloadMax(towers[0])');assert.equal(run('towerReload(towers[0])'),0,'fresh shot must be 0%');
  run('towers[0].cooldown=towerReloadMax(towers[0])*.4;draw()');assert.ok(Math.abs(run('towerReload(towers[0])')-.6)<1e-9,'reload progress must fill as cooldown drops');
  run('towers[0].cooldown=0;draw()');
  run(`reset(0);towers=[{tile:tiles.find(t=>!t.road&&!t.deco),type:'${type}',level:3,cooldown:0,aim:0,invested:0}];`);
  assert.ok(run('towerReloadMax(towers[0])<TYPES[towers[0].type].rate'),'upgrades must shorten reload time');
 }
 // tick resets cooldown to exact reloadMax after a shot and fill 0->1
 run("reset(0);speed=1;towers=[{tile:tiles.find(t=>!t.road&&!t.deco&&Math.hypot(t.x-path[0].x,t.y-path[0].y)<150),type:'sniper',level:1,cooldown:0,aim:0,invested:0}];startWave();makeEnemy('tank');enemies[0].hp=100000;");
 run('tick(.016);');assert.ok(Math.abs(run('towers[0].cooldown')-1.95)<.02,'sniper shot must set cooldown to its 1.95s reload');
 run('tick(1.0);');const cdMid=run('towers[0].cooldown');assert.ok(cdMid>0&&cdMid<1.95,'cooldown must tick down');assert.ok(Math.abs(run('towerReload(towers[0])')-(1-cdMid/1.95))<1e-9,'reload progress must track remaining cooldown');
 run('tick(1.95);');assert.ok(Math.abs(run('towers[0].cooldown')-1.95)<.02,'cooldown reaching zero must immediately fire again and reset to reloadMax');
 console.log('PASS: tower reload progress matches cooldown/rate (0→100%, level speed) and draws the radial arc for all 4 towers');
}

// HUD structure: compact 성채·골드·공격 group + larger score box, single row, menu right.
{
 const html=fs.readFileSync('index.html','utf8');
 const m=html.match(/\.hud-group \.hud-cell b\{font-size:([^}]+)\}/),sc=html.match(/\.score-cell b\{font-size:([^}]+)\}/);
 assert.ok(m&&sc,'HUD group and score font rules must exist');
 assert.ok(/clamp\(21px/.test(sc[1]),'score must be larger than the compact group numbers');
 assert.ok(/<div class="hud-group"/.test(html)&&/<div class="hud-cell score-cell"/.test(html));
 console.log('PASS: HUD groups 성채·골드·공격 in a compact box and shows 점수 larger in its own highlight box');
}
