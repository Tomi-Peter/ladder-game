const vm=require('node:vm'), fs=require('node:fs'), assert=require('node:assert/strict');
const nodes=new Map();const blank=()=>{};const mockContext=new Proxy({}, {get:(_,k)=>typeof k==='string'?blank:undefined,set:()=>true});
function node(id){if(!nodes.has(id))nodes.set(id,{style:{},dataset:{},textContent:'',innerHTML:'',disabled:false,classList:{toggle:blank,remove:blank},querySelector(){return node(id+'-span')},getContext(){return mockContext},addEventListener:blank});return nodes.get(id)}
const buttons=['arrow','cannon','frost','sniper'].map(t=>({...node(t),dataset:{tower:t}}));const sandbox={document:{getElementById:node,querySelectorAll:()=>buttons},localStorage:{getItem:()=>0,setItem:blank},requestAnimationFrame:blank,console,Math,location:{href:'https://example.com/'},navigator:{}};vm.createContext(sandbox);vm.runInContext(fs.readFileSync('game.js','utf8'),sandbox);const run=s=>vm.runInContext(s,sandbox);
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
console.log('PASS: all weapon effects at multiple animation stages, 3x visual-duration independence, damage and frost status');

run('reset(0); gold=100000; for(let t of tiles){if(!t.road&&!t.deco){build(t,"sniper");let tw=towers.at(-1);selectedTower=tw;$("upgradeBtn").onclick();$("upgradeBtn").onclick()}} startWave(); for(let i=0;i<10000&&active;i++)tick(.033)');
assert.equal(run('phase'),'ready');assert.equal(run('completed'),1);assert.equal(run('$("result").style.display'),'none');assert.ok(run('autoTimer')>0);
run('speed=3; for(let i=0;i<280;i++)tick(.033)');assert.equal(run('wave'),2);assert.equal(run('active'),true);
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
run('startWave();$("speed").onclick();useSkill("heal");useSkill("freeze")');assert.equal(run('speed'),2);assert.equal(run('hp'),36);assert.equal(run('skills.heal'),0);assert.equal(run('skills.freeze'),0);
run('draw();$("closeUpgrade").onclick()');assert.equal(run('selectedCastle'),false);assert.equal(run('$("controls").dataset.mode'),'battle');
run('reset(1)');assert.equal(run('castleLevel'),1);assert.equal(run('castleMaxHP()'),20);assert.equal(run('hp'),20);
console.log('PASS: castle hit target, gold, max HP, repair cap, max level, speed and skills during selection, reset');

assert.equal(run('isChristmas(new Date(2026,11,23))'),false);assert.equal(run('isChristmas(new Date(2026,11,24))'),true);assert.equal(run('isChristmas(new Date(2027,0,1))'),false);
run('christmasEnabled=true;reset(0);startWave();makeEnemy("tank");enemies[0].hp=10000;enemies[0].maxHP=10000;enemies[0].x=path.at(-1).x;enemies[0].y=path.at(-1).y-20;useSkill("santa")');assert.equal(run('skills.santa'),0);assert.equal(run('holiday.time'),0);
run('for(let i=0;i<100;i++){advanceChristmas(.03);draw()}');assert.equal(run('holiday.drops'),5);assert.ok(run('enemies[0].hp<10000'));assert.ok(run('fx.some(f=>f.kind==="holiday")'));assert.ok(run('fx.some(f=>f.kind==="sword")'));
run('useSkill("santa");for(let i=0;i<160&&holiday;i++)advanceChristmas(.03)');assert.equal(run('holiday'),null);
run('christmasEnabled=false;reset(0);startWave();makeEnemy("grunt");useSkill("santa")');assert.equal(run('skills.santa'),0);assert.equal(run('holiday'),null);assert.equal(run('$(\"santa\").hidden'),true);
console.log('PASS: Christmas dates, single-use combo skill, five gift impacts, Rudolph melee, event expiry');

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
run('setLandscape(true);christmasEnabled=true;reset(0);startWave();makeEnemy("tank");enemies[0].hp=10000;useSkill("santa");for(let i=0;i<55;i++){advanceChristmas(.03);draw()}');assert.ok(run('holiday.gifts.every(g=>{const p=projectGift(g);return [p.x,p.y,p.tx,p.ty].every(Number.isFinite)})'));
run('setLandscape(false);draw()');assert.ok(run('holiday!==null'));
console.log('PASS: all five landscape camera bounds, invertible touch targets, state-preserving rotate, castle/tower hits, projected muzzle and holiday effects');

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

// Tower sell: 70% refund of cumulative investment, tile becomes buildable again, castle cannot be sold.
{
 const html=fs.readFileSync('index.html','utf8');
 assert.ok(html.indexOf('id="sellTower"')>html.indexOf('id="upgrade"')&&html.indexOf('id="sellTower"')<html.indexOf('id="closeUpgrade"'),'sell button must live in the upgrade overlay');
 run("reset(0); gold=180; var st=tiles.find(t=>!t.road&&!t.deco&&path.every(p=>Math.hypot(p.x-t.x,p.y-t.y)>90)); build(st,'arrow'); selectTile(st)");
 assert.equal(run("$('controls').dataset.mode"),'upgrade');assert.equal(run('gold'),135);assert.equal(run("$('sellTower').textContent"),'판매 +31G');
 assert.equal(run("$('sellTower').style.display")==='none',false);
 run("$('sellTower').onclick()");
 assert.equal(run('towers.length'),0);assert.equal(run('gold'),166);assert.equal(run('selectedTower'),null);assert.equal(run("$('controls').dataset.mode"),'battle');assert.equal(run("$('upgrade').style.display"),'none');
 assert.ok(run("fx.some(f=>f.kind==='pop'&&f.text==='+31G')"));
 run('selectTile(st)');assert.equal(run('selectedTile')===run('st'),true);run("build(st,'cannon')");assert.equal(run('towers.length'),1);assert.equal(run('towers[0].type'),'cannon');assert.equal(run('gold'),91);
 run("reset(0); gold=1000; var st2=tiles.find(t=>!t.road&&!t.deco); build(st2,'arrow'); selectTile(st2); $('upgradeBtn').onclick(); $('upgradeBtn').onclick()");
 assert.equal(run('towers[0].level'),3);assert.equal(run('towerInvested(towers[0])'),159);assert.equal(run('gold'),841);assert.equal(run("$('sellTower').textContent"),'판매 +111G');
 run("$('sellTower').onclick()");assert.equal(run('towers.length'),0);assert.equal(run('gold'),952);
 run('reset(0); gold=500; selectCastle()');
 assert.equal(run("$('controls').dataset.mode"),'castle');assert.equal(run("$('sellTower').style.display"),'none');assert.equal(run("$('upgrade').style.display"),'flex');
 assert.equal(run('sellSelectedTower()'),false);assert.equal(run('castleLevel'),1);assert.equal(run('gold'),500);assert.equal(run("$('controls').dataset.mode"),'castle');
 run("reset(0); gold=500; selectCastle(); startWave(); sellSelectedTower()");assert.equal(run('gold'),500);assert.equal(run("$('controls').dataset.mode"),'castle');
 console.log('PASS: tower sell refunds 70% of invested gold, frees the tile, closes overlay; castle cannot be sold');
}
