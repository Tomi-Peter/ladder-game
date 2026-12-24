'use strict';
const $=id=>document.getElementById(id), canvas=$('board'), ctx=canvas.getContext('2d');
const W=360,H=592,COLS=5,ROWS=8,RX=43,RY=34,DX=64,DY=64,MAX_WAVES=12,MAX_HP=20;
canvas.width=W*2;canvas.height=H*2;ctx.setTransform(2,0,0,2,0,0);
const TYPES={arrow:{name:'수정 궁수',role:'빠른 단일 공격',cost:45,damage:16,range:109,rate:.55,color:'#f8d481',base:'#246a68'},cannon:{name:'화염 포탑',role:'범위 폭발 피해',cost:75,damage:43,range:114,rate:1.35,color:'#ff9a65',base:'#a05741'},frost:{name:'서리 첨탑',role:'이동속도 51% 감소',cost:65,damage:10,range:106,rate:.82,color:'#81d9fd',base:'#4c8396'},sniper:{name:'룬 저격탑',role:'장거리 고위력 단일 공격',cost:100,damage:75,range:192,rate:1.95,color:'#d7a8ff',base:'#76589b'}};
const MAPS=[
{name:'녹빛 협곡',biome:'valley',land:['#73ae7e','#84ba85','#90c791','#69a378'],side:'#416f5b',edge:'#355b59',path:'#dfbd83',pathSide:'#a28758',water:'#2c6770',holes:[],route:[[3,0],[3,1],[2,2],[1,2],[0,3],[0,4],[1,4],[2,5],[3,5],[3,6],[2,7]]},
{name:'서리 고원',biome:'ice',land:['#adcfdc','#c7dede','#bad9e1','#9fb8c9'],side:'#577a8d',edge:'#3d657c',path:'#d6b78a',pathSide:'#8c847d',water:'#35556e',holes:[[0,0],[4,0],[0,7],[4,7]],route:[[1,0],[1,1],[2,2],[3,2],[4,3],[4,4],[3,4],[2,5],[1,5],[1,6],[2,7]]},
{name:'황혼 숲',biome:'forest',land:['#7a9d69','#91aa71','#a1b076','#82a184'],side:'#425e50',edge:'#324f4e',path:'#cfad86',pathSide:'#876b63',water:'#4a485d',holes:[[0,0],[4,0],[4,1],[1,7],[4,7]],route:[[2,0],[2,1],[1,1],[0,2],[0,3],[1,3],[2,4],[3,4],[4,5],[4,6],[3,6],[2,7]]},
{name:'불꽃 균열',biome:'lava',land:['#8c7772','#a08b7d','#af9784','#826d70'],side:'#684d50',edge:'#4e393f',path:'#d99f6c',pathSide:'#83513c',water:'#782f36',holes:[[0,0],[0,1],[4,7],[0,7]],route:[[3,0],[2,1],[1,1],[1,2],[2,3],[3,3],[4,4],[4,5],[3,5],[2,6],[1,6],[2,7]]},
{name:'태양의 유적',biome:'desert',land:['#d6bd83','#e5cc95','#c9ab75','#d9b47b'],side:'#957653',edge:'#785d4c',path:'#a87650',pathSide:'#745038',water:'#74614a',holes:[[0,0],[0,1],[4,0],[4,7]],route:[[2,0],[3,0],[4,1],[4,2],[3,2],[2,3],[1,3],[0,4],[0,5],[1,5],[2,6],[2,7]]}
];
const key=(c,r)=>`${c},${r}`, find=(c,r)=>tilesByKey.get(key(c,r));
let mapIndex=0, tiles=[],tilesByKey=new Map(),path=[],towers=[],enemies=[],shots=[],fx=[],hp,gold,wave,completed,kills,score,speed=1,active=false,phase='ready',selectedType='arrow',selectedTower=null,selectedTile=null,spawnQueue=[],spawnDelay=0,skills,lastFrame=0,elapsed=0,paused=false,freezeTimer=0,noticeTimer=0,notice='';
let resultKind=null,endless=false,waveBonus=0,autoTimer=0;
let best=0;try{best=Number(localStorage.getItem('rune-bastion-best')||0)||0}catch{}
const fmt=n=>Math.floor(n).toLocaleString('ko-KR');
// Original recorded audio assets. Playback is started only after a user gesture.
const AUDIO={build:'audio/build.mp3',arrow:'audio/arrow.mp3',blast:'audio/blast.mp3',reward:'audio/reward.mp3'};
let soundOn=true,musicOn=true,audioCtx=null,musicTrack=null,audioLoading=null,audioUnlocked=false,fxBuffers={},fxTimes={};
try{soundOn=localStorage.getItem('rune-sfx')!=='off';musicOn=localStorage.getItem('rune-bgm')!=='off'}catch{}
function audioIcons(){for(const [id,on,active,off] of [['soundToggle',soundOn,'🔊','🔇'],['musicToggle',musicOn,'♪','♪×']]){const b=$(id);if(b){b.textContent=on?active:off;b.setAttribute?.('aria-pressed',String(on));b.title=(id==='soundToggle'?'효과음':'배경음악')+(on?' 끄기':' 켜기')}}}
function prepareAudio(){if(typeof window==='undefined')return;try{if(!musicTrack&&typeof Audio!=='undefined'){musicTrack=$('bgmAudio')||new Audio('audio/bgm.mp3');musicTrack.loop=true;musicTrack.preload='auto';musicTrack.volume=.23}if(!audioCtx){const AC=window.AudioContext||window.webkitAudioContext;if(AC)audioCtx=new AC()}if(audioCtx&&!audioLoading){audioLoading=Promise.all(Object.entries(AUDIO).map(async ([k,url])=>{try{const r=await fetch(url);if(!r.ok)return;const data=await r.arrayBuffer();fxBuffers[k]=await audioCtx.decodeAudioData(data)}catch{}}))}}catch{}}
function unlockAudio(){audioUnlocked=true;prepareAudio();if(audioCtx&&audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});if(musicTrack&&musicOn&&musicTrack.paused&&!document.hidden)musicTrack.play().catch(()=>{})}
function fxSound(kind,volume=.22){if(!soundOn||!audioUnlocked||!audioCtx||!fxBuffers[kind]||audioCtx.state!=='running')return;const now=audioCtx.currentTime,min=kind==='build'?.08:kind==='reward'?.11:.13;if(fxTimes[kind]!==undefined&&now-fxTimes[kind]<min)return;fxTimes[kind]=now;try{const src=audioCtx.createBufferSource(),gain=audioCtx.createGain();src.buffer=fxBuffers[kind];gain.gain.value=volume;src.connect(gain);gain.connect(audioCtx.destination);src.start()}catch{}}
function setAudio(kind){if(kind==='sound'){soundOn=!soundOn;try{localStorage.setItem('rune-sfx',soundOn?'on':'off')}catch{};if(soundOn){unlockAudio();fxSound('build',.2)}}else{musicOn=!musicOn;try{localStorage.setItem('rune-bgm',musicOn?'on':'off')}catch{};if(musicOn)unlockAudio();else musicTrack?.pause()}audioIcons()}
if(typeof window!=='undefined'){document.addEventListener('pointerdown',unlockAudio,{passive:true});document.addEventListener('keydown',unlockAudio);document.addEventListener('visibilitychange',()=>{if(document.hidden)musicTrack?.pause();else if(audioUnlocked&&musicOn)musicTrack?.play().catch(()=>{})})}
$('soundToggle').onclick=()=>setAudio('sound');$('musicToggle').onclick=()=>setAudio('music');audioIcons();

