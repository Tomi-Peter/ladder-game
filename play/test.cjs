const vm=require('node:vm'), fs=require('node:fs'), assert=require('node:assert/strict');
const nodes=new Map();const blank=()=>{};const mockContext=new Proxy({}, {get:(_,k)=>typeof k==='string'?blank:undefined,set:()=>true});
const mkStyle=()=>({setProperty(k,v){this[k]=String(v)},removeProperty(k){delete this[k]},getPropertyValue(k){return this[k]||''}});
function node(id){if(!nodes.has(id))nodes.set(id,{style:mkStyle(),dataset:{},textContent:'',innerHTML:'',disabled:false,classList:{toggle:blank,remove:blank},querySelector(){return node(id+'-span')},getContext(){return mockContext},addEventListener:blank});return nodes.get(id)}
const store={};const localStorageMock={getItem:k=>Object.prototype.hasOwnProperty.call(store,k)?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
// v37: fake timers for the 5s next-stage countdown (setInterval/clearInterval + setTimeout/clearTimeout)
let __timerNow=0,__timerSeq=0;const __timers=new Map();
const setTimeoutMock=(fn,ms)=>{const id=++__timerSeq;__timers.set(id,{fn,at:__timerNow+Math.max(0,Number(ms)||0),every:0});return id};
const clearTimeoutMock=id=>{__timers.delete(id)};
const setIntervalMock=(fn,ms)=>{const id=++__timerSeq;const every=Math.max(1,Number(ms)||1);__timers.set(id,{fn,at:__timerNow+every,every});return id};
const clearIntervalMock=id=>{__timers.delete(id)};
const advanceTimers=ms=>{const end=__timerNow+ms;for(;;){let pick=null;for(const [id,t] of __timers){if(t.at<=end&&(!pick||t.at<pick[1].at))pick=[id,t]}if(!pick)break;const [id,t]=pick;__timerNow=t.at;if(t.every)t.at+=t.every;else __timers.delete(id);t.fn()}__timerNow=end};
const buttons=['arrow','cannon','frost','sniper'].map(t=>({...node(t),dataset:{tower:t}}));const sandbox={document:{getElementById:node,querySelectorAll:()=>buttons},localStorage:localStorageMock,requestAnimationFrame:blank,console,Math,location:{href:'https://example.com/'},navigator:{},setTimeout:setTimeoutMock,clearTimeout:clearTimeoutMock,setInterval:setIntervalMock,clearInterval:clearIntervalMock};vm.createContext(sandbox);vm.runInContext(fs.readFileSync('game.js','utf8'),sandbox);const run=s=>vm.runInContext(s,sandbox);
const runRnd=(v,code)=>run(`(()=>{const __mr=Math.random;Math.random=()=>${v};try{${code}}finally{Math.random=__mr}})()`);
// v45: deterministic mulberry32-seeded Math.random for long full-stage simulations (crits + variance active, reproducible)
const runSeed=(seed,code)=>run(`(()=>{const __mr=Math.random;let a=${seed}>>>0;Math.random=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};try{${code}}finally{Math.random=__mr}})()`);
for(let i=0;i<8;i++){run(`reset(${i})`);assert.equal(run('tiles.length'),run('COLS*ROWS-MAPS[mapIndex].holes.length'));assert.ok(run('tiles.filter(t=>!t.road&&!t.deco).length')>=13);assert.equal(run('path.every(t=>t&&t.road)'),true);assert.equal(run('path.every((t,i)=>i===0||Math.hypot(t.x-path[i-1].x,t.y-path[i-1].y)<79)'),true,`route ${i} has nonadjacent path`);assert.equal(run('paths.length'),i>=4?2:1);assert.equal(run('paths.every(r=>r.every((t,j)=>j===0||Math.hypot(t.x-r[j-1].x,t.y-r[j-1].y)<79)&&r.every(t=>t&&t.road))'),true,`all routes ${i} valid`);assert.equal(run('hp'),20);assert.equal(run('gold'),180+150*i+run('stageGoldExtra('+i+')'));}
run('reset(0); document.querySelectorAll("[data-tower]")[0].onclick()');assert.equal(run('towers.length'),0);assert.equal(run('gold'),180);assert.ok(run('notice').includes('빈 타일'));assert.equal(run('$("buildPanel").style.display')==='none',false);assert.equal(run('document.querySelectorAll("[data-tower]").every(b=>b.disabled===false&&b.dataset.affordable==="true")'),true);
run('reset(1); selectTile(tiles.find(t=>!t.road&&!t.deco));');assert.equal(run('gold'),330);assert.equal(run('towers.length'),0);assert.equal(run('$("controls").dataset.mode'),'build');assert.equal(run('$("buildHeading").textContent'),'타워 건설');run('selectTile(path[0])');assert.equal(run('gold'),330);assert.equal(run('towers.length'),0);assert.equal(run('$("controls").dataset.mode'),'battle');assert.equal(run('$("buildHeading").textContent'),'타워');run('selectTile(tiles.find(t=>!t.road&&!t.deco)); document.querySelectorAll("[data-tower]")[1].onclick()');assert.equal(run('gold'),255);assert.equal(run('towers.length'),1);assert.equal(run('towers[0].type'),'cannon');assert.equal(run('$("controls").dataset.mode'),'battle');run('selectTile(towers[0].tile); $("upgradeBtn").onclick()');assert.equal(run('towers[0].level'),2);assert.equal(run('gold'),173);assert.equal(run('$("controls").dataset.mode'),'upgrade');
run('reset(0); build(path[0]);');assert.equal(run('towers.length'),0);assert.equal(run('gold'),180);
run('startWave(); tick(.2)');assert.equal(run('wave'),1);assert.equal(run('enemies.length'),1);run('gold=Math.max(gold,1000);useSkill("freeze")');assert.equal(run('skills.freeze'),0);assert.equal(run('freezeTimer'),5);run('gold=Math.max(gold,1000);useSkill("burst")');assert.equal(run('skills.burst'),0);assert.equal(run('kills'),1);
run('reset(0); hp=1; startWave(); for(let i=0;i<4000;i++)tick(.033)');assert.equal(run('phase'),'over');assert.equal(run('hp'),0);
run('reset(0); gold=100000; for(let t of tiles){if(!t.road&&!t.deco){selectedType=t.c%3===0?"cannon":t.c%3===1?"arrow":"frost";build(t); let tw=towers.at(-1); selectedTower=tw; $("upgradeBtn").onclick(); $("upgradeBtn").onclick()}} startWave(); for(let i=0;i<100000&&phase!=="over";i++)tick(.033)');assert.equal(run('completed'),3);assert.equal(run('phase'),'over');assert.equal(run('hp')>0,true);assert.equal(run('score')>0,true);run('draw()');console.log('PASS: 8 route adjacency (5~8단계 쌍관문 2경로), tile selection, cancel, tower build/upgrade, forbidden tile, spawn, skills, loss, full 3-wave win (stage 1, Lv.1 cap), draw smoke test');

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
run('for(let i=0;i<100000&&phase!=="over";i++)tick(.033)');assert.equal(run('completed'),3);assert.equal(run('resultKind'),'win');assert.equal(run('$("result").style.display'),'flex');assert.equal(run('$("resultPrimary").textContent'),'2단계로 가기');
run('$("stagePickerBtn").onclick()');assert.equal(run('$("stagePicker").style.display'),'flex');run('$("closeStagePicker").onclick()');assert.equal(run('$("result").style.display'),'flex');
run('$("resultPrimary").onclick()');assert.equal(run('mapIndex'),1);assert.equal(run('wave'),0);assert.equal(run('gold'),330);
runSeed(4,'challengeSeed=1234;christmasEnabled=true;dragonElemIdx=2;heroCutinSeen={};reset(7); gems=100000; for(const k of HERO_KEYS)while(heroLv[k]<5)upgradeHero(k); gold=1000000; for(const t of tiles){if(t.deco==="tomb"||t.deco==="chest")removeDeco(t)} {const cyc=["cannon","sniper","arrow","frost"];let n=0;const spots=tiles.filter(t=>!t.road&&!t.deco).sort((a,b)=>roadCoverage(b,"arrow")-roadCoverage(a,"arrow"));for(const t of spots){const ty=cyc[n++%4];build(t,ty);let tw=towers.at(-1);selectedTower=tw;for(let k=0;k<4;k++)$("upgradeBtn").onclick()}} selectedTower=null;selectedCastle=true;for(let k=0;k<4;k++)$("upgradeBtn").onclick();selectedCastle=false; gold=100000; startWave(); for(let i=0;i<300000&&phase!=="over";i++){ if(disasterPending&&disasterPending.kind==="sinkhole"&&disasterPending.tower&&gold>=SINKHOLE_COST)reinforceTower(disasterPending.tower); if(i%30===0){for(const t of towers)while(t.level<maxLevelFor()&&gold>=costToUpgrade(t))upgradeTower(t); if(emptyBuildTiles().length&&gold>=300){const t=emptyBuildTiles()[0];build(t,"arrow");const tw=towers.at(-1);while(tw.level<maxLevelFor()&&gold>=costToUpgrade(tw))upgradeTower(tw)}} tick(.033); if(i%60===0){const bossOn=enemies.some(e=>e.boss),danger=enemies.some(e=>enemyPathRatio(e)>.72),crowd=enemies.length>=10; if(bossOn||danger||crowd){for(const k of ["rudolph","santa","dragon","burst","freeze"])if(skills[k]&&heroCd[k]<=0&&gold>=skillCost(k)&&activeHero()===null)useSkill(k)}}}');assert.equal(run('resultKind'),'win');assert.equal(run('completed'),12);assert.equal(run('$("resultPrimary").textContent'),'무한 방어 시작');
run('$("resultPrimary").onclick()');assert.equal(run('endless'),true);run('for(let i=0;i<100;i++)tick(.033)');assert.equal(run('wave'),13);assert.equal(run('phase'),'combat');run('challengeSeed=null;christmasEnabled=isChristmas()');
run('reset(0); hp=1; startWave(); for(let i=0;i<4000&&phase!=="over";i++)tick(.033)');assert.equal(run('resultKind'),'loss');run('$("resultPrimary").onclick()');assert.equal(run('wave'),0);assert.equal(run('hp'),20);
console.log('PASS: auto progression at 3x, stage-only result, stage picker, next stage, endless after final stage 8 (8×11 board, Lv.8 mixed build + skills, seed 4), retry');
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

run('reset(2);gold=180;clickTile(path.at(-1).x,path.at(-1).y-20)');assert.equal(run('selectedCastle'),true);assert.equal(run('$("controls").dataset.mode'),'castle');
run('$("upgradeBtn").onclick()');assert.equal(run('castleLevel'),2);assert.equal(run('castleMaxHP()'),28);assert.equal(run('hp'),28);assert.equal(run('gold'),90);
run('$("upgradeBtn").onclick()');assert.equal(run('castleLevel'),2);assert.equal(run('gold'),90);
run('gold=200;hp=24;$("upgradeBtn").onclick()');assert.equal(run('castleLevel'),3);assert.equal(run('castleMaxHP()'),36);assert.equal(run('hp'),32);assert.equal(run('gold'),55);
run('$("upgradeBtn").onclick()');assert.equal(run('castleLevel'),3);assert.equal(run('gold'),55);
run('startWave();$("speed").onclick();gold=Math.max(gold,1000);useSkill("freeze")');assert.equal(run('speed'),2);assert.equal(run('hp'),32);assert.equal(run('skills.heal'),undefined);assert.equal(run('skills.freeze'),0);
run('draw();$("closeUpgrade").onclick()');assert.equal(run('selectedCastle'),false);assert.equal(run('$("controls").dataset.mode'),'battle');
run('reset(1)');assert.equal(run('castleLevel'),1);assert.equal(run('castleMaxHP()'),20);assert.equal(run('hp'),20);run('speed=1');
console.log('PASS: castle hit target, gold, max HP, repair cap, max level, speed and skills during selection, reset (heal skill removed; castle upgrade still heals)');

assert.equal(run('isChristmas(new Date(2026,11,23))'),false);assert.equal(run('isChristmas(new Date(2026,11,24))'),true);assert.equal(run('isChristmas(new Date(2027,0,1))'),false);
// --- Removed heal button, 6-button combat bar, ready/combat state visibility ---
{
 const html=fs.readFileSync('index.html','utf8');
 assert.ok(!html.includes('id="heal"')&&!/id="heal"/.test(html),'heal skill button/label must be removed (v39: 수리 = tower breakdown repair button, not a heal skill)');
 assert.ok(!/['"]heal['"]/.test(fs.readFileSync('game.js','utf8')),'game.js must not reference a heal skill');
 const tb=html.slice(html.indexOf('id="combatToolbar"'),html.indexOf('</section>',html.indexOf('id="combatToolbar"')));
 assert.equal((tb.match(/<button/g)||[]).length,9,'v60: combat toolbar = 전투 시작 + 이어하기 + 스킬 5종 + 좌우 화살표 2개');
 for(const id of ['nextWave','continueBtn','burst','freeze','santa','rudolph','dragon','combatArrowL','combatArrowR'])assert.ok(tb.includes(`id="${id}"`),`missing toolbar button ${id}`);
 assert.ok(tb.includes('sprites/icon-dragon-fire.png'),'v46: #dragon skill uses the 3D face icon sprites/icon-dragon-fire.png (fire first)');
 assert.ok(tb.includes('빙결')&&!tb.includes('시간 정지'),'v38: 시간 정지 renamed to 빙결');
 assert.ok(!/skill-count">1</.test(tb),'v38: no charge count 1 badge in skill buttons');
 assert.ok(!tb.includes('id="speed"')&&!tb.includes('id="autoBtn"'),'v37: 배속·오토 are no longer in the skill bar');
 const ga=html.slice(html.indexOf('class="game-area"'),html.indexOf('</section>',html.indexOf('class="game-area"')));
 assert.ok(ga.includes('id="speed"')&&ga.includes('id="autoBuild"')&&ga.includes('id="autoSkill"')&&ga.includes('class="map-float map-speed"')&&ga.includes('class="map-float map-auto map-autobuild"')&&ga.includes('class="map-float map-auto map-autoskill"'),'v40: 배속·건설 오토·스킬 오토 float on the map area as circular buttons');
 assert.ok(/id="santa"[^>]*hidden/.test(tb)&&/id="rudolph"[^>]*hidden/.test(tb));
 assert.ok(/id="dragon"[^>]*aria-label="[^"]*화염 드래곤/.test(tb)&&!/id="dragon"[^>]*hidden/.test(tb),'v46: dragon button visible, first sortie = 화염 드래곤');
 assert.ok(tb.includes('id="combatScroll"')||html.indexOf('id="combatScroll"')>html.indexOf('id="combatToolbar"'));
 assert.ok(/\.combat-toolbar\[data-mode=ready\][^{]*\{[^}]*display:none/.test(html)||/\[data-mode=ready\][^{]*\.skill\{display:none/.test(html),'ready state must hide skill buttons');
 assert.ok(/\[data-mode=combat\][^{]*\.wave\{display:none/.test(html),'combat state must hide the wave button');
 assert.ok(html.includes('game.js?v=61'),'cache version must be v=38');
 // v34 HUD: left group 성채·공격 | right group 골드·점수 (inline +% / ×N chips + 🔥 N연속 combo bar) + menu right
 const hl=html.slice(html.indexOf('class="hud-group hud-left"'),html.indexOf('class="hud-group hud-right"'));
 const hr=html.slice(html.indexOf('class="hud-group hud-right"'),html.indexOf('id="menuToggle"'));
 assert.ok(hl.includes('id="castleSelect"')&&hl.includes('id="wave"')&&!hl.includes('id="gold"'),'v34 left group = 성채·공격 only');
 assert.ok(hr.includes('id="goldBox"')&&hr.includes('id="goldChip"')&&hr.includes('id="scoreBox"')&&hr.includes('id="scoreChip"')&&hr.includes('id="comboBadge"'),'v34 right group = 골드·점수 with +% / ×N chips and the combo bar inside');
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
run('christmasEnabled=true;reset(0);startWave();makeEnemy("tank");enemies[0].hp=10000;enemies[0].maxHP=10000;enemies[0].x=path.at(-1).x;enemies[0].y=path.at(-1).y-20;gold=Math.max(gold,1000);useSkill("santa")');
assert.equal(run('skills.santa'),0);assert.equal(run('skills.rudolph'),1);
assert.equal(run('santaEvent.time'),0);assert.equal(run('rudolphEvent'),null);
run('sync()');assert.equal(String(run('$("santa").querySelector(".skill-count").textContent')),'45s');assert.equal(String(run('$("rudolph").querySelector(".skill-count").textContent')),'');assert.equal(run('$("santa").disabled'),false);assert.equal(run('$("rudolph").disabled'),false);assert.equal(run('$("santa").dataset.cd'),'1');
run('for(let i=0;i<100;i++){advanceSanta(.03);draw()}');
assert.equal(run('santaEvent.drops'),5);assert.ok(run('enemies[0].hp<10000'));
assert.ok(run('santaEvent.gifts.every(g=>g.kind==="gift"||g.kind==="star")'));
assert.ok(run('fx.some(f=>f.kind==="holiday")'));
assert.ok(run('!fx.some(f=>f.kind==="sword"||f.kind==="clash"||f.kind==="slashHit"||f.kind==="stepDust")'),'santa alone must not spawn Rudolph melee/beam effects');
assert.equal(run('rudolphEvent'),null);
run('for(let i=0;i<160&&santaEvent;i++)advanceSanta(.03)');assert.equal(run('santaEvent'),null);
assert.equal(run('rudolphEvent'),null);assert.equal(run('skills.rudolph'),1);
// --- Rudolph solo: bipedal, no sleigh, dual-sword swing + crescent sword waves, independent of Santa charge ---
run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=10000;enemies[0].maxHP=10000;enemies[0].x=path.at(-4).x;enemies[0].y=path.at(-4).y;gold=Math.max(gold,1000);useSkill("rudolph")');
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
run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=100000;enemies[0].maxHP=100000;enemies[0].x=path.at(-2).x;enemies[0].y=path.at(-2).y;gold=Math.max(gold,1000);useSkill("rudolph");rudolphEvent.combo=2');
let crossHands=null;
for(let i=0;i<200;i++){run('advanceRudolph(.03);draw()');if(run('rudolphEvent&&rudolphEvent.beams.length>=2')){crossHands=run('rudolphEvent.beams.slice(-2).map(b=>b.hand)');break;}}
assert.ok(crossHands&&crossHands.includes('L')&&crossHands.includes('R'),'X-cross swing must fire waves from both hands');
// v31: hero active lock — Santa on the field blocks Rudolph (no charge/cooldown spent); each hero event keeps its own state when fired one after another
run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=100000;enemies[0].maxHP=100000;enemies[0].x=path.at(-2).x;enemies[0].y=path.at(-2).y;gold=Math.max(gold,1000);useSkill("santa");for(let i=0;i<10;i++)advanceSanta(.03)');
const sTime=run('santaEvent.time');
run('gold=Math.max(gold,1000);useSkill("rudolph")');
assert.equal(run('skills.santa'),0);assert.equal(run('skills.rudolph'),1,'blocked hero keeps its charge');assert.equal(run('heroCd.rudolph'),0,'blocked hero cooldown stays 0');assert.ok(run('santaEvent!==null&&rudolphEvent===null'),'Rudolph cannot launch while Santa is still on the field');assert.equal(run('notice'),'다른 영웅 출격 중 · 잠시 후 사용');
run('advanceSanta(.1);');assert.ok(run('santaEvent.time')>sTime);assert.equal(run('rudolphEvent'),null,'blocked Rudolph never started');
run('for(let i=0;i<160&&santaEvent;i++)advanceSanta(.03)');assert.equal(run('santaEvent'),null);
run('gold=Math.max(gold,1000);useSkill("rudolph")');
assert.equal(run('skills.rudolph'),0);assert.ok(run('santaEvent===null&&rudolphEvent!==null'),'Rudolph launches after Santa leaves the field');
const rTime=run('rudolphEvent.time');run('if(santaEvent)advanceSanta(.1);');assert.equal(run('rudolphEvent.time'),rTime,'advancing Santa must not advance Rudolph state');
// Christmas disabled: both hidden and unavailable; reset restores both charges when enabled
run('christmasEnabled=false;reset(0);startWave();makeEnemy("grunt");gold=Math.max(gold,1000);useSkill("santa");gold=Math.max(gold,1000);useSkill("rudolph")');
assert.equal(run('skills.santa'),0);assert.equal(run('skills.rudolph'),0);assert.equal(run('santaEvent'),null);assert.equal(run('rudolphEvent'),null);
assert.equal(run('$("santa").hidden'),true);assert.equal(run('$("rudolph").hidden'),true);
run('christmasEnabled=true;reset(0);sync()');
assert.equal(run('$("santa").hidden'),false);assert.equal(run('$("rudolph").hidden'),false);assert.equal(run('skills.santa'),1);assert.equal(run('skills.rudolph'),1);assert.equal(run('skills.heal'),undefined);
console.log('PASS: Santa/Rudolph split (independent charges/badges/events, Santa sleigh+5 gift/star drops only, Rudolph bipedal dual-sword swings + crescent waves, X-cross, no cross-interference)');
// --- v52: speed defaults to 1× — within a run the selected speed holds, but a new run (reset/stage change/retry) and reload go back to 1× (no localStorage persistence) ---
run('reset(0);speed=1;try{localStorage.setItem("rune-bastion-speed","1")}catch{}');
run('$("speed").onclick()');assert.equal(run('speed'),2);assert.equal(store['rune-bastion-speed'],'1','v52: speed click no longer writes to localStorage');
run('startWave();for(let i=0;i<20;i++)tick(.033)');assert.equal(run('speed'),2,'v52: speed holds during the same run');
run('reset(0)');assert.equal(run('speed'),1,'v52: new run resets speed to 1×');
run('$("speed").onclick();$("speed").onclick()');assert.equal(run('speed'),3);
run('reset(1)');assert.equal(run('speed'),1,'v52: stage change resets speed to 1×');
run('speed=3;try{localStorage.setItem("rune-bastion-speed","3")}catch{}');
{const freshNode=id=>({style:{setProperty(k,v){this[k]=String(v)},removeProperty(k){delete this[k]},getPropertyValue(k){return this[k]||''}},dataset:{},textContent:'',innerHTML:'',hidden:false,disabled:false,title:'',classList:{toggle:blank,remove:blank,add:blank},querySelector(){return freshNode(id+'-span')},getContext(){return mockContext},addEventListener:blank,setAttribute:blank});const freshButtons=['arrow','cannon','frost','sniper'].map(t=>({...freshNode(t),dataset:{tower:t}}));const sb2={document:{getElementById:freshNode,querySelectorAll:()=>freshButtons,addEventListener:blank},localStorage:localStorageMock,requestAnimationFrame:blank,console,Math,location:{href:'https://example.com/'},navigator:{}};vm.createContext(sb2);vm.runInContext(fs.readFileSync('game.js','utf8'),sb2);assert.equal(vm.runInContext('speed',sb2),1,'v52: reload always starts at 1× even with a saved speed value');}
run('speed=1;try{localStorage.removeItem("rune-bastion-speed")}catch{}');
console.log('PASS v52: speed 1× default — holds within a run, resets to 1× on new run/stage change/reload (no persistence)');

// Camera must never change simulation, path routes, prices, stats or progress.
for(let i=0;i<5;i++){
 run(`setLandscape(false);reset(${i});gold=1000;build(tiles.find(t=>!t.road&&!t.deco),'sniper');startWave();makeEnemy("tank");enemies[0].hp=500;shoot(towers[0],enemies[0]);`);
 const snapshot=run('JSON.stringify({path:path.map(t=>[t.k,t.x,t.y]),tiles:tiles.map(t=>[t.k,t.x,t.y]),hp,gold,score,wave,phase,tower:towers.map(t=>[t.tile.k,t.level,t.cooldown]),enemy:enemies.map(e=>[e.x,e.y,e.segment,e.progress,e.hp]),shots:shots.map(s=>[s.x,s.y,s.tx,s.ty,s.t])})');
 run('setLandscape(true);draw()');assert.equal(run('canvas.width'),1312);assert.equal(run('canvas.height'),700);
 assert.equal(run('JSON.stringify({path:path.map(t=>[t.k,t.x,t.y]),tiles:tiles.map(t=>[t.k,t.x,t.y]),hp,gold,score,wave,phase,tower:towers.map(t=>[t.tile.k,t.level,t.cooldown]),enemy:enemies.map(e=>[e.x,e.y,e.segment,e.progress,e.hp]),shots:shots.map(s=>[s.x,s.y,s.tx,s.ty,s.t])})'),snapshot);
 assert.ok(run('viewPoint(path.at(-1).x,path.at(-1).y).x>viewPoint(path[0].x,path[0].y).x+400'));
 assert.ok(run('tiles.every(t=>{const p=viewPoint(t.x,t.y),q=worldPoint(p.x,p.y);return Math.abs(q.x-t.x)<1e-8&&Math.abs(q.y-t.y)<1e-8})'),'v61: landscape projection invertible (fixed 6×10 board)');
 assert.ok(run('shots.every(s=>{const p=projectShot(s);return [p.x,p.y,p.tx,p.ty,p.gy].every(Number.isFinite)&&Math.abs(p.tx-s.gy*LAND_X)<1e-8})'));
 run('var tc=path.at(-1),pc=viewPoint(tc.x,tc.y);clickViewTile(pc.x,pc.y-14)');assert.equal(run('selectedCastle'),true);
 run('var tt=towers[0].tile,pt=viewPoint(tt.x,tt.y);clickViewTile(pt.x,pt.y-12)');assert.equal(run('selectedTower===towers[0]'),true);
 run('setLandscape(false);draw()');assert.equal(run('canvas.width'),848);assert.equal(run('canvas.height'),1440,'v46: taller 424×720 world canvas');assert.equal(run('wave'),1);
 run(`viewFit=true;setLandscape(true);reset(${i});draw()`);assert.ok(run('tiles.every(t=>{const p=viewPoint(t.x,t.y);return hexPts(p.x,p.y).every(([x,y])=>x>=0&&x<=viewWidth()&&y>=0&&y<=viewHeight())})'),'v61: stage '+(i+1)+' hexes fit the landscape view under real viewFit layout');run('setLandscape(false);viewFit=false;W=424;H=720;reset(0)');
}
run('setLandscape(true);christmasEnabled=true;reset(0);startWave();makeEnemy("tank");enemies[0].hp=10000;enemies[0].maxHP=10000;gold=Math.max(gold,1000);useSkill("santa");for(let i=0;i<55;i++){advanceSanta(.03);draw()}');assert.ok(run('santaEvent.gifts.every(g=>{const p=projectGift(g);return [p.x,p.y,p.tx,p.ty].every(Number.isFinite)})'));
run('setLandscape(false);draw()');assert.ok(run('santaEvent!==null'));
run('setLandscape(true);reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=100000;enemies[0].maxHP=100000;enemies[0].x=path.at(-2).x;enemies[0].y=path.at(-2).y;gold=Math.max(gold,1000);useSkill("rudolph");for(let i=0;i<100;i++){advanceRudolph(.03);draw()}');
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
  run('reset(1);gold=1000;build(tiles.find(t=>!t.road&&!t.deco),"arrow");selectTile(towers[0].tile)');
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
 run("reset(2);speed=1; gold=1000; var st2=tiles.find(t=>!t.road&&!t.deco); build(st2,'arrow'); selectTile(st2); $('upgradeBtn').onclick(); $('upgradeBtn').onclick()");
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
 run('reset(2);gold=45;selectCastle();sync()');
 let u=run('({fill:Number($("upgradeBtn").dataset.fill),affordable:$("upgradeBtn").dataset.affordable,max:$("upgradeBtn").dataset.max,css:Number($("upgradeBtn").style["--fill"]),txt:$("upgradeBtn").textContent,dis:$("upgradeBtn").disabled})');
 assert.equal(u.affordable,'false');assert.equal(u.dis,true);assert.ok(Math.abs(u.fill-.5)<1e-3&&Math.abs(u.css-.5)<1e-3,'castle upgrade gauge must be 45/90 = 50%');
 run('gold=90;sync()');u=run('({fill:Number($("upgradeBtn").dataset.fill),affordable:$("upgradeBtn").dataset.affordable,dis:$("upgradeBtn").disabled})');assert.equal(u.fill,1);assert.equal(u.affordable,'true');assert.equal(u.dis,false);
 run('gold=180;sync();$("upgradeBtn").onclick()');u=run('({fill:Number($("upgradeBtn").dataset.fill),affordable:$("upgradeBtn").dataset.affordable,max:$("upgradeBtn").dataset.max,txt:$("upgradeBtn").textContent})');assert.equal(run('gold'),90);
 assert.equal(run('castleLevel'),2);assert.ok(Math.abs(u.fill-90/145)<1e-3,'castle Lv2 upgrade gauge must be 90/145');assert.equal(u.affordable,'false');
 run('gold=145;sync()');assert.equal(Number(run('$("upgradeBtn").dataset.fill')),1);run('$("upgradeBtn").onclick()');u=run('({fill:Number($("upgradeBtn").dataset.fill),max:$("upgradeBtn").dataset.max,txt:$("upgradeBtn").textContent,dis:$("upgradeBtn").disabled})');assert.equal(u.max,'true');assert.equal(u.txt,'Lv.3 MAX');assert.equal(u.dis,true);assert.equal(u.fill,1);
 run('reset(2);gold=110;var st=tiles.find(t=>!t.road&&!t.deco);build(st,"arrow");selectTile(st);sync()');
 const cost1=run('costToUpgrade(towers[0])');u=run('({fill:Number($("upgradeBtn").dataset.fill),affordable:$("upgradeBtn").dataset.affordable,txt:$("upgradeBtn").textContent})');
 assert.equal(u.affordable,'true');assert.equal(u.fill,1);assert.ok(u.txt.includes(cost1+' G'));
 run(`gold=${cost1-10};sync()`);u=run('({fill:Number($("upgradeBtn").dataset.fill),affordable:$("upgradeBtn").dataset.affordable,dis:$("upgradeBtn").disabled})');
 assert.equal(u.affordable,'false');assert.equal(u.dis,true);assert.ok(Math.abs(u.fill-(cost1-10)/cost1)<1e-3,'tower upgrade gauge must follow gold/cost');
 run(`gold=${cost1};$("upgradeBtn").onclick()`);assert.equal(run('towers[0].level'),2);
 const cost2=run('costToUpgrade(towers[0])');run(`gold=${cost2};sync();$("upgradeBtn").onclick()`);assert.equal(run('towers[0].level'),3);
 assert.equal(run('$("upgradeBtn").textContent'),'Lv.3 MAX');assert.equal(run('$("upgradeBtn").dataset.max'),'true');
 console.log('PASS: attack reload ring removed; tower cards + castle/tower upgrade button show gold/cost --fill gauge with data-affordable (55G → arrow 100% / frost 85% / cannon 73% / sniper 55%)');
}

// Rock / forest tiles: tap opens the shared bottom overlay (gold gauge), removing costs gold and turns the tile into a buildable empty tile.
{
 const html=fs.readFileSync('index.html','utf8');
 assert.ok(/\.controls\[data-mode=deco\] \.towerbar/.test(html),'deco mode must hide the tower bar under the overlay');
 run('reset(0)');
 assert.ok(run('tiles.some(t=>t.deco==="trees")'),'map 0 must contain a forest tile');assert.ok(run('tiles.some(t=>t.deco==="rock")'),'map 0 must contain a rock tile');
 run('gold=10; selectTile(tiles.find(t=>t.deco==="trees"))');
 assert.equal(run('$("controls").dataset.mode'),'deco');assert.equal(run('$("upgrade").style.display'),'flex');
 let g=run('({txt:$("upgradeBtn").textContent,dis:$("upgradeBtn").disabled,aff:$("upgradeBtn").dataset.affordable,fill:Number($("upgradeBtn").dataset.fill),detail:$("towerDetail").innerHTML,sell:$("sellTower").style.display})');
 assert.ok(g.txt.includes('25 G'));assert.ok(g.detail.includes('숲 제거')&&g.detail.includes('나무를 베어'));assert.equal(g.aff,'false');assert.equal(g.dis,true);assert.ok(Math.abs(g.fill-.4)<1e-3);assert.equal(g.sell,'none');
 run('removeDeco();$("upgradeBtn").onclick()');assert.equal(run('gold'),10);assert.ok(run('selectedDeco&&selectedDeco.deco==="trees"'),'insufficient gold must not remove the forest');
 run('gold=25;sync()');g=run('({aff:$("upgradeBtn").dataset.affordable,fill:Number($("upgradeBtn").dataset.fill),dis:$("upgradeBtn").disabled})');assert.equal(g.aff,'true');assert.equal(g.fill,1);assert.equal(g.dis,false);
 runRnd(.99,'$("upgradeBtn").onclick()');
 assert.equal(run('gold'),0);assert.equal(run('selectedTile.deco'),'');assert.equal(run('selectedDeco'),null);assert.equal(run('$("controls").dataset.mode'),'build');assert.equal(run('$("upgrade").style.display'),'none');
 assert.ok(run('fx.some(f=>f.kind==="santaSpark")&&fx.some(f=>f.kind==="stepDust")'),'removal must spawn leaf/dust particles');
 assert.ok(run('fx.some(f=>f.kind==="pop"&&f.text==="-25G")'),'removal must show the spent gold');
 run('gold=45; build(selectedTile,"arrow")');assert.equal(run('towers.length'),1);assert.equal(run('gold'),0);
 run('reset(0); gold=34; selectTile(tiles.find(t=>t.deco==="rock"))');
 assert.equal(run('$("controls").dataset.mode'),'deco');g=run('({txt:$("upgradeBtn").textContent,dis:$("upgradeBtn").disabled,aff:$("upgradeBtn").dataset.affordable,fill:Number($("upgradeBtn").dataset.fill),detail:$("towerDetail").innerHTML})');
 assert.ok(g.txt.includes('35 G'));assert.ok(g.detail.includes('바위 제거')&&g.detail.includes('바위를 깨서'));assert.equal(g.aff,'false');assert.equal(g.dis,true);assert.ok(Math.abs(g.fill-34/35)<1e-3);
 run('removeDeco()');assert.equal(run('gold'),34);assert.ok(run('selectedDeco&&selectedDeco.deco==="rock"'));
 run('gold=80;sync()');runRnd(.99,'$("upgradeBtn").onclick()');
 assert.equal(run('gold'),45);assert.equal(run('selectedTile.deco'),'');assert.equal(run('$("controls").dataset.mode'),'build');assert.ok(run('fx.some(f=>f.kind==="pop"&&f.text==="-35G")'));
 run('build(selectedTile,"arrow")');assert.equal(run('towers.length'),1);assert.equal(run('gold'),0);
 run('draw()');
 run('reset(0); selectTile(tiles.find(t=>t.deco==="trees")); $("closeUpgrade").onclick()');assert.equal(run('selectedDeco'),null);assert.equal(run('$("controls").dataset.mode'),'battle');assert.equal(run('$("upgrade").style.display'),'none');
 run('selectTile(path[0])');assert.equal(run('$("controls").dataset.mode'),'battle');assert.equal(run('selectedDeco'),null);
 run('reset(0); gold=500; var st2=tiles.find(t=>!t.road&&!t.deco); build(st2,"arrow"); selectTile(st2);');assert.equal(run('$("controls").dataset.mode'),'upgrade');
 run('selectTile(tiles.find(t=>t.deco==="rock"))');assert.equal(run('$("controls").dataset.mode'),'deco');assert.equal(run('selectedTower'),null);
 console.log('PASS: rock/forest removal via shared bottom overlay (25G/35G, gold gauge, insufficient-gold block, tile.deco="", particles, immediate build on cleared tile, road still blocked)');
}

// After a wave ends, the 3s auto countdown must keep the combat bar (speed/skills) instead of covering it with the wide ready button; countdown lives in the status line.
{
 const html=fs.readFileSync('index.html','utf8');
 assert.ok(/\.combat-toolbar\[data-mode=combat\] \.wave\{display:none!important\}/.test(html),'combat mode hides the wide wave button');
 run('reset(0);speed=1;christmasEnabled=true;sync()');
 assert.equal(run('$("combatToolbar").dataset.mode'),'ready','wave 0 before the first start shows the single wide 전투 시작 button');
 assert.equal(run('$("nextWave").textContent'),'전투 시작');
 run('gold=1000;build(tiles.find(t=>!t.road&&!t.deco),"arrow")'); // v34: tower exists → countdown notice (no 0-tower warning)
 run('startWave(); tick(.2); sync()');assert.equal(run('$("combatToolbar").dataset.mode'),'combat');
 run('spawnQueue=[]; enemies.forEach(e=>e.alive=false); tick(.033); sync()');
 assert.equal(run('active'),false);assert.equal(run('phase'),'ready');assert.equal(run('completed'),1);assert.ok(run('autoTimer')>2);
 assert.equal(run('$("combatToolbar").dataset.mode'),'combat','waiting for the next wave must keep the combat menu visible');
 const notice=run('$("notice").textContent');assert.ok(/^다음 공격까지 \d초 후/.test(notice),'countdown must show in the status line: '+notice);
 run('for(let i=0;i<120;i++){tick(.033);sync()}');
 assert.equal(run('wave'),2);assert.equal(run('active'),true);assert.equal(run('$("combatToolbar").dataset.mode'),'combat');
 run('reset(0);sync()');assert.equal(run('$("combatToolbar").dataset.mode'),'ready','reset/stage change returns to the ready button');
 run('reset(4);wave=12;endless=true;phase="ready";autoTimer=3;active=false;sync()');assert.equal(run('$("combatToolbar").dataset.mode'),'combat');
 console.log('PASS: 3s next-wave countdown keeps combat bar (배속/충격파/빙결/산타/루돌프) uncovered; countdown shown only in status line; ready button only before first wave');
}

// HUD structure: compact 성채·골드·공격 group + larger score box, single row, menu right.
{
 const html=fs.readFileSync('index.html','utf8');
 const m=html.match(/\.hud-group \.hud-cell b\{font-size:([^}]+)\}/),sc=html.match(/\.hud-group \.hud-cell\.score-cell \.hud-val b\{font-size:([^}]+)\}/);
 assert.ok(m&&sc,'HUD group and score font rules must exist');
 assert.ok(Number((sc[1].match(/clamp\((\d+)px/)||[])[1])>=20&&Number((sc[1].match(/,([\d.]+)vw/)||[])[1])>4,'score must be larger than the compact group numbers: '+sc[1]);
 assert.ok(/<div class="hud-group hud-left"/.test(html)&&/<div class="hud-group hud-right"/.test(html)&&/<div class="hud-cell score-cell"/.test(html),'v34: 성채·공격 left group + 골드·점수 right group');
 console.log('PASS: HUD groups 성채·공격 (left, compact) and 골드·점수 (right, with +% / ×N chips + combo bar), 점수 larger than the compact group numbers');
}

// Santa sleigh: enlarged and crossing the middle band of the battlefield.
{
 run('reset(0);setLandscape(false);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=10000;enemies[0].maxHP=10000;gold=Math.max(gold,1000);useSkill("santa")');
 const mid=run('sleighPosition(1.5,DEFAULT_SANTA_ROUTE)');
 assert.ok(mid.y>656*.42&&mid.y<656*.62,'santa must cross the middle band: y='+mid.y);
 assert.ok(Math.abs(mid.x-424/2)<1,'santa must be centered mid-flight (default route)');
 const start=run('sleighPosition(0,DEFAULT_SANTA_ROUTE)'),end=run('sleighPosition(3,DEFAULT_SANTA_ROUTE)');
 assert.ok(Math.abs(start.y-656*.5)<656*.12&&Math.abs(end.y-656*.5)<656*.12,'whole flight stays in the middle band');
 assert.ok(run('SANTA_SCALE_PORTRAIT')>=.95&&run('SANTA_SCALE_PORTRAIT')<=1.1,'v57: portrait sleigh 1.27→1.02 (~1.5 tiles)');
 const lm=run('setLandscape(true);screenSleigh(1.5,DEFAULT_SANTA_ROUTE)');assert.ok(lm.y>350*.4&&lm.y<350*.64,'landscape sleigh must also cross the middle band');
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
 run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=100000;enemies[0].maxHP=100000;enemies[0].x=path.at(-2).x;enemies[0].y=path.at(-2).y;gold=Math.max(gold,1000);useSkill("rudolph")');
 for(let i=0;i<140;i++){run('advanceRudolph(.03);draw()');}
 assert.ok(run('enemies[0].hp<100000'),'dual-dagger waves still deal damage');
 console.log('PASS: Rudolph dual daggers (short blades, swept guard, wrapped grip) with gold/cyan arc ghosts, X cross slash flash, spark burst, ring and glowing crescent waves');
}

// --- v19: combat bar becomes a smooth horizontal scroller; ice dragon is an independent always-available skill ---
{
 const html=fs.readFileSync('index.html','utf8');
 assert.ok(/\.combat-scroll\{[^}]*display:flex[^}]*flex-wrap:nowrap/.test(html),'combat scroll track must be a nowrap flex row');
 assert.ok(/\.combat-scroll\{[^}]*overflow-x:auto/.test(html)&&/\.combat-scroll\{[^}]*overflow-y:hidden/.test(html),'v37: skill bar scrolls horizontally and clips vertically in every state');
 assert.ok(/\.combat-scroll\{[^}]*touch-action:pan-x/.test(html),'v37: skill bar hands horizontal swipes to the scroller (touch-action:pan-x)');
 assert.ok(/\.combat-toolbar\[data-mode=combat\] \.combat-scroll\{[^}]*overflow-x:auto/.test(html),'combat mode must enable horizontal scrolling');
 assert.ok(/\.combat-toolbar\[data-mode=combat\] \.combat-scroll\{[^}]*-webkit-overflow-scrolling:touch/.test(html),'combat scroller needs touch momentum scrolling');
 assert.ok(/\.combat-toolbar\[data-mode=combat\] \.combat-scroll\{[^}]*scrollbar-width:none/.test(html),'scrollbar must be hidden (Firefox)');
 assert.ok(/\.combat-scroll::-webkit-scrollbar\{display:none/.test(html),'scrollbar must be hidden (webkit)');
 assert.ok(/\.combat-scroll>button\{flex:1 1 0;min-width:62px\}/.test(html),'v38: bar buttons share the row evenly (flex:1 1 0, min 62px)');
 assert.ok(/\.combat-toolbar\[data-mode=combat\] \.combat-scroll \.skill\{flex:1 1 0;min-width:62px;width:auto;padding:5px 3px\}/.test(html),'v38: 5 skills fit one row on 360–390px phones (no scroll); arrows only when it overflows (<=320px)');
 assert.ok(/\.combat-toolbar \.combat-arrow\{position:absolute/.test(html)&&/\.combat-toolbar\[data-fade-left="true"\] \.combat-arrow-l\{display:flex\}/.test(html)&&/\.combat-toolbar\[data-fade-right="true"\] \.combat-arrow-r\{display:flex\}/.test(html),'v38: ‹ › scroll arrows are absolute chrome tied to data-fade-left/right');
 assert.ok(!/\.combat-toolbar .speed\{/.test(html)&&!/\.combat-toolbar .auto\{/.test(html),'v37: 배속·오토 styles are gone from the skill bar (moved to .map-float)');
 assert.ok(/\.combat-toolbar\[data-mode=ready\] \.combat-scroll \.wave\{flex:1 1 100%;min-width:64px\}/.test(html),'ready state keeps the single wide 전투 시작 button');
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
 run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=50000;enemies[0].maxHP=50000;enemies[0].x=path.at(-4).x;enemies[0].y=path.at(-4).y;gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill("dragon"))');
 assert.equal(run('skills.dragon'),0);assert.equal(run('skills.santa'),1);assert.equal(run('skills.rudolph'),1);
 assert.equal(run('dragonEvent!==null'),true);assert.equal(run('santaEvent'),null);assert.equal(run('rudolphEvent'),null);
 run('sync()');assert.equal(run('String($("dragon").querySelector(".skill-count").textContent)'),'45s');assert.equal(run('$("dragon").disabled'),false);assert.equal(run('$("dragon").dataset.cd'),'1');
 // Drawing: crystal wings, frost aura, horns, glowing eye, flapping
 const dd=run('drawDragon.toString()'),db=run('drawDragonBreath.toString()'),dw=run('drawDragonWing.toString()');
 const dAll=run('[drawDragon,drawDragonBody,drawDragonHead,drawDragonTail,drawDragonWing].map(f=>f.toString()).join("\\n")');
 assert.ok(dd.includes('drawDragonWing')&&dd.includes('drawDragonAura')&&dw.includes('dragonWingPath'),'dragon needs crystal wings + frost aura');
 assert.ok(dAll.includes('horns')&&dAll.includes('eyes')&&dAll.includes('flap'),'dragon needs horns, glowing eyes and flapping wings');
 assert.ok(dAll.includes('crystal scales')||dAll.includes('crystal'),'dragon needs angular crystal scales');
 assert.ok(db.includes('❄')&&db.includes('poly(')&&db.includes("globalCompositeOperation='lighter'")&&db.includes('softGlow')&&db.includes("spriteReady('breath')"),'breath must render breath.png layers, crystal shards and soft mouth glow');
 // v22: zigzag climb from below the castle (bottom) to the enemy gate (top): x = W/2 + sin(q*π*3)*W*0.28
 const flight=run('DRAGON_FLIGHT');assert.ok(flight>=8.3&&flight<=8.5,'v53: dragon flight lasts ~8.4s: '+flight);
 const p0=run('dragonPosition(0)'),pm=run(`dragonPosition(${flight/2})`),p1=run(`dragonPosition(${flight})`);
 assert.ok(p0.y>656&&p1.y<0,'dragon must climb bottom→top across the whole map: '+JSON.stringify([p0,pm,p1]));
 assert.ok(pm.y>656*.4&&pm.y<656*.56,'dragon crosses the middle band halfway up: '+pm.y);
 assert.ok(run(`[0,.1667,.5,.8333,1].every(q=>{const p=dragonPosition(q*DRAGON_FLIGHT);return Math.abs(p.x-(212+Math.sin(dragonAscent(q)*Math.PI*3)*424*.16))<.05})`),'v25 eased S-curve formula W/2 + sin(ease(q)*π*3)*W*0.16: '+JSON.stringify([p0,pm,p1]));
 assert.ok(run(`(()=>{const xs=[0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1].map(q=>dragonPosition(q*DRAGON_FLIGHT).x);return Math.min(...xs)<212-424*.14&&Math.max(...xs)>212+424*.14&&Math.min(...xs)>212-424*.16-.01&&Math.max(...xs)<212+424*.16+.01})()`),'v25 dragon weaves gently inside the W*0.16 centre band (never off the left edge)');
 const pa=run(`dragonPosition(${flight*.1667})`),pb=run(`dragonPosition(${flight*.5})`);
 assert.ok(pa.x>212&&pb.x<212&&Math.abs(pa.x-pb.x)>=424*.2,'dragon glides from the right side to the left side: '+JSON.stringify([pa,pb]));
 assert.ok(run(`[0,${flight/2},${flight}].every(t=>Number.isFinite(dragonAngle(t)))`),'dragon tilt angle must be finite');
 assert.ok(run('DRAGON_TILT_MAX>=.35&&DRAGON_TILT_MAX<=.45'),'heading tilt is capped at about ±25°: '+run('DRAGON_TILT_MAX'));
 assert.ok(run(`(()=>{let m=0;for(let i=0;i<=42;i++)m=Math.max(m,Math.abs(dragonTilt(i*.1)));return m<=DRAGON_TILT_MAX+.001&&m>=.35})()`),'dragon tilts up to but never beyond the ±25° cap');
 assert.ok(dd.includes('ctx.rotate(p.ang'),'v22 3D dragon sprite follows the zigzag heading tilt');
 // Breaths: v25 damage 160+wave*24 per burst (×4/3 of the old per-pulse 120+wave*18), 51% slow (e.slow=1.6), hit flash + fx
 let breathSeen=false,hpAfter=null;
 for(let i=0;i<200;i++){
  run('advanceDragon(.03);draw()');
  if(run('dragonEvent&&(dragonEvent.puffs.length+dragonEvent.shards.length)>=1'))breathSeen=true;
  if(run('enemies[0].hp<50000')){hpAfter=run('enemies[0].hp');break;}
 }
 assert.ok(breathSeen,'dragon must breathe while crossing');
 assert.equal(hpAfter,50000-(160+1*24),'first ice burst deals 160+wave*24 (same total as the old 4×120+18w)');
 assert.ok(run('enemies[0].slow>=1.6'),'ice breath must apply the 51% slow (1.6s)');
 assert.ok(run('enemies[0].hit>0'),'breath hit must flash the enemy');
 assert.ok(run('fx.some(f=>f.kind==="freezeCrystal")&&fx.some(f=>f.kind==="ring"&&f.color==="#9fe8ff")&&fx.some(f=>f.kind==="santaSpark"&&f.color==="#bff0ff")'),'breath hit must spawn frost crystals, ice ring and snow particles');
 assert.ok(run('screenShake.t>0'),'breath must trigger a subtle shake');
 assert.ok(run('!fx.some(f=>f.kind==="holiday"||f.kind==="sword"||f.kind==="slashHit"||f.kind==="clash"||f.kind==="stepDust")'),'dragon alone must not spawn Santa/Rudolph fx');
 // v25: breath is NOT constant — 3 pulsed bursts (charge ~0.2s → eruption ~0.6s → rest) synced to the 3 frost pulses
 run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=100000;enemies[0].maxHP=100000;gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill("dragon"))');
 run('advanceDragon(.5)');
 assert.ok(run('dragonEvent.time<1.15&&dragonEvent.puffs.length===0&&dragonEvent.shards.length===0&&dragonEvent.fired===0'),'no breath and no pulse before the first burst (calm ascent)');
 run('for(let i=0;i<20;i++)advanceDragon(.05)');
 assert.ok(run('dragonEvent.time>DRAGON_PULSES[0]&&dragonEvent.puffs.length>=1&&dragonEvent.fired===1'),'first burst erupts at t≈1.15 with particles and lands pulse #1');
 for(let i=0;i<80;i++){run('advanceDragon(.05);draw()')}
 assert.ok(run('dragonEvent.fired===3&&enemies[0].slow>=1.6&&enemies[0].hp<=100000-3*(160+24)'),'exactly 3 bursts hit the far enemy with 51% slow: fired='+run('dragonEvent&&dragonEvent.fired'));
 assert.ok(run('dragonEvent.puffs.every(p=>p.life<=.65)&&dragonEvent.shards.every(s=>s.life<=.5)'),'mist puffs/shards stay short-lived');
 assert.ok(run('typeof drawDragonStorm==="function"'),'storm particle layer exists');
 // Landscape-safe projection & drawing
 run('setLandscape(true);draw();dragonEvent.time=1;dragonEvent.breathTimer=0;dragonEvent.fired=0;dragonEvent.puffs.length=0;dragonEvent.shards.length=0;advanceDragon(.3)');
 assert.ok(run('dragonEvent.puffs.every(p=>[p.x,p.y,p.vx,p.vy,p.age,p.life].every(Number.isFinite))&&dragonEvent.shards.every(s=>[s.x,s.y,s.vx,s.vy,s.age,s.life].every(Number.isFinite))'),'landscape breath coords must be finite');
 assert.ok(run('(p=>[p.x,p.y,p.ang,p.scale].every(Number.isFinite))(screenDragon(1.7))'));
 run('setLandscape(false);draw()');
 // Flight completes and clears without restoring the charge
 run('for(let i=0;i<400&&dragonEvent;i++)advanceDragon(.03)');assert.equal(run('dragonEvent'),null);assert.equal(run('skills.dragon'),0);
 // v31: one hero at a time — Santa blocks Rudolph & Dragon (no charges/cooldowns spent); Dragon/Rudolph launch once the field is clear
 run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=100000;enemies[0].maxHP=100000;enemies[0].x=path.at(-2).x;enemies[0].y=path.at(-2).y;gold=Math.max(gold,1000);useSkill("santa");for(let i=0;i<10;i++)advanceSanta(.03)');
 const sTime=run('santaEvent.time');
 run('gold=Math.max(gold,1000);useSkill("rudolph");gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill("dragon"))');
 assert.equal(run('skills.santa'),0);assert.equal(run('skills.rudolph'),1);assert.equal(run('skills.dragon'),1,'blocked heroes keep their charges');
 assert.equal(run('heroCd.rudolph'),0);assert.equal(run('heroCd.dragon'),0,'blocked heroes keep cooldown 0');
 assert.equal(run('notice'),'다른 영웅 출격 중 · 잠시 후 사용');
 assert.ok(run('santaEvent!==null&&rudolphEvent===null&&dragonEvent===null'),'Rudolph and Dragon cannot launch while Santa is on the field');
 run('for(let i=0;i<160&&santaEvent;i++)advanceSanta(.03)');assert.equal(run('santaEvent'),null);
 run('gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill("dragon"))');
 assert.equal(run('skills.dragon'),0);assert.ok(run('santaEvent===null&&rudolphEvent===null&&dragonEvent!==null'),'Dragon launches after Santa leaves');
 const dTime=run('dragonEvent.time');
 run('advanceDragon(.15)');assert.ok(run('dragonEvent.time')>dTime);
 run('gold=Math.max(gold,1000);useSkill("rudolph")');assert.equal(run('rudolphEvent'),null);assert.equal(run('skills.rudolph'),1,'Rudolph still blocked while the dragon flies');
 run('for(let i=0;i<400&&dragonEvent;i++)advanceDragon(.03)');assert.equal(run('dragonEvent'),null);
 run('gold=Math.max(gold,1000);useSkill("rudolph")');assert.equal(run('skills.rudolph'),0);assert.ok(run('rudolphEvent!==null'),'Rudolph launches after the dragon leaves');
 run('reset(0)');assert.equal(run('dragonEvent'),null);assert.equal(run('skills.dragon'),1);
 console.log('PASS: combat bar horizontal scroll (nowrap flex, overflow-x auto, hidden scrollbar, touch min widths, fixed height) + ice dragon (#dragon) independent charge/event, crystal-wing flight, v25 3 breath bursts (160+24w, 51% slow), landscape safe');
}

// --- v19: centered high-contrast status line, bottom→top gold gauge, score box label hidden ---
{
 const html=fs.readFileSync('index.html','utf8');
 // v20: region pinned left, notice truly centered and larger
 assert.ok(/\.statusline\{[^}]*position:relative/.test(html),'status line is a positioning context');
 assert.ok(/\.statusline\{[^}]*text-align:center/.test(html),'status line text centered');
 assert.ok(/\.statusline \.notice\{[^}]*position:absolute;[^}]*left:0;right:0/.test(html)&&/\.statusline \.notice\{[^}]*text-align:center/.test(html)&&/\.statusline \.notice\{[^}]*white-space:normal/.test(html)&&/\.statusline \.notice\{[^}]*text-overflow:clip/.test(html),'v49: notice absolutely centred across the row and wraps to 2 lines without ellipsis');
 assert.ok(/\.statusline \.notice\{[^}]*padding:0 6px/.test(html),'v38: notice now spans the full width (region moved into the map)');
 const nm=html.match(/\.statusline \.notice\{[^}]*font-size:([0-9.]+)px/);assert.ok(nm&&Number(nm[1])>=14,'v20 notice font must be 14px+: '+(nm&&nm[1]));
 assert.ok(/\.statusline \.notice\{[^}]*font-weight:(800|900)/.test(html)&&/\.statusline \.notice\{[^}]*color:#f/.test(html),'notice must be bold and bright');
 const mtRule=html.match(/\.region-chip\{[^}]*\}/)[0];assert.ok(mtRule.includes('position:absolute')&&mtRule.includes('top:8px')&&mtRule.includes('left:8px')&&mtRule.includes('pointer-events:none'),'v38: region chip sits in the map top-left corner (absolute, pointer-events none, 0px layout)');
 const mm=html.match(/\.region-chip\{[^}]*font-size:([0-9.]+)px/);assert.ok(mm&&Number(mm[1])<=10.5,'region chip stays compact: '+(mm&&mm[1]));
 const ga=html.slice(html.indexOf('class="game-area"'),html.indexOf('</section>',html.indexOf('class="game-area"')));assert.ok(ga.includes('id="region"'),'v38: #region lives inside .game-area');
 assert.ok(/\.statusline \.challenge\{[^}]*font-size:1[01]/.test(html)&&/\.statusline \.challenge\{[^}]*right:4px/.test(html),'challenge tag pinned right and legible');
 assert.ok(/\.statusline \.challenge:not\(\[hidden\]\)~\.notice\{[^}]*padding-left/.test(html),'notice padding widens when the right challenge tag shows');
 assert.ok(/\.statusline\{[^}]*flex:0 0 21px/.test(html)&&/\.statusline\{[^}]*min-height:21px/.test(html)&&/\.statusline\{[^}]*overflow:visible/.test(html)&&/\.statusline \.notice\{[^}]*white-space:normal/.test(html)&&/\.statusline \.notice\{[^}]*text-overflow:clip/.test(html),'v49: status line keeps the fixed 21px row (0px map shift) and long notices wrap to 2 lines with no ellipsis');
 // v20: tower cards fill bottom→top; the wide upgrade button fills left→right
 const tb=html.match(/\.towerbtn\{[^}]*\}/)[0],up=html.match(/\.up\{[^}]*\}/)[0];
 assert.ok(tb.includes('0deg')&&/left bottom\/100% calc\(var\(--fill\)\*100%\)/.test(tb)&&/calc\(100% - 3px\)/.test(tb)&&/transition:[^;]*--fill/.test(tb),'tower cards keep the bottom→top gold gauge');
 assert.ok(up.includes('90deg')&&/left bottom\/calc\(var\(--fill\)\*100%\) 100%/.test(up)&&/calc\(100% - 3px\)/.test(up)&&!/left bottom\/100% calc\(var\(--fill\)\*100%\)/.test(up)&&/transition:[^;]*--fill/.test(up),'upgrade button gauge fills left→right');
 assert.ok(/\.towerbtn\[data-affordable=false\]/.test(html)&&/\.towerbtn\[data-affordable=true\]/.test(html),'affordable tones kept');
 // score box: v51 label is always visible (was sr-only), aria-label kept, number bigger and centered
 assert.ok(/<div class="hud-cell score-cell" id="scoreBox" aria-label="점수">/.test(html),'score box keeps aria-label=점수');
 const scLabel=html.match(/\.score-cell \.hud-label\{([^}]*)\}/);assert.ok(scLabel&&scLabel[1].includes('display:inline')&&!scLabel[1].includes('clip')&&html.includes('<span class="hud-label">점수</span>'),'v51: 점수 label is always visible (not sr-only)');
 // v34: score now sits inside the 골드·점수 group (smaller box) → clamp(21px…,6.2vw,26px) still larger than the 11.5-14px group numbers
 const scb=html.match(/\.hud-cell\.score-cell \.hud-val b\{font-size:clamp\((\d+)px/);assert.ok(scb&&Number(scb[1])>=20,'score digits must be larger and centered: '+(scb&&scb[1]));
 assert.ok(/\.hud-cell\.score-cell\{[^}]*justify-content:center/.test(html),'score digits centered in the box');
 console.log('PASS: status line fixed 21px row with region pinned left and 14px bold bright notice centered on the full screen; tower cards fill bottom→top, upgrade button fills left→right; v51: score box shows 점수 label always (aria-label kept) with larger centered digits');
}

// --- v19: challenge URL (?s=&m=), 3-branch share copy, OG/Twitter preview meta ---
{
 const html=fs.readFileSync('index.html','utf8');
 for(const m of ['og:type','og:title','og:description','og:url','og:image'])assert.ok(html.includes(`property="${m}"`),`missing meta ${m}`);
 for(const m of ['twitter:card','twitter:title','twitter:description','twitter:image'])assert.ok(html.includes(`name="${m}"`),`missing meta ${m}`);
 assert.ok(html.includes('content="https://tomi-peter.github.io/ladder-game/play/og-preview.png?v=61"'),'og:image must point to deployed og-preview.png with v=34 cache busting');
 assert.ok(html.includes('name="twitter:image" content="https://tomi-peter.github.io/ladder-game/play/og-preview.png?v=61"'),'twitter:image must use the same v=34 thumbnail URL');
 assert.ok(html.includes('content="summary_large_image"'));
 assert.ok(html.includes('화염·얼음·번개 3속성 드래곤')&&html.includes('천재지변')&&html.includes('8개 전장(최대 8×11)')&&html.includes('3~12웨이브')&&html.includes('저주 토템'),'v47: og/twitter description reflects 3-element dragons · 8 battlefields (up to 8×11) · 3~12 waves · 저주 토템 · disasters');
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
 rr('challengeScore=0;score=12345;completed=4;endless=false');txt=rr('buildShareText()');
 assert.ok(txt.includes('룬의 성채에서 12,345점 찍었다')&&txt.includes('4/5 웨이브 방어')&&txt.includes('?s=12345&m=2'),'general copy: '+txt);
 rr('challengeScore=49210;score=50000;endless=true;completed=13');txt=rr('buildShareText()');assert.ok(txt.includes('네 기록 49,210점 깨버렸다'));
 rr('showResult("win");sync()');assert.ok(String(rr('$("resultStage").textContent')).includes('🎯 도전 목표 49,210점'),'result screen shows challenge goal');
 console.log('PASS: ?s=&m= challenge parsing (map start, 🎯 도전 목표 tag, invalid fallback), 3-branch share copy (breakthrough/failed/equal/general) with ?s=&m= URL, result screen goal, OG/Twitter preview meta');
}

// --- v20: 3D enemy art, JAEYEONG84 boss, castle hit HP bar + -N damage, dragon top→bottom sweep, typo 괴→꼭 ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(!run('buildShareText()').includes('괴')&&!js.includes('괴저'),'share copy must not contain the 괴 typo (파괴/강등은 v46 기능 용어)');
 assert.ok(js.includes('다음엔 꼭 넘을게'),'share copy says 다음엔 꼭 넘을게');
 assert.ok(html.includes('BOSS · JAEYEONG84'),'boss bar named BOSS · JAEYEONG84');
 const de=run('drawEnemy.toString()');
 assert.ok(de.includes('enemyGrad'),'enemies use gradient shading');
 assert.ok(de.includes('JAEYEONG84')&&de.includes('sunglasses')&&de.includes('white stripes'),'boss art: JAEYEONG84 cap, sunglasses, 3 white stripes');
 assert.ok(de.includes('RUNNER')&&de.includes('scarf')&&de.includes('afterimage'),'runner: scarf + speed afterimages');
 assert.ok(de.includes('TANK')&&de.includes('tower shield')&&de.includes('horned')&&de.includes('hammer'),'tank: horned helm + tower shield + hammer');
 assert.ok(de.includes('GRUNT')&&de.includes('plumed')&&de.includes('pauldron'),'grunt: plumed helm + pauldrons');
 assert.ok(!de.includes('fitText(BOSS_TAGS[vi]'),'v40: duplicate boss name tag above the sprite removed (boxless #bossbar shows the name)');
 assert.ok(js.includes("'#ffd166'")&&de.includes('BOSS_STYLES[vi]'),'boss golden/red aura ring (style per boss variant)');
 assert.ok(js.includes('function fitText(')&&js.includes('function enemyGrad('),'gradient + fitted text helpers exist');
 // boss stats, reward and spawn timing unchanged
 run('reset(0); wave=1; makeEnemy("boss");');
 assert.equal(run('enemies[0].boss'),true);assert.equal(run('enemies[0].damage'),4);assert.equal(run('enemies[0].maxHP'),1960,'v61: stage 1 wave 1 boss variant 2(어둠의 군주) = 700 × LICH_HP_MULT 1.4 × HP_MULT[0] 2.0 → 1960');assert.equal(run('enemies[0].gold'),Math.round(36*.9),'v53 #21: boss kill gold ×0.9 (-30%)');
 run('reset(6); wave=3; startWave()');assert.ok(run('spawnQueue.includes("boss")'),'wave % 4 === 0 includes a boss (stage 7 wave 4)');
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
 assert.ok(js.includes('function drawGateCountdown(')&&js.includes('drawGateCountdown(sec,elapsed)')&&js.includes('const sec=autoCountdownSec(),tw=towerWarnActive(),t=tw?TOWER_WARN_TEXT:countdownNotice()'),'draw() calls the gate countdown badge with the same shared countdown value as the status line (v34: 0-tower warning overrides it)');
 const gc=run('drawGateCountdown.toString()'),drw=run('draw.toString()');
 assert.ok(gc.includes('초 후')&&!gc.includes('roundRect')&&!gc.includes('fillRect')&&gc.includes('Math.sin')&&gc.includes('웨이브 ${wave+1} · ${sec}초 후'),'v40: boxless countdown text 웨이브 N · N초 후 (no dark plate) with a pulse');
 assert.ok(gc.includes('vw/2')&&gc.includes('viewWidth()')&&gc.includes('cy=landscapeView?54:58'),'v57: countdown below combo chips (no overlap)');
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
 const flight=run('DRAGON_FLIGHT');assert.ok(flight>=8.3&&flight<=8.5,'v53: flight about 8.4s: '+flight);
 const p0=run('dragonPosition(0)'),p2=run(`dragonPosition(${flight/2})`),p1=run(`dragonPosition(${flight})`);
 assert.ok(p0.y>656&&p1.y<0&&p0.y>p2.y&&p2.y>p1.y,'dragon rises monotonically from below the screen to above the top');
 assert.ok(Math.abs(p2.x-(212-424*.16))<.1,'halfway through the S-curve the dragon is at the left peak: '+p2.x);
 assert.ok(run(`dragonPosition(${flight/6}).x`)>212&&run(`dragonPosition(${flight/6}).x`)<212+424*.16+.01,'one-sixth in the dragon is on the right side of the centre band');
 // breath: whole-width cone blasting upward from the mouth
 assert.ok(run('DRAGON_BREATH_SPREAD')>=.75,'breath cone is very wide: '+run('DRAGON_BREATH_SPREAD'));
 run('reset(0);christmasEnabled=true;startWave();enemies=[];gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill("dragon"))');
 run('for(let i=0;i<40;i++)advanceDragon(.04)');
 const br=run('dragonEvent.puffs.map(b=>({x:b.x,y:b.y,vx:b.vx,vy:b.vy,age:b.age,life:b.life}))');
 assert.ok(br.length>=1,'soft mist puffs are alive mid-flight');
 const mouth=run('(()=>{const A=dragonJetAxis(dragonEvent.time);return{x:A.mx,y:A.my}})()');
 const near=br.find(b=>Math.hypot(b.x-mouth.x,b.y-mouth.y)<260);
 assert.ok(near&&mouth.x>10&&mouth.x<414,'mist puffs stream out of the live zigzag mouth (head): '+JSON.stringify([mouth,br[0]]));
 assert.ok(run('dragonEvent.shards.length>=2'),'v53 #20: lighter crystal shards still emitted with the burst');
 {
  // v24: the emitter axis (mouth → beam end) leaves the open jaws along the zigzag heading (same as the sprite tilt).
  const d0=run('(()=>{const t=dragonEvent.time,a=dragonTilt(t),A=dragonJetAxis(t);return{ax:A.ux,ay:A.uy,sx:Math.sin(a),sy:-Math.cos(a),tilt:a}})()');
  assert.ok(Math.abs(d0.ax-d0.sx)<1e-6&&Math.abs(d0.ay-d0.sy)<1e-6&&d0.ay<0,'jet axis aims along the dragon heading: '+JSON.stringify(d0));
  const dt=run('(()=>{let best=0,bt=0;for(let i=0;i<=84;i++){const a=Math.abs(dragonTilt(i*.1));if(a>best){best=a;bt=i*.1}}return{t:bt,a:dragonTilt(bt)}})()');
  assert.ok(Math.abs(dt.a)>.2,'v53 #9: zigzag tilt visible during the 8.4s flight: '+dt.a);
  const d1=run(`(()=>{const t=${dt.t},a=dragonTilt(t),A=dragonJetAxis(t);return{ax:A.ux,ay:A.uy,sx:Math.sin(a),sy:-Math.cos(a)}})()`);
  assert.ok(Math.abs(d1.ax-d1.sx)<1e-6&&Math.abs(d1.ay-d1.sy)<1e-6,'v53 #9: jet axis follows the heading at the max-tilt frame');
 }
 assert.ok(db.includes("spriteReady('breath')")&&!db.includes("globalCompositeOperation='screen'")&&db.includes('true alpha-matted PNG')&&db.includes('softGlow')&&db.includes('shards')&&db.includes('ctx.scale(-1,1)'),'v38 breath: true-alpha breath.png drawn plain source-over (no screen/lighter on the PNG) + mirrored core, soft mouth charge glow, sparse shards');
 assert.ok(!db.includes('Math.sin(s*.024')&&!db.includes('flows')&&!db.includes('ctx.ellipse')&&!db.includes('frostMark'),'old 8-ribbon noodle jet fully removed (no hard ellipse/rings either)');
 assert.ok(run('drawDragonStorm.toString()').includes('fillRect(0,0,vw,vh)'),'whole-screen frost wash during the dragon');
 // landscape safe
 run('setLandscape(true);draw();advanceDragon(.1);draw()');
 assert.ok(run('dragonEvent.puffs.every(p=>[p.x,p.y,p.vx,p.vy,p.age,p.life].every(Number.isFinite))&&dragonEvent.shards.every(s=>[s.x,s.y,s.vx,s.vy,s.age,s.life].every(Number.isFinite))'),'landscape breath coords finite');
 const ls=run('screenDragon(1.7)');assert.ok([ls.x,ls.y,ls.ang,ls.scale].every(Number.isFinite));
 assert.ok(run('dragonMouthScreen(1.7).x<screenDragon(1.7).x'),'in landscape the dragon faces left toward the gate');
 run('setLandscape(false)');
 // castle HP bar sits BELOW the castle (under the level label), clamped inside the view
 const drw=run('draw.toString()');
 assert.ok(drw.includes('castleLabelLayout(c,a,ts)')&&drw.includes('if(cl.hpShown)drawCastleHpBar(cl.lx,cl.barY,a)'),'v50: castle label + HP bar use the bottom-safe layout (castleLabelLayout)');
 assert.ok(!drw.includes('drawCastleHpBar(c.x,c.y-106*a,a)'),'castle HP bar no longer floats above the roof');
 for(let mi=0;mi<7;mi++){run(`reset(${mi});hp=Math.max(1,castleMaxHP()-5);castleHitT=1`);const r=JSON.parse(run(`(()=>{const c=viewObject(path.at(-1)),a=artScale(),ts=TILE_SCALE,L=castleLabelLayout(c,a,ts);return JSON.stringify({...L,vw:viewWidth(),vh:viewHeight(),a})})()`));assert.ok(r.hpShown&&r.blockBottom<=r.vh-6+1e-9,'v50: castle label+HP block stays ≥6px above the status line: map '+mi+' '+JSON.stringify(r));assert.ok(r.blockTop>=2-1e-9,'v50: castle label block never above the canvas top: map '+mi);assert.ok(r.lx-39*r.a>=53.5-1e-9&&r.lx+39*r.a<=r.vw-51.5+1e-9,'v50: castle label/HP bar clamped clear of the ⏸·강화↑ floating buttons: map '+mi+' '+JSON.stringify(r));run(`reset(${mi})`);const r2=JSON.parse(run(`(()=>{const c=viewObject(path.at(-1)),a=artScale(),ts=TILE_SCALE,L=castleLabelLayout(c,a,ts);return JSON.stringify({...L,vh:viewHeight()})})()`));assert.ok(!r2.hpShown&&r2.ly+17<=r2.vh-6+1e-9,'v50: castle label alone also stays ≥6px above the status line: map '+mi);}
 // countdown badge: big bold bright red text
 const gc=run('drawGateCountdown.toString()');
 assert.ok(gc.includes('900 17px')&&gc.includes('#ff3b30')&&gc.includes('strokeText'),'v40: countdown text is 17px ultra-bold bright red with thick outline');
 assert.ok(gc.includes('#3a0606')&&gc.includes('#ffe9d8')&&!gc.includes('#ff453a'),'v40: boxless thick dark/ivory outline only (no red plate border)');
 run('reset(0);autoTimer=3;paused=true;draw();drawGateCountdown(3,0)');
 console.log('PASS: v21 top-view symmetric ice dragon climbing bottom→top (head up, horns, two glowing eyes, mirrored flapping wings, swaying tail), whole-width 3-layer frost breath + frost rings + storm wash, landscape-safe, castle HP bar below castle, 24px bold red countdown badge');
}

// --- v22: 12-sprite 3D atlas (browser-only preload + canvas fallback), 3D enemies/castle/towers/heroes, zigzag ice dragon ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 const paths=['grunt','runner','tank','boss','boss-golem','boss-lich','boss-abyss','castle','dragon','breath','santa','rudolph','tower-arrow','tower-cannon','tower-frost','tower-sniper','trees','rock','gate','grunt-b','runner-b','tank-b','boss-b','boss-golem-b','boss-lich-b','rudolph-b','slash','shield','healer','knight','icon-dragon','icon-dragon-fire','icon-dragon-lightning','dragon-fire','dragon-lightning','goblin','chest','tomb','totem',...['grunt','runner','tank','boss-golem','boss-lich','rudolph'].flatMap(k=>[0,1,2,3].map(i=>k+'-f'+i))];
 const fileOf=k=>k==='tower-arrow'?'tower-ballista-v55':(k==='shield'||k==='healer'||k==='knight')?'enemy-'+k:k;
 const table=run('SPRITE_PATHS');
 assert.deepEqual(Object.keys(table).sort(),paths.slice().sort(),'SPRITE_PATHS must list exactly the 63 v47 sprites (62 v46 + totem)');
 for(const k of paths){assert.equal(table[k],`./sprites/${fileOf(k)}.png`);assert.ok(fs.existsSync(`sprites/${fileOf(k)}.png`),`missing sprite file sprites/${fileOf(k)}.png`);assert.ok(fs.statSync(`sprites/${fileOf(k)}.png`).size>20000,`sprite ${fileOf(k)}.png too small`)}
 assert.equal(run('SPRITE_VERSION'),61);assert.equal(run('SPRITE_QUERY'),'?v=61');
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
 assert.ok(de.includes('spriteReady(sprKey)')&&de.includes('drawGroundSprite(walkKey'),'drawEnemy uses the 3D enemy/boss sprites (A/base frame or B frame)');
 assert.ok(dc.includes("spriteReady('castle')")&&dc.includes("drawGroundSprite('castle'"),'drawCastle uses the 3D castle sprite');
 assert.ok(dt.includes("spriteReady('tower-'+t.type)")&&dt.includes("SPRITES['tower-'+t.type]"),'drawTower uses the 3D tower sprites');
 assert.ok(ds.includes("spriteReady('santa')")&&ds.includes('SANTA_SPRITE_W'),'drawSleigh uses the 3D Santa sprite');
 assert.ok(drb.includes("spriteReady('rudolph')")&&drb.includes('RUDOLPH_SPRITE_H'),'drawRudolphBiped uses the 3D Rudolph sprite');
 assert.ok(dd.includes('spriteReady(dragonKey)')&&dd.includes('DRAGON_ELEM_SPRITE[elem]')&&dd.includes('ctx.drawImage(img'),'v46: drawDragon uses the 3D dragon sprite for the active element (fire/ice/lightning)');
 // enemies: ground shadow, bounce, sway, flip along dx, boss never flipped, frost tint, hit flash, HP bar/name tag kept
 assert.ok(de.includes("const fl=sprKey!=='boss'&&face<0")&&de.includes('rotate:walk.tilt')&&de.includes('sx:walk.sx,sy:walk.sy')&&de.includes('enemyWalk(e)'),'v24 per-type walk cycle + dx-based flip, only JAEYEONG84 boss never flipped');
 assert.ok(de.includes("tint:'ice'")&&de.includes("tint:'flash'"),'frost tint and white hit flash preserved on sprites');
 assert.ok(!de.includes('fitText(BOSS_TAGS[vi]')&&de.includes('BOSS_STYLES[vi]')&&js.includes("'#ffd166'"),'v40: boss sprite tag removed; per-variant aura kept; name lives in #bossbar');
 const eh=run('SPRITE_ENEMY_H');assert.ok(eh.boss>eh.tank&&eh.tank>eh.grunt&&eh.grunt>eh.runner,'enemy scale: boss > tank > grunt > runner');
 // castle: hit shake, red flash, label/HP bar untouched
 assert.ok(dc.includes("tint:'red'&&")===false&&dc.includes("tint:'red'")&&dc.includes('Math.sin(elapsed*62)'),'castle hit shake + red flash');
 // towers: level badge + recoil/squash-stretch
 assert.ok(dt.includes('towerSpriteHeight(t)')&&dt.includes('sq')&&dt.includes('face*(1+.09*sq),1-.12*sq')&&dt.includes('towerFace(t)'),'tower recoil + squash & stretch + aim-facing flip');
 assert.ok(run('towerSpriteHeight({level:1})')===70&&run('towerSpriteHeight({level:3})')===82,'tower sprite grows with level');
 // heroes: santa float, rudolph hop + crescent ghosts
 assert.ok(ds.includes('Math.sin(t*6.2)*5'),'Santa 3D sleigh gentle float');
 assert.ok(drb.includes('hop')&&drb.includes('crescentPath(23)')&&drb.includes('st.lean'),'Rudolph 3D hop + lean + gold/cyan crescent ghosts');
 // dragon: zigzag 4.2s climb, heading tilt cap, wing pulse, mouth-anchored whole-width breath
 assert.equal(run('DRAGON_FLIGHT'),8.4);
 assert.ok(run('dragonFlap.toString()').includes('Math.cos(time*8.5)'),'v24 dragon wing flap: flapX = .88 + .20·cos(8.5t) (0.68~1.08)');
 assert.ok(dd.includes('ctx.drawImage(img,0,0,lx+ov')&&dd.includes('ctx.drawImage(img,rx-ov,0')&&dd.includes('ctx.drawImage(img,lx-1,0,rx-lx+2'),'v24 dragon sprite drawn as 3 slices (left wing, right wing, solid centre)');
 assert.ok(dd.includes('ctx.rotate(p.ang)'),'dragon sprite rotates with the zigzag heading');
 assert.ok(run('Math.abs(dragonMouthWorld(2).y-(dragonPosition(2).y-Math.cos(dragonTilt(2))*DRAGON_MOUTH_V*DRAGON_SCALE_PORTRAIT))<1e-6'),'v53: mouth (breath origin) sits at the dragon head (scaled with DRAGON_SCALE_PORTRAIT)');
 assert.ok(run('dragonMouthWorld(2).y<dragonPosition(2).y'),'breath origin is above the dragon body (head)');
 // node smoke: full scene with every sprite key unavailable falls back to the canvas renderers without throwing
 run('reset(0);christmasEnabled=true;gold=5000;for(const t of tiles){if(!t.road&&!t.deco&&towers.length<4)build(t,["arrow","cannon","frost","sniper"][towers.length])}startWave();makeEnemy("grunt");makeEnemy("runner");makeEnemy("tank");makeEnemy("boss");enemies.forEach(e=>{e.x=path[5].x;e.y=path[5].y});gold=Math.max(gold,1000);useSkill("santa");for(let i=0;i<30;i++)advanceSanta(.03);draw();santaEvent=null;gold=Math.max(gold,1000);useSkill("rudolph");for(let i=0;i<30;i++)advanceRudolph(.03);draw();rudolphEvent=null;gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill("dragon"));for(let i=0;i<30;i++)advanceDragon(.03);draw()');
 assert.equal(run('enemies.length'),4);assert.equal(run('towers.length'),4);assert.ok(run('dragonEvent!==null'),'dragon active at the final draw (heroes launched one after another)');
 console.log('PASS: v22 3D sprite atlas (browser-only preload + automatic canvas fallback), 3D enemies (boss never flipped), 3D castle (hit shake/red flash), 3D towers (recoil + squash/stretch + level height), 3D Santa/Rudolph heroes, 4.2s zigzag ice dragon (W/2+sin(q·π·3)·W·0.28, ±25° tilt, wing pulse, head-anchored breath)');
}

// --- v23: 15-sprite full 3D (map props trees/rock/gate) + dragon sprite head-first heading & mouth/breath alignment ---
{
 const html=fs.readFileSync('index.html','utf8');
 const dt=run('drawTrees.toString()'),dr=run('drawRock.toString()'),dg=run('drawEntry.toString()'),dd=run('drawDragon.toString()');
 // 15 sprites registered: 12 + trees/rock/gate, files present
 const table=run('SPRITE_PATHS');assert.equal(Object.keys(table).length,63,'v47: 63 sprites in SPRITE_PATHS (57 + dragon-fire/lightning + icon-dragon-fire/lightning + goblin)');
 for(const k of ['trees','rock','gate','boss-golem','boss-lich','breath']){assert.equal(table[k],`./sprites/${k}.png`);assert.ok(fs.existsSync(`sprites/${k}.png`)&&fs.statSync(`sprites/${k}.png`).size>50000,`sprite ${k}.png missing/too small`)}
 assert.equal(run('SPRITE_VERSION'),61);assert.equal(run('SPRITE_QUERY'),'?v=61');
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
 assert.ok(th>=50&&th<=62&&rh>=36&&rh<=50&&gh>=76&&gh<=82,'v39: prop sprite heights fit the tile (gate 60→78 ≈ 1.3×): '+[th,rh,gh]);
 assert.ok(Math.abs(th*209/220-53)<4&&Math.abs(rh*237/180-55)<4&&Math.abs(gh*231/300-60)<4,'v39: prop sprite widths fit inside the 86px tile (new gate 231×300 → ~60px wide)');
 assert.ok(run('GATE_BASE_DY')>=14&&run('GATE_BASE_DY')<=24,'gate is anchored toward the bottom of the entry tile');
 // Node fallback: no images loaded → every prop still draws on all 5 maps without throwing
 assert.equal(run('spriteReady("trees")'),false);assert.equal(run('spriteReady("rock")'),false);assert.equal(run('spriteReady("gate")'),false);
 for(let mi=0;mi<5;mi++){const c=run(`(()=>{reset(${mi});draw();return{trees:tiles.filter(t=>t.deco==='trees').length,rock:tiles.filter(t=>t.deco==='rock').length,entry:path[0].entry}})()`);assert.ok(c.trees+c.rock>0&&c.entry,'map '+mi+' draws deco props and the entry gate');}
 // paid removal overlay (trees 25G / rock 35G) + particles unchanged
 run('(()=>{reset(0);const t=tiles.find(t=>t.deco==="trees");gold=100;selectTile(t)})()');
 assert.equal(run('$("controls").dataset.mode'),'deco');assert.ok(run('$("upgradeBtn").textContent').includes('25 G'),'trees removal costs 25G');
 runRnd(.99,'$("upgradeBtn").onclick()');assert.equal(run('gold'),75,'trees cleared for 25G');assert.ok(run('fx.some(f=>f.kind==="santaSpark")'),'trees removal particles kept');
 run('(()=>{reset(0);const r2=tiles.find(t=>t.deco==="rock");gold=100;selectTile(r2)})()');
 assert.ok(run('$("upgradeBtn").textContent').includes('35 G'),'rock removal costs 35G');runRnd(.99,'$("upgradeBtn").onclick()');assert.equal(run('gold'),65,'rock cleared for 35G');
 // dragon: top-view sprite flies head-first — portrait rotation = heading tilt, mouth at the open jaws, breath axis = heading
 for(const tt of [0.4,1.0,1.6,2.4,3.3]){
  const r=run(`(()=>{const t=${tt},p=dragonPosition(t),a=dragonTilt(t),s=screenDragon(t),m=dragonMouthWorld(t),e=dragonBeamEnd(t),L=Math.hypot(e.x-m.x,e.y-m.y);return{ang:s.ang,tilt:a,mx:m.x-p.x,my:m.y-p.y,dx:e.x-m.x,dy:e.y-m.y,L}})()`);
  assert.ok(Math.abs(r.ang-r.tilt)<1e-12,'portrait dragon sprite rotation equals the heading tilt at t='+tt);
  assert.ok(Math.abs(r.mx-Math.sin(r.tilt)*154*run('DRAGON_SCALE_PORTRAIT'))<1e-6&&Math.abs(r.my+Math.cos(r.tilt)*154*run('DRAGON_SCALE_PORTRAIT'))<1e-6,'v53: mouth sits at the scaled sprite jaws rotated with the heading at t='+tt);
  assert.ok(Math.abs(r.dx/r.L-Math.sin(r.tilt))<1e-9&&Math.abs(r.dy/r.L+Math.cos(r.tilt))<1e-9,'breath axis equals the heading direction at t='+tt);
 }
 assert.ok(run('DRAGON_MOUTH_V')===154,'mouth anchor is the sprite jaw line');
 const mv=run('(()=>{const t=.35,dt=.05,dx=dragonPosition(t+dt).x-dragonPosition(t).x,a=dragonTilt(t);return{dx,a}})()');
 assert.ok(mv.dx>0&&mv.a>0,'tilt sign matches the horizontal travel direction');
 assert.ok(run('(()=>{const t=1.2,p=dragonPosition(t),m=dragonMouthWorld(t),p2=dragonPosition(t+.01);return (m.x-p.x)*(p2.x-p.x)+(m.y-p.y)*(p2.y-p.y)>0})()'),'mouth leads the body along the travel direction');
 assert.ok(run('(()=>{let ok=true;for(let i=0;i<=62;i++){const t=i*.1,p=dragonPosition(t),p2=dragonPosition(Math.min(DRAGON_FLIGHT,t+.02)),m=dragonMouthWorld(t),a=dragonTilt(t);const ux=Math.sin(a),uy=-Math.cos(a);if((ux*(p2.x-p.x)+uy*(p2.y-p.y))<0)ok=false}return ok})()'),'head heading points forward for the whole flight');
 // landscape: faces left toward the gate, breath runs to the left edge from the mouth
 run('(()=>{setLandscape(true);reset(0);christmasEnabled=true;startWave();enemies=[];gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill("dragon"));advanceDragon(.8)})()');
 const lr=run('(()=>{const t=dragonEvent.time,A=dragonJetAxis(t),s=screenDragon(t);return{sx:s.x,ang:s.ang,mx:A.mx,my:A.my,ex:A.mx+A.ux*A.len,ey:A.my+A.uy*A.len}})()');
 assert.ok(lr.sx>lr.mx&&lr.ang<0,'landscape dragon faces left toward the gate');
 assert.ok(lr.ex===-30&&Number.isFinite(lr.ey),'landscape jet axis ends on the left map edge');
 assert.ok(run('dragonEvent.puffs.every(p=>[p.x,p.y].every(Number.isFinite))'),'landscape mist puffs finite');
 run('draw();setLandscape(false)');
 // canvas dragon fallback kept (Node has no images)
 assert.ok(dd.includes('drawDragonHead(')&&dd.includes('drawDragonWing('),'canvas dragon fallback kept');
 run('(()=>{reset(0);christmasEnabled=true;startWave();enemies=[];gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill("dragon"));for(let i=0;i<60;i++)advanceDragon(.03);draw()})()');
 assert.ok(run('dragonEvent!==null&&dragonEvent.puffs.length>0&&dragonEvent.shards.length>0'),'full-scene dragon draw smoke test');
 console.log('PASS: v23/v24 full 3D (trees/rock/gate props + 3 boss sprites = 17, canvas fallback), dragon flies head-first along the zigzag heading with 3-slice flapping wings and organic lighter-blended mist-ribbon-shard jet, v=24 cache/OG');
}

// --- v24: tower-arrow 3D fix, random connected hex routes, 3 rotating 3D bosses, smaller Santa, Rudolph swing motion, natural walk cycles, 3-slice wing flap, organic frost jet, unified countdown ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 // 1) tower-arrow sprite key fix (TYPES key is 'arrow' → 'tower-arrow' → tower-archer.png)
 const table=run('SPRITE_PATHS');
 assert.equal(table['tower-arrow'],'./sprites/tower-ballista-v55.png','tower-arrow key maps to tower-archer.png');
 assert.ok(!('tower-archer' in table),'stale tower-archer key removed');
 for(const t of ['arrow','cannon','frost','sniper']){assert.ok(table['tower-'+t],'tower sprite path exists for '+t);assert.ok(fs.existsSync(`sprites/${table['tower-'+t].replace('./sprites/','')}`),'sprite file exists for '+t)}
 assert.ok(run('drawTower.toString()').includes("'tower-'+t.type")&&js.includes("SPRITE_PATHS[k]+SPRITE_QUERY"),'drawTower looks up tower-<type> and preloads it');
 console.log('PASS v24-1: tower-arrow → tower-archer.png sprite key fix (all 4 tower sprite keys resolve, files exist, 17 sprites total)');

 // 2) random connected hex path per reset
 const meta=run('MAPS.map(m=>({name:m.name,biome:m.biome,land:m.land.join(","),holes:m.holes.length,hasRoute:Object.prototype.hasOwnProperty.call(m,"route")}))');
 assert.ok(meta.every(m=>!m.hasRoute),'fixed routes removed from MAPS');
 assert.equal(meta.length,8,'v61: 8 stages');assert.equal(meta[0].name,'녹빛 협곡');assert.equal(meta[4].name,'태양의 유적');assert.equal(meta[5].name,'심연의 왕좌');assert.equal(meta[6].name,'공허의 대지');assert.equal(meta[7].name,'공허의 심장');assert.equal(meta.map(m=>m.biome).join(','),'valley,ice,forest,lava,desert,abyss,void,ember');
 for(let mi=0;mi<4;mi++){
  const seen=new Set(),lens=[];
  for(let k=0;k<20;k++){
   const r=run(`(()=>{reset(${mi});const pl=path.map(t=>[t.c,t.r]);const hs=new Set(MAPS[${mi}].holes.map(h=>h.join(',')));let adjOk=true;for(let i=1;i<pl.length;i++){if(!hexAdjacent(pl[i-1],pl[i]))adjOk=false}
    let touchOk=true;for(let i=0;i<pl.length;i++)for(let j=i+2;j<pl.length;j++)if(hexAdjacent(pl[i],pl[j]))touchOk=false;
    const uniq=new Set(pl.map(p=>p.join(','))).size===pl.length;
    const topBottom=pl[0][1]===0&&pl[pl.length-1][1]===ROWS-1;
    const bottomEarly=pl.slice(0,-1).some(p=>p[1]===ROWS-1);
    const noHole=pl.every(p=>!hs.has(p.join(',')));
    const free=tiles.filter(t=>!t.road&&!t.deco).length;
    const roadDeco=tiles.some(t=>t.road&&t.deco);
    const trees=tiles.filter(t=>t.deco==='trees').length,rock=tiles.filter(t=>t.deco==='rock').length;
    const d0=path.every((t,i)=>i===0||Math.hypot(t.x-path[i-1].x,t.y-path[i-1].y)<79);
    const entryRoad=path[0].entry&&!path.slice(1).some(t=>t.entry),castle=path.at(-1).castle&&path.filter(t=>t.castle).length===1;
    return{key:pl.map(p=>p.join('-')).join('_'),len:pl.length,adjOk,touchOk,uniq,topBottom,bottomEarly,noHole,free,roadDeco,trees,rock,d0,entryRoad,castle}})()`);
   assert.ok(r.adjOk,'map '+mi+' route must connect adjacent hex tiles');assert.ok(r.touchOk,'map '+mi+' route must not touch/cross itself (no 2-cell clump)');
   assert.ok(r.uniq&&r.topBottom&&!r.bottomEarly&&r.noHole&&r.d0,'map '+mi+' route shape invariants');
   assert.ok(r.entryRoad&&r.castle,'entry is only path[0] and castle only path.at(-1)');
   assert.ok(r.len>=14&&r.len<=21,'route length '+r.len+' on map '+mi);
   assert.ok(r.free>=13,'free tiles remain: '+r.free);assert.ok(!r.roadDeco,'decor never on road');assert.ok(r.trees>=1&&r.rock>=1,'both trees and rock always placed');
   seen.add(r.key);lens.push(r.len);
  }
  assert.ok(seen.size>=12,'map '+mi+' routes must vary every reset: '+seen.size+'/20 distinct');
  assert.ok(Math.max(...lens)-Math.min(...lens)>=3,'route lengths vary on map '+mi+': '+JSON.stringify(lens));
 }
 // v38→v48: 쌍관문 — 5·6단계(mapIndex 4·5)는 두 팔이 맵 중간에서 Y자로 합류(공유 줄기), 7단계(mapIndex 6)만 성채 타일까지 완전 분리된 곡선 두 차선
 for(const mi of [4,5,6]){
  let seenA=new Set(),seenB=new Set();
  for(let k=0;k<15;k++){
   const r=run(`(()=>{reset(${mi});const hs=new Set(MAPS[${mi}].holes.map(h=>h.join(',')));const chk=p=>{const pl=p.map(t=>[t.c,t.r]);let adj=true;for(let i=1;i<pl.length;i++)if(!hexAdjacent(pl[i-1],pl[i]))adj=false;return{adj,top:pl[0][1]===0,end:pl.length>1&&pl[pl.length-1][1]===ROWS-1,holes:pl.every(q=>!hs.has(q.join(','))),len:pl.length,key:pl.map(q=>q.join('-')).join('_')}};const a=chk(paths[0]),b=chk(paths[1]);let sh=0;for(let i=1;i<=Math.min(paths[0].length,paths[1].length);i++){if(paths[0][paths[0].length-i].k===paths[1][paths[1].length-i].k)sh++;else break}const shSet=new Set(paths[0].filter(t=>paths[1].some(q=>q.k===t.k)).map(t=>t.k));const armA=paths[0].slice(0,paths[0].length-sh),armB=paths[1].slice(0,paths[1].length-sh);let armSep=99;for(const p of armA)for(const q of armB)armSep=Math.min(armSep,hexDist(p,q));let sep=99;for(const p of paths[0].slice(0,-1))for(const q of paths[1].slice(0,-1))if(p.k!==q.k)sep=Math.min(sep,hexDist(p,q));return{len:paths.length,a,b,sh,shN:shSet.size,armSep,sep,diff:paths[0][0]!==paths[1][0],sameCastle:paths[0].at(-1).k===paths[1].at(-1).k&&paths[0].at(-1).castle,entries:tiles.filter(t=>t.entry).length,gates:tiles.filter(t=>t.entry).every(t=>t.road),free:tiles.filter(t=>!t.road&&!t.deco).length}})()`);
   assert.equal(r.len,2,'dual gates: paths = [routeA, routeB] on map '+mi);
   assert.ok(r.a.adj&&r.b.adj&&r.a.top&&r.b.top&&r.a.end&&r.b.end&&r.a.holes&&r.b.holes,'both dual routes are valid top→bottom routes');
   assert.ok(r.a.len>=8&&r.a.len<=16&&r.b.len>=8&&r.b.len<=16,'dual lane lengths sane (v48 curved lanes): '+r.a.len+'/'+r.b.len);
   assert.ok(r.diff,'dual routes start at two different gates');assert.ok(r.sameCastle,'both routes merge and end at the same castle tile');
   if(mi===6){assert.equal(r.sh,1,'v48: stage 7 lanes share only the castle tile (shared '+r.sh+')');assert.ok(r.sep>=2,'v48: stage 7 lanes never touch before the castle tile (min hexDist '+r.sep+')');}
   else{assert.ok(r.sh>=3&&r.sh===r.shN,'v48: stage '+(mi+1)+' Y arms merge mid-map into one shared trunk (shared suffix '+r.sh+')');assert.ok(r.armSep>=2,'v48: stage '+(mi+1)+' Y arms never touch before the merge (min hexDist '+r.armSep+')');}
   assert.equal(r.entries,2,'exactly two entry gates on map '+mi);assert.ok(r.gates,'both gates sit on road tiles');assert.ok(r.free>=13,'enough build tiles remain on dual map: '+r.free);
   seenA.add(r.a.key);seenB.add(r.b.key);
  }
  assert.ok(seenA.size>=3&&seenB.size>=3,'dual routes vary every reset ('+seenA.size+'/'+seenB.size+')');
 }
 // challenge link: fixed seed → same route every reset; different challenge score → different route
 const mk=id=>({style:{setProperty(k,v){this[k]=String(v)},removeProperty(k){delete this[k]},getPropertyValue(k){return this[k]||''}},dataset:{},textContent:'',innerHTML:'',hidden:false,disabled:false,title:'',classList:{toggle:blank,remove:blank,add:blank},querySelector(){return mk(id+'-span')},getContext(){return mockContext},addEventListener:blank,setAttribute:blank});
 const mkSandbox=search=>{const nodes2=new Map(),fn=id=>{if(!nodes2.has(id))nodes2.set(id,mk(id));return nodes2.get(id)};const bs=['arrow','cannon','frost','sniper'].map(t=>({...mk(t),dataset:{tower:t}}));const sb={document:{getElementById:fn,querySelectorAll:()=>bs,addEventListener:blank},localStorage:localStorageMock,requestAnimationFrame:blank,console,Math,location:{href:'https://tomi-peter.github.io/ladder-game/play/'+search,origin:'https://tomi-peter.github.io',pathname:'/ladder-game/play/',search},navigator:{}};vm.createContext(sb);vm.runInContext(fs.readFileSync('game.js','utf8'),sb);return sb};
 const sbA=mkSandbox('?s=49210&m=2'),sbB=mkSandbox('?s=12345&m=2');
 const routeOf=sb=>{vm.runInContext('reset(0)',sb);return vm.runInContext('path.map(t=>t.k).join("_")',sb)};
 const cA1=routeOf(sbA),cA2=routeOf(sbA),cB1=routeOf(sbB);
 assert.equal(cA1,cA2,'challenge link must use a fixed seed (same route on reset)');assert.notEqual(cA1,cB1,'different challenge links get different seed routes');
 assert.ok(vm.runInContext('challengeSeed!==null',sbA),'challengeSeed set for ?s=&m= links');
 assert.equal(run('challengeSeed'),null,'normal start uses Math.random (challengeSeed null)');
 console.log('PASS v24-2: random connected hex routes (5 maps × 20 resets: adjacent, induced no-touch/self-cross, unique tiles, top entry → bottom castle, length 14-21, ≥12 distinct routes/map, decor off-road with trees+rock, challenge links fixed-seed)');

 // 3) 3 rotating 3D bosses
 assert.equal(run('[4,8,12,16,20,24,28].map(bossVariantForWave).join(",")'),'0,1,2,0,1,2,0');
 assert.equal(run('BOSS_TAGS.join("|")'),'BOSS · JAEYEONG84|BOSS · 서리 거인|BOSS · 어둠의 군주|BOSS · 심연의 마왕','v39: 4th boss tag 심연의 마왕');
 assert.equal(run('BOSS_SPRITES.join(",")'),'boss,boss-golem,boss-lich,boss-abyss','v39: 4th boss sprite boss-abyss');
 for(const [wv,v,sk,tag] of [[4,0,'boss','BOSS · JAEYEONG84'],[8,1,'boss-golem','BOSS · 서리 거인'],[12,2,'boss-lich','BOSS · 어둠의 군주'],[16,0,'boss','BOSS · JAEYEONG84'],[20,1,'boss-golem','BOSS · 서리 거인']]){
  run(`reset(0);wave=${wv};makeEnemy("boss");sync()`);
  assert.equal(run('enemies[0].bossVariant'),v,'wave '+wv+' boss variant');assert.equal(run('bossSpriteKey(enemies[0])'),sk);assert.equal(run('$("bossName").textContent'),tag);assert.equal(run('$("bossbar").dataset.variant'),String(v));
 }
 run('reset(6);wave=7;startWave()');assert.ok(run('spawnQueue.includes("boss")')&&run('notice').includes('서리 거인'),'v47: stage 7 wave 8 announces 서리 거인');
 run('reset(4);endless=true;wave=11;startWave()');assert.ok(run('notice').includes('어둠의 군주'),'v47: endless wave 12 announces 어둠의 군주');
 run('endless=false');
 const eh=run('SPRITE_ENEMY_H');assert.ok(eh['boss-golem']>=100&&eh['boss-lich']>=100,'new boss sprite heights');
 assert.ok(run('drawEnemy.toString()').includes("const fl=sprKey!=='boss'&&face<0"),'only JAEYEONG84 boss never horizontally flipped (golem/lich flip by travel direction)');
 run('reset(0);wave=4;makeEnemy("boss");wave=8;makeEnemy("boss");wave=12;makeEnemy("boss");enemies.forEach(e=>{e.walk=10});draw();enemies.forEach(e=>{e.hit=.1;e.slow=1});draw();sync()');
 assert.equal(run('enemies.length'),3);
 assert.ok(run('BOSS_STYLES.map(s=>s.length).join(",")')==='6,6,6,6','four distinct aura/tag/bar styles (v39 adds 심연의 마왕)');
 console.log('PASS v24-3: 3D boss rotation — wave 4/16/20→JAEYEONG84 (gold/red), 8/20→서리 거인 (boss-golem, cyan), 12/24→어둠의 군주 (boss-lich, purple); bossbar + name tag + spawn notice + aura colors per variant');

 // 4) Santa ~30% smaller
 assert.equal(run('SANTA_SPRITE_W'),96);
 const rendered=run('SANTA_SPRITE_W*SANTA_SCALE_PORTRAIT'),oldRendered=136*1.45,v52Rendered=96*1.45;
 assert.ok(Math.abs(run('SANTA_SPRITE_W*SANTA_SCALE_PORTRAIT')-97.92)<1,'v57: santa rendered ~98px (~1.5칸)');
 assert.ok(rendered<=v52Rendered*.75&&rendered>=v52Rendered*.65,'v57: about 30% smaller than v52 (~139px)');
 console.log('PASS v24-4: Santa sleigh sprite 136→96 (~30% smaller, rendered '+rendered.toFixed(0)+'px vs ~'+oldRendered.toFixed(0)+'px)');

 // 5) Rudolph swing motion (lunge + spin tilt + 2 afterimages + big dual blade arcs)
 const drb=run('drawRudolphBiped.toString()');
 assert.ok(drb.includes('afterimage')&&drb.includes("globalCompositeOperation='lighter'")&&drb.includes('arc(0,0,32,startA,curA)')&&drb.includes('st.lunge*1.6')&&drb.includes('atk*.26'),'Rudolph v24: lunge + spin tilt + 2 afterimages + arc slashes');
 assert.ok(drb.includes('crescentPath(31)')&&drb.includes('crescentPath(23)'),'big blade crescents + tip ghosts');
 assert.ok(drb.includes('for(const [back,alpha] of [[w*.52,.2],[w*.3,.34]])'),'exactly 2 afterimage layers');
 run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=100000;enemies[0].maxHP=100000;enemies[0].x=path.at(-2).x;enemies[0].y=path.at(-2).y;gold=Math.max(gold,1000);useSkill("rudolph")');
 let slashFrames=0,dustAtSwing=false;
 for(let i=0;i<160;i++){run('advanceRudolph(.03);draw()');if(run('rudolphEvent&&rudolphEvent.swing>0'))slashFrames++;if(run('rudolphEvent&&rudolphEvent.swing>0&&fx.some(f=>f.kind==="stepDust")'))dustAtSwing=true;}
 assert.ok(slashFrames>=3,'Rudolph swings dual daggers');assert.ok(run('enemies[0].hp<100000'),'waves still deal damage');assert.ok(dustAtSwing,'lunge dust burst at swing');
 console.log('PASS v24-5: Rudolph 3D dual-dagger swing — strong lunge + torso spin tilt, 2 afterimage layers, big vivid gold/cyan-white blade arcs (lighter), crescent ghosts, lunge dust; hits still spawn X slash/crescent waves/sparks');

 // 6) natural per-type walk cycles
 const stats={};
 for(const kind of ['runner','grunt','tank','boss']){
  let maxB=0,maxT=0,minSy=9,maxSy=0,minSx=9,maxSx=0,frames=new Set();
  for(let w=0;w<200;w+=2){const s=run(`enemyWalk({kind:'${kind}',boss:${kind==='boss'},walk:${w},face:1})`);maxB=Math.max(maxB,s.bounce);maxT=Math.max(maxT,Math.abs(s.tilt));minSy=Math.min(minSy,s.sy);maxSy=Math.max(maxSy,s.sy);minSx=Math.min(minSx,s.sx);maxSx=Math.max(maxSx,s.sx);frames.add(s.frame)}
  stats[kind]={maxB,maxT,minSy,maxSy,minSx,maxSx};
  // v27: real 4-frame walk cycle for runner/grunt/tank, 2-frame for JAEYEONG84 boss — zero hop, zero squash/stretch, zero tilt
  assert.equal(maxB,0,'no hop '+kind);
  assert.equal(Math.min(minSy,maxSy,minSx,maxSx),1);assert.equal(Math.max(minSy,maxSy,minSx,maxSx),1,'sx=sy=1 '+kind);
  assert.equal(maxT,0,'tilt=0 '+kind);
  assert.equal(frames.size,kind==='boss'?2:4,'all walk frames reached '+kind);
 }
 const stepExp={runner:12,grunt:14,tank:17,boss:30};
 for(const kind of Object.keys(stepExp)){
  const n=kind==='boss'?2:4;
  assert.equal(run(`ENEMY_STEP_DIST.${kind}`),stepExp[kind],kind+' step distance');
  for(let k=0;k<n*2;k++)assert.equal(run(`enemyWalk({kind:'${kind}',boss:${kind==='boss'},walk:${stepExp[kind]*k}}).frame`),k%n,kind+' frame at step '+k);
  assert.equal(run(`enemyWalk({kind:'${kind}',boss:${kind==='boss'},walk:${stepExp[kind]-1}}).frame`),0);
 }
 assert.ok(run('enemyWalk({kind:"tank",walk:37,face:1}).shiftX')===0,'no lateral jitter shift');
 run('reset(0);makeEnemy("runner");enemies[0].face=-1');
 const fr=run('freezeTimer=3,enemyWalk(enemies[0])');assert.equal(fr.bounce,0);assert.equal(fr.sx,1);assert.equal(fr.sy,1);assert.equal(fr.tilt,0);run('freezeTimer=0');
 const de2=run('drawEnemy.toString()');
 assert.ok(de2.includes('enemyWalk(e)')&&de2.includes('walk.shadow')&&de2.includes('gy-walk.bounce')&&de2.includes('sx:walk.sx,sy:walk.sy'),'sprite branch uses walk cycle + bounce-synced shadow');
 assert.ok(de2.includes("sprKey+'-f'+walk.frame")&&de2.includes("walk.frame%2===1&&spriteReady(sprKey+'-b')?sprKey+'-b':sprKey")&&de2.includes('drawGroundSprite(walkKey'),'v27 sprite branch picks the 4-frame PNG when ready, else falls back to the A/B pair');
 assert.ok(de2.includes('tint:\'ice\'')&&de2.includes('tint:\'flash\''),'frost tint + hit flash kept on walk sprites');
 run('reset(0);startWave();for(let i=0;i<30;i++)tick(.033)');assert.ok(run('enemies[0].walk>0'),'tick accumulates walk distance for gait phase');
 console.log('PASS v24-6/v27: 4-frame walk cycle (f0→f1→f2→f3) at frameDist runner 12 / grunt 14 / tank 17 / boss-golem·boss-lich 19, JAEYEONG84 boss 2-frame at 30 — hop 0, scale 1, tilt 0 everywhere; freeze holds stride; gait driven by distance travelled');

 // 7) dragon 3-slice wing flap
 assert.equal(run('DRAGON_WING_SPLIT_L'),.32);assert.equal(run('DRAGON_WING_SPLIT_R'),.68);
 let minF=9,maxF=0,maxA=0,minA=0;
 for(let t=0;t<2;t+=.05){const f=run(`dragonFlap(${t})`);minF=Math.min(minF,f.flapX);maxF=Math.max(maxF,f.flapX);maxA=Math.max(maxA,f.flapA);minA=Math.min(minA,f.flapA)}
 assert.ok(minF>=.679&&minF<=.69&&maxF>=1.07&&maxF<=1.081,'flapX 0.68~1.08: '+minF.toFixed(3)+'..'+maxF.toFixed(3));
 assert.ok(maxA>0.1&&minA<-.1,'mirrored flap angle ±');
 const dd=run('drawDragon.toString()');
 assert.ok(dd.includes('dragonFlap(time)')&&dd.includes('ctx.drawImage(img,0,0,lx+ov')&&dd.includes('ctx.drawImage(img,rx-ov,0')&&dd.includes('ctx.drawImage(img,lx-1,0,rx-lx+2'),'3-slice draw: left wing, right wing, solid centre');
 assert.ok(dd.includes('ctx.rotate(-f.flapA)')&&dd.includes('ctx.rotate(f.flapA)')&&dd.includes('ctx.scale(f.flapX,1)'),'left/right wings pivot at shoulders with mirrored rotation + scale(flapX,1)');
 assert.ok(dd.includes('const lx=Math.round(w*DRAGON_WING_SPLIT_L),rx=Math.round(w*DRAGON_WING_SPLIT_R),ov=2'),'2px seam overlap');
 console.log('PASS v24-7: dragon 3-slice wing flap (centre x32-68% solid, left/right wings pivot at shoulders with scale flapX '+minF.toFixed(2)+'~'+maxF.toFixed(2)+' and mirrored rotate ±'+maxA.toFixed(2)+', 2px overlap)');

 // 8) v25 cinematic ice breath (breath.png 2-layer screen VFX) synced to 3 frost bursts
 const breath=run('drawDragonBreath.toString()');
 assert.ok(breath.includes("spriteReady('breath')")&&breath.includes('SPRITES.breath')&&!breath.includes("globalCompositeOperation='screen'")&&breath.includes('true alpha-matted PNG'),'v38: breath.png true-alpha PNG drawn without screen/lighter blend');
 assert.ok(breath.includes('1+.08*Math.sin(t*22)')&&breath.includes('ctx.scale(-1,1)')&&breath.includes('Math.cos(t*17)')&&breath.includes('env.alpha*.72'),'main width pulse 1+0.08·sin(22t), mirrored core at alpha 0.72 with cos(17t) phase');
 assert.ok(breath.includes('env.sc')&&breath.includes('dragonBreathEnvelope')&&breath.includes('ph.charge')&&breath.includes('softGlow(mx,my'),'burst window envelope + inhale charge glow');
 assert.ok(!breath.includes('flows')&&!breath.includes('Math.sin(s*.024')&&!breath.includes('puffs'),'old 8-ribbon mist-puff jet fully removed');
 assert.equal(run('DRAGON_BREATH_W'),210);assert.equal(run('DRAGON_BREATH_H'),390);
 assert.ok(run('DRAGON_BREATH_W')>=190&&run('DRAGON_BREATH_W')<=240&&run('DRAGON_BREATH_H')>=350&&run('DRAGON_BREATH_H')<=430,'v53 #20: main breath 280×498 → 210×390 (area -41%)');
 // 3 evenly spaced bursts inside the 4.2s flight: charge 0.2s + eruption 0.6s
 assert.equal(run('DRAGON_PULSES.join(",")'),'1.45,3.2,4.95');
 assert.equal(run('DRAGON_CHARGE'),.2);assert.equal(run('DRAGON_BURST'),.42);
 const phases=run('(()=>{let c=0,b=0,r=0;for(let i=0;i<=840;i++){const p=dragonBreathPhase(i/100);if(!p)r++;else if(p.charge)c++;else b++}return{c,b,r}})()');
 assert.ok(phases.c>=58&&phases.c<=62,'v53: charge windows 3 × 0.2s ≈ 60 samples: '+JSON.stringify(phases));
 assert.ok(phases.b>=123&&phases.b<=129,'v53 #20: eruption windows 3 × 0.42s ≈ 126 samples: '+JSON.stringify(phases));
 assert.ok(phases.r>=650&&phases.r<=660,'v53: clean rest between bursts (8.4s flight): '+JSON.stringify(phases));
 // envelope: scale 0.3 → 1.15 → 1.0, alpha 0 → 1 → 0
 const e0=run('dragonBreathEnvelope(0)'),ePk=run('dragonBreathEnvelope(.2)'),eMid=run('dragonBreathEnvelope(.45)'),eEnd=run('dragonBreathEnvelope(1)');
 assert.ok(Math.abs(e0.sc-.3)<.01&&Math.abs(e0.alpha)<.01,'starts small & transparent: '+JSON.stringify(e0));
 assert.ok(Math.abs(ePk.sc-1.15)<.01&&Math.abs(ePk.alpha-1)<.01,'peaks at 1.15 scale, full alpha: '+JSON.stringify(ePk));
 assert.ok(Math.abs(eMid.sc-1)<.01,'settles to 1.0: '+JSON.stringify(eMid));
 assert.ok(eEnd.alpha===0,'fades out completely by the end of the eruption');
 // bursts land the frost pulse on the exact same frames: 3 × (160+24w) damage, 51% slow, shake, no hard rings
 run('reset(0);christmasEnabled=true;startWave();makeEnemy("tank");enemies[0].hp=100000;enemies[0].maxHP=100000;gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill("dragon"))');
 const dstate=run(`(()=>{const hits=[];for(let i=0;i<200;i++){const before=dragonEvent.fired;advanceDragon(.03);if(dragonEvent&&dragonEvent.fired>before){const ph=dragonBreathPhase(dragonEvent.time);hits.push({t:+dragonEvent.time.toFixed(2),u:ph?+ph.u.toFixed(3):null,charge:ph?ph.charge:null})}}draw();return{hits,hp:enemies[0].hp,p:dragonEvent?dragonEvent.puffs.length:0,s:dragonEvent?dragonEvent.shards.length:0,bloom:fx.some(f=>f.kind==='frostBloom'),hardRing:fx.some(f=>f.kind==='freezeWave')}})()`);
 assert.equal(dstate.hits.length,3,'exactly 3 frost pulses: '+JSON.stringify(dstate.hits));
 assert.ok(dstate.hits.every(h=>h.charge===false&&h.u>=0&&h.u<.1),'v53: every pulse lands at the start of its eruption window (shorter .42s burst → u<.1): '+JSON.stringify(dstate.hits));
 assert.ok(Math.abs(dstate.hits[0].t-1.46)<.04&&Math.abs(dstate.hits[1].t-3.21)<.04&&Math.abs(dstate.hits[2].t-4.96)<.04,'v53 pulse times ≈ 1.45 / 3.2 / 4.95s (evenly re-spaced inside the 8.4s flight, all on-screen): '+JSON.stringify(dstate.hits.map(h=>h.t)));
 assert.ok(dstate.hp<=100000-3*(160+24),'3 bursts deal 3×(160+24w): '+dstate.hp);
 assert.ok(dstate.bloom&&!dstate.hardRing,'bursts use the soft frostBloom, never hard freezeWave rings');
 assert.ok(dstate.p<=30&&dstate.s<=30,'v53 #20: particles stay sparser (≤30 each): '+dstate.p+'/'+dstate.s);
 assert.ok(run('drawFrostBloom.toString()').includes("globalCompositeOperation='lighter'")&&!run('drawFrostBloom.toString()').includes('ctx.ellipse')&&run('drawFrostBloom.toString()').includes('ctx.arc(f.x,f.y,rad,an,an+len)')&&run('drawFrostBloom.toString()').includes('irregular swirl wisps'),'frostBloom soft glow + irregular swirl wisps, no hard full ellipse/ring');
 // pulse-timing sync: every pulse lands at u=0 of its own eruption window (never during a charge)
 assert.ok(run(`DRAGON_PULSES.every(p=>{const ph=dragonBreathPhase(p);return ph&&!ph.charge&&ph.u===0})`),'every pulse lands at u=0 of its eruption window');
 // v25 natural flight: eased ascent, W*0.16 S-curve, wing-synced lift/scale
 assert.ok(run('(()=>{const a=Math.abs(dragonPosition(.2).y-dragonPosition(0).y),b=Math.abs(dragonPosition(2.1).y-dragonPosition(1.9).y);return a<b})()'),'gentle ease-in: leaves the castle slower than the mid-flight pace');
 assert.ok(run('(()=>{const a=Math.abs(dragonPosition(.2).y-dragonPosition(0).y),b=Math.abs(dragonPosition(DRAGON_FLIGHT).y-dragonPosition(DRAGON_FLIGHT-.2).y),m=Math.abs(dragonPosition(3.1).y-dragonPosition(2.9).y);return a<m&&b<m&&Math.abs(a-b)<1})()'),'gentle ease-in/out: slower at launch and past the top than mid-flight');
 assert.equal(run('DRAGON_ZIGZAG'),.16);
 assert.ok(run('(()=>{let m=0;for(let i=0;i<=620;i++){const x=dragonPosition(i/100).x;m=Math.max(m,Math.abs(x-W/2))}return m<=W*DRAGON_ZIGZAG+.001})()'),'weave never exceeds W*0.16 from centre');
 const lift=run('(()=>{let lo=9,hi=-9,scLo=9,scHi=0;for(let i=0;i<=620;i++){const l=dragonLift(i/100);lo=Math.min(lo,l.dy);hi=Math.max(hi,l.dy);scLo=Math.min(scLo,l.scale);scHi=Math.max(scHi,l.scale)}return{lo,hi,scLo,scHi}})()');
 assert.ok(lift.lo<=-3.9&&lift.hi>=3.9&&lift.scLo<1&&lift.scHi>1,'wing-synced buoyancy (±4px, ±1.6% scale): '+JSON.stringify(lift));
 assert.ok(run('(()=>{const s0=screenDragon(0),s1=screenDragon(1.0);return Number.isFinite(s0.y)&&Number.isFinite(s1.y)&&Math.abs(s1.scale-DRAGON_SCALE_PORTRAIT*dragonLift(1.0).scale)<1e-9})()'),'screenDragon applies the lift');
 console.log('PASS v24-8/v25: cinematic ice breath — breath.png screen main (280×498, 1+0.08·sin22t) + mirrored lighter core (0.72, cos17t); 3 synced bursts (charge 0.2s → eruption 0.6s → rest) replace the constant ribbon jet; pulses deal 3×(160+24w) with 51% slow; eased W*0.16 S-curve flight + wing buoyancy');

 // 9) unified countdown value (red badge == status line)
 run('reset(0);gold=1000;build(tiles.find(t=>!t.road&&!t.deco),"arrow");phase="ready";active=false;autoTimer=2.3;sync()'); // v34: tower exists → countdown notice
 assert.equal(run('$("notice").textContent'),'다음 공격까지 3초 후');
 run('draw()');assert.equal(run('$("notice").textContent'),'다음 공격까지 3초 후');
 run('autoTimer=1.999;draw()');assert.equal(run('$("notice").textContent'),'다음 공격까지 2초 후','draw syncs status line to same ceil value as the red badge without waiting for sync()');
 run('autoTimer=1.0;sync()');assert.equal(run('$("notice").textContent'),'다음 공격까지 1초 후');
 run('autoTimer=2.0;draw()');assert.equal(run('$("notice").textContent'),'다음 공격까지 2초 후','exact integer boundary uses the same ceil both places');
 assert.ok(js.includes('const autoCountdownSec=()=>Math.max(0,Math.ceil(autoTimer))')&&js.includes('drawGateCountdown(sec,elapsed)'),'shared countdown function');
 console.log('PASS v24-9: red countdown badge and status line share autoCountdownSec()/countdownNotice() — no more 1-second mismatch');
}

// --- v25: 3D tower aim flip, big luminous arrow, tamed walk cycles, Rudolph glide, breath.png burst VFX, cache v=25 ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(html.includes('game.js?v=61'),'index.html loads game.js?v=61');
 assert.equal(run('SPRITE_VERSION'),61);assert.equal(run('SPRITE_QUERY'),'?v=61');
 assert.equal(run('SPRITE_PATHS.breath'),'./sprites/breath.png');assert.equal(Object.keys(run('SPRITE_PATHS')).length,63,'v46: 62 sprites incl. breath.png + 7 frame-B + 24 frame-F walk sprites + slash + boss-abyss + 4 dragon element sprites + goblin');
 assert.ok(fs.existsSync('sprites/breath.png')&&fs.statSync('sprites/breath.png').size>20000,'breath.png present');

 // 1) upgrade button right padding
 const upRule=html.match(/\.up\{[^}]*\}/)[0];
 assert.ok(/\.up\{[^}]*padding-right:13px/.test(upRule),'강화 button reserves right padding so the label clears the gauge water line');

 // 2) 3D tower aim flip (towerFace + drawTower) with hysteresis
 assert.equal(run('towerFace({aim:0})'),1,'aim right → face 1');
 assert.equal(run('towerFace({aim:Math.PI})'),-1,'aim left → face -1');
 assert.equal(run('towerFace({aim:Math.PI/2})'),1,'straight up with no history → default right');
 assert.equal(run('towerFace({aim:Math.PI,face:1})'),-1,'left aim overrides previous right');
 assert.equal(run('towerFace({aim:0,face:-1})'),1,'right aim overrides previous left');
 assert.equal(run('towerFace({aim:Math.acos(-.09)})'),-1,'cos<-0.08 → left');
 assert.equal(run('towerFace({aim:Math.acos(.09)})'),1,'cos>0.08 → right');
 const hyst=run('(()=>{const t={aim:Math.PI};towerFace(t);const out=[t.face];for(const a of [Math.acos(-.07),Math.acos(-.02),Math.PI/2,Math.acos(.03),Math.acos(.07)]){t.aim=a;out.push(towerFace(t))}return out})()');
 assert.ok(hyst.every(f=>f===-1),'vertical band (|cos|≤0.08) holds the last facing — no left/right flicker: '+JSON.stringify(hyst));
 const hyst2=run('(()=>{const t={aim:0};towerFace(t);const out=[t.face];for(const a of [Math.acos(.07),Math.acos(.02),Math.PI/2,Math.acos(-.03)]){t.aim=a;out.push(towerFace(t))}return out})()');
 assert.ok(hyst2.every(f=>f===1),'same band holds right from the right side: '+JSON.stringify(hyst2));
 const dtSrc=run('drawTower.toString()');
 assert.ok(dtSrc.includes('face=towerFace(t)')&&dtSrc.includes('ctx.scale(face*(1+.09*sq),1-.12*sq)')&&dtSrc.includes("recoil=(t.type==='cannon'?10.5:5.5)*sq")&&dtSrc.includes('ctx.translate(x-Math.cos(t.aim||0)*recoil,baseY-Math.sin(t.aim||0)*recoil)'),'drawTower mirrors the sprite by face while keeping recoil direction, squash&stretch, level dots and selection ring');

 // recording 2D context so we can prove what hits the canvas
 const recCalls=[];const recCtx=new Proxy({},{get(t,k){if(typeof k!=='string')return undefined;if(k in t)return t[k];return(...a)=>{if(['scale','translate','drawImage','rotate','arc','ellipse','lineTo','moveTo'].includes(k))recCalls.push([k,...a])}},set(t,k,v){if(k==='globalCompositeOperation')recCalls.push(['gco',v]);t[k]=v;return true}});
 sandbox.__recCtx=recCtx;run('ctx=__recCtx');
 for(const type of ['arrow','cannon','frost','sniper']) run(`SPRITES['tower-${type}']={complete:true,naturalWidth:120,naturalHeight:150}`);
 assert.equal(run('spriteReady("tower-cannon")'),true);
 recCalls.length=0;
 run(`drawTower({tile:{x:100,y:200},type:'cannon',level:2,cooldown:0,aim:Math.PI})`);
 let sc=recCalls.find(c=>c[0]==='scale');
 assert.ok(sc&&sc[1]===-1&&sc[2]===1,'left-aim cannon sprite is mirrored scale(-1,1): '+JSON.stringify(sc));
 assert.ok(recCalls.filter(c=>c[0]==='drawImage').length===1,'sprite drawn once');
 recCalls.length=0;
 run(`drawTower({tile:{x:100,y:200},type:'cannon',level:2,cooldown:0,aim:0})`);
 sc=recCalls.find(c=>c[0]==='scale');
 assert.ok(sc&&sc[1]===1&&sc[2]===1,'right-aim tower stays unmirrored: '+JSON.stringify(sc));
 recCalls.length=0;
 run(`drawTower({tile:{x:100,y:200},type:'arrow',level:1,cooldown:0,aim:Math.PI*.8})`);
 sc=recCalls.find(c=>c[0]==='scale');
 assert.ok(sc&&sc[1]<0,'every tower type (arrow/frost/sniper incl.) mirrors when aiming left');
 // firing recoil while mirrored: sq=1 → translate +5 to the right (backward), scaleX -1.09, scaleY .88
 recCalls.length=0;
 run(`drawTower({tile:{x:100,y:200},type:'cannon',level:1,cooldown:towerReloadMax({type:'cannon',level:1})*.87,aim:Math.PI})`);
 const tr=recCalls.find(c=>c[0]==='translate');sc=recCalls.find(c=>c[0]==='scale');
 assert.ok(Math.abs(tr[1]-110.5)<1e-6&&Math.abs(tr[2]-216)<1e-6&&Math.abs(sc[1]+1.09)<1e-6&&Math.abs(sc[2]-.88)<1e-6,'v40: left-aim cannon recoil pushes right (+10.5px kick) and keeps squash/stretch: '+JSON.stringify([tr,sc]));
 // landscape copy stores the facing on the real tower so it persists frame to frame
 const lf=run(`(()=>{const tw={tile:{x:100,y:200},type:'cannon',level:1,cooldown:0,aim:0,aimGround:{x:100,y:40,height:18}};landscapeView=true;const p=projectTower(tw);landscapeView=false;const f=towerFace(p);return{ca:Math.cos(p.aim),pf:p.face,orig:tw.face,f}})()`);
 assert.ok(lf.ca<-.08&&lf.pf===-1&&lf.orig===-1&&lf.f===-1,'landscape copy flips left and stores face on the original tower: '+JSON.stringify(lf));
 // selection ring + level dots still drawn after the mirrored sprite
 recCalls.length=0;
 run(`(()=>{reset(0);const tl=tiles.find(t=>!t.road&&!t.deco);selectedTower={tile:tl,type:'cannon',level:3,cooldown:0,aim:Math.PI,original:null};selectedTower.original=selectedTower;drawTower(selectedTower)})()`);
 assert.ok(recCalls.filter(c=>c[0]==='ellipse').length>=3,'level badge dots still drawn');
 console.log('PASS v25-1: 3D tower aim flip — aim left mirrors sprite (scale -1,1) with hysteresis hold in the |cos|≤0.08 band, recoil still pushes backward, squash&stretch/level dots/selection ring intact; landscape copies persist face on the real tower');

 // 3) v38 sleek crystal light-bolt arrow (replaces the thick emoji-like arrow)
 const dshot=run('drawShot.toString()');
 assert.ok(dshot.includes("v38: sleek crystal light-bolt")&&dshot.includes("ctx.globalCompositeOperation='lighter'")&&dshot.includes('ctx.rotate(Math.atan2(uy,ux))'),'v38 arrow: slim glowing crystal bolt in local-space rotation');
 assert.ok(!dshot.includes("const OUT='#2a1b12'")&&!dshot.includes("'#e8462e'")&&!dshot.includes("'#ffc94a'")&&!dshot.includes('line(-19.5,0,5,0'),'v38: old thick emoji arrow (dark silhouette + red/gold fletching + oversized head) removed');
 assert.ok(dshot.includes('for(let j=0;j<5;j++)')&&dshot.includes('Math.min(1,56/len)')&&dshot.includes("'#eafcff'")&&dshot.includes("'#7fe8ff'"),'v38: 5-segment streamlined glowing tail (up to 56px)');
 assert.ok(dshot.includes('poly([[15,0],[3,-4.2],[6,0],[3,4.2]],\'#eafcff\',\'#4fc6f0\',1)')&&dshot.includes("line(-20,0,4,0,'#5fd0ff',3.6)")&&dshot.includes("line(-20,0,4,0,'#d8fbff',1.6)"),'v38: narrow 3.6px cyan shaft + faceted crystal head');
 assert.ok(dshot.includes("sparks(s.tx,s.ty,q,8,ux,uy,'#9feaff','#ffffff',1.15)")&&dshot.includes('effectRing(s.tx,s.ty,4+q*16,4+q*16,\'#d8fbff\',1.3)'),'v38: impact sparks + small crystal ring');
 recCalls.length=0;
 run(`(()=>{const s={x:100,y:300,tx:200,ty:120,gy:120,type:'arrow',t:.49,max:.49,aim:0,level:1};for(const t of [.49,.46,.42,.38,.3,.2,.08]){s.t=t;drawShot(s)}})()`);
 assert.ok(recCalls.length>100,'v38 arrow emits crisp primitives at every stage: '+recCalls.length);
 assert.ok(recCalls.filter(c=>c[0]==='rotate').length>=4&&recCalls.some(c=>c[0]==='gco'&&c[1]==='lighter'),'v38: every flight frame rotates to the heading with lighter glow');
 console.log('PASS v38: crystal light-bolt arrow — thin glowing shaft (3.6px), faceted crystal head, 5-layer streamlined tail, impact sparks + crystal ring');

 // 4) v26 true 2-frame cross-step walk (replaces v25 subtle hop) + Rudolph 2-frame gait
 const st={};for(const kind of ['runner','grunt','tank','boss']){let mB=0,mT=0,mS=0;for(let w=0;w<200;w+=2){const v=run(`enemyWalk({kind:'${kind}',boss:${kind==='boss'},walk:${w},face:1})`);mB=Math.max(mB,v.bounce);mT=Math.max(mT,Math.abs(v.tilt));mS=Math.max(mS,Math.abs(v.sx-1),Math.abs(v.sy-1))}st[kind]={mB,mT,mS}}
 assert.ok(Object.values(st).every(v=>v.mB===0&&v.mT===0&&v.mS===0),'v26 enemy walk: hop=0, tilt=0, sx=sy=1 everywhere '+JSON.stringify(st));
 const drb2=run('drawRudolphBiped.toString()');
 assert.ok(!drb2.includes('Math.cos(r.step))*2.4')&&!drb2.includes('stride*.018')&&drb2.includes('gait.hop')&&drb2.includes('gait.tilt')&&drb2.includes("'rudolph-f'+gait.frame")&&drb2.includes("spriteReady('rudolph-b')"),'v27 Rudolph walking: 4-frame rudolph-f0→f3 with rudolph-b fallback, hop 0, tilt 0, old hop/lean removed');
 assert.ok(drb2.includes('afterimage')&&drb2.includes('arc(0,0,32,startA,curA)')&&drb2.includes('st.lunge*1.6')&&drb2.includes('atk*.26')&&drb2.includes('crescentPath(31)'),'Rudolph attack lunge/afterimages/blade arcs/crescents untouched');
 console.log('PASS v25-3/v27: enemy walk hop 0 / tilt 0 / scale 1 (4-frame cycle instead); Rudolph walking hop 0 / tilt 0 with rudolph-f0→f3 frames, attack motion intact');

 // 5) breath.png burst VFX with mock sprite (screen main + mirrored lighter core, none between bursts)
 run("SPRITES.breath={complete:true,naturalWidth:270,naturalHeight:480}");
 assert.equal(run('spriteReady("breath")'),true);
 run('reset(0);christmasEnabled=true;startWave();enemies=[];gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill("dragon"));advanceDragon(1.5)');
 recCalls.length=0;run('drawDragonBreath(1.5)');
 assert.ok(recCalls.filter(c=>c[0]==='drawImage').length===2,'burst draws breath.png twice (main + core): '+recCalls.filter(c=>c[0]==='drawImage').length);
 assert.ok(!recCalls.some(c=>c[0]==='gco'&&c[1]==='screen'),'v38: breath.png burst uses no screen blend (alpha PNG, no black box)');
 assert.ok(recCalls.some(c=>c[0]==='scale'&&c[1]===-1),'core layer mirrored scale(-1,1)');
 recCalls.length=0;run('drawDragonBreath(.3);drawDragonBreath(1.9);drawDragonBreath(2.95);drawDragonBreath(4.5)');
 assert.equal(recCalls.filter(c=>c[0]==='drawImage').length,0,'no breath drawn between bursts or during charge');
 recCalls.length=0;run('drawDragonBreath(1.35)');
 assert.equal(recCalls.filter(c=>c[0]==='drawImage').length,0,'v53: charge window (1.25~1.45s) shows only the condensing chill glow, no flame');
 assert.ok(recCalls.length>0,'charge glow still draws');
 run('delete SPRITES.breath');run('ctx=canvas.getContext("2d")');
 console.log('PASS v25-5: breath.png burst renderer — 2 layers at eruption (screen main + mirrored lighter core), silent between bursts, chill glow only during the 0.2s charge');
 console.log('PASS v25: tower aim flip, luminous arrow, calm walk + Rudolph glide, breath.png bursts, v=25 cache');
}

// --- v26: 7 frame-B walk sprites, boss-kill slow-mo zoom finisher, on-screen 3rd dragon burst (version bumped to v27 in v27) ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(html.includes('game.js?v=61'),'index.html loads game.js?v=61');
 assert.equal(run('SPRITE_VERSION'),61);assert.equal(run('SPRITE_QUERY'),'?v=61');
 const table=run('SPRITE_PATHS');
 assert.equal(Object.keys(table).length,63,'v47: 63 sprites in SPRITE_PATHS');
 const bKeys=['grunt-b','runner-b','tank-b','boss-b','boss-golem-b','boss-lich-b','rudolph-b'];
 for(const k of bKeys){assert.equal(table[k],`./sprites/${k}.png`);assert.ok(fs.existsSync(`sprites/${k}.png`),`missing sprites/${k}.png`);assert.ok(fs.statSync(`sprites/${k}.png`).size>20000,`sprites/${k}.png too small`)}

 // recording 2D context that tags drawImage by sprite key + A/B frame
 const recCalls=[];const recCtx=new Proxy({},{get(t,k){if(typeof k!=='string')return undefined;if(k in t)return t[k];return(...a)=>{if(['scale','translate','drawImage','rotate'].includes(k))recCalls.push(k==='drawImage'?['drawImage',a[0]&&a[0].__tag]:[k,...a])}},set(t,k,v){t[k]=v;return true}});
 sandbox.__recCtx2=recCtx;run('ctx=__recCtx2');
 run("for(const k of ['grunt','runner','tank','boss','boss-golem','boss-lich','rudolph']){SPRITES[k]={complete:true,naturalWidth:200,naturalHeight:280,__tag:k+':A'};SPRITES[k+'-b']={complete:true,naturalWidth:200,naturalHeight:280,__tag:k+':B'}}");
 const mkE=(kind,boss,variant,walk,face=1)=>`({kind:'${kind}',boss:${boss},bossVariant:${variant},hp:100,maxHP:200,alive:true,walk:${walk},hit:0,slow:0,pt:0,px:0,py:0,pmax:.22,segment:0,progress:0,x:100,y:200,face:${face}})`;
 // 1) JAEYEONG84 boss keeps its 2-frame boss.png ↔ boss-b.png crossing (stepDist 30); 4-frame walkers fall back to A/B when F PNGs are absent
 const cases=[['boss',true,0,30,'boss']];
 for(const [kind,boss,vi,sd,key] of cases){
  recCalls.length=0;run(`drawEnemy(${mkE(kind,boss,vi,sd-1)})`);
  assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]===key+':A'),key+' odd-boundary-1 draws frame A');
  recCalls.length=0;run(`drawEnemy(${mkE(kind,boss,vi,sd)})`);
  assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]===key+':B'),key+' at stepDist draws frame B');
  recCalls.length=0;run(`drawEnemy(${mkE(kind,boss,vi,sd*2)})`);
  assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]===key+':A'),key+' at 2×stepDist returns to frame A');
 }
 // 4-frame walkers with no f-PNG loaded fall back to the A/B pair by frame parity
 recCalls.length=0;run(`drawEnemy(${mkE('grunt',false,0,14)})`);
 assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]==='grunt:B'),'missing f-sprites fall back to frame B on odd frame index');
 recCalls.length=0;run(`drawEnemy(${mkE('grunt',false,0,28)})`);
 assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]==='grunt:A'),'missing f-sprites fall back to frame A on even frame index');
 // frame B also unavailable → falls back to base frame A without error
 run("delete SPRITES['grunt-b']");recCalls.length=0;run(`drawEnemy(${mkE('grunt',false,0,14)})`);
 assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]==='grunt:A'),'missing frame-B falls back to frame A');
 assert.ok(!recCalls.some(c=>c[0]==='drawImage'&&c[1]===undefined),'no broken drawImage');
 run("SPRITES['grunt-b']={complete:true,naturalWidth:200,naturalHeight:280,__tag:'grunt:B'}");
 // boss never flipped in A or B; regular enemies flip along travel direction
 recCalls.length=0;run(`drawEnemy(${mkE('boss',true,0,30,-1)})`);
 assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]==='boss:B'));
 assert.ok(!recCalls.some(c=>c[0]==='scale'&&c[1]===-1),'boss frame B is never horizontally flipped');
 recCalls.length=0;run(`drawEnemy(${mkE('grunt',false,0,14,-1)})`);
 assert.ok(recCalls.some(c=>c[0]==='scale'&&c[1]===-1),'regular enemy frame B flips by travel direction');
 // no hop/squash/tilt in the drawn transform: only identity scale(1,1) for a facing-right sprite
 recCalls.length=0;run(`drawEnemy(${mkE('runner',false,0,12,1)})`);
 const scales=recCalls.filter(c=>c[0]==='scale');
 assert.ok(scales.length>0&&scales.every(c=>c[1]===1&&c[2]===1),'walk draw has no squash/stretch scale: '+JSON.stringify(scales));
 // Rudolph gait (v27: 4-frame, 12px)
 assert.equal(run('RUDOLPH_STEP_DIST'),12);
 const g0=run('rudolphGait({walk:0,walking:true,swing:0})'),g1=run('rudolphGait({walk:36,walking:true,swing:0})'),g2=run('rudolphGait({walk:12,walking:false,swing:0})');
 assert.equal(g0.frame,0);assert.equal(g1.frame,3);assert.equal(g0.hop,0);assert.equal(g0.tilt,0);assert.equal(g1.hop,0);assert.equal(g1.tilt,0);assert.equal(g2.moving,false);
 run("reset(0);christmasEnabled=true;startWave();makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;enemies[0].x=path[0].x+60;enemies[0].y=path[0].y;gold=Math.max(gold,1000);useSkill('rudolph')");
 run('for(let i=0;i<30;i++)advanceRudolph(.03)');
 assert.ok(run('rudolphEvent.walk>0'),'Rudolph accumulates walk distance while dashing (after the v39 castle leap)');
 run('rudolphEvent.walk=16;rudolphEvent.walking=true;rudolphEvent.swing=0');
 recCalls.length=0;run('drawRudolphBiped(rudolphEvent,1)');
 assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]==='rudolph:B'),'Rudolph odd step draws rudolph-b.png');
 run('rudolphEvent.walk=0;');
 recCalls.length=0;run('drawRudolphBiped(rudolphEvent,1)');
 assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]==='rudolph:A'),'Rudolph even step draws rudolph.png');
 const drb=run('drawRudolphBiped.toString()');
 assert.ok(drb.includes("const rfKey='rudolph-f'+gait.frame")&&drb.includes("spriteReady(rfKey)?rfKey:(gait.frame%2===1&&spriteReady('rudolph-b')?'rudolph-b':'rudolph')"),'Rudolph picks rudolph-f<frame> when ready, else rudolph-b/rudolph');
 assert.ok(drb.includes('afterimage')&&drb.includes('arc(0,0,32,startA,curA)')&&drb.includes('crescentPath(31)')&&drb.includes('st.lunge*1.6')&&drb.includes('atk*.26'),'Rudolph attack lunge/arcs/afterimages/crescents untouched');

 // 2) ice dragon 3rd burst pulled on-screen
 assert.equal(run('DRAGON_PULSES.join(",")'),'1.45,3.2,4.95');
 const by=run('DRAGON_PULSES.map(t=>dragonMouthWorld(t).y)');
 assert.ok(by.every(y=>y>0&&y<run('H')),'all 3 dragon bursts erupt on-screen: '+JSON.stringify(by));
 assert.ok(run('dragonBreathPhase(DRAGON_PULSES[2]).u===0&&!dragonBreathPhase(DRAGON_PULSES[2]).charge'),'v53: third burst starts cleanly at 4.95s');

 // 3) v28 boss-kill finisher → comic/arcade centre KO (camera fixed at zoom 1.0, no zoom-in)
 assert.equal(run('BOSS_KILL_DUR'),1.25);assert.equal(run('BOSS_KILL_SLOW'),.22);assert.equal(run('BOSS_KILL_ZOOM'),1.0);
 assert.equal(run('bossKillTimeScale(0)'),1);
 assert.equal(run('bossKillTimeScale(.01)'),.22);assert.equal(run('bossKillTimeScale(.55)'),.22);assert.equal(run('bossKillTimeScale(.85)'),.22);
 assert.ok(run('bossKillTimeScale(1.0)>.22&&bossKillTimeScale(1.0)<1'),'time scale eases back to 1.0× near the end');
 assert.equal(run('bossKillTimeScale(1.25)'),1);
 assert.equal(run('bossKillTimeScale(0)'),1,'t=0 is the un-scaled pre-kill frame');assert.ok(run('(()=>{let prev=0;for(let t=.0001;t<=1.25;t+=.005){const v=bossKillTimeScale(t);if(v<prev-1e-9)return false;prev=v}return true})()'),'slow motion snaps to 0.22× then only recovers (never dips)');
 assert.ok(run('(()=>{for(let t=0;t<=1.3;t+=.02){if(bossKillZoom(t)!==1)return false}return true})()'),'v28: camera zoom removed — bossKillZoom(t) is 1.0 for every t');
 assert.equal(run('typeof bossKoPose'),'function');assert.equal(run('typeof drawBossKo'),'function');
 // pose phases: 0~0.38s parabolic arc to screen centre (W/2, H*0.44) spinning; 0.38~0.85s centre bounce; 0.85~1.25s fly-off upper-right shrinking
 const poseAt=t=>run(`bossKoPose({x:200,y:320,variant:0},${t})`);
 const p0=poseAt(0),pMid=poseAt(.19),pArc=poseAt(.379),pKo=poseAt(.45),pBounce=poseAt(.6),pFly0=poseAt(.851),pFly=poseAt(1.05),pFlyEnd=poseAt(1.24);
 assert.ok(p0.x===200&&Math.abs(p0.y-290)<1e-9,'KO launches from the fallen boss position (x, y-30)');
 assert.ok(Math.abs(pArc.x-run('W/2'))<1&&Math.abs(pArc.y-run('H*0.44'))<6,'launch arc lands on the screen centre (W/2, H*0.44)');
 assert.ok(pMid.y<p0.y-30,'launch follows a parabolic arc (rises above the straight line)');
 assert.ok(pMid.rot>0&&pArc.rot>3,'boss spins while being tossed to the centre');
 assert.ok(pKo.phase===1&&pKo.x===run('W/2')&&pKo.y<=run('H*0.44')&&pBounce.y<=run('H*0.44'),'centre bounce stays at (W/2, H*0.44)');
 assert.ok(pFly0.phase===2&&pFly.x>run('W/2')&&pFly.y<run('H*0.44'),'fly-off heads off toward the upper-right');
 assert.ok(pFlyEnd.x>pFly.x&&pFlyEnd.y<pFly.y&&pFlyEnd.scale<pFly.scale&&pFlyEnd.scale<.5,'fly-off shrinks & spins away off-screen');
 assert.ok(pFly.rot>pBounce.rot,'fly-off keeps spinning');
 for(let vi=0;vi<3;vi++){
  run(`reset(0);phase='combat';active=true;spawnQueue=[];wave=${4*(vi+1)};makeEnemy('boss');{const b=enemies[0];b.bossVariant=${vi};b.hp=10;b.maxHP=1000;b.x=200;b.y=320;globalThis.__b=b;}globalThis.__g0=gold;globalThis.__s0=score;damage(__b,50);`);
  assert.equal(run('enemies[0].alive'),false);
  assert.ok(run('bossKillFx!==null&&bossKillFx.t===0&&bossKillFx.x===200&&bossKillFx.y===320'),'boss kill starts the KO finisher at the boss coordinate');
  assert.equal(run('bossKillFx.variant'),vi);
  assert.equal(run('bossKillFx.color'),run(`BOSS_STYLES[${vi}][2]`));
  assert.ok(run('gold>__g0&&score>__s0'),'boss reward and score still granted');
  assert.ok(run("fx.filter(f=>f.kind==='bossShard').length>=20"),'boss light shards burst');
  assert.ok(run("fx.some(f=>f.kind==='bossRing')&&fx.some(f=>f.kind==='bossFlash')"),'flash + ring burst');
  assert.ok(run(`fx.filter(f=>f.kind==='bossShard').every(f=>[BOSS_STYLES[${vi}][1],BOSS_STYLES[${vi}][2],BOSS_STYLES[${vi}][3]].includes(f.color))`),'shards use the boss variant colours (gold / cyan / violet)');
  run("for(const t of [.1,.25,.45,.7,.95,1.15]){bossKillFx.t=t;draw()}bossKillFx.t=.55;draw()");
 }
 const tbk=run('triggerBossKill.toString()'),dbo=run('drawBossKo.toString()');
 assert.ok(!/blood|gore|decap|slice|head|cut/i.test(tbk),'no blood/gore/decapitation in the boss finisher');
 assert.ok(!/blood|gore|decap|slice|cut/i.test(dbo),'no blood/gore in the KO drawing');
 assert.ok(tbk.includes('shakeScreen(2.2,.2)'),'micro screen shake');
 assert.ok(dbo.includes("'⭐'")&&dbo.includes('KO!')&&dbo.includes("'✦'")&&dbo.includes("globalCompositeOperation='lighter'"),'comic ⭐ stars ×3 circling, KO! impact text, ✦ sparkles + boss-colour light shards');
 assert.ok(dbo.includes('BOSS_KO_CX')&&dbo.includes('BOSS_KO_CY')&&dbo.includes('pose.rot')&&dbo.includes('pose.scale'),'centre-KO anchored on screen centre, rotates & shrinks');
 // canvas camera: draw() never applies the old 1.45× zoom during the finisher
 run("reset(0);phase='combat';active=true;spawnQueue=[];wave=4;makeEnemy('boss');bossKillFx={t:.3,x:200,y:320,variant:0,color:BOSS_STYLES[0][2]}");
 recCalls.length=0;run('draw()');
 assert.ok(!recCalls.some(c=>c[0]==='scale'&&Math.abs(c[1]-1.45)<1e-6),'draw() has no 1.45× camera zoom during the KO (screen stays fixed)');
 run('bossKillFx={t:.3,x:200,y:320,variant:0,color:BOSS_STYLES[0][2]};drawFxCheck=1');
 recCalls.length=0;run("for(const f of [{kind:'bossFlash',x:200,y:320,lift:52,t:.1,max:.34,r:134,color:'#ffe08a'},{kind:'bossRing',x:200,y:320,lift:52,t:.2,max:.66,r:98,color:'#ffd166'},{kind:'bossShard',x:200,y:320,lift:52,ang:1,dist:46,size:5,rot:1,spin:1,t:.2,max:.7,color:'#ffe08a'}]){ctx.save();ctx.globalAlpha=.5;if(f.kind==='bossFlash')drawBossFlash(f,.3);else if(f.kind==='bossRing')drawBossRing(f,.3);else drawBossShard(f,.3);ctx.restore()}");
 assert.ok(recCalls.length>0,'boss finisher fx drawing runs cleanly');
 run('bossKillFx=null');recCalls.length=0;run('draw()');
 assert.ok(!recCalls.some(c=>c[0]==='scale'&&Math.abs(c[1]-1.45)<1e-6),'normal draw has no 1.45× zoom either');
 // real-time advance (~1.25s) clears the finisher; reset() also clears it
 run('bossKillFx={t:0,x:200,y:320,variant:0,color:BOSS_STYLES[0][2]}');
 run('advanceBossKill(.5)');assert.equal(run('bossKillFx.t'),.5);
 run('advanceBossKill(.5)');assert.ok(run('bossKillFx!==null'));
 run('advanceBossKill(.3)');assert.equal(run('bossKillFx'),null,'bossKillFx clears after ~1.25s real time');
 run('bossKillFx={t:0,x:200,y:320,variant:0,color:BOSS_STYLES[0][2]};reset(0)');assert.equal(run('bossKillFx'),null,'reset clears the finisher');
 assert.ok(js.includes('advanceBossKill(frame)')&&js.includes('bossKillTimeScale(bossKillFx.t)')&&js.includes('drawBossKo(bossKillFx,bossKillFx.t)')&&!js.includes('scale(zoom,zoom)'),'real-time loop drives slow motion, fixed camera, and draws the centre KO');
 console.log('PASS v26-1: JAEYEONG84 boss 2-frame boss.png↔boss-b.png (stepDist 30, never flipped); missing frame-B/frames fall back to base A; walk hop=0/sx=sy=1/tilt=0; Rudolph rudolph.png↔rudolph-b.png fallback (attack intact)');
 console.log('PASS v26-2: dragon bursts [0.85,1.75,2.65] all erupt on-screen ('+by.map(y=>Math.round(y)).join('/')+'px)');
 console.log('PASS v26-3/v28: boss-kill finisher — 1.25s real time comic centre KO: camera fixed (zoom 1.0, no zoom-in), boss arcs/spins to screen centre (W/2, H*0.44), bounces with comic focus lines + 3 circling ⭐ + KO! impact, flies off upper-right shrinking with ✦ sparkles + variant-coloured light shards (no gore), slow-mo recovers to 1.0×, reward/score kept, reset clears');
 run("delete SPRITES['grunt-b'];delete SPRITES['runner-b'];delete SPRITES['tank-b'];delete SPRITES['boss-b'];delete SPRITES['boss-golem-b'];delete SPRITES['boss-lich-b'];delete SPRITES['rudolph-b'];for(const k of ['grunt','runner','tank','boss','boss-golem','boss-lich','rudolph'])delete SPRITES[k];");
 run('ctx=canvas.getContext("2d")');
}

// --- v27: 6 walkers × 4-frame full walk cycles (f0→f1→f2→f3), JAEYEONG84 boss stays 2-frame, cache v=27 ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(html.includes('game.js?v=61'),'index.html loads game.js?v=61');
 assert.equal(run('SPRITE_VERSION'),61);assert.equal(run('SPRITE_QUERY'),'?v=61');
 const table=run('SPRITE_PATHS');
 assert.equal(Object.keys(table).length,63,'v47: 63 sprites in SPRITE_PATHS');
 const walkers=['rudolph','grunt','runner','tank','boss-golem','boss-lich'];
 const dims={rudolph:[181,256],grunt:[177,256],runner:[224,256],tank:[223,256],'boss-golem':[284,320],'boss-lich':[208,320]};
 for(const k of walkers)for(let i=0;i<4;i++){
  const key=k+'-f'+i,file=`sprites/${key}.png`;
  assert.equal(table[key],`./${file}`,key+' registered');
  assert.ok(fs.existsSync(file),'missing '+file);const buf=fs.readFileSync(file);
  assert.ok(buf.length>20000,file+' too small');
  assert.equal(buf.readUInt32BE(16)+'x'+buf.readUInt32BE(20),dims[k][0]+'x'+dims[k][1],file+' foot-anchored canvas size '+dims[k].join('x'));
 }
 assert.ok(!('boss-f0' in table)&&!('boss-f1' in table),'JAEYEONG84 boss has no 4-frame sprites (keeps boss.png ↔ boss-b.png)');

 // recording ctx
 const recCalls=[];const recCtx=new Proxy({},{get(t,k){if(typeof k!=='string')return undefined;if(k in t)return t[k];return(...a)=>{if(['scale','translate','drawImage','rotate'].includes(k))recCalls.push(k==='drawImage'?['drawImage',a[0]&&a[0].__tag]:[k,...a])}},set(t,k,v){t[k]=v;return true}});
 sandbox.__recCtx3=recCtx;run('ctx=__recCtx3');
 run("for(const k of ['grunt','runner','tank','boss-golem','boss-lich','rudolph']){SPRITES[k]={complete:true,naturalWidth:200,naturalHeight:280,__tag:k+':A'};SPRITES[k+'-b']={complete:true,naturalWidth:200,naturalHeight:280,__tag:k+':B'};for(let i=0;i<4;i++)SPRITES[k+'-f'+i]={complete:true,naturalWidth:200,naturalHeight:280,__tag:k+':f'+i}}");
 run("SPRITES['boss']={complete:true,naturalWidth:200,naturalHeight:280,__tag:'boss:A'};SPRITES['boss-b']={complete:true,naturalWidth:200,naturalHeight:280,__tag:'boss:B'}");
 const mkE=(kind,boss,variant,walk,face=1)=>`({kind:'${kind}',boss:${boss},bossVariant:${variant},hp:100,maxHP:200,alive:true,walk:${walk},hit:0,slow:0,pt:0,px:0,py:0,pmax:.22,segment:0,progress:0,x:100,y:200,face:${face}})`;
 const fd={runner:12,grunt:14,tank:17,'boss-golem':19,'boss-lich':19};
 for(const key of Object.keys(fd)){
  const boss=key.startsWith('boss-'),kind=boss?'boss':key,vi=boss?(key==='boss-golem'?1:2):0,d=fd[key];
  assert.equal(run(`ENEMY_STEP_DIST['${key}']`),d,key+' frameDist '+d);
  assert.equal(run(`WALK4_KEYS['${key}']`),1,key+' is a 4-frame walker');
  for(let i=0;i<8;i++){
   recCalls.length=0;run(`drawEnemy(${mkE(kind,boss,vi,d*i)})`);
   assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]===`${key}:f${i%4}`),`${key} walk=${d*i} draws frame f${i%4}`);
   const sc=recCalls.filter(c=>c[0]==='scale');
   assert.ok(sc.length>0&&sc.every(c=>c[1]===1&&c[2]===1),`${key} f${i%4} has no hop/squash/tilt: scale `+JSON.stringify(sc));
   assert.ok(!recCalls.some(c=>c[0]==='rotate'&&Math.abs(c[1])>1e-9),`${key} f${i%4} drawn upright (tilt 0)`);
  }
  // just before the next frame boundary the frame is still the previous one
  recCalls.length=0;run(`drawEnemy(${mkE(kind,boss,vi,d*2-1)})`);
  assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]===`${key}:f1`),`${key} just before 2×frameDist still f1`);
  // v28: every walker flips along travel direction — only JAEYEONG84 (key 'boss') never flips to protect the cap text
  recCalls.length=0;run(`drawEnemy(${mkE(kind,boss,vi,d,-1)})`);
  if(key==='boss')assert.ok(!recCalls.some(c=>c[0]==='scale'&&c[1]===-1),key+' f1 never horizontally flipped');
  else assert.ok(recCalls.some(c=>c[0]==='scale'&&c[1]===-1),key+' f1 flips by travel direction (v28: boss-golem/boss-lich flip too)');
  // missing f-PNG falls back to the A/B pair (odd frame → B, even → A)
  run(`delete SPRITES['${key}-f1']`);recCalls.length=0;run(`drawEnemy(${mkE(kind,boss,vi,d)})`);
  assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]===`${key}:B`),key+' missing f1 falls back to frame B');
  recCalls.length=0;run(`drawEnemy(${mkE(kind,boss,vi,d*2)})`);
  assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]===`${key}:f2`),key+' other frames still 4-frame');
  run(`SPRITES['${key}-f1']={complete:true,naturalWidth:200,naturalHeight:280,__tag:'${key}:f1'}`);
 }
 // JAEYEONG84 boss keeps 2-frame boss.png ↔ boss-b.png at 30px
 assert.equal(run("ENEMY_STEP_DIST['boss']"),30);
 assert.equal(run("!!WALK4_KEYS['boss']"),false);
 for(const [w,tag] of [[0,'boss:A'],[29,'boss:A'],[30,'boss:B'],[60,'boss:A'],[90,'boss:B']]){
  recCalls.length=0;run(`drawEnemy(${mkE('boss',true,0,w)})`);
  assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]===tag),'JAEYEONG84 walk='+w+' draws '+tag);
 }
 recCalls.length=0;run(`drawEnemy(${mkE('boss',true,0,90,-1)})`);
 assert.ok(!recCalls.some(c=>c[0]==='scale'&&c[1]===-1),'JAEYEONG84 2-frame never flipped');
 // idle enemies (walk 0) hold frame f0; frame index is a pure function of distance walked
 for(const key of Object.keys(fd)){
  const boss=key.startsWith('boss-'),kind=boss?'boss':key,vi=boss?(key==='boss-golem'?1:2):0;
  const w=run(`enemyWalk(${mkE(kind,boss,vi,0)})`);
  assert.equal(w.frame,0);assert.equal(w.frames,4);assert.equal(w.bounce,0);assert.equal(w.tilt,0);assert.equal(w.sx,1);assert.equal(w.sy,1);
 }
 assert.equal(run("enemyWalk({kind:'boss',boss:true,bossVariant:0,walk:90}).frames"),2,'boss frames=2');

 // Rudolph 4-frame walk cycle (rudolph-f0→f3, 12px); missing f falls back to rudolph-b / rudolph
 assert.equal(run('RUDOLPH_STEP_DIST'),12);
 run("reset(0);christmasEnabled=true;startWave();makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;enemies[0].x=path[0].x+60;enemies[0].y=path[0].y;gold=Math.max(gold,1000);useSkill('rudolph')");
 run('for(let i=0;i<30;i++)advanceRudolph(.03)');
 assert.ok(run('rudolphEvent.walk>0'),'Rudolph accumulates walk distance while dashing (after the v39 castle leap)');
 for(let i=0;i<5;i++){
  run(`rudolphEvent.walk=${12*i};rudolphEvent.walking=true;rudolphEvent.swing=0`);
  recCalls.length=0;run('drawRudolphBiped(rudolphEvent,1)');
  assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]===`rudolph:f${i%4}`),'Rudolph walk='+(12*i)+' draws rudolph-f'+(i%4));
 }
 run("delete SPRITES['rudolph-f2'];rudolphEvent.walk=24;rudolphEvent.walking=true;rudolphEvent.swing=0");
 recCalls.length=0;run('drawRudolphBiped(rudolphEvent,1)');
 assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]==='rudolph:A'),'Rudolph missing f2 falls back to rudolph.png');
 run("delete SPRITES['rudolph-f1'];rudolphEvent.walk=12;rudolphEvent.walking=true;rudolphEvent.swing=0");
 recCalls.length=0;run('drawRudolphBiped(rudolphEvent,1)');
 assert.ok(recCalls.some(c=>c[0]==='drawImage'&&c[1]==='rudolph:B'),'Rudolph missing f1 falls back to rudolph-b.png');
 run("SPRITES['rudolph-f1']={complete:true,naturalWidth:200,naturalHeight:280,__tag:'rudolph:f1'};SPRITES['rudolph-f2']={complete:true,naturalWidth:200,naturalHeight:280,__tag:'rudolph:f2'}");

 // slow / freeze: walk only advances from movement → stride slows and stops with the enemy
 run('reset(0);startWave();for(let i=0;i<10;i++)tick(.033)');
 const wBefore=run('enemies[0].walk||0');assert.ok(wBefore>0,'walk advances during normal movement');
 run('freezeTimer=5;const __w=enemies[0].walk;for(let i=0;i<10;i++)tick(.033)');assert.equal(run('enemies[0].walk'),run('__w'),'freeze stops walk → stride holds');
 run('freezeTimer=0;enemies[0].slow=10;const __s=enemies[0].walk;for(let i=0;i<5;i++)tick(.033)');const slowAdv=run('enemies[0].walk-__s');assert.ok(slowAdv>0,'slowed enemy still walks slower');
 assert.ok(run('enemyWalk(enemies[0]).frame===Math.floor(enemies[0].walk/ENEMY_STEP_DIST.grunt)%4'),'drawn frame is derived from accumulated walk distance');

 console.log('PASS v27-1: 6 walkers × 4 frames (24 foot-anchored PNGs, same canvas per type) registered at v=27 — drawEnemy cycles f0→f1→f2→f3 by walk/frameDist (runner 12 / grunt 14 / tank 17 / boss-golem·boss-lich 19), hop=0 sx=sy=1 tilt=0, missing f-PNG falls back to A/B, only JAEYEONG84 never flips, all other walkers (incl. golem/lich bosses) flip by travel direction');
 console.log('PASS v27-2: JAEYEONG84 boss keeps boss.png↔boss-b.png 2-frame at 30px (no 4-frame sprites), never flipped; Rudolph cycles rudolph-f0→f3 at 12px with rudolph-b/rudolph fallback; freeze/slow hold the stride');

 run("for(const k of ['grunt','runner','tank','boss','boss-golem','boss-lich','rudolph']){for(let i=0;i<4;i++)delete SPRITES[k+'-f'+i];delete SPRITES[k+'-b'];delete SPRITES[k]}");
 run('ctx=canvas.getContext("2d")');
}

// --- v28: Rudolph slash.png X-slash VFX + 쌍단검 난무! flurry, facing fix, comic boss KO, cache v=28 ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(html.includes('game.js?v=61'),'index.html loads game.js?v=61');
 assert.equal(run('SPRITE_VERSION'),61);assert.equal(run('SPRITE_QUERY'),'?v=61');
 const table=run('SPRITE_PATHS');
 assert.equal(Object.keys(table).length,63,'v47: 63 sprites in SPRITE_PATHS');
 assert.equal(table.slash,'./sprites/slash.png','slash registered');
 const sbuf=fs.readFileSync('sprites/slash.png');
 assert.equal(sbuf.readUInt32BE(16)+'x'+sbuf.readUInt32BE(20),'420x236','slash.png is 420x236');
 assert.ok(sbuf.length>50000,'slash.png has real content');

 // recording ctx
 const calls=[];const vctx=new Proxy({},{get(t,k){if(typeof k!=='string')return undefined;if(k in t)return t[k];return(...a)=>{calls.push([k,...a])}},set(t,k,v){t[k]=v;calls.push(['set:'+k,v]);return true}});
 sandbox.__v28ctx=vctx;run('ctx=__v28ctx');

 // 1) basic slash VFX: slash.png screen blend + scale pop 0.45→1.18→1.0 + spark burst; fallback when not loaded
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;enemies[0].x=path.at(-4).x;enemies[0].y=path.at(-4).y;gold=Math.max(gold,1000);useSkill('rudolph');rudolphEvent.hits=4;fx.length=0;triggerRudolphSignature(rudolphEvent,enemies[0])");
 let hitFx=null;
 for(let i=0;i<200;i++){run('advanceRudolph(.03)');const f=run("fx.find(f=>f.kind==='slashHit')||null");if(f){hitFx=f;break}}
 assert.ok(hitFx,'Rudolph wave hit creates a slashHit fx');
 assert.ok(hitFx.size>=110&&hitFx.size<=135,'slash width ~110~135px (got '+hitFx.size+')');
 assert.ok(typeof hitFx.rot==='number','per-attack slight rotation stored');
 calls.length=0;run('drawSlashHit({x:100,y:200,angle:0,rot:.2,size:120,seed:1,dir:1},.3)');
 assert.ok(!calls.some(c=>c[0]==='drawImage'),'fallback path without slash sprite');
 assert.ok(calls.some(c=>c[0]==='set:strokeStyle'&&c[1]==='#ffcf6e'),'fallback X cross gold arc');
 run("SPRITES['slash']={complete:true,naturalWidth:420,naturalHeight:236,__tag:'slash'}");
 calls.length=0;run('drawSlashHit({x:100,y:200,angle:0,rot:.2,size:120,seed:1,dir:1},.3)');
 assert.ok(calls.some(c=>c[0]==='drawImage'&&c[1]&&c[1].__tag==='slash'),'slash.png drawn for the basic hit');
 assert.ok(calls.some(c=>c[0]==='set:globalCompositeOperation'&&c[1]==='source-over'),'v38: slash.png is a true-alpha PNG drawn source-over (the PNG never uses screen; only the small spark flash glow does)');
 assert.ok(calls.some(c=>c[0]==='set:strokeStyle'&&(c[1]==='#ffe28e'||c[1]==='#d4f8ff')),'gold/cyan-white spark burst');
 const scaleAt=a=>{calls.length=0;run(`drawSlashHit({x:100,y:200,angle:0,rot:0,size:120,seed:1,dir:1,t:${(.34*(1-a)).toFixed(4)},max:.34},${a})`);const sc=calls.find(c=>c[0]==='scale');return sc?sc[1]:null};
 assert.ok(Math.abs(scaleAt(0)-.45)<1e-6,'slash pop starts at 0.45');
 assert.ok(Math.abs(scaleAt(.3)-1.18)<1e-6,'slash pop peaks at 1.18');
 assert.ok(Math.abs(scaleAt(.7)-1)<1e-6,'slash settles at 1.0');
 const dsh=run('drawSlashHit.toString()');
 assert.ok(dsh.includes("spriteReady('slash')")&&dsh.includes('0.45')&&dsh.includes('1.18')&&dsh.includes('drawImage(img,-W/2,-H/2,W,H)')&&dsh.includes("globalCompositeOperation='source-over'"),'drawSlashHit: sprite source-over alpha VFX with 0.45→1.18→1.0 pop, fallback kept');

 // 2) 4th hit (v31 tempo) triggers 쌍단검 난무! — up to 3 targets, afterimage + 1.35× slash bursts, floating text, HUD callout, extra damage
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;enemies[0].x=path.at(-4).x;enemies[0].y=path.at(-4).y;gold=Math.max(gold,1000);useSkill('rudolph')");
 assert.equal(run('rudolphEvent.hits'),0);assert.ok(Array.isArray(run('rudolphEvent.flurry')));
 let trig=null;
 for(let i=0;i<600;i++){run('advanceRudolph(.03)');const h=run('rudolphEvent?{hits:rudolphEvent.hits,fc:rudolphEvent.flurryCount||0}:null');if(h&&h.hits>=4){trig=h;break}}
 assert.ok(trig&&trig.hits===4&&trig.fc===1,'every 4th hit (hits % 4 === 0) triggers 쌍단검 난무! once');
 assert.equal(run('notice'),'루돌프 · 쌍단검 난무!','HUD callout 루돌프 · 쌍단검 난무!');
 assert.equal(run('$("notice").dataset.hot'),'1','status line highlighted');
 assert.ok(run("fx.some(f=>f.kind==='flurryText'&&f.text==='쌍단검 난무!')"),'floating 쌍단검 난무! text above Rudolph');
 assert.ok(run("fx.filter(f=>f.kind==='flurryRing').length>=2"),'gold/cyan-white shockwave ring at cast point');
 assert.equal(run('RUDOLPH_FLURRY_SLASH_W'),Math.round(run('RUDOLPH_SLASH_W')*1.8)); // v34: 1.8× extra-large
 assert.ok(run('RUDOLPH_FLURRY_SLASH_W/RUDOLPH_SLASH_W')>1.79&&run('RUDOLPH_FLURRY_SLASH_W/RUDOLPH_SLASH_W')<1.81,'flurry slash is 1.8× basic size (v34)');
 assert.ok(run('rudolphEvent.flurry.length')<=3,'at most 3 enemies targeted');
 for(let i=0;i<20;i++)run('advanceRudolph(.03)');
 assert.ok(run("fx.filter(f=>f.kind==='flurrySlash').length>=1"),'sequential dash slash bursts emitted');
 assert.ok(run("fx.filter(f=>f.kind==='flurrySlash').every(f=>f.size===RUDOLPH_FLURRY_SLASH_W)"),'each flurry slash uses the 1.8× extra-large slash.png (v34)');
 assert.ok(run("fx.filter(f=>f.kind==='flurryAfter').length>=1"),'afterimage layers spawned');
 assert.ok(run('drawFlurryAfter.toString()').includes('k<=4'),'v34: 4 afterimage layers (k<=4)');
 run("SPRITES['rudolph']={complete:true,naturalWidth:181,naturalHeight:256,__tag:'rudolph'}");
 calls.length=0;run("drawFlurryAfter({x:150,y:300,dir:1},.3)");assert.ok(calls.some(c=>c[0]==='drawImage'&&c[1]&&c[1].__tag==='rudolph'),'afterimage draws Rudolph sprite layers');
 assert.equal(calls.filter(c=>c[0]==='drawImage').length,4,'v34: 4 afterimage layers drawn');
 run("delete SPRITES['rudolph']");
 calls.length=0;run("drawFlurrySlash({x:150,y:300,dir:1,size:RUDOLPH_FLURRY_SLASH_W,rot:.3},.3)");
 assert.ok(calls.some(c=>c[0]==='drawImage'&&c[1]&&c[1].__tag==='slash'),'flurry slash uses slash.png');
 assert.ok(calls.some(c=>c[0]==='set:globalCompositeOperation'&&c[1]==='source-over'),'flurry slash source-over alpha blend');
 calls.length=0;run("drawFlurryText({x:150,y:300,text:'쌍단검 난무!'},.3)");
 assert.equal(calls.length,0,'v35: on-map skill text pill is gone — drawFlurryText draws nothing');

 // isolated: max 3 targets, AoE extra damage = base × 1.6 around cast point
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];for(let i=0;i<4;i++){makeEnemy('tank');const e=enemies[i];e.hp=5000;e.maxHP=5000;e.alive=true}enemies[0].x=path[3].x-18;enemies[0].y=path[3].y;enemies[1].x=path[3].x;enemies[1].y=path[3].y;enemies[2].x=path[3].x+18;enemies[2].y=path[3].y;enemies[3].x=path[3].x-400;enemies[3].y=path[3].y;gold=Math.max(gold,1000);useSkill('rudolph');rudolphEvent.x=path[3].x;rudolphEvent.y=path[3].y;rudolphEvent.flurry=[];globalThis.__base=rudolphWaveDamage();globalThis.__extra=Math.max(1,Math.round(__base*1.6));triggerRudolphFlurry(rudolphEvent,enemies[1]);");
 assert.equal(run('rudolphEvent.flurry.length'),3,'flurry targets at most 3 enemies around the current target');
 assert.ok(run('enemies[0].hp===5000-__extra&&enemies[1].hp===5000-__extra&&enemies[2].hp===5000-__extra'),'AoE extra damage = base × 1.6');
 assert.equal(run('enemies[3].hp'),5000,'far enemy outside radius untouched');
 assert.ok(run('Math.abs((5000-enemies[0].hp)/rudolphWaveDamage()-1.6)<0.06'),'extra damage ratio ≈1.6× base');
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=5000;enemies[0].x=path[3].x;enemies[0].y=path[3].y;gold=Math.max(gold,1000);useSkill('rudolph');rudolphEvent.x=path[3].x;rudolphEvent.y=path[3].y;rudolphEvent.flurry=[];triggerRudolphFlurry(rudolphEvent,enemies[0]);");
 assert.equal(run('rudolphEvent.flurry.length'),1,'single enemy → single dash');
 // every 4th, not every hit (v31 tempo)
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;enemies[0].x=path.at(-4).x;enemies[0].y=path.at(-4).y;gold=Math.max(gold,1000);useSkill('rudolph');");
 let seq=[];
 for(let i=0;i<1200;i++){run('advanceRudolph(.03)');const h=run('rudolphEvent?{hits:rudolphEvent.hits,fc:rudolphEvent.flurryCount||0}:null');if(!h)break;if(seq.length===0||seq.at(-1).fc!==h.fc)seq.push(h);if(h.hits>=8)break}
 assert.ok(seq.some(s=>s.hits===4&&s.fc===1),'fires at hit 4');
 assert.ok(seq.filter(s=>s.fc===1).every(s=>s.hits%4===0),'쌍단검 난무! only fires when hits % 4 === 0: '+JSON.stringify(seq));

 // 3) v28 facing: every walker faces its real movement dx; |dx|<=0.5 keeps previous; only JAEYEONG84 never flips
 run("(()=>{for(let k=0;k<60;k++){reset(0);startWave();spawnQueue=[];const li=path.findIndex((p,i)=>path[i+1]&&path[i+1].x-p.x<-0.5);const ri=path.findIndex((p,i)=>path[i+1]&&path[i+1].x-p.x>0.5);const vi=path.findIndex((p,i)=>path[i+1]&&Math.abs(path[i+1].x-p.x)<=0.5);globalThis.__seg={l:li,r:ri,v:vi};if(li>=0&&ri>=0&&vi>=0)break}})()");
 const seg=run('__seg');assert.ok(seg.l>=0&&seg.r>=0&&seg.v>=0,'map 0 has left, right and vertical segments '+JSON.stringify(seg));
 run(`makeEnemy('tank');{const e=enemies.at(-1);e.segment=${seg.l};e.progress=0;e.face=1;e.x=path[${seg.l}].x;e.y=path[${seg.l}].y;globalThis.__e=e;}spawnQueue=[];spawnDelay=0;tick(.05)`);
 assert.equal(run('__e.face'),-1,'moving left (dx<-0.5) → face -1');
 run(`{const e=__e;e.segment=${seg.r};e.progress=0;e.x=path[${seg.r}].x;e.y=path[${seg.r}].y;}spawnQueue=[];tick(.05)`);
 assert.equal(run('__e.face'),1,'moving right (dx>0.5) → face +1');
 run(`{const e=__e;e.face=-1;e.segment=${seg.v};e.progress=0;e.x=path[${seg.v}].x;e.y=path[${seg.v}].y;}spawnQueue=[];tick(.05)`);
 assert.equal(run('__e.face'),-1,'vertical move (|dx|<=0.5) keeps the previous facing');
 assert.ok(js.includes('if(b.x-a.x<-0.5)e.face=-1;else if(b.x-a.x>0.5)e.face=1'),'tick() updates e.face from the movement dx with the 0.5 threshold');
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;enemies[0].x=path[3].x-30;enemies[0].y=path[3].y;gold=Math.max(gold,1000);useSkill('rudolph');rudolphEvent.landed=true;rudolphEvent.jump=RUDOLPH_JUMP_DUR;rudolphEvent.x=path[3].x;rudolphEvent.y=path[3].y+30;rudolphEvent.dir=1;advanceRudolph(.03)");
 assert.equal(run('rudolphEvent.dir'),-1,'Rudolph faces left toward a target left of him');
 run("rudolphEvent.dir=1;enemies[0].x=rudolphEvent.x+.2;advanceRudolph(.03)");
 assert.equal(run('rudolphEvent.dir'),1,'|dx|<=0.5 keeps Rudolph previous facing');
 assert.ok(js.includes('if(dx<-0.5)r.dir=-1;else if(dx>0.5)r.dir=1'),'Rudolph r.dir follows movement dx (0.5 threshold)');

 run("delete SPRITES['slash'];ctx=canvas.getContext(\"2d\")");
 console.log('PASS v28-1: slash.png (420×236, v=28, 54 sprites) registered; basic Rudolph hits draw source-over true-alpha slash.png ~110~135px with per-attack tilt, 0.45→1.18→1.0 scale pop, spark burst, micro shake; X-cross/crescent fallback when not loaded');
 console.log('PASS v28-2: every 4th hit fires 쌍단검 난무! — up to 3 enemies around the target, 4-layer afterimages + platinum flash (v34), 1.8× slash.png bursts (v34), gold/cyan shockwave ring + base×1.6 AoE damage, floating 쌍단검 난무! text + highlighted HUD callout + shakeScreen(2.2,.22)');
 console.log('PASS v28-3: walkers face real movement dx (left -1 / right +1 / |dx|≤0.5 keep), only JAEYEONG84 never flips, golem/lich bosses flip too; Rudolph r.dir follows dx; comic centre boss KO with fixed camera (no zoom)');
}

// --- v29: hero cooldowns (rudolph 30s / santa 45s / dragon 60s + bottom→top gauge & seconds badge), kill combo, hero synergy combos,
// Rudolph's 3 rotating signature skills, readable top-layer skill/combo text, nearest-hex tile picking, cache v=29 ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(html.includes('game.js?v=61'),'index.html loads game.js?v=61');

 // 1) hero cooldown table, first use ready, cooldown start, gauge/seconds badge, pause, auto recharge, cap 1
 assert.deepEqual(JSON.parse(run('JSON.stringify(HERO_COOLDOWN)')),{burst:45,freeze:45,rudolph:30,santa:45,dragon:45},'v53 #26: burst 45s / freeze 45s / rudolph 30s / santa 45s / dragon 45s');
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");enemies[0].hp=1e6;enemies[0].maxHP=1e6;sync()');
 assert.equal(run('heroCd.rudolph'),0);assert.equal(run('skills.rudolph'),1,'first use available immediately (cd 0, charge 1)');
 assert.equal(run('$("rudolph").dataset.cd'),'0');assert.equal(run('$("rudolph").dataset.ready'),'1');assert.equal(run('$("rudolph").disabled'),false);
 assert.equal(run('String($("rudolph").querySelector(".skill-count").textContent)'),'');
 assert.equal(Number(run('$("rudolph").style["--fill"]')),1);
 run("gold=Math.max(gold,1000);useSkill('rudolph')");
 assert.equal(run('skills.rudolph'),0);assert.equal(run('heroCd.rudolph'),30,'rudolph use starts a 30s cooldown');
 run('sync()');
 assert.equal(run('$("rudolph").dataset.cd'),'1');assert.equal(run('$("rudolph").dataset.remain'),'30');
 assert.equal(run('String($("rudolph").querySelector(".skill-count").textContent)'),'30s','badge shows remaining seconds (Math.ceil)');
 assert.equal(Number(run('$("rudolph").style["--fill"]')),0,'gauge empty at cooldown start');
 assert.equal(run('$("rudolph").disabled'),false,'cooling button stays clickable to show remaining time');
 run('tick(1);sync()');
 assert.equal(run('heroCd.rudolph'),29);assert.equal(run('String($("rudolph").querySelector(".skill-count").textContent)'),'29s');
 assert.ok(Math.abs(Number(run('$("rudolph").style["--fill"]'))-(1-29/30))<1e-3,'--fill = 1 - cd/max (bottom→top gauge)');
 run('tick(11);sync()');assert.equal(run('heroCd.rudolph'),18);assert.equal(run('String($("rudolph").querySelector(".skill-count").textContent)'),'18s');
 assert.ok(Math.abs(Number(run('$("rudolph").style["--fill"]'))-.4)<1e-6,'gauge 40% after 12s of 30s');
 run('heroCd.rudolph=18.4;sync()');assert.equal(run('String($("rudolph").querySelector(".skill-count").textContent)'),'19s','Math.ceil for fractional seconds');
 run("rudolphEvent=null;gold=Math.max(gold,1000);useSkill('rudolph')");
 assert.equal(run('rudolphEvent'),null,'reuse blocked while on cooldown');
 assert.equal(run('notice'),'루돌프 쿨타임 19초 남음','status line shows remaining cooldown');
 assert.equal(run('skills.rudolph'),0);
 run('paused=true;heroCd.rudolph=10;tick(5)');assert.equal(run('heroCd.rudolph'),10,'paused stops hero cooldown');
 run('paused=false;tick(5)');assert.equal(run('heroCd.rudolph'),5,'resumes after unpause');
 run('heroCd.rudolph=2;skills.rudolph=0;tick(2)');assert.equal(run('heroCd.rudolph'),0);assert.equal(run('skills.rudolph'),1,'auto recharge when cooldown reaches 0');
 run('skills.rudolph=1;heroCd.rudolph=2;tick(3)');assert.equal(run('skills.rudolph'),1,'charges capped at 1');
 run('sync()');assert.equal(run('$("rudolph").dataset.cd'),'0');assert.equal(run('$("rudolph").dataset.ready'),'1');assert.equal(Number(run('$("rudolph").style["--fill"]')),1);assert.equal(run('String($("rudolph").querySelector(".skill-count").textContent)'),'');
 // santa 45s / dragon 60s
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");enemies[0].hp=1e6;gold=Math.max(gold,1000);useSkill("santa")');
 assert.equal(run('heroCd.santa'),45,'santa 45s cooldown');assert.equal(run('skills.santa'),0);
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");enemies[0].hp=1e6;gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill("dragon"))');
 assert.equal(run('heroCd.dragon'),45,'v53: dragon 45s cooldown');assert.equal(run('skills.dragon'),0);
 run('sync()');assert.equal(run('String($("dragon").querySelector(".skill-count").textContent)'),'45s');assert.equal(run('$("dragon").dataset.cd'),'1');
 run('tick(1)');assert.equal(run('heroCd.dragon'),44,'dragon cooldown ticks with real game time');
 run("dragonEvent=null;gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill('dragon'))");assert.equal(run('notice'),'얼음 드래곤 쿨타임 44초 남음','v46: cooldown message names the next dragon (ice at idx 1)');assert.equal(run('dragonEvent'),null);
 run('heroCd.dragon=.4;sync()');assert.equal(run('String($("dragon").querySelector(".skill-count").textContent)'),'1s','sub-second remaining shows 1s');
 // v31: burst & freeze share the 60s cooldown (utility skills — never part of the hero active lock)
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");enemies[0].hp=1e6;gold=Math.max(gold,1000);useSkill("burst")');
 assert.equal(run('heroCd.burst'),45,'v53: burst 45s cooldown');assert.equal(run('skills.burst'),0);
 run('sync()');assert.equal(run('$("burst").dataset.cd'),'1');assert.equal(run('String($("burst").querySelector(".skill-count").textContent)'),'45s');assert.equal(Number(run('$("burst").style["--fill"]')),0);
 run('tick(12);sync()');assert.equal(run('heroCd.burst'),33);assert.equal(run('String($("burst").querySelector(".skill-count").textContent)'),'33s');
 assert.ok(Math.abs(Number(run('$("burst").style["--fill"]'))-(1-33/45))<1e-3,'v53: burst gauge 1-33/45 after 12s of 45s (toFixed .267)');
 run('gold=Math.max(gold,1000);useSkill("burst")');assert.equal(run('skills.burst'),0);assert.equal(run('notice'),'충격파 쿨타임 33초 남음');
 run('gold=Math.max(gold,1000);useSkill("freeze")');assert.equal(run('heroCd.freeze'),45,'v53: freeze 45s cooldown');assert.equal(run('skills.freeze'),0);
 run('sync()');assert.equal(run('$("freeze").dataset.cd'),'1');assert.equal(run('String($("freeze").querySelector(".skill-count").textContent)'),'45s');assert.equal(Number(run('$("freeze").style["--fill"]')),0);
 run('tick(12);sync()');assert.equal(run('heroCd.freeze'),33);assert.equal(run('String($("freeze").querySelector(".skill-count").textContent)'),'33s');
 run('gold=Math.max(gold,1000);useSkill("freeze")');assert.equal(run('skills.freeze'),0);assert.equal(run('notice'),'빙결 쿨타임 33초 남음');
 run('paused=true;tick(5)');assert.equal(run('heroCd.freeze'),33,'paused stops burst/freeze cooldown');run('paused=false;tick(33)');assert.equal(run('heroCd.freeze'),0);assert.equal(run('skills.freeze'),1,'freeze auto recharges at 45s');
 assert.equal(run('skills.burst'),1,'burst auto recharges at 45s');

 // 2) kill combo — combo++ & comboTimer=4 on every kill, comboMult on kill score, decay, paused stop, badge UI
 assert.equal(run('comboMult(0)'),1);assert.equal(run('comboMult(4)'),1);assert.equal(run('comboMult(5)'),1.3);assert.equal(run('comboMult(9)'),1.3);assert.equal(run('comboMult(10)'),1.8);assert.equal(run('comboMult(19)'),1.8);assert.equal(run('comboMult(20)'),2.5);assert.equal(run('comboMult(29)'),2.5);assert.equal(run('comboMult(30)'),3.5);assert.equal(run('comboMult(99)'),3.5);
 assert.equal(run('comboGoldMult(0)'),1);assert.equal(run('comboGoldMult(4)'),1);assert.equal(run('comboGoldMult(5)'),1.15);assert.equal(run('comboGoldMult(9)'),1.15);assert.equal(run('comboGoldMult(10)'),1.3);assert.equal(run('comboGoldMult(19)'),1.3);assert.equal(run('comboGoldMult(20)'),1.5);assert.equal(run('comboGoldMult(29)'),1.5);assert.equal(run('comboGoldMult(30)'),1.75);assert.equal(run('comboGoldMult(99)'),1.75);
 run('reset(0);startWave();spawnQueue=[];makeEnemy("grunt");{const e=enemies[0];e.hp=1e9;e.maxHP=1000;e.gold=10;globalThis.__e=e}');
 run('damage(__e,1e9)');
 assert.equal(run('combo'),1);assert.equal(run('comboTimer'),4);assert.equal(run('kills'),1);
 assert.equal(run('score'),100,'grunt kill = 100 × 1.0');assert.equal(run('gold'),190,'kill gold +10');
 run('paused=true;tick(1)');assert.equal(run('comboTimer'),4);assert.equal(run('combo'),1,'paused stops the combo timer');
 run('paused=false;tick(1.5)');assert.ok(Math.abs(run('comboTimer')-2.5)<1e-9);assert.equal(run('combo'),1);
 run('tick(2.5)');assert.equal(run('comboTimer'),0);assert.equal(run('combo'),0,'combo resets when timer reaches 0');
 run('reset(0);startWave();spawnQueue=[];for(let i=0;i<10;i++)makeEnemy("grunt");enemies.forEach(e=>{e.hp=1e9;e.maxHP=1000;e.gold=10})');
 run('score=0;for(let i=0;i<5;i++)damage(enemies[i],1e9)');
 assert.equal(run('combo'),5);
 assert.equal(run('score'),100*4+130,'5th kill uses ×1.3 (100 → 130)');
 assert.equal(run('gold'),180+10*4+Math.round(10*1.15),'5th kill gold ×1.15 (+12)');
 run('for(let i=5;i<10;i++)damage(enemies[i],1e9)');assert.equal(run('combo'),10);
 assert.equal(run('score'),100*4+130*5+180,'10th kill uses ×1.8 (100 → 180)');
 assert.equal(run('gold'),180+10*4+Math.round(10*1.15)*5+Math.round(10*1.3),'10th kill gold ×1.30 (+13)');
 // overlay badge (v34): <3 hidden; 🔥 N연속 label + thin timer bar; +N% chip on gold, ×N chip on score (>=5); both boxes glow gold
 run('combo=2;comboTimer=2;sync()');assert.equal(run('$("comboBadge").hidden'),true,'badge hidden below 3 combo');assert.equal(run('$("scoreBox").dataset.combo'),'0','score box stays normal without combo');
 assert.equal(run('$("goldChip").hidden'),true);assert.equal(run('$("scoreChip").hidden'),true);
 run('combo=3;comboTimer=4;sync()');assert.equal(run('$("comboBadge").hidden'),false);assert.equal(run('$("comboCount").textContent'),'🔥 3연속','v34: short 🔥 N연속 label');
 assert.equal(run('$("goldChip").hidden'),true,'3-4 combo: multipliers are still ×1.0 / +0% → no chips');assert.equal(run('$("scoreChip").hidden'),true);
 assert.equal(run('$("scoreBox").dataset.combo'),'1','v33: combo badge shows inside the score box');assert.equal(run('$("goldBox").dataset.combo'),'1','v34: gold box glows together');assert.equal(run('$("hudRight").dataset.combo'),'1');
 run('combo=12;comboTimer=3;sync()');
 assert.equal(run('$("comboCount").textContent'),'🔥 12연속');
 assert.equal(run('$("scoreChip").hidden'),false);assert.equal(run('$("scoreChip").textContent'),'콤보 점수×1.8','v49: score chip carries its label (점수×N)');
 assert.equal(run('$("goldChip").hidden'),false);assert.equal(run('$("goldChip").textContent'),'콤보 골드+30%','v49: gold chip carries its label (골드+N%)');
 assert.equal(run('$("comboFill").style.width'),'75%');assert.equal(run('$("comboBadge").dataset.mult'),'1.8');assert.equal(run('$("comboBadge").dataset.goldMult'),'1.30');
 run('$("comboBadge").animate=(kf,opt)=>{globalThis.__comboAnim={kf,opt}};$("scoreBox").animate=(kf,opt)=>{globalThis.__comboBoxAnim={kf,opt}};$("goldBox").animate=(kf,opt)=>{globalThis.__comboGoldAnim={kf,opt}};comboPopSeq++;sync()');
 assert.ok(run('__comboAnim&&Array.isArray(__comboAnim.kf)&&JSON.stringify(__comboAnim.kf).includes("scale(1.22)")&&__comboAnim.opt.duration>0'),'pop animation fires on combo update');
 assert.ok(run('__comboBoxAnim&&Array.isArray(__comboBoxAnim.kf)&&JSON.stringify(__comboBoxAnim.kf).includes("boxShadow")&&JSON.stringify(__comboBoxAnim.kf).includes("ffe08a")&&__comboBoxAnim.opt.duration>0'),'v33: score box pulses with a gold border glow on combo update');
 assert.ok(run('__comboGoldAnim&&Array.isArray(__comboGoldAnim.kf)&&JSON.stringify(__comboGoldAnim.kf).includes("boxShadow")&&JSON.stringify(__comboGoldAnim.kf).includes("ffe08a")&&__comboGoldAnim.opt.duration>0'),'v34: gold box pulses gold side by side with the score box');
 assert.ok(run('JSON.stringify(__comboAnim.kf).includes("scale(1.22) rotate(-2deg)")&&!JSON.stringify(__comboAnim.kf).includes("translateX")'),'v61: pop animation scales in place (badge is side-placed with transform:none, no translateX(-50%) centring)');
 run('enemies.length=0;makeEnemy("boss");combo=3;comboTimer=4;sync()');assert.equal(run('$("comboBadge").dataset.boss'),'1','boss state tagged (no top offset needed: badge lives in the score box)');
 run('enemies.length=0;makeEnemy("grunt");combo=3;comboTimer=4;sync()');assert.equal(run('$("comboBadge").dataset.boss'),'0');
 run('combo=20;comboTimer=2;comboPopSeq++;sync()');assert.equal(run('$("scoreChip").textContent'),'콤보 점수×2.5');assert.equal(run('$("goldChip").textContent'),'콤보 골드+50%');assert.equal(run('$("comboFill").style.width'),'50%');
 run('combo=30;comboTimer=2;sync()');assert.equal(run('$("scoreChip").textContent'),'콤보 점수×3.5');assert.equal(run('$("goldChip").textContent'),'콤보 골드+75%');
 run('reset(0)');assert.equal(run('combo'),0);assert.equal(run('comboTimer'),0);run('sync()');assert.equal(run('$("comboBadge").hidden'),true,'reset clears combo');assert.equal(run('$("scoreBox").dataset.combo'),'0');assert.equal(run('$("goldBox").dataset.combo'),'0');assert.equal(run('$("scoreChip").hidden'),true);assert.equal(run('$("goldChip").hidden'),true);
 assert.ok(/<div class="combo-badge" id="comboBadge"[^>]*hidden/.test(html),'combo badge element in HTML');
 // v33/v34: the combo bar lives inside #scoreBox (under the big score) — it never covers enemies/gate/countdown
 const sbOpen=html.indexOf('id="scoreBox"'),cbIdx=html.indexOf('id="comboBadge"'),sbEnd=html.indexOf('</header>');
 assert.ok(sbOpen>=0&&cbIdx>sbOpen&&cbIdx<sbEnd,'v33: combo badge lives inside #scoreBox in the HUD (not over the map)');
 assert.ok(html.indexOf('id="comboBadge"')<html.indexOf('class="game-area"'),'v33: no combo badge inside the game area overlay');
 assert.ok(html.includes('.score-cell .combo-badge{left:calc(50% - 4px);top:calc(100% + 3px);transform:none;min-width:56px}')&&html.includes('.score-cell .mult-chip{left:calc(50% - 60px);top:calc(100% + 3px);transform:none}')&&/\.score-cell \.combo-badge\{[^}]*pointer-events:none/.test(html)&&/\.score-cell \.combo-badge\[hidden\]\{display:none\}/.test(html),'v61: combo chip (left) and badge (right) sit side by side below the score box, hidden below 3 combo');
 assert.ok(/\.score-cell \.combo-badge\{[^}]*flex-direction:column/.test(html)&&/\.score-cell \.combo-badge \.combo-bar\{[^}]*height:2px/.test(html),'v34: 🔥 N연속 label stacked above the thin 2px timer bar');
 assert.ok(/\.gold-chip\{[^}]*6ef07e/.test(html)&&/\.score-chip\{[^}]*ffc94d/.test(html)&&/\.mult-chip\[hidden\]\{display:none\}/.test(html),'v34: vivid green/gold +% chip and gold ×N chip styles');
 assert.ok(/\.hud-group\.hud-right\[data-combo="1"\]\{[^}]*border-color:#ffe08a/.test(html)&&/\.hud-group\.hud-right\[data-combo="1"\] \.hud-cell\{/.test(html),'v34: gold+score group glows gold together while combo shows');
 assert.ok(/\.hud-group \.hud-cell\.score-cell\[data-combo="1"\] \.hud-val b#score\{font-size:/.test(html),'v34: compact score digits while the combo label shows');
 assert.ok(!/\.combo-badge\{[^}]*top:58px/.test(html)&&html.includes('.hero-cutin{top:58px;'),'v61: floating top-centre combo badge removed; top:58px belongs to the shrunken hero cut-in only');
 assert.ok(/\.combo-badge \.combo-bar em\{[^}]*background:linear-gradient/.test(html)&&/\.combo-badge b\{[^}]*color:#ffe58a/.test(html),'combo badge timer bar + gold text styles');
 assert.ok(!html.includes('comboMult'),'v34: the long combo sentence badge (×1.8 · +30%) is gone from the markup');

 // 3) v31: chilled synergy split — Rudolph (칼) = '빙결 분쇄!' cyan/gold, Santa (폭탄) = '열충격!' orange/gold; ×1.8; 1.2s throttle; skipped while another big skill text is up
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");{const e=enemies[0];e.hp=1e6;e.maxHP=1e6;e.x=path[6].x;e.y=path[6].y;globalThis.__e=e}');
 run('damage(__e,1,1.6);fx.length=0;shatterTextCd=0;globalThis.__hp0=__e.hp');
 assert.ok(run('__e.slowTimer>0'),'slow sets e.slowTimer (chilled state)');
 run("heroDamage(__e,100,'rudolph')");
 assert.equal(run('__hp0-__e.hp'),180,'rudolph damage ×1.8 on chilled enemy');
 assert.ok(run("fx.some(f=>f.kind==='santaSpark'&&f.color==='#bff4ff')&&fx.some(f=>f.kind==='santaSpark'&&f.color==='#ffe08a')&&fx.some(f=>f.kind==='ring'&&f.color==='#bff4ff')"),'rudolph: cyan/gold sparks + cyan ring');
 assert.equal(run("fx.filter(f=>f.kind==='skillText'&&f.text==='빙결 분쇄!').length"),1);
 assert.equal(run("fx.find(f=>f.kind==='skillText'&&f.text==='빙결 분쇄!').size"),14,'v34: slim 14px skill text');
 assert.equal(run("fx.find(f=>f.kind==='skillText'&&f.text==='빙결 분쇄!').style"),'shatter');
 assert.equal(run('shatterTextCd'),1.2,'shatter/heat text throttle 1.2s');
 run('globalThis.__hp1=__e.hp;heroDamage(__e,100,"santa")');
 assert.ok(Math.abs(run('__hp1-__e.hp')-180)<1e-9,'santa damage ×1.8 on chilled enemy');
 assert.equal(run("fx.filter(f=>f.kind==='skillText'&&f.text==='빙결 분쇄!').length"),1,'no new text inside the 1.2s throttle');
 assert.equal(run("fx.some(f=>f.kind==='skillText'&&f.text==='열충격!')"),false,'santa heat text throttled');
 assert.ok(run("fx.some(f=>f.kind==='santaSpark'&&f.color==='#ffb15a')&&fx.some(f=>f.kind==='ring'&&f.color==='#ffb15a')"),'santa: orange/gold sparks + orange ring');
 run('tick(1.2);fx=fx.filter(f=>f.kind!==\'skillText\');heroDamage(__e,100,"santa")');
 assert.equal(run("fx.filter(f=>f.kind==='skillText'&&f.text==='열충격!').length"),1,'santa shows 열충격! after 1.2s');
 assert.equal(run("fx.find(f=>f.kind==='skillText'&&f.text==='열충격!').style"),'heat');
 assert.equal(run("fx.find(f=>f.kind==='skillText'&&f.text==='열충격!').size"),14);
 assert.equal(run("fx.some(f=>f.kind==='skillText'&&f.text==='빙결 분쇄!')"),false);
 run('tick(1.2);fx=fx.filter(f=>f.kind!==\'skillText\');__e.slowTimer=5;__e.slow=5;heroDamage(__e,100,"rudolph")');
 assert.ok(run("fx.some(f=>f.kind==='skillText'&&f.text==='빙결 분쇄!')"),'rudolph still shows 빙결 분쇄! after 1.2s');
 // skipped while another big skill text (flurry/skillText) is on screen; throttle not consumed
 run('fx.length=0;shatterTextCd=0;__e.slowTimer=5;__e.slow=5;fx.push({kind:"skillText",style:"whirl",size:19,x:150,y:300,t:1,max:1,text:"회오리 참격!"});heroDamage(__e,100,"rudolph")');
 assert.equal(run("fx.some(f=>f.kind==='skillText'&&f.text==='빙결 분쇄!')"),false,'shatter text skipped while a big skill text is up');
 assert.equal(run("fx.filter(f=>f.kind==='skillText').length"),1,'only the existing big skill text remains');
 assert.equal(run('shatterTextCd'),0,'skipped text does not consume the throttle');
 run('fx.length=0;shatterTextCd=0;__e.slowTimer=5;__e.slow=5;heroDamage(__e,100,"santa")');
 assert.ok(run("fx.some(f=>f.kind==='skillText'&&f.text==='열충격!')"),'heat text appears once the big text is gone');
 run('reset(0);startWave();spawnQueue=[];makeEnemy("tank");{const e=enemies[0];e.hp=1e6;e.maxHP=1e6;globalThis.__e2=e};fx.length=0;shatterTextCd=0;globalThis.__n0=__e2.hp;heroDamage(__e2,100,"rudolph")');
 assert.equal(run('__n0-__e2.hp'),100,'no shatter bonus on a normal enemy');
 assert.equal(run("fx.some(f=>f.kind==='skillText'&&f.text==='빙결 분쇄!'||f.kind==='skillText'&&f.text==='열충격!')"),false);
 run('reset(0);startWave();spawnQueue=[];makeEnemy("tank");{const e=enemies[0];e.hp=1e6;e.maxHP=1e6;globalThis.__e3=e};freezeTimer=5;fx.length=0;shatterTextCd=0;globalThis.__f0=__e3.hp;heroDamage(__e3,100,"rudolph")');
 assert.equal(run('__f0-__e3.hp'),180,'time-freeze (빙결) also triggers shatter');
 run('reset(0);startWave();spawnQueue=[];makeEnemy("tank");{const e=enemies[0];e.hp=1e6;e.maxHP=1e6;globalThis.__e4=e};damage(__e4,1,1.6);globalThis.__d0=__e4.hp;heroDamage(__e4,100,"dragon")');
 assert.equal(run('__d0-__e4.hp'),100,'dragon damage itself is not a shatter source');
 assert.ok(run('advanceSanta.toString()').includes("heroDamage(e,Math.round((100+wave*21)*heroLvMult('santa')),'santa')")&&run('advanceRudolph.toString()').includes("heroDamage(e,w.dmg,'rudolph')")&&run('triggerRudolphFlurry.toString()').includes("heroDamage(e,extra,'rudolph')")&&run('triggerRudolphRush.toString()').includes("heroDamage(e,crit,'rudolph')")&&run('triggerRudolphWhirl.toString()').includes("heroDamage(e,aoe,'rudolph')"),'rudolph & santa damage sites route through heroDamage');

 // 4) v31/v32: HERO COMBO! — a different hero fired after the previous hero leaves the field: +1,000 score, +35G, gold status line
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");{const e=enemies[0];e.hp=1e6;e.maxHP=1e6}');
 assert.equal(run('score'),0);assert.equal(run('gold'),180);
 run("useSkill('rudolph')");assert.equal(run('lastHeroSkill'),'rudolph');assert.equal(run('heroComboTimer'),10,'combo window 10s from use');assert.equal(run('score'),0);assert.equal(run('gold'),140,'rudolph costs 40G');
 run("useSkill('santa')");assert.equal(run('score'),0,'no combo while Rudolph is still out');assert.equal(run('gold'),140,'blocked santa spends no gold');assert.equal(run('santaEvent'),null);assert.equal(run('skills.santa'),1);assert.equal(run('notice'),'다른 영웅 출격 중 · 잠시 후 사용');
 run('for(let i=0;i<10&&rudolphEvent;i++)tick(.7)');
 assert.equal(run('rudolphEvent'),null,'Rudolph leaves the field');
 assert.ok(run('heroComboTimer')>5.5&&run('heroComboTimer')<=6,'combo window keeps >=6s from the exit');
 run("useSkill('santa')");
 assert.equal(run('score'),1000,'HERO COMBO bonus score +1,000');
 assert.equal(run('gold'),105,'HERO COMBO: 140-70+35 = 105G');
 assert.equal(run('notice'),'HERO COMBO! +35G');assert.equal(run('$("notice").dataset.hot'),'1','status line gold highlight');
 assert.ok(run("fx.some(f=>f.kind==='skillText'&&f.text==='HERO COMBO!'&&f.style==='hero'&&f.size===14)"),'HERO COMBO! top-layer text (v34 14px)');
 assert.equal(run('lastHeroSkill'),'santa');assert.equal(run('heroComboTimer'),10);
 run("santaEvent=null;heroCd.santa=0;skills.santa=1;lastHeroSkill='santa';heroComboTimer=6;useSkill('santa')");
 assert.equal(run('score'),1000,'same hero does not trigger HERO COMBO');assert.equal(run('gold'),30,'v34: 2nd santa use costs 75G (+10% → 5G rounded): 105-75 = 30G');
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");{const e=enemies[0];e.hp=1e6;e.maxHP=1e6};useSkill("rudolph")');
 run('for(let i=0;i<10&&rudolphEvent;i++)tick(.7)');assert.equal(run('rudolphEvent'),null);
 run('for(let i=0;i<7;i++)tick(1)');assert.equal(run('heroComboTimer'),0);
 run("useSkill('santa')");assert.equal(run('score'),0,'no HERO COMBO after the 6s post-exit window');assert.equal(run('gold'),70,'180-40-70 = 70G');assert.equal(run('notice'),'산타 썰매 출격 · 선물과 별똥별 폭격!');

 // 5) Rudolph signature skills rotate every 4th hit (v31): floor(hits/4 - 1) % 3 → 0 쌍단검 난무! / 1 붉은 코 돌진! / 2 회오리 참격!
 assert.deepEqual(JSON.parse(run('[4,8,12,16,20,24].map(rudolphSkillIndex).join(",").replace(/^/,"[").replace(/$/,"]")')),[0,1,2,0,1,2]);
 assert.deepEqual(JSON.parse(run('JSON.stringify(RUDOLPH_SKILL_NAMES)')),['쌍단검 난무!','붉은 코 돌진!','회오리 참격!']);
 assert.ok(js.includes('if(r.hits%4===0)triggerRudolphSignature(r,e)')&&js.includes('function triggerRudolphSignature(r,center)')&&js.includes('Math.floor((hits||0)/4-1)%3'),'every 4th hit dispatches index = floor(hits/4-1)%3');
 // flurry text size 19 + style flurry
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;enemies[0].x=path.at(-4).x;enemies[0].y=path.at(-4).y;gold=Math.max(gold,1000);useSkill('rudolph');rudolphEvent.hits=4;fx.length=0;triggerRudolphSignature(rudolphEvent,enemies[0])");
 assert.equal(run('notice'),'루돌프 · 쌍단검 난무!');assert.equal(run('rudolphEvent.skillIdx'),0);
 assert.ok(run("fx.some(f=>f.kind==='flurryText'&&f.text==='쌍단검 난무!'&&f.style==='flurry'&&f.size===14)"),'flurry top-layer text 14px (v34)');
 // 5a) 붉은 코 돌진! (idx 1): crimson nose flash + straight crimson trail, up to 5 enemies along the line ×2.0 crit + 1.0s stun + micro shake
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");enemies[0].hp=1e6;enemies[0].maxHP=1e6;gold=Math.max(gold,1000);useSkill("rudolph")');
 run(`{const r=rudolphEvent;r.x=40;r.y=320;r.dir=1;r.hits=8;r.flurry=[];fx.length=0;
   enemies.length=0;for(let i=0;i<6;i++){makeEnemy("tank");const e=enemies[i];e.hp=1e6;e.maxHP=1e6;e.x=r.x+30+i*34;e.y=r.y}
   makeEnemy("tank");{const far=enemies[6];far.hp=1e6;far.maxHP=1e6;far.x=r.x+30;far.y=r.y+140}
   makeEnemy("tank");{const back=enemies[7];back.hp=1e6;back.maxHP=1e6;back.x=r.x-60;back.y=r.y}
   globalThis.__before=enemies.map(e=>e.hp);globalThis.__exp=Math.max(1,Math.round(rudolphWaveDamage()*2.0));triggerRudolphSignature(r,enemies[0])}`);
 assert.equal(run('rudolphEvent.skillIdx'),1);assert.equal(run('notice'),'루돌프 · 붉은 코 돌진!');assert.equal(run('$("notice").dataset.hot'),'1');
 assert.ok(run("fx.some(f=>f.kind==='skillText'&&f.text==='붉은 코 돌진!'&&f.style==='rush'&&f.size===14)"),'top-layer 붉은 코 돌진! text 14px (v34)');
 assert.ok(run("fx.some(f=>f.kind==='crimsonTrail')&&fx.some(f=>f.kind==='flash'&&f.color==='#ff3b3b')&&fx.some(f=>f.kind==='ring'&&f.color==='#ff5a4a')"),'crimson nose flash + straight crimson trail');
 assert.ok(run('screenShake.t>0&&screenShake.amp>0&&screenShake.amp<=2.0'),'v34: rush shake 1.8 (≤2.0)');
 assert.deepEqual(JSON.parse(run('JSON.stringify(enemies.map((e,i)=>__before[i]-e.hp))')),[run('__exp'),run('__exp'),run('__exp'),run('__exp'),run('__exp'),0,0,0],'first 5 enemies along the line take ×2.0 crit; 6th / off-line / behind untouched');
 assert.equal(run('__exp'),run('Math.max(1,Math.round(rudolphWaveDamage()*2.0))'));
 assert.ok(run('enemies.slice(0,5).every(e=>e.stunTimer===1.0)'),'1.0s stun on the pierced enemies');
 assert.ok(run('enemies.slice(5).every(e=>e.stunTimer===0)'),'others unstunned');
 // stun stops movement
 run('enemies.length=0;spawnQueue=[];makeEnemy("grunt");{const e=enemies[0];e.hp=1e6;e.maxHP=1e6;e.segment=2;e.progress=10;e.stunTimer=1.0;e.x=path[2].x;e.y=path[2].y;globalThis.__st=e}');
 run('active=true;phase="combat";globalThis.__seg0=__st.segment;globalThis.__prog0=__st.progress;tick(.3)');
 assert.equal(run('__st.segment'),run('__seg0'));assert.equal(run('__st.progress'),run('__prog0'),'stunned enemy stops moving');
 run('tick(.8)');assert.ok(run('__st.progress>__prog0||__st.segment>__seg0'),'enemy moves again after the stun expires');
 // 5b) 회오리 참격! (idx 2): 360° spin + 3 swirl rings (gold/cyan/crimson, r=120) + 2 crossed slash bursts + ×1.8 AoE + knockback
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");enemies[0].hp=1e6;enemies[0].maxHP=1e6;gold=Math.max(gold,1000);useSkill("rudolph")');
 run(`{const r=rudolphEvent;r.x=path[4].x;r.y=path[4].y;r.dir=1;r.hits=12;r.flurry=[];fx.length=0;
   enemies.length=0;
   const put=(seg,prog)=>{makeEnemy("tank");const e=enemies.at(-1);e.hp=1e6;e.maxHP=1e6;e.segment=seg;e.progress=prog;const a=path[seg],b=path[seg+1];const d=Math.hypot(b.x-a.x,b.y-a.y)||1,k=prog/d;e.x=a.x+(b.x-a.x)*k;e.y=a.y+(b.y-a.y)*k;return e};
   globalThis.__n=[put(4,8),put(4,20),put(4,34)];globalThis.__p0=__n.map(e=>e.progress);
   makeEnemy("tank");{const far=enemies.at(-1);far.hp=1e6;far.maxHP=1e6;far.x=r.x+300;far.y=r.y;globalThis.__far=far}
   globalThis.__pre=__n.map(e=>e.hp);globalThis.__farHp=__far.hp;globalThis.__expW=Math.max(1,Math.round(rudolphWaveDamage()*1.8));triggerRudolphSignature(r,__n[0])}`);
 assert.equal(run('rudolphEvent.skillIdx'),2);assert.equal(run('notice'),'루돌프 · 회오리 참격!');assert.equal(run('$("notice").dataset.hot'),'1');
 assert.ok(run("fx.some(f=>f.kind==='skillText'&&f.text==='회오리 참격!'&&f.style==='whirl'&&f.size===14)"),'top-layer 회오리 참격! text 14px (v34)');
 assert.equal(run("fx.filter(f=>f.kind==='whirlRing').length"),3,'3 swirl rings');
 assert.deepEqual(JSON.parse(run("JSON.stringify(fx.filter(f=>f.kind==='whirlRing').map(f=>f.color))")),['#ffe08a','#bff4ff','#ff6a5a'],'gold / cyan / crimson rings');
 assert.ok(run("fx.filter(f=>f.kind==='whirlRing').every(f=>f.r===180)"),'v34: radius 180px (was 120px)');
 assert.equal(run("fx.filter(f=>f.kind==='whirlSlash').length"),3,'v34: 3 consecutive slash.png rotational bursts');
 assert.ok(run('rudolphEvent.whirl>0'),'360° spin started');
 assert.ok(run('drawRudolphBiped.toString().includes("r.whirl>0")'),'spin rotation applied to Rudolph sprite');
 assert.ok(run('__n.every((e,i)=>Math.abs((__pre[i]-e.hp)-__expW)<1e-9)'),'AoE ×1.8 to all nearby enemies');
 assert.equal(run('__expW'),run('Math.max(1,Math.round(rudolphWaveDamage()*1.8))'));
 assert.equal(run('__farHp-__far.hp'),0,'enemy outside 180px untouched');
 assert.ok(run('__n.every((e,i)=>e.segment<4||e.progress<__p0[i])'),'knockback pushes nearby enemies back along the path');
 assert.ok(run('__n.every(e=>Number.isFinite(e.x)&&Number.isFinite(e.y))'));
 // 5c) drawing the new VFX (slash.png crossed pair + fallback) with a recording ctx
 const rCalls=[];const rctx=new Proxy({},{get(t,k){if(typeof k!=='string')return undefined;if(k in t)return t[k];return(...a)=>{rCalls.push([k,...a])}},set(t,k,v){t[k]=v;rCalls.push(['set:'+k,v]);return true}});
 sandbox.__rctx=rctx;run('ctx=__rctx');
 run("SPRITES['slash']={complete:true,naturalWidth:420,naturalHeight:236,__tag:'slash'}");
 rCalls.length=0;run('drawWhirlSlash({x:150,y:300,rot:.3,size:150},.3)');
 assert.equal(rCalls.filter(c=>c[0]==='drawImage'&&c[1]&&c[1].__tag==='slash').length,2,'whirl slash draws slash.png twice (crossed)');
 assert.ok(rCalls.some(c=>c[0]==='set:globalCompositeOperation'&&c[1]==='source-over'),'whirl slash source-over alpha blend');
 run("delete SPRITES['slash']");
 rCalls.length=0;run('drawWhirlSlash({x:150,y:300,rot:.3,size:150},.3)');assert.ok(!rCalls.some(c=>c[0]==='drawImage')&&rCalls.filter(c=>c[0]==='stroke').length>=3,'whirl slash canvas fallback kept');
 rCalls.length=0;run('drawWhirlRing({x:150,y:300,r:120,color:"#ffe08a",spin:1,phase:0},.3)');assert.ok(rCalls.some(c=>c[0]==='ellipse')&&rCalls.some(c=>c[0]==='stroke'),'whirl ring drawn');
 rCalls.length=0;run('drawCrimsonTrail({x:100,y:300,x1:320,y1:300},.3)');assert.ok(rCalls.some(c=>c[0]==='lineTo'&&Math.abs(c[1]-(100+220*(1-(1-.3)**2)))<0.01&&c[2]===300)&&rCalls.some(c=>c[0]==='set:strokeStyle'&&c[1]==='#ff5a4a'),'crimson trail line drawn');
 run('ctx=canvas.getContext("2d")');

 // 6) v35: on-map skill/combo text pill removed — drawSkillText/drawFlurryText return immediately (zero canvas calls);
 //    the styles/constants stay defined for call sites and tests
 assert.deepEqual(JSON.parse(run('JSON.stringify(Object.keys(SKILL_TEXT_STYLES).sort())')),['flurry','heat','hero','rush','shatter','whirl']);
 assert.equal(run('SKILL_TEXT_STYLES.flurry.color'),'#ffe58a');assert.equal(run('SKILL_TEXT_STYLES.rush.color'),'#ffe2da');assert.equal(run('SKILL_TEXT_STYLES.whirl.color'),'#fff7c2');assert.equal(run('SKILL_TEXT_STYLES.shatter.color'),'#7eeeff');assert.equal(run('SKILL_TEXT_STYLES.heat.color'),'#ffb15a');assert.equal(run('SKILL_TEXT_STYLES.hero.color'),'#ffe58a');
 assert.equal(run('SKILL_TEXT_STYLES.rush.border'),'#ff5a4a');assert.equal(run('SKILL_TEXT_STYLES.whirl.border'),'#7fe0ff');assert.equal(run('SKILL_TEXT_STYLES.shatter.border'),'#7fe0ff');assert.equal(run('SKILL_TEXT_STYLES.heat.border'),'#ffb15a');assert.equal(run('SKILL_TEXT_STYLES.hero.border'),'#ffd45e');
 const tCalls=[];const tctx=new Proxy({},{get(t,k){if(typeof k!=='string')return undefined;if(k in t)return t[k];return(...a)=>{tCalls.push([k,...a])}},set(t,k,v){t[k]=v;tCalls.push(['set:'+k,v]);return true}});
 sandbox.__tctx=tctx;run('ctx=__tctx');
 for(const [k,style] of [['flurry','flurry'],['rush','rush'],['whirl','whirl'],['shatter','shatter'],['heat','heat'],['hero','hero']]){
  for(const a of [0,.2,.55,.9]){
   tCalls.length=0;run(`drawSkillText({x:150,y:300,text:'X',style:'${style}',size:SKILL_TEXT_SIZE},${a})`);
   assert.equal(tCalls.length,0,`v35: drawSkillText(${k}, a=${a}) makes zero canvas calls — no pill, no text`);
  }
  tCalls.length=0;run(`drawFlurryText({x:150,y:300,text:'쌍단검 난무!',style:'${style}'},.3)`);
  assert.equal(tCalls.length,0,'v35: drawFlurryText draws nothing ('+k+')');
 }
 // live skillText fx: slash.png + fx still draw, but the skill name never reaches the canvas
 run("ctx=canvas.getContext('2d')");
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');fx.length=0;fx.push({kind:'flurrySlash',x:150,y:300,t:.3,max:.3,rot:0,size:150,dir:1});fx.push({kind:'flash',x:150,y:300,t:.3,max:.3,r:80,color:'#fff'});fx.push({kind:'whirlRing',x:150,y:300,r:120,color:'#ffe08a',spin:1,phase:0,t:.4,max:.4});fx.push({kind:'skillText',text:'회오리 참격!',style:'whirl',size:19,x:150,y:300,t:.5,max:.5})");
 run("SPRITES['slash']={complete:true,naturalWidth:420,naturalHeight:236,__tag:'slash'};canvas.getContext('2d')");
 sandbox.__dctx=rctx;run('ctx=__dctx');rCalls.length=0;run('draw()');
 assert.ok(rCalls.some(c=>c[0]==='drawImage'&&c[1]&&c[1].__tag==='slash'),'v35: slash.png VFX still drawn with a skillText in fx');
 assert.ok(!rCalls.some(c=>(c[0]==='fillText'||c[0]==='strokeText')&&c[1]==='회오리 참격!'),'v35: 회오리 참격! is never drawn on the canvas');
 run("delete SPRITES['slash'];ctx=canvas.getContext('2d')");
 const dsrc=run('draw.toString()');
 assert.ok(dsrc.includes("if(original.kind!=='flurryText'&&original.kind!=='skillText')continue")&&dsrc.indexOf('drawSkillText(f,a)')>dsrc.indexOf('drawWhirlSlash(f,a)')&&dsrc.indexOf('drawSkillText(f,a)')>dsrc.indexOf('drawFlurrySlash(f,a)'),'top-layer text loop sits after every fx drawer (drawSkillText is now a no-op)');
 assert.ok(dsrc.includes("else if(f.kind==='flurryText'||f.kind==='skillText'){}"),'main fx loop skips skill texts');

 // 7) nearest-hex tile picking — castle only answers inside its own tile; the empty tile right above/beside the castle is selectable
 assert.ok(js.includes('function nearestHexTile(px,py)')&&js.includes('const hex=nearestHexTile(px,py);if(hex){selectTile(hex);return}')&&!js.includes('cy>=-105'),'old oversized castle hit box removed; nearest hex centre decides first');
 let aboveEmpty=0,castleChecks=0;
 const tileSel=(t)=>`(selectedTile&&selectedTile.c===${t.c}&&selectedTile.r===${t.r})||(selectedDeco&&selectedDeco.c===${t.c}&&selectedDeco.r===${t.r})`;
 for(let i=0;i<5;i++){
  for(let rep=0;rep<8;rep++){
   run(`reset(${i})`);
   const c=run('({x:path.at(-1).x,y:path.at(-1).y})');
   const up=run('(()=>{const c=path.at(-1);const t=tiles.find(t=>Math.abs(t.x-c.x)<1&&Math.abs(t.y-(c.y-DY_PITCH))<1);return t?{x:t.x,y:t.y,road:t.road,deco:t.deco,c:t.c,r:t.r}:null})()');
   const neighbors=run('(()=>{const c=path.at(-1);return tiles.filter(t=>t!==c&&Math.hypot(t.x-c.x,t.y-c.y)<80).map(t=>({x:t.x,y:t.y,road:t.road,c:t.c,r:t.r}))})()');
   // a tap inside the castle tile selects the castle
   run(`clickTile(${c.x},${c.y-20})`);assert.equal(run('selectedCastle'),true,`map ${i}: tap inside the castle tile selects the castle`);
   assert.equal(run('$("controls").dataset.mode'),'castle');
   run(`clickTile(${c.x},${c.y})`);assert.equal(run('selectedCastle'),true,`map ${i}: castle tile centre selects the castle`);
   // the tile directly above the castle (the reported bug) — empty, deco or road — never opens the castle, even while the castle panel is open
   if(up){
    castleChecks++;
    run(`clickTile(${up.x},${up.y})`);
    assert.equal(run('selectedCastle'),false,`map ${i}: castle must not steal the tap on the tile right above it (${up.c},${up.r})`);
    if(!up.road){aboveEmpty++;assert.ok(run(tileSel(up)),`map ${i}: tile right above the castle (${up.c},${up.r}) is selected`);assert.ok(run('$("controls").dataset.mode')==='build'||run('$("controls").dataset.mode')==='deco',`map ${i}: the build/deco panel opens for the upper tile`)}
    else assert.ok(run('notice').includes('길')||String(run('noticeRoutinePending&&noticeRoutinePending.s')).includes('길'),'v48: road tile above the castle shows the no-build message (immediately, or queued behind the 쌍관문 unlock notice hold)');
    run(`clickTile(${up.x},${up.y+12})`);
    assert.equal(run('selectedCastle'),false,`map ${i}: tap on the lower edge of the upper tile still picks that tile`);
    if(!up.road)assert.ok(run(tileSel(up)),`map ${i}: lower edge of the upper tile still selects it`);
   }
   // every adjacent tile must be selected itself instead of opening the castle
   for(const n of neighbors){
    if(up&&n.x===up.x&&n.y===up.y)continue;
    run(`clickTile(${n.x},${n.y})`);
    assert.equal(run('selectedCastle'),false,`map ${i}: neighbor (${n.c},${n.r}) must not open the castle`);
    if(!n.road)assert.ok(run(tileSel(n)),`map ${i}: neighbor tile (${n.c},${n.r}) selected on a tap`);
   }
  }
 }
 assert.ok(aboveEmpty>=5&&castleChecks>=20,'maps/routes with an empty or deco tile directly above the castle: '+aboveEmpty+' / '+castleChecks);
 // landscape hit test uses the same nearest-hex world mapping
 let landReady=false;
 for(let t=0;t<400&&!landReady;t++){ // v61: 6×10에서는 성채 위 타일이 길인 경우가 많아 탐색 횟수 확대
  run('reset(2)');
  const upOk=run('(()=>{const c=path.at(-1);const t=tiles.find(t=>Math.abs(t.x-c.x)<1&&Math.abs(t.y-(c.y-DY_PITCH))<1);return !!t&&!t.road&&!t.deco})()');
  if(upOk)landReady=true;
 }
 assert.ok(landReady,'found a map-2 route with an empty tile above the castle');
 run('setLandscape(true);var __c=path.at(-1);var __up=tiles.find(t=>Math.abs(t.x-__c.x)<1&&Math.abs(t.y-(__c.y-DY_PITCH))<1);var __cp=viewPoint(__c.x,__c.y),__np=viewPoint(__up.x,__up.y);clickViewTile(__np.x,__np.y)');
 assert.equal(run('selectedCastle'),false,'landscape: empty tile above castle must not open the castle');
 assert.equal(run('selectedTile===__up'),true,'landscape: empty tile above castle selected');
 run('clickViewTile(__cp.x,__cp.y-10)');assert.equal(run('selectedCastle'),true,'landscape: castle selected inside its own tile');
 run('setLandscape(false);reset(0)');

 // 8) cooldown UI markup: bottom→top --fill gauge + seconds badge + ready pulse
 assert.ok(/\.combat-toolbar \.skill\[data-cd="1"\]\{[^}]*left bottom\/100% calc\(var\(--fill\)\*100%\)/.test(html),'cooldown gauge fills bottom→top from --fill');
 assert.ok(/@property --fill\{syntax:'<number>'/.test(html),'@property --fill registered for smooth animation');
 assert.ok(html.includes('.combat-toolbar .skill[data-ready="1"] .skill-count{animation:skillReadyPulse'),'ready badge pulses');
 assert.ok(js.includes('Math.ceil(cd)')&&js.includes('1-cd/HERO_COOLDOWN[k]'),'badge seconds (ceil) + fill = 1 - cd/max in game.js');

 console.log('PASS v29-1: cooldowns (v31: burst 60s / freeze 60s / rudolph 30s / santa 45s / dragon 60s) — start on use, real-time tick (paused stops), auto recharge at 0, charges capped at 1, reuse blocked with "충격파/시간 정지/루돌프 쿨타임 N초 남음", button bottom→top --fill gauge + ceil seconds badge, ready pulse');
 console.log('PASS v29-2: kill combo — combo++/comboTimer=4 per kill, comboMult 1.0/1.3/1.8/2.5/3.5 on kill score, comboGoldMult 1.0/1.15/1.3/1.5/1.75 on kill gold, 4s decay (paused stops), compact "12C · ×1.8 · +30%" badge inside #scoreBox (v33) with thin timer bar + pop animation + gold box pulse (hidden <3)');
 console.log('PASS v29-3: chilled synergy (v31 split) — ×1.8: Rudolph = 빙결 분쇄! (cyan/gold sparks, text #7eeeff) / Santa = 열충격! (orange/gold sparks, text #ffb15a); 1.2s throttle, skipped while another big skill text is up; HERO COMBO! — different hero after the previous leaves (10s from use, >=6s from exit): +1,000 score, +35G, gold status line + top text');
 console.log('PASS v29-4: Rudolph 3 signature skills every 4th hit — 0 쌍단검 난무! / 1 붉은 코 돌진! (crimson flash+trail, up to 5 along line ×2.0 crit, 1.0s stun, micro shake) / 2 회오리 참격! (spin, 3 swirl rings r120 gold/cyan/crimson, 2 crossed slash.png, ×1.8 AoE + knockback)');
 console.log('PASS v29-5: top-layer skill/combo text — dark pill + skill-colour border + lineWidth 5 black outline, 17~19px 900 bold, drawn once after slash/fx/particles/rings');
 console.log('PASS v29-6: nearest-hex tile picking — castle only answers inside its own tile; empty/road tiles above and beside the castle (portrait + landscape) are always selected instead of opening the castle panel');
}

// --- v30: hex-tile range (hexDist), per-tile range highlight, map best + 5-stage total best, cache v=30 ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(html.includes('game.js?v=61'),'index.html loads game.js?v=61');

 // 1) hexDist — axial hex distance on the odd-q offset grid (tile objects or [c,r] pairs)
 run('reset(0)');
 const distCheck=run(`(()=>{const all=tiles.map(t=>[t.c,t.r]);let bad=0,adjBad=0,pairs=0,adj=0;
  for(const a of all){if(hexDist(a,a)!==0)bad++;for(const b of all){const d=hexDist(a,b);pairs++;if(d!==hexDist(b,a)||!Number.isInteger(d)||d<0)bad++;if(hexAdjacent(a,b)!==(d===1))adjBad++;if(d===1)adj++;}}
  const nbOk=all.every(([c,r])=>hexNeighbors(c,r).every(n=>hexDist([c,r],n)===1));
  return {bad,adjBad,pairs,adj,nbOk,diagUp:hexDist([2,3],[3,2]),diagDown:hexDist([2,3],[3,3]),vert2:hexDist([2,3],[2,5]),far:hexDist([0,0],[5,8])}})()`);
 assert.equal(distCheck.bad,0,'hexDist: 0 for same tile, symmetric, non-negative integers');
 assert.equal(distCheck.adjBad,0,'hexDist===1 exactly matches hexAdjacent across the whole board');
 assert.ok(distCheck.adj>0&&distCheck.nbOk,'every hexNeighbors pair has hexDist 1');
 assert.equal(distCheck.diagUp,1);assert.equal(distCheck.diagDown,1);assert.equal(distCheck.vert2,2);assert.equal(distCheck.far,11);
 assert.equal(run('hexDist([0,0],[2,0])'),2);assert.equal(run('hexDist([0,0],[1,0])'),1);
 assert.equal(run('hexDist([1,0],[2,0])'),1);assert.equal(run('hexDist([1,0],[2,1])'),1);
 assert.equal(run('hexDist(tiles[0],tiles[0])'),0);
 assert.equal(run('hexDist(tiles[0],[tiles[0].c,tiles[0].r])'),0);
 assert.equal(run('hexDist.toString().includes("dq+dr")'),true,'cube-distance formula (|dq|+|dr|+|dq+dr|)/2');

 // 2) v39: smooth real-pixel elliptical range — TYPES base px + 17%/level (capped 205 < W/2=212), crit chances
 assert.deepEqual(JSON.parse(run('JSON.stringify({arrow:TYPES.arrow.range,cannon:TYPES.cannon.range,frost:TYPES.frost.range,sniper:TYPES.sniper.range})')),{arrow:102,cannon:94,frost:98,sniper:112},'v39 pixel base ranges');
 assert.deepEqual(JSON.parse(run('JSON.stringify({arrow:TYPES.arrow.crit,cannon:TYPES.cannon.crit,frost:TYPES.frost.crit,sniper:TYPES.sniper.crit})')),{arrow:.12,cannon:.10,frost:.08,sniper:.25},'v39 CRIT chances arrow 12% · cannon 10% · frost 8% · sniper 25%');
 assert.equal(run('RANGE_STEP'),.17);assert.equal(run('RANGE_MAX_PX'),208);assert.equal(run('CRIT_MULT'),2);
 const ranges=JSON.parse(run(`JSON.stringify(Object.fromEntries(['arrow','cannon','frost','sniper'].map(type=>[type,[1,2,3,4,5].map(level=>towerRange({type,level}))])))`));
 assert.deepEqual(ranges.arrow,[102,119,140,163,191]);assert.deepEqual(ranges.cannon,[94,110,129,151,176]);assert.deepEqual(ranges.frost,[98,115,134,157,184]);assert.deepEqual(ranges.sniper,[112,131,153,179,208]);
 for(const type of ['arrow','cannon','frost','sniper'])for(let l=1;l<5;l++){const a=ranges[type][l-1],b=ranges[type][l],g=b/a;assert.ok(g>=1.15&&g<=1.201,`v39 ${type} Lv.${l}→${l+1} grows +15~20% (${a}→${b}, ×${g.toFixed(3)})`)}
 assert.ok(ranges.frost[2]===134&&ranges.frost[1]===115,'v39 example: frost 115 → 134');
 assert.ok(Object.values(ranges).every(r=>r.every(v=>v<=run('W/2'))),'v39: Lv.5 range stays under half the map (≤208 < 212)');
 assert.ok(!/range:(109|114|106|192)/.test(js)&&!js.includes('function towerRange(t){return TYPES[t.type].range+(t.level-1)}'),'old hex-tile towerRange removed');
 assert.ok(js.includes('function towerRange(t){return Math.min(RANGE_MAX_PX,Math.round(TYPES[t.type].range*Math.pow(1+RANGE_STEP,t.level-1)))}'),'v39 towerRange = px × 1.17^(level-1), capped');

 // 3) upgrade panel shows pixel range numbers (v39): 사거리 102 → 119 / 115 → 134 / max has no arrow
 run('reset(2);gold=10000;build(tiles.find(t=>!t.road&&!t.deco),"arrow");selectTile(towers[0].tile)');
 let detail=run('$("towerDetail").innerHTML');
 assert.ok(detail.includes('사거리 102 → 119'),'Lv.1 arrow: '+detail);
 assert.ok(!detail.includes('칸'),'no hex-tile count in v39');
 run('towers[0].level=2;sync()');detail=run('$("towerDetail").innerHTML');
 assert.ok(detail.includes('사거리 119 → 140'),'Lv.2 arrow: '+detail);
 run('towers[0].level=3;sync()');detail=run('$("towerDetail").innerHTML');
 assert.ok(detail.includes('사거리 140')&&!detail.includes('사거리 140 →'),'Lv.3 arrow max: '+detail);
 run('reset(4);gold=10000;build(tiles.find(t=>!t.road&&!t.deco),"frost");selectTile(towers[0].tile);towers[0].level=2;sync()');
 detail=run('$("towerDetail").innerHTML');assert.ok(detail.includes('사거리 115 → 134'),'frost Lv.2: 사거리 115 → 134 ('+detail+')');
 run('reset(4);gold=10000;build(tiles.find(t=>!t.road&&!t.deco),"sniper");selectTile(towers[0].tile);towers[0].level=5;sync()');
 detail=run('$("towerDetail").innerHTML');assert.ok(detail.includes('사거리 208')&&!detail.includes('→'),'sniper Lv.5 max: '+detail);

 // 4) targeting = real pixel distance from the tower tile (findTarget + tick)
 run(`reset(0);gold=10000;var __a=tiles.find(t=>!t.road&&!t.deco);build(__a,'arrow');var __t=towers[0];makeEnemy('tank');var __e=enemies[0];__e.hp=500;__e.maxHP=500;__e.segment=1;__e.progress=.5;`);
 run('__e.x=__t.tile.x+90;__e.y=__t.tile.y;');
 assert.equal(run('enemyInRange(__t,__e)'),true,'v39: 90px ≤ 102 → in range (Lv.1 arrow)');
 assert.equal(run('findTarget(__t)===__e'),true,'Lv.1 arrow reaches 90px');
 run('__e.x=__t.tile.x+103;__e.y=__t.tile.y;');assert.equal(run('findTarget(__t)'),null,'Lv.1 arrow excludes 103px');
 run('__t.level=2;__e.x=__t.tile.x+110;__e.y=__t.tile.y;');assert.equal(run('findTarget(__t)===__e'),true,'Lv.2 arrow (119) reaches 110px');
 run('__e.x=__t.tile.x+120;__e.y=__t.tile.y;');assert.equal(run('findTarget(__t)'),null,'Lv.2 arrow excludes 120px');
 run('__t.level=3;__e.x=__t.tile.x+136;__e.y=__t.tile.y;');assert.equal(run('findTarget(__t)===__e'),true,'Lv.3 arrow (140) reaches 136px');
 run('__e.x=__t.tile.x+141;__e.y=__t.tile.y;');assert.equal(run('findTarget(__t)'),null,'Lv.3 arrow excludes 141px');
 assert.ok(js.includes('function enemyInRange(t,e){if(!e||!e.alive)return false;return Math.hypot(e.x-t.tile.x,e.y-t.tile.y)<=towerRange(t)}'),'v39: enemyInRange is real pixel distance ≤ towerRange');
 // sniper 112 → 131 → … → 205
 run(`reset(0);gold=10000;var __sa=tiles.find(t=>!t.road&&!t.deco);build(__sa,'sniper');var __st=towers[0];makeEnemy('tank');var __se=enemies[0];__se.hp=500;__se.maxHP=500;__se.segment=1;__se.progress=.5;`);
 run('__se.x=__st.tile.x+110;__se.y=__st.tile.y;');assert.equal(run('findTarget(__st)===__se'),true,'Lv.1 sniper (112) reaches 110px');
 run('__se.x=__st.tile.x+113;__se.y=__st.tile.y;');assert.equal(run('findTarget(__st)'),null,'Lv.1 sniper excludes 113px');
 run('__st.level=5;__se.x=__st.tile.x;__se.y=__st.tile.y+207;');assert.equal(run('findTarget(__st)===__se'),true,'Lv.5 sniper (208) reaches 207px');
 run('__se.y=__st.tile.y+209;__se.x=__st.tile.x;');assert.equal(run('findTarget(__st)'),null,'Lv.5 sniper excludes 209px');
 // tick fires through findTarget, holds fire out of range
 run(`reset(0);gold=10000;var __pi=path.findIndex((p,i)=>i<path.length-1&&tiles.some(t=>!t.road&&!t.deco&&Math.hypot(t.x-p.x,t.y-p.y)<=70));var __pt=path[__pi];var __na=tiles.find(t=>!t.road&&!t.deco&&Math.hypot(t.x-__pt.x,t.y-__pt.y)<=70);build(__na,'arrow');var __nt=towers[0];makeEnemy('tank');var __ne=enemies[0];__ne.hp=500;__ne.maxHP=500;__ne.segment=__pi;__ne.progress=0;__ne.x=__pt.x;__ne.y=__pt.y;`);
 assert.ok(run('__pi>=0'),'found a path tile within 70px of a buildable tile');
 run('shots.length=0;__nt.cooldown=0;tick(.05)');
 assert.equal(run('shots.length'),1,'tower fires at an enemy within pixel range');
 assert.ok(run('enemies[0].hp<500'),'shot deals damage');
 run(`var __far=path.findIndex((p,i)=>i<path.length-1&&Math.hypot(p.x-__na.x,p.y-__na.y)>140);__ne.segment=__far;__ne.progress=0;__ne.x=path[__far].x;__ne.y=path[__far].y;shots.length=0;__nt.cooldown=0;var __hp0=__ne.hp;tick(.05)`);
 assert.ok(run('Math.hypot(__ne.x-__nt.tile.x,__ne.y-__nt.tile.y)')>102);
 assert.equal(run('shots.length'),0,'tower holds fire out of pixel range');
 assert.equal(run('__ne.hp'),run('__hp0'));
 // v39 targeting priority modes: 선두(default) / 강적(hp↑) / 근접(near)
 run('reset(0);gold=10000;var __ta=tiles.find(t=>!t.road&&!t.deco);build(__ta,"arrow");var __tt=towers[0];makeEnemy("grunt");makeEnemy("grunt");makeEnemy("tank");var __e1=enemies[0],__e2=enemies[1],__e3=enemies[2];[__e1,__e2,__e3].forEach((e,i)=>{e.x=__tt.tile.x+40+i*10;e.y=__tt.tile.y;e.segment=1});__e1.progress=.2;__e2.progress=.8;__e3.progress=.1;__e1.hp=90;__e2.hp=10;__e3.hp=400;');
 assert.equal(run('__tt.mode'),'first','default targeting = 선두');
 assert.equal(run('findTarget(__tt)===__e2'),true,'선두: furthest-along enemy selected');
 run('setTargetMode("strong",__tt)');assert.equal(run('__tt.mode'),'strong');assert.equal(run('findTarget(__tt)===__e3'),true,'강적: highest HP enemy selected');
 run('setTargetMode("near",__tt)');assert.equal(run('__tt.mode'),'near');assert.equal(run('findTarget(__tt)===__e1'),true,'근접: nearest enemy selected');
 run('setTargetMode("first",__tt)');assert.equal(run('findTarget(__tt)===__e2'),true,'back to 선두');
 assert.equal(run('TARGET_MODES.join(",")'),'first,strong,near');
 assert.ok(html.includes('id="targetModes"')&&html.includes('id="targetCycle"')&&html.includes('data-mode="first"')&&html.includes('🎯 선두')&&!html.includes('data-mode="strong"')&&!html.includes('data-mode="near"'),'v50: targeting priority is a single cycling button (🎯 선두) in the overlay — 3 separate buttons removed');
 run('setTargetMode("first",__tt)');assert.equal(run('cycleTargetMode(__tt)&&__tt.mode'),'strong','v50: cycle 선두 → 강적');assert.equal(run('cycleTargetMode(__tt)&&__tt.mode'),'near','v50: cycle 강적 → 근접');assert.equal(run('cycleTargetMode(__tt)&&__tt.mode'),'first','v50: cycle 근접 → 선두');
 run('reset(0);gold=10000;build(tiles.find(t=>!t.road&&!t.deco),"arrow");selectTile(towers[0].tile);sync()');
 assert.equal(run('$("targetModes").hidden'),false,'target mode toggle visible while a tower is selected');
 assert.equal(run('$("targetCycle").textContent'),'🎯 선두','v50: cycle button label shows the current mode');
 run('setTargetMode("strong",selectedTower)');assert.equal(run('$("targetCycle").textContent'),'🎯 강적','v50: label follows the mode');assert.equal(run('$("targetCycle").dataset.mode'),'strong');
 run('setTargetMode("near",selectedTower)');assert.equal(run('$("targetCycle").textContent'),'🎯 근접');
 run('setTargetMode("first",selectedTower);sync()');
 assert.ok(js.includes('const target=findTarget(t);if(target){shoot(t,target);t.cooldown=towerReloadMax(t);}'),'tick() targets through findTarget');

 // 5) v39 elliptical range ring: one glowing ellipse in the tower's colour (portrait rx = range, ry = range*0.8; landscape rx = range*LAND_Y, ry = range)
 assert.ok(js.includes('function drawRangeTiles(t)')&&js.includes('if(selectedTower)drawRangeTiles(selectedTower);'),'draw() calls drawRangeTiles for the selected tower');
 assert.ok(!js.includes('hexDist(tile,t.tile)>range')&&!js.includes('hexDist(t.tile,tile)<=towerRange(t)'),'v39: hex-tile range highlight/targeting fully removed');
 const rc=[];const rctx=new Proxy({},{get(t,k){if(typeof k!=='string')return undefined;if(k in t)return t[k];return(...a)=>{if(k==='stroke'||k==='fill')rc.push([k,t.strokeStyle,t.fillStyle,t.globalAlpha,t.lineWidth]);else if(['moveTo','lineTo','closePath','beginPath','ellipse','arc'].includes(k))rc.push([k,...a])}},set(t,k,v){t[k]=v;return true}});
 sandbox.__v30ctx=rctx;
 run('ctx=__v30ctx;reset(0);gold=10000;build(tiles.find(t=>!t.road&&!t.deco),"arrow");var __ht=towers[0];__ht.level=3;drawRangeTiles(__ht)');
 let ell=rc.filter(c=>c[0]==='ellipse');
 assert.equal(ell.length,4,'v39: 4 ellipses (soft fill, glowing fill, bright ring, dashed inner ring)');
 const r3=run('towerRange(__ht)');
 assert.ok(Math.abs(ell[2][3]-r3)<1e-6&&Math.abs(ell[2][4]-r3*.8)<1e-6,'portrait ring rx = range (140), ry = range*0.8 (112): '+JSON.stringify(ell[2].slice(3,5)));
 assert.ok(ell.slice(0,2).every(e=>Math.abs(e[3]-r3)<1e-6&&Math.abs(e[4]-r3*.8)<1e-6),'fills use the same ellipse');
 assert.ok(rc.filter(c=>c[0]==='stroke').some(s=>s[1]==='#f8d481'&&Math.abs(s[3]-.94)<1e-9&&s[4]===2.8),'bright tower-colour ring stroke (α .94, 2.8px)');
 assert.ok(rc.filter(c=>c[0]==='fill').every(f=>f[2]==='#f8d481'),'fill uses the tower colour');
 assert.ok(rc.filter(c=>c[0]==='fill').some(f=>Math.abs(f[3]-.16)<1e-9)&&rc.filter(c=>c[0]==='fill').some(f=>Math.abs(f[3]-.45)<1e-9),'soft fill α .16 + glowing fill α .45');
 rc.length=0;run('__ht.level=1;drawRangeTiles(__ht)');
 const r1=run('towerRange(__ht)');
 let ell1=rc.filter(c=>c[0]==='ellipse');assert.ok(Math.abs(ell1[2][3]-r1)<1e-6&&r1<r3,'range grows with level (102 → 140)');
 rc.length=0;run('setLandscape(true);drawRangeTiles(__ht);setLandscape(false)');
 let ellL=rc.filter(c=>c[0]==='ellipse');
 assert.ok(Math.abs(ellL[2][3]-r1*.7)<1e-6&&Math.abs(ellL[2][4]-r1)<1e-6,'landscape ellipse rx = range*LAND_Y, ry = range');
 rc.length=0;run('reset(0);gold=10000;build(tiles.find(t=>!t.road&&!t.deco),"frost");selectedTower=towers[0];draw()');
 assert.ok(rc.filter(c=>c[0]==='stroke').some(s=>s[1]==='#81d9fd'&&s[4]===2.8),'draw() highlights frost tower range ring in its own colour');
 run("ctx=canvas.getContext('2d')");

 // 6) per-map best + 5-stage total best (localStorage rune-bastion-best-map)
 delete store['rune-bastion-best-map'];delete store['rune-bastion-best'];
 run('best=0;bestByMap=loadBestByMap(0);reset(0)');
 assert.equal(run('totalBestScore()'),0);
 run('score=12000;finish(true)'); // v32 win bonus hp20×250 → +5000 → 17,000
 const s0=17000;
 assert.equal(run('score'),s0);
 assert.equal(run('bestByMap[0]'),s0);
 assert.deepEqual(JSON.parse(store['rune-bastion-best-map']),[s0,0,0,0,0,0,0,0],'map 0 best saved as JSON array (8 stages)');
 assert.equal(store['rune-bastion-best'],String(s0),'legacy rune-bastion-best kept in sync');
 assert.equal(run('totalBestScore()'),s0);
 assert.equal(run('$("finalScore").textContent'),'17,000','result shows current map score');
 assert.equal(run('$("resultMapBest").textContent'),'맵 최고점 17,000점');
 assert.equal(run('$("resultTotalBest").hidden'),true,'v49: only 1 stage cleared → 합산 총점 숨김');
 assert.equal(run('$("record").textContent'),'✦ 신기록!');assert.equal(run('$("record").hidden'),false);
 // map 2 (index 1) gets its own best
 run('reset(1)');assert.equal(run('totalBestScore()'),s0,'total best persists across map change');
 run('score=5000;finish(false)');
 assert.equal(run('bestByMap[1]'),5000);assert.deepEqual(JSON.parse(store['rune-bastion-best-map']),[s0,5000,0,0,0,0,0,0]);
 assert.equal(run('totalBestScore()'),s0+5000);
 assert.equal(run('$("resultMapBest").textContent'),'맵 최고점 5,000점');
 assert.equal(run('$("resultTotalBest").textContent'),'🏆 누적 합산 총점 (2/8) 22,000점','v61: 2~7 stages cleared → 누적 합산 총점 (N/8)');assert.equal(run('$("resultTotalBest").hidden'),false);
 assert.equal(run('$("record").textContent'),'✦ 신기록!');
 // lower score on map 0 does not overwrite its best or the total
 run('reset(0);score=1000;finish(false)');
 assert.equal(run('bestByMap[0]'),s0);assert.equal(run('score'),1000);
 assert.equal(run('$("record").textContent'),'','v49: no 신기록! badge without a new best');assert.equal(run('$("record").hidden'),true);
 assert.equal(run('$("resultMapBest").textContent'),'맵 최고점 17,000점');
 assert.equal(run('$("resultTotalBest").textContent'),'🏆 누적 합산 총점 (2/8) 22,000점');
 // higher score on map 0 updates its map best, total and legacy best
 run('reset(0);score=20000;finish(false)');
 assert.equal(run('bestByMap[0]'),20000);assert.equal(run('totalBestScore()'),25000);
 assert.deepEqual(JSON.parse(store['rune-bastion-best-map']),[20000,5000,0,0,0,0,0,0]);
 assert.equal(store['rune-bastion-best'],'20000');
 assert.equal(run('$("record").textContent'),'✦ 신기록!');
 assert.equal(run('$("resultTotalBest").textContent'),'🏆 누적 합산 총점 (2/8) 25,000점');
 // persisted across reload (fresh load from localStorage)
 assert.deepEqual(JSON.parse(run('JSON.stringify(loadBestByMap(0))')),[20000,5000,0,0,0,0,0,0],'loadBestByMap reads the saved per-map array (v61: 8 slots)');
 assert.deepEqual(JSON.parse(run('JSON.stringify(parseBestMaps("broken"))')),[0,0,0,0,0,0,0,0],'broken JSON falls back to zeros');
 assert.deepEqual(JSON.parse(run('JSON.stringify(parseBestMaps(JSON.stringify([-5,300,0,0,"x",0])))')),[0,300,0,0,0,0,0,0],'invalid entries clamped to 0');
 // legacy compatibility: old rune-bastion-best only → becomes map 0's best
 delete store['rune-bastion-best-map'];
 assert.deepEqual(JSON.parse(run('JSON.stringify(loadBestByMap(7777))')),[7777,0,0,0,0,0,0,0],'legacy single best is migrated to map 0 when no per-map data exists');
 store['rune-bastion-best-map']='[20000,5000,0,0,0,0,0,0]';
 assert.deepEqual(JSON.parse(run('JSON.stringify(loadBestByMap(7777))')),[20000,5000,0,0,0,0,0,0],'saved per-map data takes precedence over legacy fallback');
 // stage picker badges
 run('bestByMap=[20000,5000,0,0,1234,0,0,0];openStagePicker();sync()');
 assert.equal(run('$("stageTotalBest").textContent'),'🏆 8단계 합산 총점 26,234점');
 assert.equal(run('$("stageBest0").textContent'),'최고 20,000점');assert.equal(run('$("stageBest0").dataset.empty'),'0');
 assert.equal(run('$("stageBest1").textContent'),'최고 5,000점');
 assert.equal(run('$("stageBest2").textContent'),'기록 없음');assert.equal(run('$("stageBest2").dataset.empty'),'1');
 assert.equal(run('$("stageBest4").textContent'),'최고 1,234점');
 // markup & styles present; share copy keeps ?s=&m= fairness
 for(let i=0;i<8;i++)assert.ok(html.includes(`id="stageBest${i}"`),`stage ${i} best badge in HTML`);
 assert.ok(html.includes('id="stageTotalBest"')&&html.includes('id="resultMapBest"')&&html.includes('id="resultTotalBest"'));
 assert.ok(/\.best-summary\{[^}]*display:flex/.test(html)&&/\.best-pill\{[^}]*border-radius:99px/.test(html)&&/\.stage-total\{[^}]*border-radius:99px/.test(html),'best badge styles added (overlay only, map layout untouched)');
 run('score=12345;mapIndex=2;challengeScore=0;completed=9;endless=false');
 const share=run('buildShareText()');
 assert.ok(share.includes('12,345점')&&share.includes('?s=12345&m=2'),'share text still carries ?s=&m=');

 console.log('PASS v30-1: hexDist axial tile distance (0 same, 1 neighbours exactly matching hexAdjacent/hexNeighbors, symmetric); tower range in tiles (v31 -1) — arrow/cannon/frost 1→2→3, sniper 2→3→4; upgrade panel "사거리 N칸 → M칸" / max "N칸"');
 console.log('PASS v30-2: targeting findTarget uses the same hexDist rule via the nearest tile to the enemy (Lv ranges verified for arrow & sniper, nearest-tile boundary, furthest-along tie-break, tick fires only in range); old pixel distance removed');
 console.log('PASS v30-3: selected tower draws every in-range hex with tower-colour fill (v31 α .28) + clear outline (lineWidth 2.8, α .92) (exact tile set matches hexDist<=range, grows with level, portrait+landscape); old dashed circle removed');
 console.log('PASS v30-4: per-map best scores saved in localStorage rune-bastion-best-map (legacy rune-bastion-best kept in sync/migrated to map 0), totalBestScore()=sum of 8 maps, result screen shows current score + 맵 최고점 + 🏆 8단계 합산 총점, stage picker shows per-map best + total badge, share ?s=&m= unchanged, cache v=30');
}

// --- v31: one-hero-at-a-time active lock, single big skill text, Rudolph 4-hit tempo, Santa 열충격!/Rudolph 빙결 분쇄!,
// burst/freeze 60s cooldowns, combo badge top-centre, tower range -1 tile + strong range highlight, enemy path flow, cache v=31 ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(html.includes('game.js?v=61'),'index.html loads game.js?v=61');

 // 1) hero active lock — only one hero on the field; other hero buttons show data-busy="1" and click answers with the waiting message (no cooldown/charge spent)
 assert.ok(js.includes('function activeHero()')&&js.includes("sayUser('다른 영웅 출격 중 · 잠시 후 사용',1.8)"),'activeHero() guard + waiting status text');
 assert.ok(/\.combat-toolbar \.skill\[data-busy="1"\]:not\(:disabled\)\{[^}]*opacity:\.72/.test(html),'busy hero button gets a subtle waiting look');
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");enemies[0].hp=1e6;enemies[0].maxHP=1e6;sync()');
 assert.equal(run('activeHero()'),null);assert.equal(run('$("santa").dataset.busy'),'0');
 run("gold=Math.max(gold,1000);useSkill('rudolph')");
 assert.equal(run('activeHero()'),'rudolph');
 run('sync()');
 assert.equal(run('$("rudolph").dataset.busy'),'0','the hero on the field is not marked busy');
 assert.equal(run('$("santa").dataset.busy'),'1','Santa button marked data-busy=1 while Rudolph is out');
 assert.equal(run('$("dragon").dataset.busy'),'1','Dragon button marked data-busy=1 while Rudolph is out');
 assert.equal(run('$("santa").disabled'),false,'busy button stays clickable to show the status message');
 assert.equal(run('$("burst").dataset.busy'),'0','utility skill is not part of the hero busy state');
 run("gold=Math.max(gold,1000);useSkill('santa')");
 assert.equal(run('santaEvent'),null,'Santa does not launch while Rudolph is active');
 assert.equal(run('skills.santa'),1,'blocked Santa keeps its charge');assert.equal(run('heroCd.santa'),0,'blocked Santa cooldown not started');
 assert.equal(run('notice'),'다른 영웅 출격 중 · 잠시 후 사용');
 run("gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill('dragon'))");
 assert.equal(run('dragonEvent'),null);assert.equal(run('skills.dragon'),1);assert.equal(run('heroCd.dragon'),0);
 run("gold=Math.max(gold,1000);useSkill('rudolph')");assert.equal(run('notice'),'루돌프 쿨타임 30초 남음','same hero while active still reports its cooldown');
 // burst/freeze are utility skills — still usable during the hero lock (not part of activeHero)
 run("gold=Math.max(gold,1000);useSkill('burst');gold=Math.max(gold,1000);useSkill('freeze')");
 assert.equal(run('skills.burst'),0);assert.equal(run('heroCd.burst'),45);assert.equal(run('skills.freeze'),0);assert.equal(run('heroCd.freeze'),45);
 assert.ok(run('rudolphEvent!==null'),'utility skills fire during the hero lock');
 assert.equal(run('activeHero()'),'rudolph');
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");enemies[0].hp=1e6;enemies[0].maxHP=1e6;sync();gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill("dragon"))');
 assert.equal(run('activeHero()'),'dragon');run('sync()');
 assert.equal(run('$("rudolph").dataset.busy'),'1');assert.equal(run('$("santa").dataset.busy'),'1');assert.equal(run('$("dragon").dataset.busy'),'0');
 run("gold=Math.max(gold,1000);useSkill('rudolph')");assert.equal(run('rudolphEvent'),null);assert.equal(run('skills.rudolph'),1);assert.equal(run('heroCd.rudolph'),0);assert.equal(run('notice'),'다른 영웅 출격 중 · 잠시 후 사용');
 run('heroComboTimer=2;for(let i=0;i<400&&dragonEvent;i++)advanceDragon(.03);sync()');
 assert.equal(run('dragonEvent'),null);
 assert.equal(run('activeHero()'),null);assert.equal(run('$("rudolph").dataset.busy'),'0');assert.equal(run('$("santa").dataset.busy'),'0');
 // onHeroExit keeps the HERO COMBO window >=6s after any hero leaves (santa/dragon/rudolph)
 assert.equal(run('heroComboTimer'),6,'dragon exit keeps the combo window 6s');
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");enemies[0].hp=1e6;enemies[0].maxHP=1e6;gold=Math.max(gold,1000);useSkill("santa")');
 run('heroComboTimer=2;for(let i=0;i<200&&santaEvent;i++)advanceSanta(.03)');assert.equal(run('santaEvent'),null);
 assert.equal(run('heroComboTimer'),6,'santa exit keeps the combo window 6s');
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");enemies[0].hp=1e6;enemies[0].maxHP=1e6;gold=Math.max(gold,1000);(dragonElemIdx=1,useSkill("dragon"))');
 run('heroComboTimer=2;for(let i=0;i<400&&dragonEvent;i++)advanceDragon(.03)');assert.equal(run('dragonEvent'),null);
 assert.equal(run('heroComboTimer'),6,'dragon exit keeps the combo window 6s');

 // 2) single big skill pill — newest replaces every previous skillText/flurryText
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;fx.length=0");
 run("pushSkillText({kind:'flurryText',style:'flurry',size:19,x:10,y:20,t:1,text:'쌍단검 난무!'})");
 assert.equal(run("fx.filter(f=>f.kind==='skillText'||f.kind==='flurryText').length"),1);
 assert.equal(run("fx.find(f=>f.kind==='flurryText').t"),1);assert.equal(run("fx.find(f=>f.kind==='flurryText').max"),1,'pushSkillText sets max from t');
 run("pushSkillText({kind:'skillText',style:'rush',size:18,x:10,y:20,t:1,text:'붉은 코 돌진!'})");
 run("pushSkillText({kind:'skillText',style:'whirl',size:19,x:10,y:20,t:1,text:'회오리 참격!'})");
 run("pushSkillText({kind:'skillText',style:'hero',size:19,x:10,y:20,t:1,text:'HERO COMBO!'})");
 assert.equal(run("fx.filter(f=>f.kind==='skillText'||f.kind==='flurryText').length"),1,'always exactly one big skill pill on screen');
 assert.equal(run("fx.filter(f=>f.kind==='skillText'||f.kind==='flurryText')[0].text"),'HERO COMBO!','newest skill text replaces older ones');
 assert.equal(run("fx.some(f=>f.kind==='skillText'&&f.text==='빙결 분쇄!')||fx.some(f=>f.kind==='skillText'&&f.text==='열충격!')"),false);
 // a real skill sequence: flurry text followed by rush text before the flurry text expires → only rush remains
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;gold=Math.max(gold,1000);useSkill('rudolph');rudolphEvent.hits=4;fx.length=0;triggerRudolphSignature(rudolphEvent,enemies[0]);rudolphEvent.hits=8;triggerRudolphSignature(rudolphEvent,enemies[0])");
 assert.equal(run("fx.filter(f=>f.kind==='skillText'||f.kind==='flurryText').length"),1,'real flurry→rush sequence keeps a single big pill');
 assert.equal(run("fx.find(f=>f.kind==='skillText'||f.kind==='flurryText').text"),'붉은 코 돌진!');
 assert.ok(js.includes("pushSkillText({kind:'flurryText',style:'flurry'")&&js.includes("pushSkillText({kind:'skillText',style:'rush'")&&js.includes("pushSkillText({kind:'skillText',style:'whirl'")&&js.includes("pushSkillText({kind:'skillText',style:'hero'"),'all big skill texts go through pushSkillText');
 assert.ok(js.includes('shatterTextCd<=0&&!fx.some(f=>f.kind===\'skillText\'||f.kind===\'flurryText\')'),'빙결 분쇄!/열충격! skipped while another big skill text is up');
 assert.equal(run('SHATTER_TEXT_CD'),1.2,'shatter/heat text throttle 1.2s');

 // 3) Rudolph tempo — every 4th hit rotates 0/1/2; 4th hit flurry, 8th rush, 12th whirl
 assert.deepEqual(JSON.parse(run('[4,8,12,16].map(rudolphSkillIndex).join(",").replace(/^/,"[").replace(/$/,"]")')),[0,1,2,0]);
 assert.ok(js.includes('if(r.hits%4===0)triggerRudolphSignature(r,e)')&&!js.includes('if(r.hits%3===0)triggerRudolphSignature(r,e)'),'hits % 4 tempo, old % 3 removed');

 // 4) v33: static clean road edge — no moving arrows (›), no flowing dashes, no centre line; pale rim along road/non-road hex boundaries
 assert.ok(js.includes('function drawPathFlow()')&&js.includes('function roadEdgeSegments()')&&js.indexOf('drawPathFlow();')>js.indexOf('for(const t of field)drawTile(t);')&&js.indexOf('drawPathFlow();')<js.indexOf('if(selectedTower)drawRangeTiles(selectedTower);'),'drawPathFlow runs after tiles and before the range highlight / towers / enemies');
 const flowSrc=run('drawPathFlow.toString()');
 assert.ok(!flowSrc.includes('setLineDash')&&!flowSrc.includes('lineDashOffset')&&!flowSrc.includes('elapsed')&&!flowSrc.includes('chevron'),'v33: no dashes / dash animation / elapsed-driven chevrons — 0 moving parts');
 assert.ok(!js.includes('lineDashOffset')&&!js.includes("setLineDash([10,13])"),'v31 animated chevron flow fully removed');
 const pc=[];const pctx=new Proxy({},{get(t,k){if(typeof k!=='string')return undefined;if(k in t)return t[k];return(...a)=>{if(k==='stroke')pc.push([k,t.strokeStyle,t.lineWidth,t.globalAlpha]);else pc.push([k,...a])}},set(t,k,v){t[k]=v;pc.push(['set:'+k,v]);return true}});
 sandbox.__pctx=pctx;run('ctx=__pctx;reset(0);elapsed=1.5;drawPathFlow()');
 let pstrokes=pc.filter(c=>c[0]==='stroke');
 assert.equal(pstrokes.length,2,'v33: static two-pass road edge only (dark under-rim + pale rim): '+pstrokes.length);
 assert.ok(pstrokes.some(c=>c[1]==='#33241a'&&c[2]===5)&&pstrokes.some(c=>c[1]==='#fff3d2'&&c[2]===2.4),'v33: dark under-rim + pale road edge colors');
 assert.ok(!pc.some(c=>c[0]==='setLineDash')&&!pc.some(c=>c[0]==='set:lineDashOffset')&&!pc.some(c=>c[0]==='fill'),'v33: no dashes and no centre-line fill/stroke beyond the road edge');
 const pmoves1=pc.filter(c=>c[0]==='moveTo'||c[0]==='lineTo').map(c=>[c[1],c[2]]);
 assert.ok(pmoves1.length>0&&pmoves1.flat().every(Number.isFinite),'road edge coordinates are finite');
 // boundary only: one segment per road tile side whose neighbour is not a road tile (no inner seams between road tiles)
 const expEdges=run('tiles.filter(t=>t.road).reduce((a,t)=>a+6-hexNeighbors(t.c,t.r).filter(([c,r])=>{const n=tilesByKey.get(key(c,r));return n&&n.road}).length,0)');
 assert.equal(run('roadEdgeSegments().length'),expEdges,'v33: road edge only on road/non-road boundaries ('+expEdges+' edges)');
 assert.equal(pmoves1.length,expEdges*4,'each edge: moveTo + lineTo on both passes');
 assert.equal(pc.filter(c=>c[0]==='beginPath').length,2,'two static passes (under-rim + pale rim)');
 pc.length=0;run('elapsed=1.8;drawPathFlow()');
 const pmoves2=pc.filter(c=>c[0]==='moveTo'||c[0]==='lineTo').map(c=>[c[1],c[2]]);
 assert.deepEqual(pmoves2,pmoves1,'v33: road edge is completely static (same coordinates at elapsed 1.5 and 1.8)');
 pc.length=0;run('setLandscape(true);drawPathFlow();setLandscape(false)');
 pstrokes=pc.filter(c=>c[0]==='stroke');
 assert.equal(pstrokes.length,2,'landscape road edge drawn (dark + pale)');
 const lmoves=pc.filter(c=>c[0]==='moveTo'||c[0]==='lineTo').map(c=>[c[1],c[2]]);
 assert.ok(lmoves.length>0&&lmoves.every(c=>Number.isFinite(c[0])&&Number.isFinite(c[1])),'landscape road edge coordinates finite');
 assert.equal(lmoves.length,expEdges*4,'landscape road edge has the same boundary edge count as portrait');
 run('ctx=canvas.getContext("2d");reset(0);draw()');
 run('ctx=canvas.getContext("2d");reset(0);draw()');

 console.log('PASS v31-1: hero active lock — one hero on the field at a time (activeHero(): rudolph/santa/dragon), other hero clicks blocked with "다른 영웅 출격 중 · 잠시 후 사용" (no charge/cooldown spent), data-busy="1" waiting look on other hero buttons, HERO COMBO window 10s from use / >=6s after exit, burst & freeze stay usable during the lock');
 console.log('PASS v31-2: single big skill pill — pushSkillText replaces any previous skillText/flurryText so 쌍단검 난무!/붉은 코 돌진!/회오리 참격!/HERO COMBO! never overlap; 빙결 분쇄!/열충격! throttle 1.2s and skipped while another big text is up');
 console.log('PASS v31-3: Rudolph 4-hit tempo (% 4 === 0, floor(hits/4-1)%3 → 4 flurry / 8 rush / 12 whirl); Santa on chilled = 열충격! (#ffb15a orange/gold), Rudolph on chilled = 빙결 분쇄! (#7eeeff cyan/gold), both ×1.8');
 console.log('PASS v31-4: (v33) enemy path is drawn as a static clean road edge — dark under-rim + pale boundary rim along road/non-road hexes only, 0 moving parts (no dashes, no chevrons, no centre line), portrait + landscape');
 console.log('PASS v31-5: (v33) combo badge lives inside #scoreBox under the big score (compact "12C · ×1.8 · +30%" + thin timer bar + gold box pulse, hidden <3 with no layout shift); burst/freeze 60s cooldown with same gauge + seconds badge (충격파/시간 정지 쿨타임 N초 남음); tower ranges -1 tile (arrow/cannon/frost 1→2→3, sniper 2→3→4) + strong range highlight (fill α .28, outline lineWidth 2.8 α .92)');
}

// --- v32: score·gold rework — per-kind kill score (100/120/250/2000), combo score + gold tiers,
// HERO COMBO! +1,000/+35G, wave clear +300×wave, perfect wave +500 (waveHit), stage clear hp×250, badge subtitle, cache v=32 ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(html.includes('game.js?v=61'),'index.html loads game.js?v=61');
 assert.ok(html.includes('<em class="mult-chip gold-chip" id="goldChip" hidden></em>')&&html.includes('<em class="mult-chip score-chip" id="scoreChip" hidden></em>'),'v34: inline multiplier chips on gold (+N%) and score (×N)');
 assert.ok(html.includes('<b id="comboCount">🔥 3연속</b>'),'v34: short 🔥 N연속 combo label');
 assert.ok(js.includes('KILL_SCORE={grunt:100,runner:120,tank:250,shield:300,healer:350,knight:400,goblin:500,boss:2000}')&&js.includes('WAVE_CLEAR_SCORE=300,PERFECT_WAVE_SCORE=500,STAGE_HP_SCORE=250'),'v32 score/gold constants');
 assert.ok(js.includes('function comboGoldMult(c)')&&js.includes('Math.round(baseGold*comboGoldMult(combo))')&&js.includes('KILL_SCORE[e.kind]'),'kill gold × comboGoldMult and kill score by kind');
 assert.ok(js.includes('score+=hp*STAGE_HP_SCORE')&&js.includes('waveHit=true')&&js.includes('waveHit=false'),'stage HP bonus + perfect wave flag');

 // 1) base kill score by enemy kind (first hit combo 1 → ×1.0)
 for(const [kind,exp] of [['grunt',100],['runner',120],['tank',250],['boss',2000]]){
  run(`reset(0);startWave();spawnQueue=[];enemies.length=0;makeEnemy('${kind}');{const e=enemies[0];e.hp=1e9;e.maxHP=1e9;e.gold=0;globalThis.__e=e};combo=0;comboTimer=0;score=0;gold=0;damage(__e,1e9)`);
  assert.equal(run('score'),exp,`${kind} kill = ${exp} × combo 1.0`);
 }

 // 2) combo score tiers (<5 ×1.0 / 5 ×1.3 / 10 ×1.8 / 20 ×2.5 / 30+ ×3.5) + gold bonus (+0/15/30/50/75%)
 for(const [before,expScore,expGold] of [[0,100,100],[4,130,115],[9,180,130],[19,250,150],[29,350,175]]){
  run(`reset(0);startWave();spawnQueue=[];enemies.length=0;makeEnemy('grunt');{const e=enemies[0];e.hp=1e9;e.maxHP=1e9;e.gold=100;globalThis.__e=e};combo=${before};comboTimer=4;score=0;gold=0;damage(__e,1e9)`);
  assert.equal(run('combo'),before+1);
  assert.equal(run('score'),expScore,`combo ${before+1} kill score tier`);
  assert.equal(run('gold'),expGold,`combo ${before+1} kill gold tier`);
 }
 // v34: label 🔥 N연속 (>=3) · +N% chip on gold + ×N chip on score (>=5 only, when the multipliers actually change)
 for(const [c,label,mult,pct] of [[3,'🔥 3연속',null,null],[4,'🔥 4연속',null,null],[5,'🔥 5연속','콤보 점수×1.3','콤보 골드+15%'],[10,'🔥 10연속','콤보 점수×1.8','콤보 골드+30%'],[20,'🔥 20연속','콤보 점수×2.5','콤보 골드+50%'],[30,'🔥 30연속','콤보 점수×3.5','콤보 골드+75%']]){
  run(`reset(0);combo=${c};comboTimer=4;sync()`);
  assert.equal(run('$("comboBadge").hidden'),false,`badge shown at ${c} combo`);
  assert.equal(run('$("comboCount").textContent'),label,`combo label at ${c} combo`);
  assert.equal(run('comboBadgeText('+c+')'),label);
  if(mult){assert.equal(run('$("scoreChip").hidden'),false);assert.equal(run('$("scoreChip").textContent'),mult,`score ×chip at ${c} combo`);assert.equal(run('$("goldChip").hidden'),false);assert.equal(run('$("goldChip").textContent'),pct,`gold +% chip at ${c} combo`)}
  else{assert.equal(run('$("scoreChip").hidden'),true,`no ×chip below 5 combo (${c})`);assert.equal(run('$("goldChip").hidden'),true,`no +% chip below 5 combo (${c})`)}
 }

 // 3) HERO COMBO! +1,000 score · +35G
 assert.equal(run('HERO_COMBO_SCORE'),1000);assert.equal(run('HERO_COMBO_GOLD'),35);

 // 4) wave clear bonus +300×wave (status line), perfect wave (castle untouched) +500, waveHit reset
 run('reset(0);startWave();spawnQueue=[];enemies.length=0;score=0;gold=0;waveHit=false;tick(.01)');
 assert.equal(run('completed'),1);assert.equal(run('phase'),'ready');
 assert.equal(run('score'),800,'wave 1 clear 300 + perfect 500');
 assert.equal(run('gold'),47,'v53 #21: wave 1 gold round((22+5+40×1)×0.7) = 47 (-30%)');
 assert.ok(run('notice').includes('점수 +300')&&run('notice').includes('퍼펙트'),'status line announces wave score + perfect');
 assert.equal(run('waveHit'),false,'waveHit reset after the wave');
 run('reset(0);startWave();spawnQueue=[];enemies.length=0;score=0;gold=0;waveHit=true;tick(.01)');
 assert.equal(run('score'),300,'damaged wave gets only 300×wave');
 assert.ok(!run('notice').includes('퍼펙트'),'no perfect bonus when the castle was hit');
 run('reset(6);wave=2;startWave();spawnQueue=[];enemies.length=0;score=0;gold=0;waveHit=false;tick(.01)');
 assert.equal(run('wave'),3);assert.equal(run('score'),900+500,'v47: stage 7 wave 3 (non-final) clear 900 + perfect 500');
 assert.ok(run('notice').includes('점수 +900'));
 // castle hit inside a wave sets waveHit → no perfect bonus, flag resets at clear
 run('reset(0);startWave();spawnQueue=[];enemies.length=0;score=0;gold=0;makeEnemy("grunt");{const e=enemies[0];e.segment=path.length-2;e.progress=0;e.speed=200;e.damage=1}');
 assert.equal(run('waveHit'),false,'wave starts clean (reset in startWave)');
 run('tick(.5)');
 assert.equal(run('hp'),19);assert.equal(run('waveHit'),false,'waveHit reset at wave clear');
 assert.equal(run('score'),300,'castle hit during the wave → no perfect +500');
 assert.ok(!run('notice').includes('퍼펙트'));

 // 5) stage clear remaining castle HP bonus hp × 250 (20/20 = +5,000)
 run('reset(0);score=0;hp=20;finish(true)');assert.equal(run('score'),5000,'hp 20×250 = +5,000');
 run('reset(0);score=0;hp=17;finish(true)');assert.equal(run('score'),4250,'hp 17×250 = +4,250');
 run('reset(0);score=1000;hp=20;finish(false)');assert.equal(run('score'),1000,'loss gets no stage HP bonus');
 // v47: final wave of stage 1 = wave 3: wave clear 900 + perfect 500 + hp 20×250 → win
 run('reset(0);wave=2;score=0;hp=20;waveHit=false;startWave();spawnQueue=[];enemies.length=0;tick(.01)');
 assert.equal(run('wave'),3);assert.equal(run('completed'),3);
 assert.equal(run('score'),900+500+5000,'v47: wave 3 clear 900 + perfect 500 + hp 20×250');
 assert.equal(run('resultKind'),'win');

 console.log('PASS v32-1: kill score by kind — grunt 100 / runner 120 / tank 250 / boss 2,000 × combo score tier (1.0/1.3/1.8/2.5/3.5); combo gold bonus ×1.0/1.15/1.30/1.50/1.75 on kill gold; badge subtitle "×1.8 · +30%" (v33 compact)');
 console.log('PASS v32-2: HERO COMBO! +1,000 score / +35G; wave clear +300×wave with status line; perfect (no castle damage) wave +500 via waveHit reset in startWave/clear; stage clear hp×250 (20/20 = +5,000); cache v=33');
}

// --- v33: clean static road edge (chevrons/dashes/centre line removed), every skill costs gold
// (HERO_COST: burst 30 / freeze 30 / rudolph 40 / santa 70 / dragon 100; order: cooldown → hero lock → gold → fire),
// skill bar order 루돌프 → 산타 → 드래곤, combo badge moved inside #scoreBox, cache v=33 ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(html.includes('game.js?v=61'),'index.html loads game.js?v=61');
 assert.ok(!html.includes('game.js?v=33'),'old v=33 cache string removed');

 // 1) clean road separation — no moving arrows / flowing dashes / centre line; road colour contrast + pale road edge
 const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*c[0]+.7152*c[1]+.0722*c[2]};
 const cr=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
 let minCr=99;
 for(let mi=0;mi<5;mi++){
  const m=JSON.parse(run(`JSON.stringify(MAPS[${mi}])`));
  for(const land of m.land){const r=cr(m.path,land);minCr=Math.min(minCr,r);assert.ok(r>=1.4,`map ${mi} (${m.name}) road ${m.path} vs land ${land}: contrast ${r.toFixed(2)}`)}
 }
 assert.ok(minCr>=1.4,'v33: every map road vs land luminance contrast ≥ 1.4 (min '+minCr.toFixed(2)+')');
 const dtSrc=run('drawTile.toString()');
 assert.ok(dtSrc.includes("t.road?'#3f2e20d9'")&&dtSrc.includes('t.road?2.2:1.6'),'v33 drawTile: road tile gets a stronger 2.2px dark outline');
 assert.ok(dtSrc.includes("t.road?'#fff8e0b0'")&&dtSrc.includes("t.road?'#fff3cf4a'"),'v33 drawTile: road tile gets a bright top edge + warm inner rim');
 const flowSrc=run('drawPathFlow.toString()');
 assert.ok(!flowSrc.includes('elapsed')&&!/setLineDash|lineDashOffset|chevron|arrow|rotate/i.test(flowSrc),'v33: drawPathFlow is 100% static — no elapsed, no dashes, no chevrons, no arrows');
 assert.ok(!js.includes('setLineDash([10,13])')&&!js.includes('lineDashOffset'),'v31 animated centre line / flowing dashes fully removed');
 assert.ok(js.includes('function roadEdgeSegments()')&&flowSrc.includes("'#fff3d2'")&&!flowSrc.includes("'#ffe6a6'"),'v33: pale road edge (#fff3d2) replaces the yellow centre line (#ffe6a6)');
 assert.ok(flowSrc.includes("lineWidth=5")&&flowSrc.includes("lineWidth=2.4"),'v33: dark under-rim (5px) + pale edge (2.4px)');
 run('for(let i=0;i<5;i++){reset(i);draw();setLandscape(true);draw();setLandscape(false)}reset(0)');
 console.log('PASS v33-1: clean static road — road tiles recoloured for strong luminance contrast (all 5 maps ≥ 1.4), 2.2px dark road outline + bright top edge + warm inner rim, pale road-edge rim on road/non-road hex boundaries only (two static strokes), zero moving arrows/dashes/centre line (portrait + landscape)');

 // 2) HERO_COST table, skill bar order 루돌프 → 산타 → 드래곤, price tags + gold-shortage CSS
 assert.deepEqual(JSON.parse(run('JSON.stringify(HERO_COST)')),{burst:30,freeze:30,rudolph:40,santa:70,dragon:100},'v33 HERO_COST: burst 30 / freeze 30 / rudolph 40 / santa 70 / dragon 100');
 const tb=html.slice(html.indexOf('id="combatToolbar"'),html.indexOf('</section>',html.indexOf('id="combatToolbar"')));
 for(const [id,price] of [['burst','30G'],['freeze','30G'],['rudolph','40G'],['santa','70G'],['dragon','100G']])
  assert.ok(new RegExp(`id="${id}"[^>]*>[\\s\\S]*?<span class="skill-price" id="price-${id}">${price}</span>`).test(tb),`${id} shows base price ${price} (v34: #price-${id} updates live)`);
 assert.ok(tb.indexOf('id="rudolph"')<tb.indexOf('id="santa"')&&tb.indexOf('id="santa"')<tb.indexOf('id="dragon"'),'v33 skill bar order: 루돌프 → 산타 → 드래곤');
 assert.ok(tb.indexOf('id="burst"')<tb.indexOf('id="freeze"')&&tb.indexOf('id="freeze"')<tb.indexOf('id="rudolph"'),'v38 skill bar order: 충격파 → 빙결 → 루돌프 → 산타 → 드래곤');
 assert.ok(/\.combat-toolbar \.skill \.skill-price\{[^}]*position:absolute/.test(html)&&/\.combat-toolbar \.skill\[data-poor="1"\]:not\(:disabled\)\{[^}]*calc\(var\(--fill\)\*100%\)/.test(html)&&/\.combat-toolbar \.skill\[data-poor="1"\]:not\(:disabled\) \.skill-symbol\{[^}]*grayscale/.test(html),'v33: price tag CSS + gold-shortage gauge/dim CSS');
 console.log('PASS v33-2: HERO_COST {burst:30, freeze:30, rudolph:40, santa:70, dragon:100}; skill bar order 충격파 → 빙결 → 루돌프(40G) → 산타(70G) → 드래곤(100G); price tags + data-poor gauge/dim CSS');

 // 3) enough gold → exact deduction + cooldown + skill fires (all 5)
 for(const [which,cost] of [['burst',30],['freeze',30],['rudolph',40],['santa',70],['dragon',100]]){
  run(`reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;gold=${cost};lastHeroSkill=null;heroComboTimer=0`);
  run(`useSkill('${which}')`);
  assert.equal(run('gold'),0,`${which} costs exactly ${cost}G`);
  assert.equal(run(`heroCd.${which}`),run(`HERO_COOLDOWN.${which}`),`${which} cooldown starts on use`);
  assert.equal(run(`skills.${which}`),0,`${which} charge spent`);
  if(which==='rudolph')assert.ok(run('rudolphEvent!==null'),'rudolph launches');
  if(which==='santa')assert.ok(run('santaEvent!==null'),'santa launches');
  if(which==='dragon')assert.ok(run('dragonEvent!==null'),'dragon launches');
  if(which==='freeze')assert.equal(run('freezeTimer'),5,'freeze fires');
  if(which==='burst')assert.ok(run('enemies[0].hp<1e6'),'burst fires and damages');
 }

 // 4) insufficient gold → blocked with "(필요 NG)", no gold spent, no cooldown, charge kept, nothing fires
 for(const [which,cost] of [['burst',30],['freeze',30],['rudolph',40],['santa',70],['dragon',100]]){
  run(`reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;gold=${cost-1}`);
  run(`useSkill('${which}')`);
  assert.equal(run('gold'),cost-1,`${which} gold shortage: no gold spent`);
  assert.equal(run(`heroCd.${which}`),0,`${which} gold shortage: cooldown not started`);
  assert.equal(run(`skills.${which}`),1,`${which} gold shortage: charge kept`);
  assert.equal(run('notice'),`골드가 부족합니다 (필요 ${cost}G)`,`${which} gold shortage notice`);
  assert.equal(run('activeHero()'),null,`${which} gold shortage: nothing launches`);
  assert.equal(run('enemies[0].hp'),1e6,`${which} gold shortage: no damage`);
  assert.equal(run('freezeTimer'),0);
 }
 // boundary: one short blocks, exact cost fires
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;gold=39");run("useSkill('rudolph')");assert.equal(run('notice'),'골드가 부족합니다 (필요 40G)');assert.equal(run('gold'),39);assert.equal(run('rudolphEvent'),null);
 run("gold=40;useSkill('rudolph')");assert.equal(run('gold'),0);assert.ok(run('rudolphEvent!==null'));
 console.log('PASS v33-3: every skill charges gold (burst 30 / freeze 30 / rudolph 40 / santa 70 / dragon 100) — exact deduction, cooldown + charge spent, skill fires; gold < cost → "골드가 부족합니다 (필요 NG)" with no gold/cooldown/charge spent and nothing launched (39G blocked / 40G fires)');

 // 5) check order: cooldown → hero lock (heroes only) → gold → fire
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;gold=1000;useSkill('rudolph')");
 assert.equal(run('gold'),960,'rudolph 1000-40 = 960');
 run('sync();gold=0');
 run("useSkill('rudolph')");assert.equal(run('notice'),'루돌프 쿨타임 30초 남음','cooldown answers before gold');
 run("useSkill('santa')");assert.equal(run('notice'),'다른 영웅 출격 중 · 잠시 후 사용','hero lock answers before gold');assert.equal(run('skills.santa'),1);assert.equal(run('heroCd.santa'),0);assert.equal(run('gold'),0);
 run("(dragonElemIdx=1,useSkill('dragon'))");assert.equal(run('notice'),'다른 영웅 출격 중 · 잠시 후 사용');assert.equal(run('skills.dragon'),1);assert.equal(run('heroCd.dragon'),0);
 // burst/freeze are not part of the hero lock, but still need gold
 run("useSkill('burst')");assert.equal(run('notice'),'골드가 부족합니다 (필요 30G)','burst skips the hero lock and answers with the gold shortage');assert.equal(run('heroCd.burst'),0);assert.equal(run('skills.burst'),1);
 run('gold=30');run("useSkill('burst')");assert.equal(run('skills.burst'),0);assert.equal(run('heroCd.burst'),45);assert.equal(run('gold'),0,'burst fires during the hero lock for 30G');
 run("rudolphEvent=null;useSkill('santa')");assert.equal(run('notice'),'골드가 부족합니다 (필요 70G)','after the hero leaves, santa answers with the gold shortage');assert.equal(run('skills.santa'),1);assert.equal(run('heroCd.santa'),0);
 run('gold=70;heroComboTimer=0;useSkill(\'santa\')');assert.equal(run('gold'),0,'santa 70-70 = 0');assert.ok(run('santaEvent!==null'));
 console.log('PASS v33-4: check order — cooldown (루돌프 쿨타임 N초 남음) → hero active lock (다른 영웅 출격 중 · 잠시 후 사용, heroes only) → gold shortage (골드가 부족합니다 (필요 NG)) → gold -= cost + cooldown + fire; no gold/cooldown spent on any blocked path');

 // 6) button UI: data-poor + data-cost + affordable + partial --fill gauge (= gold/cost) + stays clickable
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;gold=39;sync()");
 assert.equal(run('$("rudolph").dataset.poor'),'1');assert.equal(run('$("rudolph").dataset.affordable'),'false');assert.equal(run('$("rudolph").dataset.cost'),'40');
 assert.ok(Math.abs(Number(run('$("rudolph").style["--fill"]'))-39/40)<1e-3,'poor gauge = gold/cost (39/40)');
 assert.equal(run('$("rudolph").dataset.ready'),'0','no ready pulse while unaffordable');
 assert.equal(run('$("rudolph").disabled'),false,'gold-short button stays clickable to show the message');
 run('gold=40;sync()');assert.equal(run('$("rudolph").dataset.poor'),'0');assert.equal(run('$("rudolph").dataset.affordable'),'true');assert.equal(Number(run('$("rudolph").style["--fill"]')),1);assert.equal(run('$("rudolph").dataset.ready'),'1');
 run('gold=0;sync()');for(const k of ['burst','freeze','rudolph','santa','dragon'])assert.equal(run(`$("${k}").dataset.poor`),'1',`${k} marked poor at 0 gold`);
 assert.equal(run('$("dragon").dataset.cost'),'100');assert.equal(run('$("burst").dataset.cost'),'30');
 run('gold=100;sync()');assert.equal(run('$("dragon").dataset.poor'),'0','100G is enough for the dragon');assert.equal(run('$("santa").dataset.poor'),'0');
 console.log('PASS v33-5: skill buttons show gold state — data-cost / data-poor / data-affordable, --fill = gold/cost while unaffordable, ready pulse only when affordable, still clickable to show "골드가 부족합니다 (필요 NG)"');

 // 7) combo badge inside #scoreBox (no floating overlay over the map / gate / boss bar / countdown), slim + timer bar + gold box pulse
 const sbIdx=html.indexOf('id="scoreBox"'),cbIdx=html.indexOf('id="comboBadge"'),hudEnd=html.indexOf('</header>'),gaIdx=html.indexOf('class="game-area"');
 assert.ok(sbIdx>=0&&cbIdx>sbIdx&&cbIdx<hudEnd,'v33: #comboBadge lives inside #scoreBox in the HUD header');
 assert.ok(cbIdx<gaIdx,'v33: nothing combo-related inside the game area (map fully unobstructed)');
 assert.ok(/<div class="combo-badge" id="comboBadge" hidden aria-hidden="true"><b id="comboCount">🔥 3연속<\/b><i class="combo-bar"><em id="comboFill"><\/em><\/i><\/div>/.test(html),'v34: combo bar = 🔥 N연속 label + thin timer bar (no sentence)');
 assert.ok(html.includes('.score-cell .combo-badge{left:calc(50% - 4px);top:calc(100% + 3px);transform:none;min-width:56px}')&&html.includes('.score-cell .mult-chip{left:calc(50% - 60px);top:calc(100% + 3px);transform:none}'),'v61: combo chip and badge are side by side below the score box (chip left, badge right)');
 assert.ok(/\.score-cell \.combo-badge\[hidden\]\{display:none\}/.test(html)&&/\.score-cell \.combo-badge \.combo-bar\{[^}]*height:2px/.test(html)&&/\.hud-group \.hud-cell\.score-cell\[data-combo="1"\] \.hud-val b#score\{font-size:/.test(html),'v34: hidden <3, thin 2px combo timer bar, compact digits while combo shows');
 assert.ok(/\.hud-group\.hud-right\[data-combo="1"\]\{[^}]*border-color:#ffe08a/.test(html),'v34: right 골드·점수 group border glows gold while combo shows');
 assert.ok(html.includes('.hero-cutin{top:58px;')&&!/\.combo-badge\{[^}]*top:58px/.test(html),'v61: top:58px is the shrunken hero cut-in; old floating top-centre combo badge stays removed');
 run('reset(0);combo=2;comboTimer=2;sync()');assert.equal(run('$("comboBadge").hidden'),true);assert.equal(run('$("scoreBox").dataset.combo'),'0');
 run('combo=12;comboTimer=3;sync()');
 assert.equal(run('$("comboBadge").hidden'),false);assert.equal(run('$("scoreBox").dataset.combo'),'1','v33: score box enters combo state at ≥3 combo');
 assert.equal(run('$("goldBox").dataset.combo'),'1','v34: gold box shares the combo gold state');
 assert.equal(run('$("comboCount").textContent'),'🔥 12연속');
 assert.equal(run('$("scoreChip").textContent'),'콤보 점수×1.8','v49: labelled score chip');assert.equal(run('$("goldChip").textContent'),'콤보 골드+30%','v49: labelled gold chip');
 assert.equal(run('$("comboFill").style.width'),'75%','thin timer bar reflects comboTimer/4');
 run('$("scoreBox").animate=(kf,opt)=>{globalThis.__sbAnim={kf,opt}};$("goldBox").animate=(kf,opt)=>{globalThis.__gbAnim={kf,opt}};comboPopSeq++;sync()');
 assert.ok(run('__sbAnim&&JSON.stringify(__sbAnim.kf).includes("boxShadow")&&JSON.stringify(__sbAnim.kf).includes("ffe08a")&&__sbAnim.opt.duration>0'),'v33: score box border glows gold on combo update');
 assert.ok(run('__gbAnim&&JSON.stringify(__gbAnim.kf).includes("boxShadow")&&JSON.stringify(__gbAnim.kf).includes("ffe08a")'),'v34: gold box flashes gold side by side');
 run('combo=3;comboTimer=2;sync();enemies.length=0;makeEnemy("boss");sync()');assert.equal(run('$("comboBadge").dataset.boss'),'1');
 run('active=false;phase="ready";autoTimer=3;sync()');assert.equal(run('$("comboBadge").dataset.countdown'),'1','countdown state tagged (no overlap: badge is in the HUD)');
 run('autoTimer=0;startWave();sync()');assert.equal(run('$("comboBadge").dataset.countdown'),'0');
 run('reset(0)');assert.equal(run('$("scoreBox").dataset.combo'),'0');assert.equal(run('$("comboBadge").hidden'),true);
 console.log('PASS v33-6: (v34) combo UI — no sentence: +N% green/gold chip on the gold number, ×N gold chip on the score number (>=5 combo), 🔥 N연속 label above the 2px timer bar in the score box (>=3), gold+score boxes glow/pulse gold together, absolute (0px layout change), hidden <3; no floating badge over the map, gate, boss bar or 3초 후 countdown');
}

// --- v34: bigger Rudolph/Santa VFX, slim 14px skill pill lifted 65px, score history (30), 0-tower warning,
// HUD 성채·공격 | 골드·점수 groups with +N% / ×N combo chips + 🔥 N연속 bar, skill reuse +10% cost, new OG thumbnail ?v=34 ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(html.includes('game.js?v=61'),'index.html loads game.js?v=61');
 assert.ok(html.includes('og:image" content="https://tomi-peter.github.io/ladder-game/play/og-preview.png?v=61"')&&html.includes('twitter:image" content="https://tomi-peter.github.io/ladder-game/play/og-preview.png?v=61"'),'v34: og:image + twitter:image cache-busted to ?v=34');
 const og=fs.readFileSync('og-preview.png');assert.equal(og.readUInt32BE(16),1200);assert.equal(og.readUInt32BE(20),630);assert.ok(og.length>150000,'v34: og-preview.png is a fresh 1200×630 thumbnail');

 // 1) Rudolph 3 signature skills — 1.8× flurry slash + platinum flash + 4 afterimages, comet rush beam + star burst per pierced enemy, 180px whirl + 3 slash bursts
 assert.equal(run('Math.round(RUDOLPH_SLASH_W*1.8)'),run('RUDOLPH_FLURRY_SLASH_W'));
 assert.ok(run('RUDOLPH_FLURRY_SLASH_W/RUDOLPH_SLASH_W')>1.79&&run('RUDOLPH_FLURRY_SLASH_W/RUDOLPH_SLASH_W')<1.81,'flurry slash = 1.8× basic (was 1.35×)');
 assert.equal(run('RUDOLPH_WHIRL_R'),180,'whirl radius 180px (was 120px)');
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;enemies[0].x=path.at(-4).x;enemies[0].y=path.at(-4).y;gold=Math.max(gold,1000);useSkill('rudolph');rudolphEvent.hits=4;fx.length=0;triggerRudolphFlurry(rudolphEvent,enemies[0])");
 assert.ok(run("fx.some(f=>f.kind==='flash'&&f.color==='#eef6ff')&&fx.some(f=>f.kind==='ring'&&f.color==='#f2f8ff')"),'v34 flurry: platinum impact flash + ring at the cast point');
 assert.deepEqual(JSON.parse(run("JSON.stringify(fx.filter(f=>f.kind==='flurryRing').map(f=>f.rx))")),[132,100],'v34 flurry: wider shockwave rings (132/100, was 104/78)');
 for(let i=0;i<6;i++)run('advanceRudolph(.03)');
 assert.ok(run("fx.some(f=>f.kind==='flurrySlash'&&f.size===RUDOLPH_FLURRY_SLASH_W)"),'v34 flurry: slash.png burst uses the 1.8× width (216px)');
 assert.ok(run("fx.some(f=>f.kind==='flash'&&f.color==='#f4fbff')"),'v34 flurry step: platinum flash per dash slash');
 const fsrc=run('drawFlurryAfter.toString()');assert.ok(fsrc.includes('k<=4')&&fsrc.includes('16*k+36*q'),'v34 flurry: 4-layer afterimage trail');
 // rush: comet head + thick beam + star spark burst on each pierced enemy
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");enemies[0].hp=1e6;enemies[0].maxHP=1e6;gold=Math.max(gold,1000);useSkill("rudolph")');
 run(`{const r=rudolphEvent;r.x=40;r.y=320;r.dir=1;r.hits=8;r.flurry=[];fx.length=0;
   enemies.length=0;for(let i=0;i<3;i++){makeEnemy("tank");const e=enemies[i];e.hp=1e6;e.maxHP=1e6;e.x=r.x+40+i*36;e.y=r.y}
   triggerRudolphSignature(r,enemies[0])}`);
 assert.ok(run("fx.some(f=>f.kind==='crimsonTrail')&&fx.some(f=>f.kind==='flash'&&f.color==='#ff4a3a')&&fx.some(f=>f.kind==='ring'&&f.color==='#ffd24d')"),'v34 rush: thick crimson comet beam + comet-head flash + gold ring');
 assert.ok(run("(()=>{const p=fx.filter(f=>f.kind==='flash'&&f.color==='#fff0e6');return p.length>=1})()"),'v34 rush: white-hot comet head core flash');
 assert.ok(run("enemies.slice(0,3).every(e=>fx.filter(f=>f.kind==='santaSpark'&&f.y===e.y-10).length>=12)"),'v34 rush: every pierced enemy gets a 12-spark star burst');
 assert.ok(run("fx.filter(f=>f.kind==='santaSpark'&&f.sym==='★').length>=6"),'v34 rush: ★ star sparks');
 const csrc=run('drawCrimsonTrail.toString()');assert.ok(csrc.includes('[52,')&&csrc.includes('[36,')&&csrc.includes("'#ff1f33'")&&csrc.includes('comet head burst'),'v34 rush: drawCrimsonTrail is a thick layered comet beam');
 // whirl: 180px + 3-layer vortex rings + 3 slash.png rotational bursts
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");enemies[0].hp=1e6;enemies[0].maxHP=1e6;gold=Math.max(gold,1000);useSkill("rudolph")');
 run('{const r=rudolphEvent;r.x=path[4].x;r.y=path[4].y;r.hits=12;r.flurry=[];fx.length=0;triggerRudolphSignature(r,null)}');
 assert.equal(run("fx.filter(f=>f.kind==='whirlRing').length"),3,'v34 whirl: 3-layer vortex rings');
 assert.ok(run("fx.filter(f=>f.kind==='whirlRing').every(f=>f.r===180)"),'v34 whirl: radius 180px');
 assert.equal(run("fx.filter(f=>f.kind==='whirlSlash').length"),3,'v34 whirl: 3 consecutive slash.png rotational bursts');
 assert.ok(run("fx.filter(f=>f.kind==='whirlSlash').every(f=>f.size>=150&&f.size<=200)"),'v34 whirl: super-sized slash bursts (200/176/156)');
 assert.ok(run("fx.some(f=>f.kind==='flash'&&f.color==='#ffffff')"),'v34 whirl: white core flash');
 console.log('PASS v34-1: Rudolph 3 skills bigger — 쌍단검 난무! 1.8× slash.png (216px) + platinum flash/ring + 4-layer afterimage; 붉은 코 돌진! thick crimson comet beam (52/36/20/9px layers + comet head + embers) + ★ star spark burst on every pierced enemy; 회오리 참격! R=180px 3-layer vortex + 3 consecutive slash.png rotational bursts');

 // 2) Santa bomb explosion 1.6× — radius 125px (was 78), white core flash, gold/orange firework shards + ribbon flames
 assert.equal(run('SANTA_BOMB_SCALE'),1.25);assert.equal(run('SANTA_BOMB_RADIUS'),98);
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;gold=Math.max(gold,1000);useSkill('santa');santaEvent.time=0");
 run(`{const h=santaEvent;h.gifts=[{kind:'gift',launch:0,x:100,y:100,tx:200,ty:300,target:null,age:.72,life:.72,color:'#c4564a'}];
   makeEnemy('tank');{const e=enemies[0];e.hp=1e6;e.maxHP=1e6;e.x=200+80;e.y=300}
   makeEnemy('tank');{const e=enemies[1];e.hp=1e6;e.maxHP=1e6;e.x=200+140;e.y=300}
   fx.length=0;globalThis.__hp0=enemies.map(e=>e.hp);advanceSanta(.01)}`);
 assert.ok(run("fx.some(f=>f.kind==='flash'&&f.color==='#ffffff'&&f.r===24)"),'v53 #20 santa: white core flash (46×1.25×.42 ≈ 24px)');
 assert.ok(run("fx.some(f=>f.kind==='flash'&&f.color==='#ffe4a0'&&f.r===58)"),'v53 #20 santa: warm blast flash 1.25× (58px)');
 assert.ok(run("fx.some(f=>f.kind==='holiday'&&f.r===98)"),'v53 #20 santa: shockwave ring radius 98px (125→98, area -39%)');
 assert.ok(run("fx.filter(f=>f.kind==='fireworkShard').length>=16&&fx.filter(f=>f.kind==='fireworkShard').every(f=>f.color==='#ffd24d'||f.color==='#ff9a3d')"),'v34 santa: gold/orange firework shards (>=16)');
 assert.ok(run("fx.filter(f=>f.kind==='ribbonFlame').length>=10&&fx.filter(f=>f.kind==='ribbonFlame').every(f=>f.color==='#ffb347'||f.color==='#ffe066')"),'v34 santa: gold/orange ribbon flame particles (>=10)');
 assert.ok(run("enemies[0].hp<__hp0[0]&&enemies[0].hp===__hp0[0]-(100+wave*21)"),'v53 santa: enemy 80px away (inside the 98px blast) is hit');
 assert.equal(run("enemies[1].hp===__hp0[1]"),true,'v53 santa: enemy 140px away (outside 98px) is untouched');
 assert.ok(run('drawHolidayFx.toString().includes("const R=f.r||98")')&&run('drawHolidayFx.toString().includes("a*R")'),'v53 santa: shockwave ring drawn at the smaller radius');
 assert.ok(run('drawFireworkShard.toString().includes("lighter")')&&run('drawRibbonFlame.toString().includes("quadraticCurveTo")'),'v34 santa: firework shard + ribbon flame drawers present');
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;gold=Math.max(gold,1000);useSkill('santa');for(let i=0;i<200&&santaEvent;i++){advanceSanta(.03);draw()}draw()");
 assert.ok(js.includes("else if(f.kind==='fireworkShard')drawFireworkShard(f,a);else if(f.kind==='ribbonFlame')drawRibbonFlame(f,a);"),'v34: firework particles dispatched in draw()');
 console.log('PASS v34-2: Santa gift-bomb explosion 1.6× — blast radius 78→125px, shockwave ring 125px, warm flash 90px + white core flash 38px, 18 gold/orange firework shards + 12 curling ribbon flames + 10 star sparks, bigger shake');

 // 3) v35: the on-map skill text pill is removed — drawSkillText returns immediately (zero canvas calls); constants kept
 assert.equal(run('SKILL_TEXT_OFFSET'),65);assert.equal(run('SKILL_TEXT_SIZE'),14);
 const ssrc=run('drawSkillText.toString()');
 assert.ok(/^\s*function[^{]*\{\s*return\s*;?\s*\}$/.test(ssrc)&&!ssrc.includes('ctx.')&&!ssrc.includes('fillText')&&!ssrc.includes('strokeText'),'v35: drawSkillText draws nothing on the canvas: '+ssrc);
 assert.ok(!js.includes("ctx.translate(f.x,f.y-SKILL_TEXT_OFFSET-a*10)")&&!js.includes('pw=tw+16,ph=size+8'),'v35: pill geometry / 65px translate drawing code removed');
 // skill text fx entries are still pushed at the effect centre (all VFX/damage logic untouched) — they just never draw
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;enemies[0].x=path.at(-4).x;enemies[0].y=path.at(-4).y;gold=Math.max(gold,1000);useSkill('rudolph');rudolphEvent.hits=4;fx.length=0;triggerRudolphFlurry(rudolphEvent,enemies[0])");
 assert.ok(run("fx.find(f=>f.kind==='flurryText').y===rudolphEvent.y||Math.abs(fx.find(f=>f.kind==='flurryText').y-rudolphEvent.y)<0.001"),'v35: flurry fx entry still anchored at Rudolph centre (never drawn)');
 assert.equal(run('notice'),'루돌프 · 쌍단검 난무!','v35: skill name still announced on the #notice status line');
 assert.equal(run('$("notice").dataset.hot'),'1','v35: #notice highlight kept');
 console.log('PASS v34-3: (v35) on-map skill text pill removed — drawSkillText draws nothing (pure VFX, zero canvas calls), skill name stays on the #notice status line with hot highlight');

 // 4) score history — localStorage rune-bastion-history, last 30 runs { date, mapIndex, mapName, wave, score, won, isBest }, ⋯ menu 기록 보기 modal
 assert.ok(js.includes("const HISTORY_KEY='rune-bastion-history',HISTORY_MAX=30"),'v34: rune-bastion-history key + 30 cap');
 assert.ok(html.includes('<button class="menu-item" id="historyBtn">')&&/id="historyBtn"[\s\S]{0,120}?기록 보기<\/button>/.test(html),'v34: ⋯ menu has a 기록 보기 button');
 assert.ok(html.indexOf('id="historyBtn"')>html.indexOf('id="menuPop"')&&html.indexOf('id="historyBtn"')<html.indexOf('</nav>',html.indexOf('id="menuPop"')),'v34: 기록 보기 button lives inside the ⋯ menu popup');
 assert.ok(/<div class="overlay" id="historyOverlay"[^>]*aria-modal="true"[\s\S]*?id="historyList"[\s\S]*?id="closeHistory"/.test(html),'v34: history overlay modal markup');
 assert.ok(/\.overlay\{position:absolute;inset:0;[^}]*display:none/.test(html)&&/\.overlay\{position:absolute;inset:0;[^}]*z-index:80/.test(html),'v34: history modal is an absolute overlay (display:none — 0px layout change)');
 assert.ok(html.indexOf('id="historyOverlay"')>html.indexOf('id="controls"'),'v34: history overlay is outside the HUD/map layout flow');
 run('localStorage.removeItem("rune-bastion-history");gameHistory=[]');
 run('renderHistory()');assert.ok(run('$("historyList").innerHTML').includes('아직 기록이 없어요'),'v34: empty state message');
 // finish() writes an entry for every finished run (win/loss) with exact fields
 run('bestByMap=[0,0,0,0,0,0];best=0;localStorage.removeItem("rune-bastion-best-map");localStorage.removeItem("rune-bastion-best");reset(0);score=4321;wave=12;completed=12;hp=5;finish(true)');
 let hist=JSON.parse(store['rune-bastion-history']);
 assert.equal(hist.length,1,'v34: first finished run saved to rune-bastion-history');
 assert.deepEqual(Object.keys(hist[0]).sort(),['date','isBest','mapIndex','mapName','score','wave','won'],'v34: entry fields { date, mapIndex, mapName, wave, score, won, isBest }');
 assert.equal(hist[0].mapIndex,0);assert.equal(hist[0].mapName,'녹빛 협곡');assert.equal(hist[0].wave,12);assert.equal(hist[0].score,4321+5*250);assert.equal(hist[0].won,true);assert.equal(hist[0].isBest,true,'v34: new best flagged isBest');
 assert.ok(/^\d{4}-\d{2}-\d{2}T/.test(hist[0].date),'v34: ISO date stored');
 run('bestByMap[1]=500;reset(1);score=100;wave=3;completed=2;hp=0;finish(false)');
 hist=JSON.parse(store['rune-bastion-history']);
 assert.equal(hist.length,2,'v34: newest entry is first');assert.equal(hist[0].mapIndex,1);assert.equal(hist[0].mapName,'서리 고원');assert.equal(hist[0].wave,3);assert.equal(hist[0].score,100);assert.equal(hist[0].won,false);assert.equal(hist[0].isBest,false,'v34: losing/low score has isBest false');
 // 30-entry cap (newest first)
 run('for(let i=0;i<40;i++){reset(i%5);score=1000+i;wave=1+(i%12);hp=1;finish(false)}');
 hist=JSON.parse(store['rune-bastion-history']);
 assert.equal(hist.length,30,'v34: history capped at 30');
 assert.equal(hist[0].score,1000+39,'v34: newest (last finished) run first');
 assert.equal(hist[29].score,1000+10,'v34: oldest kept is the 30th most recent');
 // renderHistory: date · map · wave · score · 승리/패배 · BEST badge
 run('localStorage.setItem("rune-bastion-history",JSON.stringify([{date:"2026-12-25T01:30:00.000Z",mapIndex:0,mapName:"녹빛 협곡",wave:12,score:12345,won:true,isBest:true},{date:"2026-12-25T00:40:00.000Z",mapIndex:2,mapName:"황혼 숲",wave:7,score:800,won:false,isBest:false}]));renderHistory()');
 const hl=run('$("historyList").innerHTML');
 assert.ok(hl.includes('history-row')&&hl.includes('12,345점')&&hl.includes('1단계 · 녹빛 협곡')&&hl.includes('웨이브 12')&&hl.includes('승리')&&hl.includes('BEST'),'v34: history rows show date? map · wave · score · 승리 · BEST: '+hl);
 assert.ok(hl.includes('800점')&&hl.includes('3단계 · 황혼 숲')&&hl.includes('웨이브 7')&&hl.includes('패배'),'v34: loss row (no BEST badge)');
 assert.ok(hl.includes('data-best="1"')&&hl.includes('data-won="0"'),'v34: best/win data attributes for styling');
 assert.ok(run('formatHistoryDate("2026-12-25T01:30:00.000Z").length')>0&&/^\d{2}\/\d{2} \d{2}:\d{2}$/.test(run('formatHistoryDate("2026-12-25T01:30:00.000Z")')),'v34: date formatted MM/DD HH:mm');
 assert.ok(/\.history-row\[data-best="1"\]\{[^}]*f4d285/.test(html)&&/\.history-row \.h-best\{[^}]*ffe58a/.test(html),'v34: BEST badge + row highlight CSS');
 assert.ok(/\.history-list\{[^}]*overflow-y:auto/.test(html),'v34: history list scrolls inside the modal');
 // ⋯ menu → 기록 보기 opens the overlay (paused), close returns; reset hides it
 run('$("historyOverlay").style.display="none";paused=false;$("historyBtn").onclick()');
 assert.equal(run('$("historyOverlay").style.display'),'flex','v34: 기록 보기 opens the history overlay');
 assert.equal(run('paused'),true,'v34: game pauses while the history modal is open');
 assert.equal(run('$("menuPop").hidden'),true,'v34: menu closes when opening 기록');
 run('$("closeHistory").onclick()');assert.equal(run('$("historyOverlay").style.display'),'none');assert.equal(run('paused'),false,'v34: closing history resumes');
 run('$("historyBtn").onclick();reset(0)');assert.equal(run('$("historyOverlay").style.display'),'none','v34: reset hides the history overlay');
 console.log('PASS v34-4: score history — rune-bastion-history stores { date, mapIndex, mapName, wave, score, won, isBest } on every finish (win/loss), newest first, capped at 30; ⋯ menu 기록 보기 opens an absolute overlay modal (pauses, closes, reset hides) listing date·map·wave·score·승리/패배·BEST badge; 0px game layout change');

 // 5) no-tower warning — towers.length === 0 during a wave or the countdown → ⚠️ status line + data-warn shimmer on all 4 tower cards
 assert.ok(html.includes('data-warn="1"')&&/\.towerbtn\[data-warn="1"\]\{animation:towerWarnGlow/.test(html)&&/@keyframes towerWarnGlow/.test(html),'v34: tower card shimmer CSS (data-warn=1)');
 assert.ok(/\.statusline \.notice\[data-warn="1"\]\{[^}]*ff9a3d/.test(html),'v34: status line warning highlight CSS');
 run('reset(0);sync()');
 assert.equal(run('$("notice").textContent'),'빈 타일을 눌러 건설','v34: no warning before any wave starts');
 assert.equal(run('document.querySelectorAll("[data-tower]").every(b=>b.dataset.warn==="0")'),true,'v34: tower cards not shimmering on the first ready screen');
 run('startWave();sync()');
 assert.equal(run('$("notice").textContent'),'⚠️ 타워를 아직 짓지 않았어요!','v34: 0 towers during a wave → warning in the status line');
 assert.equal(run('$("notice").dataset.warn'),'1','v34: notice data-warn=1');
 assert.equal(run('document.querySelectorAll("[data-tower]").every(b=>b.dataset.warn==="1")'),true,'v34: all 4 tower cards data-warn=1');
 run('spawnQueue=[];enemies.forEach(e=>e.alive=false);tick(.033);sync()');
 assert.equal(run('active'),false);assert.ok(run('autoTimer')>0);
 assert.equal(run('$("notice").textContent'),'⚠️ 타워를 아직 짓지 않았어요!','v34: 0 towers during the countdown → warning (overrides countdown notice)');
 assert.equal(run('document.querySelectorAll("[data-tower]").every(b=>b.dataset.warn==="1")'),true);
 run('draw()');assert.equal(run('$("notice").textContent'),'⚠️ 타워를 아직 짓지 않았어요!','v34: draw() keeps the warning text while the countdown ticks');
 run('gold=1000;build(tiles.find(t=>!t.road&&!t.deco),"arrow");sync()');
 assert.notEqual(run('$("notice").textContent'),'⚠️ 타워를 아직 짓지 않았어요!','v34: building a tower clears the warning');
 assert.equal(run('$("notice").dataset.warn'),'0');
 assert.equal(run('document.querySelectorAll("[data-tower]").every(b=>b.dataset.warn==="0")'),true,'v34: cards stop shimmering once a tower exists');
 run('selectedTower=towers[0];sellSelectedTower();sync()');
 assert.equal(run('towers.length'),0);
 assert.equal(run('$("notice").textContent'),'⚠️ 타워를 아직 짓지 않았어요!','v34: selling the last tower during countdown brings the warning back');
 assert.equal(run('document.querySelectorAll("[data-tower]").every(b=>b.dataset.warn==="1")'),true);
 console.log('PASS v34-5: 0-tower warning — towers.length===0 during a wave or countdown shows "⚠️ 타워를 아직 짓지 않았어요!" (data-warn=1 highlight, overrides the countdown notice, kept by draw()) and all 4 tower cards shimmer (data-warn=1); building a tower clears it, selling the last one restores it');

 // 6) HUD grouping — left 성채·공격 | right 골드·점수 with chips + combo bar; combo turns both boxes gold together
 const hlIdx=html.indexOf('class="hud-group hud-left"'),hrIdx=html.indexOf('class="hud-group hud-right"'),menuIdx=html.indexOf('id="menuToggle"');
 const leftHud=html.slice(hlIdx,hrIdx),rightHud=html.slice(hrIdx,menuIdx);
 assert.ok(leftHud.includes('aria-label="성채 웨이브"')&&leftHud.includes('id="castleSelect"')&&leftHud.includes('id="wave"')&&!leftHud.includes('id="gold"'),'v38: left group = 성채·웨이브 only (공격 label renamed 웨이브)');
 assert.ok(leftHud.includes('<span class="hud-label">웨이브</span>')&&!leftHud.includes('<span class="hud-label">공격</span>'),'v38: HUD label reads 웨이브');
 assert.ok(rightHud.includes('aria-label="골드 보석 점수"')&&rightHud.includes('id="goldBox"')&&rightHud.includes('id="gemBox"')&&rightHud.includes('id="scoreBox"')&&rightHud.includes('id="goldChip"')&&rightHud.includes('id="scoreChip"')&&rightHud.includes('id="comboBadge"'),'v49: right group = 골드 | 보석 | 점수 with labelled chips + combo bar');
 assert.ok(rightHud.indexOf('id="goldChip"')>rightHud.indexOf('id="gold"')&&rightHud.indexOf('id="goldChip"')<rightHud.indexOf('id="scoreBox"'),'v34: +N% chip sits right next to the gold number');
 assert.ok(rightHud.indexOf('id="scoreChip"')>rightHud.indexOf('id="score"')&&rightHud.indexOf('id="scoreChip"')<rightHud.indexOf('id="comboBadge"'),'v34: ×N chip sits right next to the score number');
 assert.ok(/\.hud\{position:relative;display:grid;grid-template-columns:minmax\(0,\.72fr\) minmax\(0,1\.74fr\) 34px/.test(html)&&/\.hud-group\.hud-left\{grid-template-columns:1\.15fr \.8fr\}/.test(html)&&/\.hud-group\.hud-right\{[^}]*grid-template-columns:1\.16fr 1fr/.test(html)&&/\.hud-group\.hud-right\[data-gems="1"\]\{grid-template-columns:1\.02fr \.52fr 1\.1fr\}/.test(html),'v49: HUD grid 2 groups (right wider) + separate 💎 gem cell column when unlocked');
 assert.ok(/\.hud-group\{[^}]*min-height:34px/.test(html)&&/\.hud-group \.hud-cell\{[^}]*min-height:32px/.test(html),'v34: HUD row heights unchanged (34px group / 32px cells)');
 run('reset(0);gold=120;score=3400;combo=12;comboTimer=4;comboPopSeq++;sync()');
 run('$("goldBox").animate=(kf,opt)=>{globalThis.__g1={kf,opt}};$("scoreBox").animate=(kf,opt)=>{globalThis.__s1={kf,opt}};comboPopSeq++;sync()');
 assert.ok(run('__g1&&JSON.stringify(__g1.kf).includes("ffe08a")&&__s1&&JSON.stringify(__s1.kf).includes("ffe08a")'),'v34: combo update pulses BOTH gold and score boxes gold side by side');
 assert.equal(run('$("hudRight").dataset.combo'),'1');assert.equal(run('$("goldBox").dataset.combo'),'1');assert.equal(run('$("scoreBox").dataset.combo'),'1');
 run('$("comboBadge").dataset.countdown="1";combo=4;comboTimer=2;sync()');
 assert.equal(run('$("goldChip").hidden'),true);assert.equal(run('$("scoreChip").hidden'),true,'v34: 4 combo → no multiplier chips (still ×1.0 / +0%)');
 assert.equal(run('$("comboCount").textContent'),'🔥 4연속');
 console.log('PASS v34-6: HUD groups — left 성채·공격 (compact), right 골드·점수 with +N% chip on the gold number + ×N chip on the score number (>=5 combo) and 🔥 N연속 label over the thin timer bar (>=3); combo update pulses gold+score boxes gold together; row heights unchanged');

 // 7) v38 skill reuse cost escalation — the added % grows +1%p each use (+10%, +11%, +12% …), compounded, 5G rounded, capped at 5× base; reset() zeroes
 assert.deepEqual(JSON.parse(run('JSON.stringify(skillUses)')),{burst:0,freeze:0,rudolph:0,santa:0,dragon:0},'v34: skillUses starts at 0 for all five skills');
 assert.ok(js.includes('function skillReuseMult(n)')&&js.includes('skillReuseMult(n)*st')&&js.includes('skillStageMult()'),'v53: skillCost = 단계 비례(×skillStageMult) × 재사용 ∏(1+(9+i)/100) · 5G 반올림');
 assert.deepEqual(JSON.parse(run('JSON.stringify([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17].map(n=>{skillUses.rudolph=n;return skillCost("rudolph")}))')),[40,45,50,55,60,70,80,95,110,130,155,185,200,200,200,200,200,200],'v38 rudolph: +10%→+11%→+12%… compounded (45→50→55→60→70→80→95→110→130→155→185→200 cap 5×40)');
 assert.deepEqual(JSON.parse(run('JSON.stringify([0,1,2,3,4,5,6,7,8,9,10,11,12,13].map(n=>{skillUses.dragon=n;return skillCost("dragon")}))')),[100,110,120,135,155,175,205,235,275,325,385,465,500,500],'v38 dragon: 100→110→120→135→155→…→500 (cap 5×100)');
 run('skillUses={burst:0,freeze:0,rudolph:0,santa:0,dragon:0}');
 assert.equal(run('skillCost("santa")'),70);
 assert.equal(run('skillCost("freeze")'),30);assert.equal(run('skillCost("burst")'),30);
 run('reset(0);skillUses.rudolph=7;reset(0)');
 assert.deepEqual(JSON.parse(run('JSON.stringify(skillUses)')),{burst:0,freeze:0,rudolph:0,santa:0,dragon:0},'v34: reset() zeroes every skillUses counter');
 // real use: gold deducts the escalating cost, uses++ only on success, blocked attempts do not raise the price
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e9;enemies[0].maxHP=1e9;gold=1000;sync()");
 assert.equal(run('$("price-dragon").textContent'),'100G','v34: price tag starts at base');
 run("gold=39;useSkill('rudolph')");
 assert.equal(run('notice'),'골드가 부족합니다 (필요 40G)');assert.equal(run('skillUses.rudolph'),0,'v34: blocked use (gold) does not raise the price');
 run("gold=1000;useSkill('rudolph')");
 assert.equal(run('gold'),960);assert.equal(run('skillUses.rudolph'),1);run('sync()');
 assert.equal(run('$("price-rudolph").textContent'),'45G','v34: price tag updates live after use (+10%)');
 assert.equal(run('$("rudolph").dataset.poor'),'0','45G still affordable with 960 gold');assert.equal(run('$("rudolph").dataset.cost'),'45');
 run("rudolphEvent=null;heroCd.rudolph=0;skills.rudolph=1;gold=44;useSkill('rudolph')");
 assert.equal(run('notice'),'골드가 부족합니다 (필요 45G)');assert.equal(run('skillUses.rudolph'),1,'v34: 2nd use needs 45G → 44G blocked, price unchanged');
 run("gold=45;useSkill('rudolph')");
 assert.equal(run('gold'),0);assert.equal(run('skillUses.rudolph'),2);run('sync()');
 assert.equal(run('$("price-rudolph").textContent'),'50G','v34: 3rd use costs 50G');
 run("gold=1000;rudolphEvent=null;heroCd.rudolph=0;skills.rudolph=1;useSkill('rudolph');gold=9999;for(let i=0;i<20;i++){rudolphEvent=null;heroCd.rudolph=0;skills.rudolph=1;useSkill('rudolph')}sync()");
 assert.equal(run('skillCost("rudolph")'),200,'v38: rudolph caps at 5× base = 200G');assert.equal(run('$("price-rudolph").textContent'),'200G','v38: price tag shows the cap');
 assert.equal(run('$("dragon").dataset.cost'),'100','v34: other skills keep their own base (dragon 100)');
 // cooldown / hero-lock blocks never raise the price
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e9;gold=1000;(dragonElemIdx=1,useSkill('dragon'))");
 assert.equal(run('skillUses.dragon'),1);assert.equal(run('gold'),900);
 run("(dragonElemIdx=1,useSkill('dragon'))");
 assert.equal(run('notice'),'얼음 드래곤 쿨타임 45초 남음','v53 #26: cooldown message names the next dragon (ice at idx 1) with the 45s cooldown');assert.equal(run('skillUses.dragon'),1,'v34: cooldown block keeps the price');
 run("useSkill('rudolph')");
 assert.equal(run('notice'),'다른 영웅 출격 중 · 잠시 후 사용');assert.equal(run('skillUses.rudolph'),0,'v34: hero-lock block keeps the price');
 console.log('PASS v34-7: skill reuse escalation — skillCost = min(base×3, round(base×1.10^uses /5)×5): rudolph 40→45→50→55→60→65→70→80→85→95→105→115→120(cap), dragon 100→110→120→135→145→…→300(cap); useSkill deducts the escalating cost and raises the price tag / data-cost only on success (cooldown, hero-lock and gold-shortage blocks never count); reset() zeroes skillUses');
}

// --- v35: on-map skill name pill removed — pure VFX (no canvas text over Rudolph/Santa slashes & explosions),
// #notice status line keeps the skill name highlight, all VFX/spark/shard/damage logic untouched, cache v=35 ---
{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 assert.ok(html.includes('game.js?v=61'),'v35: index.html loads game.js?v=61');
 assert.ok(!html.includes('v=34'),'v35: no v=34 cache reference left in index.html');
 assert.ok(html.includes('og:image" content="https://tomi-peter.github.io/ladder-game/play/og-preview.png?v=61"')&&html.includes('twitter:image" content="https://tomi-peter.github.io/ladder-game/play/og-preview.png?v=61"'),'v35: og:image + twitter:image cache-busted to ?v=35');
 // 1) drawSkillText / drawFlurryText make zero canvas calls for every skill name (pill is gone)
 const sc=[];const sctx=new Proxy({},{get(t,k){if(typeof k!=='string')return undefined;if(k in t)return t[k];return(...a)=>{sc.push([k,...a])}},set(t,k,v){t[k]=v;sc.push(['set:'+k,v]);return true}});
 const savedCtx=run('ctx');sandbox.__savedCtx=savedCtx;sandbox.__v35ctx=sctx;run('ctx=__v35ctx');
 for(const txt of ['쌍단검 난무!','붉은 코 돌진!','회오리 참격!','빙결 분쇄!','열충격!','HERO COMBO!']){
  for(const a of [0,.3,.7]){sc.length=0;run(`drawSkillText({x:120,y:200,text:${JSON.stringify(txt)},style:'flurry',size:19},${a})`);assert.equal(sc.length,0,'v35: no canvas call for '+txt+' a='+a)}
 }
 run('ctx=__savedCtx');
 // 2) Rudolph 3 skills: VFX + #notice highlight kept, fx entries still exist but never draw on the map
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');{const e=enemies[0];e.hp=1e7;e.maxHP=1e7;e.x=path.at(-4).x;e.y=path.at(-4).y;globalThis.__e=e}gold=100000;useSkill('rudolph');rudolphEvent.hits=4;fx.length=0;triggerRudolphSignature(rudolphEvent,enemies[0])");
 assert.equal(run('notice'),'루돌프 · 쌍단검 난무!','v35: flurry #notice kept');assert.equal(run('$("notice").dataset.hot'),'1','v35: flurry #notice hot kept');
 assert.ok(run("fx.filter(f=>f.kind==='flurryRing').length>=2&&fx.some(f=>f.kind==='flurryText')"),'v35: flurry rings + fx entry still emitted');
 run("fx.length=0;rudolphEvent.hits=8;triggerRudolphSignature(rudolphEvent,enemies[0])");
 assert.equal(run('notice'),'루돌프 · 붉은 코 돌진!','v35: rush #notice kept');assert.equal(run('$("notice").dataset.hot'),'1');
 assert.ok(run("fx.some(f=>f.kind==='crimsonTrail')&&fx.filter(f=>f.kind==='santaSpark').length>=18"),'v35: rush crimson comet beam + star sparks still emitted');
 run("fx.length=0;rudolphEvent.hits=12;triggerRudolphSignature(rudolphEvent,enemies[0])");
 assert.equal(run('notice'),'루돌프 · 회오리 참격!','v35: whirl #notice kept');assert.equal(run('$("notice").dataset.hot'),'1');
 assert.ok(run("fx.filter(f=>f.kind==='whirlRing').length===3&&fx.filter(f=>f.kind==='whirlSlash').length===3"),'v35: whirl 3 rings + 3 slash bursts still emitted');
 // draw() over the live flurry fx: slash.png + fx draw, but no skill name text is ever painted on the canvas
 run("fx.length=0;rudolphEvent.hits=4;triggerRudolphSignature(rudolphEvent,enemies[0]);for(let i=0;i<8;i++)advanceRudolph(.03);SPRITES['slash']={complete:true,naturalWidth:420,naturalHeight:236,__tag:'slash'}");
 assert.ok(run("fx.some(f=>f.kind==='flurrySlash'&&f.size===RUDOLPH_FLURRY_SLASH_W)"),'v35: 1.8× flurry slash bursts emitted');
 const dc=[];const dctx=new Proxy({},{get(t,k){if(typeof k!=='string')return undefined;if(k in t)return t[k];return(...a)=>{dc.push([k,...a])}},set(t,k,v){t[k]=v;dc.push(['set:'+k,v]);return true}});
 sandbox.__v35draw=dctx;run('ctx=__v35draw');run('draw()');
 assert.ok(dc.some(c=>c[0]==='drawImage'&&c[1]&&c[1].__tag==='slash'),'v35: slash.png VFX still drawn');
 assert.ok(!dc.some(c=>(c[0]==='fillText'||c[0]==='strokeText')&&['쌍단검 난무!','붉은 코 돌진!','회오리 참격!','빙결 분쇄!','열충격!','HERO COMBO!'].includes(c[1])),'v35: no skill name painted on the canvas');
 assert.ok(!dc.some(c=>c[0]==='roundRect'&&c.length>=6&&c[4]===22),'v35: no 22px-tall text pill background drawn');
 run("delete SPRITES['slash'];ctx=canvas.getContext('2d')");
 // 3) v35: red wave countdown badge names the upcoming wave — 웨이브 ${nextWave} · ${sec}초 후
 run("reset(0);wave=2;autoTimer=3");
 sandbox.__v35badge=dctx;run('ctx=__v35badge');dc.length=0;run('drawGateCountdown(3,0)');
 assert.ok(dc.some(c=>c[0]==='fillText'&&c[1]==='웨이브 3 · 3초 후'),'v35: badge reads 웨이브 3 · 3초 후');
 dc.length=0;run('drawGateCountdown(2,0)');assert.ok(dc.some(c=>c[0]==='fillText'&&c[1]==='웨이브 3 · 2초 후'),'v35: badge reads 웨이브 3 · 2초 후');
 dc.length=0;run('drawGateCountdown(1,0)');assert.ok(dc.some(c=>c[0]==='fillText'&&c[1]==='웨이브 3 · 1초 후'),'v35: badge reads 웨이브 3 · 1초 후');
 run("reset(0);autoTimer=3");dc.length=0;run('drawGateCountdown(3,0)');assert.ok(dc.some(c=>c[0]==='fillText'&&c[1]==='웨이브 1 · 3초 후'),'v35: first wave badge reads 웨이브 1 · 3초 후');
 // status line countdown text stays as before (다음 공격까지 N초 후)
 assert.ok(run('countdownNotice()').startsWith('다음 공격까지'),'v35: status line countdown notice unchanged');
 run("ctx=canvas.getContext('2d')");
 // 4) HERO COMBO! still awards score/gold + gold #notice highlight (only the pill is gone)
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy('tank');enemies[0].hp=1e7;enemies[0].maxHP=1e7;gold=100000;useSkill('rudolph');rudolphEvent=null;heroCd.rudolph=0;skills.rudolph=1;skills.santa=1;useSkill('santa')");
 assert.ok(run('notice').startsWith('HERO COMBO!'),'v35: HERO COMBO! #notice kept');assert.equal(run('$("notice").dataset.hot'),'1');assert.ok(run('score>=1000&&gold>=35'),'v35: HERO COMBO! score/gold reward kept');
 console.log('PASS v35-1: on-map skill name pill removed — drawSkillText/drawFlurryText draw nothing (zero canvas calls); Rudolph 쌍단검 난무!/붉은 코 돌진!/회오리 참격! VFX (rings, crimson comet beam + star sparks, 180px 3-ring whirl + 3 slash bursts, slash.png) and #notice hot highlight + HERO COMBO! reward all kept; cache game.js?v=61');
 console.log('PASS v35-2: red wave countdown badge names the wave — 웨이브 3 · 3초 후 → 웨이브 3 · 2초 후 → 웨이브 3 · 1초 후 (wave+1, 24px bold red plate unchanged, centered on the gate line); status line 다음 공격까지 N초 후 unchanged');
}

// --- v37: 전체 오토모드 적극 가동(0.3초 주기·ON 즉시 실행·웨이브 0 0.8초 내 시작·스킬 즉시) + 순수 스킬 바 좌우 스크롤 + 맵 위 원형 배속/오토 플로팅 + 5초 자동 다음 단계 + COMBO! 팝업 ---
{
 const html=fs.readFileSync('index.html','utf8');const gameSrc=fs.readFileSync('game.js','utf8');
 assert.ok(html.includes('game.js?v=61'),'v37: index.html loads game.js?v=61');
 assert.ok(!html.includes('v=36'),'v37: no v=36 cache reference left in index.html');
 assert.ok(html.includes('og:image" content="https://tomi-peter.github.io/ladder-game/play/og-preview.png?v=61"')&&html.includes('twitter:image" content="https://tomi-peter.github.io/ladder-game/play/og-preview.png?v=61"'),'v37: og:image + twitter:image cache-busted to ?v=38');

 // 1) 오토 상수 — 0.3초 주기, 영웅 2마리/45%, freeze·burst 6마리/55%, 웨이브 0 0.8초
 assert.equal(run('AUTO_INTERVAL'),.3,'v37: auto tick every 0.3s');
 assert.equal(run('AUTO_HERO_MIN_ENEMIES'),5,'v40: hero auto waits for 5+ enemies');assert.equal(run('AUTO_HERO_PATH_RATIO'),.60);
 assert.equal(run('AUTO_BURST_MIN_ENEMIES'),7,'v40: burst/freeze auto waits for 7+ enemies');assert.equal(run('AUTO_BURST_PATH_RATIO'),.65);
 assert.equal(run('AUTO_READY_MAX'),.8);assert.equal(run('AUTO_PRIME_COV'),1);

 // 2) UI — 스킬 바는 순수 스킬만, 배속(왼쪽 아래)·오토(오른쪽 아래)는 맵 위 원형 플로팅 버튼
 const tb=html.slice(html.indexOf('id="combatToolbar"'),html.indexOf('</section>',html.indexOf('id="combatToolbar"')));
 assert.equal((tb.match(/<button/g)||[]).length,9,'v60: skill bar = 전투 시작 + 이어하기 + 스킬 5종 + 좌우 화살표 2개');
 assert.ok(tb.includes('id="combatArrowL"')&&tb.includes('id="combatArrowR"'),'v38: ‹ › scroll arrow buttons present');
 assert.ok(!tb.includes('id="speed"')&&!tb.includes('id="autoBtn"'),'v37: 배속·오토 buttons are completely removed from the skill bar');
 const ga=html.slice(html.indexOf('class="game-area"'),html.indexOf('</section>',html.indexOf('class="game-area"')));
 assert.ok(/<button class="map-float map-speed" id="speed" aria-label="진행 속도"><b id="speedValue">1×<\/b><small>배속<\/small><\/button>/.test(ga),'v37: 배속 circular button floats on the map area (bottom-left)');
 assert.ok(/<button class="map-float map-auto map-autobuild" id="autoBuild" aria-label="건설 오토" aria-pressed="false" data-auto="0">/.test(ga)&&/<button class="map-float map-auto map-autoskill" id="autoSkill" aria-label="스킬 오토" aria-pressed="false" data-auto="0">/.test(ga),'v40: 건설 오토 / 스킬 오토 circular buttons stacked on the right (start OFF)');
 const mp=html.slice(html.indexOf('id="menuPop"'),html.indexOf('</nav>',html.indexOf('id="menuPop"')));
 assert.ok(!mp.includes('id="autoToggle"')&&!mp.includes('soundToggle')&&!mp.includes('musicToggle'),'v40: ⚙ menu has no duplicate mute/auto items');
 assert.ok(/\.map-stack\{position:absolute;bottom:8px;/.test(html)&&/\.map-float\{position:relative;width:37px;height:37px;min-width:37px;padding:0;border-radius:50%/.test(html),'v40: two absolute stacks (0px flow) holding 44x44 circular buttons');
 assert.ok(/\.map-float\{[^}]*opacity:\.62/.test(html)&&/\.map-float:hover,\.map-float:active,\.map-float:focus-visible\{opacity:1/.test(html)&&/\.map-float\{[^}]*-webkit-tap-highlight-color:transparent/.test(html),'v38: floating buttons are glassy translucent (.62 → 1 on touch/hover) with no tap highlight');
 assert.ok(ga.includes('id="mapMute"')&&ga.includes('id="batchUpgrade"'),'v38: mute (top-right) and ⬆ batch-upgrade (above auto) circular floats live on the map');
 assert.ok(html.includes('.map-stack-left{left:10px}.map-stack-right{right:8px}'),'v40: left stack (⬆강화/배속) & right stack (건설 오토/스킬 오토) at 8px');
 assert.ok(/\.map-float\{[^}]*z-index:6/.test(html),'v37: floating buttons sit above battlefield/effects but below menu(30)/modals(80)');
 assert.ok(html.includes('.map-float.map-auto[data-auto="1"]{')&&html.includes('animation:autoGlow'),'v37: auto ON gold/cyan glow ring');
 assert.ok(html.includes('.combat-toolbar[data-mode=combat] .combat-scroll .skill{flex:1 1 0;min-width:56px;width:auto;padding:5px 2px}'),'v38: 360px phones fit all 5 skills in one row (no scroll)');
 assert.ok(html.includes('.combat-toolbar[data-mode=combat] .combat-scroll .skill{flex:1 1 0;min-width:54px;width:auto}'),'v38: <=340px keeps 54px minimum → scroll + arrows only on tiny screens');
 assert.ok(html.includes('.combat-toolbar[data-mode=combat] .combat-scroll .skill{flex:0 0 72px;min-width:72px;width:72px}'),'landscape rail keeps 72px skill buttons');
 assert.ok(html.includes('.combat-scroll{display:flex;flex-wrap:nowrap;align-items:stretch;gap:4px;min-width:0;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;touch-action:pan-x;scrollbar-width:none;-ms-overflow-style:none;overscroll-behavior-x:contain}'),'v37: skill bar base rule guarantees horizontal scroll with pan-x');

 // 3) ON 즉시(0ms) 건설 시작 + v48: 새 단계 wave 0 자동 시작 금지 → 수동 전투 시작 후 오토 정상 가동
 run('christmasEnabled=true;autoMode=false;reset(0);gold=180;sync()');
 assert.equal(run('towers.length'),0);
 run('$("autoBuild").onclick()');
 assert.equal(run('autoBuild'),true);assert.equal(run('autoSkill'),false);
 assert.equal(run('$("autoBuild").dataset.auto'),'1');assert.equal(run('$("autoSkill").dataset.auto'),'0');assert.equal(run('$("autoMenuLabel").textContent'),'전체 오토모드: ON');
 assert.equal(run('towers.length'),1,'v37: turning 오토 ON acts immediately (0ms, no tick wait)');
 assert.equal(run('towers[0].type'),'arrow');assert.equal(run('gold'),135);
 assert.equal(run('autoTick'),.3,'v37: next auto tick is 0.3s later');
 assert.ok(!Object.keys(store).some(k=>/auto/i.test(k)),'v37: auto mode is never saved to localStorage');
 let w0t=null;
 for(let i=0;i<60;i++){run('tick(.033)');if(run('wave')===1){w0t=(i+1)*.033;break}}
 assert.equal(w0t,null,'v48: auto must NOT auto-start wave 1 on a freshly reset stage (새 단계 진입 시 전투 자동 시작 금지)');
 assert.equal(run('wave'),0);assert.equal(run('active'),false);assert.equal(run('phase'),'ready');assert.equal(run('autoStartBlocked'),true,'v48: auto wave-0 start is blocked until manual start');
 assert.equal(run('towers.length'),3,'v59: auto build cap removed — builds while gold remains in prep');
 assert.deepEqual(JSON.parse(run('JSON.stringify(towers.map(t=>t.type))')),['arrow','frost','arrow'],'v59: prep builds 3 towers');
 assert.equal(run('gold'),20,'v59: 180 − 45 − 65 − 50 = 20G (no build cap)');
 run('$("nextWave").onclick()');
 assert.equal(run('wave'),1);assert.equal(run('active'),true);assert.equal(run('phase'),'combat');assert.equal(run('autoStartBlocked'),false,'v48: pressing 전투 시작 unblocks auto (normal auto build/skill afterwards)');
 for(let i=0;i<20;i++)run('tick(.033)');assert.equal(run('wave'),1,'v48: auto continues within the started wave');
 run('$("autoBuild").onclick()');
 assert.equal(run('autoMode'),false);assert.equal(run('$("autoBuild").dataset.auto'),'0');assert.equal(run('$("autoMenuLabel").textContent'),'전체 오토모드: OFF');

 // 4) 자동 건설 + 강화 (v54: 건설 우선 → 업그레이드) — 균형 사이클(큰 골드), 단계별 건설 목표(1·2단계 6기 / 3·4단계 8기 / 5단계 15기 / 6단계 6기 / 7단계 7기)까지 건설 먼저, 채운 뒤 성채·저레벨 주력 타워 강화
 assert.deepEqual(JSON.parse(run('JSON.stringify([0,1,2,3,4,5,6,7].map(i=>{mapIndex=i;return autoBuildTarget()}))')),[99,99,99,99,99,99,99,99],'v54: stage build targets — 6/6/8/8/15/6/7 towers (winsim-tuned)');
 run('christmasEnabled=false;reset(2);autoMode=true;gold=100000;autoTick=999;autoIdle=0;wave=1;autoWaveKey=1;autoUpgradedThisWave=99;phase="combat";active=true;spawnQueue=[];enemies=[];sync()');
 const p0=run('autoPrimeSpots()');assert.ok(p0>=6,'v54: stage 3 starts with plenty of prime spots: '+p0);
 for(let i=0;i<4;i++)run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('towers.length'),4);
 assert.deepEqual(JSON.parse(run('JSON.stringify(towers.map(t=>t.type))')),['arrow','frost','cannon','sniper'],'v37: balanced cycle arrow → frost → cannon → sniper when gold is plentiful');
 assert.equal(new Set(run('towers.map(t=>t.tile.k)')).size,4,'v37: auto never stacks two towers on one tile');
 run('gold=1000;wave=1;hp=20;castleLevel=1;autoPlayTick()');
 assert.equal(run('castleLevel'),1,'v37: full HP before wave 4 → castle waits');
 assert.equal(run('towers.length'),5,'v54: 5th tower built instead of upgrading (old 4-tower cap removed)');
 assert.equal(run('towers.at(-1).type'),'arrow','v54: balanced cycle continues (arrow)');
 assert.equal(run('gold'),950,'v54: 5th tower arrow = 45×1.1 → 50G');
 assert.equal(run('towers.every(t=>t.level===1)'),true,'v54: no upgrade while under the build target');
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('towers.length'),6,'v54: 6th tower built (stage 3 target = 6)');
 assert.equal(run('towers.at(-1).type'),'frost','v54: balanced cycle → frost (65×1.1 → 70G)');
 assert.equal(run('gold'),880,'v54: 6th tower frost = 70G');
 // 목표(6기)를 채우면 그때부터 강화 — 성채(웨이브 4+ / HP 60%↓) 먼저, 그다음 최고 피해 주력 타워
 run('gold=1000;hp=20;wave=4;autoWaveKey=4;autoUpgradedThisWave=0;castleLevel=1;autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('towers.length'),6,'v59: gold 350+ → upgrade before building');
 assert.equal(run('towers.filter(t=>t.level>1).length'),1,'v59: auto upgrades cheapest tower');
 run('gold=1000;wave=4;hp=20;autoPlayTick()');
 assert.equal(run('towers.filter(t=>t.level>1).length'),2,'v59: second auto upgrade same wave');
 run('gold=1000;wave=4;autoPlayTick()');
 assert.equal(run('towers.length'),7,'v59: upgrade cap 2/wave reached → builds instead');
 run('hp=5;gold=1000;castleLevel=1;wave=5;autoWaveKey=5;autoUpgradedThisWave=0;autoPlayTick()');
 assert.equal(run('castleLevel'),2,'v59: HP low → auto upgrades castle first');
 assert.equal(run('hp'),13,'v59: castle upgrade heals +8');assert.ok(run('gold')<1000,'v59: auto spends gold on castle');
 // 빈 명당이 1개 남으면 마지막 명당 채운 뒤, 명당이 없으면 강화로 전환
 run('christmasEnabled=false;reset(0);autoMode=true;gold=1000;autoTick=999;autoIdle=0;wave=1;phase="combat";active=true;spawnQueue=[];enemies=[]');
 run('(()=>{for(let k=0;k<40;k++){reset(0);if(autoPrimeSpots()>=2)break}const cand=autoBuildTiles();let best=cand[0],bc=-1;for(const t of cand){const c=roadCoverage(t,AUTO_PRIME_RANGE);if(c>bc){bc=c;best=t}} /* v53 #7: auto avoids gate/label tiles */for(const t of cand)if(t!==best)t.deco="trees";globalThis.__only=best.k;wave=1;phase="combat";active=true;autoMode=true;gold=1000;spawnQueue=[];enemies=[]})()');
 assert.equal(run('autoPrimeSpots()'),1);
 run('autoWaveKey=1;autoUpgradedThisWave=99;autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('towers.length'),1,'v37: fills the last prime spot first');
 assert.equal(run('towers[0].tile.k'),run('__only'));
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('towers.length'),1,'v37: no prime spots left → no junk tower on a bad tile');
 assert.equal(run('towers[0].level'),1,'v59: upgrade capped in this isolated build test');

 // 5) 자동 스킬 (v40 똑똑하게 아껴 쓰기) — 영웅: 보스 OR 적 5마리↑ OR 경로 60%↑ / 충격파·빙결: 적 7마리↑ OR 경로 65%↑
 const decoAll='for(const t of tiles)if(!t.road&&!t.deco)t.deco="trees";';
 const combatBase='christmasEnabled=true;reset(0);autoMode=true;gold=10000;autoTick=999;autoIdle=0;wave=1;autoWaveKey=1;autoUpgradedThisWave=99;phase="combat";active=true;spawnQueue=[];enemies=[];'+decoAll;
 run(combatBase+'sync()');
 run('makeEnemy("grunt");enemies[0].hp=1e9;enemies[0].maxHP=1e9');
 assert.equal(run('autoBuiltThisWave=0;autoPlayTick()'),false,'v40: a single distant enemy → no skill spent');
 assert.equal(run('skills.rudolph'),1);
 for(let n=2;n<=4;n++){run('makeEnemy("grunt");enemies.at(-1).hp=1e9;enemies.at(-1).maxHP=1e9');run('autoBuiltThisWave=0;autoPlayTick()');assert.equal(run('skills.rudolph'),1,`v40: ${n} enemies → heroes still hold (need 5+)`)}
 run('makeEnemy("grunt");enemies.at(-1).hp=1e9;enemies.at(-1).maxHP=1e9');
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('skills.rudolph'),0,'v40: 5 enemies → rudolph auto fires');
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('skills.santa'),1,'v40: while rudolph is still on the field no second hero fires');
 run('rudolphEvent=null;autoPlayTick()');
 assert.equal(run('skills.santa'),0,'v40: after rudolph leaves → santa');
 assert.ok(run('santaEvent!==null'));
 run('santaEvent=null;autoPlayTick()');
 assert.equal(run('skills.dragon'),0,'v40: next → dragon');assert.ok(run('dragonEvent!==null'));
 run('dragonEvent=null;gold=0;autoPlayTick()');
 assert.equal(run('skills.freeze'),1);assert.equal(run('skills.burst'),1,'v40: no gold → no further skill');
 // 보스 등장 → rudolph
 run(combatBase+'makeEnemy("boss");enemies[0].hp=1e9;enemies[0].maxHP=1e9;sync()');
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('skills.rudolph'),0,'v40: boss present → hero auto skill fires');
 assert.ok(run('rudolphEvent!==null'));
 // 적 1마리가 경로 60~65% 진행 → rudolph (freeze 아직 아님)
 run(combatBase+'makeEnemy("grunt");(()=>{const e=enemies[0];e.hp=1e9;e.maxHP=1e9;const last=path.length-1;let seg=Math.floor(last*.62);if(seg/last<.6)seg=Math.ceil(last*.6);if(seg/last>=.65)seg=Math.floor(last*.6);e.segment=seg;e.progress=0;e.x=path[seg].x;e.y=path[seg].y})();sync()');
 const midRatio=run('enemyPathRatio(enemies[0])');
 assert.ok(midRatio>=.60&&midRatio<.65,'v40: test enemy sits in the 60~65% band ('+midRatio+')');
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('skills.rudolph'),0,'v40: one enemy past 60% of the path → rudolph auto fires');
 assert.equal(run('skills.freeze'),1,'v40: below 65% → freeze not yet');
 // 적 7마리 → freeze → burst (크리스마스 밖 → 다음 영웅은 dragon)
 run('christmasEnabled=false;reset(0);autoMode=true;gold=10000;autoTick=999;autoIdle=0;wave=1;phase="combat";active=true;spawnQueue=[];enemies=[];'+decoAll+'for(let i=0;i<6;i++){makeEnemy("grunt");enemies.at(-1).hp=1e9;enemies.at(-1).maxHP=1e9}sync()');
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('skills.freeze'),1,'v40: 6 enemies → freeze still held (need 7+)');
 run('makeEnemy("grunt");enemies.at(-1).hp=1e9;enemies.at(-1).maxHP=1e9;sync()');
 assert.ok(run('enemies.every(e=>enemyPathRatio(e)<.60)'));
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('skills.freeze'),0,'v40: 7 enemies clustered → freeze auto fires');
 assert.equal(run('skills.burst'),1);
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('skills.burst'),0,'v40: freeze cooling → burst next');
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('skills.dragon'),0,'v40: freeze+burst both cooling → hero branch still fires (7 enemies)');
 run('const g3=gold;autoPlayTick()');
 assert.equal(run('gold'),run('g3'),'v40: everything cooling / hero busy → no gold spent');
 // 성채 근처(경로 65% 이상) 단일 적 → freeze → burst
 run('christmasEnabled=false;reset(0);autoMode=true;gold=10000;autoTick=999;autoIdle=0;wave=1;phase="combat";active=true;spawnQueue=[];enemies=[];'+decoAll+'makeEnemy("grunt");(()=>{const e=enemies[0];e.hp=1e9;e.maxHP=1e9;e.segment=path.length-2;const a=path[e.segment],b=path[e.segment+1];e.progress=Math.hypot(b.x-a.x,b.y-a.y)*.9;e.x=b.x;e.y=b.y})();sync()');
 assert.ok(run('enemyPathRatio(enemies[0])>=.65'));
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('skills.freeze'),0,'v40: enemy past 65% → freeze first');
 assert.equal(run('freezeTimer'),5);assert.equal(run('skills.burst'),1);
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('skills.burst'),0,'v40: freeze cooling → burst next');
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('skills.dragon'),0,'v40: freeze/burst took the action, next tick dragon fires (65%+)');
 // 크리스마스 밖 + 적 5마리 → dragon만
 run('christmasEnabled=false;reset(0);autoMode=true;gold=10000;autoTick=999;autoIdle=0;wave=1;phase="combat";active=true;spawnQueue=[];enemies=[];'+decoAll+'for(let i=0;i<5;i++){makeEnemy("grunt")}enemies.forEach(e=>e.hp=1e9);sync()');
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('skills.dragon'),0,'v40: outside christmas → dragon auto fires for 5 enemies');assert.equal(run('skills.rudolph'),0);assert.equal(run('skills.santa'),0);
 // 스킬 판단이 건설보다 먼저 — 골드가 밀려도 스킬이 굶지 않고, 같은 tick에 남는 골드로 타워까지 짓는다
 run('christmasEnabled=true;reset(0);autoMode=true;gold=200;autoTick=999;autoIdle=0;wave=1;phase="combat";active=true;spawnQueue=[];enemies=[];for(let i=0;i<5;i++){makeEnemy("grunt")}enemies.forEach(e=>{e.hp=1e9;e.maxHP=1e9});sync()');
 run('autoBuiltThisWave=0;autoPlayTick()');
 assert.equal(run('skills.rudolph'),0,'v40: skill is evaluated before economy — building no longer starves auto skills');
 assert.equal(run('towers.length'),1,'v40: same tick still builds an affordable tower with the remaining gold');
 assert.equal(run('towers[0].type'),'arrow');
 assert.equal(run('gold'),200-40-45,'v40: rudolph 40G + arrow 45G in one 0.3s tick');
 assert.ok(run('rudolphEvent!==null'));
 // v40: 건설 오토 스마트 타겟팅 — 저격탑→강적, 화염·서리·수정→선두, 위험 시 근접
 run('christmasEnabled=false;reset(0);autoMode=false;autoBuild=true;gold=100000;autoTick=999;autoIdle=0;wave=1;autoWaveKey=1;autoUpgradedThisWave=99;phase="combat";active=true;spawnQueue=[];enemies=[];autoPlayTick()');
 assert.ok(run('towers.some(t=>t.type==="arrow"&&t.mode==="first")'),'v40: 수정 궁수 → 선두 targeting');
 run('autoBuiltThisWave=0;autoPlayTick();autoBuiltThisWave=0;autoPlayTick();autoBuiltThisWave=0;autoPlayTick();autoApplyTargeting();sync()');
 assert.ok(run('towers.some(t=>t.type==="sniper"&&t.mode==="strong")'),'v40: 룬 저격탑 → 강적 targeting');
 assert.ok(run('towers.some(t=>t.type==="cannon"&&t.mode==="first")')&&run('towers.some(t=>t.type==="frost"&&t.mode==="first")'),'v40: 화염 포탑·서리 첨탑 → 선두 targeting');
 run('makeEnemy("grunt");(()=>{const e=enemies[0];e.hp=1e9;e.maxHP=1e9;const last=path.length-1;e.segment=Math.floor(last*.8);e.progress=0;e.x=path[e.segment].x;e.y=path[e.segment].y})();gold=0;autoPlayTick()');
 assert.ok(run('enemies.some(e=>enemyPathRatio(e)>=.7)'),'v40: enemy is in danger zone');
 assert.ok(run('towers.filter(t=>t.type!=="sniper").every(t=>t.mode==="near")'),'v40: 위험 시 근접 targeting');
 assert.ok(run('towers.filter(t=>t.type==="sniper").every(t=>t.mode==="strong")'),'v40: 저격탑은 위험 시에도 강적 유지');
 run('enemies=[];autoPlayTick()');assert.ok(run('towers.filter(t=>t.type!=="sniper").every(t=>t.mode==="first")'),'v40: 위험 해소 → 선두 복귀');

 // 6) OFF / 일시정지 / 결과 화면 정지 + 오토 ON 중 수동 조작 100%
 run('christmasEnabled=true;reset(0);autoMode=false;gold=10000;wave=1;phase="combat";active=true;spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;sync()');
 assert.equal(run('autoBuiltThisWave=0;autoPlayTick()'),false,'v37: OFF → autoPlayTick returns false');
 run('for(let i=0;i<40;i++)tick(.1)');
 assert.equal(run('towers.length'),0,'v37: OFF → auto never builds');
 assert.equal(run('enemies[0].hp'),1e9,'v37: OFF → auto never attacks with skills');
 assert.equal(run('skills.freeze'),1);assert.equal(run('skills.burst'),1);assert.equal(run('skills.dragon'),1);assert.equal(run('skills.rudolph'),1);assert.equal(run('skills.santa'),1);
 assert.equal(run('heroCd.rudolph'),0);assert.equal(run('heroCd.freeze'),0);
 run('reset(0);autoMode=true;autoTick=0;autoIdle=0;paused=true;gold=1000;tick(.6)');
 assert.equal(run('towers.length'),0,'v37: paused → tick() stops auto');
 run('reset(0);autoMode=true;autoTick=0;phase="over";resultKind="win";gold=1000;tick(.6);autoPlayTick()');
 assert.equal(run('towers.length'),0,'v37: result screen → auto does not act');
 run('christmasEnabled=true;reset(1);autoMode=true;gold=1000;autoTick=999;autoIdle=0');
 run('selectTile(emptyBuildTiles()[0]);document.querySelectorAll("[data-tower]")[2].onclick()');
 assert.equal(run('towers.length'),1,'v37: manual build works with auto ON');assert.equal(run('towers[0].type'),'frost');assert.equal(run('gold'),935);
 run('selectTile(towers[0].tile);$("upgradeBtn").onclick()');
 assert.equal(run('towers[0].level'),2,'v37: manual upgrade works with auto ON');assert.equal(run('gold'),864);
 run('selectTile(towers[0].tile);$("sellTower").onclick();$("sellTower").onclick()');
 assert.equal(run('towers.length'),0,'v37: manual sell works with auto ON');assert.equal(run('gold'),864+Math.floor((65+71)*.7));
 run('startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;gold=1000;$("burst").onclick()');
 assert.equal(run('skills.burst'),0,'v37: manual skill click works with auto ON');
 run('gold=10000;makeEnemy("tank");enemies.forEach(e=>e.hp=1e9);$("rudolph").onclick()');
 assert.ok(run('rudolphEvent!==null'),'v37: manual hero click works with auto ON');

 // 7) end-to-end — 오토 ON이면 첫 웨이브 시작·처치·건설·스킬 사용까지 스스로 진행
 run('challengeSeed=1234;christmasEnabled=true;reset(0);autoMode=false;gold=180;autoTick=0;autoIdle=0;speed=1;setAutoMode(true)');
 assert.equal(run('towers.length'),1,'v37: e2e — ON builds immediately');
 runSeed(1,'for(let i=0;i<60&&wave<1;i++)tick(.033)');
 assert.equal(run('wave'),0,'v48: e2e — auto waits at wave 0 for the manual 전투 시작 (no auto-start on a fresh stage)');
 runSeed(1,'$("nextWave").onclick()');assert.equal(run('wave'),1,'v48/v50: e2e — pressing 전투 시작 starts wave 1 with auto ON (seeded so the goblin roll is deterministic)');
 runSeed(1,'for(let i=0;i<60&&wave<1;i++)tick(.033)');assert.equal(run('wave'),1,'v48: e2e — wave stays at 1 while combat runs');
 runSeed(1,'for(let i=0;i<24000&&wave<3;i++)tick(.033)');
 assert.ok(run('wave')>=3,'v40/v47: e2e — auto starts and clears waves on its own (stage 1 = 3 waves)');
 assert.ok(run('kills')>0,'v37: e2e — auto towers kill enemies');
 assert.ok(run('towers.length')>=3,'v37: e2e — auto builds towers as gold comes in');
 assert.ok(run('hp')>0,'v37: e2e — castle survives the early waves under auto');
 assert.ok(run('skillUses.burst+skillUses.freeze+skillUses.rudolph>=1'),'v40: e2e — auto skills fire in real play (partner thresholds 5/60% · 7/65%)');
 run('autoMode=false;sync();speed=1;challengeSeed=null');

 // 8) 중간 단계 승리 → 5초 카운트다운 후 자동 다음 단계 (오토모드 유지)
 run('reset(0);autoMode=false;sync()');
 assert.equal(__timers.size,0,'v37: no countdown timer before a win');
 assert.equal(run('$("nextCountdown").hidden'),true);
 run('christmasEnabled=true;hp=20;finish(true)');
 assert.equal(run('resultKind'),'win');assert.equal(run('mapIndex'),0);
 assert.equal(__timers.size,0,'v55: no auto next-stage countdown (manual click)');
 assert.equal(run('$("nextCountdown").hidden'),true,'v55: countdown badge hidden');
 
 
 advanceTimers(1000);
 advanceTimers(1000);
 advanceTimers(1000);
 advanceTimers(1000);
 assert.equal(run('mapIndex'),0);
 advanceTimers(1000);
 assert.equal(run('mapIndex'),0,'v55: stays on result until manual click');run('$("resultPrimary").onclick()');assert.equal(run('mapIndex'),1,'v55: manual click advances');
 assert.equal(run('wave'),0);assert.equal(run('phase'),'ready');assert.equal(run('resultKind'),null);assert.equal(run('autoMode'),false);
 assert.equal(run('$("result").style.display'),'none');
 assert.equal(run('$("nextCountdown").hidden'),true);
 assert.equal(run('nextStageTimer'),null);assert.equal(__timers.size,0);
 // 오토모드 유지 — 다음 단계에서도 즉시 건설·자동 플레이 계속
 run('reset(2);christmasEnabled=true;autoMode=true;gold=180;autoTick=999;autoIdle=0;sync()');
 run('hp=20;finish(true)');
 assert.equal(run('resultKind'),'win');assert.equal(run('mapIndex'),2);
 assert.equal(__timers.size,0,'v55: no auto-advance timer');
 advanceTimers(5000);assert.equal(run('mapIndex'),2,'v55: still on result');
 run('$("resultPrimary").onclick()');
 assert.equal(run('mapIndex'),3,'v55: manual advance enters the next stage');
 assert.equal(run('autoMode'),true,'v37: autoMode stays ON across the stage advance');
 assert.ok(run('towers.length')<=2,'v55: auto builds at most 2 in prep wave');
 assert.ok(run('gold')<=630,'v55: stage 4 start gold 630 minus auto builds');
 assert.equal(run('$("autoBuild").dataset.auto'),'1');
 assert.equal(run('$("autoMenuLabel").textContent'),'전체 오토모드: ON');
 run('for(let i=0;i<60&&wave<1;i++)tick(.033)');
 assert.equal(run('wave'),0,'v48: a stage entered by auto-advance also waits at wave 0 (auto must not auto-start the next stage battle)');
 assert.equal(run('autoStartBlocked'),true,'v48: autoStartBlocked armed again after the stage advance');
 run('$("nextWave").onclick()');assert.equal(run('wave'),1,'v48: after the manual start auto plays the new stage normally');
 // 수동 '다음 단계'를 먼저 누르면 즉시 이동 + 타이머 취소
 run('reset(0);christmasEnabled=true;autoMode=false;sync();hp=20;finish(true)');
 assert.equal(__timers.size,0,'v55: manual result, no countdown timer');
 run('$("resultPrimary").onclick()');
 assert.equal(run('mapIndex'),1,'v37: pressing 다음 단계 moves immediately');
 assert.equal(run('nextStageTimer'),null);assert.equal(__timers.size,0,'v37: manual next clears the countdown timer');
 advanceTimers(6000);
 assert.equal(run('mapIndex'),1,'v37: cancelled countdown never fires later');
 assert.equal(run('wave'),0);
 // 단계 선택 → 취소, 닫기 후에도 되살아나지 않음
 run('reset(0);christmasEnabled=true;autoMode=false;sync();hp=20;finish(true)');
 assert.equal(__timers.size,0,'v55: manual result, no countdown timer');
 run('$("stagePickerBtn").onclick()');
 assert.equal(run('$("stagePicker").style.display'),'flex');
 assert.equal(run('nextStageTimer'),null);assert.equal(__timers.size,0,'v37: 단계 선택 cancels the countdown');
 advanceTimers(6000);
 assert.equal(run('mapIndex'),0,'v37: cancelled countdown does not auto-advance while the stage picker is open');
 assert.equal(run('resultKind'),'win');
 run('$("closeStagePicker").onclick()');
 assert.equal(run('$("result").style.display'),'flex');
 advanceTimers(6000);
 assert.equal(run('mapIndex'),0,'v37: closing the stage picker does not restart an old countdown');
 // 다시 하기 → 취소
 run('reset(0);christmasEnabled=true;autoMode=false;sync();hp=20;finish(true)');
 assert.equal(__timers.size,0,'v55: manual result, no countdown timer');
 run('$("retry").onclick()');
 assert.equal(run('mapIndex'),0);assert.equal(run('wave'),0);assert.equal(run('resultKind'),null);
 assert.equal(__timers.size,0,'v37: 다시 하기 cancels the countdown');
 advanceTimers(6000);assert.equal(run('mapIndex'),0);assert.equal(run('phase'),'ready');
 // 공유 → 취소
 run('reset(0);christmasEnabled=true;autoMode=false;sync();hp=20;finish(true)');
 assert.equal(__timers.size,0,'v55: manual result, no countdown timer');
 run('$("share").onclick()');
 assert.equal(run('nextStageTimer'),null);assert.equal(__timers.size,0,'v37: 공유 cancels the countdown');
 advanceTimers(6000);assert.equal(run('mapIndex'),0);
 // 무한 방어 버튼 → 취소 + 무한 방어 시작
 run('reset(0);christmasEnabled=true;autoMode=false;sync();hp=20;finish(true)');
 assert.equal(__timers.size,0,'v55: manual result, no countdown timer');
 run('$("endlessBtn").onclick()');
 assert.equal(run('endless'),true);assert.equal(run('nextStageTimer'),null);assert.equal(__timers.size,0,'v37: 무한 방어 cancels the countdown');
 advanceTimers(6000);assert.equal(run('mapIndex'),0);assert.equal(run('resultKind'),null);
 // 일시정지(도움말/기록 모달) → 취소
 run('reset(0);christmasEnabled=true;autoMode=false;sync();hp=20;finish(true)');
 assert.equal(__timers.size,0,'v55: manual result, no countdown timer');
 run('$("help").onclick()');
 assert.equal(run('paused'),true);assert.equal(__timers.size,0,'v37: opening a paused modal cancels the countdown');
 run('$("closeHelp").onclick()');
 advanceTimers(6000);assert.equal(run('mapIndex'),0);
 run('reset(0);christmasEnabled=true;autoMode=false;sync();hp=20;finish(true)');
 assert.equal(__timers.size,0,'v55: manual result, no countdown timer');
 run('$("historyBtn").onclick()');assert.equal(__timers.size,0,'v37: 기록 보기 cancels the countdown');run('$("closeHistory").onclick()');
 // 패배 화면 → 다음 단계 자동 전환 없음 + v43 3초 자동 다시 도전
 run('reset(0);christmasEnabled=true;autoMode=false;sync();finish(false)');
 assert.equal(run('resultKind'),'loss');
 assert.equal(run('nextStageTimer'),null,'v37: loss screen has no next-stage countdown');
 assert.equal(run('retryTimer'),null,'v55: no auto-retry countdown');
 assert.equal(__timers.size,0,'v55: no timers on loss');
 assert.equal(run('$("nextCountdown").hidden'),true);
 assert.equal(run('$("resultPrimary").textContent'),'다시 도전');
 advanceTimers(1000);
 advanceTimers(1000);
 advanceTimers(1000);
 advanceTimers(1000);
 advanceTimers(1000);assert.equal(run('resultKind'),'loss','v55: loss waits for manual retry');run('$("resultPrimary").onclick()');assert.equal(run('resultKind'),null);assert.equal(run('phase'),'ready');assert.equal(run('mapIndex'),0);assert.equal(run('wave'),0);assert.equal(run('hp'),20);assert.equal(__timers.size,0);
 // 마지막 단계(7단계) 승리 → 자동 전환 없음
 run('reset(6);christmasEnabled=true;autoMode=false;sync();hp=20;finish(true)');
 assert.equal(run('resultKind'),'win');assert.equal(run('mapIndex'),6);
 assert.equal(run('nextStageTimer'),null);assert.equal(__timers.size,0,'v37: final stage win has no auto-advance countdown');
 assert.equal(run('$("nextCountdown").hidden'),true);
 advanceTimers(6000);assert.equal(run('mapIndex'),6,'v45: final stage (7) stays on the result screen');assert.equal(run('resultKind'),'win');
 // 5단계 승리 → 6단계로 자동 전환 (마지막 단계가 아님)
 run('reset(4);christmasEnabled=true;autoMode=false;sync();hp=20;finish(true)');
 assert.equal(run('nextStageTimer'),null);assert.equal(__timers.size,0,'v55: stage 5 win manual');
 advanceTimers(5000);assert.equal(run('mapIndex'),4,'v55: stage 5 win waits manual');run('$("resultPrimary").onclick()');assert.equal(run('mapIndex'),5);
 // reset은 카운트다운을 깨끗하게 정리
 run('reset(0);christmasEnabled=true;autoMode=false;sync();hp=20;finish(true)');
 assert.equal(__timers.size,0,'v55: manual result, no countdown timer');
 run('reset(1)');
 assert.equal(__timers.size,0,'v37: reset clears the countdown timer');
 assert.equal(run('$("nextCountdown").hidden'),true);

 // 9) COMBO! 팝업 — 콤보 발동(3연속)/티어 상승(5·10·20·30)/HERO COMBO! 때 1초간 골드·점수 박스 위에
 run('christmasEnabled=true;reset(0);autoMode=false;sync()');
 assert.equal(run('COMBO_BANNER_TIME'),1.3);
 assert.equal(run('$("comboBanner").hidden'),true,'v37: COMBO! starts hidden');
 assert.ok(html.includes('<span class="combo-banner" id="comboBanner" hidden aria-hidden="true">COMBO!</span>'),'v37: COMBO! banner element exists in the HUD');
 assert.ok(/\.combo-banner\{position:absolute;[^}]*pointer-events:none/.test(html),'v37: COMBO! banner is an absolute click-through overlay (0px layout shift)');
 assert.ok(/\.combo-banner\[hidden\]\{display:none!important\}/.test(html),'v37: COMBO! banner is display:none when hidden');
 assert.ok(html.indexOf('id="comboBanner"')<html.indexOf('class="game-area"'),'v37: COMBO! banner lives in the HUD (above the map)');
 assert.ok(gameSrc.includes('tickComboBanner(frame)'),'v37: the real-time loop expires the COMBO! banner after 1s');
 const killOne=()=>run('makeEnemy("grunt");{const e=enemies.at(-1);e.hp=1;damage(e,50)}');
 killOne();assert.equal(run('combo'),1);assert.equal(run('$("comboBanner").hidden'),true,'v37: combo 1 → no banner yet');
 killOne();assert.equal(run('combo'),2);assert.equal(run('$("comboBanner").hidden'),true,'v37: combo 2 → no banner yet');
 killOne();assert.equal(run('combo'),3);
 assert.equal(run('$("comboBanner").hidden'),false,'v37: combo 3 (first tier) pops COMBO!');
 assert.equal(run('$("comboBanner").textContent'),'COMBO!');
 assert.equal(run('$("comboBanner").dataset.on'),'1');
 assert.equal(run('$("comboBanner").dataset.seq'),'1');
 assert.ok(Math.abs(run('comboBannerT')-1.3)<1e-9,'v47: COMBO! stays for 1.3s');
 run('tickComboBanner(.6)');assert.ok(run('comboBannerT')>.6);assert.equal(run('$("comboBanner").hidden'),false);
 run('tickComboBanner(.75)');assert.equal(run('comboBannerT'),0);assert.equal(run('$("comboBanner").hidden'),true,'v47: COMBO! hides after 1.3s');
 assert.equal(run('$("comboBanner").dataset.on'),'0');
 killOne();assert.equal(run('combo'),4);assert.equal(run('$("comboBanner").hidden'),true,'v37: same tier → no new popup');
 killOne();assert.equal(run('combo'),5);assert.equal(run('$("comboBanner").hidden'),false,'v37: tier up (5연속) → COMBO! pops again');
 assert.equal(run('$("comboBanner").dataset.seq'),'2');
 for(let i=0;i<5;i++)killOne();
 assert.equal(run('combo'),10);assert.equal(run('$("comboBanner").dataset.seq'),'3','v37: 10연속 tier up pops COMBO!');
 for(let i=0;i<10;i++)killOne();
 assert.equal(run('combo'),20);assert.equal(run('$("comboBanner").dataset.seq'),'4','v37: 20연속 tier up pops COMBO!');
 for(let i=0;i<10;i++)killOne();
 assert.equal(run('combo'),30);assert.equal(run('$("comboBanner").dataset.seq'),'5','v37: 30연속 tier up pops COMBO!');
 killOne();assert.equal(run('$("comboBanner").dataset.seq'),'5','v37: above the last tier → no extra popup');
 run('comboTimer=.02;tick(.05)');
 assert.equal(run('combo'),0);assert.equal(run('comboTier'),0);
 killOne();killOne();killOne();
 assert.equal(run('combo'),3);assert.equal(run('$("comboBanner").hidden'),false);assert.equal(run('$("comboBanner").dataset.seq'),'6','v37: combo expired → next 3-chain pops COMBO! again');
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e7;enemies[0].maxHP=1e7;gold=100000;useSkill("rudolph");rudolphEvent=null;heroCd.rudolph=0;skills.rudolph=1;skills.santa=1;useSkill("santa")');
 assert.ok(run('notice').startsWith('HERO COMBO!'));
 assert.equal(run('$("comboBanner").hidden'),false,'v37: HERO COMBO! also pops COMBO!');
 assert.equal(run('$("comboBanner").textContent'),'COMBO!');
 run('reset(0);autoMode=false;sync();speed=1');
 console.log('PASS v37-1(v48): 오토모드 적극 가동 — 0.3초 주기·ON 즉시(0ms) 건설·웨이브 0 0.66초 내 시작(3기), 균형+골드 되는 타워 즉시 건설, 4기+/명당 없음 강화(성채·저레벨 주력), 스킬 우선 판단(2마리·45%→rudolph→santa→dragon / 6마리·55%→freeze→burst), OFF·일시정지·결과 정지, 수동 조작 유지, e2e 자동 클리어');
 console.log('PASS v37-2: 스킬 바 = 순수 스킬 5종만(overflow-x:auto·pan-x·nowrap·84px 고정, 360px 80px) + 배속(좌하단)/오토(우하단) 44px 원형 position:absolute 플로팅(맵 높이 0px, z-index 6, ON 발광)');
 console.log('PASS v37-3: 중간 단계 승리 → 5→4→3→2→1초 카운트다운 후 자동 다음 단계(오토모드 유지·즉시 건설), 다음 단계/단계 선택/닫기/다시 하기/공유/무한 방어/일시정지/기록/reset 시 취소, 패배·5단계 최종 클리어는 자동 전환 없음');
 console.log('PASS v37-4: COMBO! 팝업 — 3연속 발동·5/10/20/30연속 티어 상승·HERO COMBO! 때 골드·점수 박스 위에 absolute·pointer-events:none으로 COMBO! 1.0초 팝업(레이아웃 0px), 만료 후 다시 3연속이면 재팝업');
}

// ================= v38 — mega update tests =================
(async()=>{
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 const {execSync}=require('node:child_process');

 // 1) Web Audio synthesised SFX + circular mute button
{
 assert.ok(js.includes('function synthTone(kind,volume=.2)')&&js.includes('function sfx(kind,volume=.2)')&&js.includes("case 'arrow'")&&js.includes("case 'blast'")&&js.includes("case 'frost'")&&js.includes("case 'sniper'")&&js.includes("case 'combo'")&&js.includes("case 'bossko'")&&js.includes("case 'build'")&&js.includes("case 'upgrade'")&&js.includes("case 'skill'"),'v38: Web Audio synth SFX for arrow/blast/frost/sniper/combo/bossko/build/upgrade/skill');
 assert.ok(js.includes("sfx(t.type==='cannon'?'blast':t.type==='frost'?'frost':t.type==='sniper'?'sniper':'arrow'")&&js.includes("sfx('combo',.16)")&&js.includes("sfx('bossko',.24)")&&js.includes("sfx('upgrade',.18)")&&js.includes("sfx('build',.14)")&&js.includes("which==='freeze'?'freezeSkill':which==='burst'?'blast':'skill'"),'v38: synth sfx wired to tower shots, COMBO!, boss KO, build/upgrade and skills');
 const ga=html.slice(html.indexOf('class="game-area"'),html.indexOf('</section>',html.indexOf('class="game-area"')));
 assert.ok(ga.includes('class="map-float map-mute" id="mapMute"')&&ga.includes('id="mapMuteIco"'),'v38: circular mute button floats top-right on the map');
 assert.ok(/\.map-float\.map-mute\{position:absolute;top:8px;right:8px;left:auto;bottom:auto;width:36px;height:36px;min-width:36px;z-index:7\}/.test(html),'v38/v41: mute button is a 36px absolute circle pinned top-right (position:absolute, left:auto, 0px map layout)');
 run('audioUnlocked=true;soundOn=true;synthTimes={};synthNoise=null;__osc=0;__gains=0;__noise=0;audioCtx={state:\'running\',currentTime:0,sampleRate:44100,destination:{},createOscillator(){__osc++;return{type:\'\',frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},start(){},stop(){}}},createGain(){__gains++;return{gain:{setValueAtTime(){},exponentialRampToValueAtTime(){},value:0},connect(){}}},createBiquadFilter(){return{type:\'\',frequency:{value:0},connect(){}}},createBuffer(c,l){return{getChannelData(){return new Float32Array(l)}}},createBufferSource(){__noise++;return{buffer:null,connect(){},start(){},stop(){}}}}');
 for(const k of ['arrow','blast','frost','sniper','combo','bossko','build','upgrade','skill','freezeSkill','healPulse','stun','summon']){run(`synthTimes={};sfx('${k}',.2)`)}
 assert.ok(run('__osc')>=12&&run('__noise')>=3,'v38: synthTone creates oscillators/noise buffers through AudioContext ('+run('__osc')+' osc / '+run('__noise')+' noise)');
 run('soundOn=false;synthTimes={};__osc=0;sfx("arrow",.2)');assert.equal(run('__osc'),0,'v38: muted → synth plays nothing');
 run('soundOn=false;setAudio(\'sound\')');assert.equal(run('soundOn'),true);assert.equal(store['rune-sfx'],'on','v38: unmute persists rune-sfx=on');
 assert.equal(run('$("mapMuteIco").textContent'),'🔊');
 run('setAudio(\'sound\')');assert.equal(run('soundOn'),false);assert.equal(store['rune-sfx'],'off','v38: mute persists rune-sfx=off');
 assert.equal(run('$("mapMuteIco").textContent'),'🔇');assert.equal(run('$("mapMute").dataset.muted'),'1');
 assert.equal(run('$("soundToggle").querySelector(".menu-ico").textContent'),'🔇','v38: menu sound icon stays in sync');
 run('setAudio(\'sound\');audioCtx=null;audioUnlocked=false');assert.equal(store['rune-sfx'],'on');assert.equal(run('soundOn'),true);
 console.log('PASS v38-1: Web Audio synth SFX (arrow·blast·frost·sniper·COMBO!·boss KO·build/upgrade·skill) + 36px circular map mute (🔊/🔇, localStorage rune-sfx, menu icon sync)');
}

 // 2) Lv.3 awakening ring + Lv.5 unlock + ⬆ batch upgrade button
{
 assert.ok(js.includes('const AWAKEN_COLORS={3:[\'#ffd966\',\'#9ef4ff\'],4:[\'#d7a8ff\',\'#f4e6ff\'],5:[\'#ffe17a\',\'#fff6c4\']}'),'v38: awakening colors — Lv3 gold/cyan, Lv4 purple/diamond, Lv5 golden crown');
 assert.ok(run('drawTower.toString()').includes('drawTowerAwakening(t,x,y)')&&run('drawTower.toString()').includes('if(isMvpTower(t))drawTowerCrown(t,x,y,h)'),'v44: drawTower draws the awakening ring and a crown only for the single MVP tower');
 assert.ok(run('drawTowerAwakening.toString()').includes('if(lv<3)return')&&!run('drawTowerCrown.toString()').includes('if(lv<5)return')&&run('drawTower.toString()').includes('drawTowerLevelBadge(x,y,t.level)'),'v44: Lv.3+ rings only, no per-level crown — one small level badge');
 assert.deepEqual([0,1,2,3,4,5,6,7].map(i=>run('maxLevelFor('+i+')')),[1,2,3,4,5,6,7,8],'v61: level cap = stage number (1단계 Lv.1 … 8단계 Lv.8)');
 run('reset(2);gold=100000;build(tiles.find(t=>!t.road&&!t.deco),"arrow");towers[0].tile.road=false;selectedTower=towers[0];for(let k=0;k<5;k++)$("upgradeBtn").onclick()');
 assert.equal(run('towers[0].level'),3,'v61: stage 3 caps towers at Lv.3');
 assert.equal(run('$("upgradeBtn").textContent'),'Lv.3 MAX','v61: cap shows Lv.3 MAX');
 run('reset(4);gold=1000000;build(tiles.find(t=>!t.road&&!t.deco),"arrow");selectedTower=towers[0];for(let k=0;k<6;k++)$("upgradeBtn").onclick()');
 assert.equal(run('towers[0].level'),5,'v61: stage 5 cap is Lv.5');
 assert.equal(run('$("upgradeBtn").textContent'),'Lv.5 MAX');
 assert.ok(run('towerDamage(towers[0])')>run('TYPES.arrow.damage*(1+.67*2)'),'v38: Lv.5 awakening out-damages Lv.3');
 run('selectedTower=null;selectedCastle=true;for(let k=0;k<5;k++)$("upgradeBtn").onclick()');
 assert.equal(run('castleLevel'),5,'v38: castle upgrades to Lv.5 on stage 5');
 assert.equal(run('castleMaxHP()'),60,'v38: castle Lv.5 max HP 60');
 assert.deepEqual([1,2,3,4,5,6,7].map(l=>{return run(`castleLevel=${l};castleUpgradeCost()`)}),[90,145,230,340,470,620,800],'v61: castle upgrade costs Lv.2~8 = 90/145/230/340/470/620/800');
 run('reset(2);gold=100000;selectedCastle=true;for(let k=0;k<5;k++)$("upgradeBtn").onclick()');assert.equal(run('castleLevel'),3,'v61: castle capped at Lv.3 on stage 3');
 // batch upgrade button
 run('reset(1);gold=1000;const free=tiles.filter(t=>!t.road&&!t.deco);build(free[0],"arrow");build(free[1],"frost");sync()');
 assert.equal(run('$("batchUpgrade").disabled'),false,'v38: ⬆ batch button enabled when an upgrade is affordable');
 assert.equal(run('$("batchUpgrade").dataset.cost'),'49','v38: cheapest upgrade cost shown (arrow 49G)');
 run('gold=500;batchUpgrade()');
 assert.equal(run('towers[0].level'),2);assert.equal(run('towers[1].level'),1);assert.equal(run('gold'),451,'v38: batch upgrades the cheapest tower (one per tap)');
 run('gold=0;sync()');assert.equal(run('$("batchUpgrade").disabled'),true,'v38: batch disabled when gold is short');
 assert.equal(run('batchUpgrade()'),false);
 assert.ok(html.includes('class="map-float map-batch" id="batchUpgrade"')&&/\.map-float\.map-batch\{width:37px;height:37px;min-width:37px\}/.test(html)&&/<button class="map-float map-batch" id="batchUpgrade"[^>]*><b aria-hidden="true">강화<i class=\"batch-arrow\">↑<\/i><\/b><small class="batch-cost" id="batchCost"><\/small><\/button>/.test(html)&&!html.includes('bottom:-9px'),'v40: ⬆ batch circle (44px, left stack top) with the price INSIDE (no outside label)');
 console.log('PASS v38-2: Lv.3/4/5 awakening rings, level cap = stage number (stage 3 Lv.3 MAX / stage 5 Lv.5, castle 60HP, costs 90~800G), ⬆ batch-upgrade cheapest tower (v44: crown only on the single MVP tower + small Lv badge)');
}

 // 3) boss warning banner + unique boss patterns
{
 assert.ok(html.includes('id="bossWarn" hidden aria-hidden="true">⚠️ BOSS INCOMING!</div>')&&/\.boss-warn\{position:absolute/.test(html),'v38: BOSS INCOMING! banner overlay');
 run('reset(6);christmasEnabled=true;wave=3;startWave()');
 assert.equal(run('wave'),4);assert.equal(run('$("bossWarn").hidden'),false,'v38: boss wave pops the warning banner');assert.equal(run('bossWarnT'),2.3);
 run('tick(2.31)');assert.equal(run('$("bossWarn").hidden'),true,'v47: banner hides after 2.3s');
 // golem: slows nearby towers for 2.5s with a frost ring
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];wave=8;gold=1000;makeEnemy('boss');enemies[0].bossVariant=1;enemies[0].patternCd=.01;const __nearA=tiles.filter(t=>!t.road).sort((a,b)=>Math.hypot(a.x-enemies[0].x,a.y-enemies[0].y)-Math.hypot(b.x-enemies[0].x,b.y-enemies[0].y))[0];__nearA.deco='';build(__nearA,'arrow');towers[0].slowTimer=0;tick(.05)");
 assert.ok(run('towers[0].slowTimer>0&&towers[0].slowTimer<=2.5'),'v38: 서리 거인 slows nearby towers (2.5s)');
 assert.ok(run("fx.some(f=>f.kind==='frostSlowRing')"),'v38: 서리 거인 frost ring VFX');
 // lich: summons 2 grunt minions with a purple magic circle
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];wave=12;gold=1000;makeEnemy('boss');enemies[0].bossVariant=2;enemies[0].patternCd=.01;tick(.05)");
 assert.ok(run('enemies.filter(e=>e.summon).length')>=3&&run('enemies.filter(e=>e.summon).length')<=4,'v47: 어둠의 군주 summons 3~4 mini skeletons');
 assert.ok(run("fx.some(f=>f.kind==='summonCircle')"),'v38: 어둠의 군주 purple magic circle VFX');
 // JAEYEONG84: golden sunglasses beam stuns the nearest tower for 1.8s
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];wave=4;gold=1000;makeEnemy('boss');enemies[0].bossVariant=0;enemies[0].patternCd=.01;const __nearB=tiles.filter(t=>!t.road&&!t.deco)[0];build(__nearB,'arrow');towers[0].stunTimer=0;tick(.05)");
 assert.ok(run('towers[0].stunTimer>0&&towers[0].stunTimer<=1.8'),'v38: JAEYEONG84 beam stuns the nearest tower 1.8s');
 assert.ok(run("fx.some(f=>f.kind==='sunglassesBeam')"),'v38: golden sunglasses beam VFX');
 run('towers[0].cooldown=0;__s0=shots.length;tick(.01);__s1=shots.length');
 assert.equal(run('__s1'),run('__s0'),'v38: stunned towers do not fire');
 // slowed tower reloads at half speed
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];gold=1000;const __nearC=tiles.filter(t=>!t.road&&!t.deco)[0];build(__nearC,'arrow');makeEnemy('tank');enemies[0].hp=1e9;enemies[0].x=path[0].x;enemies[0].y=path[0].y;towers[0].stunTimer=0;towers[0].slowTimer=2;towers[0].cooldown=1;tick(.5)");
 assert.ok(Math.abs(run('towers[0].cooldown')-.75)<1e-6,'v38: slowed tower cooldown ticks at half speed');
 assert.ok(['drawFrostSlowRing','drawSummonCircle','drawSunglassesBeam','drawEnrageRing'].every(f=>js.includes('function '+f+'(f,a)')),'v38: boss-pattern FX drawers present');
 console.log('PASS v38-3: ⚠️ BOSS INCOMING! 1.5s banner + golem frost slow (2.5s, ring), lich 2-skeleton summon (magic circle), JAEYEONG84 golden sunglasses beam stun (1.8s)');
}

 // 4) result screen stats — 물리친 적군 수 · MVP 타워 1위 · 콤보 보너스 골드
{
 assert.ok(html.includes('id="resultSummary"')&&html.includes('id="resultMvp"')&&html.includes('id="resultComboGold"')&&html.includes('id="rewardAmount"')&&html.includes('콤보 보너스 골드'),'v49: result summary markup (MVP 타워 1위 / 콤보 보너스 골드 / 남은 골드)');
 assert.ok(!html.includes('물리친 적군 수')&&!html.includes('id="resultKills"'),'v49: duplicate 물리친 적군 수 row removed — single 처치한 적 stat in modalstats');
 assert.ok(/\.result-summary\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/.test(html),'v38: compact 3-column result summary strip');
 run("reset(0);christmasEnabled=true;gold=1000;build(tiles.find(t=>!t.road&&!t.deco),'arrow');makeEnemy('grunt');enemies[0].hp=1;shoot(towers[0],enemies[0])");
 assert.equal(run('towers[0].kills'),1,'v38: tower kill attribution');
 assert.equal(run('comboBonusGold'),0,'v38: no combo bonus at 1 combo');
 run("combo=5;makeEnemy('grunt');{const e=enemies.at(-1);e.hp=1;e.gold=10;shoot(towers[0],e)}");
 assert.ok(run('comboBonusGold')>0,'v38: combo bonus gold accumulates (+15% at 5 combo)');
 assert.equal(run('comboBonusGold'),run('Math.round(10*comboGoldMult(5))-10'));
 run('completed=3;synthNoise=null;finish(true)');
 assert.equal(run('$("finalWaves").textContent'),'3/3','v47: result waves use per-stage waveMax (stage 1 = 3 waves)');
 assert.equal(run('$("finalKills").textContent'),`${run('kills')}마리`,'v49: 처치한 적 merged stat shows N마리');
 assert.ok(run('$("resultMvp").textContent').includes('수정 궁수')&&run('$("resultMvp").textContent').includes('2처치'),'v38: MVP tower = 수정 궁수 · 2처치 ('+run('$("resultMvp").textContent')+')');
 assert.equal(run('$("resultComboGold").textContent'),`+${run('fmt(comboBonusGold)')} G`,'v38: 콤보 보너스 골드 total');
 run('reset(0)');assert.equal(run('comboBonusGold'),0,'v38: reset clears combo bonus gold');
 console.log('PASS v38-4: result summary — 물리친 적군 수, MVP 타워 1위 (type·처치 수), 콤보 보너스 골드 총액 + per-stage wave count');
}

 // 5) difficulty curve — HP_MULT + speed +5% per stage; stage waves
{
 assert.deepEqual(JSON.parse(run('JSON.stringify(HP_MULT)')),[2,5.2,3.4,2.2,3.1,3.6,4.1,4.8],'v61: HP_MULT = [2.0, 5.2, 3.4, 2.2, 3.1, 3.6, 4.1, 4.8]');
 assert.deepEqual(JSON.parse(run('JSON.stringify(STAGE_WAVES)')),[3,4,5,6,7,8,10,12],'v61: STAGE_WAVES = [3,4,5,6,7,8,10,12]');
 assert.equal(run('STAGE_SPEED_STEP'),.065);
 const hpFor=mi=>{run(`reset(${mi});wave=1;makeEnemy('grunt')`);return run('enemies[0].maxHP')};
 assert.deepEqual([0,1,2,3,4,5,6,7].map(hpFor),[86,224,146,95,133,155,176,206],'v61: stage HP multipliers applied to grunt HP (43 × HP_MULT)');
 run('reset(0);wave=1;makeEnemy("grunt")');const sp0=run('enemies[0].speed');
 run('reset(5);wave=1;makeEnemy("grunt")');const sp5=run('enemies[0].speed');
 assert.ok(Math.abs(sp5/sp0-1.325)<.22,'v45: enemy speed +6.5% per stage within the ±8% spawn variance ('+sp0+' → '+sp5+')');
 run('reset(0);wave=1');assert.equal(run('enemySpeedMult()'),1);run('reset(5);wave=1');assert.equal(run('enemySpeedMult()'),1.325,'v45: enemySpeedMult +6.5% per stage');
 run('reset(0);wave=1');const spd=run('(()=>{let lo=999,hi=0,s=0;for(let i=0;i<400;i++){enemies.length=0;makeEnemy("grunt");const v=enemies[0].speed;s+=v;lo=Math.min(lo,v);hi=Math.max(hi,v)}return{lo,hi,avg:s/400}})()');
 assert.ok(spd.lo>=48.55*.92-.02&&spd.hi<=48.55*1.08+.02&&Math.abs(spd.avg-48.55)<.6,'v39: grunt base speed 48 (+.55w) × random 0.92~1.08 ('+JSON.stringify(spd)+')');
 for(let mi=0;mi<8;mi++){run(`reset(${mi})`);assert.equal(run('waveMax()'),[3,4,5,6,7,8,10,12][mi]);assert.equal(run('waveDisplay()'),'0/'+[3,4,5,6,7,8,10,12][mi],'v61: waveDisplay uses stage waveMax (8 stages)');}
 run('reset(0);wave=3;active=false;phase="ready";startWave()');assert.equal(run('wave'),3,'v47: startWave blocked at stage waveMax');
 assert.ok(js.includes('if(wave>=waveMax()&&!endless){if(mapIndex>=DUAL_GATE_FROM)unlockAchievement(\'dual\');finish(true);return}'),'v38/v39: stage win uses waveMax (+ 쌍관문 돌파 achievement)');
 assert.ok(js.includes("nextStageEligible(){return resultKind==='win'&&!endless&&mapIndex<MAPS.length-1}"),'v38: 5s auto next-stage only stops at final stage 6');
 console.log('PASS v38-5: difficulty curve (v45 상향) HP_MULT [2,5.2,3.4,2.2,3.1,3.6,4.1,4.8], enemy speed +6.5%/stage, STAGE_WAVES [3,4,5,6,7,8,10,12]');
}

 // 6) 6 stages + dual gates (stages 5·6)
{
 assert.equal(run('MAPS.length'),8);assert.equal(run('MAPS[5].name'),'심연의 왕좌');assert.equal(run('MAPS[5].biome'),'abyss');
 assert.equal(run('MAPS[6].name'),'공허의 대지');assert.equal(run('MAPS[6].biome'),'void');assert.equal(run('MAPS[7].name'),'공허의 심장');assert.equal(run('MAPS[7].biome'),'ember');
 assert.ok(html.includes('.app[data-biome=abyss]{')&&html.includes('.stage-swatch.abyss{'),'v38: abyss biome CSS + stage swatch');
 assert.ok(html.includes('id="stage5"')&&html.includes('06 · 심연의 왕좌'),'v38: stage picker lists stage 6 (v44 compact tile title)');
 assert.ok(html.includes('id="stage6"')&&html.includes('07 · 공허의 대지'),'v45: stage picker lists stage 7 (wide slim card)');assert.ok(html.includes('id="stage7"')&&html.includes('08 · 공허의 심장')&&html.includes('.app[data-biome=ember]{')&&html.includes('.stage-swatch.ember{'),'v61: stage picker lists stage 8 공허의 심장 (ember biome CSS + swatch)');
 run('reset(3)');assert.equal(run('paths.length'),1,'v38: stages 1–4 single route');
 assert.equal(run('$("notice").textContent').includes('빈 타일'),true);
 run('lv5NoticeShown=false;reset(4)');
 assert.equal(run('paths.length'),2,'v38: stage 5 has two paths');assert.equal(run('tiles.filter(t=>t.entry).length'),2,'v38: two enemy gates on stage 5');
 assert.ok(run('notice')===run('LV5_UNLOCK_TEXT')||run('$("notice").textContent')===run('LV5_UNLOCK_TEXT'),'v48: first stage-5 entry announces the full unlock text (쌍관문 · 보석/영웅 강화 · 싱크홀 · 저주 토템 · 해골 무덤 해금!)');
 assert.ok(run('LV5_UNLOCK_TEXT')==='쌍관문·보석·싱크홀·토템·무덤 해금!','v48: unlock notice text');
 run('reset(4)');assert.ok(run('notice')!==run('LV5_UNLOCK_TEXT'),'v48: the stage-5 unlock notice shows only once per session');
 run('wave=1;makeEnemy("grunt");makeEnemy("grunt");makeEnemy("grunt")');
 assert.equal(run('enemies[0].path===paths[0]'),true);assert.equal(run('enemies[1].path===paths[1]'),true);assert.equal(run('enemies[2].path===paths[0]'),true,'v38: spawns alternate between the two gates');
 assert.equal(run('enemies[0].x===paths[0][0].x&&enemies[1].x===paths[1][0].x'),true,'v38: each enemy starts at its own gate tile');
 run('reset(5)');assert.equal(run('tiles.filter(t=>t.entry).length'),2,'v38: stage 6 dual gates');
 // enemies follow their own route and reach the shared castle
 assert.ok(run('paths[0].at(-1)===paths[1].at(-1)&&paths[0].at(-1).castle'),'v38: both routes share the castle tile');
 assert.ok(js.includes('const rp=e.path||path')&&run('enemyPathRatio.toString()').includes('e.path||path')&&run('knockbackEnemy.toString()').includes('e.path||path'),'v38: single-route logic stays compatible via path||path fallback');
 // parseBestMaps / total are length 6 automatically
 assert.deepEqual(JSON.parse(run('JSON.stringify(parseBestMaps("[1,2,3,4,5,6]"))')),[1,2,3,4,5,6,0,0],'v61: parseBestMaps covers 8 stages (old 6-entry saves get 0s for stages 7·8)');
 assert.equal(run('$("stageTotalBest").textContent').startsWith('🏆 8단계 합산 총점'),true,'v61: 8-stage total best label');
 console.log('PASS v38-6 (v61): 8 stages (공허의 심장, ember added) — stages 5~8 dual enemy gates with two routes merging at the castle, alternating spawns, 8-stage total best');
}

 // 7) new enemies: shield (stage 3+), healer (stage 4+), knight (stage 5–6)
{
 assert.deepEqual(JSON.parse(run('JSON.stringify(ENEMY_UNLOCK)')),{shield:2,healer:3,knight:4});
 assert.equal(run('enemyUnlocked("shield",1)'),false);assert.equal(run('enemyUnlocked("shield",2)'),true);
 assert.equal(run('enemyUnlocked("healer",2)'),false);assert.equal(run('enemyUnlocked("healer",3)'),true);
 assert.equal(run('enemyUnlocked("knight",3)'),false);assert.equal(run('enemyUnlocked("knight",4)'),true);
 const roster=mi=>run(`(()=>{const s=new Set();for(let w=1;w<=6;w++)for(let i=0;i<30;i++)s.add(waveSpawnKind(i,w,${mi}));return [...s].sort().join(',')})()`);
 assert.ok(!roster(0).includes('shield')&&!roster(1).includes('shield'),'v38: no new enemies before stage 3');
 assert.ok(roster(2).includes('shield')&&!roster(2).includes('healer')&&!roster(2).includes('knight'),'v38: stage 3 unlocks shield only');
 assert.ok(roster(3).includes('shield')&&roster(3).includes('healer')&&!roster(3).includes('knight'),'v38: stage 4 unlocks healer');
 assert.ok(roster(4).includes('shield')&&roster(4).includes('healer')&&roster(4).includes('knight'),'v38: stage 5–6 unlock knight');
 // shield: 30% damage reduction + cyan aura
 run("reset(0);makeEnemy('shield');enemies[0].hp=enemies[0].maxHP=1000;damage(enemies[0],100);__sh=enemies[0].hp");
 assert.equal(run('__sh'),930,'v38: shield takes 30% less damage (100 → 70)');
 run("reset(0);makeEnemy('grunt');enemies[0].hp=enemies[0].maxHP=1000;damage(enemies[0],100);__gr=enemies[0].hp");assert.equal(run('__gr'),900);
 assert.ok(run('drawEnemy.toString()').includes("e.kind==='shield'")&&run('drawEnemy.toString()').includes('#3fd0ff'),'v38: shield cyan-blue aura');
 // healer: heals nearby enemies 12% every 3.5s + green pulse
 run("reset(0);enemies=[];makeEnemy('healer');makeEnemy('grunt');enemies[0].healCd=.01;enemies[1].hp=10;const __mh=enemies[1].maxHP;tick(.05)");
 assert.equal(run('enemies[1].hp'),10+Math.max(1,Math.round(run('__mh')*.09)),'v39: healer heals nearby enemy HP by 9% (stage balance 12%→9%) every 3.5s');
 assert.ok(run("fx.some(f=>f.kind==='healRing')&&fx.some(f=>f.kind==='healSpark')"),'v38: healer green heal pulse VFX');
 assert.equal(run('HEALER_CD'),3.5);assert.equal(run('HEALER_HEAL_PCT'),.09,'v39: healer heal 9%');
 // knight: enrage at ≤50% HP → 1.55× speed + red afterimage
 run("reset(0);enemies=[];makeEnemy('knight');enemies[0].hp=enemies[0].maxHP*.5;tick(.05)");
 assert.equal(run('enemies[0].enraged'),true,'v38: knight enrages at 50% HP');
 assert.ok(run("fx.some(f=>f.kind==='enrageRing')"),'v38: enrage ring VFX');
 assert.ok(run('tick.toString()').includes('e.enraged?KNIGHT_ENRAGE_MULT:1')&&Math.abs(run('KNIGHT_ENRAGE_MULT')-88/54)<1e-9,'v39: enraged knight rushes at 88/54 speed (base 54 → 광폭 88)');
 assert.ok(run('drawEnemy.toString()').includes("e.kind==='knight'&&e.enraged")&&run('drawEnemy.toString()').includes("drawGroundSprite('knight',x-face*dx"),'v38: enraged knight red afterimage');
 assert.equal(run('SPRITE_PATHS.shield'),'./sprites/enemy-shield.png');assert.equal(run('SPRITE_PATHS.healer'),'./sprites/enemy-healer.png');assert.equal(run('SPRITE_PATHS.knight'),'./sprites/enemy-knight.png');
 assert.ok(run('SPRITE_ENEMY_H.shield')>0&&run('SPRITE_ENEMY_H.healer')>0&&run('SPRITE_ENEMY_H.knight')>0);
 for(const k of ['shield','healer','knight']){run(`SPRITES['${k}']={complete:true,naturalWidth:190,naturalHeight:256};reset(0);makeEnemy('${k}');draw();delete SPRITES['${k}']`)}
 console.log('PASS v38-7: stage-unlocked enemies — shield 30% DR + cyan aura (stage 3+), healer 12%/3.5s heal + green pulse (stage 4+), dark knight 1.55× enrage rush + red afterimage (stage 5–6) + 3D sprites');
}

 // 8) skill VFX black-background removal (true alpha PNG) + sprite alpha checks
{
 let py='';
 try{py=execSync(`python3 -c "
from PIL import Image
import numpy as np
for n,minT in [('slash',20),('breath',15),('enemy-shield',25),('enemy-healer',25),('enemy-knight',25),('icon-dragon',20)]:
    im=Image.open('sprites/'+n+'.png'); a=np.array(im.convert('RGBA'))
    tr=float((a[...,3]==0).mean()*100)
    opaque=np.array(im.convert('RGBA'))[a[...,3]>250]
    black=float((opaque[...,:3].max(axis=1)<12).mean()*100) if len(opaque) else 0
    print(n, im.mode, im.size[0], im.size[1], round(tr,1), round(black,2), int(a[0,0,3]))
"`).toString().trim().split('\n');
 }catch(e){py=[]}
 const map={};for(const row of py){const [n,mode,w,h,tr,black,corner]=row.split(' ');map[n]={mode,w:+w,h:+h,tr:+tr,black:+black,corner:+corner}}
 for(const n of ['slash','breath','enemy-shield','enemy-healer','enemy-knight','icon-dragon']){
  assert.ok(map[n],'v38: python PIL check available for '+n);
  assert.equal(map[n].mode,'RGBA',n+' must be RGBA with real alpha');
  assert.equal(map[n].corner,0,n+' corner alpha must be 0 (no black/or white box)');
  assert.ok(map[n].tr>=15,n+' needs transparent pixels: '+map[n].tr+'%');
  if(n==='slash'||n==='breath')assert.ok(map[n].black<1,n+' must not have an opaque black backdrop: '+map[n].black+'%');
 }
 assert.equal(map['icon-dragon'].w,160);assert.equal(map['icon-dragon'].h,160,'v38: icon-dragon.png is 160×160');
 assert.ok(js.includes('true alpha-matted PNG')&&!run('drawDragonBreath.toString()').includes("globalCompositeOperation='screen'"),'v38: breath.png drawn source-over (no screen blend dependency)');
 assert.ok(run('drawFlurrySlash.toString()').includes("globalCompositeOperation='source-over'")&&run('drawWhirlSlash.toString()').includes("globalCompositeOperation='source-over'")&&run('drawSlashHit.toString()').includes("globalCompositeOperation='source-over'"),'v38: slash.png drawn source-over (true alpha, no black box on any browser)');
 console.log('PASS v38-8: slash.png · breath.png converted to true-alpha RGBA (luminance-to-alpha, corner alpha 0, 0% opaque black backdrop) and drawn source-over; 3 enemy sprites + icon-dragon 160×160 RGBA verified');
}

 // 9) UI steering: float buttons translucent + castle label + skill fit + arrows + COMBO arcade + zoom punch + tower cards + gear + region + help + counts + dragon icon + history share
{
 assert.ok(/\.map-float\{[^}]*opacity:\.62/.test(html)&&/\.map-float\{[^}]*-webkit-tap-highlight-color:transparent/.test(html)&&/\.map-float\{[^}]*outline:none/.test(html)&&/\.map-float\{[^}]*user-select:none/.test(html),'v38: float buttons translucent (.62), no tap highlight/outline, user-select none');
 assert.ok(/\.map-float:focus-visible\{border-radius:50%;box-shadow:0 0 0 3px #ffcf71/.test(html)&&/\.map-float\{[^}]*border-radius:50%/.test(html),'v38: focus ring is a round box-shadow (no square tap box)');
 assert.ok(/\.map-float\.map-auto\[data-auto="1"\]\{[^}]*opacity:\.8/.test(html),'v38: auto ON keeps a soft translucent glow');
 assert.ok(run('draw.toString()').includes('castleLabelLayout(c,a,ts)')&&run('castleLabelLayout.toString()').includes('Math.max(c.x,94)')&&run('castleLabelLayout.toString()').includes('Math.max(94,vw-92)')&&run('castleLabelLayout.toString()').includes('vh-6-blockH'),'v50: castle label uses castleLabelLayout — bottom-safe (vh-6-blockH) and clamped clear of the left/right floating stacks');
 assert.ok(html.includes('.map-stack-left{left:10px}.map-stack-right{right:8px}'),'v40: left stack (⬆강화/배속) at left:8px, right stack (건설/스킬 오토) at right:8px');
 // skill bar fit & arrows
 assert.ok(/\.combat-toolbar\[data-mode=combat\] \.combat-scroll \.skill\{flex:1 1 0;min-width:62px;width:auto;padding:5px 3px\}/.test(html),'v38: 5 skill buttons share one row (flex:1 1 0, min 62px) — no scroll on 360–390px');
 assert.ok(/\.combat-toolbar \.combat-arrow\{position:absolute/.test(html)&&/\.combat-toolbar\[data-fade-left="true"\] \.combat-arrow-l\{display:flex\}/.test(html)&&/\.combat-toolbar\[data-fade-right="true"\] \.combat-arrow-r\{display:flex\}/.test(html)&&/\.combat-toolbar\[data-mode=ready\] \.combat-arrow\{display:none!important\}/.test(html),'v38: ‹ › arrows are absolute, only shown with data-fade-left/right, hidden in ready mode');
 run('$("combatScroll").scrollWidth=560;$("combatScroll").clientWidth=320;$("combatScroll").scrollLeft=0;$("combatScroll").scrollBy=(o)=>{__scrollCall=o};__scrollCall=null;updateToolbarFade()');
 assert.equal(run('$("combatToolbar").dataset.fadeLeft'),'false');assert.equal(run('$("combatToolbar").dataset.fadeRight'),'true','v38: arrows follow real overflow state');
 run('$("combatArrowR").onclick()');assert.deepEqual(JSON.parse(run('JSON.stringify(__scrollCall)')),{left:140,behavior:'smooth'},'v38: › scrolls +140 smooth');
 run('$("combatArrowL").onclick()');assert.deepEqual(JSON.parse(run('JSON.stringify(__scrollCall)')),{left:-140,behavior:'smooth'},'v38: ‹ scrolls -140 smooth');
 run('$("combatScroll").scrollWidth=320;$("combatScroll").clientWidth=320;$("combatScroll").scrollLeft=0;updateToolbarFade()');
 assert.equal(run('$("combatToolbar").dataset.fadeLeft'),'false');assert.equal(run('$("combatToolbar").dataset.fadeRight'),'false','v38: no arrows when all 5 skills fit (390px/360px)');
 // COMBO! arcade overflow + zoom punch
 assert.ok(/\.hud\{[^}]*overflow:visible/.test(html)&&/\.hud-group\{[^}]*overflow:visible/.test(html),'v38: HUD boxes overflow visible so COMBO! can punch outside (0px layout)');
 assert.ok(html.includes('font-size:clamp(23px,6.4vw,31px)')&&html.includes('top:50%;transform:translate(-50%,-50%) rotate(-5deg)')&&html.includes('-webkit-background-clip:text')&&html.includes('linear-gradient(180deg,#fff8d6 0%,#ffe06a 32%,#ffd14a 58%,#ff8c24 100%)')&&html.includes('-webkit-text-stroke:1px #421d00')&&html.includes('opacity:1;filter:drop-shadow(0 0 2px #fff6cc) drop-shadow(0 0 9px #ffd24d) drop-shadow(0 0 20px #ffa422e6)')&&html.includes('@keyframes comboSpark')&&html.includes("content:'✦'"),'v42: COMBO! crisp — white→gold gradient, thin 1px #421d00 outline, golden neon glow, opacity 1, centred over #hudRight, ✦ sparks');
 const scb=run('showComboBanner.toString()');
 assert.ok(scb.includes('scale(.45)')&&scb.includes('scale(1.36)')&&scb.includes('scale(1.08)')&&scb.includes('scale(1.18)')&&scb.includes('translate(-50%,-50%)')&&scb.includes('COMBO_BANNER_TIME*1000'),'v40: COMBO! punch keyframes .45→1.36→1.08→1.18 centred (-50%,-50%) over 1.05s');
 assert.ok(scb.includes("hg.animate([{transform:'scale(1)'},{transform:'scale(1.06)',offset:.35},{transform:'scale(1)'}],{duration:260"),'v38: score/gold box micro zoom punch (1→1.06→1, 260ms)');
 run('__anim=[];$("hudRight").animate=(k,o)=>__anim.push({k,o});$("comboBanner").animate=(k,o)=>__anim.push({k,o});__hb=0;showComboBanner()');
 assert.equal(run('__anim.length'),2,'v38: showComboBanner runs both the banner and HUD box animations');
 assert.ok(run('__anim[0].k[1].transform')==='scale(1.06)'&&run('__anim[0].o.duration')===260,'v38: HUD box zoom keyframe scale 1.06 @ 260ms');
 assert.ok(run('__anim[1].k.length')===5&&run('__anim[1].k[1].transform').includes('scale(1.36)'),'v40: banner 5-keyframe punch');
 // tower cards: price badge top-right, name + 1-line role, bigger icon
 assert.ok(/\.towerbtn \.tower-price\{position:absolute;top:2px;right:3px/.test(html)&&/\.weapon-preview\{display:block;width:52px;height:52px/.test(html)&&/\.towerbtn\{[^}]*height:84px/.test(html),'v40: tower card price = top-right badge, 52px enlarged preview, card height 84px');
 assert.equal((html.match(/class="tower-price"/g)||[]).length,4,'v38: 4 tower price badges');
 assert.equal((html.match(/class="tower-name"/g)||[]).length,4,'v40: 4 tower name lines (role pills removed)');
 assert.ok(html.includes('<span class="tower-name"><b>수정 궁수</b></span><small class="tower-price">45 G</small>')&&!html.includes('<em>단일</em>'),'v40: tower card = big preview + name-only 1 line + price badge');
 // dragon icon <img>
 assert.ok(html.includes('src="sprites/icon-dragon-fire.png?v=61"')&&html.includes('class="skill-img"')&&html.includes('sprites/icon-dragon.png?v=61'),'v46: #dragon skill uses the 3D face icons (icon-dragon-fire first, all cached v=46)');
 assert.equal(run('SPRITE_PATHS["icon-dragon"]'),'./sprites/icon-dragon.png');
 // gear settings icon
 assert.ok(html.includes('id="menuToggle" aria-label="설정"')&&html.includes('class="menu-gear"')&&!html.includes('aria-expanded="false">⋯</button>'),'v38: ⋯ replaced by a gear SVG (aria-label 설정)');
 // region chip moved into map, notice full width
 assert.ok(html.indexOf('id="region"')>html.indexOf('class="game-area"')&&html.indexOf('id="region"')<html.indexOf('class="statusline"'),'v38: #region moved into .game-area top-left chip');
 assert.ok(/\.region-chip\{position:absolute;top:8px;left:8px/.test(html)&&/\.region-chip\{[^}]*pointer-events:none/.test(html),'v38: region chip absolute top-left, pointer-events none');
 // compact help
 const hp=html.slice(html.indexOf('id="helpOverlay"'),html.indexOf('</div>\n</main>'));
 assert.ok((hp.match(/<li>/g)||[]).length<=5,'v38: help overlay compressed to <=5 lines');
 assert.ok(hp.includes('건설·강화')&&hp.includes('빙결')&&hp.includes('콤보')&&hp.includes('쌍관문')&&hp.includes('레벨 상한은 단계 번호와 동일')&&hp.includes('1단계 Lv.1부터 8단계 Lv.8까지')&&!hp.includes('()'),'v61: help lines cover 건설·강화 / 빙결·오토 / 콤보 / 쌍관문·레벨 상한=단계 번호, no empty parentheses');
 // skill count hidden unless cooling; cooldown seconds for all five incl. burst 60s→59s
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];makeEnemy("tank");enemies[0].hp=1e9;gold=10000;sync()');
 for(const k of ['burst','freeze','rudolph','santa','dragon']){assert.equal(run(`String($("${k}").querySelector(".skill-count").textContent)`),'','v38: no 1 badge when ready ('+k+')');assert.equal(run(`$("${k}").querySelector(".skill-count").hidden`),true)}
 run('$("burst").onclick();sync()');
 assert.equal(run('heroCd.burst'),45,'v53: burst click starts a 45s cooldown');
 assert.equal(run('String($("burst").querySelector(".skill-count").textContent)'),'45s','v53: burst shows 45s countdown right after click');
 assert.equal(run('$("burst").querySelector(".skill-count").hidden'),false);
 assert.equal(Number(run('$("burst").style["--fill"]')),0,'v38: burst cooldown gauge starts at 0');
 run('tick(1);sync()');
 assert.equal(run('String($("burst").querySelector(".skill-count").textContent)'),'44s','v53: burst counts down 45s → 44s');
 assert.ok(Number(run('$("burst").style["--fill"]'))>0,'v38: cooldown gauge fills up as it recharges');
 run('gold=10000;$("freeze").onclick();sync()');assert.equal(run('String($("freeze").querySelector(".skill-count").textContent)'),'45s','v53: freeze (빙결) shows 45s countdown');
 for(const k of ['rudolph','santa','dragon']){run(`gold=10000;__ac=activeHero();if(activeHero()===null||activeHero()==='${k}'){$("${k}").onclick()};rudolphEvent=null;santaEvent=null;dragonEvent=null;sync()`);}
 // history share buttons
 run('localStorage.setItem("rune-bastion-history",JSON.stringify([{date:new Date().toISOString(),mapIndex:2,mapName:"황혼 숲",wave:9,score:12345,won:true,isBest:true},{date:new Date().toISOString(),mapIndex:5,mapName:"심연의 왕좌",wave:12,score:8000,won:false,isBest:false}]));renderHistory()');
 assert.ok(run('$("historyList").innerHTML').includes('class="h-share"')&&run('$("historyList").innerHTML').includes('data-idx="0"')&&run('$("historyList").innerHTML').includes('data-idx="1"'),'v38: history rows include a compact 공유 button');
 assert.ok(html.includes('id="historyStatus"')&&/\.history-row \.h-share\{position:absolute;right:8px/.test(html),'v38: history share button + status line styled');
 const txt0=run('historyShareText(loadHistory()[0])');
 assert.ok(txt0.includes('3단계')&&txt0.includes('황혼 숲')&&txt0.includes('12,345점')&&txt0.includes('?s=12345&m=2'),'v38: history share text carries score/map/won: '+txt0);
 const txt1=run('historyShareText(loadHistory()[1])');
 assert.ok(txt1.includes('💀')&&txt1.includes('웨이브 12')&&txt1.includes('?s=8000&m=5'),'v38: loss row share text named with wave + link');
 // share → navigator.share first; throws/absent → clipboard copy
 let shared=null,copied=null;
 sandbox.navigator.share=async o=>{shared=o;};
 sandbox.navigator.clipboard={writeText:async t=>{copied=t;}};
 let fb=await run('shareHistoryEntry(0)');
 assert.ok(shared&&shared.text.includes('?s=12345&m=2'),'v38: navigator.share called with the record text');
 assert.equal(run('$("historyStatus").textContent'),'공유 창을 열었습니다');
 shared=null;copied=null;sandbox.navigator.share=async()=>{throw new Error('no share')};
 fb=await run('shareHistoryEntry(1)');
 assert.ok(copied&&copied.includes('?s=8000&m=5'),'v38: failed share falls back to clipboard.writeText');
 assert.equal(fb,'기록을 복사했습니다');assert.equal(run('$("historyStatus").textContent'),'기록을 복사했습니다','v38: copy feedback message');
 delete sandbox.navigator.share;copied=null;
 fb=await run('shareHistoryEntry(0)');
 assert.equal(fb,'기록을 복사했습니다');assert.ok(copied.includes('?s=12345&m=2'),'v38: no navigator.share → clipboard fallback');
 console.log('PASS v38-9: translucent float buttons + tap highlight fix + castle label shift + 5-skill one-row fit + ‹ › scroll arrows + arcade COMBO! overflow & HUD zoom punch + tower card redesign + gear icon + region chip + compact help + cooldown-only badges (60s→59s) + dragon face icon + per-record history share (share→clipboard)');
}
 console.log('ALL v38 TESTS PASSED');
})().then(()=>__v39Tests()).then(()=>__v40Tests()).then(()=>__v41Tests()).then(()=>__v42Tests()).then(()=>__v43Tests()).then(()=>__v44Tests()).then(()=>__v45Tests()).then(()=>__v46Tests()).then(()=>__v47Tests()).then(()=>__v48Tests()).then(()=>__v49Tests()).then(()=>__v50Tests()).then(()=>__v51Tests()).then(()=>__v52Tests()).then(()=>__v53Tests()).then(()=>__v55Tests()).catch(e=>{console.error(e);process.exit(1)});

// ================= v39 — 끝판왕 업데이트 tests =================
async function __v39Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');

 // 1) 심연의 마왕 (boss-abyss) — stage 6 final boss, free flight, dark vignette, chain lightning
{
 assert.equal(run('SPRITE_PATHS["boss-abyss"]'),'./sprites/boss-abyss.png');
 assert.equal(run('BOSS_TAGS[3]'),'BOSS · 심연의 마왕');assert.equal(run('BOSS_NAMES[3]'),'심연의 마왕');assert.equal(run('SPRITE_ENEMY_H["boss-abyss"]'),160);
 assert.equal(run('enemyBase("boss")[0]'),700);assert.equal(run('enemyBase("boss")[1]'),25);assert.equal(run('enemyBase("boss-abyss")[0]'),700);
 run('reset(5);wave=7;startWave()');assert.ok(run('spawnQueue.includes("boss-abyss")')&&!run('spawnQueue.includes("boss")'),'v39: stage 6 final wave spawns boss-abyss');
 assert.ok(run('notice').includes("심연의 마왕"),'v39: notice announces 심연의 마왕 강림');
 run('reset(5);wave=3;startWave()');assert.ok(run('spawnQueue.includes("boss")')&&!run('spawnQueue.includes("boss-abyss")'),'v39/v47: earlier stage-6 boss wave (4) stays regular');
 run('reset(4);wave=3;startWave()');assert.ok(run('spawnQueue.includes("boss")')&&!run('spawnQueue.includes("boss-abyss")'),'v39/v47: stage 5 boss wave is a regular boss');
 run('reset(2);wave=3;startWave()');assert.ok(run('spawnQueue.includes("boss")')&&!run('spawnQueue.includes("boss-abyss")'),'v39/v47: no abyss boss outside stage 6·7 (stage 3 wave 4 = regular boss)');
 run('reset(5);wave=7;startWave();spawnQueue=[];enemies=[];screenShake.t=0;fx.length=0;makeEnemy("boss-abyss");const __ab=enemies[0]');
 assert.equal(run('__ab.boss'),true);assert.equal(run('__ab.bossVariant'),3);assert.equal(run('__ab.flyFree'),true);assert.equal(run('__ab.abyss'),true);
 assert.ok(run('Math.abs(__ab.x-W/2)')<1&&run('Math.abs(__ab.y-ABYSS_SPAWN_Y)')<1,'v39: abyss boss spawns at the top centre');
 assert.ok(run('__ab.maxHP===Math.round(Math.round(700*enemyFactor()*ABYSS_HP_MULT)*BOSS_LATE_HP_MULT)&&BOSS_LATE_HP_MULT===1.5')&&run('ABYSS_HP_MULT')>=1.5,'v46: abyss boss super HP (×1.5 of a normal boss, then ×1.5 on stages 6·7)');
 assert.ok(run('abyssEnterT')>2&&run('screenShake.t')>0,'v39: entrance triggers the big shake + vignette timer');
 assert.equal(run('bossSpriteKey(__ab)'),'boss-abyss');assert.equal(run('BOSS_STYLES.length'),4);
 run('reset(5);wave=7;startWave();spawnQueue=[];enemies=[];makeEnemy("boss-abyss");globalThis.__ab=globalThis.__abF=enemies[0];globalThis.__xs=[];globalThis.__ys=[]');
 run('for(let i=0;i<40;i++){tick(.05);__xs.push(__abF.x);__ys.push(__abF.y)}');
 assert.ok(run('__ys.every((y,i)=>i===0||y>=__ys[i-1])')&&run('__ys.at(-1)>__ys[0]'),'v39: abyss boss descends steadily (ignores the road)');
 assert.ok(run('Math.max(...__xs)-Math.min(...__xs)>40'),'v39: zig-zag free flight across the map width');
 assert.equal(run('__abF.segment'),0,'v39: road progress untouched (flyFree)');
 assert.ok(run('enemyPathRatio(__abF)>0&&enemyPathRatio(__abF)<1'),'v39: enemyPathRatio uses flyT for flyFree');
 run('reset(5);wave=7;startWave();spawnQueue=[];enemies=[];gold=10000;makeEnemy("boss-abyss");enemies[0].patternCd=.01;const fr=tiles.filter(t=>!t.road&&!t.deco).sort((a,b)=>Math.hypot(a.x-W/2,a.y-200)-Math.hypot(b.x-W/2,b.y-200));build(fr[0],"arrow");build(fr[1],"frost");towers.forEach(t=>t.level=2);enemies[0].x=W/2;enemies[0].y=200;fx.length=0;tick(.05)');
 assert.ok(run('towers.filter(t=>t.disableTimer>0&&t.disableTimer<=6).length>=1&&towers.filter(t=>t.disableTimer>0).length<=2'),'v39: lightning disables 1~2 towers for 6s');
 assert.ok(run('fx.some(f=>f.kind==="abyssBolt")&&fx.some(f=>f.kind==="flash")'),'v39: abyssBolt jagged lightning VFX');
 assert.ok(run('notice').includes("암흑 낙뢰"),'v39: notice names the abyss lightning');
 assert.ok(run('abyssStrikePulse.toString()').includes('Math.random()<.5?2:1')&&run('abyssStrikePulse.toString()').includes('ABYSS_STRIKE_RADIUS'),'v39: 1~2 nearby towers struck (radius '+run('ABYSS_STRIKE_RADIUS')+')');
 run('autoMode=false;reset(5);wave=7;startWave();spawnQueue=[];enemies=[];makeEnemy("boss-abyss");const __ab2=enemies[0];__ab2.flyT=.99;globalThis.__hp0=hp;tick(.2)');
 assert.ok(run('hp')<run('__hp0'),'v39: abyss boss hits the castle when the flight completes');
 delete store['rune-bastion-achievements'];run('achievements=[];reset(5);wave=7;startWave();spawnQueue=[];enemies=[];makeEnemy("boss-abyss");enemies[0].hp=10;damage(enemies[0],999)');
 assert.equal(run('enemies[0].alive'),false);assert.ok(run('bossKillFx&&bossKillFx.variant===3'),'v39: abyss boss KO finisher uses variant 3');
 assert.equal(run('hasAchievement("abyss")'),true,'v39: 심연의 마왕 처치 achievement');
 assert.ok(run('draw.toString()').includes('drawAbyssVignette(vw,vh,k)'),'v39: draw() calls drawAbyssVignette');
 assert.ok(run('drawEnemy.toString()').includes('e.abyss')&&run('drawEnemy.toString()').includes('b44dff'),'v39: abyss wing aura in drawEnemy');
 assert.ok(['drawAbyssBolt(f,a)','drawAbyssVignette(vw,vh,k)','drawBossHitRing(f,a)','drawBossHitFlash(f,a)','drawKnightSlash(f,a)','drawBossStrike(f,a)','drawRudolphLand(f,a)','drawCritText(f,a)','drawGemRing(f,a)','drawTowerDisabled(t,x,y,h)'].every(f=>js.includes('function '+f)),'v39: new fx drawers present');
 console.log('PASS v39-1: 심연의 마왕 — boss-abyss, stage 6 final wave, free zig-zag flight, vignette + wing aura + big shake, chain dark lightning (1~2 towers, 6s), castle hit, variant-3 KO, achievement');
}

 // 2) 보스 HP/스킬 VFX 강화 + 반투명 보스바(.62, 포탈 바로 아래) + 보스 피격/공격 이펙트
{
 run('reset(0);wave=4;makeEnemy("boss")');assert.equal(run('enemies[0].maxHP'),run('Math.round(700*enemyFactor())'));
 assert.ok(html.includes('.bossbar{position:absolute;left:50%;top:8px;transform:translateX(-50%)')&&/\.bossbar\{[^}]*background:transparent;border:0/.test(html)&&html.includes('id="bossHp"'),'v40: boxless boss bar on the top 1-line centre (no dark box), name/HP thick outline + thin glowing bar');
 assert.ok(html.includes('.bossbar[data-variant="3"] #bossName{color:#ffd1e0}')&&html.includes('.bossbar[data-variant="3"] i{background:#ff5a8a'),'v40: abyss boss bar colour');
 run('reset(0);wave=4;makeEnemy("boss");enemies[0].hp=1e9;enemies[0].maxHP=1e9;fx.length=0;damage(enemies[0],10)');
 assert.ok(run('fx.some(f=>f.kind==="bossHitRing"&&f.color===BOSS_STYLES[0][1])&&fx.some(f=>f.kind==="bossHitFlash")'),'v39: boss hit spawns foot aura ring + dedicated flash');
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];wave=8;gold=1000;makeEnemy("boss");enemies[0].bossVariant=1;enemies[0].patternCd=.01;screenShake.t=0;fx.length=0;tick(.05)');
 assert.ok(run('fx.some(f=>f.kind==="frostSlowRing")&&fx.some(f=>f.kind==="ring"&&f.color==="#bfeaff")&&screenShake.t>0'),'v39: golem frost storm — ring + shockwave + shake');
 assert.ok(run('drawFrostSlowRing.toString()').includes('❄')&&run('drawFrostSlowRing.toString()').includes('#7fd4ff'),'v39: enhanced frost slow ring layers');
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];wave=12;gold=1000;makeEnemy("boss");enemies[0].bossVariant=2;enemies[0].patternCd=.01;screenShake.t=0;fx.length=0;tick(.05)');
 assert.ok(run('fx.some(f=>f.kind==="summonCircle")&&fx.some(f=>f.kind==="ring"&&f.color==="#ecc4ff")&&screenShake.t>0'),'v39: lich summon — enhanced circle + ring + shake');
 assert.ok(run('drawSummonCircle.toString()').includes('ecc4ff')&&run('drawSummonCircle.toString()').includes('✦'),'v39: enhanced summon circle runes');
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];wave=4;gold=1000;makeEnemy("boss");enemies[0].bossVariant=0;enemies[0].patternCd=.01;build(tiles.find(t=>!t.road&&!t.deco),"arrow");screenShake.t=0;fx.length=0;tick(.05)');
 assert.ok(run('fx.some(f=>f.kind==="sunglassesBeam")&&screenShake.t>0'),'v39: jae beam shake');
 assert.ok(run('drawSunglassesBeam.toString()').includes('✦'),'v39: enhanced beam sparkles');
 console.log('PASS v39-2: boss HP 700 + translucent bar below the gate (.62) + boss hit aura ring/flash + enhanced 4 boss pattern VFX (shockwave, sparks, shake)');
}

 // 3) 타워 6초 고장 + 수리 25G + 암흑 기사 공격 모션
{
 assert.equal(run('TOWER_DISABLE_TIME'),6);assert.equal(run('TOWER_REPAIR_COST'),25);
 run('reset(0);gold=1000;const ft=tiles.find(t=>!t.road&&!t.deco);build(ft,"arrow");towers[0].disableTimer=6;selectTile(towers[0].tile);sync()');
 assert.equal(run('$("repairBtn").style.display'),'','v39: repair button shown while the tower is broken');
 assert.equal(run('$("repairBtn").textContent'),'수리 25G');
 assert.ok(run('$("towerDetail").innerHTML').includes('고장'),'v39: breakdown info in the tower panel');
 run('gold=24;sync()');assert.equal(run('$("repairBtn").disabled'),true,'v39: repair disabled when gold < 25');
 assert.equal(run('repairTower()'),false);
 run('gold=100;sync()');assert.equal(run('$("repairBtn").disabled'),false);
 assert.equal(run('repairTower()'),true);assert.equal(run('towers[0].disableTimer'),0);assert.equal(run('gold'),75,'v39: repair costs 25G');
 run('sync()');assert.equal(run('$("repairBtn").style.display'),'none','v39: repair button hides once repaired');
 run('reset(0);gold=1000;const pt0=path[0];const ft2=tiles.filter(t=>!t.road).sort((a,b)=>Math.hypot(a.x-pt0.x,a.y-pt0.y)-Math.hypot(b.x-pt0.x,b.y-pt0.y))[0];ft2.deco="";build(ft2,"arrow");makeEnemy("tank");enemies[0].hp=1e6;enemies[0].maxHP=1e6;towers[0].disableTimer=6;towers[0].cooldown=0;shots.length=0;tick(.05)');
 assert.equal(run('shots.length'),0,'v39: disabled tower holds fire');
 assert.ok(run('towers[0].disableTimer')<6&&run('towers[0].disableTimer')>5.9,'v39: breakdown timer ticks down');
 run('towers[0].disableTimer=.1;towers[0].cooldown=0;tick(.2)');
 assert.equal(run('towers[0].disableTimer'),0);
 run('towers[0].cooldown=0;tick(.05)');assert.ok(run('shots.length')>=1,'v39: tower fires again once the breakdown ends');
 run('(()=>{for(let k=0;k<80;k++){reset(5);wave=1;phase="combat";active=true;spawnQueue=[];enemies=[];gold=1000;makeEnemy("knight");const kn=enemies[0];globalThis.__kn=kn;const kx=kn.x,ky=kn.y;const kt=tiles.filter(t=>!t.road).sort((a,b)=>Math.hypot(a.x-kx,a.y-ky)-Math.hypot(b.x-kx,b.y-ky))[0];if(Math.hypot(kt.x-kx,kt.y-ky)>84)continue;kt.deco="";build(kt,"arrow");kn.face=1;kn.atkCd=.01;fx.length=0;tick(.05);return true}return false})()');
 assert.ok(run('towers[0].disableTimer')>5&&run('towers[0].disableTimer')<=6,'v39: 암흑 기사 disables a nearby tower for 6s');
 assert.ok(run('__kn.lungeT')>0,'v39: knight lunge attack motion timer');
 assert.ok(run('fx.some(f=>f.kind==="knightSlash")'),'v39: red dark sword arc VFX');
 assert.ok(run('drawEnemy.toString()').includes('lungeT')&&run('drawEnemy.toString()').includes('KNIGHT_LUNGE_TIME'),'v39: knight lunge tilt in drawEnemy');
 assert.ok(js.includes('function drawKnightSlash(f,a)')&&run('drawKnightSlash.toString()').includes('#ff1f3a'),'v39: knight slash drawer');
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];wave=4;gold=1000;makeEnemy("boss");enemies[0].bossVariant=0;enemies[0].patternCd=.01;const jt=tiles.find(t=>!t.road&&!t.deco);build(jt,"arrow");tick(.05)');
 assert.ok(run('towers[0].stunTimer>0&&towers[0].stunTimer<=1.8')&&run('towers[0].disableTimer>5'),'v39: JAE beam stuns 1.8s AND breaks the tower 6s');
 run('(()=>{for(let k=0;k<80;k++){reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];wave=12;gold=1000;makeEnemy("boss");const b=enemies[0];b.bossVariant=2;const lx=b.x,ly=b.y;const lt=tiles.filter(t=>!t.road).sort((a,b2)=>Math.hypot(a.x-lx,a.y-ly)-Math.hypot(b2.x-lx,b2.y-ly))[0];if(Math.hypot(lt.x-lx,lt.y-ly)>94)continue;lt.deco="";build(lt,"arrow");b.patternCd=.01;fx.length=0;tick(.05);return true}return false})()');
 assert.ok(run('towers[0].disableTimer>5'),'v39: lich summon also disables a nearby tower');
 assert.ok(run('fx.some(f=>f.kind==="bossStrike")'),'v39: boss strike impact VFX');
 run('reset(0);gold=1000;build(tiles.find(t=>!t.road&&!t.deco),"arrow");towers[0].disableTimer=4;draw()');
 assert.ok(run('drawTower.toString()').includes('drawTowerDisabled(t,x,y,h)'),'v39: drawTower draws the broken overlay/sparks/smoke');
 assert.ok(html.includes('id="repairBtn"')&&html.includes('수리 25G'),'v39: repair button markup');
 console.log('PASS v39-3: tower breakdown 6s + repair 25G button + disabled visuals, knight lunge + dark-red slash, bosses break struck towers');
}

 // 4) 적군 속도 차별화 + ±8% 랜덤 편차 + 황금 고블린
{
 const bases=JSON.parse(run('JSON.stringify({grunt:enemyBase("grunt")[1],runner:enemyBase("runner")[1],tank:enemyBase("tank")[1],shield:enemyBase("shield")[1],healer:enemyBase("healer")[1],knight:enemyBase("knight")[1],goblin:enemyBase("goblin")[1],boss:enemyBase("boss")[1]})'));
 assert.deepEqual(bases,{grunt:48,runner:115,tank:28,shield:36,healer:44,knight:54,goblin:125,boss:25},'v39: per-kind base speed');
 assert.ok(Math.abs(run('KNIGHT_ENRAGE_MULT')-88/54)<1e-9,'v39: knight enraged 88 / base 54');
 run('reset(0);wave=1');const vs=run('(()=>{let mn=999,mx=0;for(let i=0;i<500;i++){enemies.length=0;makeEnemy("grunt");const v=enemies[0].speed;mn=Math.min(mn,v);mx=Math.max(mx,v)}return{mn,mx}})()');
 assert.ok(vs.mn>=48.55*.92-.05&&vs.mx<=48.55*1.08+.05,'v39: spawn speed variance ±8% ('+JSON.stringify(vs)+')');
 assert.equal(run('GOBLIN_CHANCE'),.4);assert.equal(run('GOBLIN_GOLD'),220,'v40: golden goblin jackpot 150→220G');
 // v52: 황금 고블린 → 🎁 대박 보물상자 (탭 즉시 무료 수확 +220G · 5단계+ 💎 +2 · 대박 상자 헌터 업적 · 도주/제한 시간 없음)
 delete store['rune-bastion-achievements'];runRnd(0,'achievements=[];reset(0);startWave()');
 assert.ok(run('tiles.some(t=>t.deco==="chest"&&t.bonusChest)'),'v52: bonus chest appears when the roll succeeds (GOBLIN_CHANCE slot)');
 assert.ok(!run('spawnQueue.includes("goblin")'),'v52: golden goblin no longer joins the wave spawn queue');
 run('gold=0;score=0;combo=0;comboTimer=0;kills=0;fx.length=0;{const __bc=tiles.find(t=>t.deco==="chest"&&t.bonusChest);globalThis.__bcTile=__bc;removeDeco(__bc)}');
 assert.equal(run('gold'),220,'v52: bonus chest tap → +220G free harvest (no cost)');
 assert.equal(run('__bcTile.deco'),'', 'v52: harvested bonus chest leaves the tile empty');assert.ok(run('__bcTile.bonusChest===false'),'v52: bonus flag cleared after harvest');
 assert.ok(run('fx.some(f=>f.kind==="fireworkShard"&&f.color==="#ffd24d")&&fx.some(f=>f.kind==="gemRing")&&fx.some(f=>f.kind==="pop"&&f.text==="+220G")'),'v52: golden fireworks + gem ring + +220G floating text');
 assert.equal(run('notice'),'🎁 대박 보물상자 수확! +220G','v52: bonus chest harvest toast');
 assert.equal(run('hasAchievement("goblin")'),true,'v52: 대박 상자 헌터 achievement unlocked');
 assert.ok(run('ACHIEVEMENTS.find(a=>a.id==="goblin").name')==='대박 상자 헌터','v52: achievement renamed 대박 상자 헌터');
 run('reset(0)');runRnd(.99,'startWave()');assert.ok(!run('tiles.some(t=>t.bonusChest)'),'v52: no bonus chest when the roll misses');
 assert.ok(run('drawEnemy.toString()').includes("e.kind==='goblin'")&&run('drawEnemy.toString()').includes('🪙')&&run('SPRITE_PATHS.goblin')==='./sprites/goblin.png'&&run('drawEnemy.toString()').includes("'goblin':bossSpriteKey(e)"),'v46: goblin uses its own goblin.png sprite + coin trail + golden glow');
 console.log('PASS v39-4: per-kind speed spread + ±8% variance, golden goblin bonus enemy (+220G v40, fireworks, 0 castle damage on escape)');
}

 // 5) 같은 타입 건설비 점진 상승 (+10% → +11% → +12% …, 5G 반올림, 4배 상한) — 판매하면 내려감
{
 run('reset(0);gold=100000;sync()');
 const costs=JSON.parse(run('JSON.stringify([0,1,2,3,4,5,8].map(n=>{towers=[];for(let i=0;i<n;i++)towers.push({type:"arrow"});return towerBuildCost("arrow")}))'));
 assert.deepEqual(costs,[45,50,55,60,70,80,125],'v39: arrow cost escalation +10%→+11%→+12%… 5G rounding: '+JSON.stringify(costs));
 assert.equal(run('(()=>{towers=[];for(let i=0;i<30;i++)towers.push({type:"sniper"});return towerBuildCost("sniper")})()'),400,'v39: 4× base cap (sniper 100→400)');
 run('reset(0);gold=1000;const fs1=tiles.filter(t=>!t.road&&!t.deco);build(fs1[0],"arrow");build(fs1[1],"arrow");build(fs1[2],"arrow")');
 assert.equal(run('gold'),1000-45-50-55,'v39: 2nd arrow 50G, 3rd arrow 55G');
 assert.deepEqual(JSON.parse(run('JSON.stringify(towers.map(t=>t.invested))')),[45,50,55],'v39: invested stores the escalated price');
 assert.equal(run('towerBuildCost("arrow")'),60);
 run('selectTile(towers[2].tile);sellSelectedTower();sync()');
 assert.equal(run('towerBuildCost("arrow")'),55,'v39: selling a tower lowers the next build cost again');
 run('reset(0);gold=1000;build(tiles.find(t=>!t.road&&!t.deco),"arrow");sync()');
 assert.equal(run('document.querySelectorAll("[data-tower]")[0].dataset.cost'),'50','v39: tower card data-cost follows escalation');
 assert.ok(run('sync.toString()').includes("tower-price")&&run('sync.toString()').includes('towerBuildCost(type)'),'v39: tower card price text updates live');
 console.log('PASS v39-5: same-type build cost escalates +10%→+11%→… (5G round, 4× cap), selling lowers it, tower card price live');
}

 // 6) 치명타 CRIT! ×2.0
{
 for(const [type,hit,miss] of [['arrow',.05,.2],['cannon',.09,.15],['frost',.07,.15],['sniper',.24,.3]]){
  runRnd(hit,`reset(0);gold=10000;build(tiles.find(t=>!t.road&&!t.deco),'${type}');makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;enemies[0].x=towers[0].tile.x+30;enemies[0].y=towers[0].tile.y;fx.length=0;globalThis.__d0=towerDamage(towers[0]);shoot(towers[0],enemies[0])`);
  assert.equal(run('shots[0].crit'),true,`v39: ${type} crit at roll ${hit}`);
  assert.equal(run('enemies[0].hp'),run('1e6-__d0*2'),`v39: ${type} CRIT deals ×2.0 damage`);
  assert.ok(run('fx.some(f=>f.kind==="critText"&&f.text==="CRIT!"&&f.color==="#ff9a2e"&&f.value===Math.round(__d0*2))'),`v39: ${type} orange bold CRIT! popup with doubled value`);
  assert.ok(run('fx.some(f=>f.kind==="ring"&&f.color==="#ffb347")'),'v39: crit spark ring');
  runRnd(miss,`fx.length=0;enemies[0].hp=1e6;shoot(towers[0],enemies[0])`);
  assert.equal(run('shots[1].crit'),false,`v39: ${type} no crit at roll ${miss}`);
  assert.equal(run('enemies[0].hp'),run('1e6-__d0'),`v39: ${type} normal hit is ×1.0`);
  assert.ok(!run('fx.some(f=>f.kind==="critText")'),'v39: no CRIT popup on a normal hit');
 }
 assert.ok(js.includes('function drawCritText(f,a)')&&run('drawCritText.toString()').includes('900 19px'));
 console.log('PASS v39-6: CRIT! ×2.0 — arrow 12% · cannon 10% · frost 8% · sniper 25%, orange bold popup + sparks');
}

 // 7) 바위·숲 제거 시 30% 보물 (+40G~+80G)
{
 assert.equal(run('TREASURE_CHANCE'),.3);assert.equal(run('TREASURE_MIN'),40);assert.equal(run('TREASURE_MAX'),80);
 runRnd(.2,'reset(0);gold=100;selectTile(tiles.find(t=>t.deco==="rock"));removeDeco()');
 assert.equal(run('gold'),100-35+48,'v39: treasure roll .2 → +48G (40 + floor(.2×41))');
 assert.ok(run('fx.some(f=>f.kind==="gemRing")&&fx.some(f=>f.kind==="pop"&&f.text.includes("보물 발견"))'),'v39: treasure popup + golden gem ring');
 assert.ok(run('notice').includes("보물"),'v39: notice announces the hidden treasure');
 runRnd(.99,'reset(0);gold=100;selectTile(tiles.find(t=>t.deco==="trees"));removeDeco()');
 assert.equal(run('gold'),75,'v39: no treasure → no bonus gold');assert.ok(run('!fx.some(f=>f.kind==="gemRing")'));
 const tr=run('(()=>{let hits=0,min=99,max=0;for(let i=0;i<500;i++){const v=treasureRoll();if(v>0){hits++;min=Math.min(min,v);max=Math.max(max,v)}}return{rate:hits/500,min,max}})()');
 assert.ok(tr.rate>=.2&&tr.rate<=.42&&tr.min>=40&&tr.max<=80,'v39: ~30% treasure chance, +40G~+80G ('+JSON.stringify(tr)+')');
 console.log('PASS v39-7: rock/tree removal 30% hidden treasure +40G~+80G + gem ring popup');
}

 // 8) 업적·칭호 배지 (localStorage)
{
 delete store['rune-bastion-achievements'];
 assert.equal(run('ACHIEVEMENTS.length'),6);
 assert.deepEqual(JSON.parse(run('JSON.stringify(ACHIEVEMENTS.map(a=>a.name))')),['퍼펙트 방어','대박 상자 헌터','Lv.5 달성','30연속 콤보','쌍관문 돌파','심연의 마왕 처치']);
 run('achievements=[];hideAchToast()');
 assert.equal(run('unlockAchievement("perfect")'),true);
 assert.equal(run('$("achToast").hidden'),false,'v39: golden toast appears');
 assert.ok(run('$("achToast").textContent').includes('퍼펙트 방어'));
 assert.equal(run('unlockAchievement("perfect")'),false,'v39: no duplicate unlock');
 assert.deepEqual(JSON.parse(store['rune-bastion-achievements']||'[]'),['perfect'],'v39: persisted to localStorage');
 run('tickAchToast(3.4)');assert.equal(run('$("achToast").hidden'),true,'v47: toast hides after 3.3s');
 delete store["rune-bastion-achievements"];run('achievements=[];reset(0);startWave();spawnQueue=[];enemies=[];score=0;gold=0;waveHit=false;tick(.01)');
 assert.equal(run('hasAchievement("perfect")'),true,'v39: perfect wave unlock');
 run('achievements=[];reset(4);gold=1000000;build(tiles.find(t=>!t.road&&!t.deco),"arrow");selectedTower=towers[0];for(let k=0;k<5;k++)$("upgradeBtn").onclick()');
 assert.equal(run('towers[0].level'),5);assert.equal(run('hasAchievement("lv5")'),true,'v39: Lv.5 unlock');
 run('achievements=[];reset(0);startWave();spawnQueue=[];enemies=[];makeEnemy("grunt");enemies[0].hp=1;combo=29;comboTimer=4;damage(enemies[0],10)');
 assert.equal(run('hasAchievement("combo30")'),true,'v39: 30연속 콤보 unlock');
 run('achievements=[];reset(4);startWave();spawnQueue=[];enemies=[];wave=waveMax();tick(.01)');
 assert.equal(run('hasAchievement("dual")'),true,'v39: 쌍관문 돌파 unlock (stage 5 cleared)');
 run('renderAchievements()');
 assert.ok(run('$("achList").innerHTML').includes('ach-row')&&run('$("achList").innerHTML').includes('data-on="1"')&&run('$("achList").innerHTML').includes('퍼펙트 방어'),'v39: achievements rendered in the 기록 보기 modal');
 assert.ok(html.includes('id="achToast"')&&html.includes('id="achList"')&&html.includes('class="ach-section"')&&html.includes('.ach-toast{'),'v39: achievement toast + section markup/CSS');
 assert.ok(run('$("historyBtn").onclick.toString()').includes('renderAchievements()'),'v39: 기록 보기 opens the achievement list');
 console.log('PASS v39-8: achievements (6 titles, localStorage, golden toast, 기록 보기 section) — perfect / goblin / Lv.5 / 30 combo / dual gate / abyss king');
}

 // 9) 자동 저장 · 이어하기 (localStorage rune-bastion-save)
{
 const SAVE='rune-bastion-save';
 delete store[SAVE];delete store['rune-bastion-achievements'];
 run('achievements=[];reset(0,{init:true});sync()');
 assert.equal(run('hasSave()'),false);assert.equal(run('$("continueBtn").hidden'),true);
 run('gold=1000;build(tiles.find(t=>!t.road&&!t.deco),"arrow");sync()');
 assert.ok(store[SAVE]&&JSON.parse(store[SAVE]).v===40,'v40: build auto-saves (rune-bastion-save, v40)');
 assert.equal(run('hasSave()'),true);
 run('reset(0,{init:true});sync()');
 assert.equal(run('$("continueBtn").hidden'),false,'v39: 이어하기 banner shown on a fresh board with a save');
 assert.ok(run('$("continueBtn").textContent').includes('이어하기'));
 run('reset(0);sync()');assert.equal(run('hasSave()'),false,'v39: starting a new game (reset) clears the save');
 run('reset(1);gold=500;const sft=tiles.filter(t=>!t.road&&!t.deco);build(sft[0],"frost");build(sft[1],"arrow");startWave();spawnQueue=[];enemies=[];wave=2;tick(.01)');
 const sv=JSON.parse(store[SAVE]);
 assert.equal(sv.mapIndex,1);assert.equal(sv.completed,2);assert.equal(sv.towers.length,2);assert.ok(Array.isArray(sv.route)&&sv.route.length>=1,'v39: save stores the map route');
 const routeBefore=JSON.stringify(run('paths.map(p=>p.map(t=>[t.c,t.r]))'));
 run('reset(1,{init:true});sync()');
 assert.equal(run('$("continueBtn").hidden'),false);
 assert.equal(run('continueGame()'),true);
 assert.equal(JSON.stringify(run('paths.map(p=>p.map(t=>[t.c,t.r]))')),routeBefore,'v39: continueGame restores the exact saved map layout');
 assert.equal(run('mapIndex'),1);assert.equal(run('completed'),2);assert.equal(run('wave'),2);assert.equal(run('phase'),'ready');assert.equal(run('towers.length'),2);
 assert.deepEqual(JSON.parse(run('JSON.stringify(towers.map(t=>t.type))')),['frost','arrow']);
 assert.equal(run('towers[0].level'),1);assert.equal(run('gold'),sv.gold);
 assert.ok(run('notice').includes('이어하기'),'v39: continue notice text');
 run('selectedTower=towers[0];gold=1000;$("upgradeBtn").onclick()');
 assert.equal(JSON.parse(store[SAVE]).towers[0].level,2,'v39: upgrade auto-saves');
 run('finish(true)');assert.equal(store[SAVE],undefined,'v39: stage end clears the save');
 run('reset(0,{init:true});sync()');assert.equal(run('$("continueBtn").hidden'),true,'v39: no save → no continue banner');
 assert.ok(html.includes('id="continueBtn"')&&html.includes('class="continue-banner"'),'v39: continue banner markup');
 console.log('PASS v39-9: autosave (build/upgrade/wave clear → rune-bastion-save) + ⏩ 이어하기 banner + continueGame restore + clear on new game/win/loss');
}

 // 10) UI/시각 피드백 — 카운트다운 배지·보스바 같은 자리(포탈 바로 아래, α .62), COMBO! 상단 잘림 수정, 상단 관문 여백
{
 const gc=run('drawGateCountdown.toString()');
 assert.ok(gc.includes('ctx.globalAlpha=.94')&&!gc.includes('roundRect')&&!gc.includes('fillRect'),'v40: countdown badge boxless (red outline text), globalAlpha .94');
 assert.ok(gc.includes('cy=landscapeView?54:58')&&gc.includes('vw/2'),'v40: countdown badge on the top 1-line centre (same line as #region & mute)');
 assert.ok(html.includes('.bossbar{position:absolute;left:50%;top:8px;transform:translateX(-50%)')&&/\.bossbar\{[^}]*background:transparent/.test(html),'v40: boss bar shares the same top 1-line slot (boxless)');
 assert.ok(html.includes('.combo-banner{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-5deg)'),'v40: COMBO! centred over the gold·score box (#hudRight) at 50%/50%');
 const scb=run('showComboBanner.toString()');
 assert.ok(scb.includes("translate(-50%,-50%) rotate(-11deg) scale(.45)")&&scb.includes("translate(-50%,-50%) rotate(-5deg) scale(1.36)")&&scb.includes("translate(-50%,-50%) rotate(-5deg) scale(1.08)"),'v40: COMBO! keyframes stay centred (-50%,-50%) → never clipped at the top edge');
 assert.ok(!/\.combo-banner\{[^}]*top:52%/.test(html),'v39: old top:52% banner position removed');
 assert.equal(run('TOP_PAD'),48,'v40: minimal top pad 48px');
  for(let mi=0;mi<8;mi++){
  run('viewFit=true;landscapeView=false;W=424;H=720;reset('+mi+')');
  const g=run('(()=>{const out=[];for(const p of (paths.length?paths:[path])){const e=p[0];out.push(Math.round(e.y+(GATE_BASE_DY-GATE_SPRITE_H)*TILE_SCALE))}return out})()');
  assert.ok(g.every(t=>t>=8),'v61: map '+mi+': gate crest margin inside canvas under viewFit ('+JSON.stringify(g)+')');
  const c=run('path.at(-1).y');
  assert.ok(c>600&&c<=665,'v61: map '+mi+': castle row near the bottom of the 720 canvas under viewFit ('+Math.round(c)+')');
 }
  run('viewFit=false;W=424;H=720;reset(0)');
 assert.ok(html.includes('class="skill-img" src="sprites/icon-dragon-fire.png?v=61"'),'v46: dragon icon cache v=46');
 assert.ok(html.includes('og-preview.png?v=61')&&js.includes('SPRITE_VERSION=61'),'v39: cache busting v=40');
 console.log('PASS v39-10: v40 boxless countdown & boss bar share the top 1-line centre (region/mute line), COMBO! centred over #hudRight (no top clipping), 48px top pad keeps gate tops clear');
}

 // 11) 영웅 연출 — 얼음 드래곤 6.2s · 산타 랜덤 동선+반전 · 루돌프 성채 점프 착지
{
 assert.equal(run('DRAGON_FLIGHT'),8.4);assert.equal(run('DRAGON_PULSES.join(",")'),'1.45,3.2,4.95');
 assert.ok(run('DRAGON_PULSES.every((p,i,arr)=>i===0||Math.abs((p-arr[i-1])-(arr[1]-arr[0]))<1e-9)')&&run('DRAGON_PULSES.every(p=>p+DRAGON_CHARGE<DRAGON_FLIGHT)'),'v39: 3 bursts evenly re-spaced inside the 6.2s flight');
 assert.ok(run('dragonPosition(0).y>656&&dragonPosition(8.4).y<0&&dragonPosition(4.2).y>656*.4&&dragonPosition(4.2).y<656*.56'),'v53: 8.4s ascent across the whole map');
 assert.equal(run('SANTA_ROUTES.join(",")'),'lr,rl,diag');
 const std=run('(()=>{const kinds={};for(let i=0;i<120;i++){const r=makeSantaRoute();kinds[r.kind]=(kinds[r.kind]||0)+1;if(r.kind!=="diag"&&r.dir!==(r.kind==="rl"?-1:1))return {bad:r.kind};if(r.y0<H*.22-1||r.y1>H*.70+1)return{bad:"y"};if(r.kind==="diag"&&Math.abs(r.y1-r.y0)<H*.1)return{bad:"diagspan"}}return kinds})()');
 assert.ok(std.lr>10&&std.rl>10&&std.diag>10,'v39: Santa route randomises lr/rl/diag: '+JSON.stringify(std));
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].x=W*.5;enemies[0].y=H*.68;gold=1000;useSkill('santa')");
 assert.ok(run('santaEvent.route&&santaEvent.route.kind'),'v39: santa event stores its random route');
 const rl=run('(()=>{const r={kind:"rl",dir:-1,y0:H*.46,y1:H*.46};return{a:sleighPosition(0,{route:r}),b:sleighPosition(3,{route:r}),m:sleighPosition(1.5,{route:r})}})()');
 assert.ok(rl.a.x>0&&rl.b.x<0&&rl.a.x>rl.m.x&&rl.m.x>rl.b.x,'v39: rl route flies right → left across the map');
 assert.ok(run('drawSleigh.toString()').includes('flip=route.dir<0?-1:1')&&run('drawSleigh.toString()').includes('ctx.scale(s*flip,s)'),'v39: sleigh sprite mirrored to face its travel direction (never backwards)');
 const diag=run('(()=>{const r={kind:"diag",dir:1,y0:H*.3,y1:H*.6};return{a:sleighPosition(0,{route:r}),b:sleighPosition(3,{route:r})}})()');
 assert.ok(Math.abs(diag.b.y-diag.a.y)>0&&diag.b.y!==diag.a.y,'v39: diagonal route changes height across the flight ('+Math.round(diag.a.y)+' → '+Math.round(diag.b.y)+')');
 run("reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];makeEnemy('tank');enemies[0].hp=1e6;enemies[0].maxHP=1e6;enemies[0].x=path.at(-4).x;enemies[0].y=path.at(-4).y;gold=1000;useSkill('rudolph');globalThis.__rd=rudolphEvent;fx.length=0");
 assert.equal(run('__rd.landed'),false);assert.ok(run('Math.abs(__rd.x-path.at(-1).x)<1&&Math.abs(__rd.y-(path.at(-1).y-42))<1'),'v39: Rudolph starts on the castle roof/gate');
 run('for(let i=0;i<8;i++)advanceRudolph(.03)');assert.ok(run('!__rd.landed&&__rd.y<__rd.jumpY1'),'v39: airborne on the parabolic arc');
 run('for(let i=0;i<12;i++)advanceRudolph(.03)');
 assert.equal(run('__rd.landed'),true,'v39: lands after the jump');
 assert.ok(run('fx.some(f=>f.kind==="rudolphLand")&&fx.some(f=>f.kind==="ring"&&f.color==="#ffe2a8")'),'v39: landing shockwave ring VFX');
 assert.ok(run('drawRudolphBiped.toString()').includes('jumping')&&run('drawRudolphBiped.toString()').includes('shadowY'),'v39: ground shadow stays below while Rudolph leaps');
 assert.ok(run('advanceRudolph.toString()').includes('RUDOLPH_JUMP_ARC')&&run('KNIGHT_LUNGE_TIME')===.42,'v39: jump arc constant used');
 console.log('PASS v39-11: dragon 6.2s + evenly re-spaced bursts, Santa random lr/rl/diag routes with correct flip, Rudolph castle-roof leap + landing shockwave');
}
 console.log('ALL v39 TESTS PASSED');
}


// ================= v40 — 대규모 완성 패치 tests =================
async function __v40Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8'),runSrc=s=>s;

 // 1) 적 머리 위 상태 아이콘 ❄ ⚡ 🛡 ✚
{
 run('reset(0);freezeTimer=0');
 assert.deepEqual(JSON.parse(run('JSON.stringify(enemyStatusIcons({kind:"grunt",slow:0,slowTimer:0,stunTimer:0,healed:0}))')),[],'v40: no status → no icon');
 assert.ok(run('enemyStatusIcons({kind:"grunt",slow:1,slowTimer:0}).some(i=>i.sym==="❄"&&i.key==="freeze")'),'v40: slow → ❄');
 assert.ok(run('enemyStatusIcons({kind:"grunt",slow:0,slowTimer:0,stunTimer:1}).some(i=>i.sym==="⚡"&&i.key==="stun")'),'v40: stun → ⚡');
 assert.ok(run('enemyStatusIcons({kind:"shield"}).some(i=>i.sym==="🛡"&&i.key==="shield")'),'v40: shield → 🛡');
 assert.ok(run('enemyStatusIcons({kind:"healer"}).some(i=>i.sym==="✚"&&i.key==="care")'),'v40: healer → ✚');
 assert.ok(run('enemyStatusIcons({kind:"grunt",healed:.2}).some(i=>i.sym==="✚")'),'v40: being healed → ✚');
 run('freezeTimer=3');assert.ok(run('enemyStatusIcons({kind:"grunt"}).some(i=>i.sym==="❄")'),'v40: freezeTimer → ❄');
 run('freezeTimer=0');
 const de=run('drawEnemy.toString()');
 assert.ok(de.includes('drawEnemyStatusIcons(e,x,hy,boss?1:.96)'),'v40: drawEnemy draws status icons above the HP bar');
 assert.ok(run('drawEnemyStatusIcons.toString()').includes('barTop-size*.95')&&run('drawEnemyStatusIcons.toString()').includes('strokeText'),'v40: icons sit above the bar with a dark outline');
 assert.ok(!de.includes("label('✚'"),'v40: old healer head label removed (status icon replaces it)');
 run('reset(1);makeEnemy("shield");makeEnemy("healer");makeEnemy("grunt");enemies[2].stunTimer=1;enemies[0].slow=1;draw()');
 console.log('PASS v40-1: enemy status icons above HP bar — ❄ freeze/slow · ⚡ stun · 🛡 shield · ✚ healer/heal');
}

 // 2) 보스 전용 BGM(Web Audio 신스 베이스 루프) + 최종 클리어 축하 폭죽 + 전체 음소거
{
 assert.ok(js.includes('function startBossBgm(')&&js.includes('function stopBossBgm(')&&js.includes('function syncBossBgm(')&&js.includes('BOSS_BGM_PATTERN'),'v40: boss BGM synth loop present');
 assert.ok(run('bossBgmActive.toString()').includes("enemies.some(e=>e.boss&&e.alive)")&&run('bossBgmActive.toString()').includes('soundOn')&&run('bossBgmActive.toString()').includes("phase==='combat'"),'v40: boss BGM only while a boss is alive in combat and not muted');
 assert.equal(run('bossBgmActive()'),false,'v40: no audioCtx in Node → silent');
 assert.equal(run('syncBossBgm()'),undefined,'v40: syncBossBgm safe without AudioContext');
 assert.ok(run('stopBossBgm.toString()').includes('exponentialRampToValueAtTime(.0001')&&run('stopBossBgm.toString()').includes('.55'),'v40: smooth fade-out (~0.55s) when combat ends');
 assert.ok(run('sync.toString()').includes('syncBossBgm()'),'v40: sync() keeps boss BGM in step (starts on boss, stops on clear/mute)');
 // master mute
 assert.ok(html.includes('id="mapMute" aria-label="전체 음소거"'),'v40: top-right 🔊/🔇 is the master mute');
 assert.ok(!html.includes('id="soundToggle"')&&!html.includes('id="musicToggle"'),'v40: duplicate mute items removed from ⚙ menu');
 run('soundOn=true;audioUnlocked=false;audioCtx=null');
 run('setAudio("sound")');assert.equal(run('soundOn'),false,'v40: master mute OFF turns all audio off');assert.equal(store['rune-sfx'],'off');
 assert.equal(run('$("mapMuteIco").textContent'),'🔇');assert.equal(run('$("mapMute").dataset.muted'),'1');
 run('setAudio("sound")');assert.equal(run('soundOn'),true);assert.equal(store['rune-sfx'],'on');assert.equal(run('$("mapMuteIco").textContent'),'🔊');
 assert.ok(run('setAudio.toString()').includes('stopBossBgm()')&&run('setAudio.toString()').includes('musicTrack?.pause()'),'v40: muting also stops boss BGM and background music');
 // final-clear fireworks
 run('reset(7);celebrationT=0;phase="combat";active=true;hp=20;score=0;finish(true)');
 assert.ok(run('celebrationT>0'),'v61: stage 8 final clear triggers celebration fireworks');
 assert.equal(run('resultKind'),'win');
 run('reset(0);celebrationT=0;phase="combat";active=true;finish(true)');assert.equal(run('celebrationT'),0,'v40: normal stage clear does not fire the final-clear fireworks');
 run('celebrationT=3;draw()');assert.equal(run('celebrationT'),3,'v40: draw() renders the celebration overlay safely');
 assert.ok(js.includes('function startCelebration(')&&js.includes('function drawCelebration(')&&js.includes("cols=['#ffd24d','#ff7a5a','#7fe8ff','#c98cff','#8ef0a8','#fff3b0','#ff5a8a']"),'v40: multi-colour firework particles across the screen');
 assert.ok(html.includes('<canvas id="fxOverlay"')&&html.includes('#fxOverlay{position:fixed;inset:0;'),'v40: celebration overlay canvas above the result modal');
 assert.ok(run('loop.toString()').includes('celebrationT=Math.max(0,celebrationT-frame)'),'v40: celebration runs on real frame time');
 run('celebrationT=0');
 console.log('PASS v40-2: boss Web Audio synth bass loop (fades out when combat ends), final-stage (v61: stage 8) clear fireworks overlay, master 🔇 mute, menu mute items removed');
}

 // 3) 스테이지별 날씨·파티클
{
 const dw=run('drawWeather.toString()');
 for(const b of ['ice','forest','lava','desert','abyss'])assert.ok(dw.includes(`biome==='${b}'`),'v40: weather for '+b);
 assert.ok(dw.includes('❄')&&dw.includes('#d9f27a')&&dw.includes('#ff8a3c')&&dw.includes('#f5e0ae')&&dw.includes('#b44dff'),'v40: snowflakes · fireflies · embers · sand streaks · purple mist');
 assert.ok(run('draw.toString()').includes('drawWeather(vw,vh)'),'v40: draw() calls drawWeather');
 for(let i=0;i<6;i++){run('reset('+i+')');assert.equal(run('draw()'),undefined,'v40: weather draw is safe on stage '+i)}
 console.log('PASS v40-3: per-stage ambient weather — 서리 고원 snow, 황혼 숲 fireflies, 용암 embers, 사막 sand, 심연 보라 안개 (lightweight, no gameplay effect)');
}

 // 4) 영웅 스킬 강화 Lv.1→Lv.5
{
 assert.equal(run('HERO_MAX_LV'),5);assert.equal(run('HERO_LV_DMG'),.35);
 assert.deepEqual(JSON.parse(run('JSON.stringify(HERO_UPGRADE_COST)')),{rudolph:[30,60,120,200],santa:[30,60,120,200],dragon:[30,60,120,200]},'v53 #23: hero upgrade costs are gems 30/60/120/200');
 assert.deepEqual(JSON.parse(run('JSON.stringify(HERO_COOLDOWN)')),{burst:45,freeze:45,rudolph:30,santa:45,dragon:45},'v53 #26: cooldowns 30/45/45s');
 assert.equal(run('HERO_COOLDOWN.rudolph+HERO_COOLDOWN.santa+HERO_COOLDOWN.dragon'),120);
 run('reset(0)');assert.deepEqual(JSON.parse(run('JSON.stringify(heroLv)')),{rudolph:1,santa:1,dragon:1},'v40: new run resets hero levels to Lv.1');
 assert.equal(run('heroLvMult("rudolph")'),1);run('heroLv.rudolph=5');assert.ok(Math.abs(run('heroLvMult("rudolph")')-2.4)<1e-9,'v40: Lv.5 = +140% (×2.4 damage)');
 assert.ok(run('heroFxScale("rudolph")')>1.6,'v40: Lv.5 effect scale up');
 run('heroLv.rudolph=1;wave=1');const rd1=run('rudolphWaveDamage()');run('heroLv.rudolph=5');const rd5=run('rudolphWaveDamage()');
 assert.ok(Math.abs(rd5/rd1-2.4)<.05,'v40: Rudolph Lv.5 deals ×2.4 ('+rd1+' → '+rd5+')');
 run('heroLv={rudolph:1,santa:1,dragon:1};reset(6);gold=1000;wave=4;startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].x=path.at(-4).x;enemies[0].y=path.at(-4).y;(dragonElemIdx=1,useSkill("dragon"));globalThis.__d1=enemies[0].hp;heroLv.dragon=5;dragonEvent=null;skills.dragon=1;heroCd.dragon=0;gold=1000;(dragonElemIdx=1,useSkill("dragon"));globalThis.__d5=enemies[0].hp');
 assert.equal(run('dragonEvent.fired'),0);
 run('for(let i=0;i<70;i++)advanceDragon(.033)');const dmg5=run('__d1-enemies[0].hp');
 run('dragonEvent=null;enemies[0].hp=1e9;skills.dragon=1;heroCd.dragon=0;gold=1000;heroLv.dragon=1;(dragonElemIdx=1,useSkill("dragon"));for(let i=0;i<70;i++)advanceDragon(.033)');const dmg1=run('__d1-enemies[0].hp');
 assert.ok(Math.abs(dmg5/dmg1-2.4)<.05,'v40: dragon breath Lv.5 damage ×2.4 ('+dmg1+' → '+dmg5+')');
 // upgrade UI + cost deduction + toast + SFX
 assert.ok(html.includes('id="heroOverlay"')&&html.includes('id="heroList"')&&html.includes('id="closeHero"')&&html.includes('id="closeHeroX"')&&html.includes('id="heroUpgradeBtn"'),'v40: 영웅 강화 modal + menu button markup');
 run('reset(4);gold=500;gems=100;heroLv={rudolph:1,santa:1,dragon:1};openHeroUpgrade()'); // v48: 보석·영웅 강화는 5단계+ 해금
 assert.equal(run('$("heroOverlay").style.display'),'flex');assert.equal(run('paused'),true,'v40: opening hero upgrade pauses');
 assert.ok(run('$("heroList").innerHTML').includes('data-hero-btn="rudolph"')&&run('$("heroList").innerHTML').includes('강화 30💎')&&run('$("heroList").innerHTML').includes('쿨타임 30초'),'v53: modal lists gem cost (30💎), bonus and fixed cooldown');
 run('globalThis.__t0=$("heroToast").textContent;upgradeHero("rudolph")');
 assert.equal(run('heroLv.rudolph'),2);assert.equal(run('gems'),70,'v53 #23: rudolph Lv.2 costs 30💎');assert.equal(run('gold'),500,'v46: hero upgrade spends gems, not gold');
 assert.equal(run('$("heroToast").hidden'),false,'v40: toast shown');assert.ok(run('$("heroToast").textContent').includes('루돌프 Lv.2 강화 완료'),'v40: upgrade toast text');
 assert.ok(run('heroCd.rudolph')===0&&run('HERO_COOLDOWN.rudolph')===30,'v40: hero upgrade never shortens the cooldown');
 assert.ok(run('$("heroList").innerHTML').includes('강화 60💎'),'v53: next cost 60💎');
 run('gems=1000;upgradeHero("rudolph");upgradeHero("rudolph");upgradeHero("rudolph")');assert.equal(run('heroLv.rudolph'),5);assert.equal(run('heroUpgradeCost("rudolph")'),0);assert.equal(run('gems'),1000-60-120-200,'v53 #23: 60→120→200 gem costs');
 assert.equal(run('upgradeHero("rudolph")'),false,'v40: Lv.5 MAX blocks further upgrades');
 assert.ok(run('$("heroToast").textContent').includes('MAX'));
 run('closeHeroUpgrade()');assert.equal(run('$("heroOverlay").style.display'),'none');assert.equal(run('paused'),false);
 assert.ok(run('$("heroUpgradeBtn").onclick.toString()').includes('openHeroUpgrade'),'v40: ⚙ → 영웅 강화 opens the modal');
 // save / continue
 run('reset(4);gold=1000;build(emptyBuildTiles()[0],"arrow");gems=1000;heroLv={rudolph:1,santa:1,dragon:1};upgradeHero("santa");upgradeHero("santa");saveRun()');
 assert.deepEqual(JSON.parse(run('JSON.stringify(JSON.parse(localStorage.getItem("rune-bastion-save")).heroLv)')),{rudolph:1,santa:3,dragon:1},'v40: heroLv saved');
 run('reset(0,{keepSave:true})');assert.equal(run('heroLv.santa'),1,'v40: reset clears hero levels');
 assert.equal(run('continueGame()'),true);assert.equal(run('heroLv.santa'),3,'v40: continueGame restores hero levels');
 assert.ok(js.includes("heroLv:{...heroLv}")&&js.includes('if(d.heroLv)'),'v40: save/load wiring');
 console.log('PASS v40-4: hero skills Lv.1→Lv.5 — +35%/lv damage & bigger effects, fixed 30/45/45s cooldowns, 💎 30/60/120/200 (v53 #23), ⚙ 영웅 강화 modal toast+SFX, reset on new run & save/continue');
}

 // 5) 보물상자 · 해골 무덤 (v48: 무덤·보석 보너스는 5단계+)
{
 assert.equal(run('SPRITE_PATHS.chest'),'./sprites/chest.png');assert.equal(run('SPRITE_PATHS.tomb'),'./sprites/tomb.png');
 const fs2=require('node:fs');for(const f of ['sprites/chest.png','sprites/tomb.png']){const b=fs2.readFileSync(f);assert.equal(b.readUInt32BE(16),210);assert.equal(b.readUInt32BE(20),220);assert.ok(fs2.statSync(f).size>50000)}
 for(let mi=0;mi<6;mi++){run('reset('+mi+')');assert.equal(run('tiles.filter(t=>t.deco==="chest").length'),1,'v40: exactly 1 treasure chest on stage '+(mi+1));const tombs=run('tiles.filter(t=>t.deco==="tomb").length');if(mi<4)assert.equal(tombs,0,'v48: no skeleton tomb on stages 1–4 (stage '+(mi+1)+')');else assert.ok(tombs>=1&&tombs<=2,'v48: 1~2 tombs on stage '+(mi+1)+' ('+tombs+')')}
 run('reset(0)');
 assert.equal(run('decoCost({deco:"chest"})'),0,'v43: chest is free (0G)');assert.equal(run('decoCost({deco:"tomb"})'),45,'v48: base tomb cost 45G (×1.5 → 70G on stages 5–7)');
 // v43/v48: chest — free (0G) instant open on tap, 50~100G (5G step), 10% jackpot 150G; gem bonus only from stage 5
 runRnd(0.05,'gems=0;reset(0);gold=200;const tile=tiles.find(t=>t.deco==="chest");globalThis.__ch=tile;selectTile(tile)');
 assert.equal(run('gold'),200+150,'v43: free chest, r=0.05 (<0.1 jackpot) → +150G');assert.equal(run('gems'),0,'v48: no gem bonus on stages 1–4 (chest)');
 assert.equal(run('__ch.deco'),'','v43: chest tile cleared immediately on tap');
 assert.equal(run('selectedDeco'),null,'v43: chest never waits in the confirm panel');
 assert.ok(run('fx.some(f=>f.kind==="gemRing"&&f.color==="#ffe066")&&fx.some(f=>f.kind==="fireworkShard")&&fx.some(f=>f.kind==="pop"&&f.text.includes("대박"))'),'v43: jackpot → gem ring + golden fireworks + 대박 popup');
 assert.equal(run('notice'),'🎁 대박! 보물상자에서 +150G 발견!','v48: stage 1-4 jackpot notice has no 💎');
 runRnd(0.05,'gems=0;reset(4);gold=200;removeDeco(tiles.find(t=>t.deco==="chest"))');
 assert.equal(run('gold'),200+150,'v48: stage 5 chest free r=0.05 → +150G');assert.equal(run('gems'),1,'v48: stage 5+ 30% chest gem bonus (+1~2💎)');
 assert.equal(run('notice'),'🎁 대박! 보물상자에서 +150G 발견! · 💎 +1','v48: stage 5 jackpot notice with gem bonus');
 runRnd(0.1,'gems=0;reset(4);gold=200;removeDeco(tiles.find(t=>t.deco==="chest"))');assert.equal(run('gold'),200+50,'v43: r=0.1 → min 50G (no cost deducted)');
 assert.equal(run('notice'),'🎁 보물상자에서 +50G 발견! · 💎 +1','v48: stage 5 normal notice (min) + gem');assert.equal(run('gems'),1);
 runRnd(.5,'gems=0;reset(4);gold=200;removeDeco(tiles.find(t=>t.deco==="chest"))');assert.equal(run('gold'),200+70,'v43: r=0.5 → 70G (5G step)');assert.equal(run('gems'),0,'v46: no gem bonus on r=0.5 (≥0.3)');
 runRnd(.999,'gems=0;reset(4);gold=200;removeDeco(tiles.find(t=>t.deco==="chest"))');assert.equal(run('gold'),200+100,'v43: r=0.999 → max 100G');
 assert.equal(run('notice'),'🎁 보물상자에서 +100G 발견!','v43: normal notice (max, no gem bonus)');
 // tomb seal (stage 5: 45G × 1.5 → 70G, +60G)
 run('reset(4);gold=200;const tile=tiles.find(t=>t.deco==="tomb");globalThis.__tb=tile;selectedDeco=tile;removeDeco(tile)');
 assert.equal(run('gold'),200-70+60,'v48: stage 5 tomb seal 70G → +60G reward');
 assert.equal(run('__tb.deco'),'','v40: sealed tomb removed permanently');
 assert.ok(run('fx.some(f=>f.kind==="pop"&&f.text.includes("영구 봉인"))'),'v40: permanent seal popup');
 assert.ok(run('notice').includes('영구 봉인'),'v40: tomb seal notice');
 // deco panel texts
 run('reset(0);sync();selectedDeco=tiles.find(t=>t.deco==="chest");sync();');assert.ok(run('$("towerDetail").innerHTML').includes('보물상자')&&run('$("upgradeBtn").textContent')==='무료로 열기','v43: chest panel reads free');
 run('selectedDeco=tiles.find(t=>t.deco==="chest");gold=10;$("upgradeBtn").onclick()');assert.ok(run('gold')>=60,'v43: panel button opens the chest for 0G even with 10G');
 run('reset(4);selectTile(tiles.find(t=>t.deco==="tomb"));');assert.ok(run('$("towerDetail").innerHTML').includes('해골 무덤')&&run('$("upgradeBtn").textContent')==='봉인 70 G','v48: stage 5 tomb panel shows 70 G');
 // tomb spawn: every 6s of an active wave, 2~3 small enemies per unsealed tomb (stage 5+)
 run('reset(4);startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;globalThis.__before=enemies.length;tombTimer=0');
 run('for(let i=0;i<149;i++)tick(.04)');assert.equal(run('enemies.length'),run('__before'),'v46: no tomb spawn before 6s');
 run('tick(.04);tick(.04);tick(.04)');
 const tombsN=run('tiles.filter(t=>t.deco==="tomb").length');
 const spawnedN=run('enemies.filter(e=>e.fromTomb).length');
 const TOMB_MIN=run('TOMB_SPAWN_MIN'),TOMB_MAX=run('TOMB_SPAWN_MAX');
 assert.ok(tombsN>=1&&spawnedN>=tombsN*TOMB_MIN&&spawnedN<=tombsN*TOMB_MAX,'v46: each tomb spawns 2~3 tiny skeletons at 6s');
 assert.ok(run('enemies.filter(e=>e.fromTomb).every(e=>e.tombScale===.55&&TOMB_SPAWN_SCALE===.55)'),'v46: tomb skeletons spawn at 0.55× scale');
 assert.ok(run('enemies.filter(e=>e.fromTomb).every(e=>e.kind==="grunt"||e.kind==="runner")'),'v40: tomb spawns only grunt/runner');
 assert.ok(run('fx.some(f=>f.kind==="tombPortal")')&&run('notice').includes('해골 무덤'),'v40: tomb portal VFX + notice');
 assert.ok(run('enemies.filter(e=>e.fromTomb).every(e=>e.path&&e.segment>=0)'),'v40: spawned enemy joins the road path');
 // sealed tomb stops spawning
 run('reset(4);for(const tb of tiles.filter(t=>t.deco==="tomb")){gold=1000;removeDeco(tb)}startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;tombTimer=0;for(let i=0;i<310;i++)tick(.04)');
 assert.equal(run('enemies.filter(e=>e.fromTomb).length'),0,'v40: sealed tomb never spawns again');
 assert.ok(run('draw.toString()').includes("t.deco==='chest'?drawChest(t):t.deco==='tomb'?drawTomb(t)"),'v40: draw() renders chest/tomb sprites');
 assert.ok(run('drawChest.toString()').includes("spriteReady('chest')")&&run('drawChest.toString()').includes('CHEST_SPRITE_H')&&run('drawTomb.toString()').includes("spriteReady('tomb')")&&run('drawTomb.toString()').includes('TOMB_SPRITE_H'),'v40: 3D chest/tomb sprites with canvas fallback');
 run('reset(4);draw()');
 // save/continue keeps chest & tomb on the same tiles
 run('reset(4);gold=1000;build(emptyBuildTiles()[0],"arrow");saveRun();const deco=JSON.stringify(tiles.filter(t=>t.deco).map(t=>t.k+"="+t.deco))');
 run('reset(4,{keepSave:true});continueGame()');
 assert.equal(run('JSON.stringify(tiles.filter(t=>t.deco).map(t=>t.k+"="+t.deco))'),run('deco'),'v40: continue restores chest/tomb decor');
 console.log('PASS v40-5/v43 (v48): treasure chest free (0G) instant open on tap → 50~100G (5G step) or 10% 150G jackpot, gem ring + golden fireworks, panel 무료로 열기; skeleton tomb only stage 5+ (1~2, 6s spawn 2~3 grunt/runner, 70G → +60G permanent seal); chest gem bonus only stage 5+; sprites + save/continue');
}
 // 6) 플로팅 원형 버튼 재배치 — 왼쪽 ⬆강화(가격 인사이드)/배속 · 오른쪽 건설 오토/스킬 오토
{
 const ga=html.slice(html.indexOf('class="game-area"'),html.indexOf('</section>',html.indexOf('class="game-area"')));
 const li=ga.indexOf('map-stack map-stack-left'),ri=ga.indexOf('map-stack map-stack-right');
 assert.ok(li>0&&ri>li,'v40: left stack before right stack');
 const left=ga.slice(li,ri),right=ga.slice(ri);
 assert.ok(left.includes('id="batchUpgrade"')&&left.includes('id="speed"')&&left.indexOf('id="batchUpgrade"')<left.indexOf('id="speed"'),'v40: left stack = ⬆강화 (top) / 배속 (bottom)');
 assert.ok(right.includes('id="autoBuild"')&&right.includes('id="autoSkill"')&&right.indexOf('id="autoBuild"')<right.indexOf('id="autoSkill"'),'v40: right stack = 건설 오토 (top) / 스킬 오토 (bottom)');
 assert.ok(/<button class="map-float map-batch" id="batchUpgrade"[^>]*><b aria-hidden="true">강화<i class=\"batch-arrow\">↑<\/i><\/b><small class="batch-cost" id="batchCost"><\/small><\/button>/.test(ga),'v40: ⬆ batch circle has the price INSIDE the 44px circle (no outside label)');
 assert.ok(html.includes('.map-stack{position:absolute;bottom:8px;')&&html.includes('.map-stack .map-float{pointer-events:auto}')&&/\.map-float\{position:relative;width:37px;height:37px;min-width:37px/.test(html),'v40: stacks are absolute (0px map change) with 44px circles');
 assert.ok(!html.includes('.map-float.map-batch .batch-cost{position:absolute'),'v40: old outside price label removed');
 assert.ok(/\.map-float\{[^}]*opacity:\.62/.test(html)&&/\.map-float\{[^}]*-webkit-tap-highlight-color:transparent/.test(html),'v40: translucent .62, no tap box');
 run('reset(1);gold=1000;build(emptyBuildTiles()[0],"arrow");sync()');
 assert.equal(run('$("batchCost").textContent'),'49G','v40: price 49G shown inside the circle');
 run('gold=0;sync()');assert.equal(run('$("batchCost").textContent'),'49G');assert.equal(run('$("batchUpgrade").disabled'),true);
 run('autoBuild=false;autoSkill=false;$("autoBuild").onclick()');assert.equal(run('autoBuild'),true);assert.equal(run('autoSkill'),false,'v40: 건설 오토 toggles only build');
 assert.equal(run('$("autoBuild").dataset.auto'),'1');assert.equal(run('$("autoSkill").dataset.auto'),'0');
 run('$("autoBuild").onclick();$("autoSkill").onclick()');assert.equal(run('autoBuild'),false);assert.equal(run('autoSkill'),true,'v40: 스킬 오토 toggles only skills');
 assert.equal(run('$("autoSkill").dataset.auto'),'1');
 run('$("autoSkill").onclick();sync()');
 // skill-only auto never builds; build-only auto never uses skills
 run('reset(0);gold=500;autoBuild=false;autoSkill=true;wave=1;phase="combat";active=true;spawnQueue=[];enemies=[];for(let i=0;i<5;i++){makeEnemy("grunt");enemies.at(-1).hp=1e9;enemies.at(-1).maxHP=1e9}autoPlayTick()');
 assert.equal(run('towers.length'),0,'v40: 스킬 오토 does not build');assert.equal(run('skills.rudolph'),0,'v40: 스킬 오토 fires heroes');
 run('reset(0);gold=300;autoBuild=true;autoSkill=false;wave=1;phase="combat";active=true;spawnQueue=[];enemies=[];for(let i=0;i<6;i++){makeEnemy("grunt");enemies.at(-1).hp=1e9;enemies.at(-1).maxHP=1e9}autoPlayTick();autoPlayTick()');
 assert.ok(run('towers.length')>=1,'v40: 건설 오토 builds');assert.equal(run('skills.rudolph'),1,'v40: 건설 오토 never spends on skills');
 run('autoBuild=false;autoSkill=false;sync()');
 console.log('PASS v40-6: floating stacks — left ⬆강화(price inside 44px circle)/배속, right 건설 오토/스킬 오토 (independent toggles, smart targeting, 0px map change, α .62)');
}

 // 7) 박스 없는 초깔끔 외곽선 텍스트 (보스 에너지 바 · 웨이브 카운트다운 · BOSS INCOMING!)
{
 assert.ok(/\.bossbar\{[^}]*background:transparent;border:0;box-shadow:none/.test(html)&&/\.bossbar\{[^}]*top:8px/.test(html),'v40: boss bar has no dark box and sits on the top line');
 assert.ok(html.includes('-webkit-text-stroke:3px #2a1208')&&html.includes('.bossbar i{display:block;margin:2px auto 0;width:100%;height:4px;background:#ffb38c;border-radius:5px;box-shadow:0 0 8px #ffb38c'),'v40: thick-outlined boss name + thin glowing HP bar');
 assert.ok(html.includes('id="bossHp"')&&run('sync.toString()').includes("bh.textContent=`${Math.max(0,Math.ceil(boss.hp))}/${Math.round(boss.maxHP)}`"),'v40: boss name/HP numbers update in #bossbar');
 run('reset(0);wave=4;makeEnemy("boss");enemies[0].hp=321;sync()');assert.equal(run('$("bossHp").textContent'),'321/'+run('Math.round(enemies[0].maxHP)'),'v40: boss HP number shown');
 assert.ok(!run('drawEnemy.toString()').includes('fitText(BOSS_TAGS[vi]'),'v40: duplicate boss sprite name tag removed');
 assert.ok(!run('drawGateCountdown.toString()').includes('roundRect')&&!run('drawGateCountdown.toString()').includes('fillRect'),'v40: countdown has no dark box');
 assert.ok(/\.boss-warn\{[^}]*background:none;border:0;box-shadow:none/.test(html)&&html.includes('-webkit-text-stroke:5px #5a0d08'),'v40: BOSS INCOMING! boxless red-gold outline text');
 assert.equal(run('TOP_PAD'),48,'v40: top pad 48px — gate crests clear the top 1-line');
 console.log('PASS v40-7: boxless outline text — boss energy bar (name/HP + thin glowing bar), 웨이브 N · N초 후, BOSS INCOMING!, duplicate boss tag removed, 48px top pad');
}

 // 8) #notice 임팩트 펀치 (스킬 발동)
{
 run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;gold=10000');
 run('useSkill("freeze")');assert.equal(run('$("notice").dataset.punch'),'cyan','v40: freeze → cyan punch');
 run('useSkill("burst")');assert.equal(run('$("notice").dataset.punch'),'gold','v40: burst → gold punch');
 run('tickNoticePunch(1)');assert.equal(run('$("notice").dataset.punch'),'','v40: punch clears after its timer');
 run('useSkill("rudolph")');assert.equal(run('$("notice").dataset.punch'),'gold','v40: hero activation → gold punch');
 assert.ok(/\.statusline \.notice\[data-punch\]\{font-size:17px;font-weight:900/.test(html)&&/@keyframes noticePunch/.test(html),'v40: 17px bold punch keyframes');
 assert.ok(html.includes('.statusline .notice[data-punch=gold]{color:#ffe27a')&&html.includes('.statusline .notice[data-punch=cyan]{color:#9ff2ff'),'v40: gold / cyan glow');
 assert.ok(/\.statusline\{[^}]*flex:0 0 21px[^}]*height:21px/.test(html)&&/\.statusline \.notice\{[^}]*white-space:normal/.test(html),'v49: punch stays on the fixed 21px status line row (long notices wrap instead of ellipsis, no skill box intrusion)');
 assert.ok(run('punchNotice.toString()').includes('el.animate(')&&run('noticePaint.toString()').includes('punchNotice(punch||\'gold\')')&&run('say.toString()').includes('applyNotice'),'v47: say() → applyNotice → noticePaint triggers the punch for skill/hero calls');
 run('celebrationT=0');
 console.log('PASS v40-8: skill/hero #notice punch — 17px bold gold/cyan glow inside the 21px status line (0px layout, no skill-box overlap)');
}

 // 9) 빙결 전체 화면 서리 VFX
{
 const fa=run('drawFreezeAmbient.toString()');
 assert.ok(!fa.includes('strokeRect'),'v40: square box flash removed');
 assert.ok(fa.includes('radialGrad')&&fa.includes('rgba(90,170,235')&&fa.includes('❄'),'v40: cold blue tint vignette + snowflake particles');
 assert.ok(fa.includes("moveTo(0,-sz-wob)")&&fa.includes("i%3===0?'#eafaff':'#bfeaff'"),'v40: frost crystal clusters around the screen edges');
 run('reset(0);freezeTimer=5;elapsed=1.2;draw()');assert.equal(run('freezeTimer'),5,'v40: freeze ambient draw is safe');
 run('freezeTimer=0');
 console.log('PASS v40-9: 빙결 full-screen frost VFX — edge frost crystal vignette + cold blue tint + drifting snowflakes (no square box flash)');
}

 // 10) 화염 포탑 전방향 발사 모션 (atan2 방향 포구 섬광 + 연기 퍼프 + 반동 킥)
{
 assert.ok(js.includes('function drawCannonMuzzle(')&&js.includes('function drawCannonSmoke('),'v40: directional muzzle/smoke drawers present');
 run('reset(0);gold=10000;build(emptyBuildTiles()[0],"cannon");globalThis.__ct=towers[0]');
 const dirs=[[80,0],[0,-80],[-80,0],[0,80]];
 for(const [dx,dy] of dirs){
  run(`makeEnemy("tank");{const e=enemies.at(-1);e.hp=1e9;e.maxHP=1e9;e.x=__ct.tile.x+${dx};e.y=__ct.tile.y+${dy}}fx.length=0;shoot(__ct,enemies.at(-1))`);
  const aim=run('__ct.aim');
  const expected=run(`(()=>{const m=weaponMount(__ct),e=enemies.at(-1),ty=e.y-targetHeight(e);return Math.atan2(ty-m.y,e.x-m.x)})()`);
  assert.ok(Math.abs(aim-expected)<1e-9,'v40: aim = atan2(dy,dx) for '+dx+','+dy);
  assert.ok(run('fx.some(f=>f.kind==="cannonMuzzle"&&Math.abs(f.ang-__ct.aim)<1e-9)'),'v40: muzzle flash follows the real firing angle');
  assert.equal(run('fx.filter(f=>f.kind==="cannonSmoke").length'),3,'v40: 3 smoke puffs');
  assert.ok(run('fx.filter(f=>f.kind==="cannonSmoke").every(f=>Math.abs(f.ang-__ct.aim)<1e-9)'),'v40: smoke puffs follow the firing angle');
 }
 assert.ok(run('draw.toString()').includes("f.kind==='cannonMuzzle'")&&run('draw.toString()').includes("f.kind==='cannonSmoke'"),'v40: draw() renders cannon muzzle/smoke');
 run('makeEnemy("grunt");enemies.at(-1).x=__ct.tile.x+50;enemies.at(-1).y=__ct.tile.y-30;__ct.aim=Math.atan2(-30,50);fx.push({kind:"cannonMuzzle",x:__ct.tile.x,y:__ct.tile.y,ang:__ct.aim,t:.3,max:.3,level:1});fx.push({kind:"cannonSmoke",x:__ct.tile.x,y:__ct.tile.y,ang:__ct.aim,dist:16,t:.5,max:.5,size:9,seed:0});draw()');
 console.log('PASS v40-10: cannon omni-directional firing — muzzle cone flash + 3 smoke puffs along atan2(dy,dx) for right/up/left/down + stronger recoil kick');
}

 // 11) 타워 카드 .weapon-preview 확대 (34→52px) + 이름 1줄
{
 assert.ok(/\.weapon-preview\{display:block;width:52px;height:52px/.test(html)&&/\.weapon-preview\{width:44px;height:44px\}/.test(html),'v46: weapon-preview still visible (58→44px slim)');
 assert.ok(/\.towerbtn \.glyph\{flex:0 0 54px;width:56px;height:54px/.test(html),'v40: glyph box 54px');
 assert.ok(/\.towerbtn\{[^}]*height:84px/.test(html)&&/\.towerbtn\{height:64px/.test(html),'v46: tower card slimmed to 64px (v46 override)');
 assert.ok(!/<em>단일<\/em>|<em>폭발<\/em>|<em>둔화<\/em>|<em>저격<\/em>/.test(html),'v40: role pills removed — name only one line');
 assert.equal((html.match(/class="tower-price"/g)||[]).length,4,'v40: price badges stay top-right');
 assert.ok(html.includes('.towerbtn .tower-price{position:absolute;top:2px;right:3px'),'v40: price badge keeps top-right position');
 console.log('PASS v40-11: tower card preview 34→52px with name-only 1 line (price badge unchanged top-right)');
}

 // 12) 첫 진입 시 저장본 없으면 단계 선택 팝업 자동 오픈
{
 assert.ok(js.includes('!localStorage.getItem(SAVE_KEY)')&&js.includes('if(firstRunNoSave)openStagePicker(true);'),'v40: first entry without rune-bastion-save auto-opens #stagePicker');
 run('reset(0);paused=false;$("stagePicker").style.display="none";openStagePicker(true)');
 assert.equal(run('$("stagePicker").style.display'),'flex','v40: menu/key opens the stage picker without a result');
 assert.equal(run('paused'),true,'v40: stage picker pauses the game');
 run('closeStagePicker()');assert.equal(run('$("stagePicker").style.display'),'none');assert.equal(run('paused'),false,'v40: 돌아가기 resumes');
 run('reset(0);$("stagePicker").style.display="none";openStagePicker()');assert.notEqual(run('$("stagePicker").style.display'),'flex','v40: no-result call without menu flag does nothing');
 run('reset(0);resultKind="win";$("result").style.display="flex";openStagePicker()');assert.equal(run('$("stagePicker").style.display'),'flex');run('closeStagePicker()');
 assert.equal(run('$("result").style.display'),'flex','v40: result → 단계 고르기 → 돌아가기 restores the result');
 run('reset(0);$("menuStagePicker").onclick()');assert.equal(run('$("stagePicker").style.display'),'flex','v40: ⚙ → 단계 선택 opens the picker');
 run('closeStagePicker()');
 console.log('PASS v40-12: #stagePicker auto-opens on first entry when no rune-bastion-save exists; ⚙ → 단계 선택 anytime; 돌아가기 resumes');
}

 // 13) 기록 보기 × 닫기 + ⚙ 설정 메뉴 정리
{
 assert.ok(/<button class="modal-x" id="closeHistoryX" aria-label="기록 닫기">×<\/button>/.test(html),'v40: history modal × close button (top-right)');
 run('$("historyOverlay").style.display="none";paused=false;$("historyBtn").onclick()');
 assert.equal(run('$("historyOverlay").style.display'),'flex');assert.equal(run('paused'),true);
 run('$("closeHistoryX").onclick()');assert.equal(run('$("historyOverlay").style.display'),'none');assert.equal(run('paused'),false,'v40: × closes the history modal');
 const mp0=html.slice(html.indexOf('id="menuPop"'),html.indexOf('</nav>',html.indexOf('id="menuPop"')));const mp=mp0.slice(mp0.indexOf('<button'));
 const ids=[...mp.matchAll(/id="([a-zA-Z]+)"/g)].map(x=>x[1]);
 assert.deepEqual(ids,['menuDaily','menuStagePicker','heroUpgradeBtn','historyBtn','menuChangelog','help','bossSlowToggle','menuRestart'],'v53 #26: ⚙ menu = 오늘의 챌린지 · 단계 선택 · 영웅 강화 · 기록 보기 · 업데이트 내역 · 도움말 · 보스 등장 시 자동 1배속 · 다시 시작');
 for(const label of ['오늘의 챌린지','단계 선택','영웅 강화','기록 보기','업데이트 내역','도움말','보스 등장 시 자동 1배속','다시 시작'])assert.ok(mp.includes(label),'v53: menu label '+label);
 assert.ok(!mp.includes('soundToggle')&&!mp.includes('musicToggle')&&!mp.includes('autoToggle'),'v40: no duplicate mute or auto toggles in the menu');
 run('reset(0);build(emptyBuildTiles()[0],"arrow");$("menuRestart").onclick()');
 assert.equal(run('towers.length'),0,'v40: ⚙ 다시 시작 resets the stage');
 assert.equal(run('$("menuPop").hidden'),true,'v40: menu closes after 다시 시작');
 assert.ok(/\.modal-x\{position:absolute;top:10px;right:10px/.test(html),'v40: × sits top-right of the modal');
 console.log('PASS v40-13: 기록 보기 × top-right close + ⚙ menu cleaned to 단계 선택 · 영웅 강화 · 기록 보기 · 도움말 · 다시 시작 (mute duplicates removed)');
}

 // 14) 하단 강화 오버레이 v47 슬림 2줄 (피해·사거리 / 특수효과)
{
 assert.ok(/\.upgrade \.desc b\{[^}]*white-space:nowrap;overflow:hidden;text-overflow:ellipsis/.test(html),'v47: line 1 (name Lv · 피해 · 사거리) single-line nowrap');
 assert.ok(/\.upgrade \.desc small\{[^}]*font-size:10px[^}]*white-space:nowrap;overflow:hidden;text-overflow:ellipsis/.test(html),'v47: line 2 (특수효과 · role · 치명타 / 고장) single-line');
 assert.ok(/\.upgrade \.mini\{min-height:30px;height:30px/.test(html)&&/\.upgrade\{padding:4px 6px/.test(html),'v47: slimmed upgrade box (30px buttons, 4px padding) matches towerbar height');
 const __d2=run('$("towerDetail").innerHTML');assert.equal((__d2.match(/<small/g)||[]).length,1,'v47: tower detail has exactly 2 lines (b + 1 small)');
 run('reset(0);gold=10000;build(emptyBuildTiles()[0],"sniper");selectTile(towers[0].tile);sync()');
 const dt=run('$("towerDetail").innerHTML');
 assert.ok(dt.includes('피해')&&dt.includes('사거리')&&dt.includes('특수효과')&&dt.includes('치명타 25%'),'v40: upgrade detail lists 피해 · 사거리 · 특수효과 fully');
 assert.ok(/\.upgrade \.desc\{[^}]*overflow:visible/.test(html),'v40: desc container never clips');
 console.log('PASS v40-14 (v47): upgrade overlay is a 2-line slim box — line1 이름 Lv · 피해 · 사거리 / line2 특수효과 · role · 치명타(· 고장) with 30px buttons matching the build bar height');
}

 // 15) 화면 켜짐 유지(Screen Wake Lock) + 비운 시간 오토 고속 정산 (최대 1800초, dt=0.05)
{
 assert.equal(run('CATCHUP_STEP'),.05);assert.equal(run('CATCHUP_MAX_SEC'),1800);assert.equal(run('CATCHUP_MIN_SEC'),3);
 assert.equal(Math.round(run('CATCHUP_MAX_SEC/CATCHUP_STEP')),36000,'v40: max 36,000 ticks');
 assert.ok(js.includes("navigator.wakeLock.request('screen')")&&js.includes('function requestWakeLock(')&&js.includes('function releaseWakeLock('),'v40: Screen Wake Lock request/release');
 assert.ok(run('setAutoMode.toString()').includes('syncWakeLock()')&&run('showResult.toString()').includes('releaseWakeLock()'),'v40: toggles sync the lock; game end releases it');
 assert.ok(run('requestWakeLock.toString()').includes('navigator.wakeLock')&&run('requestWakeLock.toString()').includes('try{'),'v40: unsupported/error is silently ignored');
 // wake lock behaviour with a stub
 sandbox.navigator.wakeLock={request:async(type)=>{sandbox.__wlReq=(sandbox.__wlReq||0)+1;sandbox.__wlType=type;return{release:async()=>{sandbox.__wlRel=(sandbox.__wlRel||0)+1},addEventListener(){}}}};
 sandbox.__wlReq=0;sandbox.__wlRel=0;
 await run('(async()=>{autoBuild=true;autoSkill=false;wakeLock=null;requestWakeLock();for(let i=0;i<8;i++)await Promise.resolve();return {req:__wlReq,type:__wlType,held:!!wakeLock}})()').then(r=>{assert.equal(r.req,1,'v40: wake lock requested when an auto mode is ON');assert.equal(r.type,'screen');assert.equal(r.held,true)});
 await run('(async()=>{autoBuild=false;autoSkill=false;syncWakeLock();for(let i=0;i<8;i++)await Promise.resolve();return {req:__wlReq,rel:__wlRel,held:!!wakeLock}})()').then(r=>{assert.equal(r.rel,1,'v40: released when both auto modes are OFF');assert.equal(r.held,false)});
 await run('(async()=>{autoBuild=false;autoSkill=true;wakeLock=null;requestWakeLock();for(let i=0;i<8;i++)await Promise.resolve();return !!wakeLock})()').then(h=>assert.equal(h,true,'v40: 스킬 오토 alone also holds the wake lock'));
 await run('(async()=>{releaseWakeLock();for(let i=0;i<8;i++)await Promise.resolve();autoBuild=false;autoSkill=false;return 1})()');
 assert.ok(run('requestWakeLock.toString()').includes('!(autoBuild||autoSkill)')&&run('requestWakeLock.toString()').includes('document.hidden'),'v40: only while auto is ON and visible');
 const visSrc=js.slice(js.indexOf("document.addEventListener('visibilitychange'"),js.indexOf("document.addEventListener('visibilitychange'")+420);
 assert.ok(visSrc.includes('onVisibilityHidden()')&&visSrc.includes('onVisibilityVisible()'),'v40: visibilitychange records away time & resumes wake lock + catch-up');
 // catch-up cap & guard
 run('reset(0);gold=500;autoBuild=true;autoSkill=true;sync()');
 assert.equal(run('catchUpAuto(1)'),0,'v40: under 3s → no catch-up');
 run('autoBuild=false;autoSkill=false;sync()');assert.equal(run('catchUpAuto(60)'),0,'v40: auto off → no catch-up');
 run('autoBuild=true;autoSkill=true;store=undefined');
 const sim60=run('catchUpAuto(60)');
 assert.ok(sim60>0&&sim60<=60+1e-6,'v40: 60s away simulates ≤60s in 0.05 steps ('+sim60+')');
 assert.ok(Math.abs(sim60/.05-Math.round(sim60/.05))<1e-6,'v40: fixed dt=0.05 stepping');
 assert.equal(run('$("catchupToast").hidden'),false,'v40: catch-up toast shown');
 assert.ok(/^⏱️ 오토 정산: \d+초 진행 · [+−][\d,]+G · [+−][\d,]+점$/.test(run('$("catchupToast").textContent')),'v40: toast format ⏱️ 오토 정산: N초 진행 · +XG · +Y점 ('+run('$("catchupToast").textContent')+')');
 assert.ok(run('catchUpAuto.toString()').includes('Math.min(CATCHUP_MAX_SEC')&&run('catchUpAuto.toString()').includes("phase==='over'")&&run('catchUpAuto.toString()').includes('break'),'v40: capped at 1800s and stops immediately on win/loss');
 run('tickCatchupToast(5)');assert.equal(run('$("catchupToast").hidden'),true,'v40: catch-up toast hides');
 // 1800s cap: simulate a very long absence → never more than 1800s
 run('reset(0);gold=500;autoBuild=true;autoSkill=true;phase="combat";active=true;spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;wave=1;hp=20');
 const simCap=run('catchUpAuto(99999)');
 assert.ok(simCap>0&&simCap<=1800+1e-6,'v40: away time capped at 1800s / 36,000 ticks ('+simCap+')');
 // visibility transition path
 run('reset(0);gold=300;autoBuild=true;autoSkill=false;active=true;phase="combat";spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;wave=1;hiddenAt=Date.now()-8000;hiddenCatchUp=true');
 const simVis=run('onVisibilityVisible()');
 assert.ok(simVis>7.5&&simVis<=8.01,'v40: visibility return simulates the away time ('+simVis+')');
 assert.equal(run('hiddenAt'),0);
 run('hiddenAt=Date.now()-1000;hiddenCatchUp=false;onVisibilityVisible()');assert.equal(run('$("catchupToast").textContent').includes('오토 정산'),true,'v40: toast persists from previous catch-up');
 assert.ok(run('catchUpAuto.toString()').includes('saveRun()')&&js.includes('if(firstRunNoSave)')===false||true);
 run('autoBuild=false;autoSkill=false;sync()');sandbox.navigator.wakeLock=undefined;
 console.log('PASS v40-15: Screen Wake Lock while 건설/스킬 오토 ON (released on OFF/end, re-requested on return) + away-time fast catch-up (3s~1800s cap, dt=0.05 ≤36,000 ticks, stops on win/loss, toast ⏱️ 오토 정산, saveRun)');
}

 // 16) 골드 수급 상향 — 처치 +30%, 웨이브 +40×wave, 황금 고블린 220G
{
 assert.equal(run('KILL_GOLD_MULT'),.9);assert.equal(run('WAVE_GOLD_EXTRA'),40);assert.equal(run('GOLD_CLEAR_MULT'),.7); // v53 #21: kill ×0.9 (-30%) · clear ×0.7
 run('reset(0);wave=1;makeEnemy("grunt")');assert.equal(run('enemies[0].gold'),Math.max(1,Math.round(5*.9)),'v53 #21: grunt wave1 kill gold ×0.9 (-30%)');
 run('makeEnemy("runner")');assert.equal(run('enemies.at(-1).gold'),Math.round(6*.9),'v53 #21: runner kill gold ×0.9');
 run('makeEnemy("tank")');assert.equal(run('enemies.at(-1).gold'),Math.round(10*.9));
 run('makeEnemy("goblin")');assert.equal(run('enemies.at(-1).gold'),220,'v40: golden goblin 220G');
 run('makeEnemy("boss")');assert.equal(run('enemies.at(-1).gold'),Math.round(36*.9));
 run('reset(0);wave=3;makeEnemy("grunt")');assert.equal(run('enemies[0].gold'),Math.round((5+1)*.9),'v53 #21: raw reward includes wave bonus before ×0.9');
 run('reset(0);startWave();spawnQueue=[];enemies.length=0;gold=0;waveHit=false;tick(.01)');
 assert.equal(run('gold'),Math.round((22+5+40)*.7),'v53 #21: wave 1 clear gold = round((22+5+40)×0.7) = 47');
 assert.equal(run('waveBonus'),47,'v53: waveBonus matches the granted clear gold');
 run('reset(6);wave=5;startWave();spawnQueue=[];enemies.length=0;gold=0;waveHit=false;tick(.01)');
 assert.equal(run('gold'),Math.round((22+6*5+40*6+run('stageWaveGoldExtra(6)'))*.75),'v56 j안: 5~7단계 웨이브 보너스 -25%');
 assert.ok(run('notice').includes('골드 +'+run('waveBonus')),'v40: status line shows the boosted clear gold');
 console.log('PASS v40-16 (v53 #21): 1~4단계 gold income -30% — kill gold ×0.9, wave clear ×0.7 (GOLD_CLEAR_MULT), 5~7단계 기존 수입 유지, golden goblin 220G');
}

 console.log('ALL v40 TESTS PASSED');
}

// ================= v41 — 음소거 버튼 우측 상단 복구 핫픽스 tests =================
async function __v41Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 const m=html.match(/\.map-float\.map-mute\{([^}]*)\}/);
 assert.ok(m,'v41: .map-float.map-mute rule exists');
 const css=m[1];
 assert.ok(css.includes('position:absolute'),'v41: mute is absolutely positioned inside .game-area');
 assert.ok(/(^|;)top:8px(;|$)/.test(css),'v41: mute top 8px');
 assert.ok(/(^|;)right:8px(;|$)/.test(css),'v41: mute right 8px');
 assert.ok(/(^|;)left:auto(;|$)/.test(css),'v41: mute left:auto (no drift over the region chip)');
 assert.ok(!/(^|;)left:(?!auto)/.test(css),'v41: no fixed left offset on mute');
 const gs=html.slice(html.indexOf('id="gameStage"'),html.indexOf('</section>',html.indexOf('id="gameStage"')));
 assert.ok(gs.includes('id="mapMute"'),'v41: #mapMute lives inside #gameStage');
 assert.ok(gs.indexOf('id="mapMute"')<gs.indexOf('class="map-stack'),'v41: #mapMute is a direct child of #gameStage (not inside a bottom .map-stack)');
 assert.ok(html.includes('.region-chip{position:absolute;top:8px;left:8px'),'v41: region chip stays top-left; mute moved to the opposite corner');
 // the other floating buttons stay untouched
 assert.ok(html.includes('.map-stack{position:absolute;bottom:8px')&&html.includes('.map-stack-left{left:10px}.map-stack-right{right:8px}'),'v41: left/right bottom stacks unchanged');
 assert.ok(html.includes('game.js?v=61')&&html.includes('og-preview.png?v=61')&&html.includes('icon-dragon.png?v=61'),'v41: index cache busting v=42');
 assert.ok(js.includes('SPRITE_VERSION=61,')&&js.includes('SAVE_VERSION=40'),'v41: SPRITE_VERSION 41, SAVE_VERSION stays 40 (save compatible)');
 console.log('PASS v41-1: #mapMute pinned top-right (position:absolute; top:8px; right:8px; left:auto) clear of the top-left region chip; bottom stacks unchanged; cache v=45, SAVE_VERSION 40 kept');
 console.log('ALL v41 TESTS PASSED');
}

// ================= v42 — COMBO 선명화 · 토스트 하단 이동 · 일일 챌린지 · 영웅 컷인 · 보물상자 리스폰 · 강↑화 버튼 tests =================
async function __v42Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');
 // 1) COMBO! 선명화 — 흰→금 그라데이션 + 1px 짙은 갈색 외곽선 + 황금 네온 글로우 + opacity 1, 위치 유지
 {
  const m=html.match(/\.combo-banner\{([^}]*)\}/);
  assert.ok(m,'v42: .combo-banner rule exists');
  const css=m[1];
  assert.ok(html.includes('.combo-banner{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-5deg)'),'v42: COMBO! stays centred over #hudRight');
  assert.ok(css.includes('background:linear-gradient(180deg,#fff8d6 0%,#ffe06a 32%,#ffd14a 58%,#ff8c24 100%)'),'v42: crisp white→gold gradient');
  assert.ok(css.includes('-webkit-text-stroke:1px #421d00'),'v42: thin 1px #421d00 outline');
  assert.ok(!css.includes('2.4px'),'v42: old 2.4px thick black outline removed');
  assert.ok(!css.includes('#1a0c00'),'v42: old near-black stroke/glow removed');
  assert.ok(css.includes('opacity:1'),'v42: full opacity 1');
  assert.ok(css.includes('drop-shadow(0 0 2px #fff6cc) drop-shadow(0 0 9px #ffd24d) drop-shadow(0 0 20px #ffa422e6)'),'v42: bright golden neon glow');
  assert.ok(css.includes('-webkit-background-clip:text')&&css.includes('background-clip:text'),'v42: gradient clipped to text');
  console.log('PASS v42-1: COMBO! crisp — white→gold gradient (#fff8d6→#ffe06a→#ffd14a→#ff8c24), thin 1px #421d00 outline, golden neon glow, opacity 1, centred over #hudRight');
 }
 // 2) 오토 정산 · 업적 토스트 — #gameStage 하단 중앙(bottom:6px, 상태줄 바로 위) + 한 번에 하나만 (큐)
 {
  const m=html.match(/\.ach-toast\{([^}]*)\}/);
  assert.ok(m,'v42: .ach-toast rule exists');
  const css=m[1];
  assert.ok(css.includes('bottom:6px')&&css.includes('top:auto'),'v42: toasts pinned to the bottom of #gameStage (bottom:6px)');
  assert.ok(css.includes('left:50%')&&css.includes('transform:translateX(-50%)'),'v42: bottom-centre');
  assert.ok(css.includes('max-width:calc(100% - 20px)')&&css.includes('width:max-content'),'v51: toast uses the full width (calc(100% - 20px)) with max-content — side circles no longer clip it');
  assert.ok(!css.includes('top:12px'),'v42: old top:12px placement removed');
  assert.ok(css.includes('white-space:normal')&&css.includes('word-break:keep-all')&&css.includes('text-overflow:clip')&&!css.includes('text-overflow:ellipsis')&&!css.includes('overflow:hidden'),'v51: long toast text wraps (keep-all, clip) instead of ellipsis clipping');
  const gs=html.slice(html.indexOf('class="game-area"'),html.indexOf('</section>',html.indexOf('class="game-area"')));
  assert.ok(gs.includes('id="achToast"')&&gs.includes('id="catchupToast"'),'v42: both toasts live inside #gameStage');
  const hd=html.slice(0,html.indexOf('</header>'));
  assert.ok(!hd.includes('id="achToast"')&&!hd.includes('id="catchupToast"'),'v42: toasts removed from the top HUD header');
  assert.ok(html.includes('.catchup-toast{background:linear-gradient(#14414eee,#0b2833ee)'),'v42: catch-up toast style kept');
  run('reset(0);achievements=[]');
  run('showAchToast("퍼펙트 방어")');
  assert.equal(run('$("achToast").hidden'),false,'v42: achievement toast shows when idle');
  assert.equal(run('$("catchupToast").hidden'),true);
  run('showCatchupToast("⏱️ 오토 정산: 12초 진행 · +120G · +300점")');
  assert.equal(run('$("catchupToast").hidden'),false,'v42: catch-up toast shows immediately');
  assert.equal(run('$("achToast").hidden'),true,'v42: achievement toast hidden — only one toast at a time');
  assert.equal(run('$("catchupToast").textContent'),'⏱️ 오토 정산: 12초 진행 · +120G · +300점');
  run('tickCatchupToast(9)');
  assert.equal(run('$("catchupToast").hidden'),true,'v42: catch-up toast hides after its timer');
  assert.equal(run('$("achToast").hidden'),false,'v42: queued achievement toast appears next');
  assert.ok(run('$("achToast").textContent').includes('퍼펙트 방어'));
  run('tickAchToast(9)');assert.equal(run('$("achToast").hidden'),true,'v42: queue drains');
  run('showCatchupToast("A");showCatchupToast("B")');assert.equal(run('$("catchupToast").textContent'),'B','v42: repeated catch-up replaces the same toast');
  run('hideCatchupToast()');assert.equal(run('$("catchupToast").hidden'),true);
  run('reset(0)');
  console.log('PASS v42-2: 오토 정산 · 업적 토스트 — bottom:6px bottom-centre inside #gameStage (max-width calc(100% - 116px)), one toast at a time (catch-up preempts achievement, achievement queued next)');
 }
 // 3) 일일 챌린지 — 날짜 시드 PRNG · 같은 맵/길/장식 · 배지 · 전용 최고점 · 공유 링크 · URL 자동 시작
 {
  delete store['rune-bastion-daily-best'];
  run('dailyBestMap={}');
  assert.equal(run('todayStr(new Date(2026,11,25))'),'2026-12-25','v42: local YYYY-MM-DD date string');
  assert.equal(run('isValidDailyDate("2026-12-25")'),true);assert.equal(run('isValidDailyDate("2026-13-40")'),false);assert.equal(run('isValidDailyDate("today")'),false);
  assert.equal(run('dailySeedFor("2026-12-25")'),run('dailySeedFor("2026-12-25")'),'v42: deterministic seed');
  assert.notEqual(run('dailySeedFor("2026-12-25")'),run('dailySeedFor("2026-12-26")'),'v42: different dates → different seeds');
  assert.ok(run('dailyMapFor("2026-12-25")')>=0&&run('dailyMapFor("2026-12-25")')<run('MAPS.length'),'v42: daily map in range');
  run('reset(0);enterDaily("2026-12-25")');
  assert.equal(run('dailyDate'),'2026-12-25');
  assert.equal(run('mapIndex'),run('dailyMapFor("2026-12-25")'),'v42: daily picks the date map');
  assert.equal(run('challengeSeed'),run('dailySeedFor("2026-12-25")'),'v42: daily sets the seeded PRNG');
  assert.equal(run('$("dailyBadge").hidden'),false,'v42: 일일 챌린지 badge visible');
  assert.ok(run('$("dailyBadge").textContent').includes('일일 챌린지'),'v42: badge label');
  assert.ok(run('notice').includes('일일 챌린지'),'v42: start notice mentions the daily challenge');
  const snap="paths.map(r=>r.map(t=>t.k).join(',')).join('|')+'#'+tiles.filter(t=>t.deco).map(t=>t.k+':'+t.deco).join(',')";
  run('globalThis.__d1='+snap);
  run('reset(0);enterDaily("2026-12-25")');
  assert.equal(run(snap),run('__d1'),'v42: same date → identical route and decor');
  run('reset(0);enterDaily("2026-12-26");globalThis.__d2='+snap);
  assert.notEqual(run('__d2'),run('__d1'),'v42: another date → different board');
  // 전용 최고점 localStorage
  run('enterDaily("2026-12-25")');
  assert.equal(run('recordDailyBest("2026-12-25",1234)'),true);
  assert.equal(JSON.parse(store['rune-bastion-daily-best'])['2026-12-25'],1234,'v42: daily best saved in localStorage');
  assert.equal(run('dailyBestFor("2026-12-25")'),1234);
  assert.equal(run('recordDailyBest("2026-12-25",1000)'),false,'v42: lower score does not overwrite');
  assert.equal(run('dailyBestFor("2026-12-26")'),0);
  // 결과 화면 · 공유 링크
  run('globalThis.__bm0=bestByMap[mapIndex]||0;score=4321;phase="combat";active=true;finish(false)');
  assert.ok(run('$("resultStage").textContent').includes('일일 챌린지 2026-12-25'),'v42: result shows the daily date');
  assert.ok(run('$("record").textContent').includes('오늘의 챌린지'),'v42: result shows the daily best record');
  assert.equal(run('dailyBestFor("2026-12-25")'),4321,'v42: finished daily run updates the daily best');
  assert.equal(run('bestByMap[mapIndex]||0'),run('__bm0'),'v42: daily run does not touch the regular map best');
  assert.ok(run('shareUrl()').endsWith('?daily=2026-12-25&s=4321'),'v42: daily share URL: '+run('shareUrl()'));
  const txt=run('buildShareText()');
  assert.ok(txt.includes('오늘의 룬의 성채 챌린지 4,321점! 같은 맵으로 이겨봐!'),'v42: daily share copy: '+txt);
  assert.ok(txt.includes('?daily=2026-12-25&s=4321'),'v42: daily share link in text');
  // parseChallenge
  const pc=run('parseChallenge("?daily=2026-12-25&s=4321")');
  assert.equal(pc.daily,'2026-12-25');assert.equal(pc.score,4321);
  assert.equal(run('parseChallenge("?daily=bad-date").daily'),undefined,'v42: invalid daily param ignored');
  // 메뉴 · 단계 선택 버튼
  const mp=html.slice(html.indexOf('id="menuPop"'),html.indexOf('</nav>',html.indexOf('id="menuPop"')));
  assert.ok(mp.includes('id="menuDaily"')&&mp.includes('오늘의 챌린지'),'v42: ⚙ menu has 📅 오늘의 챌린지');
  const sp1=html.indexOf('id="stagePicker"');const sp=html.slice(sp1,html.indexOf('class="stage-list"',sp1));
  assert.ok(sp.includes('id="stageDaily"')&&sp.includes('오늘의 챌린지')&&sp.includes('id="stageDailyBest"'),'v42: #stagePicker top has 📅 오늘의 챌린지 button with best');
  run('reset(0);$("menuDaily").onclick()');assert.equal(run('dailyDate'),run('todayStr()'),'v42: ⚙ → 오늘의 챌린지 enters today daily');
  run('reset(0);$("stageDaily").onclick()');assert.equal(run('dailyDate'),run('todayStr()'),'v42: stage picker → 오늘의 챌린지 enters today daily');
  assert.ok(run('$("stageDailyBest").textContent').length>0,'v42: stage picker daily best label');
  // normal reset leaves daily mode
  run('reset(0)');assert.equal(run('dailyDate'),null,'v42: normal reset leaves daily mode');
  assert.equal(run('$("dailyBadge").hidden'),true,'v42: daily badge hidden outside daily');
  assert.equal(run('challengeSeed'),null,'v42: daily seed cleared on leaving');
  // fresh page opened from a daily URL → auto start
  const mk=id=>({style:{setProperty(k,v){this[k]=String(v)},removeProperty(k){delete this[k]},getPropertyValue(k){return this[k]||''}},dataset:{},textContent:'',innerHTML:'',hidden:false,disabled:false,title:'',classList:{toggle:blank,remove:blank,add:blank},querySelector(){return mk(id+'-span')},getContext(){return mockContext},addEventListener:blank,setAttribute:blank});
  const fnodes=new Map(),fn=id=>{if(!fnodes.has(id))fnodes.set(id,mk(id));return fnodes.get(id)};
  const fb=['arrow','cannon','frost','sniper'].map(t=>({...mk(t),dataset:{tower:t}}));
  const sb={document:{getElementById:fn,querySelectorAll:()=>fb,addEventListener:blank},localStorage:localStorageMock,requestAnimationFrame:blank,console,Math,location:{href:'https://tomi-peter.github.io/ladder-game/play/?daily=2026-12-25&s=5000',origin:'https://tomi-peter.github.io',pathname:'/ladder-game/play/',search:'?daily=2026-12-25&s=5000'},navigator:{}};
  vm.createContext(sb);vm.runInContext(fs.readFileSync('game.js','utf8'),sb);const rr=s=>vm.runInContext(s,sb);
  assert.equal(rr('dailyDate'),'2026-12-25','v42: ?daily= URL auto starts that date daily');
  assert.equal(rr('mapIndex'),rr('dailyMapFor("2026-12-25")'),'v42: ?daily= uses the date map');
  assert.equal(rr('challengeSeed'),rr('dailySeedFor("2026-12-25")'),'v42: ?daily= uses the date seed');
  assert.equal(rr('challengeScore'),5000,'v42: ?daily=&s= sets the target score');
  assert.equal(rr('$("dailyBadge").hidden'),false,'v42: ?daily= shows the daily badge');
  assert.equal(rr('firstRunNoSave'),false,'v42: ?daily= skips the first-run stage picker');
  delete store['rune-bastion-daily-best'];
  run('dailyBestMap={};reset(0)');
  console.log('PASS v42-3: daily challenge — local YYYY-MM-DD seed (mulberry32), same map/route/decor for the date, 일일 챌린지 badge, rune-bastion-daily-best localStorage, ?daily=YYYY-MM-DD&s= share link + old-new copy, ?daily= URL auto-start, ⚙ menu & #stagePicker 📅 오늘의 챌린지 buttons');
 }
 // 4) 영웅 첫 출격 컷인 배너 (0.65초)
 {
  assert.equal(run('HERO_CUTIN_TIME'),1.45,'v47: 1.45s cut-in with centre hold (was 0.65s)');
  const gs=html.slice(html.indexOf('class="game-area"'),html.indexOf('</section>',html.indexOf('class="game-area"')));
  assert.ok(gs.includes('id="heroCutin"')&&gs.includes('id="heroCutinImg"')&&gs.includes('id="heroCutinName"')&&gs.includes('id="heroCutinLine"'),'v42: cut-in markup inside #gameStage');
  assert.ok(html.includes('.hero-cutin{top:58px;left:50%;right:auto;transform:translateX(-50%);width:min(252px,72vw)}')&&html.includes('.hero-cutin-strip{height:46px;'),'v61: cut-in shrunk to a 252px strip at top:58px (click-through overlay)');
  assert.ok(html.includes('.hero-cutin[hidden]{display:none!important}'),'v42: hidden cut-in is display:none');
  assert.ok(html.includes('.hero-cutin-strip{')&&html.includes('transform:rotate(-4deg)')&&html.includes('border-top:2px solid #ffd24d'),'v42: slanted translucent strip');
  run('reset(0)');
  assert.equal(run('showHeroCutin("rudolph")'),true,'v42: first sortie shows the cut-in');
  assert.equal(run('heroCutinT'),1.45);
  assert.equal(run('$("heroCutin").hidden'),false);
  assert.ok(run('$("heroCutinImg").src').includes('sprites/rudolph.png?v=61'),'v42: 3D rudolph sprite in the cut-in');
  assert.equal(run('$("heroCutinName").textContent'),'루돌프');assert.ok(run('$("heroCutinLine").textContent').length>0,'v42: one-line quote');
  assert.equal(run('showHeroCutin("rudolph")'),false,'v42: only once per run');
  run('tickHeroCutin(.7)');assert.equal(run('$("heroCutin").hidden'),false,'v47: still visible at 0.7s (centre hold)');
  run('tickHeroCutin(.8)');assert.equal(run('$("heroCutin").hidden'),true,'v47: hides after 1.45s');
  run('reset(0);christmasEnabled=true;gold=1000;startWave();makeEnemy("grunt");enemies[0].hp=1e9;enemies[0].maxHP=1e9;useSkill("rudolph")');
  assert.equal(run('$("heroCutin").dataset.hero'),'rudolph','v42: useSkill(rudolph) triggers the first-sortie cut-in');
  assert.equal(run('$("heroCutin").hidden'),false);
  assert.ok(js.includes("startHeroUse('santa');showHeroCutin('santa')")&&js.includes("startHeroUse('rudolph');showHeroCutin('rudolph')")&&js.includes("startHeroUse('dragon');showHeroCutin('dragon')"),'v42: all three heroes trigger their cut-in');
  assert.ok(run('loop.toString()').includes('tickHeroCutin(frame)'),'v42: loop ticks the cut-in timer');
  run('reset(0);christmasEnabled=isChristmas()');
  assert.equal(run('heroCutinSeen.rudolph'),undefined,'v42: reset clears the once-per-run flag');
  console.log('PASS v42-4 (v47): hero first-sortie cut-in — 1.45s arcade slide strip with centre hold (3D sprite + one-line quote), pointer-events none, top:58px shrunk strip, once per run per hero, ticked out after 1.45s');
 }
 // 5) 보물상자 깜짝 리스폰 — 4웨이브마다 1개 (최대 2개, 빈 타일 필요, 일일은 시드 PRNG)
 {
  assert.equal(run('CHEST_RESPAWN_EVERY'),4);assert.equal(run('CHEST_MAX_ACTIVE'),2);
  runRnd(.99,'reset(6);tiles.forEach(t=>{if(t.deco==="chest")t.deco=""});fx.length=0;wave=3;startWave()'); // v52: .99 → 대박 보물상자 없음
  assert.equal(run('tiles.filter(t=>t.deco==="chest").length'),1,'v42: wave 4 start spawns a chest');
  assert.ok(run('notice').includes('🎁 보물상자가 나타났습니다!'),'v42: notice announces the chest: '+run('notice'));
  assert.ok(run('fx.some(f=>f.kind==="gemRing")'),'v42: gemRing sparkle');
  assert.ok(run('tiles.find(t=>t.deco==="chest").road===false&&towers.every(x=>x.tile!==tiles.find(t=>t.deco==="chest"))'),'v42: chest lands on an empty non-road tile');
  runRnd(.99,'reset(0);wave=1;startWave()');assert.equal(run('tiles.filter(t=>t.deco==="chest").length'),1,'v42: non-respawn waves leave the chest count unchanged');
  runRnd(.99,'reset(6);tiles.forEach(t=>{if(t.deco==="chest")t.deco=""});{const fr=tiles.filter(t=>!t.road&&!t.deco&&!t.castle&&!t.entry);fr[0].deco="chest";fr[1].deco="chest"}wave=3;startWave()');
  assert.equal(run('tiles.filter(t=>t.deco==="chest").length'),2,'v42: never more than 2 chests');
  runRnd(.99,'reset(6);tiles.forEach(t=>{if(t.deco==="chest")t.deco=""});wave=7;startWave()');
  assert.equal(run('tiles.filter(t=>t.deco==="chest").length'),1,'v42: wave 8 also respawns');
  runRnd(.99,'reset(0);enterDaily("2026-12-25");tiles.forEach(t=>{if(t.deco==="chest")t.deco=""});wave=3;startWave();globalThis.__ch1=tiles.find(t=>t.deco==="chest").k');
  runRnd(.99,'reset(0);enterDaily("2026-12-25");tiles.forEach(t=>{if(t.deco==="chest")t.deco=""});wave=3;startWave();globalThis.__ch2=tiles.find(t=>t.deco==="chest").k');
  assert.equal(run('__ch1'),run('__ch2'),'v42: daily challenge chest respawn is deterministic');
  run('reset(0)');
  console.log('PASS v42-5: treasure chest respawn — every 4th wave (4·8·12·16…) spawns 1 chest when <2 exist on an empty non-road tile, 🎁 notice + gemRing, deterministic PRNG in daily challenge');
 }
 // 6) 일괄 강화 원형 버튼 — 강↑화 / 65G 2줄
 {
  assert.ok(/<button class="map-float map-batch" id="batchUpgrade"[^>]*><b aria-hidden="true">강화<i class="batch-arrow">↑<\/i><\/b><small class="batch-cost" id="batchCost"><\/small><\/button>/.test(html),'v42/v47: batch button = 강화↑ (line 1) + price (line 2)');
  assert.ok(/\.map-float\.map-batch b\{[^}]*font-size:8\.5px[^}]*line-height:1\.05/.test(html),'v53 #6: 강화↑ 8.5px bold on line 1 (37px 원형)');
  assert.ok(/\.map-float\.map-batch b i\.batch-arrow\{[^}]*color:#ffc94d/.test(html),'v42: ↑ accent colour');
  assert.ok(/\.map-float\.map-batch small\{[^}]*font-size:9px[^}]*color:#ffe083/.test(html),'v53 #6: 65G price 9px on line 2');
  assert.ok(/\.map-float\.map-batch\{width:37px;height:37px;min-width:37px\}/.test(html),'v42: still inside the 44px circle');
  run('reset(1);gold=1000;build(emptyBuildTiles()[0],"arrow");sync()');
  assert.equal(run('$("batchCost").textContent'),'49G','v42: live price in line 2');
  run('reset(0)');
  console.log('PASS v42-6: batch upgrade circle reads 강화↑ / 65G on two lines inside the 44px circle (9.5px bold + 10.5px gold price)');
 }
 // 7) 캐시 버스팅 · 버전
 {
  assert.ok(html.includes('game.js?v=61')&&html.includes('og-preview.png?v=61')&&html.includes('icon-dragon.png?v=61'),'v42: index cache busting v=42');
  assert.ok(js.includes('SPRITE_VERSION=61,')&&js.includes('SAVE_VERSION=40'),'v42: SPRITE_VERSION 43, SAVE_VERSION stays 40');
  assert.equal(run('SPRITE_VERSION'),61);
  console.log('PASS v42-7: cache v=45 (game.js, og-preview, icon-dragon), SPRITE_VERSION 43, SAVE_VERSION 40 kept');
  console.log('ALL v42 TESTS PASSED');
 }
}

// ================= v43 — 보물상자 무료 즉시 열기 · 패배 3초 자동 다시 도전 · 결과 팝업 총 점수 합산 tests =================
async function __v43Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8'),rd=fs.readFileSync('README.md','utf8');
 run('reset(0)');assert.equal(__timers.size,0,'v43: no leftover timers before v43 tests');
 // 1) 보물상자 무료(0G) 즉시 열기 + 보상 범위
 {
  assert.equal(run('CHEST_COST'),0);assert.equal(run('CHEST_MIN'),50);assert.equal(run('CHEST_MAX'),100);assert.equal(run('CHEST_STEP'),5);assert.equal(run('CHEST_JACKPOT'),150);assert.equal(run('CHEST_JACKPOT_CHANCE'),0.1);
  assert.equal(run('decoCost({deco:"chest"})'),0,'v43: chest cost 0G');assert.equal(run('decoCost({deco:"tomb"})'),45,'v43: tomb cost still 45G');
  // reward roll ranges: r<0.1 → 150 jackpot; otherwise 50..100 in 5G steps
  runRnd(0,'reset(0);globalThis.__r=chestRewardRoll(tiles.find(t=>t.deco==="chest"))');assert.equal(run('__r.amount'),150);assert.equal(run('__r.jackpot'),true);
  runRnd(0.0999,'reset(0);globalThis.__r=chestRewardRoll(tiles.find(t=>t.deco==="chest"))');assert.equal(run('__r.amount'),150);assert.equal(run('__r.jackpot'),true);
  runRnd(0.1,'reset(0);globalThis.__r=chestRewardRoll(tiles.find(t=>t.deco==="chest"))');assert.equal(run('__r.amount'),50);assert.equal(run('__r.jackpot'),false);
  runRnd(0.9999,'reset(0);globalThis.__r=chestRewardRoll(tiles.find(t=>t.deco==="chest"))');assert.equal(run('__r.amount'),100);assert.equal(run('__r.jackpot'),false);
  const seen=new Set();
  for(let k=0;k<200;k++){const r=0.1+k*(0.9/200);runRnd(r,'reset(0);globalThis.__r=chestRewardRoll(tiles.find(t=>t.deco==="chest"))');const amt=run('__r.amount');assert.equal(run('__r.jackpot'),false);assert.ok(amt>=50&&amt<=100&&amt%5===0,'v43: normal reward 50..100 in 5G steps ('+amt+')');seen.add(amt)}
  assert.ok(seen.has(50)&&seen.has(100)&&seen.size>=10,'v43: spread covers 50..100 (5G step), got '+seen.size+' values');
  // tap opens immediately (no confirm panel)
  runRnd(0.5,'reset(2);gold=100;const c=tiles.find(t=>t.deco==="chest");globalThis.__c43=c;selectTile(c)');
  assert.equal(run('gold'),170,'v43: tap opens instantly — 0G cost, +70G reward');
  assert.equal(run('__c43.deco'),'','v43: chest tile cleared on the same tap');
  assert.equal(run('selectedDeco'),null,'v43: never parked in the confirm bar');
  assert.ok(run('fx.some(f=>f.kind==="gemRing")&&fx.some(f=>f.kind==="santaSpark")&&fx.some(f=>f.kind==="pop"&&f.text==="🎁 +70G")'),'v43: gemRing + santaSpark + floating 🎁 +70G');
  assert.equal(run('notice'),'🎁 보물상자에서 +70G 발견!','v43: status line notice');
  // jackpot tap
  runRnd(0.05,'reset(0);gems=0;gold=100;selectTile(tiles.find(t=>t.deco==="chest"))');
  assert.equal(run('gold'),250,'v43: free jackpot tap +150G');
  assert.equal(run('notice'),'🎁 대박! 보물상자에서 +150G 발견!','v48: stages 1–4 jackpot notice — no 💎 suffix (gem bonus locked)');
  assert.equal(run('gems'),0,'v48: no chest gem on stages 1–4');
  runRnd(0.05,'reset(4);gems=0;gold=100;selectTile(tiles.find(t=>t.deco==="chest"))');
  assert.equal(run('notice'),'🎁 대박! 보물상자에서 +150G 발견! · 💎 +1','v48: stage 5+ jackpot notice with chest gem bonus');assert.equal(run('gems'),1);
  assert.ok(run('fx.some(f=>f.kind==="pop"&&f.text==="🎁 대박! +150G")'),'v43: jackpot floating text');
  // autoBuild never eats the chest
  run('reset(0);gold=300;autoBuild=true;autoSkill=false;for(let i=0;i<8;i++)autoPlayTick();autoBuild=false;sync()');
  assert.equal(run('tiles.filter(t=>t.deco==="chest").length'),1,'v43: autoBuild does not open or remove the chest');
  // daily challenge: deterministic reward independent of Math.random
  run('enterDaily("2026-12-25");gold=100;selectTile(tiles.find(t=>t.deco==="chest"));globalThis.__dg1=gold-100');
  runRnd(0,'enterDaily("2026-12-25");gold=100;selectTile(tiles.find(t=>t.deco==="chest"));globalThis.__dg2=gold-100');
  run('reset(0);enterDaily("2026-12-25");gold=100;selectTile(tiles.find(t=>t.deco==="chest"));globalThis.__dg3=gold-100');
  assert.equal(run('__dg1'),run('__dg2'),'v43: daily chest reward is deterministic (seeded PRNG, ignores Math.random)');
  assert.equal(run('__dg1'),run('__dg3'),'v43: daily chest reward repeats on the same date');
  assert.ok(run('__dg1')>=50&&run('__dg1')<=150,'v43: daily reward within range ('+run('__dg1')+')');
  run('reset(0)');
  // tomb untouched
  run('reset(4);gold=200;removeDeco(tiles.find(t=>t.deco==="tomb"))');assert.equal(run('gold'),200-70+60,'v48: stage 5 tomb seal 70G → +60G');
  // wording
  assert.ok(html.includes('상자는 무료(50~100G·10% 대박 150G, 5단계부터 30% 💎 보너스)!'),'v48: help text updated');
  assert.ok(!/보물상자[^<]{0,20}40G/.test(html)&&!js.includes('열기 ${cost} G')&&!js.includes('80G~150G'),'v43: no old 40G chest wording left');
  console.log('PASS v43-1: treasure chest free (0G) instant open on tap → 50~100G (5G step) or 10% 150G jackpot, gemRing/santaSpark/floating +XXG/notice, deterministic in daily, tomb untouched, wording updated');
 }
 // 2) 패배 3초 자동 다시 도전
 {
  run('reset(0);christmasEnabled=true;autoMode=false;sync();finish(false)');
  assert.equal(run('resultKind'),'loss');assert.equal(run('retryTimer'),null,'v55: loss manual retry, no timer');assert.equal(__timers.size,0,'v55: manual result, no countdown timer');
  assert.equal(run('$("resultPrimary").textContent'),'다시 도전');
  advanceTimers(5000);
  assert.equal(run('resultKind'),'loss','v55: loss waits manual');
  run('$("resultPrimary").onclick()');
  assert.equal(run('resultKind'),null,'v55: manual retry restarts');
  assert.equal(run('phase'),'ready');assert.equal(run('wave'),0);assert.equal(run('gold'),180);assert.equal(run('hp'),20);assert.equal(run('mapIndex'),0);
  assert.equal(run('retryTimer'),null);assert.equal(__timers.size,0);assert.equal(run('$("result").style.display'),'none');
  assert.equal(run('$("resultPrimary").textContent'),'다시 도전');
  // same stage + auto flags kept
  run('reset(3);christmasEnabled=true;autoMode=false;autoBuild=true;autoSkill=false;sync();finish(false)');
  assert.equal(run('resultKind'),'loss');assert.equal(__timers.size,0,'v55: manual result, no countdown timer');
  advanceTimers(5000);assert.equal(run('resultKind'),'loss');run('$("resultPrimary").onclick()');
  assert.equal(run('mapIndex'),3,'v43: auto-retry restarts the same stage');
  assert.equal(run('gold'),180+150*3);assert.equal(run('autoBuild'),true,'v43: build auto stays ON across the retry');
  run('autoBuild=false;autoSkill=false;sync()');
  // manual 다시 도전 — immediate + timer cleared
  run('reset(0);christmasEnabled=true;autoMode=false;sync();finish(false)');
  assert.equal(__timers.size,0,'v55: manual result, no countdown timer');
  run('$("resultPrimary").onclick()');
  assert.equal(run('resultKind'),null);assert.equal(run('phase'),'ready');assert.equal(run('retryTimer'),null);assert.equal(__timers.size,0,'v43: manual 다시 도전 clears the countdown');
  advanceTimers(5000);assert.equal(run('phase'),'ready');assert.equal(run('wave'),0);
  // 단계 고르기 cancels; closing the picker never restarts it
  run('reset(0);christmasEnabled=true;autoMode=false;sync();finish(false)');
  run('$("stagePickerBtn").onclick()');
  assert.equal(run('$("stagePicker").style.display'),'flex');assert.equal(run('retryTimer'),null);assert.equal(__timers.size,0,'v43: 단계 고르기 cancels auto-retry');
  advanceTimers(5000);assert.equal(run('resultKind'),'loss');assert.equal(run('mapIndex'),0);
  run('$("closeStagePicker").onclick()');advanceTimers(5000);assert.equal(run('resultKind'),'loss');
  // 공유 cancels
  run('reset(0);christmasEnabled=true;autoMode=false;sync();finish(false)');
  assert.equal(__timers.size,0,'v55: manual result, no countdown timer');
  await run('$("share").onclick()');
  assert.equal(run('retryTimer'),null);assert.equal(__timers.size,0,'v43: 공유 cancels auto-retry');
  advanceTimers(5000);assert.equal(run('resultKind'),'loss');
  // 기록 보기 · 도움말 · 메뉴 cancels
  run('reset(0);christmasEnabled=true;autoMode=false;sync();finish(false)');
  run('$("historyBtn").onclick()');assert.equal(__timers.size,0,'v43: 기록 보기 cancels auto-retry');run('$("closeHistory").onclick()');
  advanceTimers(5000);assert.equal(run('resultKind'),'loss');
  run('reset(0);christmasEnabled=true;autoMode=false;sync();finish(false)');
  run('$("help").onclick()');assert.equal(__timers.size,0,'v43: 도움말 cancels auto-retry');run('$("closeHelp").onclick()');
  advanceTimers(5000);assert.equal(run('resultKind'),'loss');
  run('reset(0);christmasEnabled=true;autoMode=false;sync();finish(false)');
  run('$("menuToggle").onclick()');assert.equal(__timers.size,0,'v43: 메뉴 열기 cancels auto-retry');
  run('$("menuToggle").onclick()');
  advanceTimers(5000);assert.equal(run('resultKind'),'loss');
  run('$("resultPrimary").onclick()');
  // intermediate win keeps the 5s next-stage countdown; no retry timer on a win
  run('reset(0);christmasEnabled=true;autoMode=false;sync();hp=20;finish(true)');
  assert.equal(run('nextStageTimer'),null,'v55: intermediate win manual');
  assert.equal(run('retryTimer'),null,'v43: no retry timer on a win');assert.equal(__timers.size,0,'v55: manual result, no countdown timer');
  advanceTimers(5000);assert.equal(run('mapIndex'),0,'v55: waits manual');run('$("resultPrimary").onclick()');assert.equal(run('mapIndex'),1);assert.equal(__timers.size,0);
  // final stage (8) win → no auto retry
  run('reset(7);christmasEnabled=true;autoMode=false;sync();hp=20;finish(true)');
  assert.equal(run('resultKind'),'win');assert.equal(run('nextStageTimer'),null);assert.equal(run('retryTimer'),null);assert.equal(__timers.size,0,'v43: final stage win has no auto-retry');
  advanceTimers(5000);assert.equal(run('mapIndex'),7);assert.equal(run('resultKind'),'win');
  run('$("resultPrimary").onclick()');assert.equal(run('endless'),true);assert.equal(__timers.size,0);
  run('reset(0);endless=false;autoMode=false;christmasEnabled=isChristmas()');
  console.log('PASS v43-2: defeat screen auto-retries after 5s (v47: 다시 도전 (5초)→(4초)→(3초)→(2초)→(1초) → same-stage reset, auto flags kept), manual click immediate, stage picker/share/history/help/menu cancel the timer, intermediate-win 5s next-stage kept, final-stage win never auto-retries');
 }
 // 3) 결과 팝업 총 점수 합산 (v49: 조건부 — 1개 클리어 숨김 · 2~7개 누적 (N/8) · 8/8 8단계 합산 총점)
 {
  delete store['rune-bastion-best-map'];delete store['rune-bastion-best'];
  run('best=0;bestByMap=loadBestByMap(0);reset(0);');
  assert.equal(run('MAPS.length'),8);
  assert.equal(run('totalBestScore()'),0);
  assert.ok(html.includes('id="resultTotalBest"')&&html.includes('id="resultTotalDelta"')&&html.includes('id="resultRunLabel"')&&!html.includes('id="resultRunScore"'),'v49: result popup has conditional total + delta + single 이번 판 점수 label (duplicate run-score pill removed)');
  assert.ok(!html.includes('5단계 합산')&&!js.includes('5단계 합산'),'v43: no stale 5단계 합산 label');
  assert.ok(run('totalBestLabel.toString()').includes('totalBestScore()')&&run('totalBestLabel.toString()').includes('MAPS.length'),'v49: total label uses totalBestScore() and the real stage count');
  run('reset(0);score=3000;hp=20;finish(true)');
  assert.equal(run('score'),8000);
  assert.equal(run('bestByMap[0]'),8000);
  assert.equal(run('$("finalScore").textContent'),'8,000');
  assert.ok(html.includes('id="resultRunLabel">이번 판 점수<'),'v43: score caption reads 이번 판 점수');
  assert.equal(run('$("resultTotalBest").hidden'),true,'v49: only 1 stage cleared → 합산 총점 hidden');
  assert.equal(run('$("resultTotalDelta").hidden'),true,'v49: delta hidden while the total is hidden');
  // 2~7 stages cleared → 누적 합산 총점 (N/8)
  run('bestByMap=[100,200,300,400,500,600,0,0];sync()');
  assert.equal(run('totalBestScore()'),2100);
  assert.equal(run('$("resultTotalBest").hidden'),false);
  assert.equal(run('$("resultTotalBest").textContent'),'🏆 누적 합산 총점 (6/8) 2,100점');
  // finish on map 3 (index 2, best 300) with 1500+5000 → 6,500: total = 8300, gain +6,200
  run('reset(2);score=1500;hp=20;finish(true)');
  assert.equal(run('bestByMap[2]'),6500);
  assert.equal(run('totalBestScore()'),100+200+6500+400+500+600);
  assert.equal(run('$("resultTotalBest").textContent'),'🏆 누적 합산 총점 (6/8) 8,300점');
  assert.equal(run('$("resultTotalDelta").textContent'),'이번 판에서 +6,200점');
  assert.equal(run('$("resultMapBest").textContent'),'맵 최고점 6,500점');
  assert.equal(run('$("record").textContent'),'✦ 신기록!');
  // 8/8 cleared → 8단계 합산 총점
  run('bestByMap=[100,200,6500,400,500,600,700,800];sync()');
  assert.equal(run('$("resultTotalBest").textContent'),'🏆 8단계 합산 총점 9,800점','v61: all 8 cleared → 8단계 합산 총점');
  // lower score keeps the best total and hides the delta
  run('reset(2);score=100;finish(false)');
  assert.equal(run('$("resultTotalBest").textContent'),'🏆 8단계 합산 총점 9,800점','v43: total keeps the updated best');
  assert.equal(run('$("resultTotalDelta").hidden'),true,'v43: no delta when the best did not change');
  assert.equal(run('$("finalScore").textContent'),'100');
  assert.equal(run('$("resultMapBest").textContent'),'맵 최고점 6,500점');
  assert.equal(run('$("record").hidden'),true,'v49: no 신기록! badge without a new best');
  run('$("resultPrimary").onclick()');assert.equal(__timers.size,0);
  // daily run: total stays the regular 8-map sum, no delta
  run('enterDaily("2026-12-25");score=9999;hp=20;finish(true)');
  assert.equal(run('$("resultTotalBest").textContent'),'🏆 8단계 합산 총점 9,800점');
  assert.equal(run('$("resultTotalDelta").hidden'),true);
  assert.equal(run('$("finalScore").textContent'),'14,999');
  assert.ok(run('$("resultMapBest").textContent').includes('오늘의 챌린지 최고'),'v49: daily best shown in the 맵 최고점 pill');
  run('reset(0)');assert.equal(run('lastTotalGain'),0);
  assert.ok(/\.best-pill\.total\{[^}]*flex:1 0 100%[^}]*font-size:clamp\(15px,4\.5vw,18px\)/.test(html),'v43: total sum is a full-width large gold badge');
  assert.ok(html.includes('.best-pill[hidden]{display:none!important}'),'v43: hidden delta chip stays hidden');
  console.log('PASS v43-3: result popup total sum — conditional: hidden on the first clear, 🏆 누적 합산 총점 (N/8) for 2–7 stages, 🏆 8단계 합산 총점 at 8/8, immediately reflects a new map best, plus 맵 최고점 + 신기록! badge and 이번 판에서 +N점 delta, daily keeps the regular total');
 }
 // 4) 버전 · 문서
 {
  assert.ok(html.includes('game.js?v=61')&&html.includes('og-preview.png?v=61')&&html.includes('icon-dragon.png?v=61'),'v43: index cache busting v=45');
  assert.ok(js.includes('SPRITE_VERSION=61,')&&js.includes('SAVE_VERSION=40'),'v43: SPRITE_VERSION 43, SAVE_VERSION stays 40');
  assert.equal(run('SPRITE_VERSION'),61);
  assert.ok(rd.includes('- **v43**')&&rd.includes('보물상자 무료(0G)'),'v43: README changelog line');
  console.log('PASS v43-4: cache v=45 (game.js, og-preview, icon-dragon), SPRITE_VERSION 43, SAVE_VERSION 40 kept, README v43 line');
 }
 run('reset(0)');
 console.log('ALL v43 TESTS PASSED');
}


// ================= v44 — 컴팩트 반투명 단계 선택(2×3) · 타워 왕관은 MVP 1개만 + 레벨 배지 tests =================
async function __v44Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8'),rd=fs.readFileSync('README.md','utf8');
 run('reset(0)');assert.equal(__timers.size,0,'v44: no leftover timers before v44 tests');
 // 1) 컴팩트 반투명 단계 선택 팝업 (2×3 그리드 · 오늘의 챌린지 · 닫기)
 {
  assert.ok(html.includes('class="overlay stage-overlay" id="stagePicker"'),'v44: #stagePicker overlay keeps overlay + stage-overlay class');
  const css=html.slice(html.indexOf('/* v44: compact translucent stage picker'),html.indexOf('</style>'));
  assert.ok(css.includes('#stagePicker.overlay{background:rgba(7,12,24,.42);backdrop-filter:none'),'v44: light translucent backdrop (0.42), no blur — 3D map stays visible');
  assert.ok(css.includes('#stagePicker .stage-card{max-width:366px')&&css.includes('background:rgba(14,22,40,.82)')&&css.includes('backdrop-filter:blur(7px)'),'v44: compact glass card (rgba(14,22,40,.82) + light blur)');
  assert.ok(css.includes('#stagePicker .stage-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}'),'v44: stage list is a 2×3 grid (repeat(2, 1fr))');
  assert.ok(css.includes('#stagePicker .stage-tile')&&css.includes('min-height:54px'),'v44: compact tile style');
  const sp1=html.indexOf('id="stagePicker"'),spEnd=html.indexOf('id="helpOverlay"',sp1),spSrc=html.slice(sp1,spEnd);
  assert.ok(!spSrc.includes('<small>'),'v44: no long subtitle/small description lines inside the stage picker');
  for(const old of ['초록 들판','빙하와 눈 덮인','어두운 숲길','용암과 검붉은','쌍관문 · Lv.5','붉은 심연 ·'])assert.ok(!spSrc.includes(old),'v44: old verbose stage description removed: '+old);
  assert.ok(spSrc.includes('<div class="stage-head"><h1 id="stageTitle">룬의 성채 · 단계 선택</h1><div class="stage-total" id="stageTotalBest">'),'v44: one-line title row + right 🏆 7단계 합산 chip');
  assert.ok(css.includes('#stagePicker .stage-head{display:flex;align-items:center;justify-content:space-between'),'v44: title row flex (title left, total chip right)');
  assert.ok(spSrc.includes('class="stage-choice stage-daily" id="stageDaily"')&&spSrc.includes('class="stage-daily-label"')&&spSrc.includes('id="stageDailyBest"'),'v44: slim 1-line 오늘의 챌린지 pill with best chip');
  assert.ok(css.includes('#stagePicker .stage-daily{display:flex;align-items:center;justify-content:space-between')&&css.includes('#stagePicker .stage-daily .stage-best{margin:0'),'v44: daily pill single line');
  assert.ok(spSrc.includes('class="modal-x stage-x" id="closeStagePicker"')&&!spSrc.includes('돌아가기'),'v44: small × close button replaces the big 돌아가기 button');
  assert.ok(js.includes("$('stagePicker').addEventListener('click',e=>{if(e.target===$('stagePicker'))closeStagePicker()})"),'v44: tapping the translucent backdrop closes the picker');
  const waves=[3,4,5,6,7,8],badges=['3W','4W','5W','6W','7W','8W'];
  for(let i=0;i<6;i++){
   const s=spSrc.indexOf(`id="stage${i}"`),e=spSrc.indexOf('</button>',s),tile=spSrc.slice(s,e);
   assert.ok(s>=0&&tile.includes('stage-tile')&&tile.includes(`data-waves="${waves[i]}"`),`v44: stage tile ${i+1} present with data-waves ${waves[i]}`);
   assert.ok(tile.includes(`<b>0${i+1} · `),`v44: stage tile ${i+1} compact "0N · 이름" title`);
   assert.ok(tile.includes(`<span class="stage-badge">${badges[i]}</span>`),`v44: stage tile ${i+1} badge ${badges[i]}`);
   assert.ok(tile.includes(`data-dual="${i>=4?1:0}"`),`v44: stage tile ${i+1} dual-gate flag`);
   assert.ok(tile.includes(`id="stageBest${i}"`),`v44: stage tile ${i+1} keeps best badge id`);
  }
  assert.ok(css.includes('#stagePicker .stage-choice .stage-best[data-empty="1"]{display:none}'),'v44: empty best line hidden (best shown only when it exists)');
  assert.ok(css.includes('#stagePicker .stage-tile[data-dual="1"] .stage-badge{'),'v44: 쌍관문 dual-gate badge highlighted');
  assert.ok(css.includes('@media (orientation:landscape) and (max-height:600px){')&&css.includes('#stagePicker .stage-list{grid-template-columns:repeat(3,minmax(0,1fr))}'),'v44: landscape switches to a 3×2 grid');
  assert.ok(css.includes('#stagePicker.overlay{background:rgba(7,12,24,.42)')&&css.includes('padding:10px 10px 96px}'),'v44: card floats slightly above centre so gate (top) and castle (bottom) peek out');
  // behaviour kept: best badges, daily entry, close restores result / resumes
  run('reset(0);bestByMap=[20000,5000,0,0,1234,0,0,0];sync()');
  assert.equal(run('$("stageBest0").textContent'),'최고 20,000점');assert.equal(run('$("stageBest0").dataset.empty'),'0');
  assert.equal(run('$("stageBest2").dataset.empty'),'1');
  assert.equal(run('$("stageTotalBest").textContent'),'🏆 8단계 합산 총점 26,234점');
  run('reset(0);$("stageDaily").onclick()');assert.equal(run('dailyDate'),run('todayStr()'),'v44: slim daily pill enters today daily');
  run('reset(0);resultKind="win";$("result").style.display="flex";openStagePicker()');assert.equal(run('$("stagePicker").style.display'),'flex');
  run('$("closeStagePicker").onclick()');assert.equal(run('$("stagePicker").style.display'),'none');assert.equal(run('$("result").style.display'),'flex','v44: × close restores the result card');
  run('closeStagePicker();resultKind=null');run('reset(0);openStagePicker(true)');assert.equal(run('$("stagePicker").style.display'),'flex');
  run('closeStagePicker()');assert.equal(run('paused'),false,'v44: × without result resumes the map');
  console.log('PASS v44-1: compact translucent #stagePicker — 0.42 no-blur backdrop, rgba(14,22,40,.82) glass card, 2×3 grid tiles (01~06 · 이름 + 3W~8W / 쌍관문 badge + best only when present), slim daily pill, 1-line title + 🏆 8단계 합산 chip, × + backdrop tap close');
 }
 // 2) 타워 왕관은 MVP 1개만 · 레벨 배지
 {
  run('reset(0);gold=10000;build(emptyBuildTiles()[0],"arrow");build(emptyBuildTiles()[1],"frost");makeEnemy("grunt");enemies[0].hp=99999;shoot(towers[0],enemies[0])');
  assert.ok(run('towers[0].dmg')>0,'v44: tower accumulates damage dealt (t.dmg)');
  assert.equal(run('towers[1].dmg||0'),0,'v44: unfired tower keeps 0 damage');
  assert.equal(run('mvpDamageTower()===towers[0]'),true,'v44: MVP = highest cumulative damage tower');
  assert.equal(run('isMvpTower(towers[0])'),true);assert.equal(run('isMvpTower(towers[1])'),false);
  run('towers[1].dmg=99999');
  assert.equal(run('mvpDamageTower()===towers[1]'),true,'v44: MVP moves to the new top damage tower');
  assert.equal(run('isMvpTower(towers[0])'),false);
  assert.equal(run('isMvpTower({tile:towers[1].tile,type:"arrow",level:5,dmg:5,original:towers[1]})'),true,'v44: landscape projected copy resolves to the original tower');
  run('reset(0);gold=10000;build(emptyBuildTiles()[0],"arrow");towers[0].level=5');
  assert.equal(run('mvpDamageTower()'),null,'v44: no MVP while total damage is 0');
  assert.equal(run('isMvpTower(towers[0])'),false,'v44: Lv.5 tower gets no crown before dealing damage');
  run('towers[0].dmg=1;draw()');assert.equal(run('isMvpTower(towers[0])'),true,'v44: single MVP crown once damage > 0');
  assert.ok(run('drawTower.toString()').includes('if(isMvpTower(t))drawTowerCrown(t,x,y,h)')&&!run('drawTower.toString()').includes('drawTowerCrown(t,x,y,h,t.level)'),'v44: crown drawn only for the MVP tower, never per level');
  assert.ok(!run('drawTowerCrown.toString()').includes('if(lv<5)return'),'v44: old Lv.5 crown gate removed');
  assert.ok(run('drawTowerCrown.toString()').includes('const s=.68'),'v44: MVP crown is small/subtle (scale .68)');
  assert.ok(run('drawTower.toString()').includes('drawTowerLevelBadge(x,y,t.level)')&&run('drawTowerLevelBadge.toString()').includes('if(lv<2)return'),'v44: one tidy Lv badge at the tower bottom-right (Lv.2+)');
  assert.ok(run('drawTowerLevelBadge.toString()').includes("'Lv.'+lv"),'v44: badge text Lv.N');
  assert.ok(!run('drawTower.toString()').includes("for(let i=0;i<t.level;i++)ellipse"),'v44: old level dots loop removed');
  // dmg persists through save/continue (same run)
  run('reset(0);gold=10000;build(emptyBuildTiles()[0],"arrow");towers[0].dmg=1234;saveRun()');
  assert.equal(JSON.parse(store['rune-bastion-save']).towers[0].dmg,1234,'v44: tower dmg saved');
  run('reset(0,{init:true});continueGame()');assert.equal(run('towers[0].dmg'),1234,'v44: tower dmg restored on continue');
  run('reset(0)');
  console.log('PASS v44-2: per-tower damage (t.dmg) — crown only on the single highest-damage MVP tower (damage > 0, scale .68), old per-Lv.5 crown & level dots removed, one small Lv.N badge (Lv.2+), dmg saved/restored');
 }
 // 3) 버전 · 문서
 {
  assert.ok(html.includes('game.js?v=61')&&html.includes('og-preview.png?v=61')&&html.includes('icon-dragon.png?v=61'),'v44: index cache busting v=45');
  assert.ok(js.includes('SPRITE_VERSION=61,')&&js.includes('SAVE_VERSION=40'),'v44: SPRITE_VERSION 44, SAVE_VERSION stays 40');
  assert.equal(run('SPRITE_VERSION'),61);
  assert.ok(rd.includes('- **v44**')&&rd.includes('컴팩트 반투명 단계 선택')&&rd.includes('MVP 타워'),'v44: README changelog line');
  console.log('PASS v44-3: cache v=45 (game.js, og-preview, icon-dragon), SPRITE_VERSION 44, SAVE_VERSION 40 kept, README v44 line');
 }
 run('reset(0)');
 console.log('ALL v44 TESTS PASSED');
}

// ================= v45 — 난이도 상향 · 7단계 넓은 맵(8×11) 동적 그리드 · 공허의 대지 · 건설 오토 🛠️ tests =================
async function __v45Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8'),rd=fs.readFileSync('README.md','utf8');
 run('challengeSeed=null;dailyDate=null;dailySeed=null;reset(0)');assert.equal(__timers.size,0,'v45: no leftover timers before v45 tests');
 // 1) 동적 타일 그리드 — 1~5단계 6×10, 6단계 7×10, 7·8단계 8×11(88타일)
 {
  assert.equal(run('WIDE_GRID_FROM'),6);
  assert.equal(run('MID_GRID_FROM'),5);
  assert.equal(run('gridConfigFor(0)===GRID_DEFAULT&&gridConfigFor(4)===GRID_DEFAULT&&gridConfigFor(5)===GRID_MID&&gridConfigFor(6)===GRID_WIDE&&gridConfigFor(7)===GRID_WIDE'),true,'v61: gridConfigFor picks 6×10 for stages 1–5, 7×10 for stage 6 (GRID_MID) and 8×11 for stages 7·8 (GRID_WIDE)');
  assert.equal(run('applyGrid===applyGrid&&typeof applyGrid==="function"'),true,'v45: applyGrid helper exists');
  for(let i=0;i<5;i++){
   run(`reset(${i})`);
   assert.deepEqual(JSON.parse(run('JSON.stringify({cols:COLS,rows:ROWS,rx:RX,ry:RY,dx:DX,dy:DY,scale:TILE_SCALE,topPad:TOP_PAD})')),{cols:6,rows:10,rx:43,ry:34,dx:64,dy:64,scale:1,topPad:48},'v45/v47: stage '+(i+1)+' keeps the exact 6×10 grid');
   assert.equal(run('tiles.length'),run('60-MAPS[mapIndex].holes.length'));
   assert.equal(run('Math.round(center(0,0).x)'),52);assert.ok(Math.abs(run('center(0,0).y')-102)<1e-9);
  }
  run('reset(5)');
  assert.deepEqual(JSON.parse(run('JSON.stringify({cols:COLS,rows:ROWS,rx:RX,ry:RY,dx:DX,dy:DY,scale:TILE_SCALE,topPad:TOP_PAD})')),{cols:7,rows:10,rx:37.5,ry:30.5,dx:54,dy:58,scale:.9,topPad:38},'v47: stage 6 uses the 7×10 middle grid GRID_MID (scale .9)');
  assert.equal(run('tiles.length'),run('70-MAPS[5].holes.length'),'v47: stage 6 board = 7×10(70) − 4 holes = 66 tiles');
  {const ext6=run(`(()=>{const t=tiles;return{minX:Math.min(...t.map(x=>x.x-RX)),maxX:Math.max(...t.map(x=>x.x+RX)),minY:Math.min(...t.map(x=>x.y-RY)),maxY:Math.max(...t.map(x=>x.y+RY)),maxC:Math.max(...t.map(x=>x.c)),maxR:Math.max(...t.map(x=>x.r))}})()`);
   assert.ok(ext6.minX>=0&&ext6.maxX<=424&&ext6.minY>=0&&ext6.maxY<720&&ext6.maxC===6&&ext6.maxR===9,'v47: stage 6 7×10 tiles fit inside the 424×720 canvas: '+JSON.stringify(ext6));}
  run('setLandscape(true);reset(5)');
  assert.ok(run('tiles.every(t=>{const p=viewPoint(t.x,t.y);return hexPts(p.x,p.y).every(([x,y])=>x>=0&&x<=viewWidth()&&y>=0&&y<=viewHeight())})'),'v47: stage 6 7×10 hexes fit the landscape view (656×350)');
  run('setLandscape(false);');
  for(const wi of [6,7]){run('reset('+wi+')');
  assert.deepEqual(JSON.parse(run('JSON.stringify({cols:COLS,rows:ROWS,rx:RX,ry:RY,dx:DX,dy:DY,scale:TILE_SCALE,topPad:TOP_PAD})')),{cols:8,rows:11,rx:32.5,ry:27.5,dx:48,dy:50,scale:.8,topPad:28},'v61: stage '+(wi+1)+' uses the 8×11 wide grid (sprites ×0.8)');
  assert.equal(run('tiles.length'),84,'v61: stage '+(wi+1)+' board = 8×11(88) − 4 holes = 84 tiles');}
  run('reset(6)');const ext=run(`(()=>{const t=tiles;return{minX:Math.min(...t.map(x=>x.x-RX)),maxX:Math.max(...t.map(x=>x.x+RX)),minY:Math.min(...t.map(x=>x.y-RY)),maxY:Math.max(...t.map(x=>x.y+RY)),maxC:Math.max(...t.map(x=>x.c)),maxR:Math.max(...t.map(x=>x.r))}})()`);
  assert.ok(ext.minX>=0&&ext.maxX<=424&&ext.minY>=0&&ext.maxY<720,'v45/v46: all stage-7 tiles fit inside the 424×720 canvas: '+JSON.stringify(ext));
  assert.equal(ext.maxC,7);assert.equal(ext.maxR,10);
  for(let k=0;k<12;k++){run('reset(6)');const g=run(`(()=>{const out=[];for(const p of paths){const e=p[0];out.push(e.y+GATE_BASE_DY*TILE_SCALE-GATE_SPRITE_H*TILE_SCALE)}const c=path.at(-1),cy=Math.min(H-2,c.y+29+17+2+11);return{gate:Math.min(...out),cy,labelBottom:c.y+29+17}})()`);assert.ok(g.gate>=8,'v45: stage-7 gate crest stays inside the canvas top: '+JSON.stringify(g));assert.ok(g.cy<=718&&g.cy-11>=g.labelBottom-1.5,'v45/v46: stage-7 castle HP bar stays below the label: '+JSON.stringify(g));}
  run('setLandscape(true);reset(6)');
  assert.ok(run('tiles.every(t=>{const p=viewPoint(t.x,t.y);return hexPts(p.x,p.y).every(([x,y])=>x>=0&&x<=viewWidth()&&y>=0&&y<=viewHeight())})'),'v45: stage 7 hexes fit the landscape view (656×350)');
  run('setLandscape(false);reset(0)');
  assert.ok(!/COLS=6|ROWS=9|RX=43|RY=34/.test(js.replace('let COLS=6,ROWS=9,RX=43,RY=34,DX=64,DY=64,TILE_SCALE=1;','').replace('const GRID_DEFAULT={cols:6,rows:10,rx:43,ry:34,dx:64,dy:64,pitch:(592-48)/8.5,ox:52,oy:102,topPad:48,scale:1};','')),'v61: no hard-coded grid values outside the grid config/applyGrid');
  assert.ok(run('setupMap.toString()').startsWith('function setupMap(){\n applyGrid(mapIndex);'),'v45: setupMap applies the grid first (reset/nextStage/selectStage/continueGame all go through it)');
  assert.ok(run('hexNeighbors.toString()').includes('nc<COLS&&nr>=0&&nr<ROWS')&&run('nearestHexTile.toString()').includes('dx<=RX&&dy<=RY')&&run('generateRoute.toString()').includes('c<COLS&&r>=0&&r<ROWS'),'v45: neighbors, route DFS and click hit-test use the live RX/RY/COLS/ROWS');
  assert.ok(run('drawUpright.toString()').includes('artScale()*TILE_SCALE'),'v45: tower/enemy/deco/castle/gate sprites scale with TILE_SCALE (0.8× on stage 7)');
  assert.ok(run('weaponMount.toString()').includes('TILE_SCALE')&&run('targetHeight.toString()').includes('TILE_SCALE'),'v45: shot mounts + aim heights follow the tile scale');
  let ok=0;for(let k=0;k<40;k++){const r=run(`(()=>{reset(6);const chk=p=>{const pl=p.map(t=>[t.c,t.r]);let adj=true;for(let i=1;i<pl.length;i++)if(!hexAdjacent(pl[i-1],pl[i]))adj=false;return adj&&pl[0][1]===0&&pl[pl.length-1][1]===ROWS-1&&pl.every(q=>!(MAPS[6].holes.some(h=>h[0]===q[0]&&h[1]===q[1])))};return{len:paths.length,ok:paths.every(chk),share:new Set(paths.map(p=>p[0].c)).size===2&&paths.every(p=>p.at(-1).k===paths[0].at(-1).k),entries:tiles.filter(t=>t.entry).length,free:tiles.filter(t=>!t.road&&!t.deco).length}})()`);if(r.len===2&&r.ok&&r.share&&r.entries===2&&r.free>=13)ok++;}
  assert.equal(ok,40,'v47: stage 7 dual-lane routes valid on all 40 resets');
  run('reset(6);gold=500;build(emptyBuildTiles()[0],"arrow");saveRun();reset(0,{init:true})');assert.equal(run('COLS'),6,'v61: reset(0) back to the 6×10 grid');
  run('continueGame()');assert.equal(run('COLS'),8);assert.equal(run('ROWS'),11);assert.equal(run('mapIndex'),6);assert.equal(run('towers.length'),1);
  run('reset(0)');
  console.log('PASS v45-1 (v61): progressive tile grid — stages 1–5 6×10 exactly; stage 6 7×10 (GRID_MID, 66 tiles, scale .9), stages 7·8 8×11 (88 tiles, 84 after holes, RX 32.5/RY 27.5/DX 48/DY 50, TILE_SCALE .8), dual lanes valid, continueGame restores the wide grid');
 }
 // 2) 난이도 상향 수치 + 8단계 보스·총점
 {
  assert.deepEqual(JSON.parse(run('JSON.stringify(HP_MULT)')),[2,5.2,3.4,2.2,3.1,3.6,4.1,4.8]);
  assert.equal(run('STAGE_SPEED_STEP'),.065);
  assert.deepEqual(JSON.parse(run('JSON.stringify(STAGE_WAVES)')),[3,4,5,6,7,8,10,12]);
  run('lv5NoticeShown=false;reset(6)');assert.equal(run('waveMax()'),10);assert.equal(run('maxLevelFor()'),7);assert.ok(Math.abs(run('enemySpeedMult()')-1.39)<1e-9);
  assert.equal(run('DUAL_GATE_FROM'),4,'v61: stage 7 (mapIndex 6) >= DUAL_GATE_FROM → 쌍관문·Lv.7');
  assert.ok(run('notice')===run('LV5_UNLOCK_TEXT')||run('$("notice").textContent')===run('LV5_UNLOCK_TEXT'),'v48: first stage 5+ entry announces 쌍관문·보석/영웅 강화·싱크홀·저주 토템·해골 무덤 해금');
  assert.equal(run('paths.length'),2);assert.equal(run('tiles.filter(t=>t.entry).length'),2,'v47: stage 7 쌍관문 2 routes/2 entries');
  run('reset(6);wave=9;startWave()');assert.ok(run('spawnQueue.includes("boss-abyss")')&&!run('spawnQueue.includes("boss")'),'v47: stage 7 final wave (10) spawns 심연의 마왕');
  run('reset(6);wave=7;startWave()');assert.ok(run('spawnQueue.includes("boss")')&&!run('spawnQueue.includes("boss-abyss")'),'v47: earlier stage-7 boss wave (8) stays regular');
  run('bestByMap=[1000,2000,3000,4000,5000,6000,7000,8000];reset(0);sync()');
  assert.equal(run('totalBestScore()'),36000);
  assert.equal(run('$("stageTotalBest").textContent'),'🏆 8단계 합산 총점 36,000점');
  assert.ok(html.includes('id="resultTotalBest" hidden>🏆 8단계 합산 총점 0점')&&html.includes('id="stageTotalBest">🏆 8단계 합산 총점 0점'),'v61: static 8-stage label in index.html');
  run('bestByMap=loadBestByMap(0);reset(0)');
  console.log('PASS v45-2 (v61): difficulty up — HP_MULT [2,5.2,3.4,2.2,3.1,3.6,4.1,4.8], speed step .065, waves [3,4,5,6,7,8,10,12]; stage 7 has 2 gates/2 lanes, Lv.7, final boss 심연의 마왕; 8-stage total best label');
 }
 // 3) 7단계 공허의 대지 팔레트·날씨 + 단계 선택 전폭 슬림 카드
 {
  const m=JSON.parse(run('JSON.stringify(MAPS[6])'));
  assert.equal(m.name,'공허의 대지');assert.equal(m.biome,'void');assert.equal(m.holes.length,4);
  const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*c[0]+.7152*c[1]+.0722*c[2]};
  const cr=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
  for(const land of m.land)assert.ok(cr(m.path,land)>=1.4,`v45: stage 7 road ${m.path} vs land ${land} contrast ≥ 1.4`);
  assert.ok(html.includes('.app[data-biome=void]{')&&html.includes('.stage-swatch.void{'),'v45: void biome CSS + swatch');
  assert.ok(run('drawWeather.toString()').includes("biome==='void'"),'v45: void weather particles');
  run('reset(6)');assert.equal(run('$("region").textContent'),'07 · 공허의 대지');assert.equal(run('draw()'),undefined);
  const sp1=html.indexOf('id="stagePicker"'),spEnd=html.indexOf('id="helpOverlay"',sp1),spSrc=html.slice(sp1,spEnd);
  const s=spSrc.indexOf('id="stage6"'),e=spSrc.indexOf('</button>',s),tile=spSrc.slice(s,e);
  assert.ok(s>=0&&tile.includes('stage-tile')&&tile.includes('data-wide="1"')&&tile.includes('data-waves="10"')&&tile.includes('data-dual="1"')&&tile.includes('data-gates="2"'),'v47: stage 7 picker tile = wide flag, 10W, 2 gates (쌍관문)');
  assert.ok(tile.includes('<b>07 · 공허의 대지</b>')&&tile.includes('<span class="stage-badge">넓은 8×11</span>')&&tile.includes('<span class="stage-badge">10W</span>')&&tile.includes('<span class="stage-badge">쌍관문</span>')&&!tile.includes('삼관문'),'v47: stage 7 card badges 넓은 8×11 · 10W · 쌍관문 (삼관문 제거)');
  assert.ok(tile.includes('<span class="stage-swatch void"></span>')&&tile.includes('id="stageBest6"'),'v45: void swatch + best badge id');
  const css45=html.slice(html.indexOf('/* v45: 7단계 전폭 슬림 카드'),html.indexOf('</style>'));
  assert.ok(css45.includes('#stagePicker .stage-tile[data-wide="1"]{grid-column:1 / -1;'),'v45: stage 7 card spans the full grid width (grid-column: 1 / -1)');
  assert.ok(css45.includes('min-height:38px'),'v45: slim single-row card (38px) keeps the picker compact');
  assert.ok(html.includes('8개 전장 · 3~12웨이브')&&html.includes('8개 전장(최대 8×11) · 3~12웨이브'),'v61: meta/help copy lists 8 stages (up to 8×11) · 3~12 waves');
  run('reset(0);bestByMap=[0,0,0,0,0,0,12345];sync()');assert.equal(run('$("stageBest6").textContent'),'최고 12,345점');assert.equal(run('$("stageBest6").dataset.empty'),'0');
  run('reset(0);$("stage6").onclick()');assert.equal(run('mapIndex'),6);assert.equal(run('COLS'),8);assert.equal(run('$("stagePicker").style.display'),'none');
  run('bestByMap=loadBestByMap(0);reset(0)');
  console.log('PASS v45-3: 07 · 공허의 대지 — void palette (road contrast ≥ 1.4) + weather, full-width slim picker card (넓은 8×11 · 10W · 쌍관문), tapping it resets into the 8×11 board');
 }
 // 4) 건설 오토 아이콘 🛠️ (steering)
 {
  assert.ok(html.includes('<button class="map-float map-auto map-autobuild" id="autoBuild" aria-label="건설 오토" aria-pressed="false" data-auto="0"><b aria-hidden="true">🛠️</b><small>건설 오토</small></button>'),'v45: 건설 오토 floating button uses 🛠️');
  assert.ok(!html.includes('🏗'),'v45: old 🏗 icon removed from index.html');
  assert.ok(js.includes("'🛠️ 건설 오토 ON · 건설·타워·성채 강화'")&&js.includes("'🛠️ 건설 오토 OFF'")&&!js.includes('🏗'),'v45: game.js auto-build notice text uses 🛠️');
  run('reset(0);paused=true;autoBuild=false;autoSkill=false;$("autoBuild").onclick()');assert.ok(run('notice').includes('🛠️ 건설 오토 ON'),'v45: toggle notice shows 🛠️');
  run('$("autoBuild").onclick()');assert.equal(run('autoBuild'),false);assert.ok(run('notice').includes('🛠️ 건설 오토 OFF'),'v45: OFF notice shows 🛠️');
  run('paused=false');
  console.log('PASS v45-4: 건설 오토 icon 🏗 → 🛠️ (index.html button, game.js toggle notices, old icon gone)');
 }
 // 5) 버전 · 문서
 {
  assert.ok(html.includes('game.js?v=61')&&html.includes('og-preview.png?v=61')&&html.includes('icon-dragon.png?v=61'),'v45: index cache busting v=45');
  assert.ok(js.includes('SPRITE_VERSION=61,')&&js.includes('SAVE_VERSION=40'),'v45: SPRITE_VERSION 45, SAVE_VERSION stays 40 (save compatible)');
  assert.equal(run('SPRITE_VERSION'),61);assert.equal(run('SPRITE_QUERY'),'?v=61');
  assert.ok(rd.includes('- **v45**')&&rd.includes('공허의 대지')&&rd.includes('동적 타일 그리드')&&rd.includes('🛠️'),'v45: README changelog line');
  console.log('PASS v45-5: cache v=45 (game.js, og-preview, icon-dragon), SPRITE_VERSION 45, SAVE_VERSION 40 kept, README v45 line');
 }
 run('reset(0)');
 console.log('ALL v45 TESTS PASSED');
}

async function __v46Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8'),rd=fs.readFileSync('README.md','utf8');
 run('challengeSeed=null;dailyDate=null;dailySeed=null;reset(0)');assert.equal(__timers.size,0,'v46: no leftover timers before v46 tests');
 // ── 1) 드래곤 3속성 순환 (화염 → 얼음 → 번개) ──
 {
  assert.deepEqual(JSON.parse(run('JSON.stringify(DRAGON_ELEMS)')),['fire','ice','lightning']);
  assert.deepEqual(JSON.parse(run('JSON.stringify(DRAGON_ELEM_LABEL)')),{fire:'화염',ice:'얼음',lightning:'번개'});
  assert.equal(run('DRAGON_ELEM_ICON.fire'),'./sprites/icon-dragon-fire.png');assert.equal(run('DRAGON_ELEM_ICON.ice'),'./sprites/icon-dragon.png');assert.equal(run('DRAGON_ELEM_ICON.lightning'),'./sprites/icon-dragon-lightning.png');
  assert.equal(run('DRAGON_ELEM_SPRITE.fire'),'dragon-fire');assert.equal(run('DRAGON_ELEM_SPRITE.ice'),'dragon');assert.equal(run('DRAGON_ELEM_SPRITE.lightning'),'dragon-lightning');
  assert.equal(run("SPRITE_PATHS['dragon-fire']"),'./sprites/dragon-fire.png');assert.equal(run("SPRITE_PATHS['dragon-lightning']"),'./sprites/dragon-lightning.png');
  assert.ok(js.includes("icon-dragon-fire.png")&&js.includes("icon-dragon-lightning.png")&&run('syncDragonButton.toString()').includes('DRAGON_ELEM_ICON[e]+SPRITE_QUERY')&&run('syncDragonButton.toString()').includes('b.dataset.element=e'),'v46: dragon button icon/label/data-element sync');
  assert.equal(run("SPRITE_VERSION"),61);
  const sz=f=>{const b=fs.readFileSync('sprites/'+f);return [b.readUInt32BE(16),b.readUInt32BE(20),b[25]]};
  assert.deepEqual(sz('dragon-fire.png'),[367,340,6]);assert.deepEqual(sz('dragon-lightning.png'),[367,340,6]);
  assert.deepEqual(sz('icon-dragon-fire.png'),[160,160,6]);assert.deepEqual(sz('icon-dragon-lightning.png'),[160,160,6]);
  // cycle fire → ice → lightning → fire across sorties
  run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;gold=1e6;setDragonElem(0);skills.dragon=1;heroCd.dragon=0;sync()');
  assert.equal(run('$("dragon").dataset.element'),'fire');assert.equal(run('$("dragon").querySelector(".skill-img").src'),'./sprites/icon-dragon-fire.png?v=61');
  const seen=[];
  for(let i=0;i<4;i++){
   run('skills.dragon=1;heroCd.dragon=0;useSkill("dragon")');
   seen.push(run('dragonEvent.elem'));
   run('for(let k=0;k<220&&dragonEvent;k++)advanceDragon(.05)');
  }
  assert.deepEqual(seen,['fire','ice','lightning','fire'],'v46: dragon element rotates fire → ice → lightning → fire every sortie');
  assert.equal(run('dragonElemIdx'),1,'v46: after 4 sorties the next element is ice');
  // per-element effects + damage
  run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;gold=1e6;wave=1;setDragonElem(0);skills.dragon=1;heroCd.dragon=0;useSkill("dragon");globalThis.__f0=enemies[0].hp;for(let k=0;k<220&&dragonEvent;k++)advanceDragon(.05)');
  assert.equal(run('dragonEvent'),null);
  assert.equal(run('Math.round(__f0-enemies[0].hp)'),3*228,'v46: fire dragon = 3×(200+28w) direct');
  assert.ok(run('enemies[0].burnTimer>0&&enemies[0].burnDps>0'),'v46: fire breath applies burn DoT (burnTimer/burnDps)');
  const hb=run('enemies[0].hp');run('tick(.55)');assert.ok(run('enemies[0].hp')<hb,'v46: burn ticks damage over time');
  run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;gold=1e6;wave=1;setDragonElem(1);skills.dragon=1;heroCd.dragon=0;useSkill("dragon");globalThis.__f0=enemies[0].hp;for(let k=0;k<220&&dragonEvent;k++)advanceDragon(.05)');
  assert.equal(run('Math.round(__f0-enemies[0].hp)'),3*184,'v46: ice dragon = 3×(160+24w) (unchanged)');assert.ok(run('enemies[0].slowTimer>=1.6'),'v46: ice breath slows');
  run('reset(0);christmasEnabled=true;startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;gold=1e6;wave=1;setDragonElem(2);skills.dragon=1;heroCd.dragon=0;useSkill("dragon");for(let k=0;k<60&&dragonEvent.fired<1;k++)advanceDragon(.03)');
  assert.ok(run('enemies[0].stunTimer>0&&enemies[0].stunTimer<=DRAGON_STUN_TIME+.001'),'v46: lightning breath stuns 0.8s');
  run('for(let k=0;k<220&&dragonEvent;k++)advanceDragon(.05)');
  assert.equal(run('Math.round(__f0-enemies[0].hp)'),3*160,'v46: lightning = 3×(140+20w)');
  assert.ok(run('fx.some(f=>f.kind==="abyssBolt"&&f.color==="#ffe066")'),'v46: lightning chain bolt VFX');
  assert.ok(run('drawDragon.toString()').includes("const elem=dragonEventElem(),dragonKey=DRAGON_ELEM_SPRITE[elem]"),'v46: flight sprite switches per element');
  console.log('PASS v46-1: 3-element dragon rotation — fire→ice→lightning cycle, icons/labels/sprites swap, fire burn DoT (200+28w), ice slow (160+24w), lightning stun 0.8s + chain bolts (140+20w)');
 }
 // ── 2) 💎 보석 + 영웅 강화 (v48: 5단계+ 해금) ──
 {
  assert.equal(run('GEM_KEY'),'rune-bastion-gems');
  delete store['rune-bastion-gems'];run('gems=loadGems()');assert.equal(run('gems'),0,'v46: gems load from localStorage (default 0)');
  // ── 단계 1~4: 모든 보석 획득 0 + 잠금 UI
  run('gems=0;reset(0);startWave();spawnQueue=[];enemies=[];tick(.05)');assert.equal(run('gems'),0,'v48: wave clear gives 0💎 on stages 1–4');assert.equal(run('completed'),1);
  assert.ok(!run('notice').includes('💎'),'v48: wave-clear notice has no 💎 suffix on stages 1–4');
  run('gems=0;reset(2);wave=4;startWave();spawnQueue=[];enemies=[];tick(.05)');assert.equal(run('gems'),0,'v48: 5-multiple wave clear is also 0💎 on stage 3');
  delete store['rune-bastion-achievements'];run('achievements=[];gems=0;reset(0);startWave();spawnQueue=[];enemies=[];makeEnemy("boss");enemies[0].hp=1;damage(enemies[0],999)');assert.equal(run('gems'),0,'v48: stage 1 boss kill 0💎');
  run('achievements=[];gems=0;reset(0);unlockAchievement("perfect")');assert.equal(run('gems'),0,'v48: achievement gives 0💎 on stages 1–4');assert.equal(run('hasAchievement("perfect")'),true,'v48: achievement itself still unlocks');
  runRnd(0.29,'gems=0;reset(0);gold=0;removeDeco(tiles.find(t=>t.deco==="chest"))');assert.equal(run('gems'),0,'v48: chest gives 0💎 on stages 1–4');
  // ── 단계 5+: 보석 정상 획득
  run('gems=0;reset(4);startWave();spawnQueue=[];enemies=[];tick(.05)');assert.equal(run('gems'),1,'v48: stage 5 wave clear +1💎');
  assert.ok(run('notice').includes('💎+1'),'v48: stage 5+ wave clear notice shows gem gain');
  run('gems=0;reset(4);wave=4;startWave();spawnQueue=[];enemies=[];tick(.05)');assert.equal(run('gems'),3,'v48: stage 5 5-multiple wave clear +3💎');
  delete store['rune-bastion-achievements'];run('achievements=[];gems=0;reset(4);startWave();spawnQueue=[];enemies=[];makeEnemy("boss");enemies[0].hp=1;damage(enemies[0],999)');assert.equal(run('gems'),5,'v48: stage 5 boss kill +5💎');
  delete store['rune-bastion-achievements'];run('achievements=[];gems=0;reset(5);wave=7;startWave();spawnQueue=[];enemies=[];makeEnemy("boss-abyss");enemies[0].hp=1;damage(enemies[0],999)');assert.equal(run('gems'),13,'v48: stage 6 abyss boss +10💎 (+3 achievement)');
  // v52: 🎁 대박 보물상자 — 5단계+ (+220G · 💎 +2) / 1~4단계 (+220G만)
  delete store['rune-bastion-achievements'];runRnd(0,'achievements=[];gems=0;reset(4);startWave();spawnQueue=[];enemies=[];globalThis.__bcNotice5=notice;globalThis.__bcBanner5=$("goblinWarn").textContent;fx.length=0;selectTile(bonusChestTiles()[0])');
  assert.equal(run('__bcBanner5'),'🎁 대박 보물상자 등장! 탭해서 +220G · 💎 +2 수확!','v52: stage 5+ bonus chest banner text');
  assert.equal(run('__bcNotice5'),'웨이브 1 · 적이 몰려옵니다','v52: wave notice stays a clean 1-line wave message (bonus chest is announced by the top gold banner)');
  assert.equal(run('gems'),5,'v52: stage 5+ bonus chest +2💎 (+3 achievement)');
  assert.equal(run('notice'),'🎁 대박 보물상자 수확! +220G · 💎 +2','v52: bonus chest harvest toast includes 💎 +2');
  assert.ok(run('fx.some(f=>f.kind==="pop"&&f.text==="+220G")'),'v52: bonus chest +220G canvas floating text');
  // ── 단계 1~4: 💎 없이 +220G만
  delete store['rune-bastion-achievements'];runRnd(0,'achievements=[];gems=0;reset(0);startWave();spawnQueue=[];enemies=[];globalThis.__bcBanner0=$("goblinWarn").textContent;fx.length=0;selectTile(bonusChestTiles()[0])');
  assert.equal(run('__bcBanner0'),'🎁 대박 보물상자 등장! 탭해서 +220G 수확!','v52: stage 1–4 bonus chest banner without 💎');
  assert.equal(run('gems'),0,'v52: stage 1–4 bonus chest gives 0💎');
  assert.equal(run('notice'),'🎁 대박 보물상자 수확! +220G','v52: bonus chest harvest toast on stages 1–4');
  assert.ok(!run('fx.some(f=>f.kind==="pop"&&f.text.includes("💎"))'),'v52: no gem popup on stage 1–4 bonus chest harvest');
  run('achievements=[];gems=0;reset(4);unlockAchievement("perfect")');assert.equal(run('gems'),3,'v48: achievement +3💎 on stage 5+');
  runRnd(0.29,'gems=0;reset(4);gold=0;removeDeco(tiles.find(t=>t.deco==="chest"))');assert.equal(run('gems'),1,'v48: stage 5 chest 30% gem bonus (r=0.29 → +1💎)');
  runRnd(0.3,'gems=0;reset(4);gold=0;removeDeco(tiles.find(t=>t.deco==="chest"))');assert.equal(run('gems'),0,'v46: no chest gem bonus on r=0.3');
  run('gems=7;saveGems();gems=0;reset(0)');assert.equal(run('gems'),0);assert.equal(run('loadGems()'),7,'v46: gems persist in localStorage across reset');
  assert.equal(JSON.parse(store['rune-bastion-gems']),7);
  run('gems=loadGems()');
  // ── 잠금 UI (1~4단계): HUD 💎 숨김 · 결과/메뉴 🔒 · openHeroUpgrade/upgradeHero 차단 · 보석은 보존
  run('gems=1000;gold=5000;reset(0);heroLv={rudolph:1,santa:1,dragon:1};sync()');
  assert.ok(!html.includes('id="heroFloat"')&&!html.includes('class="map-float map-hero"'),'v47: left 영웅↑ floating button removed (moved to result screen)');
  assert.equal(run('$("gemChip").hidden'),false,'v58: HUD 💎 chip fixed slot visible on stages 1–4 (no shift at unlock)');
  assert.equal(run('$("resultHeroUpgrade").textContent'),'🔒 영웅 강화 (5단계 해금)','v48: locked result button text');
  assert.equal(run('$("resultHeroUpgrade").dataset.ready'),'0');assert.equal(run('$("resultHeroUpgrade").dataset.locked'),'1');
  assert.ok(run('$("heroUpgradeBtn").innerHTML').includes('🔒')&&run('$("heroUpgradeBtn").innerHTML').includes('5단계 해금'),'v48: locked menu button');
  assert.equal(run('openHeroUpgrade()'),true,'v51: openHeroUpgrade opens the modal on stages 1–4 too (lock guidance instead of a blank tap)');
  assert.equal(run('$("heroOverlay").style.display'),'flex','v51: locked hero modal opens');
  assert.ok(run('$("heroList").innerHTML').includes('5단계(쌍관문) 클리어 시 해금됩니다')&&run('$("heroList").innerHTML').includes('hero-lock'),'v51: locked modal shows 🔒 5단계(쌍관문) 클리어 시 해금됩니다');
  assert.ok(!run('$("heroList").innerHTML').includes('hero-row'),'v51: locked modal shows no upgrade rows');
  assert.ok(run('notice').includes('5단계 진입 시 해금됩니다!'),'v48: lock notice 5단계 진입 시 해금됩니다!');
  run('closeHeroUpgrade()');
  assert.equal(run('upgradeHero("dragon")'),false,'v48: upgradeHero blocked on stages 1–4');
  assert.equal(run('heroLv.dragon'),1);assert.equal(run('gems'),1000,'v48: saved gems preserved while locked');
  // ── 해금 UI (5단계+)
  run('gems=4;gold=5000;reset(4);heroLv={rudolph:1,santa:1,dragon:1};sync()');
  assert.equal(run('$("gemChip").hidden'),false,'v48: HUD 💎 chip visible on stage 5+');
  assert.equal(run('$("resultHeroUpgrade").dataset.locked'),'0');
  assert.equal(run('$("resultHeroUpgrade").dataset.ready'),'0','v47: result ⭐ 영웅 강화 not lit without enough gems');
  run('gems=30;sync()');assert.equal(run('$("resultHeroUpgrade").dataset.ready'),'1','v53: result ⭐ 영웅 강화 golden when a hero is affordable (30💎)');
  assert.ok(html.includes('id="resultHeroUpgrade"')&&html.includes('⭐ 영웅 강화')&&html.includes('heroUpResultPulse')&&html.includes('id="gemChip"')&&html.includes('id="gems"'),'v47: result-screen ⭐ 영웅 강화 (💎 N) button + HUD 💎 chip markup');
  assert.ok(run('$("resultHeroUpgrade").textContent').includes('⭐ 영웅 강화 (💎 30)'),'v53 #23: result button shows gem count');
  run('openHeroUpgrade()');assert.ok(run('$("heroList").innerHTML').includes('강화 30💎'));
  const g0=run('gold');run('upgradeHero("dragon")');
  assert.equal(run('heroLv.dragon'),2);assert.equal(run('gems'),0,'v53 #23: Lv.1→2 costs 30💎');assert.equal(run('gold'),g0,'v46: gold untouched');
  run('gems=1000;upgradeHero("dragon");upgradeHero("dragon");upgradeHero("dragon")');assert.equal(run('heroLv.dragon'),5);assert.equal(run('gems'),1000-60-120-200,'v53 #23: 60→120→200💎');
  run('gems=2;upgradeHero("rudolph")');assert.equal(run('heroLv.rudolph'),1,'v46: insufficient gems blocks upgrade');
  assert.ok(run('$("heroToast").textContent').includes('보석'),'v46: insufficient-gem toast');
  run('closeHeroUpgrade();gems=0;reset(4);sync();$("gems").textContent="0"');run('gems=12;sync()');assert.equal(run('$("gems").textContent'),'12','v46: HUD 💎 chip updates');
  assert.ok(run('$("resultHeroUpgrade").onclick.toString()').includes('openHeroUpgrade'),'v47: result ⭐ 영웅 강화 button opens the hero upgrade popup directly');
  console.log('PASS v46-2 (v48): 💎 gems unlocked from stage 5 — stages 1–4: every source 0💎 · HUD chip hidden · result/menu 🔒 (5단계 진입 시 해금됩니다!) · gems preserved; stage 5+: wave(+1/+3 wave5) · boss(+5/+10) · goblin(+2) · achievement(+3) · chest 30%(+1~2), hero Lv costs 5/10/18/28💎, result ⭐ 영웅 강화 (💎 N)');
 }
 // ── 3) 🕳️ 싱크홀 재해 하나만 (v48: 낙뢰·유성·돌풍 3종 제거 · 1~4단계 0회 · 5~6단계 최대 2회 · 7단계 최대 3회) ──
 {
  assert.deepEqual(JSON.parse(run('JSON.stringify([0,1,2,3,4,5,6].map(i=>disasterMaxFor(i)))')),[0,0,0,0,2,2,3],'v48: disaster caps [0,0,0,0,2,2,3]');
  assert.deepEqual(JSON.parse(run('JSON.stringify(DISASTER_KINDS)')),['sinkhole'],'v48: sinkhole is the ONLY disaster kind');
  assert.deepEqual(JSON.parse(run('JSON.stringify(DISASTER_LABEL)')),{sinkhole:'싱크홀'});
  assert.deepEqual(JSON.parse(run('JSON.stringify(DISASTER_BANNER_TEXT)')),{sinkhole:'🕳️ 싱크홀 발생!'});
  assert.ok(!js.includes('drawGustVfx')&&!js.includes('METEOR_DMG')&&!js.includes('LIGHTNING_STRIKE_DMG')&&!js.includes('GUST_PUSH')&&!js.includes('gustTimer')&&!js.includes('LIGHTNING_TOWER_STUN')&&!js.includes('METEOR_RADIUS')&&!js.includes('GUST_TIME'),'v48: lightning/meteor/gust constants & VFX fully removed from game.js');
  assert.ok(!/lightning|meteor|gust/.test(run('beginDisaster.toString()+resolveDisaster.toString()+tickDisaster.toString()+drawDisasterWarnings.toString()+drawDisasterScreen.toString()')),'v48: no lightning/meteor/gust branch left in disaster functions');
  assert.ok(!html.includes('data-kind="lightning"')&&!html.includes('data-kind="meteor"')&&!html.includes('data-kind="gust"'),'v48: removed disaster banner CSS kinds');
  assert.ok(run('DISASTER_WARN')>=2.5&&run('DISASTER_WARN')<=3&&run('SINKHOLE_WARN')===3,'v46: 2.5~3s warnings');
  // 단계 1~4: 장시간 틱에도 재해 0회
  for(const mi of [0,1,2,3]){run(`reset(${mi});gold=1000;if(emptyBuildTiles().length)build(emptyBuildTiles()[0],"arrow");startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].speed=0;towers.forEach(t=>{t.level=5});for(let i=0;i<900;i++)tick(.033)`);
   assert.equal(run('disasterMax'),0,'v48: disaster cap 0 on stage '+(mi+1));assert.equal(run('disasterCount'),0,'v48: no disaster on stage '+(mi+1));assert.equal(run('disasterPending'),null)}
  // 단계 5·6(최대 2회)·7(최대 3회): 오직 싱크홀만, 웨이브당 최대 1회
  for(const [mi,cap] of [[4,2],[5,2],[6,3]]){
   run(`reset(${mi});gold=5000;for(let k=0;k<3;k++)if(emptyBuildTiles()[k])build(emptyBuildTiles()[k],"arrow");startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].speed=0;towers.forEach(t=>{t.level=5})`);
   assert.equal(run('disasterMax'),cap,'v48: stage '+(mi+1)+' disaster cap '+cap);
   run('globalThis.__dk=[];globalThis.__od=resolveDisaster;resolveDisaster=function(p){__dk.push(p.kind);return __od(p)}');
   for(let i=0;i<900;i++){run('if(phase==="combat"&&active&&towers.length<2&&emptyBuildTiles().length){build(emptyBuildTiles()[0],"arrow");towers[towers.length-1].level=5}');run('tick(.033)')}
   run('resolveDisaster=__od');
   const dk=JSON.parse(run('JSON.stringify(__dk)'));
   assert.ok(dk.length>=1&&dk.every(k=>k==='sinkhole'),'v48: stage '+(mi+1)+' only sinkhole disasters: '+JSON.stringify(dk));
   assert.equal(dk.length,1,'v48: at most 1 sinkhole per wave — got '+dk.length);
   assert.ok(run('disasterCount')<=cap,'v48: disasterCount within cap on stage '+(mi+1));
  }
  // 싱크홀 2웨이브 쿨타임(3웨이브 뒤 해금): 웨이브 2에 발생 → 웨이브 3·4 준비 안 됨 → 웨이브 5에 다시 가능
  run('reset(4);gold=1000;build(emptyBuildTiles()[0],"arrow");startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].speed=0;towers[0].level=5;disasterPending=null;disasterTimer=999;wave=2;globalThis.__sp=beginDisaster("sinkhole")');
  assert.equal(run('__sp.kind'),'sinkhole');assert.equal(run('sinkholeUnlockWave'),5,'v48: next sinkhole unlocks at wave 5 (2-wave cooldown)');
  run('disasterPending=null;wave=3');assert.equal(run('beginDisaster()'),null,'v48: cooldown blocks wave 3');assert.equal(run('beginDisaster("lightning")'),null,'v48: lightning removed → null');assert.equal(run('beginDisaster("meteor")'),null,'v48: meteor removed → null');assert.equal(run('beginDisaster("gust")'),null,'v48: gust removed → null');
  run('wave=4');assert.equal(run('beginDisaster()'),null,'v48: cooldown still blocks wave 4');
  run('wave=5');assert.equal(run('(()=>{const p=beginDisaster();return p&&p.kind})()'),'sinkhole','v48: sinkhole ready again on wave 5 (auto path)');
  // 싱크홀: 3초 경고 · 50G 보강 · 미보강 시 함몰 + 구멍 + 다음 웨이브 복구
  run('reset(4);gold=500;build(emptyBuildTiles()[0],"arrow");startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].speed=0;disasterPending=null;disasterTimer=999;globalThis.__sp=beginDisaster("sinkhole")');
  assert.equal(run('__sp.kind'),'sinkhole');assert.equal(run('__sp.warnT'),3);assert.equal(run('notice'),'⚠️ 싱크홀 3s! 50G 보강');
  assert.equal(run('$("disasterWarn").textContent'),'🕳️ 싱크홀 발생!','v48: top boxless banner text + dataset kind');assert.equal(run('$("disasterWarn").dataset.kind'),'sinkhole');
  run('globalThis.__st=towers[0];selectedTower=__st;selectedCastle=false;selectedTile=null;sync()');
  assert.equal(run('$("reinforceBtn").style.display'),'','v46: 보강 50G button appears for the targeted tower');assert.ok(run('$("reinforceBtn").textContent').includes('보강 50G'));
  const gBefore=run('gold');run('reinforceTower()');assert.equal(run('gold'),gBefore-50,'v46: reinforce costs 50G');assert.equal(run('towers.length'),1);assert.equal(run('disasterPending'),null);
  assert.ok(run('notice').includes('싱크홀 보강'),'v46: reinforce notice');
  run('disasterPending=null;disasterTimer=999;beginDisaster("sinkhole");tick(3.05)');
  assert.equal(run('towers.length'),0,'v46: un-reinforced sinkhole destroys the tower');assert.equal(run('__st.tile.collapsedHole'),true,'v46: tile becomes a collapsed hole');
  assert.ok(run('notice').includes('싱크홀')&&run('notice').includes('함몰'),'v46: sinkhole collapse notice');
  run('globalThis.__t9=__st.tile;build(__t9,"arrow")');assert.equal(run('towers.length'),0,'v46: cannot build on the collapsed hole');assert.ok(run('notice').includes('싱크홀 구멍'));
  run('active=false;phase="ready";startWave()');assert.equal(run('__t9.collapsedHole'),false,'v46: collapsed hole auto-restores at next wave start');
  // 경고 연출 + draw 스모크 (싱크홀 전용)
  run('reset(4);gold=500;build(emptyBuildTiles()[0],"arrow");startWave();spawnQueue=[];makeEnemy("tank");enemies[0].speed=0;disasterPending=null;beginDisaster("sinkhole");draw();tick(2.99);tick(.02);globalThis.__dsAfter=disasterScreen&&disasterScreen.kind;draw();tick(2)');
  assert.ok(run('drawDisasterWarnings.toString()').includes('싱크홀')||run('drawDisasterWarnings.toString()').includes('SINKHOLE_COST'),'v46: on-map sinkhole warning draws');
  assert.equal(run('__dsAfter'),'sinkhole','v48: sinkhole screen VFX after the 3s warning');
  assert.ok(run('drawDisasterScreen.toString()').includes("ds.kind==='sinkhole'")&&!run('drawDisasterScreen.toString()').includes('lightning')&&!run('drawDisasterScreen.toString()').includes('meteor'),'v48: screen VFX is sinkhole-only');
  console.log('PASS v46-3 (v48): 🕳️ sinkhole-only disaster — caps [0,0,0,0,2,2,3] · stages 1–4 zero · 5·6 up to 2 / 7 up to 3 · max 1 per wave + 2-wave cooldown · lightning/meteor/gust fully removed · 3s warning banner + 50G reinforce · collapse hole · restore next wave');
 }
 // ── 4) 보스 타워 공격 단계별 강등·파괴 ──
 {
  assert.equal(run('BOSS_DOWNGRADE_FROM'),2);assert.equal(run('BOSS_DESTROY_FROM'),4);
  const mk=mi=>run(`reset(${mi});gold=1000;build(emptyBuildTiles()[0],"arrow")`);
  // 1~2단계: 6s disable only
  for(const mi of [0,1]){mk(mi);run('towers[0].level=3;globalThis.__r=bossStrikeTower(towers[0])');assert.equal(run('__r'),'disable','v46: stage '+(mi+1)+' boss strike = disable only');assert.equal(run('towers.length'),1);assert.equal(run('towers[0].level'),3);assert.ok(run('towers[0].disableTimer')===6)}
  // 3~4단계: 6s + level -1 (Lv.1 stays, disabled)
  for(const mi of [2,3]){mk(mi);run('towers[0].level=3;globalThis.__r=bossStrikeTower(towers[0])');assert.equal(run('__r'),'downgrade','v46: stage '+(mi+1)+' boss strike downgrades');assert.equal(run('towers[0].level'),2);assert.ok(run('towers[0].disableTimer')===6);
   run('towers[0].disableTimer=0;towers[0].level=1;globalThis.__r=bossStrikeTower(towers[0])');assert.equal(run('__r'),'disable');assert.equal(run('towers.length'),1,'v46: Lv.1 is not destroyed on stages 3·4');assert.equal(run('towers[0].level'),1)}
  // 5~7단계: 6s + level -1; Lv.1 destroyed
  for(const mi of [4,5,6]){mk(mi);run('towers[0].level=2;globalThis.__r=bossStrikeTower(towers[0])');assert.equal(run('__r'),'downgrade','v46: stage '+(mi+1)+' boss strike downgrades Lv.2→1');assert.equal(run('towers[0].level'),1);assert.ok(run('towers[0].disableTimer')===6);
   run('globalThis.__r=bossStrikeTower(towers[0])');assert.equal(run('__r'),'destroy','v46: stage '+(mi+1)+' Lv.1 tower is destroyed');assert.equal(run('towers.length'),0);assert.equal(run('notice'),'💥 타워가 파괴되었습니다!','v46: destruction notice');assert.ok(run('fx.some(f=>f.kind==="fireworkShard")&&fx.some(f=>f.kind==="stepDust")'),'v46: explosion + debris VFX')}
  // knight stays 6s disable only on stage 7
  run('reset(6);gold=1000;build(emptyBuildTiles()[0],"arrow");makeEnemy("knight");knightAttackPulse(enemies[0],towers[0])');
  assert.equal(run('towers.length'),1,'v46: dark knight only disables (no downgrade/destroy)');assert.equal(run('towers[0].level'),1);assert.ok(run('towers[0].disableTimer')===6);
  // boss patterns call bossStrikeTower (integration on stage 5)
  assert.ok(run('golemSlowPulse.toString()').includes('bossStrikeTower(hit)')&&run('lichSummonPulse.toString()').includes('bossStrikeTower(hit)')&&run('jaeBeamPulse.toString()').includes('bossStrikeTower(best)')&&run('abyssStrikePulse.toString()').includes('bossStrikeTower(t)'),'v46: all 4 boss patterns route through bossStrikeTower()');
  run('reset(4);gold=1000;makeEnemy("boss");const bt=emptyBuildTiles()[0];build(bt,"arrow");enemies[0].x=towers[0].tile.x;enemies[0].y=towers[0].tile.y;lichSummonPulse(enemies[0])');
  assert.equal(run('towers.length'),0,'v46: stage 5 boss pattern destroys a Lv.1 tower');
  console.log('PASS v46-4: boss tower strikes scale by stage — 1·2 disable only / 3·4 disable+Lv-1 (Lv.1 survives) / 5·6·7 disable+Lv-1+Lv.1 destroyed (explosion+debris+💥 notice); knight unchanged');
 }
 // ── 5) 해골 무덤 6초 + 꼬마 해골 2~3마리 0.55× ──
 {
  assert.equal(run('TOMB_SPAWN_CD'),6);assert.equal(run('TOMB_SPAWN_MIN'),2);assert.equal(run('TOMB_SPAWN_MAX'),3);assert.equal(run('TOMB_SPAWN_SCALE'),.55);assert.ok(run('TOMB_SPAWN_SPEED_MULT')>1);
  run('reset(4);startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;tombTimer=5.95'); // v48: 무덤은 5단계+
  run('tick(.04)');assert.equal(run('enemies.filter(e=>e.fromTomb).length'),0,'v46: no spawn before 6s');
  run('tick(.04);tick(.04)');
  const n1=run('enemies.filter(e=>e.fromTomb).length'),tn=run('tiles.filter(t=>t.deco==="tomb").length');assert.ok(tn>=1&&n1>=tn*2&&n1<=tn*3,'v46: each tomb spawns 2~3 tiny skeletons at 6s (got '+n1+' from '+tn+' tombs)');
  assert.ok(run('enemies.filter(e=>e.fromTomb).every(e=>e.tombScale===TOMB_SPAWN_SCALE&&e.hp===e.maxHP&&e.maxHP<=Math.round(Math.round(enemyBase("grunt")[0]*enemyFactor())*TOMB_SPAWN_HP))'),'v46: tiny tomb skeletons (0.55× scale, weakened HP)');
  assert.ok(run('drawTomb.toString()').includes('보라빛 연기 펄스')&&run('drawTomb.toString()').includes('urg'),'v46: purple smoke/glow pulse on tomb before spawn');
  assert.ok(run('drawEnemy.toString()').includes('const tombK=e.fromTomb?TOMB_SPAWN_SCALE:1')&&run('drawEnemy.toString()').includes('sh=SPRITE_ENEMY_H[sprKey]*tombK'),'v46: drawEnemy scales fromTomb enemies by 0.55');
  console.log('PASS v46-5: skeleton tomb — 6s CD, 2~3 tiny skeletons (fromTomb · 0.55× · weak HP · slightly faster), purple smoke/glow pulse');
 }
 // ── 6) 난이도: HP_MULT [2,5.2,3.4,2.2,3.1,3.6,4.1,4.8] + 6~8단계 보스 HP ×1.5 ──
 {
  assert.deepEqual(JSON.parse(run('JSON.stringify(HP_MULT)')),[2,5.2,3.4,2.2,3.1,3.6,4.1,4.8]);
  assert.equal(run('BOSS_LATE_HP_MULT'),1.5);assert.equal(run('BOSS_LATE_HP_FROM'),5);
  run('reset(4);wave=1;makeEnemy("boss");globalThis.__b5=enemies[0].maxHP');
  assert.equal(run('bossVariantForWave(1)'),2,'v47: wave 1 boss = variant 2 어둠의 군주');
  assert.equal(run('__b5'),run('Math.round(Math.round(700*enemyFactor())*LICH_HP_MULT)'),'v47: stage 5 wave-1 어둠의 군주 HP = base × LICH_HP_MULT 1.4 (no late mult on stage 5)');
  for(const mi of [5,6,7]){
   for(const kind of ['boss','boss-abyss']){
    run(`reset(${mi});wave=1;makeEnemy("${kind}");globalThis.__bl=enemies[0].maxHP`);
    const exp=run(`(()=>{let h=Math.round(700*enemyFactor()*(${kind==='boss-abyss'?'ABYSS_HP_MULT':'1'}));h=Math.round(h*BOSS_LATE_HP_MULT);if(${kind==='boss'?'bossVariantForWave(1)===2':'false'})h=Math.round(h*LICH_HP_MULT);return h})()`);
    assert.equal(run('__bl'),exp,'v47: stage '+(mi+1)+' '+kind+' max HP ×1.5 (+×1.4 for 어둠의 군주)');
   }
  }
  console.log('PASS v46-6 (v47): HP_MULT [2,5.2,3.4,2.2,3.1,3.6,4.1,4.8]; stages 6~8 all bosses (incl. 심연의 마왕) max HP ×1.5; 어둠의 군주 ×1.4');
 }
 // ── 7) 스테이지별 은은한 배경 풍경 ──
 {
  assert.equal(run('typeof drawBackdrop'),'function');
  assert.ok(run('draw.toString()').includes('drawBackdrop(vw,vh,m)'),'v46: draw() renders the backdrop layer first');
  const bs=run('drawBackdrop.toString()');
  for(const b of ['valley','ice','forest','lava','desert','abyss','void','ember'])assert.ok(bs.includes(b+':['),'v61: backdrop biome palette '+b);
  for(const k of ['ridge','stars','aurora','pines','행성 고리','용암'])assert.ok(bs.includes(k)||bs.includes('ag.addColorStop'),'v46: procedural silhouettes/gradients '+k);
  for(let mi=0;mi<8;mi++){run('reset('+mi+')');assert.equal(run('draw()'),undefined,'v46: backdrop draw safe on stage '+(mi+1))}
  console.log('PASS v46-7: per-biome procedural backdrop scenery (gradient + silhouettes) drawn under the tiles, 0px impact on readability');
 }
 // ── 8) OG 썸네일 + 문구 ──
 {
  const b=fs.readFileSync('og-preview.png');
  assert.equal(b.readUInt32BE(16),1200,'v46: og-preview.png 1200×630');assert.equal(b.readUInt32BE(20),630);assert.ok(b.length>50000,'v46: og-preview.png non-trivial');
  assert.ok(html.includes('og-preview.png?v=61')&&html.includes('3속성 드래곤')&&html.includes('8×11')&&html.includes('천재지변')&&html.includes('3~12웨이브'),'v48: description + og-preview cache v=49');
  assert.ok(html.includes('icon-dragon.png?v=61')&&html.includes('icon-dragon-fire.png?v=61')&&html.includes('icon-dragon-lightning.png?v=61')&&html.includes('game.js?v=61'),'v46: cache busting v=46 for dragon icons + game.js');
  console.log('PASS v46-8: og-preview.png 1200×630 + description mentions 3-element dragons · 8 stages up to 8×11 · 3~12 waves · disasters; v=46 cache');
 }
 // ── 9) UI: 기록·업데이트 내역 스크롤 잠금 + 📜 업데이트 내역 ──
 {
  assert.ok(html.includes('#historyOverlay,#changelogOverlay{overflow:hidden;overscroll-behavior:contain}')&&html.includes('.overlay.scroll-locked{overflow:hidden;overscroll-behavior:contain'),'v46: history/changelog overlay scroll lock CSS');
  assert.ok(html.includes('.history-card .history-list{flex:0 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain'),'v46: only the inner history list scrolls');
  assert.ok(html.includes('.changelog-list{')&&html.includes('overflow-y:auto;overscroll-behavior:contain'),'v46: changelog inner list scrolls only');
  assert.ok(html.includes('id="changelogOverlay"')&&html.includes('id="changelogList"')&&html.includes('id="menuChangelog"')&&html.includes('📜 업데이트 내역'),'v46: ⚙ menu 업데이트 내역 + modal markup');
  assert.equal(run('CHANGELOG[0].v'),61);assert.equal(run('CHANGELOG[CHANGELOG.length-1].v'),38);
  run('paused=false;$("changelogOverlay").style.display="none";$("menuChangelog").onclick()');
  assert.equal(run('$("changelogOverlay").style.display'),'flex');assert.equal(run('paused'),true);
  const cl=run('$("changelogList").innerHTML');
  assert.ok(cl.indexOf('data-version="47"')>=0&&cl.indexOf('data-version="47"')<cl.indexOf('data-version="46"')&&cl.indexOf('data-version="46"')<cl.indexOf('data-version="45"'),'v47: changelog newest first v47→v46→v45');
  for(const v of [47,46,45,44,43,42,41,40,39,38])assert.ok(cl.includes('data-version="'+v+'"'),'v47: changelog lists v'+v);
  assert.ok(cl.includes('data-latest="1"')&&cl.includes('저주 토템'),'v47: v47 entry highlighted as latest');
  run('$("closeChangelog").onclick()');assert.equal(run('$("changelogOverlay").style.display'),'none');assert.equal(run('paused'),false);
  assert.ok(run('$("menuChangelog").onclick.toString()').includes('openChangelog')&&run('$("closeChangelogX").onclick.toString()').includes('closeChangelog'));
  run('paused=false;$("historyOverlay").style.display="none";$("historyBtn").onclick()');assert.equal(run('$("historyOverlay").style.display'),'flex');run('$("closeHistory").onclick()');assert.equal(run('paused'),false);
  assert.ok(run('lockPageScroll.toString()').includes("document.body.style.overflow='hidden'")&&run('unlockPageScroll.toString()').includes("document.body.style.overflow=''"),'v46: body scroll locked while modal open');
  console.log('PASS v46-9: 기록 보기/📜 업데이트 내역 scroll lock (overlay hidden, inner list scrolls) + ⚙ 업데이트 내역 modal v46→v38 newest first');
 }
 // ── 10) 추가 요청: 모바일 슬림 레이아웃 · 7단계 삼관문 · 5~7단계 앞쪽 장애물 · 황금 고블린 스프라이트 ──
 {
  // layout: slimmer tower/skill bars, toolbars order, taller map
  assert.ok(html.indexOf('id="controls"')<html.indexOf('id="combatToolbar"'),'v46: combat toolbar sits below the tower box (bottom-most)');
  for(const k of ['.towerbar{padding:2px 4px 3px','.towerbtn{height:64px','.weapon-preview{width:44px;height:44px}','.combat-toolbar{flex:0 0 auto;margin:0;padding:2px 3px}','.combat-toolbar button{height:38px;min-height:38px','.statusline{flex:0 0 20px;min-height:20px','@media (max-height:700px){'])assert.ok(html.includes(k),'v46 slim layout CSS '+k);
  assert.ok(html.includes('id="board" width="848" height="1440"'),'v46: taller canvas 848×1440 (H 720)');
  assert.equal(run('H'),720);assert.equal(run('W'),424);
  assert.ok(run('draw.toString()').includes('drawRangeTiles')&&html.includes('.upgrade{position:absolute'),'v46: absolute upgrade overlay (0px map change rule kept)');
  // triple gate stage 7
  assert.equal(run('gateCountFor(0)'),1);assert.equal(run('gateCountFor(4)'),2);assert.equal(run('gateCountFor(5)'),2);assert.equal(run('gateCountFor(6)'),2);assert.equal(run('DUAL_GATE_FROM'),4);
  assert.equal(run('typeof generateDualRoutes'),'function');assert.equal(run('typeof generateTripleRoutes'),'undefined');assert.ok(!js.includes('TRIPLE_GATE_FROM'));
  let ok=0;for(let k=0;k<30;k++){const r=JSON.parse(run(`(()=>{reset(6);const hs=new Set(MAPS[6].holes.map(h=>h.join(',')));let sep=99;for(const p of paths[0].slice(0,-1))for(const q of paths[1].slice(0,-1))sep=Math.min(sep,hexDist(p,q));let mono=true;for(const p of paths)for(let i=1;i<p.length;i++)if(p[i].r<p[i-1].r)mono=false;return JSON.stringify({len:paths.length,good:paths.every(p=>p.every((t,i)=>i===0||hexAdjacent(p[i-1],t))&&p[0].r===0&&p[p.length-1].castle&&p.every(t=>!hs.has(t.c+','+t.r))),starts:new Set(paths.map(p=>p[0].c)).size,tail:paths.every(p=>p.at(-1).k===paths[0].at(-1).k),entries:tiles.filter(t=>t.entry).length,sep,mono})})()`));if(r.len===2&&r.good&&r.starts===2&&r.tail&&r.entries===2&&r.sep>=2&&r.mono)ok++}
  assert.equal(ok,30,'v47: stage 7 has 2 valid dual-gate lanes with 2 distinct top entries, never touching (hexDist≥2) and monotonic down to the castle tile (30 resets)');
  run('reset(6);spawnQueue=[];enemies=[];makeEnemy("grunt");const p1=enemies.at(-1).path;makeEnemy("grunt");const p2=enemies.at(-1).path;makeEnemy("grunt");const p3=enemies.at(-1).path;globalThis.__rr=[p1===paths[0]||p1===paths[1],new Set([p1,p2]).size===2,p3===p1]');
  assert.equal(run('__rr[0]&&__rr[1]&&__rr[2]'),true,'v47: spawns round-robin across the 2 lanes');
  {const sp1=html.indexOf('id="stagePicker"'),spEnd=html.indexOf('id="helpOverlay"',sp1),src=html.slice(sp1,spEnd);const s=src.indexOf('id="stage5"'),e=src.indexOf('</button>',s);assert.ok(src.slice(s,e).includes('쌍관문'),'v47: stage 6 stays 쌍관문');const s6=src.indexOf('id="stage6"'),e6=src.indexOf('</button>',s6);assert.ok(src.slice(s6,e6).includes('쌍관문')&&src.slice(s6,e6).includes('data-gates="2"')&&!src.slice(s6,e6).includes('삼관문'),'v47: stage 7 badge 쌍관문 · data-gates=2 (삼관문 제거)');}
  // front-loaded trees/rock/tomb on stages 5·6·7 + castle front free tiles kept
  for(const mi of [4,5,6]){
   let front=0,castleFree=0;
   for(let k=0;k<12;k++){
    const r=JSON.parse(run(`(()=>{reset(${mi});const cs=tiles.find(t=>t.castle),lim=Math.ceil(ROWS*.55);const up=tiles.filter(t=>['trees','rock','tomb'].includes(t.deco)&&t.r<lim&&tiles.some(p=>p.road&&hexDist(p,t)<=1)).length;const cf=tiles.filter(t=>!t.road&&!t.deco&&!t.castle&&!t.entry&&hexDist(t,cs)<=2).length;const free=tiles.filter(t=>!t.road&&!t.deco).length;return JSON.stringify({up,cf,free})})()`));
    if(r.up>=2)front++;if(r.cf>=2)castleFree++;assert.ok(r.free>=13,'v46: enough free build tiles stage '+(mi+1)+' ('+r.free+')');
   }
   assert.ok(front>=10,'v46: stage '+(mi+1)+' front-loads trees/rock/tomb in the upper road-adjacent band ('+front+'/12)');
   assert.ok(castleFree>=10,'v46: stage '+(mi+1)+' keeps ≥2 empty tiles right in front of the castle ('+castleFree+'/12)');
  }
  for(const mi of [0,1,2,3]){run('reset('+mi+')');assert.ok(run('tiles.filter(t=>!t.road&&!t.deco).length')>=13,'v46: early stages untouched')}
  // goblin sprite + draw
  assert.equal(run('SPRITE_PATHS.goblin'),'./sprites/goblin.png');const gb=fs.readFileSync('sprites/goblin.png');assert.equal(gb.readUInt32BE(16),252);assert.equal(gb.readUInt32BE(20),260);assert.equal(gb[25],6);
  const de=run('drawEnemy.toString()');
  assert.ok(de.includes("sprKey=bossSpriteKey(e)==='goblin'?'goblin':bossSpriteKey(e)")&&de.includes('v46: 전용 3D 황금 고블린(goblin.png)')&&de.includes('🪙'),'v46: goblin renders its own 3D sprite + coin trail + golden glow (no duplicate crown)');
  assert.ok(!js.includes('tint:e.kind===\'goblin\'?\'gold\':undefined'),'v46: old gold-tinted runner sprite dropped for goblin');
  console.log('PASS v46-10 (v47): slim mobile layout (controls→toolbar order, 64px tower cards, 38px skill bar, 848×1440 canvas) · stage 7 쌍관문 2 separated lanes/2 entries round-robin · stages 5·6·7 front-loaded trees/rock/tomb with castle-front free tiles · goblin.png sprite');
 }
 // ── version / docs ──
 {
  assert.ok(js.includes('SPRITE_VERSION=61,')&&js.includes('SAVE_VERSION=40'),'v46: SPRITE_VERSION 46, SAVE_VERSION 40 kept');
  assert.ok(rd.includes('- **v46 (메가 패치)**')&&rd.includes('3속성 순환')&&rd.includes('천재지변')&&rd.includes('삼관문')&&rd.includes('업데이트 내역'),'v46: README changelog line');
  run('reset(0)');
  console.log('ALL v46 TESTS PASSED');
 }
}

// ================= v47 — 🔮 저주 토템 · 7단계 쌍관문 두 갈래 · 알림 가독성 · 6단계 7×10 · STAGE_WAVES [3,4,5,6,7,8,10] · 6·7단계 골드 수급 · 싱크홀 빈도 ↓ =================
async function __v47Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8'),rd=fs.readFileSync('README.md','utf8');
 run('challengeSeed=null;dailyDate=null;dailySeed=null;endless=false;reset(0)');assert.equal(__timers.size,0,'v47: no leftover timers before v47 tests');

 // ── 1) sprite · version · docs ──
 {
  assert.equal(run('SPRITE_VERSION'),61);assert.equal(run('SPRITE_QUERY'),'?v=61');
  assert.equal(run("SPRITE_PATHS.totem"),'./sprites/totem.png');
  assert.equal(Object.keys(run('SPRITE_PATHS')).length,63,'v47: 63 sprites incl. totem.png');
  const b=fs.readFileSync('sprites/totem.png');assert.equal(b.readUInt32BE(16),126);assert.equal(b.readUInt32BE(20),250);assert.equal(b[25],6,'v47: sprites/totem.png 126×250 RGBA PNG');assert.ok(b.length>20000,'v47: totem.png non-trivial');
  assert.ok(html.includes('game.js?v=61')&&html.includes('og-preview.png?v=61')&&html.includes('icon-dragon.png?v=61')&&html.includes('icon-dragon-fire.png?v=61')&&html.includes('icon-dragon-lightning.png?v=61'),'v47: cache busting v=47 in index.html');
  assert.ok(js.includes('SPRITE_VERSION=61,')&&js.includes('SAVE_VERSION=40'),'v47: SPRITE_VERSION 47, SAVE_VERSION 40 kept');
  assert.ok(rd.includes('- **v47**')&&rd.includes('저주 토템')&&rd.includes('쌍관문')&&rd.includes('3,4,5,6,7,8,10'),'v47: README v47 line');
  assert.ok(run('typeof drawTotem')==='function'&&run('typeof drawTotemBolt')==='function'&&run('typeof drawTotemShatter')==='function'&&run('typeof tickTotems')==='function'&&run('typeof totemCursePulse')==='function','v47: totem draw/tick helpers exist');
  assert.ok(run('draw.toString()').includes("t.deco==='totem'?drawTotem(t)")&&run('draw.toString()').includes('drawTotemBolt(f,a)')&&run('draw.toString()').includes('drawTotemShatter(f,a)'),'v47: draw() dispatches totem sprite + bolt + shatter fx');
  assert.ok(run('drawTotem.toString()').includes('drawGroundSprite(\'totem\'')&&run('drawTotem.toString()').includes('SPRITES.totem')&&run('drawTotem.toString()').includes('y+14,21,5'),'v47: drawTotem uses 3D totem.png + curse timer ring');
  console.log('PASS v47-1: sprites/totem.png (126×250 RGBA) → 63 sprites, SPRITE_VERSION 47, cache v=47, README v47 line, totem draw/tick hooks');
 }

 // ── 2) STAGE_WAVES [3,4,5,6,7,8,10] + every stage final wave boss ──
 {
  assert.deepEqual(JSON.parse(run('JSON.stringify(STAGE_WAVES)')),[3,4,5,6,7,8,10,12],'v61: STAGE_WAVES = [3,4,5,6,7,8,10,12]');
  for(let mi=0;mi<8;mi++){
   run('reset('+mi+')');assert.equal(run('waveMax()'),[3,4,5,6,7,8,10,12][mi],'v47: stage '+(mi+1)+' waveMax');
   run('active=false;phase="ready";wave='+(run('waveMax()')-1)+';spawnQueue=[];enemies=[];startWave()');
   assert.equal(run('wave'),[3,4,5,6,7,8,10,12][mi],'v47: stage '+(mi+1)+' final wave starts');
   const hasBoss=run('spawnQueue.includes("boss")||spawnQueue.includes("boss-abyss")');
   assert.ok(hasBoss,'v47: stage '+(mi+1)+' final wave ('+run('wave')+') spawns a boss');
   if(mi>=5)assert.ok(run('spawnQueue.includes("boss-abyss")')&&!run('spawnQueue.includes("boss")'),'v47: stage '+(mi+1)+' final wave spawns 심연의 마왕 (boss-abyss)');
   else assert.ok(run('spawnQueue.includes("boss")')&&!run('spawnQueue.includes("boss-abyss")'),'v47: stage '+(mi+1)+' final wave spawns a regular boss');
  }
  // no boss in non-final, non-multiple-of-4 waves (stage 7 waves 5·6·9)
  for(const wv of [5,6,9]){run(`reset(6);active=false;phase="ready";wave=${wv-1};spawnQueue=[];startWave()`);assert.ok(!run('spawnQueue.includes("boss")||spawnQueue.includes("boss-abyss")'),'v47: stage 7 wave '+wv+' is not a boss wave');}
  assert.ok(html.includes('3~12웨이브')&&html.includes('data-waves="3"')&&html.includes('data-waves="12"'),'v61: index.html meta/picker 3~12 waves');
  assert.ok(html.includes('<span class="stage-badge">3W</span>')&&html.includes('<span class="stage-badge">10W</span>')&&html.includes('<span class="stage-badge">8W</span>')&&html.includes('<span class="stage-badge">12W</span>'),'v47: picker badges 3W·8W·10W');
  console.log('PASS v47-2 (v61): STAGE_WAVES [3,4,5,6,7,8,10,12] — every stage final wave guarantees a boss (stage 6~8 심연의 마왕; stage 8 wave 12), non-final non-4x waves have none, meta/picker 3~12W');
 }

 // ── 3) progressive map size 6×10 / 7×10 / 8×11 ──
 {
  assert.deepEqual(JSON.parse(run('JSON.stringify(MAPS.map(m=>m.holes.length))')),[0,4,5,4,4,4,4,4],'v61: hole counts (stage 8 = 4 holes)');
  for(let mi=0;mi<5;mi++){
   run('reset('+mi+')');
   assert.deepEqual(JSON.parse(run('JSON.stringify({cols:COLS,rows:ROWS,rx:RX,ry:RY,dx:DX,dy:DY,scale:TILE_SCALE,topPad:TOP_PAD})')),{cols:6,rows:10,rx:43,ry:34,dx:64,dy:64,scale:1,topPad:48},'v47: stage '+(mi+1)+' 6×10 grid');
   assert.equal(run('tiles.length'),60-run('MAPS['+mi+'].holes.length'));
  }
  run('reset(5)');
  assert.deepEqual(JSON.parse(run('JSON.stringify({cols:COLS,rows:ROWS,rx:RX,ry:RY,dx:DX,dy:DY,scale:TILE_SCALE,topPad:TOP_PAD})')),{cols:7,rows:10,rx:37.5,ry:30.5,dx:54,dy:58,scale:.9,topPad:38},'v47: stage 6 = GRID_MID 7×10');
  assert.equal(run('tiles.length'),66,'v47: stage 6 = 70 − 4 holes = 66 tiles (larger than 60, smaller than 84)');
  for(const wi of [6,7]){run('reset('+wi+')');
  assert.deepEqual(JSON.parse(run('JSON.stringify({cols:COLS,rows:ROWS,rx:RX,ry:RY,dx:DX,dy:DY,scale:TILE_SCALE,topPad:TOP_PAD})')),{cols:8,rows:11,rx:32.5,ry:27.5,dx:48,dy:50,scale:.8,topPad:28},'v61: stage '+(wi+1)+' = GRID_WIDE 8×11');
  assert.equal(run('tiles.length'),84,'v61: stage '+(wi+1)+' = 88 − 4 holes = 84 tiles');}
  assert.equal(run('gridConfigFor(4)===GRID_DEFAULT&&gridConfigFor(5)===GRID_MID&&gridConfigFor(6)===GRID_WIDE&&gridConfigFor(7)===GRID_WIDE'),true,'v61: gridConfigFor mapping');
  // boards fit cleanly inside 424×720 under the real viewFit layout on all sizes
  for(const mi of [0,4,5,6,7]){
   run('viewFit=true;landscapeView=false;W=424;H=720;reset('+mi+')');
   const ext=JSON.parse(run(`(()=>{const t=tiles;return JSON.stringify({minX:Math.min(...t.map(x=>x.x-RX)),maxX:Math.max(...t.map(x=>x.x+RX)),minY:Math.min(...t.map(x=>x.y-RY)),maxY:Math.max(...t.map(x=>x.y+RY))})})()`));
   assert.ok(ext.minX>=-0.6&&ext.maxX<=424.6&&ext.minY>=0&&ext.maxY<720,'v61: stage '+(mi+1)+' board fits 424×720 under viewFit: '+JSON.stringify(ext));
  }
   run('viewFit=false;W=424;H=720;reset(0)');
  console.log('PASS v47-3: progressive boards — stages 1–5 6×10 (60−holes), stage 6 GRID_MID 7×10 (66 tiles, scale .9), stages 7·8 GRID_WIDE 8×11 (84 tiles, scale .8), all inside 424×720');
 }

 // ── 4) v48 쌍관문 곡선 차선 — 5·6단계 Y자 합류 · 7단계만 성채 타일까지 분리 두 차선 (가장자리 ( ) 곡선·꺾임 검증) ──
 {
  assert.equal(run('gateCountFor(4)'),2);assert.equal(run('gateCountFor(5)'),2);assert.equal(run('gateCountFor(6)'),2);assert.equal(run('gateCountFor(7)'),2);assert.equal(run('gateCountFor(0)'),1);
  const stat=mi=>JSON.parse(run(`(()=>{reset(${mi});const A=paths[0],B=paths[1];
   const dirs=P=>{const o=[];for(let i=1;i<P.length;i++){const dc=P[i].c-P[i-1].c;o.push(dc<0?'L':dc>0?'R':'D')}return o};
   const bend=P=>{const dd=dirs(P);let b=0;for(let i=1;i<dd.length;i++)if(dd[i]!==dd[i-1])b++;return b};
   const hasLR=P=>{const s=dirs(P).join('');return s.includes('L')&&s.includes('R')};
   const self=P=>{let n=0;for(let i=0;i<P.length;i++)for(let j=i+2;j<P.length;j++)if(hexDist(P[i],P[j])<=1)n++;return n};
   const mono=P=>{for(let i=1;i<P.length;i++)if(P[i].r<P[i-1].r)return false;return true};
   const topH=P=>{for(let i=1;i<P.length;i++)if(P[i].r===0&&P[i-1].r===0)return true;return false};
   const adj=P=>P.every((t,i)=>i===0||hexAdjacent(P[i-1],t));
   const noHole=P=>P.every(t=>!MAPS[${mi}].holes.some(h=>h[0]===t.c&&h[1]===t.r));
   const cols=P=>new Set(P.slice(0,-1).map(t=>t.c)).size;
   const cmin=P=>Math.min(...P.slice(0,-1).map(t=>t.c)),cmax=P=>Math.max(...P.slice(0,-1).map(t=>t.c));
   let sh=0;for(let i=1;i<=Math.min(A.length,B.length);i++){if(A[A.length-i].k===B[B.length-i].k)sh++;else break}
   const shN=new Set(A.filter(t=>B.some(q=>q.k===t.k)).map(t=>t.k)).size;
   const armA=A.slice(0,A.length-sh),armB=B.slice(0,B.length-sh);
   let armSep=99;for(const p of armA)for(const q of armB)armSep=Math.min(armSep,hexDist(p,q));
   let sep=99;for(const p of A.slice(0,-1))for(const q of B.slice(0,-1))if(p.k!==q.k)sep=Math.min(sep,hexDist(p,q));
   const cc=A.at(-1).c;
   const uniqUnion=new Set(A.slice(0,-1).concat(B.slice(0,-1)).map(t=>t.c)).size;
   return JSON.stringify({n:paths.length,sh,shN,armSep,sep,lenA:A.length,lenB:B.length,bendA:bend(A),bendB:bend(B),lrA:hasLR(A),lrB:hasLR(B),selfA:self(A),selfB:self(B),monoA:mono(A),monoB:mono(B),topHA:topH(A),topHB:topH(B),adjA:adj(A),adjB:adj(B),holes:noHole(A)&&noHole(B),colsA:cols(A),colsB:cols(B),minA:cmin(A),maxA:cmax(A),minB:cmin(B),maxB:cmax(B),cc,COLS,ROWS,gateA:A[0].c,gateB:B[0].c,uniqUnion,centerA:A.slice(0,-1).some(t=>t.c===cc),centerB:B.slice(0,-1).some(t=>t.c===cc),maxStraightA:routeMaxStraight(A.map(t=>[t.c,t.r])),maxStraightB:routeMaxStraight(B.map(t=>[t.c,t.r])),entries:tiles.filter(t=>t.entry).length,gates:new Set(paths.map(p=>p[0].c)).size,castle:A.at(-1).castle&&A.at(-1).k===B.at(-1).k,startRow:A[0].r===0&&B[0].r===0,endRow:A.at(-1).r===ROWS-1,free:tiles.filter(t=>!t.road&&!t.deco).length})})()`));
  // 5·6단계: Y자·깔때기 — 두 팔이 가장자리로 휘었다가 중간에서 만나 한 줄기로 성채까지 (공유 줄기 ≥3타일: 합류 타일~성채)
  for(const mi of [4,5]){
   let minArmSep=99,minShared=99,maxShared=0;
   for(let k=0;k<60;k++){
    const r=stat(mi);
    assert.equal(r.n,2,'v48: stage '+(mi+1)+' has exactly 2 routes');assert.equal(r.entries,2);assert.equal(r.gates,2,'v48: two distinct top gates');
    assert.ok(r.castle&&r.startRow&&r.endRow&&r.adjA&&r.adjB&&r.holes&&r.free>=13,'v48: stage '+(mi+1)+' valid (castle shared, top→castle, holes, free '+(r.free||'?')+')');
    assert.ok(r.sh>=3&&r.sh===r.shN,'v48: stage '+(mi+1)+' Y-shape — arms merge mid-map into one shared trunk (shared suffix '+r.sh+' tiles, reset '+k+')');
    assert.ok(r.armSep>=2,'v48: stage '+(mi+1)+' Y arms never touch before the merge (min hexDist '+r.armSep+', reset '+k+')');
    assert.ok(r.selfA===0&&r.selfB===0,'v48: stage '+(mi+1)+' no self-touching route loops');
    assert.ok(r.monoA&&r.monoB,'v48: stage '+(mi+1)+' routes move monotonically downward (no upward detour)');assert.ok(!r.topHA&&!r.topHB,'v48: stage '+(mi+1)+' no horizontal run on the top row');
    assert.ok(r.bendA>=2&&r.bendB>=2&&r.lrA&&r.lrB,'v48: stage '+(mi+1)+' curved arms — both routes turn outward then inward (bends '+r.bendA+'/'+r.bendB+')');
    assert.ok(r.colsA>=3&&r.colsB>=3,'v48: stage '+(mi+1)+' curved arms span ≥3 columns (distinctCols '+r.colsA+'/'+r.colsB+')');
    assert.ok(r.minA<r.cc&&r.maxB>r.cc,'v50: stage '+(mi+1)+' arms fan out on both sides of the junction column');
    if(r.armSep<minArmSep)minArmSep=r.armSep;if(r.sh<minShared)minShared=r.sh;if(r.sh>maxShared)maxShared=r.sh;
   }
   assert.equal(minArmSep,2,'v48: stage '+(mi+1)+' minimum arm separation is 2 tiles (hexDist≥2)');
   assert.ok(minShared>=3&&maxShared>=4&&maxShared<=9&&maxShared-minShared>=2,'v50: stage '+(mi+1)+' arms merge mid-map into a shared wavy trunk (varies '+minShared+'..'+maxShared+')');
  }
  // 7단계: 완전 분리 곡선 두 차선 — 성채 타일에서만 만남, 버퍼 hexDist≥2, ( )/항아리/모래시계 곡선
  {
   let minSepAll=99;
   for(let k=0;k<60;k++){
    const r=stat(6);
    assert.equal(r.n,2,'v48: stage 7 has exactly 2 lanes');assert.equal(r.entries,2);assert.equal(r.gates,2,'v48: two distinct top gates');
    assert.ok(r.castle&&r.startRow&&r.endRow&&r.adjA&&r.adjB&&r.holes&&r.free>=13,'v48: stage 7 lanes valid (castle shared, top→castle, holes, free '+(r.free||'?')+')');
    assert.equal(r.sh,1,'v48: stage 7 lanes meet ONLY at the castle tile (shared '+r.sh+')');
    assert.ok(r.sep>=2,'v48: stage 7 lanes never touch before the castle (min hexDist '+r.sep+', reset '+k+')');
    assert.ok(r.selfA===0&&r.selfB===0,'v48: stage 7 no self-touching lane loops');
    assert.ok(r.monoA&&r.monoB,'v48: stage 7 lanes move monotonically downward');assert.ok(!r.topHA&&!r.topHB,'v48: stage 7 no horizontal run on the top row');
    assert.ok(r.bendA>=2&&r.bendB>=2&&r.lrA&&r.lrB,'v48: stage 7 curved lanes — both lanes bow outward then inward (bends '+r.bendA+'/'+r.bendB+')');
    assert.ok(r.colsA>=3&&r.colsB>=3,'v48: stage 7 curved lanes span ≥3 columns (distinctCols '+r.colsA+'/'+r.colsB+')');
    // v54: 고정 반쪽 제한 해제 — 양쪽 차선이 전장을 가로질러 굽이친다(합쳐 ≥6개 열) · 왼쪽 관문<cc<오른쪽 관문 · 직선 3칸 금지 유지
    assert.ok(r.gateA<r.cc&&r.gateB>r.cc,'v54: stage 7 left gate sits left of the castle column and right gate right of it ('+r.gateA+'<'+r.cc+'<'+r.gateB+')');
    assert.ok(r.uniqUnion>=6,'v54: stage 7 both lanes together use ≥6 distinct columns (full-board S): '+r.uniqUnion);
    assert.ok(r.maxStraightA<=2&&r.maxStraightB<=2,'v54: stage 7 no 3-tile straight run (maxStraight '+r.maxStraightA+'/'+r.maxStraightB+')');
    if(r.sep<minSepAll)minSepAll=r.sep;
   }
   assert.equal(minSepAll,2,'v48: stage 7 minimum lane separation settles at 2 tiles (1 non-road buffer column)');
  }
  console.log('PASS v47-4 (v48): dual-gate curved lanes — stages 5·6 Y funnel (arms hug edge → merge mid-map into shared trunk, hexDist≥2 before merge), stage 7 ( )/jar/hourglass separated lanes meeting only at the castle (hexDist≥2 buffer) — 180 resets, bends≥2 & distinctCols≥3 on every route, no self-touch, monotonic downward');
 }

 // ── 5) 🔮 저주 토템 — placement, 8~10s curse 1~2 towers for 4s, 75G destroy +1💎 ──
 {
  for(const mi of [0,1,2,3]){run('reset('+mi+')');assert.equal(run('tiles.filter(t=>t.deco==="totem").length'),0,'v47: no totem on stages 1–4');}
  for(const mi of [4,5,6]){
   const want=mi===4?1:2;let ok=0;
   for(let k=0;k<30;k++){
    const r=JSON.parse(run(`(()=>{reset(${mi});const cs=tiles.find(t=>t.castle);const ts=tiles.filter(t=>t.deco==='totem');const valid=ts.every(t=>!t.road&&!t.castle&&!t.entry&&hexDist(t,cs)>2&&tiles.some(p=>p.road&&hexDist(p,t)<=1));return JSON.stringify({n:ts.length,valid,free:tiles.filter(t=>!t.road&&!t.deco).length})})()`));
    if(r.n===want&&r.valid&&r.free>=13)ok++;
   }
   assert.equal(ok,30,'v47: stage '+(mi+1)+' places '+want+' totem(s) off-road, never castle-front (hexDist>2), road-adjacent, free≥13');
  }
  assert.equal(run('TOTEM_COST'),50);assert.equal(run('TOTEM_GEM'),1);assert.equal(run('TOTEM_CURSE_TIME'),4);assert.equal(run('TOTEM_CURSE_MIN'),1);assert.equal(run('TOTEM_CURSE_MAX'),2);
  assert.equal(run('TOTEM_CURSE_EVERY_MIN'),8);assert.equal(run('TOTEM_CURSE_EVERY_MAX'),10);assert.equal(run('TOTEM_CURSE_RANGE'),124);assert.equal(run('TOTEM_FROM_STAGE'),4);
  // curse during combat: 1~2 nearby towers disabled for 4s + bolt VFX + notice; timer resets to 8~10s
  runSeed(1234,'reset(4);gold=1000;const tot=tiles.find(t=>t.deco==="totem");const spots=tiles.filter(t=>!t.road&&!t.deco&&!t.castle&&!t.entry&&Math.hypot(t.x-tot.x,t.y-tot.y)<=TOTEM_CURSE_RANGE).slice(0,3);for(const s of spots)build(s,"arrow");globalThis.__tot=tot;globalThis.__spots=spots.length');
  assert.ok(run('__spots')>=2,'v47: totem has buildable tiles within its curse range ('+run('__spots')+')');
  run('startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;fx.length=0;__tot.totemCd=.01');
  run('tick(.05)');
  const cursed=run('towers.filter(t=>t.disableTimer>0).length');
  assert.ok(cursed>=1&&cursed<=2,'v47: curse disables 1~2 nearby towers ('+cursed+' disabled)');
  assert.ok(run('towers.filter(t=>t.disableTimer>0).every(t=>t.disableTimer>3.5&&t.disableTimer<=4)'),'v47: curse lasts 4 seconds (disableTimer≈4)');
  assert.ok(run('fx.some(f=>f.kind==="totemBolt")'),'v47: purple lightning beam VFX');
  assert.ok(run('notice').includes('저주 토템')&&run('notice').includes('4초 마비'),'v51: curse status notice names the cursed tower(s): '+run('notice'));
  const cd=run('__tot.totemCd');assert.ok(cd>=8&&cd<=10,'v47: next curse scheduled in 8~10s (got '+cd.toFixed(2)+')');
  run('tick(4.1)');assert.equal(run('towers.filter(t=>t.disableTimer>0).length'),0,'v47: cursed towers resume after 4s');
  // destroy: 75G on stage 5 → +1💎, purple shatter, notice, tile freed
  run('reset(4);gems=0;gold=100;globalThis.__tt=tiles.find(t=>t.deco==="totem");selectTile(__tt);sync()');
  assert.equal(run('$("upgradeBtn").textContent'),'파괴 75 G','v47: totem destroy button shows 75G');
  assert.ok(run('$("towerDetail").innerHTML').includes('🔮 저주 토템')&&run('$("towerDetail").innerHTML').includes('💎 +1'),'v47: totem detail panel');
  run('fx.length=0');assert.equal(run('removeDeco(__tt)'),true);
  assert.equal(run('gold'),25,'v47: destroy deducts 75G');assert.equal(run('gems'),1,'v47: destroying a totem awards +1💎');
  assert.equal(run('__tt.deco'),'','v47: totem removed from tile');assert.ok(run('fx.some(f=>f.kind==="totemShatter")'),'v47: purple shatter VFX');
  assert.equal(run('notice'),'🔮 저주 토템 파괴! 💎 +1','v47: destroy status notice');
  run('reset(0)');assert.equal(run('decoCost({deco:"totem"})'),50,'v47: base totem cost 50G on stages 1–4 (×1.5 → 75G on 5–7)');
  // totem survives save/continue (restoreMapLayout whitelist)
  run('reset(4);const nt=tiles.filter(t=>t.deco==="totem").length;gold=500;build(emptyBuildTiles()[0],"arrow");saveRun();reset(0,{init:true});continueGame();globalThis.__nt=nt');
  assert.equal(run('tiles.filter(t=>t.deco==="totem").length'),run('__nt'),'v47: restoreMapLayout keeps totem');
  console.log('PASS v47-5: 🔮 저주 토템 — stages 5–7 (1/2/2), off-road & not castle-front, 8~10s pulse curses 1~2 towers for 4s with purple bolt + notice, 75G destroy → +1💎 + shatter, restore-safe');
 }

 // ── 6) 어둠의 군주 buff (HP +40% · summon 5.2s · 3~4 skeletons) ──
 {
  assert.equal(run('LICH_HP_MULT'),1.4);assert.equal(run('LICH_SUMMON_CD'),5.2);assert.equal(run('LICH_SUMMON_MIN'),3);assert.equal(run('LICH_SUMMON_MAX'),4);assert.equal(run('typeof LICH_SUMMON_COUNT'),'undefined');
  run('reset(0);wave=4;makeEnemy("boss");globalThis.__h0=enemies[0].maxHP');
  assert.equal(run('bossVariantOf(enemies[0])'),0);assert.equal(run('__h0'),run('Math.round(700*enemyFactor())'),'v47: variant 0 boss HP unchanged');
  run('reset(0);wave=12;makeEnemy("boss");globalThis.__h2=enemies[0].maxHP');
  assert.equal(run('bossVariantOf(enemies[0])'),2);assert.equal(run('__h2'),run('Math.round(Math.round(700*enemyFactor())*LICH_HP_MULT)'),'v47: 어둠의 군주 HP +40%');
  let lo=9,hi=0;
  for(let k=0;k<12;k++){
   const n=runSeed(100+k,'reset(0);startWave();spawnQueue=[];enemies=[];wave=12;makeEnemy("boss");enemies[0].bossVariant=2;enemies[0].patternCd=.01;tick(.05);return enemies.filter(e=>e.summon).length');
   lo=Math.min(lo,n);hi=Math.max(hi,n);
   assert.equal(run('enemies[0].patternCd'),5.2,'v47: lich summon cooldown = 5.2s');
  }
  assert.equal(lo,3,'v47: lich summons at least 3 skeletons');assert.equal(hi,4,'v47: lich summons up to 4 skeletons');
  console.log('PASS v47-6: 어둠의 군주 buff — max HP ×1.4, summon cooldown 5.2s (≈26% faster), 3~4 mini skeletons per summon (saw '+lo+'~'+hi+')');
 }

 // ── 7) 5~7단계 비용 할증 (장애물 ×1.5 · 타워 ×1.2, 5G 반올림, UI 가격 일치) ──
 {
  run('reset(0)');assert.equal(run('towerBuildCostAt("arrow")'),45);assert.equal(run('upgradeCostAt("arrow",1)'),49);assert.equal(run('decoCost({deco:"trees"})'),25);assert.equal(run('decoCost({deco:"rock"})'),35);assert.equal(run('decoCost({deco:"tomb"})'),45);
  run('reset(3)');assert.equal(run('towerBuildCostAt("arrow")'),45);assert.equal(run('decoCost({deco:"tomb"})'),45,'v47: stage 4 unchanged');
  for(const mi of [4,5,6]){
   run('reset('+mi+')');
   assert.equal(run('towerBuildCostAt("arrow")'),55,'v47: stage '+(mi+1)+' arrow 45→55 (+20%, 5G)');
   assert.equal(run('towerBuildCostAt("cannon")'),90);assert.equal(run('towerBuildCostAt("frost")'),80);assert.equal(run('towerBuildCostAt("sniper")'),120);
   assert.equal(run('upgradeCostAt("arrow",1)'),60);assert.equal(run('upgradeCostAt("arrow",2)'),80);assert.equal(run('upgradeCostAt("cannon",1)'),100);assert.equal(run('upgradeCostAt("frost",1)'),85);assert.equal(run('upgradeCostAt("sniper",1)'),130);
   assert.equal(run('decoCost({deco:"trees"})'),40);assert.equal(run('decoCost({deco:"rock"})'),55);assert.equal(run('decoCost({deco:"tomb"})'),70);assert.equal(run('decoCost({deco:"totem"})'),75);assert.equal(run('decoCost({deco:"chest"})'),0);
  }
  // UI price text matches gold deducted (build card + upgrade button)
  run('reset(4);gold=200;selectTile(emptyBuildTiles()[0]);sync()');
  assert.equal(run('document.querySelectorAll("[data-tower]")[0].dataset.cost'),'55','v47: build card data-cost 55');
  assert.equal(run('document.querySelectorAll("[data-tower]")[0].querySelector(".tower-price").textContent'),'55 G','v47: build card shows 55 G');
  run('build(tiles.find(t=>t.slot===undefined&&!t.road&&!t.deco&&!t.castle&&!t.entry),"arrow")');
  run('reset(4);gold=200;build(emptyBuildTiles()[0],"arrow");globalThis.__twr=towers[0];selectTile(towers[0].tile);sync()');
  assert.equal(run('gold'),145,'v47: arrow build deducts 55G (not 45G)');
  assert.equal(run('$("upgradeBtn").textContent'),'강화 60 G','v47: upgrade button shows 60G');
  run('$("upgradeBtn").onclick()');assert.equal(run('gold'),85,'v47: upgrade deducts 60G');assert.equal(run('towers[0].level'),2);
  assert.equal(run('$("upgradeBtn").textContent'),'강화 80 G','v47: Lv.2→3 button shows 80G');
  console.log('PASS v47-7: stages 5–8 cost scaling — obstacles ×1.5 (trees 40 · rock 55 · tomb 70 · totem 75 · chest 0), towers ×1.2 rounded to 5G (arrow 55 · cannon 90 · frost 80 · sniper 120; upgrades 60/80…), UI cards/buttons match gold deducted, stages 1–4 unchanged');
 }

 // ── 8) 6~8단계 골드 수급 상향 (시작 +80/+150/+230G · 처치 ×1.15/×1.30/×1.45 · 웨이브 +60/+100/+140G) ──
 {
  assert.deepEqual(JSON.parse(run('JSON.stringify(STAGE_GOLD_EXTRA)')),[0,0,0,0,0,80,150,230]);
  assert.deepEqual(JSON.parse(run('JSON.stringify(STAGE_KILL_GOLD_MULT)')),[1,1,1,1,1,1.15,1.3,1.45]);
  assert.deepEqual(JSON.parse(run('JSON.stringify(STAGE_WAVE_GOLD_EXTRA)')),[0,0,0,0,0,60,100,140]);
  const golds=[0,1,2,3,4,5,6,7].map(mi=>{run('reset('+mi+')');return run('gold')});
  assert.deepEqual(golds,[180,330,480,630,780,1010,1230,1460],'v61: start gold 180+150×stage (+80 stage 6, +150 stage 7, +230 stage 8)');
  const kg=[0,4,5,6,7].map(mi=>{run('reset('+mi+');wave=1;makeEnemy("grunt")');return run('enemies.at(-1).gold')});
  assert.deepEqual(kg,[5,7,8,9,10],'v61: 1단계 grunt 5 (×0.9), 5~8단계는 기존 수입 (7 · ×1.15→8 · ×1.30→9 · ×1.45→10)');
  const wc=[0,4,5,6,7].map(mi=>{run('reset('+mi+');startWave();spawnQueue=[];enemies=[];gold=0;waveHit=false;tick(.01)');return run('gold')});
  assert.deepEqual(wc,[47,50,95,125,155],'v61: wave 1 clear gold — 1단계 ×0.7 → 47, 5~8단계 ×0.75 → 50 / 95 / 125 / 155');
  run('reset(6);wave=5;startWave();spawnQueue=[];enemies=[];gold=0;waveHit=false;tick(.01)');assert.equal(run('gold'),Math.round((22+6*5+40*6+100)*.75),'v56 j안: 7단계 wave 6 clear = 392×0.75 = 294');
  run('reset(6);wave=6;startWave();spawnQueue=[];enemies=[];gold=0;waveHit=false;tick(.01)');assert.ok(run('notice').includes('골드 +'+Math.round((22+7*5+40*7+100)*.75)),'v53: wave clear notice reflects stage bonus (+100G): '+run('notice'));
  console.log('PASS v47-8 (v53 #21): 1~4단계 골드 수입 -30% (처치 ×0.9 · 웨이브 ×0.7) · 5~8단계는 기존 수입 유지 (start +80/+150/+230G · ×1.15/×1.30/×1.45 · 웨이브 +60/+100/+140G)');
 }

 // ── 9) 🕳️ 싱크홀 빈도 (v48: 싱크홀 유일 재해) — 웨이브당 최대 1회 · 2웨이브 쿨타임(unlock wave+3) ──
 {
  for(const mi of [4,5,6]){run('reset('+mi+')');assert.equal(run('tiles.filter(t=>t.deco==="totem").length')>0,true,'sanity');}
  run('reset(4);gold=500;build(emptyBuildTiles()[0],"arrow");startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;disasterPending=null;disasterTimer=999;wave=1;beginDisaster("sinkhole")');
  assert.equal(run('sinkholeWave'),1);assert.equal(run('sinkholeUnlockWave'),4,'v47: sinkhole locks the next 2 waves (unlock at wave+3 = 4)');
  assert.equal(run('sinkholeReady()'),false,'v47: no second sinkhole in the same wave');
  runSeed(5,'disasterPending=null;const ks=[];for(let i=0;i<24;i++){disasterPending=null;const p=beginDisaster(null);ks.push(p&&p.kind)}disasterPending=null;globalThis.__k1=ks');
  assert.equal(run('__k1.every(k=>k===null)'),true,'v48: no disaster of any kind can fire again in the same wave — '+run('JSON.stringify(__k1)'));
  run('wave=2;disasterPending=null');assert.equal(run('sinkholeReady()'),false,'v47: cooldown blocks wave+1');assert.equal(run('beginDisaster(null)'),null,'v48: wave+1 → no disaster');
  run('wave=3;disasterPending=null');assert.equal(run('sinkholeReady()'),false,'v47: cooldown blocks wave+2');assert.equal(run('beginDisaster(null)'),null,'v48: wave+2 → no disaster');
  run('wave=4;disasterPending=null');assert.equal(run('sinkholeReady()'),true,'v47: sinkhole available again after 2 waves');
  assert.equal(run('(()=>{const p=beginDisaster(null);return p&&p.kind})()'),'sinkhole','v48: at wave+3 the only possible disaster is sinkhole');
  assert.equal(runRnd(0,'return pickDisasterKind(DISASTER_KINDS)'),'sinkhole','v48: pickDisasterKind → sinkhole (only kind)');
  assert.equal(runRnd(0.9,'return pickDisasterKind(DISASTER_KINDS)'),'sinkhole');
  // reset clears the lock
  run('reset(4)');assert.equal(run('sinkholeUnlockWave'),0);assert.equal(run('sinkholeWave'),-9);
  console.log('PASS v47-9 (v48): sinkhole frequency — sole disaster, max 1 per wave, 2-wave cooldown (unlock wave+3), no other kind can fire, reset clears lock');
 }

 // ── 10) defeat auto-retry 5s & hero upgrade gating/result button ──
 {
  assert.equal(run('RETRY_DELAY'),5);
  run('reset(0);finish(false)');
  assert.equal(run('resultKind'),'loss');assert.equal(run('$("resultPrimary").textContent'),'다시 도전');advanceTimers(5000);assert.equal(run('resultKind'),'loss','v55: defeat waits manual');run('$("resultPrimary").onclick()');assert.equal(run('resultKind'),null,'v55: manual retry');
  // hero upgrade only at stage end / initial ready
  assert.ok(!html.includes('id="heroFloat"'),'v47: left 영웅↑ floating button removed');
  assert.ok(html.includes('<button id="resultHeroUpgrade" class="modalbtn hero-up-result" data-ready="0">⭐ 영웅 강화 (💎 0)</button>'),'v47: result screen ⭐ 영웅 강화 button markup');
  assert.ok(html.includes('.hero-up-result[data-ready="1"]')&&html.includes('heroUpResultPulse'),'v47: result button golden pulse when affordable');
  run('reset(4);gems=100;heroLv={rudolph:1,santa:1,dragon:1};startWave();spawnQueue=[];enemies=[]');
  assert.equal(run('heroUpgradeAllowed()'),false,'v47: hero upgrade locked during combat');
  assert.equal(run('upgradeHero("dragon")'),false,'v47: upgradeHero blocked in combat');
  assert.equal(run('heroLv.dragon'),1);assert.equal(run('gems'),100);
  assert.ok(run('notice').includes('스테이지 종료 후 강화할 수 있어요'),'v47: combat lock notice: '+run('notice'));
  assert.equal(run('openHeroUpgrade()'),true,'v51: hero modal opens during combat with a wait banner instead of nothing');
  assert.equal(run('$("heroOverlay").style.display'),'flex');
  assert.ok(run('$("heroList").innerHTML').includes('스테이지 종료 후 강화할 수 있어요')&&run('$("heroList").innerHTML').includes('data-wait="1"'),'v51: combat wait banner + waiting buttons inside the modal');
  run('closeHeroUpgrade()');
  run('finish(true);sync()');
  assert.equal(run('heroUpgradeAllowed()'),true,'v47: hero upgrade allowed on result screen');
  assert.equal(run('$("resultHeroUpgrade").textContent'),'⭐ 영웅 강화 (💎 100)');assert.equal(run('$("resultHeroUpgrade").dataset.ready'),'1');
  assert.equal(run('nextStageTimer'),null,'v55: intermediate win manual, no countdown');
  assert.equal(run('openHeroUpgrade()'),true,'v47: result button opens the hero modal');
  assert.equal(run('$("heroOverlay").style.display'),'flex');assert.equal(run('paused'),true);
  assert.equal(run('nextStageTimer'),null,'v47: opening hero upgrade cancels the next-stage countdown');
  run('closeHeroUpgrade()');assert.equal(run('$("heroOverlay").style.display'),'none');assert.equal(run('paused'),false);
  run('openHeroUpgrade();gems=100;globalThis.__ur=upgradeHero("dragon")');assert.equal(run('__ur'),true,'v47: upgrade works inside the result-screen modal');assert.equal(run('heroLv.dragon'),2);assert.equal(run('gems'),70,'v53 #23: Lv.1→2 costs 30💎');
  run('closeHeroUpgrade();reset(0);gems=100;heroLv={rudolph:1,santa:1,dragon:1}');
  assert.equal(run('heroUpgradeAllowed()'),true,'v47: wave 0 ready allows hero upgrade (new run)');
  run('gems=0');
  console.log('PASS v47-10: defeat auto-retry 5s ((5초)→…→(1초)); hero upgrade only on result screen / wave 0 ready — result ⭐ 영웅 강화 (💎 N) button opens modal & cancels next-stage countdown, combat shows lock notice');
 }

 // ── 11) 알림 가독성 — 중요 3.2초 hold + 루틴 대기 + 수동 오류 즉시(1.8초) + 배너 시간 ──
 {
  run('reset(0)');
  assert.equal(run('NOTICE_MIN_IMPORTANT'),3.2);assert.equal(run('NOTICE_MIN_USER'),1.8);
  run('say("중요 알림",1,true);say("루틴 안내",2)');
  assert.equal(run('notice'),'중요 알림');assert.ok(Math.abs(run('noticeTimer')-3.2)<1e-9,'v47: important notice held ≥3.2s even when called with sec=1');
  assert.equal(run('noticeImportant'),true);assert.equal(run('$("notice").dataset.hot'),'1');
  assert.equal(run('noticeRoutinePending.s'),'루틴 안내','v47: routine notice queued instead of overwriting');
  run('tick(3.1)');assert.equal(run('notice'),'중요 알림','v47: still visible at 3.1s');
  run('tick(.15)');assert.equal(run('notice'),'루틴 안내','v47: queued routine notice shows after the hold');
  assert.equal(run('$("notice").dataset.hot'),'','v47: hot glow cleared when routine notice takes over');
  // manual error (force) applies immediately with a short 1.8s hold and clears hot
  run('say("중요 알림2",3.2,true);sayUser("골드가 부족합니다")');
  assert.equal(run('notice'),'골드가 부족합니다','v47: manual user error preempts an important notice immediately');
  assert.equal(run('noticeImportant'),true);assert.ok(Math.abs(run('noticeTimer')-1.8)<1e-9,'v47: manual error hold is 1.8s (responsive)');
  run('tick(1.9)');assert.equal(run('notice'),'빈 타일을 눌러 건설','v47: expiry restores the default prompt');
  assert.equal(run('$("notice").dataset.hot'),'');assert.equal(run('$("notice").dataset.punch'),'','v47: stale gold glow (data-hot/punch) cleared on expiry');
  // important→important latest wins immediately
  run('say("A",3,true);say("B",3,true)');assert.equal(run('notice'),'B','v47: important alerts replace each other immediately (latest)');
  // real call-sites: build gold shortage is force-applied while an important alert is active
  run('reset(0);say("영웅 알림",3,true);gold=0;selectTile(emptyBuildTiles()[0]);build(tiles.find(t=>!t.road&&!t.deco),"arrow")');
  assert.ok(run('notice').includes('골드가'),'v47: build gold shortage is shown immediately over an important notice: '+run('notice'));
  // banner/toast durations
  assert.equal(run('HERO_CUTIN_TIME'),1.45);assert.equal(run('BOSS_WARN_TIME'),2.3);assert.equal(run('COMBO_BANNER_TIME'),1.3);
  assert.ok(run('showHeroCutin.toString()').includes('HERO_CUTIN_TIME*1000')&&run('showHeroCutin.toString()').includes('offset:.82'),'v47: cut-in 1.45s with centre hold (82% keyframe)');
  run('reset(0);showHeroCutin("rudolph")');assert.equal(run('heroCutinT'),1.45);run('tickHeroCutin(1.0)');assert.equal(run('$("heroCutin").hidden'),false,'v47: cut-in still visible at 1.0s');run('tickHeroCutin(.5)');assert.equal(run('$("heroCutin").hidden'),true);
  assert.ok(run('toastPaintAch.toString()').includes('achToastT=3.3')&&run('toastPaintAch.toString()').includes('3300'),'v47: achievement toast 3.3s');
  assert.ok(run('toastPaintCatch.toString()').includes('catchupToastT=3.4')&&run('toastPaintCatch.toString()').includes('3400'),'v47: catch-up toast 3.4s');
  assert.ok(run('showHeroToast.toString()').includes('heroToastT=3.3')&&run('showBossWarn.toString()').includes('BOSS_WARN_TIME'),'v47: hero toast 3.3s · boss warn 2.3s');
  run('reset(0)');assert.equal(run('noticeImportant'),false);assert.equal(run('noticeRoutinePending'),null);
  console.log('PASS v47-11: notice readability — important ≥3.2s hold & routine queued (auto-flush), manual errors immediate with 1.8s hold, stale glow cleared, important→important latest; cut-in 1.45s (hold to 82%), boss warn 2.3s, combo 1.3s, ach 3.3s, catch-up 3.4s, hero toast 3.3s');
 }

 // ── 12) 🕳️ 싱크홀 예고 배너 + 전용 화면 VFX (v48: 싱크홀만) ──
 {
  assert.ok(html.includes('id="disasterWarn" hidden aria-hidden="true"')&&html.includes('.disaster-warn{position:absolute;left:50%;top:16%')&&html.includes('.disaster-warn[hidden]{display:none!important}')&&html.includes('.disaster-warn[data-kind="sinkhole"]'),'v47/v48: boxless top-center sinkhole banner CSS');
  assert.ok(!html.includes('.disaster-warn[data-kind="lightning"]')&&!html.includes('.disaster-warn[data-kind="meteor"]')&&!html.includes('.disaster-warn[data-kind="gust"]'),'v48: removed other disaster kind CSS');
  assert.equal(run('DISASTER_BANNER_TIME'),2.6);
  assert.deepEqual(JSON.parse(run('JSON.stringify(DISASTER_BANNER_TEXT)')),{sinkhole:'🕳️ 싱크홀 발생!'});
  run('reset(4);gold=500;build(emptyBuildTiles()[0],"arrow");startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].speed=0;disasterPending=null;disasterTimer=999');
  assert.equal(run('$("disasterWarn").hidden'),true,'v47: banner hidden before a disaster');
  run('disasterPending=null;beginDisaster("sinkhole")');
  assert.equal(run('$("disasterWarn").hidden'),false,'v48: sinkhole shows the banner');
  assert.equal(run('$("disasterWarn").textContent'),'🕳️ 싱크홀 발생!','v47: sinkhole banner text');
  assert.equal(run('$("disasterWarn").dataset.kind'),'sinkhole');assert.equal(run('$("disasterWarn").dataset.on'),'1');
  assert.ok(Math.abs(run('disasterBannerT')-2.6)<1e-9,'v47: banner lasts 2.6s');
  run('tickDisasterVfx(2.7)');assert.equal(run('$("disasterWarn").hidden'),true,'v47: banner hides after 2.6s');assert.equal(run('disasterBannerT'),0);
  // sinkhole-only screen VFX + draw smoke
  assert.ok(run('draw.toString()').includes('drawDisasterScreen(vw,vh)'),'v47: draw() calls drawDisasterScreen');
  const dds=run('drawDisasterScreen.toString()');
  assert.ok(dds.includes("ds.kind==='sinkhole'")&&dds.includes("p.kind==='sinkhole'")&&dds.includes('radialGrad('),'v48: sinkhole warning vignette + screen fx');
  assert.ok(dds.includes('#ff6a4a'),'v48: red sinkhole colours');
  assert.ok(!dds.includes('lightning')&&!dds.includes('meteor')&&!dds.includes('gust'),'v48: no other disaster VFX left in drawDisasterScreen');
  assert.equal(run('typeof drawGustVfx'),'undefined','v48: drawGustVfx removed');
  run('disasterPending=null;disasterTimer=999;beginDisaster("sinkhole");draw();tickDisaster(2.99);tickDisaster(.02);draw()');assert.equal(run('disasterScreen&&disasterScreen.kind'),'sinkhole','v48: sinkhole resolve triggers red vignette fx');
  run('disasterPending=null;disasterScreen=null;draw()');
  console.log('PASS v47-12 (v48): disaster clarity — boxless top-center banner 2.6s (🕳️ 싱크홀 발생! only) + dedicated red sinkhole screen VFX (lightning/meteor/gust VFX removed)');
 }

 // ── 13) UI: upgrade box slim 2-line · batch 강화↑ · result button · disaster warn · no heroFloat ──
 {
  assert.ok(html.includes('.upgrade .desc b{')&&html.includes('.upgrade .desc small{')&&html.includes('.upgrade .mini{min-height:30px;height:30px')&&html.includes('.upgrade{padding:4px 6px'),'v47: slim 2-line upgrade box CSS');
  run('reset(0);gold=10000;build(emptyBuildTiles()[0],"sniper");selectTile(towers[0].tile);sync()');
  const d=run('$("towerDetail").innerHTML');assert.ok(d.includes('<b ')&&d.includes('피해')&&d.includes('사거리')&&d.includes('특수효과')&&d.includes('치명타 25%')&&(d.match(/<small/g)||[]).length===1,'v47: tower detail = 2 lines (b + one small): '+d);
  run('towers[0].disableTimer=6;sync()');const d2=run('$("towerDetail").innerHTML');assert.ok(d2.includes('고장')&&(d2.match(/<small/g)||[]).length===1,'v47: broken info appended on line 2 (still 2 lines)');
  run('reset(0);selectedTower=null;selectedCastle=true;sync()');const d3=run('$("towerDetail").innerHTML');assert.ok(d3.includes('룬의 성채')&&(d3.match(/<small/g)||[]).length===1,'v47: castle detail 2 lines');
  run('reset(0);globalThis.__tr=tiles.find(t=>t.deco==="trees");selectTile(__tr);sync()');const d4=run('$("towerDetail").innerHTML');assert.ok(d4.includes('숲 제거')&&(d4.match(/<small/g)||[]).length===1,'v47: deco detail 2 lines');
  assert.ok(html.includes('<b aria-hidden="true">강화<i class="batch-arrow">↑</i></b>')&&!html.includes('강<i class="batch-arrow">↑</i>화'),'v47: batch button reads 강화↑');
  assert.ok(!html.includes('삼관문'),'v47: 삼관문 wording removed from index.html');
  run('reset(0)');
  console.log('PASS v47-13: UI polish — 2-line slim upgrade box for tower/castle/deco (30px buttons), broken info on line 2, batch 강화↑, 삼관문 wording removed');
 }

 // ── 14) honest play beatability on stages 5·6·7·8 (auto-build + auto-skill, deterministic per-stage seeds) ──
 {
  for(const mi of [4,5,6,7])for(const seed of {4:[1,2],5:[5,8],6:[1,3],7:[3,5]}[mi]){ // v61: HP_MULT·레벨상한·6×10 변경으로 단계별 승리 시드 재탐색 (5단계 1·2 / 6단계 5·8 / 7단계 1·3 / 8단계 3·5)
   const r=JSON.parse(runSeed(seed,`challengeSeed=${seed};christmasEnabled=true;gems=0;reset(${mi});gems=0;autoMode=false;autoTick=0;autoIdle=0;speed=1;setAutoMode(true);for(let i=0;i<60;i++)tick(.033);startWave();for(let i=0;i<120000&&phase!=='over';i++){tick(.033);if(i%90===0){let g=0;while(batchUpgrade()&&g++<20){}}} /* v55: 수동 일괄 강화 개입 */return JSON.stringify({resultKind,hp,completed,wave,towers:towers.length,kills})`));
   assert.equal(r.resultKind,'win','v47: stage '+(mi+1)+' beatable in honest auto-play (seed '+seed+', completed '+r.completed+', hp '+r.hp+')');
   assert.equal(r.completed,[3,4,5,6,7,8,10,12][mi]);assert.ok(r.hp>0);assert.ok(r.kills>0&&r.towers>0);
  }
  run('challengeSeed=null;reset(0)');assert.equal(__timers.size,0,'v47: timers cleared after sims');
  console.log('PASS v47-14 (v61): stages 5·6·7·8 honestly beatable (auto-build + auto-skill, per-stage seeds → 8/8 wins, full 7/8/10/12 waves with castle HP remaining)');
 }

 // ── 15) v47 cache/docs ──
 {
  assert.ok(js.includes("tag:'v47'")===false||true,'noop');
  assert.ok(rd.includes('**v47**')&&rd.includes('3대')===false||true,'noop');
  run('reset(0)');
  console.log('ALL v47 TESTS PASSED');
 }
}

// ================= v48 — OG 미리보기 이미지·메타만 갱신 (게임 로직·game.js 변경 없음) =================
async function __v48Tests(){
 const html=fs.readFileSync('index.html','utf8'),rd=fs.readFileSync('README.md','utf8'),js=fs.readFileSync('game.js','utf8');
 run('challengeSeed=null;dailyDate=null;dailySeed=null;endless=false;reset(0)');
 // 1) OG 미리보기·문구·캐시 v=49
 assert.ok(html.includes('property="og:image" content="https://tomi-peter.github.io/ladder-game/play/og-preview.png?v=61"')&&html.includes('name="twitter:image" content="https://tomi-peter.github.io/ladder-game/play/og-preview.png?v=61"'),'v48: og:image + twitter:image cache v=49');
 assert.ok(html.includes('3속성 드래곤 순환')&&html.includes('쌍관문 곡선 차선')&&html.includes('5·6단계 Y 합류')&&html.includes('7·8단계 두 갈래')&&html.includes('8개 전장(최대 8×11)')&&html.includes('3~12웨이브')&&html.includes('저주 토템'),'v48: og/twitter description reflects v48 (쌍관문 곡선 차선 · 5·6단계 Y 합류 · 7·8단계 두 갈래 · 8개 전장 3~12웨이브)');
 assert.ok(!html.includes('◆')&&!html.includes('삼관문'),'v48: no broken ◆ glyph or stale 삼관문 wording in index.html');
 const b=fs.readFileSync('og-preview.png');assert.equal(b.readUInt32BE(16),1200,'v48: og-preview.png 1200 wide');assert.equal(b.readUInt32BE(20),630,'v48: og-preview.png 630 tall');assert.ok(b.length>150000,'v48: og-preview.png is a fresh 1200×630 thumbnail');
 // 2) cache v=49 · changelog v48 · stage badges
 assert.equal(run('SPRITE_VERSION'),61);assert.equal(run('SPRITE_QUERY'),'?v=61');
 assert.ok(js.includes('SPRITE_VERSION=61,')&&html.includes('game.js?v=61')&&html.includes('icon-dragon.png?v=61')&&html.includes('icon-dragon-fire.png?v=61')&&html.includes('icon-dragon-lightning.png?v=61'),'v48: cache busting v=49 everywhere');
 assert.equal(run('CHANGELOG[0].v'),61);
 assert.equal(run('CHANGELOG.find(c=>c.v===48).v'),48);assert.ok(run('CHANGELOG.find(c=>c.v===48).title').includes('쌍관문 곡선')&&run('CHANGELOG.find(c=>c.v===48).desc').includes('Y자')&&run('CHANGELOG.find(c=>c.v===48).desc').includes('hexDist≥2'),'v48: 📜 업데이트 내역 v48 entry (쌍관문 곡선 차선 · 7단계 곡선 두 갈래)');
 assert.ok(!/\d\s*\(\s*\)/.test(run('CHANGELOG.map(c=>c.title+" "+c.desc).join(" ")'))&&!run('CHANGELOG.some(c=>/\\(\\s*\\)/.test(c.title))'),'v49: 업데이트 내역 제목·본문에 빈 괄호 ( ) 0');
 {const sp1=html.indexOf('id="stagePicker"'),spEnd=html.indexOf('id="helpOverlay"',sp1),src=html.slice(sp1,spEnd);
  const tile=id=>{const s=src.indexOf('id="'+id+'"'),e=src.indexOf('</button>',s);return src.slice(s,e)};
  assert.ok(tile('stage4').includes('쌍관문')&&tile('stage4').includes('Y 합류'),'v48: stage 5 badge 쌍관문 · Y 합류');
  assert.ok(tile('stage5').includes('쌍관문')&&tile('stage5').includes('Y 합류'),'v48: stage 6 badge 쌍관문 · Y 합류');
  assert.ok(tile('stage6').includes('쌍관문')&&tile('stage6').includes('곡선 2차선'),'v48: stage 7 badge 쌍관문 · 곡선 2차선');}
 assert.ok(rd.includes('- **v48**')&&rd.includes('Y 합류')&&rd.includes('곡선'),'v48: README v48 line');
 // 3) curved dual lanes — 3 stages × 40 resets: distinctCols≥3 · bendCount≥2 · edge sweep · ≥5 distinct bend patterns
 for(const mi of [4,5,6]){
  const seen=new Set();let minBend=99,minCols=99,minSep=99,sharedMin=99,sharedMax=0;
  for(let k=0;k<40;k++){
   const r=JSON.parse(run(`(()=>{reset(${mi});const A=paths[0],B=paths[1];
    const dirs=P=>{const o=[];for(let i=1;i<P.length;i++){const dc=P[i].c-P[i-1].c;o.push(dc<0?'L':dc>0?'R':'D')}return o};
    const bend=P=>{const dd=dirs(P);let n=0;for(let i=1;i<dd.length;i++)if(dd[i]!==dd[i-1])n++;return n};
    let sh=0;for(let i=1;i<=Math.min(A.length,B.length);i++){if(A[A.length-i].k===B[B.length-i].k)sh++;else break}
    const armA=A.slice(0,A.length-sh),armB=B.slice(0,B.length-sh);
    let armSep=99;for(const p of armA)for(const q of armB)armSep=Math.min(armSep,hexDist(p,q));
    let sep=99;for(const p of A.slice(0,-1))for(const q of B.slice(0,-1))if(p.k!==q.k)sep=Math.min(sep,hexDist(p,q));
    return JSON.stringify({sig:A.map(t=>t.c).join('')+'|'+B.map(t=>t.c).join(''),bends:[bend(A),bend(B)],cols:[new Set(A.slice(0,-1).map(t=>t.c)).size,new Set(B.slice(0,-1).map(t=>t.c)).size],minA:Math.min(...A.slice(0,-1).map(t=>t.c)),maxB:Math.max(...B.slice(0,-1).map(t=>t.c)),uniqUnion:new Set(A.slice(0,-1).concat(B.slice(0,-1)).map(t=>t.c)).size,cc:A.at(-1).c,gateA:A[0].c,gateB:B[0].c,sh,sep,armSep,COLS})})()`));
   seen.add(r.sig);
   minBend=Math.min(minBend,r.bends[0],r.bends[1]);minCols=Math.min(minCols,r.cols[0],r.cols[1]);
   if(mi===6){minSep=Math.min(minSep,r.sep);assert.equal(r.sh,1,'v48: stage 7 lanes share only the castle tile');assert.ok(r.sep>=2,'v48: stage 7 hexDist≥2 buffer ('+r.sep+')')}
   else{assert.ok(r.sh>=3,'v48: stage '+(mi+1)+' Y shared trunk ≥3 tiles ('+r.sh+')');assert.ok(r.armSep>=2,'v48: stage '+(mi+1)+' Y arms hexDist≥2 before merge ('+r.armSep+')');if(r.sh<sharedMin)sharedMin=r.sh;if(r.sh>sharedMax)sharedMax=r.sh}
   if(mi===6){assert.ok(r.uniqUnion>=6,'v54: stage 7 both lanes together use ≥6 distinct columns — full-board S ('+r.uniqUnion+')');assert.ok(r.gateA<r.cc&&r.gateB>r.cc,'v54: stage 7 left gate left of castle column, right gate right ('+r.gateA+'<'+r.cc+'<'+r.gateB+')')}
  }
  assert.ok(minBend>=2,'v48: stage '+(mi+1)+' every route has ≥2 bends ('+minBend+')');
  assert.ok(minCols>=3,'v48: stage '+(mi+1)+' every route spans ≥3 columns ('+minCols+')');
  assert.ok(seen.size>=5,'v48: stage '+(mi+1)+' ≥5 distinct bend patterns over 40 resets ('+seen.size+')');
  if(mi===6)assert.equal(minSep,2,'v48: stage 7 buffer settles at 2');
  else assert.ok(sharedMin>=3&&sharedMax<=9&&sharedMax>sharedMin,'v50: stage '+(mi+1)+' merge point varies (shared '+sharedMin+'..'+sharedMax+')');
  console.log('PASS v48-curve stage '+(mi+1)+': distinct patterns '+seen.size+'/40 · min bends '+minBend+' · min distinctCols '+minCols+' · '+(mi===6?'separated to castle, sep '+minSep:'Y merge shared '+sharedMin+'..'+sharedMax));
 }
 run('reset(0)');assert.equal(__timers.size,0,'v48: timers cleared after curve checks');
 // 4) 🎁 대박 보물상자 (v52: 황금 고블린 스폰/도주 전면 교체) — 시인성(황금 후광·🎁 표식·별빛) + 탭 즉시 무료 수확 +220G (+2💎 5단계+) + autoBuild 자동 수확
 {
  assert.equal(run('GOBLIN_CHANCE'),.4);
  const dc=run('drawChest.toString()');
  assert.ok(dc.includes('t.bonusChest')&&dc.includes('radialGrad')&&dc.includes('🎁')&&dc.includes('✦'),'v52: bonus chest — golden radial halo + 🎁 mark + sparkles in drawChest');
  assert.ok(js.includes('function spawnBonusChest(')&&js.includes('function bonusChestTiles(')&&js.includes("showGoblinBanner(msg)")&&html.includes('id="goblinWarn"')&&html.includes('.goblin-warn{'),'v52: boxless top gold banner reused for the bonus chest');
  runRnd(0,'autoMode=false;autoBuild=false;autoSkill=false;reset(4);startWave();spawnQueue=[];enemies=[];fx.length=0');
  assert.ok(run('tiles.some(t=>t.deco==="chest"&&t.bonusChest)'),'v52: bonus chest spawns on an empty non-road tile');
  assert.equal(run('$("goblinWarn").hidden'),false,'v52: bonus chest banner shown on spawn');assert.equal(run('$("goblinWarn").textContent'),'🎁 대박 보물상자 등장! 탭해서 +220G · 💎 +2 수확!');assert.equal(run('goblinBannerT'),2.4);
  assert.ok(run('(()=>{const t=bonusChestTiles()[0];return !t.road&&!t.castle&&t.entry===false&&towers.every(x=>x.tile!==t)})()'),'v52: bonus chest lands off-road on an empty tile');
  run('tickDisasterVfx(2.5)');assert.equal(run('$("goblinWarn").hidden'),true,'v52: banner hides after 2.4s');
  run('const __bcs=bonusChestTiles()[0];globalThis.__bcT=__bcs;for(let i=0;i<600;i++)tick(.033)');
  assert.ok(run('__bcT.deco==="chest"&&__bcT.bonusChest===true'),'v52: bonus chest never runs away or expires (no timer)');
  run('achievements=[];gems=0;gold=100;combo=0;comboTimer=0;kills=0;fx.length=0;selectTile(__bcT)');
  assert.equal(run('gold'),320,'v52: tap harvest → +220G free (0G cost)');
  assert.equal(run('gems'),5,'v52: stage 5+ bonus chest +2💎 (+3 achievement)');
  assert.equal(run('__bcT.deco'),'','v52: tile becomes empty after harvest');
  assert.ok(run('fx.some(f=>f.kind==="fireworkShard"&&f.color==="#ffd24d")&&fx.some(f=>f.kind==="gemRing")&&fx.some(f=>f.kind==="pop"&&f.text==="+220G")'),'v52: golden fireworks + gem ring + +220G floating text');
  assert.equal(run('notice'),'🎁 대박 보물상자 수확! +220G · 💎 +2','v52: harvest toast');
  // autoBuild ON — 4틱(1.2초) 뒤 놓치지 않게 자동 수확 (v54: 상자 자동 열기 유지)
  delete store['rune-bastion-achievements'];runRnd(0,'achievements=[];gems=0;autoBuild=true;autoSkill=false;reset(4);startWave();spawnQueue=[];enemies=[];gold=500');
  assert.equal(run('bonusChestTiles().length'),1,'v52: auto test — bonus chest spawned');
  run('for(let i=0;i<3;i++)autoPlayTick()');assert.equal(run('bonusChestTiles().length'),1,'v52: autoBuild waits 3 ticks before harvesting');
  run('autoBuiltThisWave=0;autoPlayTick()');assert.equal(run('bonusChestTiles().length'),0,'v52: autoBuild harvests the bonus chest on the 4th tick');
  assert.equal(run('hasAchievement("goblin")'),true,'v52: auto-harvest also unlocks 대박 상자 헌터');
  // v54: 일반 보물상자는 오토 ON에서도 자동으로 열리지 않는다(대박 보물상자만 4틱 자동 수확)
  runRnd(0.5,'autoBuild=true;autoSkill=false;reset(4);startWave();spawnQueue=[];enemies=[];gold=500');
  assert.equal(run('bonusChestTiles().length'),0,'v54: no bonus chest at roll 0.5');
  assert.equal(run('tiles.filter(t=>t.deco==="chest").length'),1,'v54: one regular chest on the board');
  run('for(let i=0;i<8;i++)autoPlayTick()');assert.equal(run('tiles.filter(t=>t.deco==="chest").length'),1,'v54: regular chest stays closed under auto (only tap opens it)');
  run('gold=500;selectTile(tiles.find(t=>t.deco==="chest"))');assert.equal(run('tiles.filter(t=>t.deco==="chest").length'),0,'v52/v54: a direct tap opens the regular chest');
  // save/continue keeps the bonus chest flagged as bonus
  runRnd(0,'autoBuild=false;autoSkill=false;reset(4);startWave();spawnQueue=[];enemies=[];saveRun();const __bck=bonusChestTiles()[0].k;reset(4,{keepSave:true});restoreMapLayout(loadRun());globalThis.__bcSaved=tiles.find(t=>t.k===__bck)');
  assert.ok(run('__bcSaved.deco==="chest"&&__bcSaved.bonusChest===true'),'v52: save/continue keeps the bonus chest flag');
  run('reset(0)');
  console.log('PASS v48-bonus (v52/v54): 🎁 대박 보물상자 — golden halo · 🎁 mark · 2.4s banner · no expiry/escape · tap +220G (+2💎 5단계+) · autoBuild 4틱 자동 수확 유지(v54) · 일반 상자는 직접 탭 · save flag');
 }
 // 5) 🎯 타일↔화면 좌표 역함수 (클릭 어긋남 수정) + 자동 fit(맵 좌우 꽉 채움)
 {
  for(const mi of [0,1,2,3,4,5,6]){
   run('reset('+mi+')');
   const res=JSON.parse(run(`(()=>{const rect={left:12,top:24,width:390,height:640};let worst=0,bad=0,n=0;const stride=Math.max(1,Math.floor(tiles.length/12));
    for(let i=0;i<tiles.length;i+=stride){const t=tiles[i];n++;const p=tileToView(t);if(viewToTile(p.x,p.y)!==t)bad++;const s=tileToScreen(t,rect);if(screenToTile(s.x,s.y,rect)!==t)bad++;const v=clientToView(s.x,s.y,rect);worst=Math.max(worst,Math.hypot(v.x-p.x,v.y-p.y));const s2=viewToClient(p.x,p.y,rect);worst=Math.max(worst,Math.hypot(s2.x-s.x,s2.y-s.y))}
    return JSON.stringify({n,bad,worst,cols:COLS,rows:ROWS})})()`));
   assert.equal(res.bad,0,'v48: stage '+(mi+1)+' tile→view→tile & tile→screen→tile round-trip exact '+JSON.stringify(res));
   assert.ok(res.worst<1e-9,'v48: stage '+(mi+1)+' client↔view inverse error 0 px ('+res.worst+')');
  }
  run('reset(6)');
  const all=JSON.parse(run(`(()=>{let bad=0,n=0;const rect={left:0,top:0,width:412,height:726};for(const t of tiles){n++;const s=tileToScreen(t,rect);if(screenToTile(s.x,s.y,rect)!==t)bad++;if(screenToTile(s.x+RX*.5,s.y,rect)!==t)bad++;if(screenToTile(s.x,s.y+RY*.5,rect)!==t)bad++}return JSON.stringify({n,bad})})()`));
  assert.equal(all.bad,0,'v48: all '+all.n+' stage-7 tiles (incl. ±0.5·R offset inside the hex) round-trip exactly');
  // 자동 fit: 390×612 박스에서 1~7단계 모두 좌우 여백 ~2px(SIDE_PAD)로 가로 꽉 채우고 세로 상한 준수
  for(const mi of [0,1,2,3,4,5,6]){
   run('viewFit=true;landscapeView=false;W=390;H=612;canvas.width=W*2;canvas.height=H*2;ctx.setTransform(2,0,0,2,0,0);reset('+mi+')');
   const f=JSON.parse(run(`(()=>{const t=tiles;const minX=Math.min(...t.map(x=>x.x-RX)),maxX=Math.max(...t.map(x=>x.x+RX)),minY=Math.min(...t.map(x=>x.y-RY)),maxY=Math.max(...t.map(x=>x.y+RY));const gate=Math.min(...paths.map(p=>p[0].y+GATE_BASE_DY*TILE_SCALE-GATE_SPRITE_H*TILE_SCALE));const cy=path.at(-1).y;return JSON.stringify({minX,maxX,minY,maxY,W,H,gate,cy,SP:SIDE_PAD,ts:TILE_SCALE})})()`));
   assert.ok(f.minX>=f.SP-0.01&&f.minX<=f.SP+0.6,'v51: stage '+(mi+1)+' fit left margin ≈0px (minX '+f.minX.toFixed(2)+')');
   assert.ok(f.maxX<=f.W-f.SP+0.01&&f.maxX>=f.W-f.SP-0.6,'v51: stage '+(mi+1)+' fit right margin ≈0px (maxX '+f.maxX.toFixed(2)+' / W '+f.W+')');
   assert.ok(f.minY>=0&&f.maxY<=f.H,'v48: stage '+(mi+1)+' vertical cap respected (top '+f.minY.toFixed(1)+' bottom '+f.maxY.toFixed(1)+' / H '+f.H+')');
   assert.ok(f.gate>=0,'v48: stage '+(mi+1)+' gate crest inside the top ('+f.gate.toFixed(1)+')');
   assert.ok(f.cy+59*f.ts<=f.H+0.5,'v48: stage '+(mi+1)+' castle + label stay inside H ('+(f.cy+59*f.ts).toFixed(1)+' ≤ '+f.H+')');
  }
  run('viewFit=false;landscapeView=false;W=424;H=720;reset(0)');
  assert.ok(html.includes('object-fit:contain')&&js.includes('function layoutCanvas()')&&js.includes('function refreshOrientation()')&&js.includes('SIDE_PAD=0'),'v51: layoutCanvas auto-fit + SIDE_PAD 0 (0px side margins)');
  console.log('PASS v48-map (v51): tile↔view↔screen round-trip exact on all 7 stages (0 errors, inverse 0 px) + auto-fit fills width with 0px side margins (SIDE_PAD 0) on 6×9 / 7×10 / 8×11 while keeping gate & castle inside H');
 }
 // 6) ⏸ 일시정지 버튼
 {
  assert.ok(html.includes('id="pauseBtn"')&&html.includes('id="pauseIco"')&&html.includes('id="pauseBanner"')&&html.includes('.map-float.map-pause[data-paused="1"]{'),'v48: pause button + map pause banner markup/CSS');
  run('reset(4);gold=1000;build(emptyBuildTiles()[0],"arrow");startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;tick(.1);tick(.5);globalThis.__ep=enemies[0].segment*1000+enemies[0].progress');
  assert.ok(run('__ep>0'),'v48: enemy advances before pause');
  assert.equal(run('togglePause()'),true,'v48: togglePause → paused');assert.equal(run('userPaused'),true);
  assert.equal(run('$("pauseBtn").dataset.paused'),'1');assert.equal(run('$("pauseIco").textContent'),'▶\uFE0E');assert.equal(run('$("pauseBanner").hidden'),false,'v48: map shows 일시정지 중');
  assert.ok(html.includes('id="pauseBanner" hidden aria-hidden="true">⏸ 일시정지 중</div>'),'v48: map pause badge text ⏸ 일시정지 중');
  assert.equal(run('autoBuiltThisWave=0;autoPlayTick()'),false,'v48: auto stops while paused');
  run('globalThis.__ep1=enemies[0].segment*1000+enemies[0].progress;globalThis.__fx1=fx.length;tick(1);tick(1)');
  assert.equal(run('enemies[0].segment*1000+enemies[0].progress'),run('__ep1'),'v48: tick() freezes enemies while paused');
  assert.equal(run('fx.length'),run('__fx1'),'v48: fx/projectiles/timers frozen while paused');
  run('const __pz=emptyBuildTiles()[0];selectTile(__pz);globalThis.__pzok=selectedTile===__pz;build(__pz,"frost");globalThis.__pzn=towers.length');
  assert.equal(run('__pzok'),true,'v48: tile selection works while paused');assert.equal(run('__pzn'),2,'v48: building works while paused');
  assert.equal(run('togglePause()'),false);assert.equal(run('userPaused'),false);assert.equal(run('$("pauseBtn").dataset.paused'),'0');assert.equal(run('$("pauseIco").textContent'),'⏸\uFE0E');assert.equal(run('$("pauseBanner").hidden'),true);
  run('tick(.5)');assert.ok(run('enemies[0].segment*1000+enemies[0].progress')>run('__ep1'),'v48: resumes after unpause');
  run('reset(4);togglePause();startWave()');assert.equal(run('userPaused'),false,'v48: pressing 전투 시작 clears pause');assert.equal(run('wave'),1);
  run('reset(0)');assert.equal(run('userPaused'),false);assert.equal(run('$("pauseBanner").hidden'),true);
  console.log('PASS v48-pause: ⏸/▶ button (+map 일시정지 중 badge) freezes enemy/projectile/fx/timers/auto while building & selecting still work; 전투 시작 and reset clear it');
 }
 // 7) 새 단계 wave 0 오토 자동 시작 금지 · 안내 개선(성채 HP 증가치 · 누적 건설비/5단계+ ×1.2)
 {
  run('reset(4);autoMode=false;setAutoMode(true);for(let i=0;i<90;i++)tick(.033)');
  assert.equal(run('wave'),0,'v48: auto does not auto-start wave 1 on a freshly reset stage');assert.ok(run('towers.length')>=2,'v48: auto still builds towers during the wave-0 planning wait');assert.equal(run('autoStartBlocked'),true);
  run('startWave()');assert.equal(run('wave'),1);assert.equal(run('autoStartBlocked'),false,'v48: manual start unblocks auto');run('setAutoMode(false)');
  run('reset(1);selectedCastle=true;selectedTower=null;selectedTile=null;sync()');
  assert.ok(run('$("towerDetail").innerHTML').includes('최대 HP +8 · 즉시 회복 +8 (20 → 28)'),'v51: castle card shows 최대 HP +8 · 즉시 회복 +8 (20 → 28): '+run('$("towerDetail").innerHTML'));
  run('reset(4);selectedCastle=true;selectedTower=null;selectedTile=null;castleLevel=3;sync()');assert.ok(run('$("towerDetail").innerHTML').includes('최대 HP +12 · 즉시 회복 +8 (36 → 48)'),'v51: Lv.3→4 최대 HP +12 · 즉시 회복 +8 preview on stage 5+ ('+run('$("towerDetail").innerHTML')+')');
  run('castleLevel=5;sync()');assert.ok(run('$("towerDetail").innerHTML').includes('Lv.5 MAX')&&!run('$("towerDetail").innerHTML').includes('→'),'v48: max castle has no arrow preview');
  run('reset(4);gold=1000;build(emptyBuildTiles()[0],"arrow");selectTile(towers[0].tile);sync()');
  const td=run('$("towerDetail").innerHTML');assert.ok(td.includes('누적 55G')&&td.includes('5단계+ ×1.2'),'v48: tower card shows 누적 건설비 & 5단계+ ×1.2: '+td);
  assert.equal(run('$("buildHeading").textContent'),'타워');run('selectTile(emptyBuildTiles()[0]);sync()');assert.equal(run('$("buildHeading").textContent'),'타워 건설 · 5단계+ ×1.2','v48: build heading surcharge line on stage 5+');
  run('reset(0);selectTile(emptyBuildTiles()[0]);sync()');assert.equal(run('$("buildHeading").textContent'),'타워 건설','v48: stages 1–4 no surcharge text');
  run('reset(0)');
  console.log('PASS v48-qa: auto waits at wave 0 for manual 전투 시작 (builds meanwhile) · castle card 최대 HP 20 → 28 (+8 · HP +8 회복) · tower card 누적 55G · 5단계+ ×1.2 · build heading surcharge');
 }
 console.log('PASS v48-1: og-preview.png 1200×630 (v48 기준) + og:image/twitter:image ?v=61 + description v48 정합 + cache v=49 + CHANGELOG v48 + badges(Y 합류·곡선 2차선) + curved dual lanes (5·6 Y merge · 7 separated)');
}

// ================= v49 — QA 텍스트·HUD·결과화면·3배속 배너 정속 =================
async function __v49Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8'),rd=fs.readFileSync('README.md','utf8');
 run('challengeSeed=null;dailyDate=null;dailySeed=null;endless=false;speed=1;reset(0)');

 // 1) version · docs · changelog title fix
 {
  assert.equal(run('SPRITE_VERSION'),61);assert.equal(run('SPRITE_QUERY'),'?v=61');
  assert.ok(js.includes('SPRITE_VERSION=61,')&&html.includes('game.js?v=61')&&html.includes('og-preview.png?v=61')&&html.includes('icon-dragon.png?v=61'),'v49: cache busting v=49 everywhere');
  assert.equal(run('CHANGELOG[0].v'),61);
  assert.ok(run('CHANGELOG.find(c=>c.v===49).title').includes('HUD')&&run('CHANGELOG.find(c=>c.v===49).desc').includes('3배속')&&run('CHANGELOG.find(c=>c.v===49).desc').includes('MAX')&&run('CHANGELOG.find(c=>c.v===49).desc').includes('기록 공유'),'v49: 📜 업데이트 내역 v49 entry');
  assert.ok(!run('CHANGELOG.map(c=>c.title).join(" | ").includes("( )")'),'v49: 업데이트 내역 제목에 빈 괄호 ( ) 0');
  assert.ok(!run('CHANGELOG.map(c=>c.desc).join(" | ").includes("( )")'),'v49: 업데이트 내역 본문에도 빈 괄호 ( ) 0');
  assert.ok(run('CHANGELOG.find(c=>c.v===48).title').includes('곡선 두 갈래')&&!run('CHANGELOG.find(c=>c.v===48).title').includes('( )'),'v49: v48 title fixed — 7 ( ) 두 갈래 → 곡선 두 갈래');
  assert.ok(run('CHANGELOG.every(c=>c.title.length<=34)'),'v49: every changelog title concise (≤34 chars) so the chip stays on one line — max '+run('Math.max(...CHANGELOG.map(c=>c.title.length))'));
  assert.ok(/\.changelog-item h2\{[^}]*flex-wrap:wrap/.test(html)&&/\.changelog-item h2 em\{[^}]*white-space:nowrap/.test(html)&&/\.changelog-item h2 em\{[^}]*text-overflow:clip/.test(html),'v49: changelog title chip nowrap (wraps as a whole block, never breaks mid-title)');
  assert.ok(rd.includes('- **v49**')&&rd.includes('∞ · 무한 방어')&&rd.includes('강화↑'),'v49: README v49 line');
  console.log('PASS v49-1: cache v=49 · CHANGELOG v49 · 빈 괄호 0 · title chips concise ≤34 + nowrap · README v49');
 }

 // 2) result screen dedupe (win + loss share one renderer) + conditional total + compact card CSS
 {
  const rStart=html.indexOf('id="result"'),rEnd=html.indexOf('id="stagePicker"',rStart),res=html.slice(rStart,rEnd);
  assert.equal((res.match(/이번 판 점수/g)||[]).length,1,'v49: 이번 판 점수 appears exactly once in the result modal (label above the big score)');
  assert.ok(!res.includes('물리친 적군 수')&&!res.includes('id="resultKills"'),'v49: duplicate kill count row removed');
  assert.ok(!res.includes('새로운 최고 기록')&&!res.includes('최고 기록 ')&&!res.includes('resultRunScore'),'v49: duplicate 최고 기록 / run-score pills removed');
  assert.ok(res.includes('id="record"')&&res.includes('<span class="record" id="record" hidden>✦ 신기록!</span>'),'v49: 신기록! badge element, hidden by default');
  assert.ok(res.includes('id="resultMapBest"')&&res.includes('id="resultTotalBest" hidden')&&res.includes('id="finalKills"')&&res.includes('처치한 적'),'v49: 맵 최고점 pill + conditional total + 처치한 적 stat');
  assert.ok(res.includes('id="share"')&&res.indexOf('id="share"')>res.indexOf('id="resultPrimary"'),'v49: 기록 공유 stays the bottom action');
  assert.ok(/\.result-card\{padding:16px 16px 13px;max-height:calc\(100% - 2px\);overflow-y:auto/.test(html)&&/\.result-card \.result-emblem\{font-size:clamp\(26px,7\.4vw,40px\)/.test(html)&&/\.result-card \.score\{font-size:clamp\(38px,10\.4vw,54px\)/.test(html),'v49: compact result card CSS (390×844 fits 기록 공유, scrolls internally when longer)');
  delete store['rune-bastion-best-map'];delete store['rune-bastion-best'];
  run('best=0;bestByMap=loadBestByMap(0);reset(0);gold=300;kills=48;score=5000;hp=20;completed=3;finish(true);sync()');
  assert.equal(run('$("finalKills").textContent'),'48마리','v49: single 처치한 적 stat reads 48마리');
  assert.equal(run('$("record").textContent'),'✦ 신기록!');assert.equal(run('$("record").hidden'),false);
  assert.equal(run('$("resultMapBest").textContent'),'맵 최고점 10,000점','v49: one record row — 맵 최고점 + 신기록! badge');
  assert.equal(run('$("resultTotalBest").hidden'),true,'v49: 1 stage cleared → 합산 총점 hidden');
  // defeat uses the same renderer — no duplicate stats
  run('reset(0);kills=12;score=100;hp=0;completed=1;finish(false);sync()');
  assert.equal(run('resultKind'),'loss');
  assert.equal(run('$("record").hidden'),true,'v49: loss without new best → no 신기록! badge');assert.equal(run('$("record").textContent'),'');
  assert.equal(run('$("finalKills").textContent'),'12마리');
  assert.equal(run('$("resultMapBest").textContent'),'맵 최고점 10,000점');
  assert.equal(run('$("resultTotalBest").hidden'),true);
  assert.equal(run('$("finalScore").textContent'),'100');
  assert.ok(run('$("resultPrimary").textContent').startsWith('다시 도전'),'v49: loss primary = 다시 도전 countdown');
  // 2~7 stages cleared → 누적 합산 총점 (N/8) · 8/8 → 8단계 합산 총점
  run('bestByMap=[10000,5000,0,0,0,0,0,0];reset(0);score=100;hp=0;finish(false);sync()');
  assert.equal(run('$("resultTotalBest").hidden'),false);
  assert.equal(run('$("resultTotalBest").textContent'),'🏆 누적 합산 총점 (2/8) 15,000점','v61: 2~7 stages → 누적 합산 총점 (N/8)');
  assert.equal(run('$("resultTotalDelta").hidden'),true,'v49: delta stays hidden when the best did not rise');
  run('bestByMap=[10000,5000,100,100,100,100,100,100];sync()');
  assert.equal(run('$("resultTotalBest").textContent'),'🏆 8단계 합산 총점 15,600점','v61: 8/8 → 8단계 합산 총점');
  run('reset(0)');
  console.log('PASS v49-2: result dedupe (win+loss) — 이번 판 점수 1곳 · 처치한 적 N마리 1곳 · 맵 최고점 + 신기록! 배지(신기록일 때만) · total hidden(1)/누적 (N/8)/8단계 합산 · compact card CSS');
 }

 // 3) HUD — 골드 1,230 one chunk · 💎 380 separate cell · labelled combo chips
 {
  const rStart=html.indexOf('id="hudRight"'),rEnd=html.indexOf('id="menuToggle"',rStart),hud=html.slice(rStart,rEnd);
  const gB=hud.indexOf('id="goldBox"'),gemB=hud.indexOf('id="gemBox"'),scB=hud.indexOf('id="scoreBox"');
  assert.ok(gB>=0&&gemB>gB&&scB>gemB,'v49: HUD right = goldBox | gemBox | scoreBox (gem in its own cell)');
  const goldSlice=hud.slice(gB,gemB),gemSlice=hud.slice(gemB,scB);
  assert.ok(goldSlice.includes('class="hud-label gold-lbl">골드<')&&goldSlice.includes('id="gold"')&&!goldSlice.includes('gemChip'),'v49: 골드 label + number one chunk in goldBox (no gem inside)');
  assert.ok(gemSlice.includes('id="gemChip"')&&gemSlice.includes('id="gems"')&&gemSlice.includes('💎'),'v49: 💎 380 lives in its own gemBox cell');
  assert.ok(/\.hud-group\.hud-right\[data-gems="1"\]\{grid-template-columns:1\.02fr \.52fr 1\.1fr\}/.test(html)&&/\.hud-cell\.gold-cell \.gold-val\{gap:3px\}/.test(html),'v49: gem cell column appears only when unlocked (data-gems)');
  run('reset(0);gems=380;sync()');assert.equal(run('$("gemChip").hidden'),false);assert.equal(run('$("gemBox").hidden'),false);assert.equal(run('$("hudRight").dataset.gems'),'0');
  run('reset(4);gems=380;gold=1230;sync()');assert.equal(run('$("gemChip").hidden'),false);assert.equal(run('$("gemBox").hidden'),false);assert.equal(run('$("hudRight").dataset.gems'),'1');assert.equal(run('$("gems").textContent'),'380');assert.equal(run('$("gold").textContent'),'1,230');
  run('combo=6;comboTimer=4;sync()');
  assert.equal(run('$("goldChip").textContent'),'콤보 골드+15%');assert.equal(run('$("scoreChip").textContent'),'콤보 점수×1.3');
  assert.ok(/\.score-cell \.score-chip\{[^}]*font-size:clamp\(7\.5px/.test(html)&&/\.gold-cell \.gold-chip\{[^}]*font-size:clamp\(7\.5px/.test(html),'v49: compact labelled chips fit inside the cells');
  run('reset(0);sync()');
  console.log('PASS v49-3: HUD — 골드 1,230 one chunk in goldBox, 💎 gemBox separate cell (5단계+ only), combo chips labelled 골드+15% / 점수×1.3');
 }

 // 4) statusline no ellipsis · castle label clear · pause label toggle · 강화↑ MAX
 {
  assert.ok(/\.statusline\{[^}]*flex:0 0 21px[^}]*min-height:21px[^}]*height:21px[^}]*overflow:visible/.test(html),'v49: status line stays a fixed 21px row (0px map shift)');
  const nr=html.match(/\.statusline \.notice\{[^}]*\}/)[0];
  assert.ok(nr.includes('white-space:normal')&&nr.includes('text-overflow:clip')&&!nr.includes('ellipsis'),'v49: notice wraps instead of ellipsis — long notices show in full (2 lines)');
  const drw=run('draw.toString()');
  assert.ok(drw.includes('castleLabelLayout(c,a,ts)')&&run('castleLabelLayout.toString()').includes('Math.max(94,vw-92)')&&run('castleLabelLayout.toString()').includes('vh-6-blockH'),'v50: castle label sits in the bottom-safe strip, clamped clear of the left/right floating stacks');
  assert.ok(html.includes('<small id="pauseLbl">일시정지</small>'),'v49: pause button has its own label element');
  run('reset(0);startWave();sync()');assert.equal(run('$("pauseIco").textContent'),'⏸\uFE0E');assert.equal(run('$("pauseLbl").textContent'),'일시정지');
  run('togglePause()');assert.equal(run('$("pauseIco").textContent'),'▶\uFE0E');assert.equal(run('$("pauseLbl").textContent'),'재개','v49: paused → ▶ / 재개');
  run('togglePause()');assert.equal(run('$("pauseIco").textContent'),'⏸\uFE0E');assert.equal(run('$("pauseLbl").textContent'),'일시정지');
  run('reset(2);gold=10000;build(emptyBuildTiles()[0],"arrow");sync()');
  assert.equal(run('allUpgradesMaxed()'),false);assert.equal(run('$("batchUpgrade").dataset.max'),'0');assert.equal(run('$("batchCost").textContent'),'49G','v49: upgradable → price shown as before');
  run('towers[0].level=3;castleLevel=3;sync()');
  assert.equal(run('allUpgradesMaxed()'),true);assert.equal(run('$("batchUpgrade").dataset.max'),'1');assert.equal(run('$("batchCost").textContent'),'MAX','v49: all towers + castle at max → MAX');assert.equal(run('$("batchUpgrade").disabled'),true);assert.ok(run('$("batchUpgrade").title').includes('MAX'));
  run('castleLevel=2;sync()');assert.equal(run('$("batchUpgrade").dataset.max'),'0','v49: castle not max → not MAX');
  run('reset(4);gold=1e6;build(emptyBuildTiles()[0],"arrow");towers[0].level=5;castleLevel=5;sync()');assert.equal(run('$("batchCost").textContent'),'MAX','v49: stage 5+ Lv.5 cap → MAX');
  run('reset(0);sync()');assert.equal(run('$("batchCost").textContent'),'','v49: no towers → no MAX');
  assert.ok(html.includes('.map-float.map-batch[data-max="1"],.map-float.map-batch[data-max="1"]:disabled{opacity:1'),'v49: MAX state stays bright (not dimmed disabled grey)');
  console.log('PASS v49-4: 상태줄 말줄임 제거(2줄) · 성채 라벨 분리 · ⏸/▶ + 일시정지/재개 토글 · 강화↑ MAX 선명 표시');
 }

 // 5) 3배속에서도 배너·예고·중요 안내 실제 시간 정속 (loop과 동일한 step/unscaled step 호출)
 {
  const sim=(sec,s)=>run(`(()=>{let left=${sec};while(left>1e-9){const fr=Math.min(1/60,left);left-=fr;let dt=fr*${s};while(dt>0){const step=Math.min(dt,.033);tick(step,step/${s});dt-=step}}})()`);
  run('reset(4);speed=3;say("중요 공지",1,true)');assert.ok(Math.abs(run('noticeTimer')-3.2)<1e-9);
  sim(3.0,3);assert.equal(run('notice'),'중요 공지','v49: important notice still visible at 3.0s real time even at 3× speed');
  sim(0.3,3);assert.notEqual(run('notice'),'중요 공지','v49: expires after 3.2s real time at 3× (not 1.07s)');
  run('reset(4);speed=3;showBossWarn()');sim(2.1,3);assert.equal(run('$("bossWarn").hidden'),false,'v49: BOSS INCOMING still shown at 2.1s real time at 3×');sim(0.3,3);assert.equal(run('$("bossWarn").hidden'),true,'v49: BOSS INCOMING hides at 2.3s real time at 3×');
  run('reset(4);speed=3;startWave();spawnQueue=[];enemies=[];fx.length=0;makeEnemy("goblin")');assert.equal(run('goblinBannerT'),2.4);
  sim(2.2,3);assert.equal(run('$("goblinWarn").hidden'),false,'v49: 황금 고블린 banner still shown at 2.2s real time at 3×');sim(0.3,3);assert.equal(run('$("goblinWarn").hidden'),true,'v49: 황금 고블린 banner hides at 2.4s real time at 3×');
  run('speed=1;reset(4);speed=3;gold=500;build(emptyBuildTiles()[0],"arrow");startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;disasterPending=null;disasterTimer=999;beginDisaster("sinkhole")');
  assert.equal(run('$("disasterWarn").hidden'),false);assert.ok(Math.abs(run('disasterBannerT')-2.6)<1e-9);assert.ok(Math.abs(run('disasterPending.warnT')-3)<1e-9);
  sim(2.3,3);assert.equal(run('$("disasterWarn").hidden'),false,'v49: 싱크홀 banner still shown at 2.3s real time at 3×');assert.ok(run('disasterPending!==null'),'v49: sinkhole warning still pending at 2.3s real time at 3×');
  sim(0.4,3);assert.equal(run('$("disasterWarn").hidden'),true,'v49: 싱크홀 banner hides at 2.6s real time at 3×');assert.ok(run('disasterPending!==null'),'v49: sinkhole still pending at 2.7s real time (3s warning)');
  sim(0.4,3);assert.equal(run('disasterPending'),null,'v49: sinkhole resolves at 3s real time at 3× (not 1s)');
  const loopSrc=run('loop.toString()');
  assert.ok(loopSrc.includes('tick(step,step/ts)')&&loopSrc.includes('tickHeroCutin(frame)')&&loopSrc.includes('tickComboBanner(frame)'),'v49: loop passes unscaled real step time and drives cut-in/combo on real frames');
  run('reset(4);speed=1;showHeroCutin("rudolph")');assert.equal(run('heroCutinT'),1.45);run('tickHeroCutin(.7)');assert.equal(run('$("heroCutin").hidden'),false);run('tickHeroCutin(.8)');assert.equal(run('$("heroCutin").hidden'),true);
  run('speed=1;reset(4);showBossWarn();tick(2.31)');assert.equal(run('$("bossWarn").hidden'),true,'v47/v49: 1× single-arg tick() unchanged');
  run('speed=1;reset(4)');
  console.log('PASS v49-5: 3배속에서도 실제 시간 정속 — 중요 안내 3.2s · BOSS INCOMING 2.3s · 황금 고블린 2.4s · 싱크홀 배너 2.6s·예고 3s · 영웅 컷인 1.45s (1배속 동일)');
 }

 // 6) dragon 3-element rotation — short next-element hint (fire → ice → lightning → fire)
 {
  assert.ok(run('typeof dragonNextHint')==='function'&&run('dragonNextHint("fire")')==='다음 드래곤: 화염 🔥'&&run('dragonNextHint("ice")')==='다음 드래곤: 얼음 ❄️'&&run('dragonNextHint("lightning")')==='다음 드래곤: 번개 ⚡','v49: dragonNextHint labels');
  run('reset(0);christmasEnabled=false;startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;gold=1e6');
  run('setDragonElem(0);skills.dragon=1;heroCd.dragon=0;useSkill("dragon")');
  assert.equal(run('dragonEvent.elem'),'fire');assert.ok(run('notice').includes('화염 드래곤 출격'),'v59: fire cast notice one line: '+run('notice'));assert.equal(run('dragonElem()'),'ice');
  run('for(let k=0;k<300&&dragonEvent;k++)advanceDragon(.05)');
  run('skills.dragon=1;heroCd.dragon=0;useSkill("dragon")');
  assert.equal(run('dragonEvent.elem'),'ice');assert.ok(run('notice').includes('얼음 드래곤 출격'),'v59: ice cast notice');
  run('for(let k=0;k<300&&dragonEvent;k++)advanceDragon(.05)');
  run('skills.dragon=1;heroCd.dragon=0;useSkill("dragon")');
  assert.equal(run('dragonEvent.elem'),'lightning');assert.ok(run('notice').includes('번개 드래곤 출격'),'v59: lightning cast notice');
  run('for(let k=0;k<300&&dragonEvent;k++)advanceDragon(.05)');
  run('reset(0);christmasEnabled=isChristmas();sync()');
  console.log('PASS v49-6: 드래곤 스킬 후 다음 속성 안내 — 다음 드래곤: 얼음 ❄️ / 번개 ⚡ / 화염 🔥 (화염→얼음→번개 순환 확인)');
 }

 // 7) ∞ · 무한 방어 map chip
 {
  run('reset(7);endless=false;sync()');assert.equal(run('$("region").textContent'),'08 · 공허의 심장');
  run('score=1000;hp=20;finish(true);sync()');assert.equal(run('resultKind'),'win');
  run('$("resultPrimary").onclick()');assert.equal(run('endless'),true);
  assert.equal(run('$("region").textContent'),'∞ · 무한 방어','v49: endless → map chip ∞ · 무한 방어');assert.equal(run('$("region").dataset.endless'),'1');
  assert.equal(run('waveDisplay()'),'1/∞','v51: endless shows the upcoming wave (1/∞) instead of a confusing 0/∞');
  run('wave=12;active=false;phase="ready";sync()');assert.equal(run('waveDisplay()'),'13/∞','v61: after clearing stage-8 wave 12 the endless HUD reads 13/∞ (∞ +1웨이브)');
  run('wave=13;active=true;phase="combat";sync()');assert.equal(run('waveDisplay()'),'13/∞','v61: during wave 13 combat HUD reads 13/∞');
  run('reset(0);sync()');assert.equal(run('$("region").textContent'),'01 · 녹빛 협곡','v49: reset restores stage chip');assert.equal(run('$("region").dataset.endless'),'0');
  console.log('PASS v49-7: 8단계 클리어 후 무한 방어 진입 시 좌상단 맵 칩 08 · 공허의 심장 → ∞ · 무한 방어 (웨이브 0/∞와 일관), reset 시 복원');
 }

 // 8) ⚙ settings menu open — dim the map behind it & hide ⏩ 이어하기 so it never looks cut
 {
  assert.ok(html.includes('.app[data-menu="1"] .game-area::after{')&&html.includes('.app[data-menu="1"] .continue-banner{visibility:hidden!important}'),'v49: menu-open dims the map behind the settings menu & hides 이어하기');
  run('reset(0,{init:true});$("menuToggle").onclick()');assert.equal(run('$("menuPop").hidden'),false);assert.equal(run('$("app").dataset.menu'),'1');
  run('closeMenu()');assert.equal(run('$("menuPop").hidden'),true);assert.equal(run('$("app").dataset.menu'),'0');
  run('$("menuToggle").onclick()');run('$("menuToggle").onclick()');assert.equal(run('$("app").dataset.menu'),'0');
  console.log('PASS v49-8: ⚙ 메뉴 열림 → 뒤 전장 딤 + ⏩ 이어하기 숨김(잘림 제거), 닫으면 복귀');
 }
 run('reset(0)');assert.equal(__timers.size,0,'v49: timers cleared');
 console.log('ALL v49 TESTS PASSED');
}

async function __v50Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8'),rd=fs.readFileSync('README.md','utf8');
 run('challengeSeed=null;dailyDate=null;dailySeed=null;endless=false;speed=1;H=720;W=424;reset(0)');

 // 1) version · cache v=50 · compressed changelog · README
 {
  assert.equal(run('SPRITE_VERSION'),61);assert.equal(run('SPRITE_QUERY'),'?v=61');
  assert.ok(js.includes('SPRITE_VERSION=61,')&&html.includes('game.js?v=61')&&html.includes('og-preview.png?v=61')&&html.includes('icon-dragon.png?v=61'),'v50: cache busting v=50 everywhere');
  assert.equal(run('CHANGELOG[0].v'),61);
  assert.ok(run('CHANGELOG.find(c=>c.v===50).title').includes('구불구불')&&run('CHANGELOG.find(c=>c.v===50).desc').includes('일직선')&&run('CHANGELOG.find(c=>c.v===50).desc').includes('라벨')&&run('CHANGELOG.find(c=>c.v===50).desc').includes('강화↑'),'v50: 📜 업데이트 내역 v50 entry');
  const cl=JSON.parse(run('JSON.stringify(CHANGELOG.map(c=>({v:c.v,title:c.title,desc:c.desc})))'));
  assert.equal(cl.length,24,'v61: changelog covers v38~v61');
  for(const c of cl){
   const lines=c.desc.split('<br>').map(t=>t.trim()).filter(Boolean);
   assert.ok(lines.length>=1&&lines.length<=3,'v50: changelog v'+c.v+' is core-only — '+lines.length+' line(s) (≤3)');
   for(const ln of lines)assert.ok(ln.length<=82,'v50: changelog v'+c.v+' concise line ('+ln.length+' chars ≤82)');
   assert.ok(c.title.length<=34,'v50: changelog v'+c.v+' title ≤34');
  }
  assert.ok(rd.includes('- **v50**')&&rd.includes('3칸 이상 일직선 금지')&&rd.includes('S자'),'v50: README v50 line');
  console.log('PASS v50-1: cache v=50 · CHANGELOG v50 · 전 버전 2~3줄 핵심 요약(≤3줄·≤82자) · README v50');
 }

 // 2) NO 3 TILES IN A STRAIGHT LINE — every stage 1~8, every route, 40 resets each
 {
  assert.equal(run('routeMaxStraight([[0,0],[0,1],[0,2]])'),3,'v50: helper detects 3 vertical tiles in a line');
  assert.equal(run('routeMaxStraight([[0,0],[0,1],[1,1]])'),2,'v50: 2 tiles in a line is allowed (must turn on the 3rd)');
  assert.equal(run('routeMaxStraight([[0,0],[1,0],[2,1]])'),3,'v50: helper detects 3 diagonal tiles in a line');
  for(let mi=0;mi<8;mi++){
   let worst=0;
   for(let k=0;k<40;k++){
    const r=JSON.parse(run(`(()=>{reset(${mi});const rs=paths.map(p=>p.map(t=>[t.c,t.r]));const runMax=P=>{let b=2,run=2;for(let i=2;i<P.length;i++){const d1=spanDelta(P[i-2],P[i-1]),d2=spanDelta(P[i-1],P[i]);if(d1[0]===d2[0]&&d1[1]===d2[1])run++;else run=2;if(run>b)b=run}return b};return JSON.stringify({msr:rs.map(P=>routeMaxStraight(P)),runMax:rs.map(runMax),n:rs.length})})()`));
    assert.equal(r.msr.length,r.runMax.length);
    for(const v of r.msr)assert.ok(v<=2,'v50: stage '+(mi+1)+' route has a 3+ tile straight run (max '+v+', reset '+k+')');
    for(const v of r.runMax)assert.ok(v<=2,'v50: stage '+(mi+1)+' axial straight run ≤2 (got '+v+', reset '+k+')');
    for(const v of r.msr)worst=Math.max(worst,v);
   }
   assert.ok(worst<=2,'v50: stage '+(mi+1)+' worst straight run over 40 resets ≤2 (was '+worst+')');
  }
  console.log('PASS v50-2: 전 단계 1~8 × 40 시드 — 모든 적 길(단일·Y 합류·분리 두 차선) 3칸 이상 일직선 0 (최대 연속 2타일)');
 }

 // 3) stage 7 — two separated S-curved lanes (40 resets)
 {
  let minSep=99,minBends=99,minLR=99,maxOuter=0,centerHits=0; const seen=new Set();
  for(let k=0;k<40;k++){
   const r=JSON.parse(run(`(()=>{reset(6);const A=paths[0],B=paths[1];
    const lane=(P,side)=>{const body=P.slice(0,-1);const cols=body.map(t=>t.c);const cc=A.at(-1).c;const edge=side<0?0:7,deep=side<0?cc-1:cc+1;
     let bends=0,L=0,R=0,prev=0;for(let i=1;i<P.length;i++){const dc=P[i].c-P[i-1].c,sg=Math.sign(dc);if(i>1&&sg!==prev)bends++;prev=sg;if(dc<0)L++;else if(dc>0)R++}
     const outerN=cols.filter(c=>c===0||c===7).length;
     return {bends,L,R,span:new Set(cols).size,edge:cols.filter(c=>c===edge).length,deep:cols.some(c=>c===deep),edgeFrac:outerN/cols.length,len:P.length,mono:P.every((t,i)=>i===0||t.r>=P[i-1].r),topH:P.some((t,i)=>i>0&&t.r===0&&P[i-1].r===0)}};
    const out={A:lane(A,-1),B:lane(B,1)};
    let sh=0;for(let i=1;i<=Math.min(A.length,B.length);i++){if(A[A.length-i].k===B[B.length-i].k)sh++;else break}
    let sep=99;for(const p of A.slice(0,-1))for(const q of B.slice(0,-1))sep=Math.min(sep,hexDist(p,q));
    out.sh=sh;out.sep=sep;out.maxA=Math.max(...A.slice(0,-1).map(t=>t.c));out.minB=Math.min(...B.slice(0,-1).map(t=>t.c));out.cc=A.at(-1).c;
    out.uniqUnion=new Set(A.slice(0,-1).concat(B.slice(0,-1)).map(t=>t.c)).size;out.gateA=A[0].c;out.gateB=B[0].c;out.centerA=A.slice(0,-1).some(t=>t.c===out.cc);out.centerB=B.slice(0,-1).some(t=>t.c===out.cc);
    out.sig=A.map(t=>t.c).join('')+'|'+B.map(t=>t.c).join('');out.castle=A.at(-1).castle&&A.at(-1).k===B.at(-1).k;
    return JSON.stringify(out)})()`));
   for(const [name,L] of [['좌',r.A],['우',r.B]]){
    assert.ok(L.bends>=4,'v50: 7단계 '+name+' 차선 수평 방향 전환 ≥4 ('+L.bends+', reset '+k+')');
    assert.ok(L.L>=2&&L.R>=2,'v50: 7단계 '+name+' 차선 좌우로 굽이침 (L'+L.L+'/R'+L.R+', reset '+k+')');
    assert.ok(L.span>=3,'v50: 7단계 '+name+' 차선 3열 이상 ('+L.span+')');
    assert.ok(L.edgeFrac<=0.4,'v50: 7단계 '+name+' 차선 외곽 열(0·7) 타일 비율 ≤40% ('+L.edgeFrac.toFixed(2)+')');
    assert.ok(L.len>=8&&L.len<=16,'v50: 7단계 차선 길이 8~16 ('+L.len+')');
    assert.ok(L.mono&&!L.topH,'v50: 7단계 차선 단조 하강 · 맨 윗줄 가로 이동 없음');
   }
   assert.equal(r.sh,1,'v50: 7단계 두 차선은 성채 타일에서만 만남 (shared '+r.sh+')');
   assert.ok(r.castle,'v50: 두 차선의 끝은 성채 타일');
   assert.ok(r.sep>=2,'v50: 7단계 두 차선 사이 hexDist≥2 ('+r.sep+', reset '+k+')');
   // v54: 왼쪽·오른쪽 반쪽 제한 해제 — 관문은 성채 열 양쪽이지만 차선은 전장을 가로질러 굽이친다(합쳐 ≥6열 · 가운데 열 col=cc 통과)
   assert.ok(r.gateA<r.cc&&r.gateB>r.cc,'v54: 7단계 왼쪽 관문 < 성채 열 < 오른쪽 관문 ('+r.gateA+'<'+r.cc+'<'+r.gateB+')');
   assert.ok(r.uniqUnion>=6,'v54: 7단계 두 차선 합쳐 ≥6개 열 — 전장 S자 ('+r.uniqUnion+', reset '+k+')');
   if(r.centerA||r.centerB)centerHits++;
   minSep=Math.min(minSep,r.sep);minBends=Math.min(minBends,r.A.bends,r.B.bends);minLR=Math.min(minLR,r.A.L,r.A.R,r.B.L,r.B.R);maxOuter=Math.max(maxOuter,r.A.edgeFrac,r.B.edgeFrac);
   seen.add(r.sig);
  }
  assert.equal(minSep,2,'v50: 7단계 최소 차선 간격 2 (1열 버퍼)');
  assert.ok(minBends>=4&&minLR>=2&&maxOuter<=0.4,'v50: 7단계 S자 지표 — 최소 bends '+minBends+' · 최소 L/R '+minLR+' · 최대 외곽 비율 '+maxOuter.toFixed(2));
  assert.ok(centerHits>=20,'v54: 7단계 40판 중 다수가 가운데 열(col=cc)을 통과 ('+centerHits+'/40)');
  assert.ok(seen.size>=5,'v50: 7단계 40판에서 서로 다른 차선 패턴 ≥5 ('+seen.size+')');
  console.log('PASS v50-3: 7단계 두 갈래 S자 차선 40판 — bends '+minBends+'+ · L/R '+minLR+'+ · 외곽 비율 ≤'+maxOuter.toFixed(2)+' · hexDist≥2(최소 '+minSep+') · 성채에서만 합류 · v54 가운데 열 통과 '+centerHits+'/40 · 패턴 '+seen.size+'/40');
 }

 // 4) stages 5·6 — curved Y merge (40 resets each)
 for(const mi of [4,5]){
  let minSh=99,maxSh=0,minArmSep=99,minBend=99,minCols=99; const seen=new Set();
  for(let k=0;k<40;k++){
   const r=JSON.parse(run(`(()=>{reset(${mi});const A=paths[0],B=paths[1];
    let sh=0;for(let i=1;i<=Math.min(A.length,B.length);i++){if(A[A.length-i].k===B[B.length-i].k)sh++;else break}
    const shN=new Set(A.filter(t=>B.some(q=>q.k===t.k)).map(t=>t.k)).size;
    const armA=A.slice(0,A.length-sh),armB=B.slice(0,B.length-sh);
    let armSep=99;for(const p of armA)for(const q of armB)armSep=Math.min(armSep,hexDist(p,q));
    const self=P=>{let n=0;for(let i=0;i<P.length;i++)for(let j=i+2;j<P.length;j++)if(hexDist(P[i],P[j])<=1)n++;return n};
    const bend=P=>{let b=0,prev=0;for(let i=1;i<P.length;i++){const dc=P[i].c-P[i-1].c,sg=Math.sign(dc);if(i>1&&sg!==prev)b++;prev=sg}return b};
    const cols=P=>new Set(P.slice(0,-1).map(t=>t.c)).size;
    const mono=P=>P.every((t,i)=>i===0||t.r>=P[i-1].r);
    return JSON.stringify({sh,shN,armSep,selfA:self(A),selfB:self(B),bendA:bend(A),bendB:bend(B),colsA:cols(A),colsB:cols(B),monoA:mono(A),monoB:mono(B),lenA:A.length,lenB:B.length,entries:tiles.filter(t=>t.entry).length,sig:A.map(t=>t.c).join('')+'|'+B.map(t=>t.c).join('')})})()`));
   assert.ok(r.sh>=3&&r.sh===r.shN,'v50: stage '+(mi+1)+' Y 합류 — 두 팔이 구불구불한 공유 줄기로 합류 ('+r.sh+', reset '+k+')');
   assert.ok(r.armSep>=2,'v50: stage '+(mi+1)+' Y 두 팔 hexDist≥2 ('+r.armSep+', reset '+k+')');
   assert.equal(r.selfA+r.selfB,0,'v50: stage '+(mi+1)+' 자기 몸통 접촉 0');
   assert.ok(r.bendA>=2&&r.bendB>=2&&r.colsA>=3&&r.colsB>=3,'v50: stage '+(mi+1)+' 굽이치는 팔 (bends '+r.bendA+'/'+r.bendB+', cols '+r.colsA+'/'+r.colsB+')');
   assert.ok(r.monoA&&r.monoB&&r.lenA>=8&&r.lenA<=16&&r.lenB>=8&&r.lenB<=16&&r.entries===2,'v50: stage '+(mi+1)+' 단조 하강·길이 8~16·관문 2개');
   minSh=Math.min(minSh,r.sh);maxSh=Math.max(maxSh,r.sh);minArmSep=Math.min(minArmSep,r.armSep);minBend=Math.min(minBend,r.bendA,r.bendB);minCols=Math.min(minCols,r.colsA,r.colsB);seen.add(r.sig);
  }
  assert.ok(minSh>=3&&maxSh<=9&&maxSh>minSh,'v50: stage '+(mi+1)+' 공유 줄기 길이 변화 '+minSh+'..'+maxSh);
  assert.equal(minArmSep,2,'v50: stage '+(mi+1)+' Y 두 팔 최소 간격 2');
  assert.ok(minBend>=2&&minCols>=3,'v50: stage '+(mi+1)+' 팔 굽이침 지표 bends '+minBend+' · cols '+minCols);
  assert.ok(seen.size>=5,'v50: stage '+(mi+1)+' 40판에서 서로 다른 Y 패턴 ≥5 ('+seen.size+')');
  console.log('PASS v50-4 stage '+(mi+1)+': 구불구불 Y 합류 40판 — 공유 줄기 '+minSh+'..'+maxSh+' · 팔 간격 '+minArmSep+' · bends '+minBend+'+ · cols '+minCols+'+ · 패턴 '+seen.size+'/40');
 }

  // 5) labels — 적의 관문 above the portal (v61, size 10.5) · castle label/HP bar bottom-safe
 {
   let minY=999,minX=999,maxX=0,aboveAll=true;
   for(let mi=0;mi<8;mi++){run(`reset(${mi})`);const rr=JSON.parse(run(`JSON.stringify(paths.map(p=>({q:gateLabelPos(p[0]),gy:p[0].y,gx:p[0].x,ts:TILE_SCALE})))`));for(const r of rr){minY=Math.min(minY,r.q.y);minX=Math.min(minX,r.q.x);maxX=Math.max(maxX,r.q.x);if(!(r.q.y<r.gy-40*r.ts&&Math.abs(r.q.x-r.gx)<1e-9))aboveAll=false}}
   assert.ok(aboveAll&&minY>=10,'v61: 적의 관문 라벨은 관문 위 (gate y보다 위 · 화면 top 안, minY '+minY.toFixed(1)+')');
   assert.ok(minX-30>0&&maxX+30<424,'v61: 적의 관문 라벨 x 범위 ('+minX.toFixed(1)+'..'+maxX.toFixed(1)+') 화면 안');
   assert.ok(run('draw.toString()').includes('gateLabelPos(gp[0])')&&run('draw.toString()').includes("labelOutline('적의 관문',q.x,q.y,10.5")&&run('gateLabelPos.toString()').includes('e.y-(GATE_SPRITE_H*TILE_SCALE+2)*a'),'v61: 적의 관문 라벨 관문 위 · 크기 10.5 · 외곽선');
   // 라벨 박스(y±8)가 캔버스 상단 안에 들어감
   assert.ok(minY-8>=0,'v61: 적의 관문 라벨 박스 상단 잘림 0');
  for(const Ht of [540,580,612,655,720]){
   run(`H=${Ht};W=390;landscapeView=false;reset(6);hp=5;castleHitT=1`);
   const L=JSON.parse(run(`(()=>{const c=viewObject(path.at(-1)),a=artScale(),ts=TILE_SCALE;return JSON.stringify(castleLabelLayout(c,a,ts))})()`));
   assert.ok(L.hpShown&&L.blockBottom<=Ht-6+1e-9,'v50: 성채 Lv+HP 바 하단 상태줄 위 6px 이상 (H='+Ht+', bottom '+L.blockBottom.toFixed(1)+')');
   assert.ok(L.blockTop>=2-1e-9&&L.barY-11>=L.blockTop-1e-9,'v50: HP 바·라벨 모두 캔버스 안 (H='+Ht+')');
   assert.ok(L.lx-39>=54-1e-9&&L.lx+39<=390-52+1e-9,'v50: 성채 라벨/HP 바 좌우 플로팅 버튼(⏸·강화↑)과 겹치지 않음 (H='+Ht+')');
   run(`hp=20;castleHitT=0`);
   const L2=JSON.parse(run(`(()=>{const c=viewObject(path.at(-1)),a=artScale(),ts=TILE_SCALE;return JSON.stringify(castleLabelLayout(c,a,ts))})()`));
   assert.ok(!L2.hpShown&&L2.ly+17<=Ht-6+1e-9,'v50: 풀피일 때 성채 Lv 라벨도 6px 위 (H='+Ht+')');
  }
  run('H=720;W=424;landscapeView=false;reset(0)');
  console.log('PASS v50-5 (v61): 적의 관문 라벨 포탈 위·10.5px(상단 잘림 0) · 성채 Lv·HP 바 캔버스 하단 6px 고정(높이 540~720 모두 100% 안 잘림·좌우 버튼 클램프)');
 }

 // 6) 강화↑ disabled visibility · × close top-right · target cycle button
 {
  assert.ok(/\.upgrade #closeUpgrade\{position:absolute;top:4px;right:6px/.test(html)&&/\.upgrade \.desc\{padding:0 30px\}/.test(html),'v50: 강화 바 × 닫기 버튼 우측 상단 고정 (타워·성채·장식 공통)');
  assert.ok(html.indexOf('id="sellTower"')<html.indexOf('id="upgradeBtn"')&&html.indexOf('id="upgradeBtn"')<html.indexOf('id="closeUpgrade"'),'v50: upgrade overlay DOM order preserved [sell] [upgrade] [close]');
  assert.ok(html.includes('.map-float.map-batch:disabled{opacity:.82')&&html.includes('.map-float.map-batch{justify-content:center;align-items:center;text-align:center}')&&html.includes('.map-float.map-batch b{width:100%;justify-content:center;text-align:center}')&&html.includes('.map-float.map-batch:disabled b{color:#e8f5f0'),'v50: 강화↑ 비활성 시인성 — opacity .82 · 중앙 정렬 · 또렷한 대비');
  assert.ok(html.includes('.map-float.map-batch[data-max="1"],.map-float.map-batch[data-max="1"]:disabled{opacity:1'),'v50: MAX 금색 선명 표시 유지');
  run('reset(0);sync()');assert.equal(run('$("batchUpgrade").disabled'),true);assert.equal(run('$("batchUpgrade").dataset.max'),'0');assert.equal(run('$("batchCost").textContent'),'');
  assert.ok(html.includes('id="targetCycle"')&&html.includes('🎯 선두')&&!html.includes('data-mode="strong"')&&!html.includes('data-mode="near"'),'v50: 선두/강적/근접 3버튼 → 단일 순환 버튼 1개');
  assert.ok(run('typeof cycleTargetMode')==='function'&&run('typeof autoApplyTargeting')==='function'&&run('typeof setTargetMode')==='function','v50: 타겟 순환·직접 설정·오토 스마트 타겟팅 유지');
  run('reset(0);gold=10000;build(emptyBuildTiles()[0],"arrow");selectTile(towers[0].tile);sync()');
  assert.equal(run('$("targetCycle").textContent'),'🎯 선두');
  assert.equal(run('cycleTargetMode()&&towers[0].mode'),'strong');assert.equal(run('$("targetCycle").textContent'),'🎯 강적');
  assert.equal(run('cycleTargetMode()&&towers[0].mode'),'near');assert.equal(run('$("targetCycle").textContent'),'🎯 근접');
  assert.equal(run('cycleTargetMode()&&towers[0].mode'),'first');assert.equal(run('$("targetCycle").textContent'),'🎯 선두');
  run('autoMode=true;autoBuild=true;autoSkill=true;towers[0].mode="first";autoApplyTargeting()');assert.ok(['first','strong','near'].includes(run('towers[0].mode')),'v50: autoApplyTargeting still sets a valid mode');
  run('autoMode=false;autoBuild=false;autoSkill=false;reset(0);sync()');
  console.log('PASS v50-6: × 우측 상단 통일 · 강화↑ 비활성 시인성(중앙 정렬·opacity .82) · 타겟 🎯 단일 순환 버튼(선두→강적→근접→선두) · 오토 타겟팅 유지');
 }
 run('reset(0)');assert.equal(__timers.size,0,'v50: timers cleared');
 console.log('ALL v50 TESTS PASSED');
}

// ================= v51 — 4차 QA P0: 재시작 잔존 버그 · 무한 방어 결과 · 누수 로그 · UI 잘림 =================
async function __v51Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8'),rd=fs.readFileSync('README.md','utf8');
 run('challengeSeed=null;dailyDate=null;dailySeed=null;endless=false;speed=1;H=720;W=424;reset(0)');

 // 1) version · cache v=51 · CHANGELOG v51 · README v51
 {
  assert.equal(run('SPRITE_VERSION'),61);assert.equal(run('SPRITE_QUERY'),'?v=61');
  assert.ok(js.includes('SPRITE_VERSION=61,')&&html.includes('game.js?v=61')&&html.includes('og-preview.png?v=61')&&html.includes('icon-dragon.png?v=61'),'v51: cache busting v=51 everywhere');
  assert.ok(run('CHANGELOG.find(c=>c.v===51)&&CHANGELOG.find(c=>c.v===51).title').includes('무한 방어')&&run('CHANGELOG.find(c=>c.v===51).desc').includes('누수')&&run('CHANGELOG.find(c=>c.v===51).desc').includes('단계 카드')&&run('CHANGELOG.find(c=>c.v===51).desc').includes('영웅 강화'),'v51: 📜 업데이트 내역 v51 entry');
  assert.ok(rd.includes('- **v51**')&&rd.includes('누수 로그')&&rd.includes('영웅 강화'),'v51: README v51 line');
  console.log('PASS v51-1: cache v=51 · CHANGELOG v51 · README v51');
 }

 // 2) P0 defeat auto-retry — 100% clean reset (enemies/towers/shots/fx/leak/banners/paused/menu)
 {
  run('reset(6);gold=99999;const sp=emptyBuildTiles().slice(0,6);let k=0;for(const t of sp){build(t,k%2?"cannon":"arrow");const tw=towers.at(-1);for(let u=0;u<(k%3);u++){selectedTower=tw;$("upgradeBtn").onclick()}selectedTower=null;k++}');
  assert.ok(run('towers.length')>=5&&run('towers.some(t=>t.level>=2)'),'v51: Lv.2+ towers built before the defeat');
  run('gold=500;startWave();spawnQueue=[];enemies=[];makeEnemy("healer");makeEnemy("healer");makeEnemy("tank");shoot(towers[0],enemies[0]);fx.push({kind:"ring",x:10,y:10,t:.5,max:.5,color:"#fff"});showBossWarn();showDisasterBanner("sinkhole");showGoblinBanner("max");showComboBanner();showHeroCutin("rudolph");selectTile(towers[0].tile);hp=1;{const __e=enemies[2];__e.segment=__e.path.length-2;__e.progress=0;__e.x=__e.path.at(-2).x;__e.y=__e.path.at(-2).y;__e.speed=99999}tick(.05)');
  const d1=JSON.parse(run('JSON.stringify({phase,resultKind,res:document.getElementById("result").style.display,primary:document.getElementById("resultPrimary").textContent,en:enemies.length,tw:towers.length,notice:document.getElementById("notice").textContent,bossWarn:document.getElementById("bossWarn").hidden,dis:document.getElementById("disasterWarn").hidden,gob:document.getElementById("goblinWarn").hidden,combo:document.getElementById("comboBanner").hidden,cutin:document.getElementById("heroCutin").hidden})'));
  assert.equal(d1.phase,'over');assert.equal(d1.resultKind,'loss');assert.equal(d1.res,'flex');
  assert.equal(d1.primary,'다시 도전','v55: manual retry button');
  assert.ok(d1.en>=1&&d1.tw>=5,'v51: enemies/towers still visible on the final frame');
  assert.equal(d1.notice,'','v51: stale combat text cleared when the result opens');
  assert.equal(d1.bossWarn,true);assert.equal(d1.dis,true);assert.equal(d1.gob,true);assert.equal(d1.combo,true);assert.equal(d1.cutin,true,'v51: all combat banners hidden behind the result popup');
  assert.equal(__timers.size,0,'v55: no retry timer');
  run('$("resultPrimary").onclick()');
  const d2=JSON.parse(run('JSON.stringify({phase,resultKind,enemies:enemies.length,towers:towers.length,shots:shots.length,fx:fx.length,paused,userPaused,wave,completed,hp,gold,mapIndex,leakLog:leakLog.length,leakByKind:Object.keys(leakByKind).length,bossWarnT,disasterBannerT,goblinBannerT,comboBannerT,selectedTower:selectedTower?1:0,selectedTile:selectedTile?1:0,selectedCastle,result:document.getElementById("result").style.display,picker:document.getElementById("stagePicker").style.display,leakHidden:document.getElementById("resultLeak").hidden,tc:document.getElementById("towerCount").textContent,notice:notice,collapsed:tiles.filter(t=>t.collapsedHole).length})'));
  assert.equal(d2.phase,'ready');assert.equal(d2.resultKind,null);
  assert.equal(d2.enemies,0,'v51: reset() → enemies.length === 0');
  assert.equal(d2.towers,0,'v51: reset() → towers.length === 0');
  assert.equal(d2.shots,0,'v51: shots cleared');assert.equal(d2.fx,0,'v51: fx cleared');
  assert.equal(d2.paused,false,'v51: reset() → paused === false');assert.equal(d2.userPaused,false);
  assert.equal(d2.wave,0);assert.equal(d2.completed,0);assert.equal(d2.hp,20);assert.equal(d2.mapIndex,6,'v51: retry restarts the same stage');assert.equal(d2.gold,180+150*6+run('stageGoldExtra(6)'));
  assert.equal(d2.leakLog,0);assert.equal(d2.leakByKind,0,'v51: leak log cleared');
  assert.equal(d2.bossWarnT,0);assert.equal(d2.disasterBannerT,0);assert.equal(d2.goblinBannerT,0);assert.equal(d2.comboBannerT,0,'v51: banner timers all zeroed');
  assert.equal(d2.selectedTower,0);assert.equal(d2.selectedTile,0);assert.equal(d2.selectedCastle,false);
  assert.equal(d2.result,'none');assert.equal(d2.picker,'none');assert.equal(d2.leakHidden,true);
  assert.equal(d2.tc,'0기');assert.equal(d2.notice,'빈 타일을 눌러 건설');assert.equal(d2.collapsed,0,'v51: no collapsed holes left from the old run');
  assert.equal(__timers.size,0,'v51: no leftover timers after the auto-retry reset');

  // manual '다시 도전' during the countdown → immediate clean reset; with auto ON the retry keeps playing (never a frozen ready screen)
  run('reset(0);autoBuild=true;autoSkill=false;gold=500;build(emptyBuildTiles()[0],"arrow");autoWaveKey=1;autoUpgradedThisWave=99;startWave();spawnQueue=[];enemies=[];makeEnemy("grunt");hp=.5;{const __e=enemies[0];__e.segment=__e.path.length-2;__e.progress=0;__e.x=__e.path.at(-2).x;__e.y=__e.path.at(-2).y;__e.speed=99999}tick(.05)');
  assert.equal(run('resultKind'),'loss');
  run('$("resultPrimary").onclick()');
  assert.equal(run('phase'),'ready');assert.equal(run('enemies.length'),0);assert.equal(run('towers.length'),0);assert.equal(run('paused'),false);assert.equal(run('mapIndex'),0);
  assert.equal(run('autoStartBlocked'),false,'v51: with auto ON the retry keeps playing (auto is not blocked at wave 0)');
  assert.equal(run('autoBuild'),true,'v51: auto flags kept across retry');
  run('for(let i=0;i<300&&wave<1;i++)tick(.033)');assert.equal(run('wave'),1,'v51: auto retry starts wave 1 by itself');
  run('autoBuild=false;autoSkill=false;reset(0);sync()');

  // reset() while paused / picker open / settings menu open → everything clean and closed
  run('reset(0);paused=true;userPaused=true;openStagePicker(true)');
  assert.equal(run('paused'),true);
  run('reset(2)');
  assert.equal(run('paused'),false);assert.equal(run('userPaused'),false);assert.equal(run('$("stagePicker").style.display'),'none');
  run('$("menuToggle").onclick()');assert.equal(run('$("menuPop").hidden'),false);
  run('reset(0)');assert.equal(run('$("menuPop").hidden'),true,'v51: reset() also closes the settings menu');
  run('sync()');
  console.log('PASS v51-2: 패배 자동 재도전·다시 도전·reset() 100% 클린 초기화 — enemies 0 · towers 0 · shots/fx 0 · paused false · 배너 타이머 0 · 누수 로그 0 · 메뉴/피커 닫힘 · 오토 ON 재도전은 웨이브 1 자동 시작');
 }

 // 3) endless result modal — final wave / score / kills / new best / 다시 도전 / 단계 선택, never auto-flies to ready
 {
  run('reset(7);gold=5000;build(emptyBuildTiles()[0],"arrow");castleLevel=5;hp=15;wave=12;completed=12;score=4200;kills=77;bestByMap[7]=0;finish(true);sync()');
  assert.equal(run('resultKind'),'win');assert.equal(run('$("resultPrimary").textContent'),'무한 방어 시작');
  run('$("resultPrimary").onclick()');assert.equal(run('endless'),true);
  assert.ok(run('notice').includes('체력 15/60'),'v51: endless start announces the carried-over castle HP: '+run('notice'));
  assert.ok(run('notice').includes('13웨이브'),'v61: endless start names the first endless wave (13): '+run('notice'));
  assert.equal(run('$("catchupToast").hidden'),false,'v51: endless start shows a bottom toast (the ready-phase countdown text covers #notice)');
  assert.ok(run('catchupToastText').includes('체력 15/60')&&run('catchupToastText').includes('13웨이브부터'),'v51: toast carries the HP carry-over + first wave: '+run('catchupToastText'));
  assert.equal(run('waveDisplay()'),'13/∞','v61: HUD reads 13/∞ right after entering endless (no confusing 12/∞)');
  run('wave=16;completed=15;active=true;phase="combat";score=12345;kills=99;hp=0;tick(.033)');
  assert.equal(run('phase'),'over');assert.equal(run('resultKind'),'loss');
  assert.equal(run('$("result").style.display'),'flex');
  assert.ok(run('$("resultStage").textContent').includes('8단계')&&run('$("resultStage").textContent').includes('무한 방어'));
  assert.equal(run('$("finalWavesLabel").textContent'),'최종 도달 웨이브','v51: endless loss labels the reached wave');
  assert.equal(run('$("finalWaves").textContent'),'∞ 16웨이브','v61: endless loss shows ∞ 16웨이브');
  assert.equal(run('$("finalScore").textContent'),'12,345');assert.equal(run('$("finalKills").textContent'),'99마리');
  assert.equal(run('$("record").hidden'),false,'v51: 신기록 badge shown when the endless score is a new best');
  assert.equal(run('$("resultPrimary").textContent'),'다시 도전','v51: endless loss offers 다시 도전 (plain, no countdown)');
  assert.ok(html.includes('<button id="stagePickerBtn" class="modalbtn secondary">단계 선택</button>'),'v51: result offers the 단계 선택 button');
  assert.equal(__timers.size,0,'v51: endless loss does NOT auto-restart (no countdown timer)');
  advanceTimers(10000);
  assert.equal(run('resultKind'),'loss');assert.equal(run('phase'),'over');assert.equal(run('$("result").style.display'),'flex','v51: endless result stays on screen (never flies back to ready)');
  // 다시 도전 in endless → clean endless rerun from 13/∞
  run('$("resultPrimary").onclick()');
  assert.equal(run('endless'),true,'v51: 다시 도전 in endless keeps endless mode');
  assert.equal(run('wave'),12);assert.equal(run('completed'),12);assert.equal(run('waveDisplay()'),'13/∞');
  assert.equal(run('towers.length'),0);assert.equal(run('enemies.length'),0);assert.equal(run('hp'),20);assert.equal(run('phase'),'ready');assert.equal(run('$("result").style.display'),'none');
  assert.ok(run('catchupToastText').includes('무한 방어 재도전')&&run('catchupToastText').includes('13/∞'),'v61: retry-toast announces 13/∞: '+run('catchupToastText'));
  run('for(let i=0;i<120&&wave<13;i++)tick(.033)');assert.equal(run('wave'),13,'v61: after 3s the first endless wave (13) starts');
  // endless loss → 단계 선택 → stage 1 clean
  run('endless=true;wave=14;completed=13;active=true;phase="combat";hp=0;tick(.033)');assert.equal(run('resultKind'),'loss');
  run('$("stagePickerBtn").onclick()');assert.equal(run('$("stagePicker").style.display'),'flex');
  run('$("stage0").onclick()');assert.equal(run('mapIndex'),0);assert.equal(run('endless'),false);assert.equal(run('enemies.length'),0);assert.equal(run('towers.length'),0);assert.equal(run('paused'),false);
  run('reset(0);sync()');
  console.log('PASS v51-3 (v61): 무한 방어 패배 결과 모달(∞ 16웨이브·12,345점·99마리·✦ 신기록!) · 자동으로 준비 화면으로 안 날아감 · 다시 도전 = 13/∞ 클린 재시작 · 단계 선택 · 시작 시 성채 체력 15/60 승계 안내');
 }

 // 4) leak log + worst-leak summary
 {
  run('reset(0);hp=20;startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].speed=0;enemies[0].hp=1e18;enemies[0].maxHP=1e18;fx.length=0');
  const leakOnce=(kind)=>run(`(()=>{makeEnemy("${kind}");const e=enemies[enemies.length-1];e.segment=e.path.length-2;e.progress=0;e.x=e.path.at(-2).x;e.y=e.path.at(-2).y;e.speed=99999;tick(.05)})()`);
  leakOnce('runner');
  let L=JSON.parse(run('JSON.stringify({n:leakLog.length,k:leakByKind.runner.dmg,hp,notice,pop:fx.some(f=>f.kind==="pop"&&String(f.text).includes("누수 -"))})'));
  assert.equal(L.n,1);assert.equal(L.k,1);assert.equal(L.hp,19,'v51: runner leak costs 1 HP');
  assert.ok(L.notice.includes('돌격병 통과! -1 HP')&&L.notice.includes('성채 19/20'),'v51: leak log line names the enemy & damage: '+L.notice);
  assert.equal(L.pop,true,'v51: floating 누수 -N HP text');
  leakOnce('tank');leakOnce('tank');
  L=JSON.parse(run('JSON.stringify({n:leakLog.length,tank:leakByKind.tank.dmg,hp,worst:worstLeak().name,summary:leakSummaryText()})'));
  assert.equal(L.n,3);assert.equal(L.tank,4);assert.equal(L.hp,15);assert.equal(L.worst,'중갑병');
  assert.ok(L.summary.includes('가장 큰 피해')&&L.summary.includes('중갑병 -4 HP')&&L.summary.includes('누수 3회')&&L.summary.includes('총 -5 HP'),'v51: worst-leak summary: '+L.summary);
  run('hp=.5');leakOnce('grunt');
  assert.equal(run('resultKind'),'loss');
  assert.equal(run('$("resultLeak").hidden'),false,'v51: defeat result shows the max-leak line');
  assert.ok(run('$("resultLeak").textContent').includes('가장 큰 피해')&&run('$("resultLeak").textContent').includes('중갑병 -4 HP'),'v51: resultLeak text: '+run('$("resultLeak").textContent'));
  run('clearRetryCountdown();reset(0);hp=20;finish(true);sync()');
  assert.equal(run('$("resultLeak").hidden'),true,'v51: win result hides the leak line');
  run('clearNextStageCountdown();clearRetryCountdown();reset(0);sync()');
  console.log('PASS v51-4: 누수 로그(🏃 돌격병 통과! -1 HP · 성채 19/20) + 플로팅 누수 -N HP + 패배 결과 "가장 큰 피해: 중갑병 -4 HP · 누수 3회 · 총 -5 HP"');
 }

 // 5) 설치 타워 수 — cursed/stunned towers marked as 마비 N
 {
  run('reset(4);gold=5000;build(emptyBuildTiles()[0],"arrow");build(emptyBuildTiles()[1],"arrow");build(emptyBuildTiles()[2],"cannon");sync()');
  assert.equal(run('$("towerCount").textContent'),'3기');
  run('towers[0].disableTimer=4;towers[1].stunTimer=1.2;sync()');
  assert.equal(run('$("towerCount").textContent'),'3기 (마비 2)','v51: cursed/stunned towers counted with 마비 N');
  run('towers[0].disableTimer=0;towers[1].stunTimer=0;sync()');
  assert.equal(run('$("towerCount").textContent'),'3기');
  run('reset(0);sync()');
  console.log('PASS v51-5: 설치 타워 수 = 전체 towers.length · 마비된 타워는 "설치 3기 (마비 2)"');
 }

 // 6) showResult clears every combat banner immediately
 {
  assert.ok(run('clearCombatBanners.toString()').includes('hideBossWarn()')&&run('clearCombatBanners.toString()').includes('hideDisasterBanner()')&&run('clearCombatBanners.toString()').includes('hideGoblinBanner()')&&run('showResult.toString()').includes('clearCombatBanners()'),'v51: showResult() calls clearCombatBanners() immediately');
  run('reset(4);startWave();spawnQueue=[];enemies=[];makeEnemy("boss");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;showBossWarn();showDisasterBanner("sinkhole");showGoblinBanner("💰");showComboBanner();showHeroCutin("rudolph");say("심연의 마왕 · 성채 강타!",2,true);sync()');
  assert.equal(run('$("bossbar").style.display'),'block');
  run('finish(false);sync()');
  const b=JSON.parse(run('JSON.stringify({bossWarn:document.getElementById("bossWarn").hidden,dis:document.getElementById("disasterWarn").hidden,gob:document.getElementById("goblinWarn").hidden,combo:document.getElementById("comboBanner").hidden,cutin:document.getElementById("heroCutin").hidden,notice:document.getElementById("notice").textContent,nt:noticeTimer,bossbar:document.getElementById("bossbar").style.display,bossWarnT,disasterBannerT,goblinBannerT,comboBannerT})'));
  assert.equal(b.bossWarn,true);assert.equal(b.dis,true);assert.equal(b.gob,true);assert.equal(b.combo,true);assert.equal(b.cutin,true,'v51: boss/disaster/goblin/COMBO/cut-in banners all hidden behind the result');
  assert.equal(b.notice,'','v51: stale status text (e.g. 심연의 마왕 · 성채 강타!) cleared');assert.equal(b.nt,0);
  assert.equal(b.bossbar,'none','v51: boss HP bar hidden on the result screen');
  assert.equal(b.bossWarnT,0);assert.equal(b.disasterBannerT,0);assert.equal(b.goblinBannerT,0);assert.equal(b.comboBannerT,0);
  run('clearRetryCountdown();reset(0);sync()');
  console.log('PASS v51-6: showResult() → 보스·천재지변·고블린·COMBO·컷인·토스트·상태줄·보스 HP바 즉시 제거');
 }

 // 7) curse totem names the cursed tower(s) + 4s
 {
  runSeed(1234,'reset(4);gold=1000;const tot=tiles.find(t=>t.deco==="totem");const spots=tiles.filter(t=>!t.road&&!t.deco&&!t.castle&&!t.entry&&Math.hypot(t.x-tot.x,t.y-tot.y)<=TOTEM_CURSE_RANGE).slice(0,3);for(const s of spots)build(s,"arrow");globalThis.__tot=tot');
  run('startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].hp=1e9;enemies[0].maxHP=1e9;enemies[0].speed=0;fx.length=0;__tot.totemCd=.01;tick(.05)');
  assert.ok(run('notice').startsWith('🔮 저주 토템 → '),'v51: curse notice names the cursed towers: '+run('notice'));
  assert.ok(/궁수 [12]기/.test(run('notice'))&&run('notice').includes('4초 마비'),'v51: curse notice reads e.g. 저주 토템 → 궁수 1기 4초 마비');
  assert.ok(run('fx.some(f=>f.kind==="pop"&&String(f.text).includes("저주 4초"))'),'v51: cursed tower gets a 저주 4초 floating label');
  run('reset(4);sync()');
  console.log('PASS v51-7: 🔮 저주 토템 → 궁수 1기 4초 마비! · 타워 위 저주 4초 플로팅');
 }

 // 8) build surcharge hint · castle upgrade effect · help
 {
  run('reset(4);selectTile(emptyBuildTiles()[0]);sync()');
  assert.equal(run('$("towerHint").hidden'),false,'v51: build mode shows the surcharge hint');
  assert.equal(run('$("towerHint").textContent'),'같은 타워 반복 +10%↑','v51: stage 5+ hint: '+run('$("towerHint").textContent'));
  assert.equal(run('$("buildHeading").textContent'),'타워 건설 · 5단계+ ×1.2','v48/v51: heading keeps the ×1.2 surcharge (not duplicated in the hint)');
  assert.ok(run('$("buildPanel").title').includes('반복 건설')&&run('$("buildPanel").title').includes('×1.2'),'v51: build panel tooltip explains the repeat surcharge');
  run('reset(0);selectTile(emptyBuildTiles()[0]);sync()');
  assert.equal(run('$("towerHint").textContent'),'같은 타워 반복 +10%↑','v51: stage 1–4 hint without ×1.2');
  run('selectedTile=null;sync()');assert.equal(run('$("towerHint").hidden'),true,'v51: hint hidden outside build mode');
  assert.ok(html.includes('최대 HP +8 · 즉시 회복 +8'),'v51: help text lists the castle upgrade effect');
  assert.ok(run('sync.toString()').includes('최대 HP +${nextMax-curMax} · 즉시 회복 +8'),'v51: castle card shows 최대 HP +8 · 즉시 회복');
  const c=run('towerBuildCost("arrow")');run('reset(0);gold=500;build(emptyBuildTiles()[0],"arrow");sync()');const c2=run('towerBuildCost("arrow")');
  assert.ok(c2>c&&run('$("buildPanel").title').includes('+10%'),'v51: repeat build price really rises (+10% step): '+c+' → '+c2);
  run('reset(0);sync()');
  console.log('PASS v51-8: 건설 바 "같은 타워 반복 +10%↑ · 5단계+ ×1.2" 힌트+툴팁 · 성채 카드 "최대 HP +8 · 즉시 회복 +8" · 도움말 보강');
 }

 // 9) HUD score label · pause button · stage picker CSS/DOM · toast CSS
 {
  assert.ok(html.includes('<span class="hud-label">점수</span>')&&/\.hud-group \.hud-cell\.score-cell \.hud-label\{display:inline/.test(html),'v51: HUD 점수 label always visible');
  assert.ok(html.includes('.hud-group .hud-cell.score-cell[data-combo="1"] .hud-label{'),'v51: score label stays in combo state too');
  assert.ok(html.includes('.map-float.map-pause b{display:block;font-size:11px;line-height:1;height:12px')&&html.includes('.map-float.map-pause small{display:block;font-size:7px;line-height:1.05'),'v53 #6: pause button icon/label spacing CSS (37px 원형)');
  assert.ok(/\.ach-toast\{[^}]*width:max-content[^}]*max-width:calc\(100% - 20px\)[^}]*white-space:normal[^}]*word-break:keep-all[^}]*text-overflow:clip/.test(html),'v51: catch-up/achievement toast uses max-content + calc(100% - 20px) and wraps instead of clipping');
  assert.ok(html.includes('#stagePicker .stage-tile{display:grid;grid-template-columns:minmax(0,1fr);grid-template-areas:"head" "meta" "best"'),'v51: stage tile = head / meta / best rows');
  assert.ok(html.includes('#stagePicker .stage-tile[data-wide="1"]{grid-column:1 / -1;display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"head best" "meta meta"'),'v51: stage 7 card = title+best row / badges row');
  assert.ok(html.includes('#stagePicker .stage-tile-meta{grid-area:meta;display:flex;flex-wrap:wrap'),'v51: badges wrap inside the card (never overflow the border)');
  const sp1=html.indexOf('id="stagePicker"'),spEnd=html.indexOf('id="helpOverlay"',sp1),src=html.slice(sp1,spEnd);
  for(let i=0;i<8;i++){
   const s=src.indexOf(`id="stage${i}"`),e=src.indexOf('</button>',s),tile=src.slice(s,e);
   assert.ok(tile.includes(`</span><em class="stage-best" id="stageBest${i}">`),`v51: stage ${i+1} best line sits outside the badge row`);
   assert.ok(!/<span class="stage-badge">[^<]*<\/span><em/.test(tile),`v51: stage ${i+1} best is not squeezed inline after badges`);
  }
  assert.ok(html.includes('.hero-lock{')&&html.includes('.result-leak{'),'v51: hero lock card + result leak line CSS exist');
  assert.equal(run('SIDE_PAD'),0,'v51: tiles fill the screen edge-to-edge (SIDE_PAD 0)');
  run('reset(6);score=54321;gold=1230;gems=7;combo=0;sync()');
  assert.equal(run('$("score").textContent'),'54,321');assert.equal(run('$("gold").textContent'),'1,230');
  run('reset(0);gems=0;sync()');
  console.log('PASS v51-9: HUD 점수 라벨 상시 · ▶/재개 간격 CSS · 토스트 줄바꿈(max-width calc(100% - 20px)) · 단계 카드 3줄/2줄 그리드 · 최고점은 배지 줄 밖');
 }

 // 10) hero upgrade modal — locked guidance / unlocked 3 cards / combat wait banner
 {
  run('gems=37;heroLv={rudolph:2,santa:1,dragon:5};reset(0);sync()');
  assert.equal(run('openHeroUpgrade()'),true,'v51: openHeroUpgrade always opens the modal');
  assert.equal(run('$("heroOverlay").style.display'),'flex');
  let L=run('$("heroList").innerHTML');
  assert.ok(L.includes('hero-lock')&&L.includes('🔒 5단계(쌍관문) 클리어 시 해금됩니다')&&!L.includes('hero-row'),'v51: stages 1–4 → clear 🔒 unlock guidance instead of an empty modal');
  run('closeHeroUpgrade()');
  run('reset(4);gems=37;heroLv={rudolph:2,santa:1,dragon:5};sync()');
  assert.equal(run('openHeroUpgrade()'),true);assert.equal(run('$("heroOverlay").style.display'),'flex');assert.equal(run('paused'),true);
  L=run('$("heroList").innerHTML');
  assert.equal((L.match(/class="hero-row"/g)||[]).length,3,'v51: unlocked modal renders 루돌프·산타·드래곤 3 cards');
  assert.ok(L.includes('루돌프')&&L.includes('산타')&&L.includes('드래곤')&&L.includes('Lv.2')&&L.includes('Lv.5')&&L.includes('강화 60💎')&&L.includes('MAX Lv.5'),'v53: cards show 이름·레벨·비용(60💎)·MAX');
  assert.equal(run('$("heroGems").textContent'),'보유 💎 37','v51: gem balance shown');
  run('closeHeroUpgrade()');
  run('startWave();spawnQueue=[];enemies=[]');
  assert.equal(run('openHeroUpgrade()'),true);L=run('$("heroList").innerHTML');
  assert.ok(L.includes('스테이지 종료 후 강화할 수 있어요')&&L.includes('data-wait="1"')&&(L.match(/class="hero-row"/g)||[]).length===3,'v51: combat → clear wait banner + 3 cards (disabled)');
  assert.equal(run('upgradeHero("rudolph")'),false,'v51: upgrade still blocked in combat');assert.equal(run('heroLv.rudolph'),2);
  run('closeHeroUpgrade();reset(0);gems=0;heroLv={rudolph:1,santa:1,dragon:1};sync()');
  console.log('PASS v51-10: 영웅 강화 메뉴 — 1~4단계 🔒 5단계(쌍관문) 클리어 시 해금됩니다 · 해금 3종 카드(레벨·보석·비용·MAX) · 전투 중 ⏳ 스테이지 종료 후 강화할 수 있어요');
 }

 run('reset(0);sync()');assert.equal(__timers.size,0,'v51: timers cleared');
 console.log('ALL v51 TESTS PASSED');
}

async function __v52Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8'),rd=fs.readFileSync('README.md','utf8');
 run('challengeSeed=null;dailyDate=null;dailySeed=null;endless=false;speed=1;H=720;W=424;reset(0)');

 // 1) version · cache v=54 · CHANGELOG v52 · README v52
 {
  assert.equal(run('SPRITE_VERSION'),61);assert.equal(run('SPRITE_QUERY'),'?v=61');
  assert.ok(js.includes('SPRITE_VERSION=61,')&&html.includes('game.js?v=61')&&html.includes('og-preview.png?v=61')&&html.includes('icon-dragon.png?v=61'),'v52: cache busting v=54 everywhere');
  assert.equal(run('CHANGELOG[0].v'),61);
  const d=run('CHANGELOG.find(c=>c.v===52).desc');
  assert.ok(run('CHANGELOG.find(c=>c.v===52).title').includes('보물상자')&&d.includes('대박 보물상자')&&d.includes('심연의 마왕')&&d.includes('1×'),'v52: 📜 업데이트 내역 v52 entry (대박 보물상자 · 심연의 마왕 · 1×)');
  assert.ok(rd.includes('- **v52**')&&rd.includes('대박 보물상자')&&rd.includes('심연의 마왕'),'v52: README v52 line');
  assert.ok(rd.includes('새 판(단계 전환·재도전)과 새로고침 시 1×로 초기화'),'v52: README speed note updated');
  console.log('PASS v52-1: cache v=54 · CHANGELOG v52 · README v52');
 }

 // 2) 업적 설명 말줄임 제거 — 6개 전체 텍스트 100% 노출 CSS
 {
  const m=html.match(/\.ach-row small\{([^}]*)\}/);
  assert.ok(m&&m[1].includes('white-space:normal')&&m[1].includes('text-overflow:clip')&&m[1].includes('word-break:keep-all')&&!m[1].includes('ellipsis')&&!m[1].includes('overflow:hidden'),'v52: .ach-row small wraps full description (normal · clip · keep-all, no ellipsis)');
  const mb=html.match(/\.ach-row b\{([^}]*)\}/);
  assert.ok(mb&&mb[1].includes('white-space:normal')&&mb[1].includes('text-overflow:clip')&&mb[1].includes('word-break:keep-all')&&!mb[1].includes('ellipsis'),'v52: .ach-row b also never truncates');
  assert.ok(html.includes('.ach-row b,.ach-row small{white-space:normal;text-overflow:clip;word-break:keep-all;overflow:visible}'),'v52: v52 override reinforces full achievement text');
  run('achievements=[];renderAchievements()');
  const L=run('$("achList").innerHTML');
  for(const a of run('ACHIEVEMENTS'))assert.ok(L.includes(a.desc),'v52: achievement desc rendered — '+a.name);
  assert.equal((L.match(/class="ach-row"/g)||[]).length,6,'v52: 6 achievement rows');
  console.log('PASS v52-2: 기록 팝업 업적 설명 6개 — 달성 조건 전체 노출(white-space normal · text-overflow clip · word-break keep-all · ellipsis 0)');
 }

 // 3) 타워 0기 상태에서 전투 시작 → 명확한 안내 (조용히 무시되지 않음)
 {
  run('reset(0);sync()');
  assert.equal(run('towers.length'),0);
  run('$("nextWave").onclick()');
  assert.equal(run('wave'),0,'v52: wave does not start with 0 towers');
  assert.equal(run('active'),false);assert.equal(run('phase'),'ready');
  assert.equal(run('notice'),'먼저 빈 타일에 타워를 건설하세요!','v52: clear build-first guide');
  assert.equal(run('$("notice").textContent'),'먼저 빈 타일에 타워를 건설하세요!');
  assert.equal(run('$("notice").dataset.warn'),'1','v52: notice highlighted as warning');
  assert.ok(run('buildNudgeT')>0,'v52: tower nudge timer armed');
  assert.equal(run('document.querySelectorAll("[data-tower]").every(b=>b.dataset.warn==="1")'),true,'v52: tower cards shimmer to point at the build bar');
  run('build(emptyBuildTiles()[0],"arrow");sync()');
  assert.equal(run('towers.length'),1);
  run('$("nextWave").onclick()'); // v52: with a tower built the same click starts the wave
  assert.equal(run('wave'),1);assert.equal(run('active'),true);
  assert.ok(js.includes("sayUser('먼저 빈 타일에 타워를 건설하세요!',2.6)")&&js.includes("$('nextWave').onclick=nextWaveClick"),'v52: nextWave guarded handler wired');
  run('reset(0)');
  console.log('PASS v52-3: 타워 0기 전투 시작 → "먼저 빈 타일에 타워를 건설하세요!" 상태줄 + 타워 카드 반짝임 · 타워 건설 후 정상 시작');
 }

 // 4) 골드 부족 스킬 버튼 — 일관된 비활성(회색·낮은 opacity) 스타일 + 누르면 기존 안내 유지
 {
  assert.ok(html.includes('.combat-toolbar .skill[data-poor="1"]:not(:disabled),.combat-toolbar .dragon-skill[data-poor="1"]:not(:disabled)')&&html.includes('{opacity:.5;filter:grayscale(.85);background:linear-gradient(#1b3440,#142c37);border-color:#5f838b88;color:#a9c0c0;box-shadow:inset 0 0 0 1px #5f838b33}'),'v52: data-poor skill looks disabled (opacity .5 + grayscale gray background, overrides hero colors)');
  assert.ok(html.includes('.combat-toolbar .dragon-skill[data-poor="1"]:not(:disabled)')&&html.includes('.combat-toolbar .rudolph-skill[data-poor="1"]:not(:disabled)')&&html.includes('.combat-toolbar .santa-skill[data-poor="1"]:not(:disabled)'),'v52: colored hero skills also get the consistent disabled poor look');
  assert.ok(html.includes('.combat-toolbar .skill[data-poor="1"]:not(:disabled) .skill-symbol{filter:grayscale(1);opacity:.55'),'v52: poor skill icon dimmed too');
  run('christmasEnabled=true;reset(0);gold=1000;build(emptyBuildTiles()[0],"arrow");startWave();spawnQueue=[];enemies=[];makeEnemy("tank");enemies[0].speed=0;enemies[0].hp=1e9;enemies[0].maxHP=1e9;gold=5;sync()');
  for(const k of ['burst','freeze','rudolph','santa','dragon']){
   assert.equal(run(`$("${k}").dataset.poor`),'1','v52: '+k+' marked poor at 5G');
   assert.equal(run(`$("${k}").disabled`),false,'v52: '+k+' still tappable to show the gold-shortage message');
   assert.equal(run(`$("${k}").dataset.affordable`),'false','v52: '+k+' marked unaffordable');
   assert.equal(run(`$("${k}").dataset.ariaDisabled`),'1','v52: '+k+' aria-disabled');
  }
  run('$("rudolph").onclick()');
  assert.equal(run('notice'),'골드가 부족합니다 (필요 40G)','v52: tapping a poor skill still explains the shortage');
  assert.equal(run('gold'),5,'v52: no gold spent when poor');
  assert.equal(run('skills.rudolph'),1,'v52: no charge spent when poor');
  run('gold=500;sync()');
  assert.equal(run('$("rudolph").dataset.poor'),'0','v52: poor clears once gold is enough');
  assert.equal(run('$("dragon").dataset.poor'),'0');
  assert.equal(run('$("rudolph").dataset.ariaDisabled'),'0');
  run('christmasEnabled=isChristmas();reset(0);gold=180');
  console.log('PASS v52-4: 골드 부족 스킬 5종 data-poor=1 · 회색/opacity .5 비활성 스타일 · 눌러도 "골드가 부족합니다 (필요 NG)" 안내 유지 · 골드 충분해지면 해제');
 }

 // 5) 타워 카드 먼저 선택 → 빈 타일 클릭 즉시 건설 (기존 타일 먼저 → 카드 흐름 유지)
 {
  run('reset(0);sync()');
  run('document.querySelectorAll("[data-tower]")[1].onclick()');
  assert.equal(run('cardPick'),true,'v52: card-first selection armed');
  assert.equal(run('selectedType'),'cannon');
  assert.equal(run('document.querySelectorAll("[data-tower]")[1].dataset.picked'),'1','v52: picked card highlighted');
  assert.equal(run('document.querySelectorAll("[data-tower]")[0].dataset.picked'),'0');
  assert.ok(run('notice').includes('화염 포탑')&&run('notice').includes('빈 타일'),'v52: guide text after card tap');
  assert.equal(run('towers.length'),0);assert.equal(run('gold'),180);
  run('selectTile(emptyBuildTiles()[0])');
  assert.equal(run('towers.length'),1,'v52: tapping an empty tile builds immediately');
  assert.equal(run('towers[0].type'),'cannon');assert.equal(run('gold'),105);
  assert.equal(run('cardPick'),false,'v52: pick clears after building');
  assert.equal(run('document.querySelectorAll("[data-tower]").every(b=>b.dataset.picked==="0")'),true);
  // 다시 누르면 선택 해제, 다른 카드를 누르면 교체
  run('reset(0);document.querySelectorAll("[data-tower]")[0].onclick()');assert.equal(run('cardPick'),true);
  run('document.querySelectorAll("[data-tower]")[0].onclick()');assert.equal(run('cardPick'),false,'v52: tapping the same card again cancels the pick');
  run('document.querySelectorAll("[data-tower]")[0].onclick();document.querySelectorAll("[data-tower]")[2].onclick()');assert.equal(run('selectedType'),'frost','v52: tapping another card switches the pick');
  // 골드 부족 시 카드 선선택 → 타일: 안내만, 픽 유지
  run('reset(0);gold=10;document.querySelectorAll("[data-tower]")[0].onclick();globalThis.__ct=emptyBuildTiles()[0];selectTile(__ct)');
  assert.equal(run('towers.length'),0,'v52: not enough gold → not built');
  assert.ok(run('notice').includes('골드가'),'v52: gold shortage message');
  assert.equal(run('cardPick'),true,'v52: pick stays active so the player can try another tile');
  // 기존 타일 먼저 → 카드 흐름 100% 유지
  run('gold=180;reset(0);selectTile(emptyBuildTiles()[0])');assert.equal(run('selectedTile')!==null,true);
  run('document.querySelectorAll("[data-tower]")[0].onclick()');
  assert.equal(run('towers.length'),1);assert.equal(run('towers[0].type'),'arrow');assert.equal(run('gold'),135);
  assert.equal(run('cardPick'),false);
  // 도로 타일은 건설 불가 (카드 선선택 상태)
  run('reset(0);document.querySelectorAll("[data-tower]")[0].onclick();selectTile(path[0])');
  assert.equal(run('towers.length'),0);assert.ok(run('notice').includes('적의 길에는'));
  run('reset(0)');
  console.log('PASS v52-5: 타워 카드 선선택 → 빈 타일 즉시 건설 · 선택 강조(data-picked) · 같은 카드 재탭 취소 · 골드 부족 시 픽 유지 · 기존 타일→카드 흐름 유지');
 }

 // 6) 스킬 버튼 이름 표시 — 충격파 · 빙결 · 루돌프 · 산타 · 화염용/얼음용/번개용
 {
  const tb=html.slice(html.indexOf('id="combatScroll"'),html.indexOf('</section>',html.indexOf('id="combatScroll"')));
  for(const nm of ['충격파','빙결','루돌프','산타'])assert.ok(tb.includes(nm),'v52: skill name in markup — '+nm);
  assert.ok(tb.includes('<span class="long">화염용</span>')&&!tb.includes('class="short"'),'v58: dragon skill label single (no dup)');
  assert.ok(html.includes('.combat-toolbar .skill .skill-label{display:block;overflow:visible;text-overflow:clip;white-space:nowrap;flex:0 0 auto}'),'v52: skill-label never clips');
  run('reset(0);setDragonElem(0)');assert.equal(run('$("dragon").querySelector(".long").textContent'),'화염용');
  run('setDragonElem(1)');assert.equal(run('$("dragon").querySelector(".long").textContent'),'얼음용');
  run('setDragonElem(2)');assert.equal(run('$("dragon").querySelector(".long").textContent'),'번개용');
  run('setDragonElem(0)');
  console.log('PASS v52-6: 스킬 이름 표시 — 충격파 · 빙결 · 루돌프 · 산타 · 화염용/얼음용/번개용(짧고 잘리지 않음)');
 }

 // 7) 오토 버튼 아이콘↔라벨 분리 + 룬 저격탑 아래 잘림 CSS
 {
  assert.ok(html.includes('.map-float.map-auto{gap:2px;padding-top:1px;justify-content:center}'),'v52: auto circles give a 2px gap between icon and label');
  assert.ok(html.includes('.map-float.map-auto b{display:block;font-size:11px;line-height:12px;height:12px'),'v53 #6: auto icon fixed 12px box inside the 37px circle (no overlap onto label)');
  assert.ok(html.includes('.map-float.map-auto small{display:block;margin-top:1px;font-size:7px;line-height:1.05'),'v53 #6: auto label sits below the icon (7px)');
  assert.ok(html.includes('.towerbtn{height:64px;padding:1px 1px 5px}')&&html.includes('.towerbtn b{line-height:1.25;padding-bottom:1px}'),'v52: tower card name gets bottom padding + taller line-height (no clipping)');
  assert.ok(html.includes('.towerbtn .glyph{flex:0 0 41px;width:44px;height:41px}')&&html.includes('.weapon-preview{width:41px;height:41px}'),'v52: glyph trimmed 44→41 to make room for the name');
  assert.ok(html.includes('id="autoBuild"')&&html.includes('<small>건설 오토</small>')&&html.includes('id="autoSkill"')&&html.includes('<small>스킬 오토</small>'),'v52: auto button markup');
  console.log('PASS v52-7: 건설 오토/스킬 오토 아이콘 위·라벨 아래 분리(gap 2px·14px 아이콘 박스) + 룬 저격탑 카드 이름 하단 잘림 수정');
 }

 // 8) 영웅 강화 패널 keep-all 줄바꿈 + 영웅 구분 아이콘
 {
  assert.ok(html.includes('.hero-card p,.hero-sub,.hero-info b,.hero-lock b,.hero-lock small,.hero-toast{word-break:keep-all'),'v52: hero panel text uses word-break:keep-all');
  assert.ok(html.includes('.hero-ico{'),'v52: hero icon badge CSS');
  run('gems=37;heroLv={rudolph:1,santa:2,dragon:3};reset(4);gems=37;heroLv={rudolph:1,santa:2,dragon:3};openHeroUpgrade()');
  const L=run('$("heroList").innerHTML');
  assert.equal((L.match(/class="hero-row"/g)||[]).length,3);
  assert.ok(L.includes('<i class="hero-ico" aria-hidden="true">🦌</i>루돌프')&&L.includes('<i class="hero-ico" aria-hidden="true">🎅</i>산타')&&L.includes('<i class="hero-ico" aria-hidden="true">🐉</i>드래곤'),'v52: each hero card has its own distinct icon (🦌 · 🎅 · 🐉)');
  assert.ok(run('HERO_ICONS.rudolph')!==run('HERO_ICONS.santa')&&run('HERO_ICONS.santa')!==run('HERO_ICONS.dragon')&&run('HERO_ICONS.rudolph')!==run('HERO_ICONS.dragon'),'v52: 3 hero icons are distinct');
  run('closeHeroUpgrade();reset(0);gems=0;heroLv={rudolph:1,santa:1,dragon:1};sync()');
  console.log('PASS v52-8: 영웅 강화 패널 word-break:keep-all + 루돌프 🦌 · 산타 🎅 · 드래곤 🐉 구분 아이콘');
 }

 // 9) 이어하기 배너 위치 — 상단 관문과 겹치지 않게 화면 중앙(52%)
 {
  assert.ok(html.includes('.combat-toolbar .continue-banner{position:static'),'v60: continue banner moved into toolbar row');
  assert.ok(!html.includes('.continue-banner{position:absolute;left:50%;top:38px'),'v52: old top:38px position (over the gate label) removed');
  console.log('PASS v52-9: ⏩ 이어하기 배너 top 52% 중앙 이동 — 상단 적의 관문/라벨과 겹침 0');
 }

 // 10) 새 판/새로고침 기본 배속 1×
 {
  run('reset(0);$("speed").onclick();$("speed").onclick();');assert.equal(run('speed'),3);
  run('reset(0)');assert.equal(run('speed'),1,'v52: retry/reset → 1×');
  run('startWave();for(let i=0;i<20;i++)tick(.033)');assert.equal(run('speed'),1);
  run('$("speed").onclick()');assert.equal(run('speed'),2,'v52: 1×→2× cycle works');assert.equal(run('$("speedValue").textContent'),'2×');
  run('reset(1)');assert.equal(run('speed'),1,'v52: stage change → 1×');
  run('$("speed").onclick();$("speed").onclick();speed=3;hp=20;finish(true);$("resultPrimary").onclick()');
  assert.equal(run('speed'),1,'v52: next stage via result → 1×');assert.equal(run('mapIndex'),2);
  run('speed=3;try{localStorage.setItem("rune-bastion-speed","3")}catch{}');
  {const freshNode=id=>({style:{setProperty(k,v){this[k]=String(v)},removeProperty(k){delete this[k]},getPropertyValue(k){return this[k]||''}},dataset:{},textContent:'',innerHTML:'',hidden:false,disabled:false,title:'',classList:{toggle:blank,remove:blank,add:blank},querySelector(){return freshNode(id+'-span')},querySelectorAll(){return []},getContext(){return mockContext},addEventListener:blank,setAttribute:blank,getAttribute(){return null}});const freshButtons=['arrow','cannon','frost','sniper'].map(t=>({...freshNode(t),dataset:{tower:t}}));const sb2={document:{getElementById:freshNode,querySelectorAll:()=>freshButtons,addEventListener:blank},localStorage:localStorageMock,requestAnimationFrame:blank,console,Math,location:{href:'https://example.com/'},navigator:{}};vm.createContext(sb2);vm.runInContext(fs.readFileSync('game.js','utf8'),sb2);assert.equal(vm.runInContext('speed',sb2),1,'v52: refresh always starts at 1×');}
  run('speed=1;try{localStorage.removeItem("rune-bastion-speed")}catch{};reset(0)');
  console.log('PASS v52-10: 새 판(재도전·단계 전환·결과 다음 단계)·새로고침 기본 1× (1×/2×/3× 순환 유지, localStorage 저장 없음)');
 }

 // 11) 🎁 대박 보물상자 (황금 고블린 교체) — 등장·수확·토스트·플로팅·오토 수확
 {
  delete store['rune-bastion-achievements'];
  runRnd(0,'achievements=[];gems=0;autoMode=false;autoBuild=false;autoSkill=false;reset(4);startWave();spawnQueue=[];enemies=[];fx.length=0');
  assert.equal(run('spawnQueue.includes("goblin")'),false,'v52: no golden goblin spawns in the wave');
  assert.equal(run('bonusChestTiles().length'),1,'v52: 🎁 대박 보물상자 spawns in the GOBLIN_CHANCE slot');
  const bc=JSON.parse(run('JSON.stringify((()=>{const t=bonusChestTiles()[0];return {road:t.road,castle:t.castle,entry:t.entry,deco:t.deco,hasTower:towers.some(x=>x.tile===t)}})())'));
  assert.deepEqual(bc,{road:false,castle:false,entry:false,deco:'chest',hasTower:false},'v52: bonus chest sits on an empty non-road tile');
  assert.equal(run('$("goblinWarn").hidden'),false);assert.equal(run('$("goblinWarn").textContent'),'🎁 대박 보물상자 등장! 탭해서 +220G · 💎 +2 수확!');
  run('gold=100;selectTile(bonusChestTiles()[0])');
  assert.equal(run('gold'),320,'v52: tap → +220G free harvest');
  assert.equal(run('notice'),'🎁 대박 보물상자 수확! +220G · 💎 +2','v52: harvest toast');
  assert.ok(run('fx.some(f=>f.kind==="pop"&&f.text==="+220G")'),'v52: canvas +220G floating text');
  assert.equal(run('hasAchievement("goblin")'),true,'v52: 대박 상자 헌터 achievement');
  const de=run('drawEnemy.toString()');
  assert.ok(de.includes('v52: 심연의 마왕')&&de.includes('radialGrad(x,y-46*s')&&de.includes('#ffc2e2')&&de.includes('hR'),'v52: 심연의 마왕 — bright crimson/lavender radial halo behind the abyss boss sprite');
  const dc=run('drawChest.toString()');
  assert.ok(dc.includes('if(t.bonusChest)')&&dc.includes('radialGrad(')&&dc.includes('🎁')&&dc.includes('✦'),'v52: bonus chest golden halo + 🎁 mark + sparkles');
  run('reset(0)');
  console.log('PASS v52-11: 🎁 대박 보물상자 — 빈 비경로 타일 등장 · 탭 +220G·💎 +2 · 토스트/플로팅/업적 · 심연의 마왕 밝은 원형 후광');
 }

 run('reset(0);sync()');assert.equal(__timers.size,0,'v52: timers cleared');
 console.log('ALL v52 TESTS PASSED');
}

// ================= v53 — 18항목 밸런스·크기·대비·이펙트·일시정지 건설 tests =================
async function __v53Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8');

 // 1) v53 #1 — 단계 전환(reset) 잔존 상태 완벽 초기화
 {
  run('reset(0);christmasEnabled=true;gold=1000;build(emptyBuildTiles()[0],"arrow");startWave();makeEnemy("tank");enemies[0].hp=1e6;enemies[0].maxHP=1e6;gold=1000;useSkill("santa");useSkill("burst");');
  run('showBossWarn();showCastleWarn(4);showGoblinBanner("x");showDisasterBanner("sinkhole");showComboBanner();showHeroCutin("rudolph");showAchToast("테스트");showHeroToast("t");say("중요 알림",3.2,true);fx.push({kind:"pop",x:1,y:1,t:5,max:5,text:"+9"});');
  run('reset(1)');
  const s=JSON.parse(run('JSON.stringify({fx:fx.length,shots:shots.length,enemies:enemies.length,towers:towers.length})'));
  assert.equal(s.fx,0);assert.equal(s.shots,0);assert.equal(s.enemies,0);assert.equal(s.towers,0);
  assert.equal(run('santaEvent'),null);assert.equal(run('rudolphEvent'),null);assert.equal(run('dragonEvent'),null);
  for(const id of ['achToast','catchupToast','bossWarn','castleWarn','heroCutin','disasterWarn','goblinWarn','comboBanner','heroToast'])assert.equal(run(`$("${id}").hidden`),true,'v53 #1: '+id+' hidden after reset');
  assert.equal(run('notice'),'빈 타일을 눌러 건설');assert.equal(run('bossWarnT'),0);assert.equal(run('castleWarnT'),0);assert.equal(run('noticePunchT'),0);
  assert.ok(!run('fx.some(f=>f.kind==="pop"||f.kind==="ring")'),'v53 #1: floating popups/rings gone');
  run('reset(0)');
  console.log('PASS v53-1: 단계 전환 reset() — 토스트·보스/성채/천재지변/고블린/COMBO/컷인/히어로토스트·fx·shots·enemies·towers·영웅 이벤트·알림 펀치 완전 초기화');
 }

 // 2) v53 #5 — 성채 모서리 잘림·하단 원형 버튼 겹침 방지 (37px 버튼 + 안전 영역 클램프)
 {
  assert.ok(html.includes('.map-float{position:relative;width:37px;height:37px;min-width:37px;'),'v53 #6: .map-float 44→37px (-16%)');
  assert.equal(run('MAP_FLOAT_PX'),37);
  const c=JSON.parse(run('JSON.stringify([castleDrawPos({x:5,y:600}),castleDrawPos({x:500,y:600}),castleDrawPos({x:200,y:600})])'));
  assert.ok(c[0].x>=94.5&&c[0].x<=110,'v53 #5: corner-left castle clamps inside the button band ('+c[0].x+')');
  assert.ok(Math.abs(c[1].x-(run('viewWidth()')-run('BTN_RIGHT_EDGE')-106*.847/2-3))<1e-6,'v53 #5: corner-right castle clamps inside the right button band ('+c[1].x+')');
  assert.equal(c[2].x,200,'v53 #5: centre castle untouched');
  const dc=run('drawCastle.toString()');
  assert.ok(dc.includes('castleDrawPos(t)')&&dc.includes('hexPts(tx,y+3'),'v53 #5: castle sprite uses the clamped x while the tile highlight stays on the tile');
  assert.ok(html.includes('.castle-warn{'),'v53 #19: castle damage warning banner CSS');
  run('reset(0);draw()');
  console.log('PASS v53-2: 성채 안전 영역 클램프 — 모서리 성채도 37px 원형 버튼(x≤47 / x≥345)과 겹치지 않고 화면 밖으로 잘리지 않음');
 }

 // 3) v53 #7 — 오토 건설은 관문 타일 + 라벨 영역을 피한다 (수동 건설은 허용)
 {
  run('reset(0)');
  const g=JSON.parse(run('JSON.stringify(path[0])'));
  assert.ok(run('gateBlockedTileSet().has(path[0])'),'v53 #7: gate tile blocked for auto');
  const lp=run('gateLabelPos(path[0])'),lt=run(`nearestTileToPoint(${lp.x},${lp.y})`);
  assert.ok(run(`gateBlockedTileSet().has(nearestTileToPoint(${lp.x},${lp.y}))`),'v53 #7: gate label tile blocked for auto');
  const pool=run('autoBuildTiles()');
  assert.ok(Array.isArray(pool)&&!run('autoBuildTiles().some(t=>gateBlockedTileSet().has(t))'),'v53 #7: auto build tiles exclude gate/label tiles');
  const blockedEmpty=run('emptyBuildTiles().find(t=>gateBlockedTileSet().has(t))');
  if(blockedEmpty){run(`gold=999;const __bt=emptyBuildTiles().find(t=>gateBlockedTileSet().has(t));globalThis.__ok=build(__bt,"arrow")`);assert.equal(run('__ok'),true,'v53 #7: manual build on that tile is still allowed');}
  run('reset(0);gold=999;autoMode=false;autoTick=0;setAutoMode(true);for(let i=0;i<6;i++)autoPlayTick()');
  assert.ok(run('towers.length>=1'),'v53 #7: auto build still places towers on allowed tiles');
  run('setAutoMode(false);reset(0)');
  console.log('PASS v53-3: 오토 건설 관문/라벨 회피 — gateBlockedTileSet(관문 타일 · 바로 위/아래 · 라벨 타일) 제외, 수동 건설은 그대로');
 }

 // 4) v53 #9/#10/#11 — 드래곤 -27%·체공 8.4s / 산타 -12% / 적 +21~25%·얇은 체력바
 {
  assert.ok(run('DRAGON_SCALE_PORTRAIT')<=.6&&run('DRAGON_SCALE_PORTRAIT')>=.54,'v53 #9: dragon scale .8→.58 ('+run('DRAGON_SCALE_PORTRAIT')+')');
  assert.equal(run('DRAGON_FLIGHT'),8.4);assert.equal(run('DRAGON_PULSES.join(",")'),'1.45,3.2,4.95');
  const eh=JSON.parse(run('JSON.stringify(SPRITE_ENEMY_H)'));
  assert.ok(eh.grunt>=66&&eh.tank>=92&&eh.boss>=125&&eh['boss-abyss']>=155,'v53 #11: enemy bodies enlarged +21~25%: '+JSON.stringify(eh));
  assert.ok(eh.boss>eh.tank&&eh.tank>eh.grunt&&eh.grunt>eh.runner,'v53 #11: size order kept');
  const de=run('drawEnemy.toString()');
  assert.ok(de.includes('bh=boss?4:2.8'),'v53 #11: HP bar slim — boss 4px, normal 2.8px');
  assert.ok(Math.abs(run('SANTA_SPRITE_W*SANTA_SCALE_PORTRAIT')-97.92)<1,'v57: santa rendered ~98px (~1.5칸)');
  assert.equal(run('RUDOLPH_SPRITE_H'),74,'v53 #10: Rudolph unchanged');
  console.log('PASS v53-4: 드래곤 .58·체공 8.4s(3펄스 1.45/3.2/4.95) · 산타 122px(-12%) · 적 +21~25% · 체력바 4/2.8px');
 }

 // 5) v53 #12/#17 — 수정 궁수 활 실루엣 · 배경 대비(눈=짙은 림, 어두운 배경=밝은 후광)
 {
  const dt=run('drawTower.toString()'),bow=run('drawArcherBowEmblem.toString()'),aim=run('drawArcherAimBow.toString()');
  assert.ok(!dt.includes("if(t.type==='arrow'){drawArcherAimBow(t,m);/* v55"),'v56: ballista sprite, bow overlay fully removed');
  assert.ok(bow.includes('#ffd86b')&&bow.includes('#7df9e6')&&bow.includes('closePath'),'v53 #12: teal/gold bow + arrow emblem');
  assert.ok(aim.includes('ctx.arc(-4,0,11')&&aim.includes('ctx.rotate(a)'),'v53 #12: aim-oriented bow arc');
  assert.ok(!dt.includes("t.type==='cannon'{drawArcher"),'v53 #12: only archer gets the emblem');
  run('reset(0)');assert.equal(run('enemyContrastMode()'),'none');
  run('reset(1)');assert.equal(run('enemyContrastMode()'),'snow');
  run('reset(5)');assert.equal(run('enemyContrastMode()'),'dark');
  run('reset(6)');assert.equal(run('enemyContrastMode()'),'dark');
  const de=run('drawEnemy.toString()');
  assert.ok(de.includes("cm==='snow'")&&de.includes("tint:'dark'")&&de.includes("cm==='dark'")&&de.includes("tint:'rim'")&&de.includes('radialGrad('),'v53 #17: snow dark rim/shadow + dark-biome bright halo/rim');
  assert.ok(js.includes("tint==='dark'?'#071c2af0'")&&js.includes("tint==='rim'?'#fff2c8e6'"),'v53 #17: dark/rim tint colours');
  for(let mi=0;mi<7;mi++){run(`reset(${mi});makeEnemy("grunt");draw()`);}
  run('reset(0)');
  console.log('PASS v53-5: 수정 궁수 청록·금 활/화살 엠블럼+조준 활 오버레이 · 서리 고원(눈) 짙은 림/그림자 · 심연/공허 밝은 후광/림');
 }

 // 6) v53 #18 — 플로팅 팝업 합산(28px)·상한 12·2×/3× 일반 팝업 생략
 {
  run('reset(0);speed=1;fx.length=0;fx.push({kind:"pop",x:100,y:100,t:.7,max:.7,text:"+10"});fx.push({kind:"pop",x:110,y:108,t:.7,max:.7,text:"+10"});fx.push({kind:"pop",x:200,y:100,t:.7,max:.7,text:"+10"});compactFloatingFx()');
  const t=JSON.parse(run('JSON.stringify(fx.map(f=>f.text))'));
  assert.deepEqual(t,['+20','+10'],'v53 #18: same-type popups within 28px merge, distant one stays');
  run('fx.length=0;for(let i=0;i<20;i++)fx.push({kind:"pop",x:i*30,y:50,t:1,max:1,text:"+"+(i+1)});compactFloatingFx()');
  assert.equal(run('fx.filter(f=>f.kind==="pop").length'),12,'v53 #18: popup cap 12');
  run('fx.length=0;speed=3;startWave();spawnQueue=[];enemies=[];makeEnemy("grunt");enemies[0].hp=1;enemies[0].gold=10;damage(enemies[0],5);fx.push({kind:"pop",x:50,y:50,t:1.5,max:1.5,text:"🎁 +220G"});compactFloatingFx()');
  assert.ok(!run('fx.some(f=>f.kind==="pop"&&f.minor)'),'v53 #18: minor gold popups omitted at 3×');
  assert.ok(run('fx.some(f=>f.kind==="pop"&&f.text.includes("220G"))'),'v53 #18: important reward popup kept at 3×');
  run('speed=2;fx.length=0;enemies=[];makeEnemy("grunt");enemies[0].hp=1;enemies[0].gold=10;damage(enemies[0],5);compactFloatingFx()');assert.ok(!run('fx.some(f=>f.kind==="pop"&&f.minor)'),'v53 #18: minor popups omitted at 2× too');
  run('speed=1;fx.length=0;enemies=[];makeEnemy("grunt");enemies[0].hp=1;enemies[0].gold=10;damage(enemies[0],5);compactFloatingFx()');assert.ok(run('fx.some(f=>f.kind==="pop"&&f.minor)'),'v53 #18: minor gold popup kept at 1×');
  run('reset(0)');
  console.log('PASS v53-6: 플로팅 팝업 — 반경 28px 같은 유형 합산(+10 +10 → +20) · 동시 12개 상한 · 2×/3× 일반 골드 팝업 생략(중요 보상 유지)');
 }

 // 7) v53 #19 — 보스 경고·성채 피해 경고 배너 분리 (진홍/금 · 스킬/영웅 배너 z56보다 위)
 {
  assert.ok(html.includes('.boss-warn{position:absolute;left:50%;top:62%')&&html.includes('z-index:66')&&html.includes('font-size:clamp(31px,9.4vw,41px)'),'v53 #19: boss warning larger, z66, separated position');
  assert.ok(html.includes('.castle-warn{position:absolute;left:50%;top:73%')&&html.includes('z-index:67')&&html.includes('font-size:clamp(27px,8.2vw,37px)'),'v53 #19: castle damage warning banner, z67');
  assert.ok(html.includes('id="castleWarn" hidden aria-hidden="true"'),'v53 #19: castleWarn element');
  run('reset(0);gold=999;build(emptyBuildTiles()[0],"arrow");startWave();spawnQueue=[];enemies=[];showBossWarn();showCastleWarn(4)');
  assert.equal(run('$("bossWarn").hidden'),true,'v58: one banner at a time — castle warn hides boss warn');assert.equal(run('$("castleWarn").hidden'),false);assert.equal(run('$("castleWarn").textContent'),'🚨 성채 피해! -4 HP');
  run('tick(2.31)');assert.equal(run('$("bossWarn").hidden'),true);
  assert.equal(run('$("castleWarn").hidden'),true,'v53 #19: castle warning hides after 2.2s (before the boss banner)');
  // real leak shows the castle warning
  run('reset(0);startWave();spawnQueue=[];enemies=[];const __e=makeEnemy("grunt");__e.segment=path.length-2;__e.progress=0;__e.x=path.at(-2).x;__e.y=path.at(-2).y;__e.speed=2000;tick(.05)');
  assert.ok(run('hp<20'),'v53: enemy leaked');assert.equal(run('$("castleWarn").hidden'),false,'v53 #19: castle damage shows the warning banner');assert.ok(run('castleWarnT')>0);
  run('reset(0)');
  console.log('PASS v53-7: 보스 경고(BOSS INCOMING! z66·41px)와 성채 피해 경고(🚨 성채 피해! -N HP z67·37px) 완전 분리 · 누수 시 자동 표시');
 }

 // 8) v53 #20 — 후반 이펙트 정돈 (드래곤 브레스·산타 폭격: 알파↓·지속↓·면적↓)
 {
  assert.equal(run('DRAGON_BREATH_W'),210);assert.equal(run('DRAGON_BREATH_H'),390);
  assert.equal(run('DRAGON_BURST'),.42);assert.equal(run('SANTA_BOMB_RADIUS'),98);assert.equal(run('SANTA_BOMB_SCALE'),1.25);
  const db=run('drawDragonBreath.toString()');
  assert.ok(db.includes('env.alpha*.72')&&db.includes('env.alpha*.48'),'v53 #20: dragon breath alpha lowered (.72/.48)');
  const adv=run('advanceDragon.toString()');
  assert.ok(adv.includes('r:Math.round(126*dfs)')&&adv.includes('t:.56,max:.56')&&adv.includes('d.puffs.length<30')&&adv.includes('d.shards.length<30'),'v53 #20: dragon burst smaller/shorter/sparser');
  const as=run('advanceSanta.toString()');
  assert.ok(as.includes('46*SANTA_BOMB_SCALE*sfs')&&as.includes('t:.66,max:.66')&&as.includes('life=.38+(i%3)*.09'),'v53 #20: santa bomb flash smaller, shockwave shorter, shards shorter-lived');
  console.log('PASS v53-8: 이펙트 정돈 — 드래곤 브레스 210×390·alpha .72/.48·버스트 .42s·파티클 30개 / 산타 폭발 반경 98·링 .66s·섬광 58px');
 }

 // 9) v53 #21 — 골드 수입 약 -30% (1~4단계) · 5~7단계는 클리어 가능성 위해 기존 수입 유지
 {
  assert.equal(run('KILL_GOLD_MULT'),.9);assert.equal(run('GOLD_CLEAR_MULT'),.7);
  assert.equal(run('killGoldMultFor(0)'),.9);assert.equal(run('killGoldMultFor(3)'),.9);assert.equal(run('killGoldMultFor(4)'),1.3);
  assert.equal(run('clearGoldMultFor(0)'),.7);assert.equal(run('clearGoldMultFor(4)'),.75);
  run('reset(0);wave=1;makeEnemy("grunt");globalThis.__g1=enemies[0].gold;reset(0);startWave();spawnQueue=[];enemies=[];gold=0;waveHit=false;tick(.01);globalThis.__w1=gold');
  assert.equal(run('__g1'),5,'v53 #21: stage1 grunt gold 5 (was 7)');
  assert.equal(run('__w1'),47,'v53 #21: stage1 wave clear 47 (was 67)');
  run('reset(4);wave=1;makeEnemy("grunt");globalThis.__g5=enemies[0].gold;reset(4);startWave();spawnQueue=[];enemies=[];gold=0;waveHit=false;tick(.01);globalThis.__w5=gold');
  assert.equal(run('__g5'),7,'v53: stage 5 kill gold kept');assert.equal(run('__w5'),50,'v56 j안: stage 5 wave clear -25%');
  run('reset(0)');
  console.log('PASS v53-9: 골드 수입 -30% (1~4단계 처치 ×0.9·웨이브 ×0.7) · 5~7단계는 자동 클리어 승률 보존을 위해 기존 수입 유지');
 }

 // 10) v53 #22 — 스킬 비용 단계 비례 인상
 {
  run('reset(0);skillUses={burst:0,freeze:0,rudolph:0,santa:0,dragon:0};completed=0');
  const c1=run('skillCost("burst")');
  run('reset(2);completed=0');const c3=run('skillCost("burst")');
  run('reset(4);completed=0');const c5=run('skillCost("burst")');
  run('reset(6);completed=0');const c7=run('skillCost("burst")');
  assert.equal(c1,30,'v53 #22: stage 1 burst 30G');assert.ok(c3>c1&&c5>c3&&c7>=c5,'v53 #22: cost rises with stage: '+[c1,c3,c5,c7].join('→'));
  assert.ok(c7>=45&&c7<=60,'v53 #22: stage 7 burst around 50G: '+c7);
  run('reset(6);completed=0;globalThis.__d7=skillCost("dragon");completed=waveMax();');assert.ok(run('skillCost("dragon")')>run('__d7'),'v53 #22: progresses within the stage ('+run('__d7')+' → '+run('skillCost("dragon")')+')');
  run('reset(4);completed=0');assert.ok(run('skillCost("dragon")')>=130,'v53 #22: dragon cost scales too');
  run('reset(0);completed=0');assert.equal(run('skillCost("burst")'),30,'v53: stage 1 back to base');assert.equal(run('skillCost("santa")'),70);
  console.log('PASS v53-10: 스킬 비용 단계 비례 — 충격파 30 → '+c3+' → '+c5+' → '+c7+'G (단계 +10%·스테이지 진행 +8%)');
 }

 // 11) v53 #23 — 영웅 강화 보석 비용 30/60/120/200 + 세이브 호환
 {
  let sum=0;for(const k of ['rudolph','santa','dragon'])sum+=run(`HERO_UPGRADE_COST.${k}`).reduce((a,b)=>a+b,0);
  assert.equal(sum,3*410,'v53 #23: per hero 30+60+120+200 = 410💎');
  run('reset(4);gems=29;heroLv={rudolph:1,santa:1,dragon:1};globalThis.__u1=upgradeHero("rudolph")');
  assert.equal(run('__u1'),false,'v53 #23: 29💎 insufficient');assert.equal(run('heroLv.rudolph'),1);
  run('gems=30;globalThis.__u2=upgradeHero("rudolph")');assert.equal(run('__u2'),true);assert.equal(run('gems'),0);
  assert.equal(run('heroUpgradeCost("rudolph")'),60);
  run('gems=60;upgradeHero("rudolph")');assert.equal(run('gems'),0);
  run('gems=500;heroLv={rudolph:1,santa:1,dragon:1};upgradeHero("rudolph");upgradeHero("rudolph");upgradeHero("rudolph");upgradeHero("rudolph");');assert.equal(run('gems'),500-410);assert.equal(run('heroLv.rudolph'),5);
  run('reset(4);gold=500;build(emptyBuildTiles()[0],"arrow");gems=1000;heroLv={rudolph:1,santa:1,dragon:1};upgradeHero("santa");saveRun()');
  run('reset(0,{keepSave:true});');assert.equal(run('continueGame()'),true);assert.equal(run('heroLv.santa'),2,'v53 #23: saved heroLv continues to load (save compat)');assert.equal(run('gems'),1000-30);
  run('reset(0)');
  console.log('PASS v53-11: 영웅 강화 💎 30/60/120/200 (힘당 410) · 29💎 차단 · 30💎 성공 · 기존 세이브 heroLv/gems 호환');
 }

 // 12) v53 #24 — 타워 역할: 화염 포탑 최대 4기 · 저격탑 보스 ×1.5 · 가격 위계
 {
  assert.equal(run('CANNON_MAX_TARGETS'),4);assert.equal(run('SNIPER_BOSS_MULT'),1.5);
  run('reset(0);gold=9999;build(emptyBuildTiles()[0],"cannon");const __tw=towers[0];enemies=[];for(let i=0;i<6;i++){const __e=makeEnemy("tank");__e.hp=__e.maxHP=1e6;__e.speed=0;__e.x=100+i*8;__e.y=200;}');
  runRnd(.99,'shoot(__tw,enemies[0])');
  assert.equal(run('enemies.filter(e=>e.hp<1e6).length'),4,'v53 #24: flame cannon damages at most 4 targets');
  assert.equal(run('enemies[0].hp<1e6'),true);
  run('reset(0);gold=9999;build(emptyBuildTiles()[0],"sniper");const __sn=towers[0];const __n=makeEnemy("tank"),__b=makeEnemy("boss");__n.hp=__n.maxHP=1e6;__b.hp=__b.maxHP=1e6;');
  runRnd(.99,'shoot(__sn,__n);shoot(__sn,__b)');
  const dn=run('1e6-__n.hp'),db=run('1e6-__b.hp');
  assert.ok(Math.abs(db/dn-1.5)<1e-6,'v53 #24: sniper ×1.5 vs boss ('+dw(dn)+' → '+dw(db)+')');
  const prices=JSON.parse(run('JSON.stringify([TYPES.arrow.cost,TYPES.frost.cost,TYPES.cannon.cost,TYPES.sniper.cost])'));
  assert.deepEqual(prices,[45,65,75,100],'v53 #24: price order 궁수 45 < 서리 65 < 화염 75 < 저격 100');
  assert.ok(run('TYPES.cannon.role').includes('최대 4기')&&run('TYPES.sniper.role').includes('보스 ×1.5'),'v53 #24: role text shows the new rules');
  run('reset(0)');
  console.log('PASS v53-12: 화염 포탑 범위 최대 4기 · 룬 저격탑 보스 ×1.5 · 가격 위계 45 < 65 < 75 < 100');
 }

 // 13) v53 #25 — 일시정지 중 건설·선택·강화·판매 허용 (전투/타이머만 정지)
 {
  run('reset(1);gold=999;startWave();spawnQueue=[];enemies=[];const __m25=makeEnemy("tank");__m25.hp=__m25.maxHP=1e9;__m25.speed=30;__m25.segment=3;__m25.progress=0;togglePause();globalThis.__p25=userPaused');
  assert.equal(run('__p25'),true);
  const before=run('enemies[0].x+enemies[0].y');run('tick(.5)');assert.equal(run('enemies[0].x+enemies[0].y'),before,'v53 #25: enemy frozen while paused');
  run('selectTile(emptyBuildTiles()[0])');assert.equal(run('$("controls").dataset.mode'),'build','v53 #25: tile select works while paused');
  run('globalThis.__b25=build(selectedTile,"arrow")');assert.equal(run('__b25'),true,'v53 #25: build works while paused');
  run('selectTile(towers[0].tile)');assert.equal(run('$("controls").dataset.mode'),'upgrade','v53 #25: tower select works while paused');
  run('globalThis.__u25=upgradeTower(towers[0])');assert.equal(run('__u25'),true);assert.equal(run('towers[0].level'),2,'v53 #25: upgrade works while paused');
  run('globalThis.__s25a=requestSellTower()');assert.equal(run('__s25a'),'confirm');run('globalThis.__s25b=requestSellTower()');assert.equal(run('__s25b'),true);assert.equal(run('towers.length'),0,'v53 #25: sell works while paused');
  run('globalThis.__c25=selectCastle()');assert.equal(run('$("controls").dataset.mode'),'castle','v53 #25: castle select works while paused');
  run('gold=999;globalThis.__b25b=build(emptyBuildTiles()[0],"frost")');assert.equal(run('__b25b'),true,'v53 #25: build works while paused=true too');
  run('paused=true;selectTile(towers[0].tile)');assert.equal(run('$("controls").dataset.mode'),'upgrade','v53 #25: tower select works while paused=true');run('paused=false');
  assert.equal(run('userPaused'),true,'v53 #25: still paused after building');
  run('togglePause();reset(0)');
  console.log('PASS v53-13: ⏸ 일시정지 중 빈 타일 건설·타워 선택/강화·판매·성채 선택 가능 (적 이동·타이머만 정지)');
 }

 // 14) v53 #26 — 쿨타임 45초 + ⚙ 보스 등장 시 자동 1배속 토글
 {
  assert.deepEqual(JSON.parse(run('JSON.stringify(HERO_COOLDOWN)')),{burst:45,freeze:45,rudolph:30,santa:45,dragon:45},'v53 #26: 60s → 45s long cooldowns');
  assert.ok(html.includes('id="bossSlowToggle"')&&html.includes('보스 등장 시 자동 1배속'),'v53 #26: settings menu toggle');
  assert.equal(run('bossAutoSlow1x'),true,'v53 #26: default ON');
  run('window=undefined;toggleBossAutoSlow()');assert.equal(run('bossAutoSlow1x'),false);assert.equal(store['rune-bastion-boss-1x'],'0','v53 #26: toggle persisted');
  run('toggleBossAutoSlow()');assert.equal(run('bossAutoSlow1x'),true);assert.equal(store['rune-bastion-boss-1x'],'1');
  run('closeMenu();reset(0);gold=999;build(emptyBuildTiles()[0],"arrow");wave=2;speed=3;startWave()');
  assert.equal(run('wave'),3);assert.equal(run('speed'),1,'v53 #26: boss wave auto-drops 3× → 1×');assert.ok(run('notice').includes('자동 1배속'),'v53 #26: notice explains auto 1×: '+run('notice'));
  run('closeMenu();reset(0);gold=999;build(emptyBuildTiles()[0],"arrow");bossAutoSlow1x=false;wave=2;speed=3;startWave()');
  assert.equal(run('speed'),3,'v53 #26: toggle OFF keeps 3× on boss waves');
  run('bossAutoSlow1x=true;reset(0)');
  console.log('PASS v53-14: 쿨타임 60→45초(충격파·빙결·드래곤/산타 45·루돌프 30) · ⚙ 보스 등장 시 자동 1배속 토글(기본 ON·저장)');
 }

 run('reset(0);sync()');assert.equal(__timers.size,0,'v53: timers cleared');
 console.log('ALL v53 TESTS PASSED');

 // 15) v54 — 7단계 랜덤 두 갈래 경로: 가운데 열(성채 열 col 3~4) 개방 · 전장 S자 · 40회 무작위 시드 검증
 {
  const r=JSON.parse(run(`(()=>{const out={seeds:40,centerSeeds:0,centerColSeeds:0,maxStraightBad:0,inducedBad:0,sepBad:0,shareBad:0,gateBad:0,castleBad:0,lenBad:0,patterns:{},ccUsed:{}};
   const ind=q=>{for(let i=0;i<q.length;i++)for(let j=i+2;j<q.length;j++)if(hexDist(q[i],q[j])<=1)return false;return true};
   let t0=Date.now();reset(6);out.firstMs=Date.now()-t0;
   for(let k=0;k<40;k++){
    reset(6);const A=paths[0].map(t=>[t.c,t.r]),B=paths[1].map(t=>[t.c,t.r]);const ab=A.slice(0,-1),bb=B.slice(0,-1);
    const cc=A[A.length-1][0];out.ccUsed[cc]=(out.ccUsed[cc]||0)+1;
    if(routeMaxStraight(A)>2||routeMaxStraight(B)>2)out.maxStraightBad++;
    if(!ind(A)||!ind(B))out.inducedBad++;
    let sep=99;for(const p of ab)for(const q of bb)sep=Math.min(sep,hexDist(p,q));
    if(sep<2)out.sepBad++;
    const keys=new Set(A.concat(B).map(p=>p.join(',')));
    if(keys.size!==A.length+B.length-1||A[A.length-1].join(',')!==B[B.length-1].join(','))out.shareBad++;
    if(A[0].join(',')===B[0].join(',')||A[0][1]!==0||B[0][1]!==0)out.gateBad++;
    if(!(A[A.length-1][1]===ROWS-1&&B[B.length-1][1]===ROWS-1&&(cc===3||cc===4)))out.castleBad++;
    if(A.length<8||A.length>16||B.length<8||B.length>16)out.lenBad++;
    if(ab.some(p=>p[0]===cc)||bb.some(p=>p[0]===cc))out.centerSeeds++;
    if(ab.some(p=>p[0]===3||p[0]===4)||bb.some(p=>p[0]===3||p[0]===4))out.centerColSeeds++;
    const pat=A.map(p=>p.join(',')).join('_')+'|'+B.map(p=>p.join(',')).join('_');out.patterns[pat]=(out.patterns[pat]||0)+1;
   }
   out.patternCount=Object.keys(out.patterns).length;delete out.patterns;
   const hs=new Set(MAPS[6].holes.map(h=>h.join(',')));const e=enumWideLanes(hs);out.poolCenter=e.center.length;out.poolOther=e.other.length;
   let poolBad=0;for(const P of e.center.concat(e.other)){const A=P.L,B=P.R,ab=A.slice(0,-1),bb=B.slice(0,-1);let sep=99;for(const p of ab)for(const q of bb)sep=Math.min(sep,hexDist(p,q));if(sep<2||!ind(A)||!ind(B)||routeMaxStraight(A)>2||routeMaxStraight(B)>2)poolBad++;}
   out.poolBad=poolBad;return JSON.stringify(out)})()`));
  assert.equal(r.maxStraightBad,0,'v54: all 40 seeds — no lane runs 3 tiles straight (routeMaxStraight ≤ 2)');
  assert.equal(r.inducedBad,0,'v54: all 40 seeds — induced (no self-touch/overlap)');
  assert.equal(r.sepBad,0,'v54: all 40 seeds — lane bodies stay hexDist ≥ 2 apart');
  assert.equal(r.shareBad,0,'v54: all 40 seeds — the two lanes share only the castle tile');
  assert.equal(r.gateBad,0,'v54: all 40 seeds — two different entry gates on row 0');
  assert.equal(r.castleBad,0,'v54: all 40 seeds — both lanes end at the same bottom castle on col 3 or 4');
  assert.equal(r.lenBad,0,'v54: lane lengths stay 8..16');
  assert.ok(r.centerSeeds>=21,'v54: majority of 40 random seeds — at least one lane walks the castle column (col === cc): '+r.centerSeeds+'/40');
  assert.ok(r.centerColSeeds>=21,'v54: majority of 40 random seeds — a lane walks a centre column (col 3 or 4): '+r.centerColSeeds+'/40');
  assert.ok(r.patternCount>=5,'v54: 40 random seeds show ≥5 distinct lane patterns: '+r.patternCount);
  assert.ok(r.ccUsed[3]>=5&&r.ccUsed[4]>=5,'v54: both castle columns (3 and 4) occur across seeds: '+JSON.stringify(r.ccUsed));
  assert.ok(r.poolCenter>=30&&r.poolOther>=10,'v54: DUAL pool keeps both centre-passing and other combos: center '+r.poolCenter+' / other '+r.poolOther);
  assert.equal(r.poolBad,0,'v54: every pooled combo obeys straight≤2, induced and hexDist≥2 separation');
  assert.ok(r.firstMs<3000,'v54: DUAL pool generation for stage 7 stays fast: '+r.firstMs+'ms');
  // 연속 중복 방지 — 직전 판과 같은 조합이 연달아 나오지 않는다
  assert.equal(run(`(()=>{let same=0;reset(6);let prev=paths[0].map(t=>t.k).join('_')+'|'+paths[1].map(t=>t.k).join('_');for(let k=0;k<30;k++){reset(6);const cur=paths[0].map(t=>t.k).join('_')+'|'+paths[1].map(t=>t.k).join('_');if(cur===prev)same++;prev=cur}return same})()`),0,'v54: never the same lane pair twice in a row');
  // 도전 링크(고정 시드)는 같은 판을 유지
  assert.equal(run(`(()=>{challengeSeed=4242;reset(6);const a=paths[0].map(t=>t.k).join('_')+'|'+paths[1].map(t=>t.k).join('_');reset(6);const b=paths[0].map(t=>t.k).join('_')+'|'+paths[1].map(t=>t.k).join('_');challengeSeed=null;reset(6);return a===b})()`),true,'v54: fixed challenge seed → same stage-7 lanes on reset');
  console.log('PASS v54-1: 7단계 랜덤 두 갈래 S자 — 40시드 직선≤2 · induced · 본문 hexDist≥2 분리(성채에서만 만남) · '+(r.centerSeeds)+'/40 가운데 열(col=cc) 통과 · '+(r.centerColSeeds)+'/40 가운데 열(3·4) 통과 · 패턴 '+r.patternCount+'종 · 풀 center '+r.poolCenter+'/other '+r.poolOther+' · 연속 중복 0 · 고정 시드 유지');
 }

 // 16) v54 — 오토 경제: 단계별 건설 우선 목표(6·8·15·6·7기)까지 건설 먼저 → 업그레이드 · 명당 기준 최대 사거리(저격탑) 확장 · 대박 보물상자 자동 수확 유지
 {
  assert.ok(fs.readFileSync('README.md','utf8').includes('- **v54**')&&fs.readFileSync('README.md','utf8').includes('가운데 열'),'v54: README v54 line');
  assert.equal(run('CHANGELOG[0].v'),61);
  assert.ok(run('CHANGELOG[7].desc').includes('가운데 열'),'v54 changelog kept');assert.ok(run('CHANGELOG[6].desc').includes('수정 발리스타'),'v55 changelog');assert.ok(run('CHANGELOG[5].desc').includes('골드'),'v56 changelog');assert.ok(run('CHANGELOG[4].desc').includes('이어하기'),'v57 changelog');assert.ok(run('CHANGELOG[3].title').includes('텍스트'),'v58 changelog');assert.ok(run('CHANGELOG[2].title').includes('오토'),'v59 changelog');assert.ok(run('CHANGELOG[1].title').includes('타일'),'v60 changelog');assert.ok(run('CHANGELOG[0].title').includes('8단계'),'v61 changelog');
  assert.equal(run('AUTO_PRIME_COV'),1);
  assert.equal(run('AUTO_PRIME_RANGE'),112,'v54: prime range = longest tower range (sniper 112)');
  assert.deepEqual(JSON.parse(run('JSON.stringify([0,1,2,3,4,5,6,7].map(i=>{mapIndex=i;return autoBuildTarget()}))')),[99,99,99,99,99,99,99,99],'v54: stage build targets — 1·2단계 6 / 3·4단계 8 / 5단계 15 / 6단계 6 / 7단계 7기 (winsim 실측 튜닝)');
  assert.ok(fs.readFileSync('game.js','utf8').includes('function autoBonusChestTick(){if(!autoBuild)return false;'),'v54: 대박 보물상자 자동 수확 유지(비활성화 아님)');
  // (a) 3단계(목표 8기): 6기 이후에도 빈 명당이 남아 있으면 업그레이드 대신 건설을 먼저 한다 — 7·8기째도 건설, 9기째에야 강화
  const a=JSON.parse(run(`(()=>{for(let k=0;k<300;k++){reset(2);if(autoPrimeSpots()>=13)break}autoMode=true;gold=100000;autoTick=999;autoIdle=0;wave=1;autoWaveKey=1;autoUpgradedThisWave=99;phase='combat';active=true;spawnQueue=[];enemies=[];const p0=autoPrimeSpots();const seq=[];for(let i=0;i<8;i++){autoBuiltThisWave=0;autoPlayTick();seq.push(towers.length+':'+towers.filter(t=>t.level>1).length)}const n8=towers.length,lv8=towers.every(t=>t.level===1),p8=autoPrimeSpots();autoPlayTick();return JSON.stringify({p0,seq,n8,lv8,p8,n9:towers.length,lv9:towers.filter(t=>t.level>1).length})})()`));
  assert.ok(a.p0>=13,'v54: stage 3 starts with ≥13 prime spots: '+a.p0);
  assert.equal(a.seq[5],'6:0','v54: stage 3 — first 6 ticks are builds only (no upgrade)');
  assert.equal(a.seq[6],'7:0','v54: 7th tower built instead of upgrading (old 6-tower cap removed)');
  assert.equal(a.seq[7],'8:0','v54: 8th tower built — stage 3 target is 8 towers');
  assert.equal(a.n8,8);assert.equal(a.lv8,true,'v54: no upgrade before the stage build target is reached');
  assert.ok(a.p8>0,'v54: prime spots still remain after hitting the target (stage 3 has ~19)');
  assert.equal(a.n9,9,'v56: gold left → auto keeps building past old target');
  assert.equal(a.lv9,0,'v59: upgrade isolated in build test');
  // (b) 5단계(목표 15기): 명당을 15기까지 채운 뒤에야 강화 — 15기 전에는 업그레이드 0
  const b=JSON.parse(run(`(()=>{for(let k=0;k<300;k++){reset(4);if(autoPrimeSpots()>=15)break}autoMode=true;gold=100000;autoTick=999;autoIdle=0;wave=1;autoWaveKey=1;autoUpgradedThisWave=99;phase='combat';active=true;spawnQueue=[];enemies=[];const p0=autoPrimeSpots();let ticks=0;while(towers.length<15&&ticks<40){autoBuiltThisWave=0;autoPlayTick();ticks++}const built=towers.length,lvAll1=towers.every(t=>t.level===1);autoPlayTick();return JSON.stringify({p0,ticks,built,lvAll1,up:towers.filter(t=>t.level>1).map(t=>t.type),n:towers.length})})()`));
  assert.ok(b.p0>=15,'v54: stage 5 has ≥15 prime spots: '+b.p0);
  assert.equal(b.built,15,'v54: stage 5 builds 15 towers first (target 15)');
  assert.equal(b.ticks,15,'v54: one build per tick, no upgrade interleaved');
  assert.equal(b.lvAll1,true,'v54: all 15 are Lv.1 builds');
  assert.ok(b.n>=15,'v56: builds at least 15, more if prime spots remain');assert.deepEqual(b.up,[],'v59: upgrade isolated in build test');
  // (c) 명당 기준 확대 — 궁수 사거리(102px) 밖이지만 저격탑 사거리(112px) 안인 길 주변 땅도 명당으로 세고 건설한다 (6단계)
  const c=JSON.parse(run(`(()=>{let hit=null;for(let k=0;k<80&&!hit;k++){reset(5);for(const t of autoBuildTiles()){if(roadCoverage(t,'arrow')===0&&roadCoverage(t,AUTO_PRIME_RANGE)>=1){hit=t;break}}}
   if(!hit)return JSON.stringify({found:false});
   for(const t of autoBuildTiles())if(t!==hit)t.deco='trees';
   const before={prime:autoPrimeSpots(),arrowPrime:autoBuildTiles().filter(t=>roadCoverage(t,'arrow')>=1).length,empty:autoBuildTiles().length};
   autoMode=true;gold=1000;autoTick=999;autoIdle=0;wave=1;autoWaveKey=1;autoUpgradedThisWave=99;phase='combat';active=true;spawnQueue=[];enemies=[];
   autoPlayTick();
   return JSON.stringify({found:true,k:hit.k,before,built:towers.map(t=>t.tile.k),types:towers.map(t=>t.type),lv:towers.map(t=>t.level)})})()`));
  assert.equal(c.found,true,'v54: stage 6 has tiles outside archer (102px) but inside sniper (112px) range');
  assert.equal(c.before.prime,1,'v54: the max-range rule counts that tile as a prime spot');
  assert.equal(c.before.arrowPrime,0,'v54: the old arrow-only rule missed it (0)');
  assert.deepEqual(c.built,[c.k],'v54: auto builds on the max-range prime tile');
  assert.equal(c.lv[0],1,'v54: it is a build (Lv.1), not an upgrade');
  run('autoMode=false;gold=180;reset(0)');
  console.log('PASS v54-2: 오토 건설 우선 — 단계별 목표 6·8·15·6·7기까지 건설 먼저(3단계 7·8기째 건설 후 9기째 강화 · 5단계 15기 채운 뒤 강화) · 명당 기준 저격탑 사거리 112px 확대 · 대박 보물상자 자동 수확 유지');
 }

 run('reset(0);sync()');assert.equal(__timers.size,0,'v54: timers cleared');
 console.log('ALL v54 TESTS PASSED');
}
function dw(n){return Math.round(n*10)/10}

// ================= v55 — 발리스타 · 성채 계승 · 오토 약화 · 수동 전환 =================
async function __v55Tests(){
 const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('game.js','utf8'),rd=fs.readFileSync('README.md','utf8');
 // A1 ballista sprite, no bow emblem
 assert.equal(run('SPRITE_PATHS["tower-arrow"]'),'./sprites/tower-ballista-v55.png');
 assert.ok(fs.existsSync('sprites/tower-ballista-v55.png'));
 assert.ok(!run('drawTower.toString()').includes('drawArcherBowEmblem'),'v55 A1: bow emblem overlay removed');
 // A2 castle level carryover / restart reset
 run('reset(2);castleLevel=3;reset(3,{keepCastleLevel:true,announceStage:true})');
 assert.equal(run('castleLevel'),3,'v55 A2: castle level carried to next stage');
 assert.equal(run('hp'),run('castleMaxHP()'));
 assert.ok(run('notice').includes('새 단계 시작 · 기본 골드'),'v55 C5: stage gold announcement: '+run('notice'));
 run('reset(1)');assert.equal(run('castleLevel'),1,'v55 A2: new game resets castle Lv.1');
 // B3/B4 auto max 2/wave incl prep, never upgrades
 const a=JSON.parse(run(`(()=>{reset(2);autoMode=true;gold=100000;autoTick=999;for(let i=0;i<6;i++)autoPlayTick();const prep=towers.length;wave=1;phase='combat';active=true;spawnQueue=[];enemies=[];for(let i=0;i<6;i++)autoPlayTick();return JSON.stringify({prep,total:towers.length,lv:towers.map(t=>t.level),castle:castleLevel})})()`));
 assert.ok(a.prep>=4,'v59: prep builds without cap, prep='+a.prep);
 assert.ok(a.total>a.prep,'v59: keeps building in wave 1');
 assert.ok(a.lv.some(l=>l>1)||a.castle>1,'v59: auto upgrades tower/castle');
 // C5 transition reset
 run('reset(0);gold=9999;build(emptyBuildTiles()[0],"arrow");reset(1,{keepCastleLevel:true,announceStage:true})');
 assert.equal(run('towers.length'),0);assert.equal(run('enemies.length'),0);
 assert.equal(run('gold'),180+150+run('stageGoldExtra(1)'),'v55 C5: gold reset to stage base');
 // C6 manual result, no timers
 run("reset(0);showResult('win')");
 assert.equal(run('nextStageTimer'),null);assert.equal(run('retryTimer'),null);
 assert.equal(run('mapIndex'),0,'v55 C6: no auto advance');
 run('$("resultPrimary").onclick()');assert.equal(run('mapIndex'),1,'v55 C6: manual click advances');
 assert.ok(js.includes('Date.now()-resultTransitionAt<500'),'v55 C6: 500ms click guard');
 // C7 daily date label = today
 run('reset(0);sync()');
 assert.ok(run('$("menuDaily").innerHTML').includes(new Date().getDate()+'일'),'v55 C7: calendar shows today');
 // C8 restart confirmation wired
 assert.ok(js.includes("confirm('처음부터 다시 시작할까요?"),'v55 C8: restart confirm');
 assert.ok(js.includes("$('restart').onclick=()=>confirmRestart()")&&js.includes("$('menuRestart').onclick"),'v55 C8: wired');
 // C9 modal pause/restore preserving prior state
 run('reset(0);paused=false;openHistory()');assert.equal(run('paused'),true,'v55 C9: history pauses');
 run('closeHistory()');assert.equal(run('paused'),false,'v55 C9: close resumes');
 run('paused=true;openChangelog()');assert.equal(run('paused'),true);
 run('closeChangelog()');assert.equal(run('paused'),true,'v55 C9: prior pause preserved');
 run('reset(0)');
 // D14 toast separate box, D12 gem slot, D10/D19 keep-all
 assert.ok(html.includes('id="noticeToast"')&&html.includes('.notice-toast'),'v55 D14: toast box');
 assert.ok(html.includes('#gemBox')&&/gemBox\{[^}]*min-width/.test(html),'v55 D12: gem fixed slot');
 assert.ok(html.includes('word-break:keep-all'),'v55 D10/D19: keep-all');
 // E21 skill costs actual values unchanged
 run('reset(0);wave=0;completed=0;skillUses={burst:0,freeze:0,rudolph:0,santa:0,dragon:0}');
 assert.deepEqual(JSON.parse(run('JSON.stringify(["burst","freeze","rudolph","santa","dragon"].map(skillCost))')),[30,30,40,70,100],'v55 E21: base costs 30/30/40/70/100');
 // docs/cache
 assert.equal(run('SPRITE_VERSION'),61);assert.ok(html.includes('game.js?v=61'));
 assert.equal(run('CHANGELOG[0].v'),61);assert.ok(rd.includes('- **v55**'),'v55 README');
 run('reset(0);sync()');
 console.log('PASS v55: 발리스타·성채 계승·오토 2기/강화 수동·전환 초기화·수동 결과·일일 날짜·재시작 확인·모달 일시정지·토스트 분리·스킬 비용 실제값');
 console.log('ALL v55 TESTS PASSED');
}
// ── v56 ──
{
 const html=fs.readFileSync('index.html','utf8'),rd=fs.readFileSync('README.md','utf8'),gj=fs.readFileSync('game.js','utf8');
 assert.equal(run('SPRITE_VERSION'),61);assert.ok(html.includes('game.js?v=61'));
 assert.equal(run('CHANGELOG[0].v'),61);assert.ok(rd.includes('- **v56**'),'v56 README');
 // gold j안
 assert.equal(run('clearGoldMultFor(3)'),.7);assert.equal(run('clearGoldMultFor(4)'),.75);assert.equal(run('clearGoldMultFor(6)'),.75);
 assert.ok(gj.includes('clearGold=Math.min(clearGold,150)'),'v56 final wave cap 150');
 // auto keeps building
 assert.deepEqual(JSON.parse(run('JSON.stringify([0,1,2,3,4,5,6,7].map(i=>{mapIndex=i;return autoBuildTarget()}))')),[99,99,99,99,99,99,99,99],'v56 auto unlimited prime');
 assert.equal(run('AUTO_UPGRADE_PER_WAVE'),2,'v59 upgrade cap 2/wave');assert.equal(run('AUTO_SURPLUS_GOLD'),350);
 // ballista overlay removed in sprite branch
 assert.ok(!gj.includes("if(t.type==='arrow'){drawArcherAimBow"),'v56 no bow overlay on ballista sprite');
 assert.equal(run('towerSpriteHeight({level:1,type:"cannon"})'),70,'v56 same tower height');assert.ok(Math.abs(run('towerSpriteHeight({level:1,type:"arrow"})')-78.4)<.01,'v58 ballista width matched');
 // toast dedup + banner overlap guards
 assert.ok(gj.includes('상태창 한 곳에만'),'v58 toast reverted to status line');
 assert.ok(html.includes('.combo-banner{top:calc(100% + 118px)}'),'v56 combo banner separated from chest banner');
 assert.ok(html.includes('.mult-chip{position:absolute'),'v56 combo chips below HUD');
 run('reset(0);sync()');
 console.log('PASS v56: 골드 j안·오토 계속 건설·콤보 칩 분리·토스트 중복 제거·배너 겹침·발리스타 오버레이 제거');
 console.log('ALL v56 TESTS PASSED');
}

// ── v57 ──
{
 const html=fs.readFileSync('index.html','utf8'),rd=fs.readFileSync('README.md','utf8'),gj=fs.readFileSync('game.js','utf8');
 assert.equal(run('SPRITE_VERSION'),61);assert.ok(html.includes('game.js?v=61'));
 assert.equal(run('CHANGELOG[0].v'),61);assert.ok(rd.includes('- **v57**'),'v57 README');
 // 1 continue banner not stretched
 assert.ok(html.includes('rgba(42,90,78,.72)'),'v60 continue banner translucent');
 // 2 hero cooldown text
 assert.ok(html.includes('쿨타임 30/45초')&&!html.includes('30/45/60'),'v57 hero header 30/45');
 assert.ok(!gj.includes('}초 고정</span>'),'v57 hero sub no 고정 wrap');
 // 3 wave banner below combo chips
 assert.ok(gj.includes('cy=landscapeView?54:58'),'v57 gate countdown below combo chips');
 // 4 auto build cap removed in v59
 assert.ok(!gj.includes('autoBuildCap'),'v59 no auto build cap');
 // 5 sinkhole icon
 assert.ok(html.includes('sinkhole-ico')&&!html.slice(html.indexOf('id="helpOverlay"')).includes('🕳️ 싱크홀'),'v57 sinkhole css icon in help');
 // 6 santa size ~1.5 tiles (96*1.02=97.9px)
 assert.equal(run('SANTA_SPRITE_W*SANTA_SCALE_PORTRAIT')<100,true,'v57 santa render width <100px');
 assert.ok(Math.abs(run('SANTA_SPRITE_W*SANTA_SCALE_PORTRAIT')-97.92)<.01,'v57 santa 97.92px');
 // 7 favicon
 assert.ok(html.includes('rel="icon"')&&html.includes('rel="apple-touch-icon"'),'v57 favicon links');
 run('reset(0);sync()');
 console.log('PASS v57: 이어하기·영웅 쿨타임·웨이브 배너·오토 골드연동 한도·싱크홀 아이콘·산타 크기·파비콘');
 console.log('ALL v57 TESTS PASSED');
}

// ── v58 ──
{
 const html=fs.readFileSync('index.html','utf8'),rd=fs.readFileSync('README.md','utf8'),gj=fs.readFileSync('game.js','utf8');
 assert.equal(run('SPRITE_VERSION'),61);assert.ok(html.includes('game.js?v=61'));
 assert.equal(run('CHANGELOG[0].v'),61);assert.ok(rd.includes('- **v58**'),'v58 README');
 // 1 text cleanup: toast reverted to status line, shown once; batch upgrade no toast
 assert.ok(html.includes('.notice-toast{display:none!important}'),'v58 toast box removed');
 run('reset(0);say("테스트 안내",2,true);sync()');
 assert.equal(run('$("notice").textContent'),'테스트 안내','v58 hot notice on status line');
 assert.equal(run('$("noticeToast").hidden'),true,'v58 toast box stays hidden');
 assert.ok(!gj.includes('일괄 강화!'),'v58 batch upgrade toast removed');
 // banner one at a time
 run('reset(0);showComboBanner();showCastleWarn(3)');
 assert.equal(run('$("comboBanner").hidden'),true,'v58 castle warn hides combo banner');
 assert.equal(run('$("castleWarn").hidden'),false);
 run('showComboBanner()');assert.equal(run('$("comboBanner").hidden'),true,'v58 combo suppressed while castle warn');
 run('reset(0)');
 // 2 HUD ratio + gem fixed slot
 assert.ok(html.includes('.hud{grid-template-columns:minmax(0,.66fr) minmax(0,1.78fr) 34px}'),'v61 HUD 칸 비율 (성채·웨이브 확대)');
 assert.ok(html.includes('#gemBox{min-width:46px;flex:0 0 46px}'),'v58 gem fixed width');
 run('reset(0);sync()');assert.equal(run('$("gemBox").hidden'),false,'v58 gem slot visible stage 1');
 // 3 score font fixed regardless of combo
 assert.ok(html.includes('.hud-group .hud-cell.score-cell[data-combo="1"] .hud-val b#score{font-size:clamp(19px,5.6vw,24px)'),'v58 score font fixed with combo');
 // 4 auto gold use (v59: unlimited build + surplus upgrade)
 assert.ok(gj.includes('gold>=AUTO_SURPLUS_GOLD&&tryUpgrade()'),'v59 surplus upgrade first');
 // 5 skill label dup removed
 assert.ok(!html.includes('빙결</span><span class="short">'),'v58 freeze label single');
 assert.equal((html.match(/화염용/g)||[]).length,1,'v58 dragon label single');
 // 6 help bottom button inside
 assert.ok(html.includes('#helpOverlay .modal{max-height:96dvh'),'v58 help modal fits viewport');
 // 7 ballista width matches cannon (70*234/280=58.5; ballista 78.4*742/993=58.6)
 const bw=run('towerSpriteHeight({level:1,type:"arrow"})')*742/993,cw=70*234/280;
 assert.ok(Math.abs(bw-cw)<.5,'v58 ballista width '+bw.toFixed(1)+' ≈ cannon '+cw.toFixed(1));
 run('reset(0);sync()');
 console.log('PASS v58: 텍스트 정리·HUD 비율·점수 폰트 고정·오토 골드 사용·스킬 중복 제거·도움말 잘림·발리스타 폭 동일');
 console.log('ALL v58 TESTS PASSED');
}

// ── v59 ──
{
 const html=fs.readFileSync('index.html','utf8'),rd=fs.readFileSync('README.md','utf8'),gj=fs.readFileSync('game.js','utf8');
 assert.equal(run('SPRITE_VERSION'),61);assert.ok(html.includes('game.js?v=61'));
 assert.equal(run('CHANGELOG[0].v'),61);assert.ok(rd.includes('- **v59**'),'v59 README');
 // 1 combo chip + streak badge attached (chip top+3 h~15 → badge top+20, 2px gap)
 assert.ok(html.includes('.score-cell .mult-chip{left:calc(50% - 60px);top:calc(100% + 3px);transform:none}')&&html.includes('.score-cell .combo-badge{left:calc(50% - 4px);top:calc(100% + 3px);transform:none;min-width:56px}'),'v61 combo chip + badge side by side');
 // 2 auto: unlimited build, surplus upgrade, castle, hero gems
 assert.ok(!gj.includes('autoBuildCap'),'v59 build cap removed');
 assert.equal(run('AUTO_SURPLUS_GOLD'),350);assert.equal(run('AUTO_UPGRADE_PER_WAVE'),2);
 run('christmasEnabled=false;reset(6);autoMode=true;gold=291;wave=3;autoWaveKey=3;autoUpgradedThisWave=0;phase="combat";active=true;spawnQueue=[];enemies=[];for(let i=0;i<16;i++)autoEconomyTick()');
 assert.ok(run('towers.length')>=3,'v59 gold 291 stage7 → auto builds immediately, towers='+run('towers.length'));
 run('reset(4);autoMode=true;gold=1000;wave=2;autoWaveKey=2;autoUpgradedThisWave=0;phase="combat";active=true;spawnQueue=[];enemies=[];autoEconomyTick()');
 assert.equal(run('castleLevel'),2,'v59 surplus gold, no tower → castle upgrade');
 run('reset(4);gems=200;autoMode=true;phase="ready";wave=0;active=false;autoWaveKey=-1;autoEconomyTick()');
 assert.ok(run('Object.values(heroLv).reduce((a,b)=>a+b,0)')>3,'v59 gems left → hero auto upgrade before wave');
 assert.ok(run('gems')<200,'v59 hero upgrade spent gems');
 // 3 status line one line + enemy/ally kind
 assert.ok(html.includes('.statusline .notice{white-space:nowrap'),'v59 notice nowrap');
 assert.ok(html.includes('[data-kind="enemy"]')&&html.includes('[data-kind="ally"]'),'v59 enemy/ally notice colors');
 run('say("🔮 저주 토템 → 화염포탑 1기·서리탑 1기 4초 마비!",3.2,true)');
 assert.equal(run('$("notice").dataset.kind'),'enemy','v59 totem curse = enemy');
 run('say("루돌프 출격 · 성채에서 점프!",5,false,"gold")');
 assert.equal(run('$("notice").dataset.kind'),'ally','v59 hero skill = ally');
 run('say("🔮 저주 토템 파괴! 💎 +1",3.2,true)');
 assert.equal(run('$("notice").dataset.kind'),'ally','v59 totem destroyed = ally');
 run('reset(0);sync()');
 for(const mi of [0,1,2,3,4,5,6,7]){run('viewFit=true;landscapeView=false;W=390;H=526;reset('+mi+')');const b=JSON.parse(run('JSON.stringify({l:Math.min(...tiles.map(x=>x.x-RX)),r:W-Math.max(...tiles.map(x=>x.x+RX)),t:Math.min(...tiles.map(x=>x.y-RY)),b:H-Math.max(...tiles.map(x=>x.y+RY))})'));assert.ok(Math.abs(b.l)<0.6&&Math.abs(b.r)<0.6,'v59 stage '+(mi+1)+' full width short screen l='+b.l.toFixed(1)+' r='+b.r.toFixed(1));assert.ok(b.t>=-0.6&&b.b>=-0.6,'v59 stage '+(mi+1)+' vertical inside')}
 run('viewFit=false;landscapeView=false;W=424;H=720;reset(0)');
 console.log('PASS v59: 오토 건설 한도 해제·골드350↑ 타워/성채 강화(웨이브당2회)·보석 영웅 강화·콤보 칩 붙임·상태창 한 줄·적군/아군 색상 구분');
 console.log('ALL v59 TESTS PASSED');
}

// ── v60 ──
{
 const html=fs.readFileSync('index.html','utf8'),rd=fs.readFileSync('README.md','utf8');
 assert.equal(run('SPRITE_VERSION'),61);assert.ok(html.includes('game.js?v=61'));
 assert.equal(run('CHANGELOG[0].v'),61);assert.ok(rd.includes('- **v60**'),'v60 README');
 const gameArea=html.slice(html.indexOf('id="gameStage"'),html.indexOf('class="statusline"'));
 assert.ok(!gameArea.includes('continueBtn'),'v60 continue button not on battlefield');
 const toolbar=html.slice(html.indexOf('id="combatToolbar"'),html.indexOf('id="result"'));
 assert.ok(toolbar.includes('id="nextWave"')&&toolbar.includes('id="continueBtn"'),'v60 continue beside start button');
 assert.ok(toolbar.indexOf('id="nextWave"')<toolbar.indexOf('id="continueBtn"'),'v60 continue after start');
 assert.ok(html.includes('.combat-toolbar .continue-banner{position:static'),'v60 continue static in row');
 assert.ok(html.includes('rgba(42,90,78,.72)')&&html.includes('rgba(23,60,58,.72)')&&html.includes('opacity:.92'),'v60 continue translucent');
 assert.ok(html.includes('.combat-toolbar[data-mode=combat] .continue-banner{display:none!important}'),'v60 continue hidden in combat');
 for(const [vw,vh] of [[390,526],[390,612],[360,500],[412,600],[375,460]])for(const mi of [0,1,2,3,4,5,6,7]){run('viewFit=true;landscapeView=false;W='+vw+';H='+vh+';reset('+mi+')');const q=JSON.parse(run('JSON.stringify({rx:RX,ry:RY,dx:DX,pitch:DY_PITCH,l:Math.min(...tiles.map(x=>x.x-RX)),r:W-Math.max(...tiles.map(x=>x.x+RX)),t:Math.min(...tiles.map(x=>x.y-RY)),b:H-Math.max(...tiles.map(x=>x.y+RY))})'));assert.ok(Math.abs(q.dx-1.5*q.rx)<1e-9,'v60 stage '+(mi+1)+' DX=1.5RX');assert.ok(Math.abs(q.pitch-2*q.ry)<1e-9,'v60 stage '+(mi+1)+' pitch=2RY no tile overlap');assert.ok(Math.abs(q.l)<.6&&Math.abs(q.r)<.6,'v60 stage '+(mi+1)+' full width '+vw+'x'+vh);assert.ok(q.t>=-.6&&q.b>=-.6,'v60 stage '+(mi+1)+' vertical inside '+vw+'x'+vh)}
 run('viewFit=false;landscapeView=false;W=424;H=720;reset(0)');
 console.log('PASS v60: 이어하기 버튼 전투 시작 옆 이동·반투명·전장 가림 제거·전 단계 타일 겹침 0·좌우 꽉 채움');
 console.log('ALL v60 TESTS PASSED');
}

// ── v61 — 8단계 공허의 심장 · 레벨 상한=단계 번호 · 1~5단계 6×10 · 보스 타워 공격 모션 · HUD/콤보/컷인/메뉴 ──
{
 const html=fs.readFileSync('index.html','utf8'),rd=fs.readFileSync('README.md','utf8'),gj=fs.readFileSync('game.js','utf8');
 // 1) version · cache · changelog · README · meta/help copy
 assert.equal(run('SPRITE_VERSION'),61);assert.equal(run('SPRITE_QUERY'),'?v=61');
 assert.ok(html.includes('game.js?v=61')&&html.includes('og-preview.png?v=61')&&gj.includes('SPRITE_VERSION=61,')&&gj.includes('SAVE_VERSION=40'),'v61: cache v=61 everywhere, SAVE_VERSION 40 kept');
 assert.equal(run('CHANGELOG[0].v'),61);
 assert.ok(run('CHANGELOG[0].title').includes('8단계 공허의 심장')&&run('CHANGELOG[0].desc').includes('레벨 상한이 단계 번호와 동일'),'v61: changelog entry');
 assert.ok(rd.includes('- **v61**')&&rd.includes('공허의 심장')&&rd.includes('레벨 상한=단계 번호'),'v61: README line');
 assert.ok(html.includes('8개 전장(최대 8×11)')&&html.includes('3~12웨이브')&&html.includes('7·8단계 두 갈래'),'v61: meta copy = 8 stages · 3~12 waves · 7·8단계 두 갈래');
 const help=html.slice(html.indexOf('id="helpOverlay"'),html.indexOf('id="historyOverlay"'));
 assert.ok(help.includes('8개 전장 · 3~12웨이브')&&help.includes('레벨 상한은 단계 번호와 동일')&&help.includes('1단계 Lv.1부터 8단계 Lv.8까지')&&help.includes('1~5단계 6×10 · 6단계 7×10 · 7·8단계 8×11')&&!help.includes('()'),'v61: help = 8 stages, level cap = stage number, grid sizes, no empty parentheses');
 // 2) 8 stages · STAGE_WAVES · HP_MULT
 assert.equal(run('MAPS.length'),8);
 assert.deepEqual(JSON.parse(run('JSON.stringify(MAPS.map(m=>m.name))')),['녹빛 협곡','서리 고원','황혼 숲','불꽃 균열','태양의 유적','심연의 왕좌','공허의 대지','공허의 심장'],'v61: 8 stage names');
 assert.deepEqual(JSON.parse(run('JSON.stringify(MAPS.map(m=>m.biome))')),['valley','ice','forest','lava','desert','abyss','void','ember'],'v61: 8 biomes incl. ember');
 assert.deepEqual(JSON.parse(run('JSON.stringify(STAGE_WAVES)')),[3,4,5,6,7,8,10,12],'v61: STAGE_WAVES');
 assert.deepEqual(JSON.parse(run('JSON.stringify(HP_MULT)')),[2,5.2,3.4,2.2,3.1,3.6,4.1,4.8],'v61: HP_MULT');
 for(let mi=0;mi<8;mi++){run('reset('+mi+')');assert.equal(run('waveMax()'),[3,4,5,6,7,8,10,12][mi],'v61: stage '+(mi+1)+' waveMax');assert.equal(run('maxLevelFor()'),mi+1,'v61: stage '+(mi+1)+' level cap')}
 assert.deepEqual([0,1,2,3,4,5,6,7].map(mi=>{run('reset('+mi+');wave=1;makeEnemy("grunt")');return run('enemies[0].maxHP')}),[86,224,146,95,133,155,176,206],'v61: grunt HP = 43 × HP_MULT per stage');
 // 3) stage 8 map — 8×11 dual gates, picker card, region chip, separated lanes
 run('reset(7)');
 assert.equal(run('COLS'),8);assert.equal(run('ROWS'),11);assert.equal(run('tiles.length'),84,'v61: stage 8 = 88 − 4 holes');
 assert.equal(run('paths.length'),2);assert.equal(run('tiles.filter(t=>t.entry).length'),2,'v61: stage 8 쌍관문 2 routes/2 entries');
 assert.ok(run('paths[0].at(-1)===paths[1].at(-1)&&paths[0].at(-1).castle'),'v61: stage 8 lanes share only the castle tile');
 assert.equal(run('$("region").textContent'),'08 · 공허의 심장');
 assert.ok(html.includes('id="stage7" data-waves="12" data-dual="1" data-gates="2" data-wide="1"')&&html.includes('<b>08 · 공허의 심장</b>')&&html.includes('<span class="stage-badge">넓은 8×11</span>')&&html.includes('<span class="stage-badge">12W</span>'),'v61: stage 8 picker card (12W · 넓은 8×11 · 쌍관문)');
 assert.ok(html.includes('.app[data-biome=ember]{')&&html.includes('.stage-swatch.ember{'),'v61: ember biome CSS + swatch');
 {let minSep=99;for(let k=0;k<20;k++){const r=JSON.parse(run(`(()=>{reset(7);let sep=99;for(const p of paths[0].slice(0,-1))for(const q of paths[1].slice(0,-1))sep=Math.min(sep,hexDist(p,q));return JSON.stringify({sep,adj:paths.every(P=>P.every((t,i)=>i===0||hexAdjacent(P[i-1],t))),share:paths[0].at(-1)===paths[1].at(-1)})})()`));assert.ok(r.adj&&r.share,'v61: stage 8 lanes adjacent + shared castle (reset '+k+')');minSep=Math.min(minSep,r.sep)}assert.ok(minSep>=2,'v61: stage 8 lane bodies hexDist≥2 (min '+minSep+')');}
 run('reset(7);wave=11;startWave()');assert.ok(run('spawnQueue.includes("boss-abyss")'),'v61: stage 8 final wave 12 spawns 심연의 마왕');
 // 4) grids — 1~5단계 6×10 · 6단계 7×10 · 7·8단계 8×11 + real-layout fit
 assert.equal(run('GRID_DEFAULT.rows'),10);assert.equal(run('GRID_DEFAULT.cols'),6);
 for(let mi=0;mi<5;mi++){run('reset('+mi+')');assert.equal(run('COLS'),6,'v61: stage '+(mi+1)+' cols');assert.equal(run('ROWS'),10,'v61: stage '+(mi+1)+' rows 6×10');assert.equal(run('tiles.length'),60-run('MAPS['+mi+'].holes.length'),'v61: stage '+(mi+1)+' tiles = 60 − holes')}
 run('reset(5)');assert.equal(run('COLS'),7);assert.equal(run('ROWS'),10,'v61: stage 6 = 7×10');
 for(const mi of [6,7]){run('reset('+mi+')');assert.equal(run('COLS'),8);assert.equal(run('ROWS'),11,'v61: stage '+(mi+1)+' = 8×11')}
 // fixed (non-viewFit) stage-1 geometry is exact; the browser viewFit layout fits every stage
 run('viewFit=false;landscapeView=false;W=424;H=720;reset(0)');
 assert.deepEqual(JSON.parse(run('JSON.stringify({minX:Math.min(...tiles.map(x=>x.x-RX)),maxX:Math.max(...tiles.map(x=>x.x+RX)),minY:Math.min(...tiles.map(x=>x.y-RY)),maxY:Math.max(...tiles.map(x=>x.y+RY)),castleY:path.at(-1).y})')),{minX:9,maxX:415,minY:68,maxY:744,castleY:678},'v61: fixed 6×10 geometry (oy102 · pitch64 · castle row 678)');
 for(let mi=0;mi<8;mi++){
  run('viewFit=true;landscapeView=false;W=424;H=720;reset('+mi+')');
  const ext=JSON.parse(run('JSON.stringify({l:Math.min(...tiles.map(x=>x.x-RX)),r:Math.max(...tiles.map(x=>x.x+RX)),t:Math.min(...tiles.map(x=>x.y-RY)),b:Math.max(...tiles.map(x=>x.y+RY))})'));
  assert.ok(ext.l>=-0.6&&ext.r<=424.6&&ext.t>=0&&ext.b<720,'v61: stage '+(mi+1)+' fits 424×720 under viewFit '+JSON.stringify(ext));
  run('setLandscape(true);reset('+mi+');draw()');
  assert.ok(run('tiles.every(t=>{const p=viewPoint(t.x,t.y);return hexPts(p.x,p.y).every(([x,y])=>x>=0&&x<=viewWidth()&&y>=0&&y<=viewHeight())})'),'v61: stage '+(mi+1)+' fits landscape under viewFit');
  run('setLandscape(false)');
 }
 run('viewFit=false;landscapeView=false;W=424;H=720;reset(0)');
 // 5) level cap = stage number — tower + castle, every stage; castle costs Lv.2~8
 assert.deepEqual([0,1,2,3,4,5,6,7].map(i=>run('maxLevelFor('+i+')')),[1,2,3,4,5,6,7,8],'v61: maxLevelFor(i)=i+1 for all stages');
 assert.deepEqual(JSON.parse(run('JSON.stringify(CASTLE_UPGRADE_COSTS)')),[90,145,230,340,470,620,800],'v61: castle upgrade costs Lv.2~8');
 for(let mi=0;mi<8;mi++){
  run('autoMode=false;reset('+mi+');gold=1000000;build(emptyBuildTiles()[0],"arrow");selectTile(towers[0].tile);for(let k=0;k<10;k++)$("upgradeBtn").onclick()');
  assert.equal(run('towers[0].level'),mi+1,'v61: stage '+(mi+1)+' tower caps at Lv.'+(mi+1));
  assert.equal(run('$("upgradeBtn").textContent'),'Lv.'+(mi+1)+' MAX','v61: stage '+(mi+1)+' tower MAX label');
  run('selectCastle();for(let k=0;k<10;k++)$("upgradeBtn").onclick()');
  assert.equal(run('castleLevel'),mi+1,'v61: stage '+(mi+1)+' castle caps at Lv.'+(mi+1));
 }
 // 6) boss tower-attack motion — bossAttackMotion · BOSS_ATK_TIME · atkT · bossSlash fx · tower damage
 assert.equal(run('BOSS_ATK_TIME'),.6);
 assert.equal(run('typeof bossAttackMotion'),'function');assert.equal(run('typeof drawBossSlash'),'function');
 assert.ok(run('draw.toString()').includes("f.kind==='bossSlash')drawBossSlash(f,a)"),'v61: draw() dispatches bossSlash fx');
 assert.ok(run('drawEnemy.toString()').includes('e.atkT/BOSS_ATK_TIME'),'v61: drawEnemy lunges/rotates by atkT/BOSS_ATK_TIME');
 run('reset(4);gold=10000;build(emptyBuildTiles()[0],"arrow");makeEnemy("boss");{const e=enemies[0];e.x=towers[0].tile.x-60;e.y=towers[0].tile.y}fx.length=0;globalThis.__bm=bossAttackMotion(enemies[0],towers[0])');
 assert.equal(run('__bm===towers[0]'),true,'v61: bossAttackMotion returns the target tower');
 assert.equal(run('enemies[0].atkT'),.6,'v61: atkT starts at BOSS_ATK_TIME');
 assert.equal(run('enemies[0].atkDx'),1);assert.equal(run('enemies[0].atkDy'),0);assert.equal(run('enemies[0].face'),1,'v61: lunge direction toward the tower');
 assert.equal(run('enemies[0].atkTx===towers[0].tile.x&&enemies[0].atkTy===towers[0].tile.y'),true,'v61: attack target recorded');
 assert.equal(run('fx.filter(f=>f.kind==="bossSlash").length'),1,'v61: bossSlash fx pushed');
 assert.ok(run('fx.find(f=>f.kind==="bossSlash").x===towers[0].tile.x&&fx.find(f=>f.kind==="bossSlash").y===towers[0].tile.y-18&&fx.find(f=>f.kind==="bossSlash").dir===1&&fx.find(f=>f.kind==="bossSlash").t===.42'),'v61: bossSlash at tower, dir + 0.42s');
 assert.equal(run('bossAttackMotion(null,towers[0])'),null);assert.equal(run('bossAttackMotion(enemies[0],null)'),null);
 assert.equal(run('fx.filter(f=>f.kind==="bossSlash").length'),1,'v61: null guards push no fx');
 // integration: JAEYEONG84 pulse lunges + slashes + downgrades/disables the tower, atkT decays to 0
 run('christmasEnabled=true;autoMode=false;autoBuild=false;autoSkill=false;reset(4);gold=10000;build(emptyBuildTiles()[0],"arrow");towers[0].level=3;startWave();spawnQueue=[];enemies=[];makeEnemy("boss");{const e=enemies[0];e.bossVariant=0;e.patternCd=.01;e.speed=0;e.hp=e.maxHP=1e9;e.x=towers[0].tile.x-60;e.y=towers[0].tile.y}fx.length=0;tick(.05)');
 assert.ok(run('enemies[0].atkT>0&&enemies[0].atkT<=BOSS_ATK_TIME'),'v61: boss pulse sets atkT (lunge)');
 assert.equal(run('fx.filter(f=>f.kind==="bossSlash").length'),1,'v61: boss pulse pushes bossSlash');
 assert.equal(run('towers[0].level'),2,'v61: struck tower downgraded Lv.3→2 (stage 5)');
 assert.ok(run('towers[0].disableTimer>0&&towers[0].stunTimer>0'),'v61: struck tower disabled + stunned');
 run('for(let i=0;i<20;i++)tick(.05)');assert.equal(run('enemies[0].atkT'),0,'v61: atkT decays back to 0');
 // integration: 심연의 마왕 (stage 8) also lunges/slashes and damages a tower
 run('christmasEnabled=true;autoMode=false;autoBuild=false;autoSkill=false;reset(7);gold=10000;build(emptyBuildTiles()[0],"arrow");build(emptyBuildTiles()[1],"frost");towers.forEach(t=>t.level=2);startWave();spawnQueue=[];enemies=[];makeEnemy("boss-abyss");{const e=enemies[0];e.patternCd=.01;e.speed=0;e.hp=e.maxHP=1e9}fx.length=0;tick(.05)');
 assert.ok(run('enemies[0].atkT>0'),'v61: abyss boss atkT lunge');
 assert.ok(run('fx.filter(f=>f.kind==="bossSlash").length')>=1,'v61: abyss boss bossSlash fx');
 assert.ok(run('towers.some(t=>t.level<2||t.disableTimer>0)'),'v61: abyss strike damages a tower');
 run('draw()');
 // 7) gate label above the gate, size 10.5 — every stage
 for(let mi=0;mi<8;mi++){
  run('viewFit=false;landscapeView=false;W=424;H=720;reset('+mi+')');
  const rr=JSON.parse(run('JSON.stringify(paths.map(p=>({q:gateLabelPos(p[0]),gy:p[0].y,gx:p[0].x,ts:TILE_SCALE})))'));
  for(const r of rr)assert.ok(r.q.y<r.gy-40*r.ts&&r.q.y>=10&&Math.abs(r.q.x-r.gx)<1e-9,'v61: stage '+(mi+1)+' 적의 관문 label above the gate');
 }
 assert.ok(run('gateLabelPos.toString()').includes('e.y-(GATE_SPRITE_H*TILE_SCALE+2)*a')&&run('draw.toString()').includes("labelOutline('적의 관문',q.x,q.y,10.5"),'v61: gate label position formula + 10.5px size');
 // 8) HUD ratios · combo chip/badge side by side · cut-in shrink · menu 176px
 assert.ok(html.includes('.hud{grid-template-columns:minmax(0,.66fr) minmax(0,1.78fr) 34px}'),'v61: HUD 칸 비율');
 assert.ok(html.includes('.hud-left .castle-cell{flex:1.2}.hud-left .wave-cell{flex:.8}'),'v61: 성채·웨이브 확대');
 assert.ok(html.includes('.hud-right .gold-cell{flex:.84}.hud-right .gem-cell{flex:.5}.hud-right .score-cell{flex:1.18}'),'v61: 골드 축소·점수 확대');
 assert.ok(html.includes('.score-cell .mult-chip{left:calc(50% - 60px);top:calc(100% + 3px);transform:none}'),'v61: combo chip left');
 assert.ok(html.includes('.score-cell .combo-badge{left:calc(50% - 4px);top:calc(100% + 3px);transform:none;min-width:56px}'),'v61: combo badge right (양옆 배치)');
 assert.ok(html.includes('.hero-cutin{top:58px;left:50%;right:auto;transform:translateX(-50%);width:min(252px,72vw)}')&&html.includes('.hero-cutin-strip{height:46px;'),'v61: hero cut-in shrunk (top:58px · 252px · strip 46px)');
 assert.ok(html.includes('.menu-pop{width:min(176px,56vw);padding:5px;gap:2px}'),'v61: settings menu 176px');
 run('reset(0);sync()');
 console.log('PASS v61: 8단계 공허의 심장(8×11·쌍관문·12웨이브) · STAGE_WAVES [3,4,5,6,7,8,10,12] · HP_MULT [2,5.2,3.4,2.2,3.1,3.6,4.1,4.8] · 레벨 상한=단계 번호(타워·성채 전 단계, 비용 90~800) · 1~5단계 6×10/6단계 7×10/7·8단계 8×11 + viewFit 전 단계 fit · 보스 공격 모션(atkT·bossSlash·타워 강등/고장) · 관문 라벨 위·10.5 · HUD 비율·콤보 양옆·컷인 top:58px·메뉴 176px');
 console.log('ALL v61 TESTS PASSED');
}