const center=(c,r)=>({x:52+c*DX,y:54+r*DY+(c%2)*DY/2});
function seeded(c,r){return ((c*17389+r*11939+127)%973)/973}
function setupMap(){let m=MAPS[mapIndex],route=new Set(m.route.map(p=>key(...p))),holes=new Set(m.holes.map(p=>key(...p)));$('app').dataset.biome=m.biome;tiles=[];tilesByKey.clear();for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
if(holes.has(key(c,r)))continue;const {x,y}=center(c,r),k=key(c,r),road=route.has(k),castle=k===key(...m.route.at(-1)),entry=k===key(...m.route[0]);let deco='';if(!road){if((c===0||c===COLS-1)&&seeded(c,r)>.52)deco='trees';else if((r===0||r===ROWS-1)&&seeded(c,r)>.73)deco='trees';else if((c===0||c===COLS-1)&&seeded(c,r)>.43)deco='rock';else if((r===0||r===ROWS-1)&&seeded(c,r)>.65)deco='rock'}const t={c,r,x,y,k,road,castle,entry,deco,variant:(c*3+r*7)%4};tiles.push(t);tilesByKey.set(k,t)}tiles.sort((a,b)=>a.y-b.y);path=m.route.map(p=>find(...p));$('region').textContent=`0${mapIndex+1} · ${m.name}`;}
function reset(index=mapIndex){mapIndex=((index%MAPS.length)+MAPS.length)%MAPS.length;setupMap();resultKind=null;endless=false;waveBonus=0;autoTimer=0;towers=[];enemies=[];shots=[];fx=[];hp=MAX_HP;gold=180;wave=0;completed=0;kills=0;score=0;speed=1;phase='ready';active=false;selectedType='arrow';selectedTower=null;selectedTile=null;spawnQueue=[];spawnDelay=0;skills={heal:1,burst:1,freeze:1};elapsed=0;paused=false;freezeTimer=0;noticeTimer=0;notice='빈 타일을 눌러 타워를 건설하세요';$('result').style.display='none';$('stagePicker').style.display='none';$('helpOverlay').style.display='none';sync();}
function say(s,sec=2.4){notice=s;noticeTimer=sec;$('notice').textContent=s}
function costToUpgrade(t){return Math.floor(TYPES[t.type].cost*(.75+.35*t.level))}
function towerDamage(t){return TYPES[t.type].damage*(1+.67*(t.level-1))}
function towerRange(t){return TYPES[t.type].range+8*(t.level-1)}
function positionPopup(panel,tile){
 if(!tile||!panel.getBoundingClientRect)return;
 const board=canvas.getBoundingClientRect(),app=$('app').getBoundingClientRect();
 const scale=Math.min(board.width/W,board.height/H),offY=(board.height-H*scale)/2;
 const anchorY=board.top-app.top+offY+tile.y*scale,clearance=RY*scale+12;
 const ph=panel.getBoundingClientRect().height,lo=board.top-app.top+5,hi=Math.max(lo,board.bottom-app.top-ph-5);
 const below=anchorY+clearance,above=anchorY-clearance-ph;
 let y=below<=hi?below:above>=lo?above:Math.max(lo,Math.min(hi,below));
 panel.style.top=`${Math.round(y)}px`;
}
const canPlay=()=>phase==='ready'||phase==='combat';
const waveDisplay=()=>endless?`${wave}/∞`:`${wave}/${MAX_WAVES}`;
function sync(){ $('hp').textContent=hp;$('gold').textContent=fmt(gold);$('wave').textContent=waveDisplay();$('score').textContent=fmt(score);$('speed').textContent=`${speed}×`;$('notice').textContent=notice;
$('nextWave').disabled=active||phase!=='ready'||autoTimer>0;$('nextWave').textContent=active?'⚔  전투 진행 중':autoTimer>0?`다음 웨이브 · ${Math.ceil(autoTimer)}초`:wave===0?'전투 시작':`웨이브 ${wave+1} 시작`;
$('buildPanel').style.display=selectedTile&&canPlay()?'block':'none';document.querySelectorAll('[data-tower]').forEach(b=>{b.classList.remove('selected');b.disabled=!selectedTile||!canPlay()||gold<TYPES[b.dataset.tower].cost});
for(const k of Object.keys(skills)){let b=$(k);b.querySelector('span').textContent=skills[k];b.disabled=!skills[k]||!active||phase==='over'||(k==='heal'&&hp>=MAX_HP)}
const box=$('upgrade');if(selectedTower&&towers.includes(selectedTower)&&canPlay()){const t=selectedTower,v=TYPES[t.type];box.style.display='flex';$('towerDetail').innerHTML=`${v.name} Lv.${t.level}<small>${v.role} · 피해 ${Math.round(towerDamage(t))}</small>`;$('upgradeBtn').textContent=t.level===3?'최대 레벨':`강화 ${costToUpgrade(t)} G`;$('upgradeBtn').disabled=t.level===3||gold<costToUpgrade(t);}else box.style.display='none';
if(selectedTile&&canPlay())positionPopup($('buildPanel'),selectedTile);if(selectedTower&&towers.includes(selectedTower)&&canPlay())positionPopup(box,selectedTower.tile);
let boss=enemies.find(e=>e.boss);$('bossbar').style.display=boss?'block':'none';if(boss)$('bossFill').style.width=`${Math.max(0,boss.hp/boss.maxHP*100)}%`;}
function selectTile(tile){if(!tile||!canPlay())return;const t=towers.find(v=>v.tile===tile);if(t){selectedTile=null;selectedTower=t;say('타워를 강화할 수 있습니다');sync();return}selectedTower=null;if(tile.road||tile.deco){selectedTile=null;say(tile.road?'적의 길에는 건설할 수 없습니다':'바위와 나무가 있는 타일입니다');sync();return}selectedTile=tile;say('건설할 타워를 선택하세요');sync()}
function build(tile,type=selectedType){if(!tile||!canPlay()||!TYPES[type])return false;let t=towers.find(v=>v.tile===tile);if(t){selectTile(tile);return false}if(tile.road||tile.deco){say(tile.road?'적의 길에는 건설할 수 없습니다':'바위와 나무가 있는 타일입니다');sync();return false}let cost=TYPES[type].cost;if(gold<cost){say(`골드가 ${cost-gold} 더 필요합니다`);sync();return false}gold-=cost;t={tile,type,level:1,cooldown:0,aim:0};towers.push(t);selectedTile=null;selectedTower=null;fx.push({kind:'ring',x:tile.x,y:tile.y,t:.52,max:.52,color:TYPES[type].color});fxSound('build',.32);say(`${TYPES[type].name} 건설 완료`);sync();return true;}
function startWave(){if(active||phase!=='ready'||(!endless&&wave>=MAX_WAVES))return;autoTimer=0;waveBonus=0;wave++;active=true;phase='combat';spawnQueue=[];let count=Math.min(60,8+wave*2);for(let i=0;i<count;i++){let kind=i%7===5&&wave>2?'tank':i%4===3&&wave>1?'runner':'grunt';spawnQueue.push(kind)}if(wave%4===0)spawnQueue.push('boss');spawnDelay=.1;fxSound('blast',.15);say(wave%4===0?`웨이브 ${wave} · 보스 출현!`:`웨이브 ${wave} · 적이 몰려옵니다`);sync()}
function makeEnemy(kind){let factor=Math.pow(1.225,wave-1)*(1+mapIndex*.1),base={grunt:[43,48,5,1],runner:[28,85,6,1],tank:[96,31,10,2],boss:[430,28,36,4]}[kind];let maxHP=Math.round(base[0]*factor);let e={kind,boss:kind==='boss',hp:maxHP,maxHP,speed:base[1]+wave*.55,gold:base[2]+Math.floor(wave*.5),damage:base[3],segment:0,progress:0,x:path[0].x,y:path[0].y,slow:0,hit:0,alive:true};enemies.push(e);}
function damage(e,amt,slow=0){if(!e.alive)return;e.hp-=amt;e.hit=.12;e.slow=Math.max(e.slow,slow);if(e.hp<=0){e.alive=false;kills++;fxSound('reward',.19);gold+=e.gold;score+=Math.round(e.maxHP*2+e.gold*25);fx.push({kind:'pop',x:e.x,y:e.y-25,t:.7,max:.7,color:'#ffe5a1',text:`+${e.gold}`});}}
function shoot(t,e){const v=TYPES[t.type],cx=t.tile.x,cy=t.tile.y-40;let dmg=towerDamage(t);fxSound(t.type==='cannon'?'blast':t.type==='frost'?'reward':t.type==='sniper'?'blast':'arrow',t.type==='cannon'?.17:.12);t.aim=Math.atan2(e.y-cy,e.x-cx);const life=t.type==='cannon'?.76:t.type==='frost'?.55:t.type==='sniper'?.64:.48;shots.push({x:cx,y:cy,tx:e.x,ty:e.y-14,gy:e.y,target:e,t:life,max:life,color:v.color,type:t.type,level:t.level});if(t.type==='cannon'){for(const target of enemies)if(target.alive&&Math.hypot(target.x-e.x,target.y-e.y)<57)damage(target,dmg*(target===e?1:.57))}else damage(e,dmg,t.type==='frost'?1.6:0);}
function tick(dt){if(paused||!canPlay())return;if(!active&&phase==='ready'&&autoTimer>0){autoTimer=Math.max(0,autoTimer-dt/speed);if(autoTimer===0){startWave();return}}elapsed+=dt;noticeTimer-=dt;if(noticeTimer<=0)notice=selectedTile?'건설할 타워를 선택하세요':selectedTower?'타워 강화 또는 선택 해제':active?'전투 중 · 빈 타일을 눌러 타워 추가':wave===0?'빈 타일을 눌러 타워를 건설하세요':'전투 준비 · 타워를 정비하세요';freezeTimer=Math.max(0,freezeTimer-dt);if(active&&spawnQueue.length){spawnDelay-=dt;if(spawnDelay<=0){makeEnemy(spawnQueue.shift());spawnDelay=Math.max(.34,.75-wave*.025)}}
for(let e of enemies){if(!e.alive)continue;e.slow=Math.max(0,e.slow-dt);e.hit=Math.max(0,(e.hit||0)-dt/speed);let movement=dt*e.speed*(freezeTimer>0?0:e.slow>0?.49:1);while(movement>0&&e.alive){let a=path[e.segment],b=path[e.segment+1];if(!b){hp=Math.max(0,hp-e.damage);e.alive=false;fx.push({kind:'ring',x:e.x,y:e.y,t:.5,max:.5,color:'#ff7968'});break}let distance=Math.hypot(b.x-a.x,b.y-a.y);let left=distance-e.progress;let adv=Math.min(movement,left);e.progress+=adv;movement-=adv;let ratio=e.progress/distance;e.x=a.x+(b.x-a.x)*ratio;e.y=a.y+(b.y-a.y)*ratio;if(e.progress>=distance-.001){e.segment++;e.progress=0}}}
for(let t of towers){t.cooldown=Math.max(0,t.cooldown-dt);if(t.cooldown>0)continue;let near=enemies.filter(e=>e.alive&&Math.hypot(e.x-t.tile.x,e.y-t.tile.y)<=towerRange(t)).sort((a,b)=>b.segment-a.segment||b.progress-a.progress);if(near.length){shoot(t,near[0]);t.cooldown=TYPES[t.type].rate/(1+.16*(t.level-1));}}
enemies=enemies.filter(e=>e.alive);for(const s of shots){if(s.type==='frost'&&s.target.alive){s.tx=s.target.x;s.ty=s.target.y-14;s.gy=s.target.y}}shots=shots.filter(s=>(s.t-=dt/speed)>0);fx=fx.filter(f=>(f.t-=dt/speed)>0);
if(hp<=0){finish(false);return}if(active&&spawnQueue.length===0&&enemies.length===0){active=false;completed=wave;gold+=22+wave*5;score+=wave*200+hp*25;waveBonus=22+wave*5;if(wave===MAX_WAVES&&!endless){finish(true);return}phase='ready';autoTimer=3;say(`웨이브 ${wave} 방어 성공 · 골드 +${waveBonus} · 자동 진행`,9);sync()}}
function finish(win){if(phase==='over')return;active=false;if(win)score+=hp*300;let record=score>best;if(record){best=score;try{localStorage.setItem('rune-bastion-best',String(best))}catch{}}showResult(win?'win':'loss',record)}
function showResult(kind,newBest=false){
 resultKind=kind;phase='over';active=false;autoTimer=0;selectedTile=null;selectedTower=null;paused=false;
 const win=kind==='win',loss=kind==='loss';
 $('resultCard').dataset.kind=kind;$('resultStage').textContent=`${mapIndex+1}단계 · ${MAPS[mapIndex].name}${endless?' · 무한 방어':''}`;
 $('resultEmblem').textContent=loss?'◆':'★'.repeat(hp>=15?3:hp>=7?2:1);
 $('resultTitle').textContent=win?`${mapIndex+1}단계 방어 성공!`:'성채가 함락되었습니다';
 $('finalScore').textContent=fmt(score);$('record').textContent=newBest?'✦ 새로운 최고 기록!':`최고 기록 ${fmt(best)}점`;
 $('finalWaves').textContent=endless?`${completed}/∞`:`${completed}/${MAX_WAVES}`; $('finalKills').textContent=kills;$('finalHP').textContent=`${hp}/${MAX_HP}`;
 $('rewardRow').style.display=win?'flex':'none';$('rewardAmount').textContent=`${fmt(gold)} G`;
 $('resultPrimary').textContent=win?(mapIndex<MAPS.length-1?`${mapIndex+2}단계로 가기`:'무한 방어 시작'):'다시 도전';
 $('retry').style.display=win?'block':'none';$('endlessBtn').style.display=win&&mapIndex<MAPS.length-1?'block':'none';
 $('shareStatus').textContent='';$('stagePicker').style.display='none';$('result').style.display='flex';sync();
}
function beginEndless(){if(resultKind!=='win')return;endless=true;resultKind=null;phase='ready';$('result').style.display='none';$('stagePicker').style.display='none';autoTimer=3;say('무한 방어 · 3초 뒤 다음 웨이브가 시작됩니다',3);sync()}
function primaryResult(){if(resultKind==='win'){if(mapIndex<MAPS.length-1)reset(mapIndex+1);else beginEndless()}else if(resultKind==='loss')reset()}
function openStagePicker(){if(!resultKind)return;$('result').style.display='none';$('stagePicker').style.display='flex'}
function closeStagePicker(){$('stagePicker').style.display='none';if(resultKind)$('result').style.display='flex'}
function useSkill(which){if(!active||!skills[which])return;if(which==='heal'){if(hp===MAX_HP)return;hp=Math.min(MAX_HP,hp+6);say('성채 내구도 +6')}else if(which==='burst'){enemies.forEach(e=>{if(e.alive){damage(e,90+wave*12);fx.push({kind:'ring',x:e.x,y:e.y,t:.5,max:.5,color:'#ffce73'})}});say('룬 충격파 발동!')}else{freezeTimer=5;say('적을 5초 동안 멈춥니다')};skills[which]--;fxSound(which==='burst'?'blast':'reward',.32);sync()}
function poly(points,fill,stroke,width=1){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function hexPts(x,y,s=1){return [[x-RX*s,y],[x-RX*.5*s,y-RY*s],[x+RX*.5*s,y-RY*s],[x+RX*s,y],[x+RX*.5*s,y+RY*s],[x-RX*.5*s,y+RY*s]]}
function ellipse(x,y,rx,ry,color){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
function line(x,y,x2,y2,color,w=1){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap='round';ctx.stroke()}
function label(s,x,y,size=12,color='#fff',align='center'){ctx.font=`800 ${size}px system-ui,sans-serif`;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(s,x,y)}
function drawTile(t){let m=MAPS[mapIndex],{x,y}=t,p=hexPts(x,y),depth=13;let side=t.road?m.pathSide:m.side;poly([p[0],p[5],[p[5][0],p[5][1]+depth],[p[0][0],p[0][1]+depth]],side);poly([p[5],p[4],[p[4][0],p[4][1]+depth],[p[5][0],p[5][1]+depth]],side);poly([p[4],p[3],[p[3][0],p[3][1]+depth],[p[4][0],p[4][1]+depth]],m.edge);let fill=t.road?m.path:m.land[t.variant];poly(p,fill,t.road?'#6954479a':m.edge+'99',1.6);line(p[1][0],p[1][1]+1,p[2][0],p[2][1]+1,t.road?'#fff1b771':'#ffffff55',1.6);poly(hexPts(x,y,.88),null,t.road?'#f0e0b12c':'#deefd226',1.3);if(t.road&&!t.entry&&!t.castle){for(let i=0;i<3;i++){let a=seeded(t.c+i,t.r+1);ellipse(x-15+a*30,y-12+i*9,2.8,1.5,'#7a684b33')}}else if(!t.deco&&!t.castle){let ns=seeded(t.c+1,t.r);line(x-17,y+ns*20-10,x-13,y+ns*20-12,'#52765b48',1.5);line(x+15,y-7,x+18,y-10,'#d7e2ad5c',1.5)}
if(t===selectedTile){poly(hexPts(x,y,.92),null,'#295a4e',5);poly(hexPts(x,y,.84),'#f8d98275','#fff0ae',3.8);ellipse(x,y,12,12,'#244739');label('+',x,y,20,'#fff0bc')}else if(!t.road&&!t.deco&&!towers.some(a=>a.tile===t)&&phase==='ready'&&towers.length===0&&t.c>0&&t.c<COLS-1&&t.r>=1&&t.r<=ROWS-2&&path.some(p=>Math.hypot(p.x-x,p.y-y)<90)){poly(hexPts(x,y,.67),null,'#f6e4b2'+(Math.sin(elapsed*3)>0?'b0':'50'),2)}}
function drawPine(x,y,s=1,color='#2c7869'){ellipse(x+5*s,y+2*s,13*s,6*s,'#193d3c47');poly([[x-2*s,y],[x+3*s,y],[x+3*s,y-11*s],[x-2*s,y-11*s]],'#725943');for(let k=0;k<3;k++){let h=(k===0?25:22)*s,r=(13-k*2)*s,base=y-5*s-k*9*s;poly([[x,base-h],[x-r,base],[x,base+3*s]],color);poly([[x,base-h],[x+r,base],[x,base+3*s]],k===0?'#22594f':'#397f70');}}
function drawRock(t){let x=t.x,y=t.y;const biome=MAPS[mapIndex].biome,colors=biome==='ice'?['#86abc2','#d8edf5','#6b9cb5']:biome==='forest'?['#667a79','#a2a4ab','#536c75']:biome==='lava'?['#5e4c5d','#9a7775','#4c3e4c']:biome==='desert'?['#b49669','#ead3a0','#95754f']:['#6e8990','#a7bdb4','#547b7e'];ellipse(x+5,y+5,27,11,'#29474555');for(let i=0;i<2;i++){let a=1-i*.42,cx=x+i*6,cy=y-i*13;poly([[cx-21*a,cy],[cx-10*a,cy-17*a],[cx+13*a,cy-17*a],[cx+23*a,cy-2*a],[cx+12*a,cy+9*a],[cx-12*a,cy+9*a]],colors[0],MAPS[mapIndex].edge);poly([[cx-10*a,cy-17*a],[cx+13*a,cy-17*a],[cx+23*a,cy-2*a],[cx,cy+3*a],[cx-21*a,cy]],colors[1]);poly([[cx-21*a,cy],[cx,cy+3*a],[cx,cy+9*a],[cx-12*a,cy+9*a]],colors[2]);}if(biome==='lava'){line(x-10,y-2,x+2,y-10,'#ffb057',2);line(x+2,y-10,x+11,y-5,'#e67143',2)}else if(biome==='ice')crystal(x+8,y-10,.36,'#cbf6ff')}
function drawTrees(t){let x=t.x,y=t.y,b=MAPS[mapIndex].biome;
 if(b==='lava'){drawRock(t);for(let i of [-1,1])crystal(x+i*11,y-6,.65,i<0?'#ffb36b':'#ea795d');return}
 if(b==='desert'){ellipse(x+5,y+5,25,8,'#64472b43');for(let i of [-1,1]){const xx=x+i*12,yy=y+i*3;poly([[xx-8,yy+4],[xx-8,yy-25],[xx+5,yy-29],[xx+9,yy-25],[xx+9,yy+3]],'#b99c6a','#8c724e',1.4);poly([[xx-8,yy-25],[xx+5,yy-29],[xx+9,yy-25],[xx,yy-21]],'#f0d7a0');line(xx-2,yy-23,xx-2,yy-5,'#d5bc88',2)}return}
 if(b==='ice'){drawPine(x-13,y-7,.82,'#548b9c');drawPine(x+12,y-6,.96,'#4f8498');drawPine(x-2,y+10,1,'#4c8394');for(let i of [-1,0,1]){let xx=x+i*12,yy=y-(i===0?5:17);poly([[xx,yy-29],[xx-8,yy-12],[xx,yy-15],[xx+8,yy-12]],'#eaf7ff')}return}
 if(b==='forest'){drawPine(x-14,y-8,.8,'#367469');drawPine(x+11,y-7,.92,'#537987');drawPine(x-6,y+10,1.02,'#3a676d');ellipse(x+17,y+10,3,3,'#f1d48e');ellipse(x-13,y+6,2,2,'#f5bda2');return}
 drawPine(x-14,y-8,.8,'#3f8971');drawPine(x+11,y-7,.92,'#28796b');drawPine(x-6,y+10,1.02,'#3b947b');drawPine(x+17,y+13,.7,'#2b766b')
}
function crystal(x,y,s,color='#a0eadb'){poly([[x,y-27*s],[x-12*s,y-10*s],[x-6*s,y+4*s],[x+7*s,y+4*s],[x+13*s,y-10*s]],color,'#effffd66');poly([[x,y-27*s],[x+13*s,y-10*s],[x+7*s,y+4*s],[x,y-4*s]],'#458f9c');poly([[x,y-27*s],[x-12*s,y-10*s],[x,y-4*s]],'#e6ffef88');}
function drawCastle(t){let x=t.x,y=t.y;ellipse(x+8,y+11,37,16,'#16383c60');poly(hexPts(x,y+6,.79),'#587578','#d9dac67a',2);let wall=(cx,cy,w,h)=>{let top=cy-h;poly([[cx-w,cy],[cx-w,top],[cx,top-7],[cx+w,top],[cx+w,cy],[cx,cy+8]],'#a5bdaf','#5f8987',1);poly([[cx,top-7],[cx+w,top],[cx+w,cy],[cx,cy+8]],'#537d7e');poly([[cx-w,top],[cx,top-7],[cx+w,top],[cx,top+7]],'#dce6c1');for(let j=-1;j<=1;j++)poly([[cx+j*w*.62-2,cy-10],[cx+j*w*.62-2,cy-16],[cx+j*w*.62+2,cy-15],[cx+j*w*.62+2,cy-9]],'#234c56')};wall(x,y+1,25,35);wall(x-25,y+10,11,33);wall(x+25,y+10,11,33);wall(x,y+16,13,39);crystal(x,y-38,1.16,'#e4f5b5');line(x-24,y-28,x-24,y-43,'#dbd399',2);poly([[x-24,y-42],[x-9,y-37],[x-24,y-32]],'#ffcb78');}
function drawEntry(t){let {x,y}=t;ellipse(x,y+5,29,13,'#6e64434a');for(let i of [-1,1]){let xx=x+i*25;poly([[xx-6,y+7],[xx-6,y-22],[xx+6,y-25],[xx+7,y+5]],'#6e8991');poly([[xx-8,y-22],[xx,y-30],[xx+8,y-22],[xx,y-19]],'#b6c6bd')};poly([[x-25,y-24],[x-15,y-40],[x+15,y-40],[x+25,y-24],[x+15,y-24],[x+9,y-33],[x-9,y-33],[x-15,y-24]],'#b7c6b0','#516c68');crystal(x,y-33,.42,'#f9c080');}
function drawTower(t){let {x,y}=t.tile,v=TYPES[t.type],h=27+t.level*8,top=y-h;ellipse(x+8,y+6,22,9,'#15343b55');poly(hexPts(x,y,.53),'#5e8080','#b9cdbb80',1.5);poly([[x-17,y],[x-17,top],[x,top-8],[x+17,top],[x+17,y],[x,y+9]],'#7b9b95','#3e6367');poly([[x,top-8],[x+17,top],[x+17,y],[x,y+9]],v.base);poly([[x-19,top],[x,top-9],[x+19,top],[x,top+9]],'#b4c8b4');for(let i=0;i<2;i++){line(x-14,y-10-i*9,x-5,y-7-i*9,'#476d6b',1.8)}poly([[x-3,y-9],[x-3,y-17],[x+3,y-16],[x+3,y-7]],v.color);if(t.type==='arrow'){poly([[x-17,top],[x,top-20-t.level*2],[x+17,top],[x,top+4]],v.base,'#c0d6bc');crystal(x,top-18,.49,v.color);line(x-12,top-5,x+12,top-5,'#f9dc88',3);line(x-9,top-9,x+9,top-9,'#a76f39',2)}else if(t.type==='cannon'){ellipse(x,top-3,16,9,'#9a5c46');let a=t.aim;let ex=x+Math.cos(a)*17,ey=top-6+Math.sin(a)*11;line(x,top-6,ex,ey,'#352e35',11);line(x,top-7,ex,ey-1,'#c1a38c',5);ellipse(ex,ey,3.8,3.3,'#3d3237')}else if(t.type==='frost'){crystal(x,top-4,.9+t.level*.13,v.color);for(let i of [-1,1])crystal(x+13*i,top+2,.38,'#abf2f7')}else{ellipse(x,top-2,18,10,'#674e85');crystal(x,top-14,.55,'#f1c8ff');const a=t.aim,ex=x+Math.cos(a)*27,ey=top-6+Math.sin(a)*21;line(x,top-6,ex,ey,'#322242',12);line(x,top-6,ex,ey,'#b48ae8',7);line(x,top-6,ex,ey,'#e9ccff',2.8);ellipse(ex,ey,4,4,'#d9a6ff');effectRing(x,top-5,19,10,'#d2a2ff',2)}
for(let i=0;i<t.level;i++)ellipse(x+(i-(t.level-1)/2)*6,y+12,2.4,2.1,'#ffe1a2');if(t===selectedTower){poly(hexPts(x,y,.73),null,'#ebd58b',3)}}
function drawEnemy(e){
 const x=e.x,y=e.y,s=e.boss?1.78:e.kind==='tank'?1.32:e.kind==='runner'?.95:1.04;
 const runner=e.kind==='runner',tank=e.kind==='tank',boss=e.boss,icy=e.slow>0||freezeTimer>0;
 const bob=freezeTimer>0?0:Math.sin(elapsed*(runner?22:13)+e.segment*1.4+e.progress*.13)*2.5;
 const face=path[e.segment+1]?.x<x?-1:1,ink='#29343f',flash=e.hit>0;
 const armor=icy?'#a1def1':boss?'#5a465e':tank?'#7f838a':runner?'#c97b50':'#687389';
 const light=icy?'#dafbff':boss?'#b497a1':tank?'#c2bdad':runner?'#ffc17e':'#a8b1c4';
 const dark=icy?'#5496b7':boss?'#382f45':tank?'#4d535d':runner?'#844f42':'#414955';
 const accent=boss?'#ff966e':tank?'#e4b882':runner?'#f5c982':'#d2a1fc';
 const P=(pts,col,stroke=ink,w=1)=>poly(pts.map(([px,py])=>[x+px*s,y+py*s]),col,stroke,w*s);
 const L=(a,b,c,d,col,w)=>line(x+a*s,y+b*s,x+c*s,y+d*s,col,w*s);
 ellipse(x+4*s,y+4*s,(boss?18:13)*s,6.2*s,'#142b34a0');
 if(icy){ellipse(x,y,18*s,9*s,'#83d9ff5a');effectRing(x,y,18*s,9*s,'#1c7299',3);effectRing(x,y,18*s,9*s,'#b3f5ff',2)}
 if(runner){
   // Long scarf and lean, recognisably fast silhouette.
   P([[-face*4,-24],[-face*20,-25-bob],[-face*14,-17],[-face*6,-18]],'#e69a55','#884c3d');
   L(-4,-8,-7-bob,2,dark,4.2);L(4,-8,6+bob,1,dark,4.2);
   P([[-7,-8],[-7,-22],[0,-25],[7,-20],[7,-7],[0,-4]],armor);
   P([[0,-25],[10,-17],[6,-5],[0,-5]],dark);
   L(-7,-18,-12,-10,light,3.5);L(7,-18,12,-12,light,3.5);
   P([[-12,-11],[-17,-14],[-12,-2]],'#d9e4e4');P([[12,-12],[18,-17],[13,-3]],'#d9e4e4');
   P([[-9,-25],[0,-36],[10,-25],[6,-21],[-6,-21]],'#d98a55');
   P([[-6,-26],[6,-26],[5,-22],[-5,-22]],'#413a43');
   L(-3,-24,-1,-24,'#ffefb7',1.7);L(2,-24,4,-24,'#ffefb7',1.7)
 }else{
   const w=boss?13:tank?12:9,shoulder=boss?17:tank?15:12;
   L(-5,-9,-7-bob,1,dark,boss?7:5.6);L(5,-9,7+bob,1,dark,boss?7:5.6);
   P([[-w,-7],[-w,-23],[0,-27],[w,-23],[w,-7],[0,-3]],armor);
   P([[0,-27],[w,-23],[w,-7],[0,-3]],dark);
   P([[-w,-23],[0,-27],[w,-23],[0,-19]],light);
   P([[-shoulder,-22],[-w+1,-25],[-w+3,-16],[-shoulder,-14]],light);
   P([[shoulder,-22],[w-1,-25],[w-3,-16],[shoulder,-14]],light);
   L(-shoulder+3,-15,-shoulder+1,-7,dark,boss?6:4.8);L(shoulder-3,-15,shoulder-1,-7,dark,boss?6:4.8);
   P([[-w+2,-11],[w-2,-11],[w-2,-7],[-w+2,-7]],'#4a3d43');P([[-2,-12],[2,-12],[2,-7],[-2,-7]],accent,ink,.7);
   if(boss){
     // Ancient armoured behemoth: horns, rune and oversized hammer.
     P([[-11,-27],[-15,-40],[-6,-34],[-3,-27]],'#e8d0ac');
     P([[11,-27],[15,-40],[6,-34],[3,-27]],'#e8d0ac');
     P([[-11,-23],[-10,-35],[0,-38],[10,-35],[11,-23],[0,-19]],'#66526c');
     P([[-9,-29],[0,-34],[9,-29],[7,-24],[-7,-24]],'#362d43');
     L(-5,-27,-1,-27,'#ff8a63',2.3);L(1,-27,5,-27,'#ff8a63',2.3);
     P([[0,-21],[4,-16],[0,-12],[-4,-16]],'#ffac76','#e7cb96',.9);
     L(face*15,-12,face*21,-29,'#755b50',3.8);
     P([[face*15,-35],[face*26,-39],[face*30,-28],[face*19,-24]],'#a9a09e','#342e3c',1.2);
   }else if(tank){
     P([[-10,-23],[-10,-32],[0,-37],[10,-32],[10,-23],[0,-20]],light);
     P([[-8,-27],[8,-27],[6,-23],[-6,-23]],dark);
     L(-5,-25,-1,-25,'#ffe8ac',2);L(1,-25,5,-25,'#ffe8ac',2);
     P([[-17,-20],[-8,-23],[-4,-17],[-5,-6],[-14,-2],[-19,-8]],'#a6a4a5');
     P([[-14,-19],[-8,-21],[-7,-7],[-13,-3],[-15,-8]],'#666778');
     P([[-12,-16],[-9,-10],[-13,-8],[-15,-11]],accent);
     L(13,-11,17,-30,'#acb6c0',4.2);L(11,-12,18,-10,'#e0b980',2.5);
   }else{
     P([[-8,-24],[-8,-31],[0,-35],[8,-31],[8,-24],[0,-21]],light);
     P([[0,-35],[8,-31],[8,-24],[0,-21]],armor);
     P([[-7,-27],[7,-27],[5,-23],[-5,-23]],dark);
     L(-4,-25,-1,-25,'#ffe0a2',1.7);L(1,-25,4,-25,'#ffe0a2',1.7);
     P([[-12,-15],[-5,-17],[-3,-10],[-8,-4],[-14,-8]],'#8f80ab');
     P([[-9,-14],[-6,-10],[-9,-7],[-11,-10]],accent);
     L(11,-10,15,-25,'#e4e3da',3.5);L(8,-12,15,-10,'#facb83',2);
   }
 }
 if(flash){ctx.globalAlpha=Math.min(.85,(e.hit||0)*5);effectRing(x,y-16*s,12*s,14*s,'#fff5e4',2.4*s);ctx.globalAlpha=1}
 const hw=(boss?29:tank?25:22)*s,hy=y-(boss?43:39)*s;
 ctx.fillStyle='#162a33';ctx.fillRect(x-hw/2-1,hy-1,hw+2,5.8);
 ctx.fillStyle=e.boss?'#ff926b':icy?'#7fe3ff':'#f3a18d';ctx.fillRect(x-hw/2,hy,hw*Math.max(0,e.hp/e.maxHP),3.8);
 if(icy){ellipse(x+hw/2+8,hy+1,7,7,'#23648e');frostMark(x+hw/2+8,hy+1,5)}
}
function effectRing(x,y,rx,ry,color,w=2){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke()}
function frostMark(x,y,r){for(let i=0;i<6;i++){const a=i*Math.PI/3,dx=Math.cos(a),dy=Math.sin(a);line(x,y,x+dx*r,y+dy*r,'#e3fcff',1.8);for(const side of [-1,1]){const b=a+side*2.4;line(x+dx*r*.72,y+dy*r*.72,x+dx*r*.72+Math.cos(b)*r*.3,y+dy*r*.72+Math.sin(b)*r*.3,'#e3fcff',1.4)}}}
function drawShot(s){
 const age=s.max-s.t,dx=s.tx-s.x,dy=s.ty-s.y,len=Math.max(1,Math.hypot(dx,dy)),ux=dx/len,uy=dy/len;
 ctx.save();
 if(s.type==='arrow'){
   const travel=.20,p=Math.min(1,age/travel),x=s.x+dx*p,y=s.y+dy*p;
   if(age<travel+.025){
     const length=Math.min(len*p,43+s.level*4);
     ctx.globalAlpha=.95;
     line(x-ux*length,y-uy*length,x,y,'#6c4929',8);
     line(x-ux*length,y-uy*length,x,y,'#ffdd73',5);
     poly([[x+ux*4,y+uy*4],[x-ux*9-uy*4,y-uy*9+ux*4],[x-ux*6,y-uy*6],[x-ux*9+uy*4,y-uy*9-ux*4]],'#fff8d1','#805b32',1);
   }
   const q=Math.max(0,(age-travel)/(s.max-travel));
   if(age>=travel){ctx.globalAlpha=1-q;for(let i=0;i<5;i++){const a=i*Math.PI*2/5;const r=4+q*17;line(s.tx+Math.cos(a)*r*.5,s.ty+Math.sin(a)*r*.5,s.tx+Math.cos(a)*r,s.ty+Math.sin(a)*r,'#ffed9e',2.5)}effectRing(s.tx,s.ty,4+q*13,4+q*13,'#ffe3a0',2);}
 }else if(s.type==='cannon'){
   const travel=.21,p=Math.min(1,age/travel);
   if(age<travel){
     const x=s.x+dx*p,y=s.y+dy*p-Math.sin(p*Math.PI)*14;
     for(let j=4;j>=1;j--){const v=Math.max(0,p-j*.055),xx=s.x+dx*v,yy=s.y+dy*v-Math.sin(v*Math.PI)*14;ellipse(xx,yy,3+j*.5,3+j*.5,j%2?'#f58d4d88':'#8c483c99')}
     ellipse(x,y,12,12,'#7e3329');ellipse(x,y,9,9,'#ff863f');ellipse(x-1,y-2,5,5,'#fff2a4');
   }else{
     const q=(age-travel)/(s.max-travel),r=9+48*Math.min(1,q*2.2);
     ctx.globalAlpha=(1-q)*.24;ellipse(s.tx,s.gy,r,r,'#ff793d');
     ctx.globalAlpha=(1-q)*.95;effectRing(s.tx,s.gy,r,r,'#873c31',7);effectRing(s.tx,s.gy,r,r,'#ffac54',4);
     ctx.globalAlpha=(1-q)*.76;effectRing(s.tx,s.gy,r*.64,r*.64,'#ffe69d',2.2);
     for(let i=0;i<10;i++){const a=i*Math.PI/5;const rr=6+q*49,px=s.tx+Math.cos(a)*rr,py=s.ty+Math.sin(a)*rr;line(px,py,px+Math.cos(a)*8*(1-q),py+Math.sin(a)*8*(1-q),i%2?'#ffcf67':'#ff7f44',3.5)}
     if(q<.3){ctx.globalAlpha=1-q/.3;ellipse(s.tx,s.ty,13+q*30,13+q*30,'#ffe2a1');ellipse(s.tx,s.ty,7,7,'#fffdf0')}
   }
 }else if(s.type==='sniper'){
   const q=age/s.max;ctx.globalAlpha=Math.max(0,1-q);
   
   line(s.x,s.y,s.tx,s.ty,'#44285d',9);line(s.x,s.y,s.tx,s.ty,'#b678ff',5.5);line(s.x,s.y,s.tx,s.ty,'#f7e6ff',2);
   for(let j=0;j<3;j++){const k=(j+1)/4,x=s.x+dx*k,y=s.y+dy*k;poly([[x+ux*7,y+uy*7],[x-uy*4,y+ux*4],[x-ux*7,y-uy*7],[x+uy*4,y-ux*4]],'#f0c9ff','#75469b',1.5)}
   const r=8+q*23;poly([[s.tx,s.ty-r],[s.tx+r,s.ty],[s.tx,s.ty+r],[s.tx-r,s.ty]],null,'#cf91ff',4);ellipse(s.tx,s.ty,6*(1-q)+2,6*(1-q)+2,'#fff0ff');
 }else{
   const q=age/s.max;
   ctx.globalAlpha=(1-q)*.9;
   line(s.x,s.y,s.tx,s.ty,'#154e78',12);line(s.x,s.y,s.tx,s.ty,'#6edbff',8);line(s.x,s.y,s.tx,s.ty,'#eaffff',3);
   effectRing(s.tx,s.gy,7+q*23,4+q*15,'#57d7ff',3);
   for(let i=0;i<6;i++){const a=i*Math.PI/3,rr=5+q*23,x=s.tx+Math.cos(a)*rr,y=s.ty+Math.sin(a)*rr;poly([[x,y-5],[x+3,y],[x,y+5],[x-3,y]],'#d9fbff','#459eca',1)}
   frostMark(s.tx,s.ty,10+q*5);
 }
 ctx.restore();
}
function draw(){ctx.clearRect(0,0,W,H);let m=MAPS[mapIndex];for(let i=0;i<15;i++){let x=(i*113+elapsed*3)%W,y=20+(i*101)%(H-40);ellipse(x,y,12+(i%3)*12,2.5,m.biome==='lava'?'#ff926a25':m.biome==='ice'?'#d5f2ff25':m.biome==='desert'?'#f6dd9e25':'#a1d7d312')};for(let t of tiles)drawTile(t);
if(selectedTower){const t=selectedTower;ellipse(t.tile.x,t.tile.y,towerRange(t),towerRange(t)*.89,'#e7f5bb1d');ctx.strokeStyle='#f8d78a99';ctx.lineWidth=1.7;ctx.setLineDash([6,5]);ctx.beginPath();ctx.ellipse(t.tile.x,t.tile.y,towerRange(t),towerRange(t)*.89,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([])}
let objects=[];for(let t of tiles){if(t.deco||t.castle||t.entry)objects.push({y:t.y,f:()=>t.castle?drawCastle(t):t.entry?drawEntry(t):t.deco==='trees'?drawTrees(t):drawRock(t)})}for(let t of towers)objects.push({y:t.tile.y,f:()=>drawTower(t)});for(let e of enemies)objects.push({y:e.y,f:()=>drawEnemy(e)});objects.sort((a,b)=>a.y-b.y).forEach(a=>a.f());for(const s of shots)drawShot(s);for(let f of fx){let a=1-f.t/f.max;ctx.globalAlpha=1-a;if(f.kind==='ring'){ctx.strokeStyle=f.color;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(f.x,f.y,8+a*40,4+a*27,0,0,Math.PI*2);ctx.stroke()}else label(f.text,f.x,f.y-a*26,15,f.color);ctx.globalAlpha=1}
if(!active&&wave===0){const e=path[0];label('적의 관문',e.x,e.y-51,12,'#fce6b6');const c=path.at(-1);label('룬의 성채',c.x,c.y+28,12,'#eaffdb')}
}
function clickTile(px,py){for(const t of [...towers].sort((a,b)=>b.tile.y-a.tile.y)){const dx=Math.abs(px-t.tile.x),dy=py-t.tile.y;if(dx<=17&&dy>=-(27+t.level*8+17)&&dy<=7){selectTile(t.tile);return}}let bestTile=null,min=Infinity;for(let t of tiles){let dx=Math.abs(px-t.x),dy=Math.abs(py-t.y);if(dx<=RX&&dy<=RY&&dx/RX+dy/(2*RY)<=1.05){let d=Math.hypot(dx,dy);if(d<min){bestTile=t;min=d}}}if(!bestTile){for(let t of towers){let dx=Math.abs(px-t.tile.x),dy=py-t.tile.y;if(dx<21&&dy<10&&dy>-55){bestTile=t.tile;break}}}if(bestTile)selectTile(bestTile);}
canvas.addEventListener('pointerup',e=>{if(paused||!canPlay())return;const b=canvas.getBoundingClientRect(),scale=Math.min(b.width/W,b.height/H),offx=(b.width-W*scale)/2,offy=(b.height-H*scale)/2;clickTile((e.clientX-b.left-offx)/scale,(e.clientY-b.top-offy)/scale)});
document.querySelectorAll('[data-tower]').forEach(b=>b.onclick=()=>{if(selectedTile)build(selectedTile,b.dataset.tower)});$('cancelBuild').onclick=()=>{selectedTile=null;say('건설을 취소했습니다');sync()};$('nextWave').onclick=startWave;$('speed').onclick=()=>{speed=speed===1?2:speed===2?3:1;sync()};$('upgradeBtn').onclick=()=>{let t=selectedTower;if(!t||t.level>=3)return;let price=costToUpgrade(t);if(gold<price)return;gold-=price;t.level++;fxSound('build',.28);say(`${TYPES[t.type].name} Lv.${t.level} 강화 완료`);sync()};$('closeUpgrade').onclick=()=>{selectedTower=null;say('선택을 해제했습니다');sync()};for(let k of ['heal','burst','freeze'])$(k).onclick=()=>useSkill(k);$('help').onclick=()=>{paused=true;$('helpOverlay').style.display='flex'};$('closeHelp').onclick=()=>{paused=false;$('helpOverlay').style.display='none'};$('restart').onclick=()=>reset();$('resultPrimary').onclick=primaryResult;$('retry').onclick=()=>reset();$('endlessBtn').onclick=beginEndless;$('stagePickerBtn').onclick=openStagePicker;$('closeStagePicker').onclick=closeStagePicker;for(let i=0;i<MAPS.length;i++)$('stage'+i).onclick=()=>reset(i);$('share').onclick=async()=>{let text=`룬의 성채 ${fmt(score)}점 · ${completed}/${endless?'∞':MAX_WAVES} 웨이브 방어! ${location.href}`;try{if(navigator.share){await navigator.share({title:'룬의 성채',text});$('shareStatus').textContent=''}else if(navigator.clipboard){await navigator.clipboard.writeText(text);$('shareStatus').textContent='기록을 복사했습니다'}else{$('shareStatus').textContent=text}}catch{if(!navigator.share)$('shareStatus').textContent=text}};
let uiTimer=0;function loop(time){let frame=Math.min(.05,Math.max(0,(time-(lastFrame||time))/1000));lastFrame=time;if(!paused){let dt=frame*speed;while(dt>0){let step=Math.min(dt,.033);tick(step);dt-=step}}draw();uiTimer+=frame;if(uiTimer>.12){sync();uiTimer=0}requestAnimationFrame(loop)}
reset();requestAnimationFrame(loop);
