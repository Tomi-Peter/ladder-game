'use strict';
const $=id=>document.getElementById(id), canvas=$('board');let ctx=canvas.getContext('2d');
let W=424,H=720; // v48: 브라우저에서는 실제 캔버스 박스(CSS px)로 맞춰 좌우 여백 없이 꽉 채운다
const MAX_WAVES=12,MAX_HP=20;
// ── v38: per-stage difficulty curve, per-stage wave counts, dual gates & Lv.5 unlock on stages 5–7 ──
// ── v45: 난이도 상향 + 7단계 (HP_MULT·STAGE_SPEED_STEP·STAGE_WAVES 7항목; 상위 배수 3.2/3.3은 최대 빌드로도 아슬아슬하게 클리어되는 수준으로 실측 조정) ──
// ── v47: STAGE_WAVES [3,4,5,6,7,8,10] — every stage's final wave spawns its boss (심연의 마왕 on stage 7 wave 10) ──
const STAGE_WAVES=[3,4,5,6,7,8,10,12],HP_MULT=[2.0,5.2,3.4,2.2,3.1,3.6,4.1,4.8],STAGE_SPEED_STEP=.065,DUAL_GATE_FROM=4,LV5_UNLOCK_TEXT='쌍관문·보석·싱크홀·토템·무덤 해금!'; // v61: 8단계 신설 · 레벨 상한=단계 번호 · 1~4단계 난이도 상향(시뮬 실측)
// ── v45: 동적 타일 그리드 — 1~6단계(mapIndex<6)는 기존 6×9 그대로, 7단계부터는 타일을 줄여 8×11(88타일) 넓은 맵 + 스프라이트 0.8배 ──
const MID_GRID_FROM=5,WIDE_GRID_FROM=6;
// ── v47: 5·6·7단계 모두 쌍관문(2개 관문 + 성채까지 이어지는 두 갈래 분리 차선) ──
function gateCountFor(i=mapIndex){return i>=DUAL_GATE_FROM?2:1}
// v61: 1~5단계 그리드 6×10
const GRID_DEFAULT={cols:6,rows:10,rx:43,ry:34,dx:64,dy:64,pitch:(592-48)/8.5,ox:52,oy:102,topPad:48,scale:1};
// ── v47: 6단계 7×10 중형 보드(70타일) — 6×9와 8×11 사이로 타일·간격·중심을 부드럽게 보간 ──
const GRID_MID={cols:7,rows:10,rx:37.5,ry:30.5,dx:54,dy:58,pitch:58,ox:50,oy:86,topPad:38,scale:.9};
const GRID_WIDE={cols:8,rows:11,rx:32.5,ry:27.5,dx:48,dy:50,pitch:55,ox:44,oy:72,topPad:28,scale:.8};
let COLS=6,ROWS=9,RX=43,RY=34,DX=64,DY=64,TILE_SCALE=1;
function gridConfigFor(i=mapIndex){return i>=WIDE_GRID_FROM?GRID_WIDE:i>=MID_GRID_FROM?GRID_MID:GRID_DEFAULT}
let viewFit=false; // v48: 브라우저 실측 뷰박스 자동 fit 사용 여부(노드 테스트 기본값은 기존 고정 그리드 그대로)
const SIDE_PAD=0,V_PAD=4,G_BOTTOM_PAD=28; // v51: 좌우 여백 0px — 1~7단계 모두 타일이 화면 양끝까지 꽉 채움(세로 상한 함께 준수)
function applyGrid(i=mapIndex){const g=gridConfigFor(i);COLS=g.cols;ROWS=g.rows;
 if(!viewFit){RX=g.rx;RY=g.ry;DX=g.dx;DY=g.dy;TILE_SCALE=g.scale;TOP_PAD=g.topPad;DY_PITCH=g.pitch;GRID_OX=g.ox;GRID_OY=g.oy;return g}
 let availW,availH;if(landscapeView){availW=(LAND_H-LAND_PAD-2)/LAND_Y;availH=LAND_W/LAND_X}else{availW=W;availH=H}
 const xSpan=(g.cols-1)*g.dx+2*g.rx;
 const sW=(availW-2*SIDE_PAD)/xSpan,s=sW;
 // v60: 타일 겹침 금지 + 좌우 꽉 채움 — 육각 타일링 조건 DX=1.5·RX, 행 간격=2·RY를 항상 지킨다.
 // 세로가 짧으면 행 간격만 압축하지 않고 타일 높이 RY를 함께 줄여 윗면끼리 겹치지 않게 한다.
 RX=(availW-2*SIDE_PAD)/(1.5*g.cols+.5);DX=1.5*RX;TILE_SCALE=g.scale*s;
 TOP_PAD=44*s;const bottomPad=28*s;
 const ryDesired=g.ry*(RX/g.rx),ryFit=(availH-2*V_PAD-TOP_PAD-bottomPad)/(2*g.rows+1);
 RY=Math.max(8,Math.min(ryDesired,ryFit));DY_PITCH=2*RY;DY=DY_PITCH;
 let contentH=TOP_PAD+((g.rows-1)+.5)*DY_PITCH+2*RY+bottomPad;
 GRID_OX=SIDE_PAD+RX;
 GRID_OY=V_PAD+TOP_PAD+RY+Math.max(0,(availH-2*V_PAD-contentH)/2);
 return g}
function waveMax(){return STAGE_WAVES[Math.min(STAGE_WAVES.length-1,mapIndex)]??MAX_WAVES}
// ── v48: 5단계(mapIndex>=4)부터 후반 기믹 6종 일괄 해금 — Lv.5 · 쌍관문 · 💎 보석/영웅 강화 · 천재지변 4종 · 🔮 저주 토템 · 해골 무덤 ──
let lv5NoticeShown=false;
function stage5Unlocked(i=mapIndex){return i>=DUAL_GATE_FROM}
function maxLevelFor(i=mapIndex){return i+1} // v61: 성채·타워 레벨 상한 = 단계 번호 (1단계 Lv.1 … 8단계 Lv.8)
// The game simulation always uses the same portrait coordinates. Only the camera changes.
const LAND_W=656,LAND_H=350,LAND_Y=.70,LAND_X=.96,LAND_PAD=43,LAND_ART=.82; // v46: H 720 world fits landscape width via LAND_X .96
let landscapeView=null;
const viewWidth=()=>landscapeView?LAND_W:W, viewHeight=()=>landscapeView?LAND_H:H;
const artScale=()=>landscapeView?LAND_ART:1;
function viewPoint(x,y){return landscapeView?{x:y*LAND_X,y:LAND_PAD+x*LAND_Y}:{x,y}}
function worldPoint(x,y){return landscapeView?{x:(y-LAND_PAD)/LAND_Y,y:x/LAND_X}:{x,y}}
function viewObject(o){return landscapeView?{...o,...viewPoint(o.x,o.y),original:o}:o}
function setLandscape(on){
 on=!!on;if(on===landscapeView&&canvas.width===viewWidth()*2&&canvas.height===viewHeight()*2)return;
 landscapeView=on;canvas.width=viewWidth()*2;canvas.height=viewHeight()*2;ctx.setTransform(2,0,0,2,0,0);
 $('app').dataset.view=on?'landscape':'portrait';
}
function layoutCanvas(){ // v48: 캔버스를 실제 박스에 꽉 채우고(세로형: W,H=박스 CSS px) 좌우 여백 0 · 가로형: 비율 유지 레터박스
 if(typeof window==='undefined'||!canvas||!canvas.style)return false;
 try{
  const area=canvas.parentElement;if(!area||!area.getBoundingClientRect)return false;
  const ar=area.getBoundingClientRect();if(!(ar.width>0&&ar.height>0))return false;
  if(!landscapeView){
   W=Math.max(240,Math.round(ar.width));H=Math.max(320,Math.round(ar.height));
   canvas.style.width=W+'px';canvas.style.height=H+'px';canvas.style.left='0px';canvas.style.top='0px';canvas.style.right='auto';canvas.style.bottom='auto';
   if(canvas.width!==W*2||canvas.height!==H*2){canvas.width=W*2;canvas.height=H*2}
   ctx.setTransform(2,0,0,2,0,0);viewFit=true;return true;
  }
  const s=Math.min(ar.width/LAND_W,ar.height/LAND_H),w=Math.max(1,Math.round(LAND_W*s)),h=Math.max(1,Math.round(LAND_H*s));
  canvas.style.width=w+'px';canvas.style.height=h+'px';canvas.style.left=Math.round((ar.width-w)/2)+'px';canvas.style.top=Math.round((ar.height-h)/2)+'px';canvas.style.right='auto';canvas.style.bottom='auto';
  if(canvas.width!==LAND_W*2||canvas.height!==LAND_H*2){canvas.width=LAND_W*2;canvas.height=LAND_H*2}
  ctx.setTransform(2,0,0,2,0,0);viewFit=true;return true;
 }catch{return false}
}
function reflowTiles(){if(!tiles||!tiles.length)return;for(const t of tiles){const p=center(t.c,t.r);t.x=p.x;t.y=p.y}tiles.sort((a,b)=>a.y-b.y);path=paths[0]}
function refreshOrientation(){
 if(typeof window==='undefined')return;
 const wasLand=!!landscapeView;
 setLandscape(window.matchMedia('(orientation: landscape) and (max-height: 600px)').matches);
 const busy=active||enemies.length>0;
 if(layoutCanvas()&&(wasLand!==!!landscapeView||!busy)){applyGrid(mapIndex);reflowTiles();sync()}
}
function drawUpright(x,y,fn){const a=artScale()*TILE_SCALE;if(a===1){fn();return}ctx.save();ctx.translate(x,y);ctx.scale(a,a);ctx.translate(-x,-y);fn();ctx.restore()}
setLandscape(false);
// v39: real-pixel smooth elliptical range (Lv.1 px → ×1.17 per level, capped at RANGE_MAX_PX so Lv.5 never exceeds half the map)
// + per-type CRIT chance (×2.0 damage, orange CRIT! popup) — replaces the v30–v38 hex-tile range count.
const RANGE_STEP=.17,RANGE_MAX_PX=208,CRIT_MULT=2,CANNON_MAX_TARGETS=4,SNIPER_BOSS_MULT=1.5; // v53 #24: 화염 포탑 최대 4기 · 룬 저격탑 보스 ×1.5
const TYPES={arrow:{name:'수정 궁수',role:'빠른 단일 공격',cost:45,damage:16,range:102,crit:.12,rate:.55,color:'#f8d481',base:'#246a68'},cannon:{name:'화염 포탑',role:'범위 폭발 피해 (최대 4기)',cost:75,damage:43,range:94,crit:.10,rate:1.35,color:'#ff9a65',base:'#a05741'},frost:{name:'서리 첨탑',role:'이동속도 51% 감소',cost:65,damage:10,range:98,crit:.08,rate:.82,color:'#81d9fd',base:'#4c8396'},sniper:{name:'룬 저격탑',role:'장거리 고위력 단일 · 보스 ×1.5',cost:100,damage:75,range:112,crit:.25,rate:1.95,color:'#d7a8ff',base:'#76589b'}};
// v39: tower targeting modes (default 선두 = furthest along the road)
const TARGET_MODES=['first','strong','near'],TARGET_MODE_NAMES={first:'선두',strong:'강적',near:'근접'};
// v39: attackable-by-enemies towers — 6s temporary breakdown (repair 25G), dark knight lunges, boss strikes
const TOWER_DISABLE_TIME=6,TOWER_REPAIR_COST=25,KNIGHT_LUNGE_TIME=.42;
// v39: golden goblin bonus enemy, hidden treasure on rock/tree removal, progressive build cost
const GOBLIN_CHANCE=.4,GOBLIN_GOLD=220,TREASURE_CHANCE=.3,TREASURE_MIN=40,TREASURE_MAX=80;
// v52: 🎁 대박 보물상자 — 기존 황금 고블린 자리(GOBLIN_CHANCE)에 빈 비경로 타일에 등장, 탭 즉시 무료 수확 +220G (+2💎 5단계+), 오토 ON이면 잠시 후 자동 수확
const BONUS_CHEST_GOLD=220,BONUS_CHEST_GEM=2,BONUS_CHEST_AUTO_TICKS=4;
// v48: 황금 고블린 시인성·AI — 등장 배너 2.4s · 자유 지그재그 도주(10~12초) · 도주 포탈
const BUILD_COST_STEP=9,BUILD_COST_CAP=4,COST_ROUND=5;
// ── v47: 5~7단계(mapIndex>=4) 경제 스케일링 — 장애물 제거 ×1.5(5G 반올림), 타워 건설·강화 ×1.2(5G 반올림) ──
const STAGE_COST_FROM=4,STAGE_COST_MULT=1.2,STAGE_OBSTACLE_MULT=1.5;
const roundCost5=v=>Math.round(Number(v||0)/COST_ROUND)*COST_ROUND;
// v40: gold income boost — kill gold ×1.3 (round, min +1G), wave clear +40×wave extra, golden goblin 220G
const KILL_GOLD_MULT=.9,WAVE_GOLD_EXTRA=40,GOLD_CLEAR_MULT=.7; // v53 #21: 1~4단계 적 처치 골드 ×0.9 · 웨이브 보너스 ×0.7 (약 -30%) — 5~7단계는 쌍관문·보스 타격으로 원래 타이트해 기존 수입 유지(자동 클리어 승률 보존)
const killGoldMultFor=(i=mapIndex)=>i<DUAL_GATE_FROM?KILL_GOLD_MULT:1.3,clearGoldMultFor=(i=mapIndex)=>i<DUAL_GATE_FROM?GOLD_CLEAR_MULT:.75;
// ── v47: 6·7단계 골드 수급 상향 — 시작 골드 +80/+150, 처치 골드 ×1.15/×1.30, 웨이브 클리어 추가 +60/+100 ──
const STAGE_GOLD_EXTRA=[0,0,0,0,0,80,150,230],STAGE_KILL_GOLD_MULT=[1,1,1,1,1,1.15,1.30,1.45],STAGE_WAVE_GOLD_EXTRA=[0,0,0,0,0,60,100,140];
const stageGoldExtra=(i=mapIndex)=>STAGE_GOLD_EXTRA[Math.min(STAGE_GOLD_EXTRA.length-1,i)]||0;
const stageKillGoldMult=(i=mapIndex)=>STAGE_KILL_GOLD_MULT[Math.min(STAGE_KILL_GOLD_MULT.length-1,i)]||1;
const stageWaveGoldExtra=(i=mapIndex)=>STAGE_WAVE_GOLD_EXTRA[Math.min(STAGE_WAVE_GOLD_EXTRA.length-1,i)]||0;
// v39: 6단계 최종 보스 '심연의 마왕' (free flight, dark lightning strikes) + boss base HP boost
const ABYSS_NAME='심연의 마왕',ABYSS_TAG='BOSS · 심연의 마왕',ABYSS_HP_MULT=1.5,ABYSS_STRIKE_CD=4.4,ABYSS_FLIGHT_DIST=540,ABYSS_SPAWN_Y=132,ABYSS_STRIKE_RADIUS=160;let abyssEnterT=0,abyssFlashT=0;
// ── v40: 보물상자 · 해골 무덤(45G → +60G 영구 봉인, 방치 시 12초마다 소형 적 출현, 2단계+) ──
// ── v43: 보물상자는 무료(0G) 즉시 열기 — 기본 50~100G(5G 단위), 10% 확률 대박 150G ──
// ── v46: 해골 무덤 12s → 6s, 한 번에 2~3마리 꼬마 스켈레톤(0.55×·체력 약화·살짝 빠름) ──
const TOMB_SPAWN_HP=.55,TOMB_SPAWN_MIN=2,TOMB_SPAWN_MAX=3,TOMB_SPAWN_SCALE=.55,TOMB_SPAWN_SPEED_MULT=1.14,CHEST_COST=0,CHEST_MIN=50,CHEST_MAX=100,CHEST_STEP=5,CHEST_JACKPOT=150,CHEST_JACKPOT_CHANCE=.1,CHEST_SPRITE_H=50,TOMB_COST=45,TOMB_REWARD=60,TOMB_SPAWN_CD=6,TOMB_SPAWN_KINDS=['grunt','runner'],TOMB_SPRITE_H=58;
// ── v47: 🔮 저주 토템(5~7단계) — 전투 중 8~10초마다 주변 타워 1~2기를 4초 저주(disableTimer=4), 75G로 파괴 시 💎 +1 ──
const GOBLIN_BANNER_TIME=2.4,GOBLIN_LIFE_MIN=10,GOBLIN_LIFE_MAX=12,GOBLIN_TAG='💰 +220G';
let goblinBannerT=0,goblinBannerSeq=0;
const TOTEM_COST=50,TOTEM_GEM=1,TOTEM_SPRITE_H=64,TOTEM_CURSE_TIME=4,TOTEM_CURSE_MIN=1,TOTEM_CURSE_MAX=2,TOTEM_CURSE_RANGE=124,TOTEM_CURSE_EVERY_MIN=8,TOTEM_CURSE_EVERY_MAX=10,TOTEM_FROM_STAGE=4;
// ── v46: 💎 보석(gems) 메타 재화 — localStorage 영구 저장, 영웅 강화 전용 ──
const GEM_KEY='rune-bastion-gems',CHEST_GEM_CHANCE=.3,CHEST_GEM_MIN=1,CHEST_GEM_MAX=2,WAVE_GEM=1,WAVE_GEM_MULT5=3,BOSS_GEM=5,ABYSS_GEM=10,GOBLIN_GEM=2,ACH_GEM=3;
let gems=loadGems();
function loadGems(){try{return Math.max(0,Math.floor(Number(localStorage.getItem(GEM_KEY)||0)||0))}catch{return 0}}
function saveGems(){try{localStorage.setItem(GEM_KEY,String(Math.max(0,Math.floor(gems))))}catch{}}
function addGems(n){n=Math.floor(Number(n)||0);if(!n||!stage5Unlocked())return 0;gems=Math.max(0,gems+n);saveGems();const el=$('gemChip');if(el&&el.dataset)el.dataset.pop=String((Number(el.dataset.pop)||0)+1);return n}
function heroGemAffordable(){return HERO_KEYS.some(k=>heroLv[k]<HERO_MAX_LV&&gems>=heroUpgradeCost(k))}
// ── v40: 영웅 스킬 강화 Lv.1→Lv.5 — 레벨당 공격력 +35%, 쿨타임은 루돌프 30초 · 그 외 45초 고정, 비용은 레벨 오를수록 급상승 ──
// ── v46: 영웅 강화 비용은 골드 → 💎 보석(5/10/18/28)으로 변경 ──
const HERO_MAX_LV=5,HERO_LV_DMG=.35,HERO_UPGRADE_COST={rudolph:[30,60,120,200],santa:[30,60,120,200],dragon:[30,60,120,200]},HERO_LV_FX_STEP=.17; // v53 #23: 5/10/18/28 → 30/60/120/200 (보석 758개 과잉 적립 방지 · 세이브 heroLv 호환)
// ── v40: 비운 시간 오토 고속 정산 — 최대 1800초(30분), 고정 dt=0.05(최대 36,000틱) ──
const CATCHUP_STEP=.05,CATCHUP_MAX_SEC=1800,CATCHUP_MIN_SEC=3;
const MAPS=[
// v33: road tiles get a clearly brighter/darker warm earth tone against their land tiles (contrast ≥ ~1.4, no animation)
{name:'녹빛 협곡',biome:'valley',land:['#73ae7e','#84ba85','#90c791','#69a378'],side:'#416f5b',edge:'#355b59',path:'#f5dfa4',pathSide:'#8f6f45',water:'#2c6770',holes:[]},
{name:'서리 고원',biome:'ice',land:['#adcfdc','#c7dede','#bad9e1','#9fb8c9'],side:'#577a8d',edge:'#3d657c',path:'#b88652',pathSide:'#7a5a3c',water:'#35556e',holes:[[0,0],[5,0],[0,8],[5,8]]},
{name:'황혼 숲',biome:'forest',land:['#7a9d69','#91aa71','#a1b076','#82a184'],side:'#425e50',edge:'#324f4e',path:'#f5dda2',pathSide:'#9a7b4e',water:'#4a485d',holes:[[0,0],[5,0],[5,1],[1,8],[5,8]]},
{name:'불꽃 균열',biome:'lava',land:['#8c7772','#a08b7d','#af9784','#826d70'],side:'#684d50',edge:'#4e393f',path:'#ffc68c',pathSide:'#96562f',water:'#782f36',holes:[[0,0],[0,1],[5,8],[0,8]]},
{name:'태양의 유적',biome:'desert',land:['#d6bd83','#e5cc95','#c9ab75','#d9b47b'],side:'#957653',edge:'#785d4c',path:'#7d5233',pathSide:'#573823',water:'#74614a',holes:[[0,0],[0,1],[5,0],[5,8]]},
// v38: 6단계 심연의 왕좌 — dark crimson/purple abyss + dual enemy gates (two routes merging at the castle)
{name:'심연의 왕좌',biome:'abyss',land:['#6b4a6c','#82567c','#98688b','#5a3d60'],side:'#3b2748',edge:'#291b37',path:'#ff9c8f',pathSide:'#7c2f3f',water:'#5b1f3a',holes:[[0,0],[6,0],[0,9],[6,9]]},
// v45: 7단계 공허의 대지 — 짙은 청보라/흑요석 대지 + 황금빛 도로 (road 대비 ≥ 1.4), 8×11 넓은 맵(88타일), 쌍관문, 22웨이브
{name:'공허의 대지',biome:'void',land:['#2e3258','#3a3f6b','#454b7c','#272b4c'],side:'#1c1f3a',edge:'#12142a',path:'#e9c46a',pathSide:'#7a5a1e',water:'#1b3a5c',holes:[[0,0],[7,0],[0,10],[7,10]]},
// v61: 8단계 공허의 심장 — 8×11 넓은 맵 · 쌍관문 분리 두 차선 · 12웨이브 · Lv.8 해금
{name:'공허의 심장',biome:'ember',land:['#3a2430','#4a2c38','#5a3540','#2e1c26'],side:'#24141e',edge:'#180d14',path:'#f2c14e',pathSide:'#7a4a1e',water:'#3a1420',holes:[[0,0],[7,0],[0,10],[7,10]]}
];
const key=(c,r)=>`${c},${r}`, find=(c,r)=>tilesByKey.get(key(c,r));
let mapIndex=0, tiles=[],tilesByKey=new Map(),paths=[],path=[],towers=[],enemies=[],shots=[],fx=[],hp,gold,wave,completed,kills,score,speed=1,active=false,phase='ready',selectedType='arrow',selectedTower=null,selectedTile=null,spawnQueue=[],spawnDelay=0,skills,lastFrame=0,elapsed=0,paused=false,userPaused=false,freezeTimer=0,noticeTimer=0,notice='';
let resultKind=null,endless=false,waveBonus=0,autoTimer=0,castleLevel=1,selectedCastle=false,selectedDeco=null,waveHit=false,comboBonusGold=0,gateSpawn=0,bossWarnT=0,castleWarnT=0;
const CASTLE_WARN_TIME=2.2; // v53 #19: 성채 피해 경고 배너(진홍·금) — 보스 경고와 분리
// v53 #26: ⚙ 설정 — 보스 등장 시 자동 1배속 (기본 ON · localStorage 저장)
let bossAutoSlow1x=true;try{bossAutoSlow1x=localStorage.getItem('rune-bastion-boss-1x')!=='0'}catch{}
function toggleBossAutoSlow(){bossAutoSlow1x=!bossAutoSlow1x;try{localStorage.setItem('rune-bastion-boss-1x',bossAutoSlow1x?'1':'0')}catch{}say(bossAutoSlow1x?'🐌 보스 등장 시 자동 1배속 ON':'🐌 보스 등장 시 자동 1배속 OFF',2.2,false,null,true);sync();return bossAutoSlow1x}
// v40: hero skill levels (per-run, saved/restored), tomb spawn timer, final-clear celebration, weather clock
let heroLv={rudolph:1,santa:1,dragon:1},tombTimer=0,celebrationT=0,celebrationSeed=0;
let screenShake={t:0,max:.3,amp:0};
let castleHitT=0,castleFlashT=0;
// v39: achievements (localStorage rune-bastion-achievements), golden toast, autosave (rune-bastion-save)
const ACH_KEY='rune-bastion-achievements',SAVE_KEY='rune-bastion-save',SAVE_VERSION=40;
const ACHIEVEMENTS=[{id:'perfect',name:'퍼펙트 방어',desc:'성채 무피격으로 웨이브를 막아냈다'},{id:'goblin',name:'대박 상자 헌터',desc:'대박 보물상자를 수확해 +220G 대박을 터뜨렸다'},{id:'lv5',name:'Lv.5 달성',desc:'타워 또는 성채를 Lv.5로 각성시켰다'},{id:'combo30',name:'30연속 콤보',desc:'30연속 처치 콤보를 달성했다'},{id:'dual',name:'쌍관문 돌파',desc:'쌍관문 단계(5~8단계)를 클리어했다'},{id:'abyss',name:'심연의 마왕 처치',desc:'최종 보스 심연의 마왕을 쓰러뜨렸다'}];
function loadAchievements(){let out=[];try{const arr=JSON.parse(localStorage.getItem(ACH_KEY)||'[]');if(Array.isArray(arr))out=arr.filter(id=>typeof id==='string'&&ACHIEVEMENTS.some(a=>a.id===id))}catch{}return out}
let achievements=loadAchievements(),achToastT=0,achToastName='',toastActive=null,achToastPending=null;
function hasAchievement(id){return achievements.includes(id)}
function unlockAchievement(id){const a=ACHIEVEMENTS.find(x=>x.id===id);if(!a||achievements.includes(id))return false;achievements.push(id);try{localStorage.setItem(ACH_KEY,JSON.stringify(achievements))}catch{}showAchToast(a.name);addGems(ACH_GEM);return true}
function toastPaintAch(){const el=$('achToast');if(!el)return;toastActive='ach';achToastT=3.3;el.hidden=false;el.textContent=`🏆 업적 달성 · ${achToastName}`;if(el.dataset)el.dataset.on='1';if(typeof el.animate==='function'){try{el.animate([{opacity:0,transform:'translate(-50%,10px) scale(.85)'},{opacity:1,transform:'translate(-50%,0) scale(1.05)',offset:.2},{opacity:1,transform:'translate(-50%,0) scale(1)',offset:.75},{opacity:0,transform:'translate(-50%,6px) scale(1)'}],{duration:3300,easing:'ease-out'})}catch{}}}
function showAchToast(name){achToastName=name;if(toastActive==='ach'){toastPaintAch();return}if(toastActive===null&&catchupToastT<=0){toastPaintAch();return}achToastPending=name}
function hideAchToast(){achToastT=0;achToastPending=null;const el=$('achToast');if(el){el.hidden=true;if(el.dataset)el.dataset.on='0'}if(toastActive==='ach')toastActive=null}
function tickAchToast(dt){if(achToastT<=0)return;achToastT=Math.max(0,achToastT-dt);if(achToastT===0){hideAchToast();flushToastNext()}}
function clearToasts(){achToastT=0;catchupToastT=0;achToastPending=null;catchupPending=null;toastActive=null;for(const id of ['achToast','catchupToast']){const el=$(id);if(el){el.hidden=true;if(el.dataset)el.dataset.on='0'}}}
function renderAchievements(){const list=$('achList');if(!list)return;achievements=loadAchievements();list.innerHTML=ACHIEVEMENTS.map(a=>{const on=achievements.includes(a.id);return `<div class="ach-row" data-on="${on?1:0}"><b>${on?'🏆':'🔒'} ${a.name}</b><small>${a.desc}</small></div>`}).join('');const cnt=$('achCount');if(cnt)cnt.textContent=`${achievements.length}/${ACHIEVEMENTS.length}`}
function renderAch(){renderAchievements()}
// ── v46: 📜 업데이트 내역 모달(최신순) + 기록/업데이트 내역 스크롤 잠금 ──
const CHANGELOG=[
 {v:61,title:'8단계 공허의 심장 · 레벨 상한=단계 번호 · 난이도 상향',desc:'• 8단계 신설(8×11·12웨이브·Lv.8) · 성채·타워 레벨 상한이 단계 번호와 동일(1단계 Lv.1~8단계 Lv.8)<br>• 1~5단계 그리드 6×10 · 1~4단계 적 HP 상향(도달률 40~51%) · 보스 타워 공격 돌진 모션<br>• HUD 칸 비율·콤보 칩 양옆 배치·영웅 컷인 축소·설정 메뉴 축소·관문 라벨 위로 이동'},
 {v:60,title:'이어하기 이동 · 타일 겹침 수정',desc:'• 이어하기 버튼을 전투 시작 옆 같은 줄로 이동 · 반투명 배경(72%)<br>• 전 단계 타일 겹침 제거 — 높이·행 간격을 함께 조정해 좌우 꽉 채움 유지 · 캐시 v=60'},
 {v:59,title:'오토 건설·강화·성채 · 콤보 칩 붙임 · 상태창 한 줄',desc:'• 오토 건설 한도 해제 — 골드 남으면 계속 건설, 골드 350G↑ 타워·성채 강화 우선(웨이브당 강화 2회)<br>• 보석 남으면 웨이브 시작 전 영웅 강화도 오토 · 콤보 점수 칩과 연속 배지 붙임<br>• 상태창 한 줄 고정 · 적군 붉은색/아군 금색 구분 · 전 단계 타일 좌우 꽉 채움'},
 {v:58,title:'텍스트 정리 · HUD 칸 비율 · 오토 골드 사용',desc:'• 강화 토스트 제거·배너 한 번에 하나만·안내는 하단 상태창 한 곳에만 표시<br>• 성채·웨이브 칸 축소, 골드·보석·점수 칸 확대 · 점수 폰트 크기 고정(콤보 시 축소 없음)<br>• 오토는 골드 350G↑ 5기·600G↑ 8기·1000G↑ 12기까지 건설, 명당 없으면 빈 타일에도 건설'},
 {v:57,title:'QA 버그 7건 수정',desc:'• 이어하기 버튼 거대 타원 수정 · 영웅 쿨타임 표기 30/45초 정정<br>• 웨이브 예고 배너·콤보 칩 겹침 분리 · 산타 크기 1.5칸으로 축소<br>• 오토는 웨이브2부터 골드 450G↑ 3기·800G↑ 5기까지 건설(놀지 않음)'},
 {v:56,title:'골드 조정 · 오토 계속 건설 · HUD 정리',desc:'• 5~7단계 웨이브 보너스 -25% · 최종 웨이브 보너스 상한 150G<br>• 오토는 골드 남으면 빈 명당에 계속 건설(웨이브당 2기·강화 수동 유지)<br>• 콤보 칩 HUD 아래 분리 · 토스트 중복 제거 · 발리스타 활 오버레이 제거'},
 {v:55,title:'수정 발리스타 · 오토 약화 · 수동 결과 전환',desc:'• 수정 발리스타 스프라이트 교체 · 성채 레벨 다음 단계 계승<br>• 오토 웨이브당 최대 2기 건설 · 강화는 수동 전용 · 결과 화면 수동 클릭 전환<br>• 단계 전환 초기화·골드 안내 · 일일 챌린지 표기 동기화 · UI 정렬 폴리시'},
 {v:54,title:'7단계 가운데 열 S자 두 갈래 · 오토 건설 우선',desc:'• 7단계 쌍관문 — 가운데 열(성채 열 col 3~4) 금지 해제: 전장을 가로지르는 랜덤 S자 두 갈래(center 우선 샘플링)<br>• 오토 건설 우선(단계별 목표 6·8·15·6·7기 채운 뒤 업그레이드) · 명당 최대 사거리 확대 · 상자 자동 열기 유지<br>• 캐시 v=54'},
 {v:53,title:'대규모 밸런스·가독성·이펙트 완성',desc:'• 1~4단계 골드 -30% · 스킬 비용 단계 비례 · 쿨타임 45초 · 영웅 강화 💎 30/60/120/200<br>• 드래곤 -27%·체공 8.4초 · 산타 -12% · 적 +22%·얇은 체력바 · 궁수 활 실루엣 · 대비 강화<br>• 팝업 합산·상한 12·2×/3× 생략 · 보스/성채 피해 경고 분리 · 일시정지 건설 · 보스 자동 1배속'},
 {v:52,title:'5차 QA 마무리 · 대박 보물상자 · 심연의 마왕',desc:'• 업적 설명 전체 표시 · 타워 카드 먼저 탭 → 빈 타일 즉시 건설 · 골드 부족 스킬 비활성<br>• 🎁 대박 보물상자(황금 고블린 교체 · +220G · 💎 +2 · 오토 수확) · 심연의 마왕 후광<br>• 오토 아이콘/라벨 분리 · 스킬 이름 · 룬 저격탑 잘림 · 새 판 1× · 영웅 강화 줄바꿈·아이콘'},
 {v:51,title:'P0 재시작 잔존 버그 · 무한 방어 결과 · 누수 로그',desc:'• 패배 자동 재도전·무한 방어 100% 클린 초기화 · 무한 방어 패배 결과 모달(∞ N웨이브·점수·신기록)<br>• 💥 누수 로그(돌격병 통과! -4 HP)·최대 피해 요약 · 설치 N기 (마비 N) · 저주 토템 궁수 1기 4초 마비<br>• 단계 카드 잘림 0 · HUD 점수 라벨 상시 · ▶/재개·토스트 잘림 수정 · 영웅 강화 잠금 안내 · 타일 양끝 0px'},
 {v:50,title:'구불구불한 적 길 · 라벨 겹침/잘림 수정',desc:'• 전 단계 적 길 3칸 이상 일직선 금지(최대 2칸 연속) — 구불구불 S자 곡선 · 7단계 두 갈래 S차선<br>• 7단계 관문·성채 Lv 라벨 겹침/잘림 수정 · 강화↑ 시인성 · 타겟 🎯 순환 버튼 · × 우측 통일<br>• 업데이트 내역 핵심 요약 · 캐시 v=50'},
 {v:49,title:'HUD · 결과 화면 정리 · 3배속 정속',desc:'• HUD 골드 한 덩어리·💎 별도 칸 · 결과 화면 중복 제거·기록 공유 한 화면<br>• 성채 Lv 라벨 분리·강화↑ MAX · 상태줄 2줄 말줄임 제거<br>• 3배속에서도 배너·예고·컷인 실제 시간 정속 · 드래곤 다음 속성 안내'},
 {v:48,title:'쌍관문 곡선 두 갈래 · 5단계 해금',desc:'• 쌍관문 곡선 차선 — 5·6단계 Y자 합류 · 7단계 분리 두 차선(hexDist≥2)<br>• 5단계부터 보석·영웅 강화·싱크홀·저주 토템·해골 무덤 해금<br>• 황금 고블린 자유 도주 · 타일 클릭 정확화 · ⏸ 일시정지 · 자동 fit'},
 {v:47,title:'저주 토템 · 7단계 쌍관문 · 알림 개선',desc:'• 🔮 저주 토템(5~7단계) · 5~7단계 쌍관문 두 갈래<br>• 스테이지별 웨이브 [3,4,5,6,7,8,10] · 점진적 맵 크기(6×9·7×10·8×11)<br>• 천재지변 예고 배너·VFX · 알림 가독성 개선'},
 {v:46,title:'3속성 드래곤 · 보석 · 천재지변',desc:'• 드래곤 3속성 순환(화염→얼음→번개) · 💎 보석·영웅 강화<br>• 천재지변 4종 · 황금 고블린 · 업적 · 6·7단계 보스 HP ×1.5<br>• 슬림 모바일 레이아웃 · 📜 업데이트 내역'},
 {v:45,title:'난이도 상향 · 7단계 공허의 대지',desc:'• 7단계 8×11 넓은 맵(88타일) · 쌍관문 · 최종 보스 심연의 마왕<br>• 동적 타일 그리드 · 난이도 곡선 상향'},
 {v:44,title:'컴팩트 단계 선택 · MVP 타워 왕관',desc:'• 반투명 단계 선택 카드 · 7단계 전폭 슬림 카드<br>• 이번 판 누적 피해 1위 타워에만 왕관·Lv.N 배지'},
 {v:43,title:'무료 보물상자 · 패배 자동 재도전',desc:'• 보물상자 0G 즉시 열기(50~100G·10% 대박 150G)<br>• 패배 3초 자동 재도전 · 합산 총점 배지'},
 {v:42,title:'일일 챌린지 · 오토 정산 · 영웅 컷인',desc:'• 날짜 시드 일일 챌린지(?daily=) · 비운 시간 오토 정산<br>• 영웅 첫 출격 컷인 · 보물상자 리스폰'},
 {v:41,title:'🔇 음소거 버튼 위치 수정',desc:'• 맵 우측 상단 음소거 버튼을 지역 칩과 겹치지 않게 복원'},
 {v:40,title:'영웅 Lv.5 강화 · 보스 BGM · 자동 저장',desc:'• 영웅 스킬 강화(Lv.5) · 자동 저장·이어하기<br>• 보스 전용 BGM · 6단계 최종 클리어 폭죽 · 화면 켜짐 유지'},
 {v:39,title:'심연의 마왕 · 타워 수리 · CRIT',desc:'• 최종 보스 심연의 마왕 · 타워 6초 고장/수리 25G<br>• CRIT! ×2.0 · 업적 6종 · 자동 저장·이어하기'},
 {v:38,title:'Web Audio 효과음 · 6단계 확장',desc:'• 합성 효과음 · 일괄 강화 · 6단계 쌍관문<br>• 단계별 웨이브 수 · 타겟 우선순위 · 스킬 VFX'}
];
function renderChangelog(){const list=$('changelogList');if(!list)return;list.innerHTML=CHANGELOG.map((c,i)=>`<div class="changelog-item" data-version="${c.v}" ${i===0?'data-latest="1"':''}><h2>v${c.v} <em>${c.title}</em></h2><p>${c.desc}</p></div>`).join('')}
function lockPageScroll(overlay){try{document.body.style.overflow='hidden';document.documentElement.style.overflow='hidden'}catch{}try{if(overlay&&overlay.classList&&typeof overlay.classList.add==='function')overlay.classList.add('scroll-locked')}catch{}}
function unlockPageScroll(){const ov=$('historyOverlay'),cl=$('changelogOverlay');const hist=ov&&ov.style.display==='flex',chg=cl&&cl.style.display==='flex';try{if(ov&&ov.classList)ov.classList.remove('scroll-locked');if(cl&&cl.classList)cl.classList.remove('scroll-locked')}catch{}if(!hist&&!chg){try{document.body.style.overflow='';document.documentElement.style.overflow=''}catch{}}}
let modalPausePrev=null;function modalPause(){if(modalPausePrev===null)modalPausePrev=paused;paused=true}function modalResume(){paused=modalPausePrev===null?false:modalPausePrev;modalPausePrev=null}
function openHistory(){closeMenu();clearNextStageCountdown();clearRetryCountdown();modalPause();const hs=$('historyStatus');if(hs)hs.textContent='';renderHistory();renderAchievements();const el=$('historyOverlay');if(el)el.style.display='flex';lockPageScroll(el)}
function closeHistory(){const el=$('historyOverlay');if(el)el.style.display='none';modalResume();unlockPageScroll();sync()}
function openChangelog(){closeMenu();clearNextStageCountdown();clearRetryCountdown();modalPause();renderChangelog();const el=$('changelogOverlay');if(el)el.style.display='flex';lockPageScroll(el)}
function closeChangelog(){const el=$('changelogOverlay');if(el){el.style.display='none';if(el.classList)el.classList.remove('scroll-locked')}modalResume();unlockPageScroll();sync()}
function shakeScreen(amp,dur=.3){if(screenShake.t<=0){screenShake.amp=amp;screenShake.max=dur;screenShake.t=dur}else{screenShake.amp=Math.max(screenShake.amp,amp);screenShake.max=Math.max(screenShake.max,dur);screenShake.t=Math.max(screenShake.t,dur)}}
function recoilEnemy(e,fx0,fy0,strength){const dx=e.x-fx0,dy=e.y-fy0,d=Math.hypot(dx,dy)||1;e.px=dx/d*strength;e.py=dy/d*strength*.6;e.pt=.22;e.pmax=.22}
const castleMaxHP=()=>MAX_HP+8*Math.min(castleLevel-1,2)+12*Math.max(0,castleLevel-3);
const CASTLE_UPGRADE_COSTS=[90,145,230,340,470,620,800];const castleUpgradeCost=()=>CASTLE_UPGRADE_COSTS[Math.min(CASTLE_UPGRADE_COSTS.length-1,Math.max(0,castleLevel-1))]; // v61: Lv.2~8 비용
const survivingHP=()=>Math.round(hp/castleMaxHP()*MAX_HP);
const isChristmas=(date=new Date())=>date.getMonth()===11&&date.getDate()>=24;
let christmasEnabled=isChristmas(),santaEvent=null,rudolphEvent=null,dragonEvent=null,sellConfirm=0,bossKillFx=null;
let challengeScore=0,challengeMap=null;
// ── v29: hero cooldowns (rudolph 30s / santa·dragon 45s), kill combo & hero synergy combos ──
const HERO_COOLDOWN={burst:45,freeze:45,rudolph:30,santa:45,dragon:45},HERO_NAMES={burst:'충격파',freeze:'빙결',rudolph:'루돌프',santa:'산타',dragon:'드래곤'},HERO_ICONS={rudolph:'🦌',santa:'🎅',dragon:'🐉'},HERO_KEYS=['rudolph','santa','dragon'],COOLDOWN_KEYS=['burst','freeze','rudolph','santa','dragon'];
// v33: every skill now costs gold (cooldown / charge / hero active-lock unchanged) — burst 30 / freeze 30 / rudolph 40 / santa 70 / dragon 100
const HERO_COST={burst:30,freeze:30,rudolph:40,santa:70,dragon:100};
// v34: skill reuse escalation — every successful use costs +10% (rounded to 5G, capped at 3× base); reset() zeroes it
let skillUses={burst:0,freeze:0,rudolph:0,santa:0,dragon:0};
// v38: reuse escalation grows +1%p each use — 2nd +10%, 3rd +11%, 4th +12%, 5th +13% … (compounded, 5G rounding, capped at 5× base)
function skillReuseMult(n){let m=1;for(let i=1;i<=n;i++)m*=1+(9+i)/100;return m}
// v55 E21: 스킬 비용 실제값 — 기본가(충격파·빙결 30 · 루돌프 40 · 산타 70 · 드래곤 100G) × 단계 배율(단계당 +10% · 진행 +8%) × 재사용 배율, 5G 반올림
const SKILL_STAGE_STEP=.10,SKILL_PROGRESS_STEP=.08; // v53 #22: 스킬 비용 단계 비례 (1~4단계 자동 클리어 승률·5~7단계 균형 실측)
function skillStageMult(){const wm=Math.max(1,waveMax());const donePart=Math.max(0,Math.min(1,(completed||0)/wm));return 1+mapIndex*SKILL_STAGE_STEP+donePart*SKILL_PROGRESS_STEP}
function skillCost(key){const base=HERO_COST[key]||0;if(!base)return 0;const n=skillUses[key]||0,st=skillStageMult(),cap=Math.round(base*5*st/5)*5;return Math.min(cap,Math.max(5,Math.round((base*skillReuseMult(n)*st)/5)*5))}
// ── v40: 영웅 스킬 강화 Lv.1→Lv.5 — 레벨당 공격력 +35% + 이펙트 크기·화려함 UP, 쿨타임은 루돌프 30초 · 그 외 45초 고정 ──
function heroUpgradeCost(k){return !HERO_UPGRADE_COST[k]?0:heroLv[k]>=HERO_MAX_LV?0:HERO_UPGRADE_COST[k][heroLv[k]-1]}
function heroLvMult(k){return 1+HERO_LV_DMG*((heroLv[k]||1)-1)}
function heroFxScale(k){return 1+HERO_LV_FX_STEP*((heroLv[k]||1)-1)}
let heroToastTimer=null,heroToastT=0;
function showHeroToast(text){const el=$('heroToast');if(!el)return;el.hidden=false;el.textContent=text;heroToastT=3.3}
function tickHeroToast(dt){if(heroToastT<=0)return;heroToastT=Math.max(0,heroToastT-dt);if(heroToastT===0){const t=$('heroToast');if(t)t.hidden=true}}
function renderHeroUpgrade(){const list=$('heroList');if(!list)return;const hg=$('heroGems');if(hg)hg.textContent=`보유 💎 ${fmt(gems)}`;
 if(!stage5Unlocked()){list.innerHTML=`<div class="hero-lock" id="heroLock" data-lock="stage"><b>🔒 5단계(쌍관문) 클리어 시 해금됩니다</b><small>💎 보석과 영웅 강화는 5단계부터 열립니다. 지금까지 모은 💎 ${fmt(gems)}개는 그대로 보관됩니다.</small></div>`;return}
 const allowed=heroUpgradeAllowed();
 const waitBanner=allowed?'':`<div class="hero-lock hero-wait" id="heroWait" data-lock="combat"><b>⏳ 스테이지 종료 후 강화할 수 있어요</b><small>결과 화면 또는 웨이브 시작 전(웨이브 0)에 강화할 수 있습니다.</small></div>`;
 list.innerHTML=waitBanner+HERO_KEYS.map(k=>{const lv=heroLv[k]||1,cost=heroUpgradeCost(k),max=lv>=HERO_MAX_LV;const pips=Array.from({length:HERO_MAX_LV},(_,i)=>`<i data-on="${i<lv?1:0}"></i>`).join('');const bonus=Math.round(HERO_LV_DMG*(lv-1)*100);const off=max||gems<cost||!allowed;return `<div class="hero-row" data-hero="${k}"><div class="hero-info"><b><i class="hero-ico" aria-hidden="true">${HERO_ICONS[k]}</i>${HERO_NAMES[k]}<em>Lv.${lv}</em><span class="hero-pips" aria-hidden="true">${pips}</span></b><span class="hero-sub">공격력 +${bonus}% · 이펙트 ×${heroFxScale(k).toFixed(2)} · 쿨타임 ${HERO_COOLDOWN[k]}초</span><span class="hero-sub">${max?'최대 레벨 달성':'다음 레벨: 공격력 +'+Math.round(HERO_LV_DMG*lv*100)+'%'}</span></div><button class="hero-up" data-hero-btn="${k}" ${max?'data-max="1"':''} ${!allowed?'data-wait="1"':''} ${off?'disabled':''}>${max?'MAX Lv.5':`강화 ${cost}💎`}</button></div>`}).join('')}
// v47: 영웅 강화는 스테이지 종료(결과 화면) 또는 초기 대기(웨이브 0 ready)에서만 — 전투 중에는 안내만
const HERO_UPGRADE_LOCKED_TEXT='스테이지 종료 후 강화할 수 있어요',HERO_GEM_LOCK_TEXT='5단계 진입 시 해금됩니다!';
function heroUpgradeAllowed(){return phase==='over'||(phase==='ready'&&wave===0&&!active)}
function upgradeHero(k){if(!HERO_KEYS.includes(k))return false;if(!stage5Unlocked()){showHeroToast(HERO_GEM_LOCK_TEXT);say(HERO_GEM_LOCK_TEXT,3.2,true);sync();return false}if(!heroUpgradeAllowed()){showHeroToast(HERO_UPGRADE_LOCKED_TEXT);say(HERO_UPGRADE_LOCKED_TEXT,3.2,true);sync();return false}const cost=heroUpgradeCost(k);if(!cost){showHeroToast(`${HERO_NAMES[k]} Lv.${HERO_MAX_LV} MAX`);return false}if(gems<cost){showHeroToast(`보석이 ${cost-gems}💎 부족합니다 (필요 ${cost}💎)`);sfx('stun',.12);renderHeroUpgrade();sync();return false}gems-=cost;saveGems();heroLv[k]=Math.min(HERO_MAX_LV,heroLv[k]+1);fxSound('build',.3);sfx('upgrade',.24);showHeroToast(`⭐ ${HERO_NAMES[k]} Lv.${heroLv[k]} 강화 완료! 공격력 +${Math.round(HERO_LV_DMG*(heroLv[k]-1)*100)}% · 💎 -${cost}`);say(`${HERO_NAMES[k]} Lv.${heroLv[k]} 강화 완료! · 💎 -${cost}`,1.8,true);saveRun();renderHeroUpgrade();sync();return true}
function openHeroUpgrade(){closeMenu();clearNextStageCountdown();clearRetryCountdown();modalPause();const el=$('heroToast');if(el){el.hidden=true;el.textContent=''}renderHeroUpgrade();$('heroOverlay').style.display='flex';if(!stage5Unlocked())say(HERO_GEM_LOCK_TEXT,3.2,true);else if(!heroUpgradeAllowed())say(HERO_UPGRADE_LOCKED_TEXT,3.2,true);sync();return true}
function closeHeroUpgrade(){modalResume();$('heroOverlay').style.display='none';sync()}
let heroCd={burst:0,freeze:0,rudolph:0,santa:0,dragon:0},lastHeroSkill=null,heroComboTimer=0;
const HERO_COMBO_WINDOW=10,HERO_COMBO_EXIT_WINDOW=6,HERO_COMBO_SCORE=1000,HERO_COMBO_GOLD=35;
const COMBO_WINDOW=4.0,SHATTER_MULT=1.8,SHATTER_TEXT_CD=1.2;
let combo=0,comboTimer=0,comboPopSeq=0,shatterTextCd=0,comboTier=0,comboBannerT=0,comboBannerSeq=0;
// v32: kill score by enemy kind + combo score tiers (<5 ×1.0 / 5 ×1.3 / 10 ×1.8 / 20 ×2.5 / 30+ ×3.5)
// and combo gold bonus (+0% / +15% / +30% / +50% / +75%), wave-clear / perfect / stage HP bonuses
const KILL_SCORE={grunt:100,runner:120,tank:250,shield:300,healer:350,knight:400,goblin:500,boss:2000};
const WAVE_CLEAR_SCORE=300,PERFECT_WAVE_SCORE=500,STAGE_HP_SCORE=250;
function comboMult(c){return c>=30?3.5:c>=20?2.5:c>=10?1.8:c>=5?1.3:1}
function comboGoldMult(c){return c>=30?1.75:c>=20?1.5:c>=10?1.3:c>=5?1.15:1}
function comboGoldPct(c){return Math.round((comboGoldMult(c)-1)*100)}
function comboBadgeText(c){return `🔥 ${c}연속`}
const comboReady=c=>c>=3;
// ── v37: 콤보 발동·단계 상승(3/5/10/20/30연속) 또는 HERO COMBO! 때 골드·점수 박스 위에 'COMBO!'를 1초간 팝업 ──
// position:absolute · pointer-events:none 오버레이라 레이아웃 흔들림 0px. 실제 팝업 애니메이션은 el.animate(1,000ms).
const COMBO_BANNER_TIME=1.3; // v47: 1.05s → 1.3s
function comboTierOf(c){return c>=30?5:c>=20?4:c>=10?3:c>=5?2:c>=3?1:0}
function hideComboBanner(){comboBannerT=0;const el=$('comboBanner');if(el){el.hidden=true;if(el.dataset)el.dataset.on='0'}}
function showComboBanner(){if(bossWarnT>0||castleWarnT>0)return;hideGoblinBanner();hideDisasterBanner();/* v58: 배너 한 번에 하나만(보스·성채 경고 우선) */comboBannerT=COMBO_BANNER_TIME;comboBannerSeq++;const el=$('comboBanner');if(!el)return;el.hidden=false;el.textContent='COMBO!';if(el.dataset){el.dataset.seq=String(comboBannerSeq);el.dataset.on='1'}
 sfx('combo',.16);
 const hg=$('hudRight');if(hg&&typeof hg.animate==='function'){try{hg.animate([{transform:'scale(1)'},{transform:'scale(1.06)',offset:.35},{transform:'scale(1)'}],{duration:260,easing:'cubic-bezier(.2,1.6,.4,1)'})}catch{}}
 if(typeof el.animate==='function'){try{el.animate([{opacity:0,transform:'translate(-50%,-50%) rotate(-11deg) scale(.45)'},{opacity:1,transform:'translate(-50%,-50%) rotate(-5deg) scale(1.36)',offset:.2},{opacity:1,transform:'translate(-50%,-50%) rotate(-5deg) scale(1.08)',offset:.42},{opacity:1,transform:'translate(-50%,-50%) rotate(-5deg) scale(1.18)',offset:.62},{opacity:0,transform:'translate(-50%,-58%) rotate(-4deg) scale(1.12)'}],{duration:COMBO_BANNER_TIME*1000,easing:'cubic-bezier(.2,.9,.3,1)'})}catch{}}}
function tickComboBanner(dt){if(comboBannerT<=0)return;comboBannerT=Math.max(0,comboBannerT-dt);if(comboBannerT===0){const el=$('comboBanner');if(el){el.hidden=true;if(el.dataset)el.dataset.on='0'}}}
// ── v42: 영웅 첫 출격 컷인 배너 (0.65초 아케이드 슬라이드 — 3D 일러스트 + 대사 한 줄, pointer-events none) ──
const HERO_CUTIN_TIME=1.45, // v47: 0.65s → 1.45s (가운데 홀드 포함 — 읽기 편하게)
 HERO_CUTIN_LINES={rudolph:'쌍단검으로 길을 연다!',santa:'선물 폭격, 시작한다!',dragon:'얼음 브레스가 쏟아진다!'},HERO_CUTIN_SPRITES={rudolph:'sprites/rudolph.png',santa:'sprites/santa.png',dragon:'sprites/dragon.png'};
let heroCutinSeen={},heroCutinT=0;
function hideHeroCutin(){heroCutinT=0;const el=$('heroCutin');if(el){el.hidden=true;if(el.dataset)el.dataset.on='0'}}
function showHeroCutin(k){if(!HERO_CUTIN_LINES[k]||heroCutinSeen[k])return false;heroCutinSeen[k]=true;const el=$('heroCutin');if(!el)return true;el.hidden=false;if(el.dataset){el.dataset.hero=k;el.dataset.on='1';el.dataset.seq=String((Number(el.dataset.seq)||0)+1)}const delem=k==='dragon'?((dragonEvent&&dragonEvent.elem)||dragonElem()):null;const cSrc=k==='dragon'?'sprites/'+DRAGON_ELEM_SPRITE[delem]+'.png':HERO_CUTIN_SPRITES[k];const cLine=k==='dragon'?`${DRAGON_ELEM_LABEL[delem]} 브레스가 쏟아진다!`:HERO_CUTIN_LINES[k];const cName=k==='dragon'?dragonElemName(delem):HERO_NAMES[k];const img=$('heroCutinImg');if(img)img.src=cSrc+SPRITE_QUERY;const nm=$('heroCutinName'),ln=$('heroCutinLine');if(nm)nm.textContent=cName;if(ln)ln.textContent=cLine;heroCutinT=HERO_CUTIN_TIME;if(typeof el.animate==='function'){try{el.animate([{opacity:0,transform:'translateX(calc(-50% - 320px)) scale(1)'},{opacity:1,transform:'translateX(-50%) scale(1.03)',offset:.12},{opacity:1,transform:'translateX(-50%) scale(1)',offset:.24},{opacity:1,transform:'translateX(-50%) scale(1)',offset:.82},{opacity:0,transform:'translateX(calc(-50% + 320px)) scale(1)'}],{duration:HERO_CUTIN_TIME*1000,easing:'linear'})}catch{}}return true}
function tickHeroCutin(dt){if(heroCutinT<=0)return;heroCutinT=Math.max(0,heroCutinT-dt);if(heroCutinT===0)hideHeroCutin()}
function parseChallenge(search){const out={score:0,map:null};if(!search)return out;for(const part of String(search).replace(/^\?/,'').split('&')){const [k,v='']=part.split('=');const dec=decodeURIComponent(v);const val=Number(dec);if(k==='s'&&Number.isFinite(val)&&val>0)out.score=Math.floor(val);if(k==='m'&&v!==''&&Number.isInteger(val)&&val>=0&&val<MAPS.length)out.map=val;if(k==='daily'&&isValidDailyDate(dec))out.daily=dec}return out}
function shareUrl(){const web=typeof location!=='undefined'&&location.origin&&location.pathname&&(!location.protocol||/^https?:$/.test(location.protocol));const base=web?location.origin+location.pathname:'https://tomi-peter.github.io/ladder-game/play/';if(dailyDate)return `${base}?daily=${dailyDate}&s=${Math.round(score)}`;return `${base}?s=${Math.round(score)}&m=${mapIndex}`}
function buildShareText(){const url=shareUrl();if(dailyDate)return `📅 오늘의 룬의 성채 챌린지 ${fmt(score)}점! 같은 맵으로 이겨봐! 🔥\n${url}`;if(challengeScore>0&&score>challengeScore)return `😎 네 기록 ${fmt(challengeScore)}점 깨버렸다! 내 점수 ${fmt(score)}점 🏆\n기록 다시 세워 볼래? 🔥\n${url}`;if(challengeScore>0)return `😤 ${fmt(challengeScore)}점 깨려다 ${fmt(score)}점에서 막혔다...\n다음엔 꼭 넘을게! 같이 해 볼래? 🔥\n${url}`;return `🏰 룬의 성채에서 ${fmt(score)}점 찍었다! 🏆\n${completed}/${endless?'∞':waveMax()} 웨이브 방어 · 내 기록 넘을 수 있어? 🔥\n${url}`}
function updateToolbarFade(){const sc=$('combatScroll'),tb=$('combatToolbar');if(!sc||!tb)return;const max=sc.scrollWidth-sc.clientWidth;tb.dataset.fadeLeft=String(sc.scrollLeft>2);tb.dataset.fadeRight=String(max-sc.scrollLeft>2)}
// v30: per-map best scores (5 maps) + 5-stage total; legacy rune-bastion-best is kept in sync and migrated to map 0.
const BEST_MAP_KEY='rune-bastion-best-map';
function parseBestMaps(raw){const out=Array.from({length:MAPS.length},()=>0);try{const arr=JSON.parse(raw);if(Array.isArray(arr))for(let i=0;i<out.length;i++){const v=Math.floor(Number(arr[i])||0);out[i]=v>0?v:0}}catch{}return out}
function loadBestByMap(legacyBest=0){let raw=null;try{raw=localStorage.getItem(BEST_MAP_KEY)}catch{}const out=parseBestMaps(raw);if(!out.some(v=>v>0)&&legacyBest>0)out[0]=Math.floor(legacyBest);return out}
function saveBestByMap(){try{localStorage.setItem(BEST_MAP_KEY,JSON.stringify(bestByMap))}catch{}}
const totalBestScore=()=>bestByMap.reduce((a,b)=>a+(b||0),0);
let best=0;try{best=Number(localStorage.getItem('rune-bastion-best')||0)||0}catch{}
let bestByMap=loadBestByMap(best);
// v43: 이번 판으로 맵 최고점이 오른 만큼 — 결과 팝업의 총 합산 +N점 표시용
let lastTotalGain=0;
// v34: local score history — last 30 finished runs, newest first ({ date, mapIndex, mapName, wave, score, won, isBest })
const HISTORY_KEY='rune-bastion-history',HISTORY_MAX=30;
function loadHistory(){let out=[];try{const arr=JSON.parse(localStorage.getItem(HISTORY_KEY)||'[]');if(Array.isArray(arr))out=arr.filter(e=>e&&typeof e==='object').slice(0,HISTORY_MAX)}catch{}return out}
let gameHistory=loadHistory();
function saveHistory(){try{localStorage.setItem(HISTORY_KEY,JSON.stringify(gameHistory.slice(0,HISTORY_MAX)))}catch{}}
// ── v39: 자동 저장 · 이어하기 (localStorage rune-bastion-save) — 웨이브 종료 / 건설 / 강화 시 저장 ──
function saveRun(){if(phase==='over'||!canPlay())return false;if(!towers.length&&!completed&&wave===0)return false;const data={v:SAVE_VERSION,mapIndex,wave:completed,completed,gold:Math.floor(gold),score:Math.floor(score),hp,castleLevel,kills,skills:{...skills},skillUses:{...skillUses},heroLv:{...heroLv},towers:towers.map(t=>({c:t.tile.c,r:t.tile.r,type:t.type,level:t.level,invested:towerInvested(t),mode:t.mode||'first',kills:t.kills||0,dmg:Math.round(t.dmg||0)})),route:paths.map(p=>p.map(t=>[t.c,t.r])),deco:tiles.filter(t=>t.deco).map(t=>t.bonusChest?t.k+':bonuschest':t.k+':'+t.deco),ts:Date.now()};try{localStorage.setItem(SAVE_KEY,JSON.stringify(data))}catch{}return true}
// v39: restore the saved map layout (route(s) + decor) so 이어하기 puts towers back on the same board
function restoreMapLayout(d){try{if(!Array.isArray(d.route)||!d.route.length)return false;const routes=d.route.map(r=>r.map(p=>[p[0]|0,p[1]|0]));if(!routes.every(r=>r.length&&r.every(([c,r])=>tilesByKey.has(key(c,r)))))return false;const routeSet=new Set();for(const route of routes)for(const p of route)routeSet.add(key(...p));const castleKey=key(...routes[0][routes[0].length-1]),entrySet=new Set(routes.map(r=>key(...r[0])));const dm=new Map();if(Array.isArray(d.deco))for(const s of d.deco){const [k,v]=String(s).split(':');if(tilesByKey.has(k)&&(v==='trees'||v==='rock'||v==='chest'||v==='bonuschest'||v==='tomb'||v==='totem'))dm.set(k,v)}for(const t of tiles){t.road=routeSet.has(t.k);t.castle=t.k===castleKey;t.entry=entrySet.has(t.k);const dv=dm.get(t.k)||'';t.bonusChest=dv==='bonuschest';t.deco=dv==='bonuschest'?'chest':dv}paths=routes.map(r=>r.map(p=>tilesByKey.get(key(p[0],p[1]))));path=paths[0];tiles.sort((a,b)=>a.y-b.y);return true}catch{return false}}
function loadRun(){try{const d=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');if(!d||typeof d!=='object'||d.v!==SAVE_VERSION)return null;if(!Number.isInteger(d.mapIndex)||d.mapIndex<0||d.mapIndex>=MAPS.length)return null;if(!Number.isFinite(d.gold)||!Number.isFinite(d.hp))return null;return d}catch{return null}}
function hasSave(){const d=loadRun();return !!(d&&((d.completed|0)>0||(Array.isArray(d.towers)&&d.towers.length>0)))}
function clearRun(){try{localStorage.removeItem(SAVE_KEY)}catch{}}
function continueGame(){const d=loadRun();if(!d)return false;reset(d.mapIndex,{keepSave:true});restoreMapLayout(d);gold=Math.max(0,Math.floor(d.gold));score=Math.max(0,Math.floor(d.score||0));castleLevel=Math.max(1,Math.min(maxLevelFor(),(d.castleLevel|0)||1));hp=Math.max(1,Math.min(castleMaxHP(),Math.round(d.hp)));completed=Math.max(0,Math.min(waveMax(),d.completed|0));wave=completed;kills=Math.max(0,d.kills|0);if(d.skills)for(const k of Object.keys(skills))if(typeof d.skills[k]==='number')skills[k]=Math.max(0,Math.min(skills[k],Math.floor(d.skills[k])));if(d.skillUses)for(const k of Object.keys(skillUses))if(typeof d.skillUses[k]==='number')skillUses[k]=Math.max(0,Math.floor(d.skillUses[k]));heroLv={rudolph:1,santa:1,dragon:1};if(d.heroLv)for(const k of HERO_KEYS)if(typeof d.heroLv[k]==='number')heroLv[k]=Math.max(1,Math.min(HERO_MAX_LV,Math.floor(d.heroLv[k])));towers=[];for(const td of (Array.isArray(d.towers)?d.towers:[])){if(!td||!TYPES[td.type])continue;const tile=find(td.c|0,td.r|0);if(!tile||tile.road||tile.deco||towers.some(t=>t.tile===tile))continue;towers.push({tile,type:td.type,level:Math.max(1,Math.min(maxLevelFor(),(td.level|0)||1)),cooldown:0,aim:0,invested:Math.max(0,Math.floor(td.invested||0)),mode:TARGET_MODES.includes(td.mode)?td.mode:'first',kills:Math.max(0,td.kills|0),dmg:Math.max(0,Number(td.dmg)||0)})}phase='ready';active=false;autoTimer=3;selectedTower=null;selectedTile=null;selectedCastle=false;selectedDeco=null;paused=false;say(`이어하기 · ${mapIndex+1}단계 ${MAPS[mapIndex].name} · 웨이브 ${completed+1}부터`,2.8,true);syncWakeLock();sync();return true}
function addHistoryEntry(won,isBest){const entry={date:new Date().toISOString(),mapIndex,mapName:MAPS[mapIndex].name,wave:Math.max(0,wave|0),score:Math.max(0,Math.floor(score)),won:!!won,isBest:!!isBest};gameHistory=loadHistory();gameHistory.unshift(entry);if(gameHistory.length>HISTORY_MAX)gameHistory=gameHistory.slice(0,HISTORY_MAX);saveHistory();return entry}
function formatHistoryDate(iso){const d=new Date(iso);if(isNaN(d.getTime()))return '';const p=n=>String(n).padStart(2,'0');return `${p(d.getMonth()+1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`}
function renderHistory(){const list=$('historyList');if(!list)return;const rows=loadHistory();gameHistory=rows;if(!rows.length){list.innerHTML='<div class="history-empty">아직 기록이 없어요. 첫 판을 플레이해 보세요!</div>';return}
 list.innerHTML=rows.map((h,i)=>`<div class="history-row" data-won="${h.won?1:0}" data-best="${h.isBest?1:0}" data-idx="${i}"><div class="h-main"><b class="h-score">${fmt(h.score||0)}점</b><span class="h-kind">${h.won?'승리':'패배'}</span>${h.isBest?'<span class="h-best">BEST</span>':''}</div><div class="h-sub"><span>${formatHistoryDate(h.date)}</span><span>${h.mapIndex+1}단계 · ${h.mapName||MAPS[h.mapIndex]?.name||''}</span><span>웨이브 ${h.wave}</span></div><button class="h-share" type="button" data-idx="${i}" aria-label="이 기록 공유">공유</button></div>`).join('')}
// v38: per-record share — challenge text + ?s=<score>&m=<mapIndex> link → navigator.share, fallback clipboard copy
function historyShareUrl(h){const web=typeof location!=='undefined'&&location.origin&&location.pathname&&(!location.protocol||/^https?:$/.test(location.protocol));const base=web?location.origin+location.pathname:'https://tomi-peter.github.io/ladder-game/play/';return `${base}?s=${Math.round(h.score||0)}&m=${h.mapIndex|0}`}
function historyShareText(h){const url=historyShareUrl(h),name=h.mapName||MAPS[h.mapIndex]?.name||'',head=h.won?`🏆 ${h.mapIndex+1}단계 ${name} 방어 성공!`:`💀 ${h.mapIndex+1}단계 ${name} · 웨이브 ${h.wave}에서 함락...`;return `${head} ${fmt(h.score||0)}점 · 내 기록 깨볼래? 🔥\n${url}`}
async function shareHistoryEntry(i){const h=loadHistory()[i];if(!h)return '';const text=historyShareText(h);let fb='';if(typeof navigator!=='undefined'&&navigator.share){try{await navigator.share({title:'룬의 성채',text});fb='공유 창을 열었습니다'}catch{fb=''}}if(!fb&&typeof navigator!=='undefined'&&navigator.clipboard&&navigator.clipboard.writeText){try{await navigator.clipboard.writeText(text);fb='기록을 복사했습니다'}catch{fb=''}}if(!fb)fb=text;const st=$('historyStatus');if(st)st.textContent=fb;return fb}
let cardPick=false,buildNudgeT=0; // v52: 타워 카드 선선택 → 빈 타일 즉시 건설 · 0기 전투 시작 안내 타이머 (speed 기본 1×, 저장/복원 없음)
const fmt=n=>Math.floor(n).toLocaleString('ko-KR');
// ── v24: 3D sprite atlas (25 sprites: enemies, 3 bosses, castle, dragon, heroes, 4 towers + map props trees/rock/gate).
// v26: 7 opposite-foot walk frames (frame B) for every walker — grunt/runner/tank/boss/boss-golem/boss-lich/rudolph.
// v27: 4-frame full walk cycles (f0→f1→f2→f3, foot-anchored same-canvas PNGs) for grunt/runner/tank/boss-golem/boss-lich/rudolph;
// JAEYEONG84 (boss) keeps its boss.png ↔ boss-b.png 2-frame pair.
// Browser-only preloading; every renderer keeps its canvas art as an automatic fallback
// when an image is missing, still loading, offline or running under Node (test.cjs).
const SPRITE_VERSION=61,SPRITE_QUERY='?v='+SPRITE_VERSION;
const SPRITE_PATHS={grunt:'./sprites/grunt.png',runner:'./sprites/runner.png',tank:'./sprites/tank.png',boss:'./sprites/boss.png','boss-golem':'./sprites/boss-golem.png','boss-lich':'./sprites/boss-lich.png',castle:'./sprites/castle.png',dragon:'./sprites/dragon.png','dragon-fire':'./sprites/dragon-fire.png','dragon-lightning':'./sprites/dragon-lightning.png',breath:'./sprites/breath.png',santa:'./sprites/santa.png',rudolph:'./sprites/rudolph.png','tower-arrow':'./sprites/tower-ballista-v55.png','tower-cannon':'./sprites/tower-cannon.png','tower-frost':'./sprites/tower-frost.png','tower-sniper':'./sprites/tower-sniper.png',trees:'./sprites/trees.png',rock:'./sprites/rock.png',gate:'./sprites/gate.png','grunt-b':'./sprites/grunt-b.png','runner-b':'./sprites/runner-b.png','tank-b':'./sprites/tank-b.png','boss-b':'./sprites/boss-b.png','boss-golem-b':'./sprites/boss-golem-b.png','boss-lich-b':'./sprites/boss-lich-b.png','rudolph-b':'./sprites/rudolph-b.png','grunt-f0':'./sprites/grunt-f0.png','grunt-f1':'./sprites/grunt-f1.png','grunt-f2':'./sprites/grunt-f2.png','grunt-f3':'./sprites/grunt-f3.png','runner-f0':'./sprites/runner-f0.png','runner-f1':'./sprites/runner-f1.png','runner-f2':'./sprites/runner-f2.png','runner-f3':'./sprites/runner-f3.png','tank-f0':'./sprites/tank-f0.png','tank-f1':'./sprites/tank-f1.png','tank-f2':'./sprites/tank-f2.png','tank-f3':'./sprites/tank-f3.png','boss-golem-f0':'./sprites/boss-golem-f0.png','boss-golem-f1':'./sprites/boss-golem-f1.png','boss-golem-f2':'./sprites/boss-golem-f2.png','boss-golem-f3':'./sprites/boss-golem-f3.png','boss-lich-f0':'./sprites/boss-lich-f0.png','boss-lich-f1':'./sprites/boss-lich-f1.png','boss-lich-f2':'./sprites/boss-lich-f2.png','boss-lich-f3':'./sprites/boss-lich-f3.png','rudolph-f0':'./sprites/rudolph-f0.png','rudolph-f1':'./sprites/rudolph-f1.png','rudolph-f2':'./sprites/rudolph-f2.png','rudolph-f3':'./sprites/rudolph-f3.png',slash:'./sprites/slash.png',shield:'./sprites/enemy-shield.png',healer:'./sprites/enemy-healer.png',knight:'./sprites/enemy-knight.png',"icon-dragon":'./sprites/icon-dragon.png','icon-dragon-fire':'./sprites/icon-dragon-fire.png','icon-dragon-lightning':'./sprites/icon-dragon-lightning.png','boss-abyss':'./sprites/boss-abyss.png',chest:'./sprites/chest.png',tomb:'./sprites/tomb.png',goblin:'./sprites/goblin.png',totem:'./sprites/totem.png'};
const SPRITES={},SPRITE_TINTS={};
const SPRITE_ENEMY_H={grunt:68,runner:58,tank:96,shield:80,healer:76,knight:104,boss:128,'boss-golem':138,'boss-lich':140,'boss-abyss':160,goblin:60} /* v53 #11: 적 본체 +21~25% 확대 */;
// v24: 3 rotating boss types — wave 4/16/24→JAEYEONG84, wave 8/20→서리 거인, wave 12/24→어둠의 군주.
// v39: 4th boss — 6단계 최종 보스 '심연의 마왕' (boss-abyss.png, bossVariant 3, free flight).
const BOSS_SPRITES=['boss','boss-golem','boss-lich','boss-abyss'],BOSS_TAGS=['BOSS · JAEYEONG84','BOSS · 서리 거인','BOSS · 어둠의 군주','BOSS · 심연의 마왕'],BOSS_NAMES=['JAEYEONG84','서리 거인','어둠의 군주','심연의 마왕'];
// [auraA, auraB(ring), sparkA, sparkB, tagColor, barFill]
const BOSS_STYLES=[['#ff7a3c','#ffd166','#ffe08a','#ff9b6a','#ffe08a','#ff926b'],['#2f9fe0','#8fe6ff','#c9f6ff','#7fd4ff','#bfeaff','#8fe6ff'],['#8a3cf0','#d08cff','#ecc4ff','#c77dff','#e6c2ff','#c98cff'],['#6e1038','#ff3d6e','#ffd1e0','#b44dff','#ffe1f0','#ff5a8a']];
const bossVariantForWave=w=>((Math.floor(w/4)-1)%3+3)%3;
const bossVariantOf=e=>e.boss?((e.bossVariant|0)%4+4)%4:0;
const bossSpriteKey=e=>e.boss?BOSS_SPRITES[bossVariantOf(e)]:e.kind;
const CASTLE_SPRITE_H=106,TOWER_SPRITE_H=70,RUDOLPH_SPRITE_H=74,RUDOLPH_STEP_DIST=12,SANTA_SPRITE_W=96;
// v23 map props: heights tuned to the 68px-high tile so the props sit inside the tile without poking out.
// v39: new grand epic portal gate sprite (231×300) rendered ~1.3× larger than the old 60px gate.
const TREES_SPRITE_H=56,ROCK_SPRITE_H=42,GATE_SPRITE_H=78,GATE_BASE_DY=23;
const towerSpriteHeight=t=>(TOWER_SPRITE_H+(t.level-1)*6)*(t.type==='arrow'?1.12:1);/* v58: 발리스타 폭 52.3→58.6px로 화염 포탑(58.5px)과 동일 체감 크기 */
// v25: aim-driven left/right facing for 3D tower sprites. Left-leaning aim (cos < -0.08) mirrors the sprite,
// right-leaning aim (cos > 0.08) faces right, and the narrow vertical band in between keeps the last facing
// so a target drifting straight above never flickers the sprite. Landscape copies ({...t,original:t}) store
// the facing on the real tower so it survives frame to frame.
function towerFace(t){const src=t.original||t,ca=Math.cos(t.aim||0),f=ca<-0.08?-1:ca>0.08?1:(src.face||1);src.face=f;t.face=f;return f}
// 0→1→0 squash impulse during the first quarter of a tower's reload (right after it fires).
function towerFiringPulse(t){const reload=towerReloadMax(t),age=t.cooldown>0?Math.max(0,1-t.cooldown/reload):1;return age<.26?Math.sin(age/.26*Math.PI):0}
function spriteReady(k){const im=SPRITES[k];return !!(im&&im.complete&&im.naturalWidth>0)}
function preloadSprites(){
 if(typeof window==='undefined'||typeof Image==='undefined')return;
 for(const k of Object.keys(SPRITE_PATHS)){
  if(SPRITES[k])continue;
  try{const im=new Image();im.src=SPRITE_PATHS[k]+SPRITE_QUERY;im.onload=()=>{if(k.startsWith('tower-'))try{renderTowerPreviews()}catch{}};SPRITES[k]=im}catch{}
 }
}
// Off-screen tinted copy of a sprite (source-atop fill) for frost slow, hit flash and castle hit effects.
function spriteTint(k,tint){
 if(!spriteReady(k)||typeof document==='undefined'||!document.createElement)return null;
 const key=k+'|'+tint;if(SPRITE_TINTS[key])return SPRITE_TINTS[key];
 try{const im=SPRITES[k],c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext('2d');if(!g)return null;g.drawImage(im,0,0);g.globalCompositeOperation='source-atop';g.fillStyle=tint==='ice'?'#9be6ffbb':tint==='flash'?'#ffffffe6':tint==='red'?'#ff4a38d9':tint==='gold'?'#ffd24df2':tint==='dark'?'#071c2af0':tint==='rim'?'#fff2c8e6':'#ffffffaa';g.fillRect(0,0,c.width,c.height);SPRITE_TINTS[key]=c;return c}catch{return null}
}
// Ground-anchored sprite draw: (x, groundY) is the bottom-centre contact point on the ground.
function drawGroundSprite(k,x,groundY,h,o={}){
 if(!spriteReady(k))return false;
 const im=o.tint?spriteTint(k,o.tint):null,src=im||SPRITES[k],ref=SPRITES[k],w=h*ref.naturalWidth/ref.naturalHeight;
 ctx.save();ctx.translate(x,groundY);if(o.sx!==undefined||o.sy!==undefined)ctx.scale(o.sx??1,o.sy??1);if(o.rotate)ctx.rotate(o.rotate);if(o.flip)ctx.scale(-1,1);if(o.alpha!==undefined)ctx.globalAlpha*=o.alpha;
 ctx.drawImage(src,-w/2,-h,w,h);ctx.restore();return true;
}
// Original recorded audio assets. Playback is started only after a user gesture.
const AUDIO={build:'audio/build.mp3',arrow:'audio/arrow.mp3',blast:'audio/blast.mp3',reward:'audio/reward.mp3'};
let soundOn=true,musicOn=true,audioCtx=null,musicTrack=null,audioLoading=null,audioUnlocked=false,fxBuffers={},fxTimes={};
try{soundOn=localStorage.getItem('rune-sfx')!=='off';musicOn=localStorage.getItem('rune-bgm')!=='off'}catch{}
function audioIcons(){for(const [id,on,active,off] of [['soundToggle',soundOn,'🔊','🔇'],['musicToggle',musicOn,'♪','♪×']]){const b=$(id);if(!b)continue;const ic=b.querySelector?.('.menu-ico');if(ic)ic.textContent=on?active:off;else b.textContent=on?active:off;b.setAttribute?.('aria-pressed',String(on));b.title=(id==='soundToggle'?'효과음':'배경음악')+(on?' 끄기':' 켜기')}const mm=$('mapMute');if(mm){const mi=$('mapMuteIco');if(mi)mi.textContent=soundOn?'🔊':'🔇';mm.setAttribute?.('aria-pressed',String(soundOn));if(mm.dataset)mm.dataset.muted=soundOn?'0':'1';mm.title=soundOn?'전체 음소거 (효과음 + 보스 BGM)':'전체 음소거 해제';mm.setAttribute?.('aria-label',soundOn?'전체 음소거':'전체 음소거 해제')}}
// v49: 설정 메뉴 열림 상태 — 뒤 전장을 어둡게 덮고 '이어하기' 버튼이 반쯤 잘리지 않게 정리
function setMenuOpen(open){const p=$('menuPop');if(p)p.hidden=!open;if(open)modalPause();else if(modalPausePrev!==null&&!document.querySelector?.('.overlay-open'))modalResume();$('menuToggle')?.setAttribute?.('aria-expanded',String(!!open));const ap=$('app');if(ap&&ap.dataset)ap.dataset.menu=open?'1':'0'}
function closeMenu(){setMenuOpen(false)}
function prepareAudio(){if(typeof window==='undefined')return;try{if(!musicTrack&&typeof Audio!=='undefined'){musicTrack=$('bgmAudio')||new Audio('audio/bgm.mp3');musicTrack.loop=true;musicTrack.preload='auto';musicTrack.volume=.23}if(!audioCtx){const AC=window.AudioContext||window.webkitAudioContext;if(AC)audioCtx=new AC()}if(audioCtx&&!audioLoading){audioLoading=Promise.all(Object.entries(AUDIO).map(async ([k,url])=>{try{const r=await fetch(url);if(!r.ok)return;const data=await r.arrayBuffer();fxBuffers[k]=await audioCtx.decodeAudioData(data)}catch{}}))}}catch{}}
function unlockAudio(){audioUnlocked=true;prepareAudio();if(audioCtx&&audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});if(musicTrack&&soundOn&&musicOn&&musicTrack.paused&&!document.hidden)musicTrack.play().catch(()=>{})}
function fxSound(kind,volume=.22){if(!soundOn||!audioUnlocked||!audioCtx||!fxBuffers[kind]||audioCtx.state!=='running')return;const now=audioCtx.currentTime,min=kind==='build'?.08:kind==='reward'?.11:.13;if(fxTimes[kind]!==undefined&&now-fxTimes[kind]<min)return;fxTimes[kind]=now;try{const src=audioCtx.createBufferSource(),gain=audioCtx.createGain();src.buffer=fxBuffers[kind];gain.gain.value=volume;src.connect(gain);gain.connect(audioCtx.destination);src.start()}catch{}}
// ── v38: pure Web Audio synthesised SFX (bow · tower blast · freeze · sniper · COMBO! · boss KO! · build/upgrade · skill) ──
let synthNoise=null,synthTimes={};
function synthTone(kind,volume=.2){
 if(!soundOn||!audioUnlocked||!audioCtx||audioCtx.state!=='running')return;
 const now=audioCtx.currentTime,min=.045;
 if(synthTimes[kind]!==undefined&&now-synthTimes[kind]<min)return;synthTimes[kind]=now;
 const tone=(freq,dur,type,gain,slideTo=null,delay=0)=>{try{const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t0=now+delay;o.type=type;o.frequency.setValueAtTime(Math.max(20,freq),t0);if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(20,slideTo),t0+dur);g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(Math.max(.0002,gain),t0+.012);g.gain.exponentialRampToValueAtTime(.0001,t0+dur);o.connect(g);g.connect(audioCtx.destination);o.start(t0);o.stop(t0+dur+.03)}catch{}};
 const noise=(dur,gain,cut=1400,delay=0)=>{try{if(!synthNoise){synthNoise=audioCtx.createBuffer(1,Math.floor(audioCtx.sampleRate*.5),audioCtx.sampleRate);const d=synthNoise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}const s=audioCtx.createBufferSource(),g=audioCtx.createGain(),f=audioCtx.createBiquadFilter(),t0=now+delay;s.buffer=synthNoise;f.type='lowpass';f.frequency.value=cut;g.gain.setValueAtTime(Math.max(.0002,gain),t0);g.gain.exponentialRampToValueAtTime(.0001,t0+dur);s.connect(f);f.connect(g);g.connect(audioCtx.destination);s.start(t0);s.stop(t0+dur+.03)}catch{}};
 const v=Math.max(0,Math.min(.6,volume));
 switch(kind){
  case 'arrow':tone(980,.07,'triangle',v*.45,1500);break;
  case 'blast':noise(.24,v*.75,650);tone(130,.22,'sawtooth',v*.4,48);break;
  case 'frost':tone(1320,.16,'sine',v*.4,720);tone(1760,.12,'triangle',v*.22,1180,.04);break;
  case 'sniper':tone(240,.26,'sawtooth',v*.35,1700);tone(1700,.09,'square',v*.18,900,.17);break;
  case 'combo':tone(660,.1,'triangle',v*.45,990);tone(990,.14,'triangle',v*.45,1320,.08);break;
  case 'bossko':tone(440,.24,'square',v*.35,110);tone(220,.5,'triangle',v*.42,52,.12);noise(.55,v*.55,900,.1);break;
  case 'build':tone(440,.08,'square',v*.32,660);tone(660,.1,'triangle',v*.32,880,.07);break;
  case 'upgrade':tone(520,.09,'triangle',v*.36,780);tone(780,.12,'triangle',v*.36,1040,.09);tone(1040,.16,'sine',v*.3,1310,.18);break;
  case 'skill':tone(330,.18,'sawtooth',v*.32,880);tone(880,.22,'triangle',v*.32,440,.12);noise(.18,v*.28,1800);break;
  case 'freezeSkill':tone(1480,.22,'sine',v*.36,520);tone(740,.3,'triangle',v*.24,330,.06);break;
  case 'healPulse':tone(660,.14,'sine',v*.26,880);tone(880,.16,'sine',v*.2,1100,.12);break;
  case 'stun':tone(190,.24,'square',v*.32,80);break;
  case 'summon':tone(180,.3,'sawtooth',v*.28,320);tone(320,.3,'triangle',v*.22,140,.1);break;
 }
}
function sfx(kind,volume=.2){synthTone(kind,volume)}
function setAudio(kind){if(kind==='sound'||kind==='master'){soundOn=!soundOn;try{localStorage.setItem('rune-sfx',soundOn?'on':'off')}catch{};if(soundOn){unlockAudio();fxSound('build',.2);synthTone('build',.16);if(musicTrack&&musicOn&&musicTrack.paused)musicTrack.play().catch(()=>{})}else{stopBossBgm();musicTrack?.pause()}}else{musicOn=!musicOn;try{localStorage.setItem('rune-bgm',musicOn?'on':'off')}catch{};if(musicOn)unlockAudio();else musicTrack?.pause()}audioIcons();syncBossBgm()}
// ── v40: 보스 전용 BGM — Web Audio 신스 베이스 루프 (보스가 살아 있는 동안에만, 부드럽게 페이드 인/아웃, 전체 음소거 시 즉시 정지) ──
const BOSS_BGM_STEP=.26,BOSS_BGM_VOL=.075,BOSS_BGM_PATTERN=[55,0,55,65.41,55,0,49,58.27],BOSS_BGM_LOOKAHEAD=.6;
let bossBgm={on:false,step:0,nextTime:0,timer:null,gain:null};
function bossBgmActive(){return !!(soundOn&&audioUnlocked&&audioCtx&&audioCtx.state==='running'&&!paused&&!userPaused&&active&&phase==='combat'&&enemies.some(e=>e.boss&&e.alive))}
function scheduleBossBgm(){if(!bossBgm.on||!audioCtx||!bossBgm.gain)return;const now=audioCtx.currentTime;if(bossBgm.nextTime<now-.1)bossBgm.nextTime=now+.05;
 while(bossBgm.nextTime<now+BOSS_BGM_LOOKAHEAD){const f=BOSS_BGM_PATTERN[bossBgm.step%BOSS_BGM_PATTERN.length],t0=bossBgm.nextTime;bossBgm.step++;
  try{if(f>0){const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sawtooth';o.frequency.setValueAtTime(f,t0);g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(.9,t0+.02);g.gain.exponentialRampToValueAtTime(.18,t0+BOSS_BGM_STEP*.9);g.gain.exponentialRampToValueAtTime(.0001,t0+BOSS_BGM_STEP*1.05);
   let node=g;try{const flt=audioCtx.createBiquadFilter?.();if(flt){flt.type='lowpass';flt.frequency.setValueAtTime(190,t0);flt.Q?.setValueAtTime?.(4,t0);g.connect(flt);node=flt}}catch{}
   o.connect(node);node.connect(bossBgm.gain);o.start(t0);o.stop(t0+BOSS_BGM_STEP*1.1)}}catch{}
  if(bossBgm.step%2===0){try{const o2=audioCtx.createOscillator(),g2=audioCtx.createGain();o2.type='sine';o2.frequency.setValueAtTime(f>0?f/2:41,t0);g2.gain.setValueAtTime(.0001,t0);g2.gain.exponentialRampToValueAtTime(.55,t0+.03);g2.gain.exponentialRampToValueAtTime(.0001,t0+BOSS_BGM_STEP*1.2);o2.connect(g2);g2.connect(bossBgm.gain);o2.start(t0);o2.stop(t0+BOSS_BGM_STEP*1.3)}catch{}}
  bossBgm.nextTime+=BOSS_BGM_STEP}}
function startBossBgm(){if(bossBgm.on||!audioCtx)return;try{const g=audioCtx.createGain();g.gain.setValueAtTime(.0001,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(BOSS_BGM_VOL,audioCtx.currentTime+.7);g.connect(audioCtx.destination);bossBgm.gain=g;bossBgm.on=true;bossBgm.step=0;bossBgm.nextTime=audioCtx.currentTime+.05;scheduleBossBgm();bossBgm.timer=setInterval(scheduleBossBgm,120)}catch{bossBgm.on=false}}
function stopBossBgm(){if(!bossBgm.on)return;const g=bossBgm.gain;bossBgm.on=false;if(bossBgm.timer){clearInterval(bossBgm.timer);bossBgm.timer=null}try{if(g&&audioCtx){g.gain.cancelScheduledValues?.(audioCtx.currentTime);g.gain.setValueAtTime(Math.max(.0001,g.gain.value||BOSS_BGM_VOL),audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+.55);setTimeout(()=>{try{g.disconnect?.()}catch{}},700)}}catch{}bossBgm.gain=null}
function syncBossBgm(){if(bossBgmActive()){if(!bossBgm.on)startBossBgm()}else if(bossBgm.on)stopBossBgm()}
// ── v40: Wake Lock (건설 오토·스킬 오토 중 하나라도 ON이면 화면 켜짐 유지) + 비운 시간 오토 고속 정산 ──
let wakeLock=null,wakeLockPending=false;
async function requestWakeLock(){try{if(!(autoBuild||autoSkill))return;if(typeof navigator==='undefined'||!navigator.wakeLock||wakeLock||wakeLockPending)return;if(typeof document!=='undefined'&&document.hidden)return;wakeLockPending=true;const s=await navigator.wakeLock.request('screen');wakeLockPending=false;if(!(autoBuild||autoSkill)){try{await s.release?.()}catch{}return}wakeLock=s;try{s.addEventListener?.('release',()=>{if(wakeLock===s)wakeLock=null})}catch{}}catch{wakeLockPending=false}}
function releaseWakeLock(){try{const s=wakeLock;wakeLock=null;if(s&&s.release){const r=s.release();if(r&&r.catch)r.catch(()=>{})}}catch{}}
function syncWakeLock(){if(autoBuild||autoSkill)requestWakeLock();else releaseWakeLock()}
let hiddenAt=0,hiddenCatchUp=false,catchupToastT=0,catchupPending=null,catchupToastText='';
function toastPaintCatch(){const el=$('catchupToast');if(!el)return;toastActive='catch';catchupToastT=3.4;el.hidden=false;el.textContent=catchupToastText;if(el.dataset)el.dataset.on='1';if(typeof el.animate==='function'){try{el.animate([{opacity:0,transform:'translate(-50%,10px) scale(.9)'},{opacity:1,transform:'translate(-50%,0) scale(1.03)',offset:.16},{opacity:1,transform:'translate(-50%,0) scale(1)',offset:.8},{opacity:0,transform:'translate(-50%,6px) scale(1)'}],{duration:3400,easing:'ease-out'})}catch{}}}
// v42: one toast at a time — a catch-up summary preempts an achievement toast (queued behind it)
function showCatchupToast(text){catchupToastText=text;if(toastActive==='catch'){toastPaintCatch();return}if(toastActive==='ach'){if(achToastT>0)achToastPending=achToastName;achToastT=0;const el=$('achToast');if(el){el.hidden=true;if(el.dataset)el.dataset.on='0'}toastActive=null}toastPaintCatch()}
function hideCatchupToast(){catchupToastT=0;catchupPending=null;const t=$('catchupToast');if(t){t.hidden=true;if(t.dataset)t.dataset.on='0'}if(toastActive==='catch')toastActive=null}
function tickCatchupToast(dt){if(catchupToastT<=0)return;catchupToastT=Math.max(0,catchupToastT-dt);if(catchupToastT===0){hideCatchupToast();flushToastNext()}}
function flushToastNext(){if(toastActive!==null)return;if(achToastPending!==null){achToastName=achToastPending;achToastPending=null;toastPaintAch();return}if(catchupPending!==null){catchupToastText=catchupPending;catchupPending=null;toastPaintCatch()}}
function autoAny(){return autoBuild||autoSkill}
function onVisibilityHidden(){if(hiddenAt)return;hiddenAt=Date.now();hiddenCatchUp=!!(autoAny()&&canPlay()&&(active||phase==='ready'&&(autoTimer>0||(wave===0&&autoBuild))));wakeLock=null}
function onVisibilityVisible(){const now=Date.now(),away=hiddenAt?Math.max(0,(now-hiddenAt)/1000):0,eligible=hiddenCatchUp;hiddenAt=0;hiddenCatchUp=false;if(autoAny())requestWakeLock();if(eligible&&autoAny()&&canPlay())return catchUpAuto(away);return 0}
// 비운 시간 오토 고속 정산 — 최소 3초, 최대 1800초(30분), 고정 dt=0.05 최대 36,000틱, 승리/패배 시 즉시 중단
function catchUpAuto(awaySec){if(!autoAny()||!canPlay())return 0;const sec=Math.min(CATCHUP_MAX_SEC,Math.max(0,Number(awaySec)||0));if(sec<CATCHUP_MIN_SEC)return 0;const g0=gold,s0=score;let sim=0;const steps=Math.floor(sec/CATCHUP_STEP+1e-6);for(let i=0;i<steps;i++){if(phase==='over'||!canPlay())break;tick(CATCHUP_STEP);sim+=CATCHUP_STEP}if(sim<=0)return 0;const dg=Math.round(gold-g0),ds=Math.round(score-s0),sign=n=>(n>=0?'+':'−')+fmt(Math.abs(n));showCatchupToast(`⏱️ 오토 정산: ${Math.round(sim)}초 진행 · ${sign(dg)}G · ${sign(ds)}점`);if(canPlay())saveRun();sync();return sim}
if(typeof window!=='undefined'){document.addEventListener('pointerdown',unlockAudio,{passive:true});document.addEventListener('keydown',unlockAudio);document.addEventListener('visibilitychange',()=>{if(document.hidden){musicTrack?.pause();onVisibilityHidden()}else{if(audioUnlocked&&soundOn&&musicOn)musicTrack?.play().catch(()=>{});onVisibilityVisible()}})}
if($('soundToggle'))$('soundToggle').onclick=()=>setAudio('sound');if($('musicToggle'))$('musicToggle').onclick=()=>setAudio('music');if($('mapMute'))$('mapMute').onclick=()=>setAudio('sound');audioIcons();
$('menuToggle').onclick=()=>{clearRetryCountdown();const p=$('menuPop'),open=!!p.hidden;setMenuOpen(open)};
if(typeof window!=='undefined'&&document.addEventListener)document.addEventListener('pointerdown',e=>{const p=$('menuPop');if(!p||p.hidden)return;const t=e.target;if(p.contains(t)||t===$('menuToggle')||$('menuToggle').contains?.(t))return;closeMenu()},{passive:true});

// v39: top padding for the taller epic gate — row 0 gate arches never clip at the top of the canvas (40px top pad, vertical pitch compressed so the castle keeps its spot).
let TOP_PAD=48,DY_PITCH=(544-48)/8.5,GRID_OX=52,GRID_OY=102;
const center=(c,r)=>({x:GRID_OX+c*DX,y:GRID_OY+r*DY_PITCH+(c%2)*DY_PITCH/2});
function seeded(c,r){return ((c*17389+r*11939+127)%973)/973}
// ── v24: random connected hex route per game (top row entry → bottom row castle).
// Challenge links (?s=&m=) use a fixed seed so every challenger gets the same board; normal starts/restarts use Math.random().
let challengeSeed=null;
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function pathRand(){return challengeSeed!==null?mulberry32(challengeSeed):Math.random}
// ── v42: 일일 챌린지 (친구 내기) — 같은 날짜 ⇒ 누구나 같은 단계·같은 길·같은 장식 ──
const DAILY_KEY='rune-bastion-daily-best',DAILY_DATE_RE=/^\d{4}-\d{2}-\d{2}$/;
function todayStr(d=new Date()){const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`}
function isValidDailyDate(s){if(typeof s!=='string'||!DAILY_DATE_RE.test(s))return false;const d=new Date(s+'T00:00:00');return !isNaN(d.getTime())&&todayStr(d)===s}
function dailySeedFor(dateStr){const s=String(dateStr);let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}h^=h>>>16;h=Math.imul(h,0x85ebca6b)>>>0;h^=h>>>13;h=Math.imul(h,0xc2b2ae35)>>>0;h^=h>>>16;return h>>>0}
function dailyMapFor(dateStr){return dailySeedFor(dateStr+'#map')%MAPS.length}
function loadDailyBestMap(){try{const o=JSON.parse(localStorage.getItem(DAILY_KEY)||'{}');if(o&&typeof o==='object'&&!Array.isArray(o)){const out={};for(const k of Object.keys(o))if(DAILY_DATE_RE.test(k)&&Number.isFinite(Number(o[k])))out[k]=Math.max(0,Math.floor(Number(o[k])));return out}}catch{}return {}}
let dailyBestMap=loadDailyBestMap(),dailyDate=null,dailySeed=null,urlChallengeSeed=null;
function dailyBestFor(date){return dailyBestMap[date]||0}
function recordDailyBest(date,sc){const v=Math.max(0,Math.floor(sc));if(v<=dailyBestFor(date))return false;dailyBestMap[date]=v;const keep=Object.keys(dailyBestMap).sort().slice(-30);const out={};for(const k of keep)out[k]=dailyBestMap[k];dailyBestMap=out;try{localStorage.setItem(DAILY_KEY,JSON.stringify(dailyBestMap))}catch{}return true}
function dailyRandFor(dateStr,salt){return mulberry32((dailySeedFor(dateStr+'#'+salt)^0x9e3779b9)>>>0)}
function enterDaily(dateStr){if(!isValidDailyDate(dateStr))return false;dailyDate=dateStr;dailySeed=dailySeedFor(dateStr);challengeSeed=dailySeed;reset(dailyMapFor(dateStr),{daily:true});return true}
// Pointy-top hex layout with odd columns shifted down half a row: 6 neighbours.
function hexNeighbors(c,r){const dirs=c%2===0?[[0,-1],[0,1],[-1,-1],[-1,0],[1,-1],[1,0]]:[[0,-1],[0,1],[-1,0],[-1,1],[1,0],[1,1]];const out=[];for(const [dc,dr] of dirs){const nc=c+dc,nr=r+dr;if(nc>=0&&nc<COLS&&nr>=0&&nr<ROWS)out.push([nc,nr])}return out}
// v30: axial hex distance on the odd-q offset grid (accepts tile objects or [c,r] pairs).
// q = column, r = row - (column - (column&1))/2 → cube distance = (|dq|+|dr|+|dq+dr|)/2.
function hexDist(a,b){const ac=Array.isArray(a)?a[0]:a.c,ar=Array.isArray(a)?a[1]:a.r,bc=Array.isArray(b)?b[0]:b.c,br=Array.isArray(b)?b[1]:b.r;const aq=ac,aR=ar-((ac-(ac&1))>>1),bq=bc,bR=br-((bc-(bc&1))>>1),dq=bq-aq,dr=bR-aR;return (Math.abs(dq)+Math.abs(dr)+Math.abs(dq+dr))/2}
function hexAdjacent(a,b){return hexDist(a,b)===1}
// v50: 3칸 이상 일직선 금지 — 인접 두 걸음의 축 방향이 같으면 세 타일이 수직/대각선 한 직선 위에 놓인다.
// axialQR: odd-q 오프셋 → axial (q, R). spanDelta: 두 타일 사이 axial 델타. straightTriple(a,b,c): a→b와 b→c가 같은 방향이면 true.
function axialQR(p){const c=Array.isArray(p)?p[0]:p.c,r=Array.isArray(p)?p[1]:p.r;return [c,r-((c-(c&1))>>1)]}
function spanDelta(a,b){const A=axialQR(a),B=axialQR(b);return [B[0]-A[0],B[1]-A[1]]}
function straightTriple(a,b,c){const d1=spanDelta(a,b),d2=spanDelta(b,c);return d1[0]===d2[0]&&d1[1]===d2[1]}
function routeMaxStraight(path){let best=path.length?1:0,run=1,prev=null;for(let i=1;i<path.length;i++){const d=spanDelta(path[i-1],path[i]);if(prev&&d[0]===prev[0]&&d[1]===prev[1])run++;else run=2;prev=d;if(run>best)best=run}return best}
// Randomised DFS for an induced self-avoiding route: no tile repeats and no path tile touches a non-consecutive path tile
// (so the road never crosses itself or clumps into a 2-cell blob). Bottom row is only entered as the final castle tile.
// v50: 3칸 이상 일직선 금지 — 두 걸음 연속 같은 방향(수직·대각선)으로 내려가지 않는다(최대 2칸 연속).
function generateRoute(holes,rand,minLen=14,maxLen=21,endKey=null,forceBand=0){
 const pass=(c,r)=>c>=0&&c<COLS&&r>=0&&r<ROWS&&!holes.has(key(c,r));
 const adj=new Map();for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){if(pass(c,r))adj.set(key(c,r),hexNeighbors(c,r).filter(p=>pass(p[0],p[1])))}
 const starts=[];for(let c=0;c<COLS;c++)if(pass(c,0)&&!(endKey&&key(c,0)===endKey))starts.push([c,0]);
 for(let i=starts.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[starts[i],starts[j]]=[starts[j],starts[i]]}
 let best=null;const VISIT_CAP=60000;
 for(let attempt=0;attempt<8&&!best;attempt++){
  const lowBand=forceBand?forceBand===1:rand()<.5; // v50: 판마다 길이 대역(짧게 14~16 / 길게 19~21)을 뽑아 길이가 골고루 나오게
  const tLo=lowBand?minLen:Math.max(minLen,maxLen-2), tHi=lowBand?Math.min(maxLen,minLen+2):maxLen;
  const target=tLo+Math.floor(rand()*(tHi-tLo+1));
  let visits=0;
  for(let i=starts.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[starts[i],starts[j]]=[starts[j],starts[i]]}
  const dfs=(path,used,prevSet)=>{
   if(best||visits++>VISIT_CAP)return;
   const cur=path[path.length-1],prev=path[path.length-2]||null,cands=[];
   for(const nb of adj.get(key(...cur))||[]){
    const kk=key(...nb);if(used.has(kk))continue;
    if(prev&&straightTriple(prev,cur,nb))continue; // v50: 3타일 일직선 금지
    let touch=false;for(const n2 of adj.get(kk)){if(prevSet.has(key(...n2))){touch=true;break}}
    if(touch)continue;
    const hitEnd=!!endKey&&key(...nb)===endKey,fin=!endKey&&nb[1]===ROWS-1;
    if(hitEnd||fin){if(path.length+1>=tLo&&path.length+1<=tHi)cands.push({nb,fin:true,w:(path.length+1===target?3:1.4)*rand()});continue}
    if(nb[1]===ROWS-1)continue; // bottom row is only entered as the final tile (or the endKey junction)
    if(path.length+1>=maxLen)continue;
    const short=path.length+3<target;
    const down=nb[1]>cur[1]?(short?0.8:1.1):nb[1]<cur[1]?(short?1.05:0.5):(short?1.1:0.9); // 목표까지 짧으면 우회·옆걸음, 채우면 아래로
    cands.push({nb,fin:false,w:down*(0.45+rand())});
   }
   cands.sort((a,b)=>b.w-a.w);
   for(const c of cands){
    if(c.fin){best=path.concat([c.nb]);return}
    const kk=key(...c.nb);used.add(kk);path.push(c.nb);const ps=new Set(prevSet);ps.add(key(...cur));
    dfs(path,used,ps);
    path.pop();used.delete(kk);if(best)return;
   }
  };
  for(const s of starts){dfs([s],new Set([key(...s)]),new Set());if(best)break}
 }
 if(!best){ // guaranteed fallback: state BFS (tile + last step direction) so the rescue route also never runs 3 tiles straight
  const starts2=starts.length?starts:[[0,0]];
  const parent=new Map(),q=[];for(const s of starts2){const sk=key(...s)+'|-';if(!parent.has(sk)){parent.set(sk,false);q.push({p:s,k:sk})}}
  let goal=null;
  for(let qi=0;qi<q.length&&!goal;qi++){const cur=q[qi],last=cur.k.slice(cur.k.indexOf('|')+1),p=cur.p;
   for(const nb of adj.get(key(...p))||[]){const d=spanDelta(p,nb),dk=d[0]+','+d[1];if(dk===last)continue;const nk=key(...nb)+'|'+dk;if(parent.has(nk))continue;
    if(nb[1]===ROWS-1){if(!endKey||key(...nb)===endKey){parent.set(nk,cur.k);goal=nk;break}continue} // bottom row is only the final tile
    parent.set(nk,cur.k);q.push({p:nb,k:nk})}}
  if(goal){const out=[];let k=goal;while(k){out.unshift(k.slice(0,k.indexOf('|')).split(',').map(Number));k=parent.get(k)}best=out}
 }
 return best||[[0,0],[0,ROWS-1]];
}
// v50: 단일 경로 후보 풀 — 보드마다 서로 다른 구불구불 경로 100가지를 미리 만들어 캐시하고 매 판 무작위로 고른다(매번 다른 길 · 도전 링크 고정 시드는 같은 길).
const ROUTE_POOL_CACHE=new Map();
function singleRoutePool(holes){
 const pk='single|'+COLS+'x'+ROWS+'|'+[...holes].sort().join(';');
 let pool=ROUTE_POOL_CACHE.get(pk);if(pool)return pool;
 pool=[];const seen=new Set();let seed=(0x9e3779b9^COLS^ROWS)>>>0;
 for(const h of [...holes].sort())for(let i=0;i<h.length;i++)seed=Math.imul(seed^h.charCodeAt(i),16777619)>>>0;
 const rnd=mulberry32(seed);
 // v50: 길이 대역(14~15 · 16~17 · 18~19)별로 서로 다른 경로를 고루 모아, 매 판 길이가 골고루 나오게 한다
 for(const [lo,hi] of [[14,15],[16,17],[18,19]]){
  let got=0;
  for(let tries=0;tries<420&&got<26;tries++){
   const r=generateRoute(holes,rnd,lo,hi);
   if(!r||r.length<lo||r.length>hi)continue;
   const k=r.map(p=>p[0]+','+p[1]).join('_');if(seen.has(k))continue;
   seen.add(k);pool.push(r.map(p=>[p[0],p[1]]));got++;
  }
 }
 ROUTE_POOL_CACHE.set(pk,pool);return pool;
}
function pickSingleRoute(holes,rand){const pool=singleRoutePool(holes);if(!pool||!pool.length)return generateRoute(holes,rand);return pool[Math.floor(rand()*pool.length)].map(p=>p.slice())}
// ── v50: 쌍관문 두 갈래 — 모든 단계에서 적 길은 3칸 이상 일직선으로 이어지지 않는다(최대 2칸 연속).
//  · 5·6단계(Y 합류): 두 관문에서 나온 두 팔이 맵 중간 합류 타일에서 만나 성채까지 구불구불한 공유 줄기로 내려간다(팔 사이 hexDist≥2).
//  · 7단계(분리 두 차선): 성채 타일에서만 만나는 두 차선이 안쪽 ↔ 바깥을 오가며 구불구불한 S자로 내려온다(수평 방향 전환 4회 이상, 외곽 열 편중 금지, 사이 hexDist≥2).
//  · 후보 목록은 보드마다 한 번만 계산해 캐시하고, 매 판 무작위로 골라 경로가 매번 달라진다.
const DUAL_CACHE=new Map();
function dualGraph(holes){
 const pass=(c,r)=>c>=0&&c<COLS&&r>=0&&r<ROWS&&!holes.has(key(c,r));
 const steps=(c,r)=>{const out=[];for(const nb of hexNeighbors(c,r)){const c2=nb[0],r2=nb[1];if(r2<r)continue;if(r2===r&&(c%2===1||r===0))continue;if(!pass(c2,r2))continue;out.push(nb)}return out};
 const induced=q=>{for(let i=0;i<q.length;i++)for(let k=i+2;k<q.length;k++)if(hexDist(q[i],q[k])<=1)return false;return true};
 return {pass,steps,induced};
}
function castleColumnCands(pass){const out=[],mid=(COLS-1)/2;for(let c=1;c<COLS-1;c++)if(pass(c,ROWS-1)&&Math.abs(c-mid)<=.5)out.push(c);return out}
// 5·6단계 Y 합류 후보: [왼팔 경로, 오른팔 경로] 목록(각 경로는 공유 줄기·성채 포함)
function enumYMergePlans(holes){
 const {pass,steps,induced}=dualGraph(holes),bottom=ROWS-1,plans=[],MAX_TRUNK=9;
 const spanOk=r=>{const cols=new Set();let hasL=false,hasR=false,bends=0,prev=0;for(let i=1;i<r.length;i++){const dc=r[i][0]-r[i-1][0],sg=Math.sign(dc);if(i>1&&sg!==prev)bends++;prev=sg;if(dc<0)hasL=true;else if(dc>0)hasR=true}for(let i=0;i<r.length-1;i++)cols.add(r[i][0]);return cols.size>=3&&bends>=2&&hasL&&hasR};
 for(const cc of castleColumnCands(pass)){
  const target=[cc,bottom],trunks=[];
  const tdfs=path=>{const cur=path[path.length-1];
   if(cur[0]===target[0]&&cur[1]===target[1]){if(path.length>=3&&path.length<=MAX_TRUNK)trunks.push(path.slice());return}
   if(path.length>=MAX_TRUNK)return;
   for(const nb of steps(cur[0],cur[1])){
    if(nb[1]===bottom&&!(nb[0]===target[0]&&nb[1]===target[1]))continue;
    if(path.length>=2&&straightTriple(path[path.length-2],cur,nb))continue;
    if(path.some(p=>p[0]===nb[0]&&p[1]===nb[1]))continue;
    let touch=false;for(let i=0;i<path.length-1;i++)if(hexDist(path[i],nb)<=1){touch=true;break}
    if(touch)continue;
    path.push(nb);tdfs(path);path.pop();
   }};
  for(let r=0;r<bottom;r++)for(let c=1;c<COLS-1;c++)if(pass(c,r))tdfs([[c,r]]);
  for(const tr of trunks){
   const j=tr[0],jc=j[0],rJ=j[1];if(jc<2||jc>COLS-3)continue; // 양쪽 팔이 각각 2열 이상 쓸 수 있게
   const trunkRest=tr.slice(1);
   const arms=side=>{
    const lo=side<0?0:jc+1,hi=side<0?jc-1:COLS-1,out=[],gates=[];
    for(let c=0;c<COLS;c++)if(pass(c,0)&&(side<0?c<jc:c>jc))gates.push([c,0]);
    if(!gates.length)return out;
    const go=(path,used,prevSet)=>{
     const cur=path[path.length-1];
     if(hexDist(cur,j)===1&&cur[0]!==jc){
      const prev=path[path.length-2];
      if(!(prev&&straightTriple(prev,cur,j))&&!straightTriple(cur,j,trunkRest[0])){
       const route=path.concat([j],trunkRest);
       if(route.length>=8&&route.length<=16&&induced(route)&&spanOk(route))out.push(route);
      }
     }
     for(const nb of steps(cur[0],cur[1])){
      if(nb[0]<lo||nb[0]>hi||nb[1]>rJ)continue;
      const kk=key(nb[0],nb[1]);if(used.has(kk))continue;
      if(path.length>=2&&straightTriple(path[path.length-2],cur,nb))continue;
      if(nb[0]===j[0]&&nb[1]===j[1])continue;
      let bad=false;for(const t of trunkRest)if(hexDist(t,nb)<=1){bad=true;break}
      if(bad)continue;
      for(const n2 of hexNeighbors(nb[0],nb[1]))if(prevSet.has(key(n2[0],n2[1]))){bad=true;break}
      if(bad)continue;
      if(path.length>=14)continue;
      used.add(kk);path.push(nb);const ps=new Set(prevSet);ps.add(key(cur[0],cur[1]));go(path,used,ps);path.pop();used.delete(kk);
     }
    };
    for(const g of gates)go([g],new Set([key(g[0],g[1])]),new Set());
    return out;
   };
   const AL=arms(-1),AR=arms(1);if(!AL.length||!AR.length)continue;
   for(const a of AL)for(const b of AR){
    let sep=99;const aa=a.slice(0,a.length-tr.length),bb=b.slice(0,b.length-tr.length);
    for(const p of aa)for(const q of bb)sep=Math.min(sep,hexDist(p,q));
    if(sep>=2)plans.push([a,b]);
   }
  }
 }
 return plans;
}
// ── v54: 7단계 완전 분리 S자 두 차선 — 성채 열(가운데 col 3~4) 금지 해제.
//  · 각 관문에서 출발하는 경로를 열 제한 없이 전장 전체에서 열거하고, 두 차선 본문(성채 제외) 사이 hexDist≥2 를 직접 쌍 검증(맞닿음·겹침 0 → 성채 타일에서만 만남 · 서로 다른 방향 진입).
//  · 차선 형태: 꺾임 4회↑ · 좌우 이동 각 2회↑ · 서로 다른 열 3개↑ · 열 폭 2↑(S자) · 3칸 일직선 금지 · induced.  쌍: 두 차선 합쳐 ≥6개 열(전장 전체 활용).
//  · 가운데 열(col===cc)을 실제로 밟는 'center' 쌍과 그 외 'other' 쌍으로 나눠 캐시 → 매 판 무작위(center 75% 우선 샘플링) + 직전 판 연속 중복 회피.
function enumWideLanes(holes){
 const {pass,steps,induced}=dualGraph(holes),bottom=ROWS-1,center=[],other=[];
 for(const cc of castleColumnCands(pass)){
  const castle=[cc,bottom],ck=key(cc,bottom);
  const ends=hexNeighbors(cc,bottom).filter(n=>pass(n[0],n[1])&&steps(n[0],n[1]).some(p=>p[0]===cc&&p[1]===bottom));
  const isEnd=(c,r)=>ends.some(e=>e[0]===c&&e[1]===r);
  const okShape=route=>{
   const body=route.slice(0,-1);let bends=0,L=0,R=0,prev=0,minC=COLS,maxC=-1;const colSet=new Set();
   for(let i=1;i<route.length;i++){const dc=route[i][0]-route[i-1][0],sg=Math.sign(dc);if(i>1&&sg!==prev)bends++;prev=sg;if(dc<0)L++;else if(dc>0)R++}
   for(const p of body){colSet.add(p[0]);if(p[0]<minC)minC=p[0];if(p[0]>maxC)maxC=p[0]}
   return bends>=4&&L>=2&&R>=2&&colSet.size>=3&&maxC-minC>=2;
  };
  const gates=[];for(let c=0;c<COLS;c++)if(pass(c,0)&&c!==cc)gates.push([c,0]);
  const lanes=[];
  const go=(gate,path,used,prevSet)=>{
   const cur=path[path.length-1];
   if(isEnd(cur[0],cur[1])&&path.length>=2){
    const prev=path[path.length-2];
    if(!(prev&&straightTriple(prev,cur,castle))){
     const route=path.concat([castle]);
     if(route.length>=8&&route.length<=16&&induced(route)&&okShape(route)){const body=route.slice(0,-1);lanes.push({gate:gate[0],route,body,cols:new Set(body.map(p=>p[0]))})}
    }
    return;
   }
   if(path.length>=15)return;
   for(const nb of steps(cur[0],cur[1])){
    const kk=key(nb[0],nb[1]);if(kk===ck||used.has(kk))continue;
    if(nb[1]===bottom&&!isEnd(nb[0],nb[1]))continue; // 맨 아래 줄은 성채 인접 끝 타일로만 들어간다
    if(path.length>=2&&straightTriple(path[path.length-2],cur,nb))continue;
    let bad=false;for(const n2 of hexNeighbors(nb[0],nb[1]))if(prevSet.has(key(n2[0],n2[1]))){bad=true;break}
    if(bad)continue;
    used.add(kk);path.push(nb);const ps=new Set(prevSet);ps.add(key(cur[0],cur[1]));go(gate,path,used,ps);path.pop();used.delete(kk);
   }
  };
  for(const g of gates)go(g,[g],new Set([key(g[0],g[1])]),new Set());
  const left=lanes.filter(l=>l.gate<cc),right=lanes.filter(l=>l.gate>cc);
  for(const a of left)for(const b of right){
   if(a.cols.size+b.cols.size<6)continue;
   let sepOk=true; // 두 차선 본문 완전 분리 — hexDist≥2 미달 시 즉시 탈출(성채 타일에서만 만난다)
   for(const p of a.body){for(const q of b.body){if(hexDist(p,q)<2){sepOk=false;break}}if(!sepOk)break}
   if(!sepOk)continue;
   const colHit=new Set(a.cols);for(const c of b.cols)colHit.add(c);
   if(colHit.size<6)continue; // 전장 전체 활용: 두 차선 합쳐 최소 6개 열
   const onCenter=a.cols.has(cc)||b.cols.has(cc);
   const id=a.route.map(p=>p.join(',')).join('_')+'|'+b.route.map(p=>p.join(',')).join('_');
   (onCenter?center:other).push({id,L:a.route,R:b.route});
  }
 }
 return {center,other};
}
let lastDualPick=-1,lastWidePick='';
function generateDualRoutes(holes,rand){
 const cacheKey=COLS+'x'+ROWS+'|'+[...holes].sort().join(';');
 let cache=DUAL_CACHE.get(cacheKey);
 if(!cache){cache=COLS>=8?{wide:true,...enumWideLanes(holes)}:{wide:false,plans:enumYMergePlans(holes)};DUAL_CACHE.set(cacheKey,cache)}
 if(cache.wide&&(cache.center.length||cache.other.length)){
  // v54: 가운데 열(cc)을 밟는 center 쌍을 75% 우선 샘플링(나머지 other) — 매 판 무작위 · 직전 판과 같은 조합은 연속으로 나오지 않게
  const pool=cache.center.length&&(rand()<.75||!cache.other.length)?cache.center:cache.other;
  let i=Math.floor(rand()*pool.length);
  if(challengeSeed===null&&pool.length>1&&pool[i].id===lastWidePick)i=(i+1)%pool.length;
  lastWidePick=pool[i].id;
  const P=pool[i];
  return [P.L.map(p=>p.slice()),P.R.map(p=>p.slice())];
 }
 if(!cache.wide&&cache.plans.length){
  const n=cache.plans.length;let i=Math.floor(rand()*n);
  if(challengeSeed===null&&n>1&&i===lastDualPick)i=(i+1)%n; // 같은 판이 연달아 나오지 않게
  lastDualPick=i;const [a,b]=cache.plans[i];
  return a[0][0]<=b[0][0]?[a.map(p=>p.slice()),b.map(p=>p.slice())]:[b.map(p=>p.slice()),a.map(p=>p.slice())];
 }
 const routeA=generateRoute(holes,rand,12,17);return [routeA,routeA.map(p=>p.slice())];
}
function placeRandomDecor(rand){
 const cands=tiles.filter(t=>!t.road),LATE=mapIndex>=4;
 for(let i=cands.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[cands[i],cands[j]]=[cands[j],cands[i]]}
 let trees=0,rocks=0,deco=0;const MAX_DECO=Math.max(2,(cands.length>=40?11:Math.max(4,Math.floor(cands.length*.22)))-(LATE?4:0));
 const freeN=()=>tiles.filter(t=>!t.road&&!t.deco&&!t.castle&&!t.entry).length;
 const castleT0=tiles.find(t=>t.castle);
 for(const t of cands){
  if(deco>=MAX_DECO||freeN()<=16)break;
  if(LATE&&castleT0&&hexDist(t,castleT0)<=2)continue; // v46: 성채 바로 앞 최소 2~3칸 빈 타일 보장
  const edge=t.c===0||t.c===COLS-1||t.r===0||t.r===ROWS-1,r=rand();
  if(edge){if(r<.5){t.deco='trees';trees++;deco++}else if(r<.68){t.deco='rock';rocks++;deco++}}
  else if(r<.07){t.deco='trees';trees++;deco++}else if(r<.11){t.deco='rock';rocks++;deco++}
 }
 // v46: 5·6·7단계는 앞쪽(상단·중상단 r < ceil(ROWS*0.55)) 길 인접 명당에 나무·바위를 우선 배치 — 단 성채 바로 앞(hexDist ≤ 2)은 최소 2~3칸 빈 타일 보장
 const castleTile=tiles.find(t=>t.castle),limitR=Math.ceil(ROWS*.55);
 const isProtected=t=>castleTile&&hexDist(t,castleTile)<=2;
 const roadAdj=t=>tiles.some(p=>p.road&&hexDist(p,t)<=1);
 if(LATE){
  const frontCands=cands.filter(t=>!t.deco&&t.r<limitR&&!isProtected(t)&&roadAdj(t)).sort((a,b)=>(a.r-b.r)||(rand()-.5));
  let added=0;const maxAdd=mapIndex>=6?5:4;
  for(const t of frontCands){if(added>=maxAdd||freeN()<=15)break;t.deco=rand()<.55?'trees':'rock';added++;if(t.deco==='trees')trees++;else rocks++}
 }
 const free=()=>cands.filter(t=>!t.deco);
 if(!trees){const f=free();if(f.length){f[Math.floor(rand()*f.length)].deco='trees';deco++;trees++}}
 if(!rocks){const f=free();if(f.length){f[Math.floor(rand()*f.length)].deco='rock';deco++}}
 // v40: interactive objects — 1 treasure chest on every stage · v48: 해골 무덤은 5단계(mapIndex>=4)부터만 등장
 {const f=free();if(f.length)f[Math.floor(rand()*f.length)].deco='chest'}
 if(stage5Unlocked()){const tombN=1+Math.floor(rand()*2);for(let i=0;i<tombN;i++){const f=free();if(!f.length)break;let pick=null;
  // v46: 5·6·7단계 해골 무덤도 앞쪽(상단·중상단) 길 인접 타일 우선 (성채 바로 앞은 제외)
  if(LATE){const up=f.filter(t=>t.r<limitR&&!isProtected(t)&&roadAdj(t));if(up.length)pick=up[Math.floor(rand()*up.length)]}
  if(!pick)pick=f[Math.floor(rand()*f.length)];pick.deco='tomb'}}
 // v47: 🔮 저주 토템 — 5~7단계, 앞쪽/중상단 길 인접 타일 우선(성채 바로 앞 hexDist≤2 · 경로 제외)
 if(mapIndex>=TOTEM_FROM_STAGE){const totemN=mapIndex>=5?2:1;const nearFree=t=>{const n=0;return tiles.filter(q=>q!==t&&!q.road&&!q.deco&&!q.castle&&!q.entry&&Math.hypot(q.x-t.x,q.y-t.y)<=TOTEM_CURSE_RANGE).length};for(let i=0;i<totemN;i++){const f=free();if(!f.length||freeN()<=15)break;let pick=null;
  // v47: 저주 범위(124px) 안에 건설 가능 타일이 2개 이상 있어야 실제로 위협이 된다
  const up=f.filter(t=>t.r<limitR&&!isProtected(t)&&roadAdj(t)&&nearFree(t)>=2);if(up.length)pick=up[Math.floor(rand()*up.length)];
  if(!pick){const mid=f.filter(t=>!isProtected(t)&&nearFree(t)>=2);const pool=mid.length?mid:f.filter(t=>!isProtected(t));const pool2=pool.length?pool:f;pick=pool2[Math.floor(rand()*pool2.length)]}
  if(pick)pick.deco='totem'}}
}
function setupMap(){
 applyGrid(mapIndex);
 const m=MAPS[mapIndex],rand=pathRand(),holes=new Set(m.holes.map(p=>key(...p)));
 // v38: stages 5·6 (mapIndex >= DUAL_GATE_FROM) get two gates and two routes that merge at the castle
 const dual=mapIndex>=DUAL_GATE_FROM,routes=dual?generateDualRoutes(holes,rand):[pickSingleRoute(holes,rand)];
 const routeSet=new Set();for(const route of routes)for(const p of route)routeSet.add(key(...p));
 const castleKey=key(...routes[0][routes[0].length-1]),entrySet=new Set(routes.map(r=>key(...r[0])));
 $('app').dataset.biome=m.biome;tiles=[];tilesByKey.clear();for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
  if(holes.has(key(c,r)))continue;const {x,y}=center(c,r),k=key(c,r);
  const t={c,r,x,y,k,road:routeSet.has(k),castle:k===castleKey,entry:entrySet.has(k),deco:'',variant:(c*3+r*7)%4};
  tiles.push(t);tilesByKey.set(k,t)
 }
 placeRandomDecor(rand);tiles.sort((a,b)=>a.y-b.y);paths=routes.map(r=>r.map(p=>find(...p)));path=paths[0];$('region').textContent=`0${mapIndex+1} · ${m.name}`;if($('region').dataset)$('region').dataset.endless='0';
}
// ── v51: 누수(적이 성채에 도달) 기록·요약 · 전투 배너 일괄 정리 ──
const LEAK_NAMES={grunt:{n:'보병',i:'🪖'},runner:{n:'돌격병',i:'🏃'},tank:{n:'중갑병',i:'🛡️'},shield:{n:'방패병',i:'🛡'},healer:{n:'치유사',i:'✚'},knight:{n:'암흑 기사',i:'⚔️'},goblin:{n:'황금 고블린',i:'💰'},boss:{n:'보스',i:'👑'}};
const TOWER_SHORT={arrow:'궁수',cannon:'화염포탑',frost:'서리탑',sniper:'저격탑'};
let leakLog=[],leakByKind={};
function leakKeyOf(e){return e.boss?`boss-${bossVariantOf(e)}`:e.kind}
function leakInfoOf(e){if(e.boss){const vi=bossVariantOf(e);return {n:BOSS_NAMES[vi]||'보스',i:vi===3?'☠':'👑'}}const q=LEAK_NAMES[e.kind]||{n:e.kind,i:'⚠'};return {n:q.n,i:q.i}}
function leakCastle(e,dmg){if(!(dmg>0))return null;const key=leakKeyOf(e),info=leakInfoOf(e);const cur=leakByKind[key]||(leakByKind[key]={name:info.n,icon:info.i,dmg:0,count:0});cur.dmg+=dmg;cur.count++;leakLog.push({key,kind:e.kind,name:info.n,icon:info.i,dmg});if(leakLog.length>60)leakLog.shift();say(`💥 ${info.i} ${info.n} 통과! -${dmg} HP (성채 ${Math.max(0,hp)}/${castleMaxHP()})`,2.6,true);return cur}
function worstLeak(){let best=null;for(const k of Object.keys(leakByKind)){const v=leakByKind[k];if(!best||v.dmg>best.dmg)best=v}return best}
function leakSummaryText(){const total=leakLog.reduce((a,l)=>a+l.dmg,0);if(!total)return '';const w=worstLeak();return `가장 큰 피해: ${w.icon} ${w.name} -${w.dmg} HP · 누수 ${leakLog.length}회 · 총 -${total} HP`}
function hideCastleWarn(){castleWarnT=0;const el=$('castleWarn');if(el){el.hidden=true;if(el.dataset)el.dataset.on='0'}}
function showCastleWarn(dmg){hideComboBanner();hideGoblinBanner();hideDisasterBanner();hideBossWarn();/* v58: 배너 한 번에 하나만(성채 경고 최우선) */castleWarnT=CASTLE_WARN_TIME;const el=$('castleWarn');if(!el)return;el.hidden=false;el.textContent=`🚨 성채 피해! -${dmg} HP`;if(el.dataset){el.dataset.on='1';el.dataset.seq=String((Number(el.dataset.seq)||0)+1)}if(typeof el.animate==='function'){try{el.animate([{opacity:0,transform:'translate(-50%,-50%) scale(.72)'},{opacity:1,transform:'translate(-50%,-50%) scale(1.12)',offset:.14},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.26},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.82},{opacity:0,transform:'translate(-50%,-50%) scale(1.04)'}],{duration:CASTLE_WARN_TIME*1000,easing:'ease-out'})}catch{}}}
function hideHeroToast(){heroToastT=0;const el=$('heroToast');if(el)el.hidden=true}
// v53 #1: 단계 전환·재시작 시 이전 판의 토스트·배너·플로팅·투사체·이벤트를 완전히 비운다
function clearTransientState(){clearToasts();achToastPending=null;catchupPending=null;achToastT=0;catchupToastT=0;toastActive=null;for(const id of ['achToast','catchupToast']){const el=$(id);if(el){el.hidden=true;el.textContent='';if(el.dataset)el.dataset.on='0'}}hideBossWarn();hideCastleWarn();hideHeroCutin();hideDisasterBanner();hideGoblinBanner();hideComboBanner();hideHeroToast();bossKillFx=null;fx.length=0;shots.length=0;enemies.length=0;towers.length=0;santaEvent=null;rudolphEvent=null;dragonEvent=null;screenShake.t=0;screenShake.amp=0;noticePunchT=0;const np=$('notice');if(np&&np.dataset){np.dataset.punch='';np.dataset.hot='';np.dataset.warn='0'}}
function clearCombatBanners(){bossWarnT=0;hideBossWarn();castleWarnT=0;hideCastleWarn();hideHeroToast();hideDisasterBanner();goblinBannerT=0;hideGoblinBanner();hideComboBanner();hideHeroCutin();clearToasts();disasterScreen=null;disasterPending=null;notice='';noticeTimer=0;noticeImportant=false;noticeRoutinePending=null;noticePunchT=0;const el=$('notice');if(el){el.textContent='';if(el.dataset){el.dataset.hot='';el.dataset.punch='';el.dataset.warn='0'}}}
function reset(index=mapIndex,opts={}){clearTransientState();mapIndex=((index%MAPS.length)+MAPS.length)%MAPS.length;if(opts.daily){}else{if(dailyDate&&challengeSeed===dailySeed)challengeSeed=urlChallengeSeed;dailyDate=null;dailySeed=null}if(!opts.keepSave&&!opts.init)clearRun();setupMap();resultKind=null;endless=false;waveBonus=0;waveHit=false;autoTimer=0;autoTick=0;autoIdle=0;autoReadyT=0;autoStartBlocked=!(opts.retry&&autoAny());userPaused=false;pauseUi();speed=1;cardPick=false;buildNudgeT=0;sinkholeWave=-9;sinkholeUnlockWave=0;clearNextStageCountdown();clearRetryCountdown();closeMenu();leakLog=[];leakByKind={};celebrationSeed=0;lastTotalGain=0;towers=[];enemies=[];shots=[];fx=[];castleLevel=opts.keepCastleLevel?Math.max(1,Math.min(maxLevelFor(),castleLevel||1)):1;autoBuiltThisWave=0;autoUpgradedThisWave=0;autoWaveKey=-1;celebrationT=0;heroLv={rudolph:1,santa:1,dragon:1};tombTimer=0;disasterMax=0;disasterCount=0;disasterTimer=0;disasterPending=null;disasterSeq=0;sinkholeWave=-9;sinkholeUnlockWave=0;disasterBannerT=0;disasterScreen=null;hideDisasterBanner();goblinBannerT=0;hideGoblinBanner();selectedCastle=false;selectedDeco=null;santaEvent=null;rudolphEvent=null;dragonEvent=null;sellConfirm=0;heroCd={burst:0,freeze:0,rudolph:0,santa:0,dragon:0};lastHeroSkill=null;heroComboTimer=0;combo=0;comboTimer=0;comboPopSeq=0;shatterTextCd=0;comboTier=0;comboBannerSeq=0;hideComboBanner();skillUses={burst:0,freeze:0,rudolph:0,santa:0,dragon:0};hp=castleMaxHP();gold=180+150*mapIndex+stageGoldExtra();wave=0;completed=0;kills=0;score=0;phase='ready';active=false;selectedType='arrow';selectedTower=null;selectedTile=null;spawnQueue=[];spawnDelay=0;skills={burst:1,freeze:1,santa:christmasEnabled?1:0,rudolph:christmasEnabled?1:0,dragon:1};elapsed=0;paused=false;freezeTimer=0;noticeTimer=0;noticeImportant=false;noticeRoutinePending=null;notice='빈 타일을 눌러 건설';screenShake.t=0;screenShake.amp=0;castleHitT=0;castleFlashT=0;bossKillFx=null;comboBonusGold=0;gateSpawn=0;bossWarnT=0;hideBossWarn();abyssEnterT=0;abyssFlashT=0;clearToasts();hideHeroCutin();heroCutinSeen={};hideDisasterBanner();hideGoblinBanner();hideComboBanner();comboBannerT=0;{const rleak=$('resultLeak');if(rleak){rleak.hidden=true;rleak.textContent=''}}const sc=$('combatScroll');if(sc)sc.scrollLeft=0;$('result').style.display='none';$('stagePicker').style.display='none';$('helpOverlay').style.display='none';if($('historyOverlay'))$('historyOverlay').style.display='none';if($('heroOverlay'))$('heroOverlay').style.display='none';if($('changelogOverlay'))$('changelogOverlay').style.display='none';syncWakeLock();sync();if(opts.announceStage)say(`새 단계 시작 · 기본 골드 ${gold}G · 성채 Lv.${castleLevel}`,3,true);if(dailyDate&&opts.daily)say(`📅 일일 챌린지 ${dailyDate} · 모두 같은 맵!`,3,true);else if(mapIndex>=DUAL_GATE_FROM){if(!lv5NoticeShown){lv5NoticeShown=true;say(LV5_UNLOCK_TEXT,3.5,true)}}}
// v40: 스킬/영웅 발동 시 #notice 임팩트 펀치 — 17px 볼드 금/시안 글로우로 팡! 커졌다 복귀 (.statusline 한 줄 안에서만, 레이아웃 0px)
// ── v47: 알림 가독성 — 중요 알림(영웅·천재지변·보스·타워 파괴·고블린·보물 등)은 최소 3.2초 보호(hold)되고
// 그동안 루틴 안내가 덮어쓰지 못하고 대기했다가 이어서 표시된다. 수동 사용자 오류(force)는 즉시 표시.
// 중요→중요는 최신 이벤트로 바로 교체(연속 스킬 콜아웃이 밀리지 않음).
const NOTICE_MIN_IMPORTANT=3.2,NOTICE_MIN_ROUTINE=1.5,NOTICE_MIN_USER=1.8;
let noticePunchKind='',noticePunchT=0,noticeImportant=false,noticeRoutinePending=null;
function punchNotice(kind='gold'){const el=$('notice');if(!el||!el.dataset)return;const k=kind==='cyan'?'cyan':'gold';el.dataset.punch=k;noticePunchKind=k;noticePunchT=.62;if(typeof el.animate==='function'){try{el.animate([{transform:'translateY(-50%) scale(.88)'},{transform:'translateY(-50%) scale(1.16)',offset:.28},{transform:'translateY(-50%) scale(1)',offset:.7}],{duration:520,easing:'cubic-bezier(.2,1.4,.4,1)'})}catch{}}}
function tickNoticePunch(dt){if(noticePunchT<=0)return;noticePunchT=Math.max(0,noticePunchT-dt);if(noticePunchT===0){const el=$('notice');if(el&&el.dataset&&el.dataset.punch===noticePunchKind)el.dataset.punch=''}}
function noticeKind(s){const t=String(s||'');if(/저주 토템 →|통과!|해골 무덤에서|타워가 파괴|강등|냉기 폭풍|해골 소환|선글라스 빔|암흑 낙뢰|타워 강타|광폭화|싱크홀!|싱크홀 3s|황금 고블린 출현|황금 고블린 도주|적이 몰려옵니다|출현!|강림!/.test(t))return'enemy';if(/출격|발동|멈춥니다|강화|건설|수확|발견|토템 파괴|봉인|보강 완료|COMBO|방어 성공|성공 ·|Lv\.|판매|수리 완료|제거 완료|오토 ON|전투 재개/.test(t))return'ally';return''}
function noticePaint(s,hot,punch){const el=$('notice');if(!el)return;el.textContent=s;/* v59: 상태창 한 줄 고정 — 길이에 따라 폰트 축소, 적군/아군 색상 구분 */if(el.dataset)el.dataset.kind=noticeKind(s);if(el.style){const n=[...String(s||'')].length;el.style.fontSize=(n<=20?15:n<=24?13.5:n<=30?11.5:n<=36?10.5:n<=44?9.5:9)+'px'}/* v58: 토스트 별도 박스 취소 — 모든 안내는 하단 상태창 한 곳에만 한 번 표시(중복 금지) */{const tt=$('noticeToast');if(tt){tt.hidden=true;tt.textContent=''}}if(el.dataset){el.dataset.hot=hot?'1':'';if(punch||hot)punchNotice(punch||'gold');else el.dataset.punch=''}}
function applyNotice(s,sec=2.4,hot=false,punch=null,important=false,minHold){notice=s;const dur=Math.max(Number(sec)||0,minHold!==undefined?minHold:(important?NOTICE_MIN_IMPORTANT:NOTICE_MIN_ROUTINE));noticeTimer=dur;noticeImportant=!!important;noticeRoutinePending=null;noticePaint(s,hot,punch)}
function say(s,sec=2.4,hot=false,punch=null,force=false){const important=!!(hot||punch||force);if(!important&&noticeTimer>0&&noticeImportant){noticeRoutinePending={s,sec,hot,punch};return}applyNotice(s,sec,hot,punch,important)}
// 수동 오류(골드 부족 등)는 즉시 표시하되 1.8초만 보호(중요 이벤트 3.2초보다 짧아 UI 반응성 유지)
function sayUser(s,sec=1.8){applyNotice(s,sec,false,null,true,Math.max(NOTICE_MIN_USER,Number(sec)||0))}
function defaultNoticeText(){return selectedCastle?'성채 강화':selectedDeco?'제거 또는 해제':selectedTile?'타워 선택':selectedTower?'타워 강화':active?'전투 중':wave===0?'빈 타일을 눌러 건설':'전투 준비'}/* v58: 하단 안내 짧게 */
function tickNoticeExpire(){if(noticeRoutinePending){const r=noticeRoutinePending;noticeRoutinePending=null;applyNotice(r.s,r.sec,r.hot,r.punch,false);return}noticeImportant=false;const el=$('notice');if(el&&el.dataset){el.dataset.hot='';el.dataset.punch='';el.dataset.kind=''}notice=defaultNoticeText()}
// v47: 5~7단계(mapIndex>=4) 타워 강화비 +20% (5G 반올림) — UI 가격·실제 차감 동일
function upgradeCostAt(type,level){const raw=TYPES[type].cost*(.75+.35*level);return mapIndex>=STAGE_COST_FROM?roundCost5(raw*STAGE_COST_MULT):Math.floor(raw)}
function costToUpgrade(t){return upgradeCostAt(t.type,t.level)}
function towerDamage(t){const l=t.level-1;return TYPES[t.type].damage*(1+.67*Math.min(l,2)+2.3*Math.max(0,l-2))}
// v39: smooth real-pixel range radius — base px × 1.17^(level-1), capped at RANGE_MAX_PX (Lv.5 never covers half the map: W/2=212)
function towerRange(t){return Math.min(RANGE_MAX_PX,Math.round(TYPES[t.type].range*Math.pow(1+RANGE_STEP,t.level-1)))}
function towerRangeNext(t){return Math.min(RANGE_MAX_PX,Math.round(TYPES[t.type].range*Math.pow(1+RANGE_STEP,t.level)))}
// v39: same-type build cost rises +10% → +11% → +12% … per already-built tower (5G rounded, 4× base cap); selling lowers it again.
// v47: 5~7단계 건설비 +20% (5G 반올림) — 같은 타입 누적 인상 위에 적용
function towerBuildCost(type){const n=towers.filter(t=>t.type===type).length,base=TYPES[type].cost;let mult=1;for(let i=1;i<=n;i++)mult*=1+(BUILD_COST_STEP+i)/100;const raw=Math.min(base*BUILD_COST_CAP,base*mult);return mapIndex>=STAGE_COST_FROM?roundCost5(raw*STAGE_COST_MULT):Math.round(raw/COST_ROUND)*COST_ROUND}
function towerReloadMax(t){const l=t.level-1;return TYPES[t.type].rate/(1+.16*Math.min(l,2)+.45*Math.max(0,l-2))}
// Gold gauge for build/upgrade buttons: 0..1 ratio of owned gold to the cost.
const goldFill=(have,cost)=>cost>0?Math.min(1,Math.max(0,have/cost)):1;
function setUpgradeGauge(maxed,cost){const b=$('upgradeBtn');if(!b)return;const fill=maxed?1:goldFill(gold,cost),ok=maxed||gold>=cost;b.dataset.affordable=String(ok);b.dataset.max=String(maxed);b.dataset.fill=fill.toFixed(3);b.style.setProperty?.('--fill',fill.toFixed(3));}
const DECO_COST={trees:25,rock:35,chest:CHEST_COST,tomb:TOMB_COST,totem:TOTEM_COST};
// v47: 5~7단계 장애물 제거 ×1.5 (5G 반올림: 나무 40 · 바위 55 · 무덤 70 · 토템 75 · 상자 0)
const decoCost=t=>{const base=DECO_COST[t?.deco]??30;return mapIndex>=STAGE_COST_FROM?roundCost5(base*STAGE_OBSTACLE_MULT):base};
function towerInvested(t){if(t.invested>0)return t.invested;let total=towerBuildCostAt(t.type);for(let l=1;l<t.level;l++)total+=upgradeCostAt(t.type,l);return total}
function towerBuildCostAt(type){const base=TYPES[type].cost;return mapIndex>=STAGE_COST_FROM?roundCost5(base*STAGE_COST_MULT):base}
function towerSellValue(t){return Math.floor(towerInvested(t)*.7)}
const canPlay=()=>phase==='ready'||phase==='combat';
const waveDisplay=()=>endless?(active||phase==='combat'?`${wave}/∞`:`${wave+1}/∞`):`${wave}/${waveMax()}`;
// v24: one shared countdown value so the red badge and the status line never disagree by a second.
const autoCountdownSec=()=>Math.max(0,Math.ceil(autoTimer));
const countdownNotice=()=>`다음 공격까지 ${autoCountdownSec()}초 후`;
// v34: no-tower warning — wave running or countdown ticking while towers.length === 0
const TOWER_WARN_TEXT='⚠️ 타워를 아직 짓지 않았어요!';
const towerWarnActive=()=>towers.length===0&&((active&&phase==='combat')||(!active&&phase==='ready'&&autoTimer>0));
// v30: map-best badges on the result screen + stage picker (per-map best + 5-stage total best).
// v49: 좌상단 맵 칩 — 무한 방어 진입 시 '∞ · 무한 방어'
function regionChipText(){return endless?'∞ · 무한 방어':`0${mapIndex+1} · ${MAPS[mapIndex].name}`}
function syncRegionChip(){const el=$('region');if(!el)return;const tx=regionChipText();if(el.textContent!==tx)el.textContent=tx;if(el.dataset)el.dataset.endless=endless?'1':'0'}
// v49: 합산 총점 조건부 — 1개만 클리어 시 숨김 · 2~6개 누적 합산 총점 (N/7) · 7/7 7단계 합산 총점
function totalBestLabel(){
 const done=bestByMap.filter(b=>b>0).length,total=totalBestScore();
 if(done<=1)return null;
 return done>=MAPS.length?`🏆 ${MAPS.length}단계 합산 총점 ${fmt(total)}점`:`🏆 누적 합산 총점 (${done}/${MAPS.length}) ${fmt(total)}점`;
}
function renderBestUi(){
 const total=totalBestScore(),mine=bestByMap[mapIndex]||0,done=bestByMap.filter(b=>b>0).length;
 const rm=$('resultMapBest');if(rm)rm.textContent=dailyDate?`오늘의 챌린지 최고 ${fmt(dailyBestFor(dailyDate))}점`:`맵 최고점 ${fmt(mine)}점`;
 const rt=$('resultTotalBest');if(rt){const label=totalBestLabel();rt.hidden=!label;rt.textContent=label||''}
 const rd=$('resultTotalDelta');if(rd){const show=lastTotalGain>0&&done>1;rd.hidden=!show;rd.textContent=show?`이번 판에서 +${fmt(lastTotalGain)}점`:''}
 const st=$('stageTotalBest');if(st)st.textContent=`🏆 ${MAPS.length}단계 합산 총점 ${fmt(total)}점`;
 for(let i=0;i<MAPS.length;i++){const el=$('stageBest'+i);if(!el)continue;const b=bestByMap[i]||0;el.textContent=b>0?`최고 ${fmt(b)}점`:'기록 없음';el.dataset.empty=b>0?'0':'1'}
 const sdb=$('stageDailyBest');if(sdb){const b=dailyBestFor(todayStr());sdb.textContent=b>0?`오늘 최고 ${fmt(b)}점`:'기록 없음';sdb.dataset.empty=b>0?'0':'1'}
}
// v40: 건설 오토 / 스킬 오토 분리 토글 — 기본 OFF, localStorage 저장 없음, Wake Lock 연동
function setAutoMode(kind,on){const both=on===undefined,val=both?!!kind:!!on;if(both){autoBuild=val;autoSkill=val}else if(kind==='build')autoBuild=val;else autoSkill=val;autoTick=autoAny()?AUTO_INTERVAL:0;autoIdle=0;autoReadyT=0;say(both?(val?'🤖 오토 ON · 건설·강화·스킬':'🤖 오토 OFF'):kind==='build'?(autoBuild?'🛠️ 건설 오토 ON · 건설·타워·성채 강화':'🛠️ 건설 오토 OFF'):(autoSkill?'✨ 스킬 오토 ON · 똑똑하게 아껴 쓰기':'✨ 스킬 오토 OFF'),1.8,autoAny(),null,true);syncWakeLock();if(autoAny()&&!paused&&canPlay()){autoPlayTick();autoTick=AUTO_INTERVAL}sync()}
function toggleAutoBuild(){setAutoMode('build',!autoBuild)}
function toggleAutoSkill(){setAutoMode('skill',!autoSkill)}
function sync(){
 syncBossBgm();
 $('hp').textContent=`${hp}/${castleMaxHP()}`;$('castleLevel').textContent=`Lv.${castleLevel}`;$('castleSelect').setAttribute?.('aria-pressed',String(selectedCastle));
 $('gold').textContent=fmt(gold);$('wave').textContent=waveDisplay();$('score').textContent=fmt(score);$('speedValue').textContent=`${speed}×`;
 const gemUn=stage5Unlocked();const gChip=$('gemChip');if(gChip){gChip.hidden=false;if(gChip.dataset)gChip.dataset.locked=gemUn?'0':'1'}const gBox=$('gemBox');if(gBox){gBox.hidden=false;if(gBox.dataset)gBox.dataset.locked=gemUn?'0':'1'}/* v58: 보석 칸 고정 폭 상시 표시 — 5단계 해금 시 HUD 밀림 없음 */const hRight=$('hudRight');if(hRight&&hRight.dataset)hRight.dataset.gems=gemUn?'1':'0';const gemEl=$('gems');if(gemEl)gemEl.textContent=fmt(gems);const rHero=$('resultHeroUpgrade');if(rHero){if(gemUn){const ready=heroGemAffordable();rHero.textContent=`⭐ 영웅 강화 (💎 ${fmt(gems)})`;if(rHero.dataset){rHero.dataset.ready=ready?'1':'0';rHero.dataset.locked='0'}rHero.title=ready?`보석으로 영웅을 강화할 수 있습니다 (💎 ${gems})`:'스테이지 종료 후 영웅을 강화할 수 있어요'}else{rHero.textContent='🔒 영웅 강화 (5단계 해금)';if(rHero.dataset){rHero.dataset.ready='0';rHero.dataset.locked='1'}rHero.title=HERO_GEM_LOCK_TEXT}}const bst=$('bossSlowToggle');if(bst){bst.setAttribute?.('aria-pressed',String(bossAutoSlow1x));if(bst.dataset)bst.dataset.on=bossAutoSlow1x?'1':'0';const bic=bst.querySelector?.('.menu-ico');if(bic)bic.textContent=bossAutoSlow1x?'🐌':'🐢'}const hb=$('heroUpgradeBtn');if(hb){const want=gemUn?'<span class="menu-ico">⭐</span>영웅 강화':'<span class="menu-ico">🔒</span>영웅 강화 (5단계 해금)';if(hb.innerHTML!==want)hb.innerHTML=want;if(hb.dataset)hb.dataset.locked=gemUn?'0':'1'}
 for(const [id,on] of [['autoBuild',autoBuild],['autoSkill',autoSkill]]){const el=$(id);if(el){el.dataset.auto=on?'1':'0';el.setAttribute?.('aria-pressed',String(on))}}
 const autoLblC=$('autoMenuLabel');if(autoLblC)autoLblC.textContent=`전체 오토모드: ${autoAny()?'ON':'OFF'}`;
 const bUp=$('batchUpgrade');if(bUp){const canUp=canPlay();const tgt=canUp?cheapestUpgradeTarget():null;const cost=tgt?costToUpgrade(tgt):0;const maxed=canUp&&allUpgradesMaxed();bUp.disabled=!tgt||gold<cost;if(bUp.dataset){bUp.dataset.cost=String(cost);bUp.dataset.ready=tgt&&gold>=cost?'1':'0';bUp.dataset.max=maxed?'1':'0'}const bs=$('batchCost')||bUp.querySelector?.('.batch-cost');if(bs)bs.textContent=maxed?'MAX':cost?`${cost}G`:'';bUp.title=maxed?'모든 타워·성채 최대 레벨 (MAX)':tgt?`가장 싼 타워 강화 ${cost}G`:'강화 가능한 타워가 없습니다'}
 const muteBtn=$('mapMute');if(muteBtn){muteBtn.setAttribute?.('aria-pressed',String(soundOn));if(muteBtn.dataset)muteBtn.dataset.muted=soundOn?'0':'1'}
 const countdown=!active&&phase==='ready'&&autoTimer>0?countdownNotice():null;
 const towerWarn=towerWarnActive(),buildNudge=buildNudgeT>0,towerWarnAll=towerWarn||buildNudge;
 {const ne=$('notice');ne.textContent=towerWarn?TOWER_WARN_TEXT:countdown||notice;if(towerWarn||countdown){if(ne.dataset)ne.dataset.kind='';if(ne.style)ne.style.fontSize='13px'}}/* v58: 상태창 한 곳에만 표시 · v59: 경고/카운트다운은 중립색 */
 if($('notice').dataset)$('notice').dataset.warn=towerWarnAll?'1':'0';
 $('nextWave').disabled=active||phase!=='ready'||autoTimer>0;$('nextWave').textContent=active?'전투 중':autoTimer>0?`${autoCountdownSec()}초 후`:wave===0?'전투 시작':'공격 시작';$('nextWave').title=autoTimer>0?`다음 공격까지 ${autoCountdownSec()}초`:'다음 웨이브 시작';
 const mode=!canPlay()?'battle':selectedCastle?'castle':selectedTower&&towers.includes(selectedTower)?'upgrade':selectedDeco&&selectedDeco.deco?'deco':selectedTile?'build':'battle';
 $('controls').dataset.mode=mode;
 const crippledN=towers.filter(t=>(t.disableTimer||0)>0||(t.stunTimer||0)>0).length;$('towerCount').textContent=crippledN?`${towers.length}기 (마비 ${crippledN})`:`${towers.length}기`;
 $('buildHeading').textContent=mode==='build'?(mapIndex>=STAGE_COST_FROM?'타워 건설 · 5단계+ ×1.2':'타워 건설'):'타워';{const th=$('towerHint');if(th){th.hidden=mode!=='build';th.textContent=mode==='build'?'같은 타워 반복 +10%↑':''}const bp=$('buildPanel');if(bp)bp.title='같은 타워를 반복 건설하면 1기마다 +10%씩 할증(최대 +40% · 5G 단위 반올림 · 판매하면 가격이 원래대로 내려갑니다) · 5~7단계 건설·강화 ×1.2 · 장애물 제거 ×1.5'}
 document.querySelectorAll('[data-tower]').forEach(b=>{const type=b.dataset.tower,cost=towerBuildCost(type),fill=goldFill(gold,cost);const picked=cardPick&&selectedType===type;b.classList.toggle?.('selected',(mode==='upgrade'&&!!selectedTower&&selectedTower.type===type)||picked);if(b.dataset)b.dataset.picked=picked?'1':'0';b.setAttribute?.('aria-pressed',String(picked));b.dataset.affordable=String(gold>=cost);b.dataset.warn=towerWarnAll?'1':'0';b.dataset.cost=String(cost);b.dataset.fill=fill.toFixed(3);b.style.setProperty?.('--fill',fill.toFixed(3));const pr=b.querySelector?.('.tower-price');if(pr){const tx=`${cost} G`;if(pr.textContent!==tx)pr.textContent=tx}b.disabled=false});
 $('combatToolbar').dataset.mode=(active||(wave>0&&phase!=='over'))?'combat':'ready';$('combatToolbar').dataset.christmas=String(christmasEnabled);for(const id of ['santa','rudolph']){const b=$(id);if(b)b.hidden=!christmasEnabled}const dragonBtn=$('dragon');if(dragonBtn)dragonBtn.hidden=false;
 const chTag=$('challengeTag');if(chTag){chTag.hidden=!(challengeScore>0);if(challengeScore>0)chTag.textContent=`🎯 도전 목표 ${fmt(challengeScore)}점`}
 {const dd=new Date().getDate();const md=$('menuDaily');if(md)md.innerHTML=`<span class="menu-ico">${dd}일</span>오늘의 챌린지`;const sd=document.querySelector?.('.stage-daily-label');if(sd)sd.textContent=`${dd}일 · 오늘의 챌린지`}const dbg=$('dailyBadge');if(dbg){const don=!!dailyDate;dbg.hidden=!don;if(don){const b=dailyBestFor(dailyDate);dbg.textContent=`📅 일일 챌린지${dailyDate!==todayStr()?` · ${dailyDate}`:''}${b>0?` · 최고 ${fmt(b)}점`:''}`;if(dbg.dataset)dbg.dataset.date=dailyDate}}
  const busyHero=activeHero();
 if($('dragon'))syncDragonButton();
 for(const k of Object.keys(skills)){const b=$(k);if(!b)continue;const badge=b.querySelector('.skill-count'),hero=HERO_COOLDOWN[k]!==undefined,cd=hero?heroCd[k]:0,cooling=hero&&cd>0,cost=skillCost(k)||0,poor=hero&&!cooling&&gold<cost;if(badge){badge.hidden=!cooling;badge.textContent=cooling?`${Math.ceil(cd)}s`:''}const priceEl=$('price-'+k);if(priceEl)priceEl.textContent=cost?`${cost}G`:'';if(b.dataset)b.dataset.uses=String(skillUses[k]||0);const blocked=(k==='santa'||k==='rudolph')&&(!christmasEnabled||!enemies.some(e=>e.alive));b.disabled=!active||phase==='over'||blocked||(cooling||poor?false:!skills[k]);b.setAttribute?.('aria-disabled',poor?'true':'false');if(b.dataset)b.dataset.ariaDisabled=poor?'1':'0';if(hero){const fill=cooling?Math.max(0,Math.min(1,1-cd/HERO_COOLDOWN[k])):poor?Math.max(0,Math.min(1,cost>0?gold/cost:0)):1;b.dataset.cd=cooling?'1':'0';b.dataset.poor=poor?'1':'0';b.dataset.cost=String(cost);b.dataset.affordable=String(gold>=cost);b.dataset.fill=fill.toFixed(3);b.dataset.remain=cooling?String(Math.ceil(cd)):'0';b.dataset.ready=!cooling&&!poor&&skills[k]>0?'1':'0';b.dataset.busy=HERO_KEYS.includes(k)&&busyHero&&busyHero!==k?'1':'0';b.style.setProperty?.('--fill',fill.toFixed(3))}}
 updateToolbarFade();
 // v33: combo badge lives inside #scoreBox (under the big score) — nothing floats over the map/gate/enemies, absolute so the score box height never changes
 // v34: combo reads at a glance — no sentence: +N% chip sits next to the gold number (>=5), ×N chip next to the score number (>=5),
 // and a short 🔥 N연속 label + thin timer bar sits at the bottom of the score box (>=3). Both gold & score boxes glow gold together.
 const cb=$('comboBadge'),sbx=$('scoreBox'),gbx=$('goldBox'),hgrp=$('hudRight');
 if(cb){const show=comboReady(combo)&&phase!=='over',multOn=show&&combo>=5;
  cb.hidden=!show;cb.dataset.boss=enemies.some(e=>e.boss)?'1':'0';cb.dataset.countdown=!active&&phase==='ready'&&autoTimer>0?'1':'0';
  for(const el of [sbx,gbx,hgrp])if(el&&el.dataset)el.dataset.combo=show?'1':'0';
  const gc=$('goldChip'),sc=$('scoreChip');
  if(gc){gc.hidden=!multOn;gc.textContent=multOn?`콤보 골드+${comboGoldPct(combo)}%`:''}
  if(sc){sc.hidden=!multOn;sc.textContent=multOn?`콤보 점수×${comboMult(combo).toFixed(1)}`:''}
  if(show){const cc=$('comboCount'),cf=$('comboFill');if(cc)cc.textContent=comboBadgeText(combo);if(cf)cf.style.width=`${Math.max(0,Math.min(1,comboTimer/COMBO_WINDOW))*100}%`;
   cb.dataset.combo=String(combo);cb.dataset.mult=comboMult(combo).toFixed(1);cb.dataset.goldMult=comboGoldMult(combo).toFixed(2);
   if(cb.dataset.popSeq!==String(comboPopSeq)){cb.dataset.popSeq=String(comboPopSeq);
    if(typeof cb.animate==='function'){try{cb.animate([{transform:'scale(1)'},{transform:'scale(1.22) rotate(-2deg)',offset:.35},{transform:'scale(1)'}],{duration:280,easing:'cubic-bezier(.2,1.5,.4,1)'})}catch{}}
    const flash=[{boxShadow:'inset 0 0 0 1px #ffe08a00,0 0 0 0 #ffe08a00'},{boxShadow:'inset 0 0 0 1px #ffe08acc,0 0 12px 3px #ffd97acc',offset:.35},{boxShadow:'inset 0 0 0 1px #ffe08a00,0 0 0 0 #ffe08a00'}];
    for(const cell of [sbx,gbx]){if(cell&&cell.dataset&&cell.dataset.popSeq!==String(comboPopSeq)){cell.dataset.popSeq=String(comboPopSeq);if(typeof cell.animate==='function'){try{cell.animate(flash,{duration:320,easing:'ease-out'})}catch{}}}}
   }
  }
 }
 const box=$('upgrade');
 if(mode==='castle'){
  const capC=maxLevelFor();box.style.display='flex';const curMax=castleMaxHP(),nextMax=MAX_HP+8*Math.min(castleLevel,2)+12*Math.max(0,castleLevel-2);$('towerDetail').innerHTML=`<b style="color:#ffe0a0">룬의 성채 Lv.${castleLevel}</b><small>${castleLevel<capC?`최대 HP +${nextMax-curMax} · 즉시 회복 +8 (${curMax} → ${nextMax}) · `:''}내구도 ${hp}/${curMax}${castleLevel<capC?' · 성벽 보강':` · Lv.${capC} MAX`}</small>`;
  $('upgradeBtn').textContent=castleLevel>=capC?`Lv.${capC} MAX`:`강화 ${castleUpgradeCost()} G`;$('upgradeBtn').disabled=castleLevel>=capC||gold<castleUpgradeCost();setUpgradeGauge(castleLevel>=capC,castleUpgradeCost());const sbCastle=$('sellTower');sbCastle.style.display='none';sbCastle.classList.toggle?.('confirm',false);sbCastle.setAttribute?.('aria-pressed','false');
 }else if(mode==='upgrade'){
  const t=selectedTower,v=TYPES[t.type],capT=maxLevelFor(),dis=(t.disableTimer||0)>0;box.style.display='flex';$('towerDetail').innerHTML=`<b style="color:${v.color}">${v.name} Lv.${t.level}${t.level>=capT?' MAX':''} · 피해 ${Math.round(towerDamage(t))} · 사거리 ${towerRange(t)}${t.level<capT?` → ${towerRangeNext(t)}`:''}</b><small>특수효과 · ${v.role} (치명타 ${Math.round((v.crit||0)*100)}%) · 누적 ${towerInvested(t)}G${mapIndex>=STAGE_COST_FROM?' · 5단계+ ×1.2':''}${dis?` · ⚡ 고장 ${Math.ceil(t.disableTimer)}초 · 수리 ${TOWER_REPAIR_COST}G`:''}</small>`;
  $('upgradeBtn').textContent=t.level>=capT?`Lv.${capT} MAX`:`강화 ${costToUpgrade(t)} G`;$('upgradeBtn').disabled=t.level>=capT||gold<costToUpgrade(t);setUpgradeGauge(t.level>=capT,costToUpgrade(t));
  const sb=$('sellTower');sb.style.display='';sb.textContent=sellConfirm>0?`판매 확인?\n+${towerSellValue(t)}G`:`판매 +${towerSellValue(t)}G`;sb.classList.toggle?.('confirm',sellConfirm>0);sb.setAttribute?.('aria-pressed',String(sellConfirm>0));sb.disabled=false;
 }else if(mode==='deco'){
  const tile=selectedDeco,kind=tile.deco||'rock',cost=decoCost(tile);box.style.display='flex';
  // v40: trees/rock removal + treasure chest + skeleton tomb (45G → +60G permanent seal) · v43: chest is free (0G) — tap to open instantly
  const meta=({trees:{c:'#b7e2a8',t:'숲 제거',a:'나무를 베어 빈 건설 타일로 만듭니다',b:'제거하면 바로 타워를 지을 수 있습니다',btn:`제거 ${cost} G`},rock:{c:'#e6dfc5',t:'바위 제거',a:'바위를 깨서 빈 건설 타일로 만듭니다',b:'제거하면 바로 타워를 지을 수 있습니다',btn:`제거 ${cost} G`},chest:{c:'#ffe083',t:'보물상자',a:`무료로 열면 ${CHEST_MIN}G~${CHEST_MAX}G · 10% 대박 ${CHEST_JACKPOT}G!`,b:'상자를 누르면 바로 열립니다 · 황금 폭죽과 보석 링',btn:'무료로 열기'},tomb:{c:'#d9b8ff',t:'해골 무덤',a:`${cost}G로 봉인하면 +${TOMB_REWARD}G · 영구 봉인!`,b:`방치하면 ${TOMB_SPAWN_CD}초마다 보병·질주병이 출현합니다`,btn:`봉인 ${cost} G`},totem:{c:'#d9b8ff',t:'🔮 저주 토템',a:`파괴하면 💎 +${TOTEM_GEM} · ${TOTEM_CURSE_EVERY_MIN}~${TOTEM_CURSE_EVERY_MAX}초마다 주변 타워 ${TOTEM_CURSE_MIN}~${TOTEM_CURSE_MAX}기를 ${TOTEM_CURSE_TIME}초 저주`,b:'저주받은 타워는 공격을 멈춥니다',btn:`파괴 ${cost} G`}})[kind]||{c:'#e6dfc5',t:'장식 제거',a:'빈 건설 타일로 만듭니다',b:'제거하면 바로 타워를 지을 수 있습니다',btn:`제거 ${cost} G`};
  $('towerDetail').innerHTML=`<b style="color:${meta.c}">${meta.t}</b><small>${meta.a} · ${meta.b}</small>`;
  $('upgradeBtn').textContent=meta.btn;$('upgradeBtn').disabled=gold<cost;setUpgradeGauge(false,cost);
  const sbDeco=$('sellTower');sbDeco.style.display='none';sbDeco.classList.toggle?.('confirm',false);sbDeco.setAttribute?.('aria-pressed','false');
 }else{const sb=$('sellTower');sb.style.display='none';sb.classList.toggle?.('confirm',false);sb.setAttribute?.('aria-pressed','false');box.style.display='none';setUpgradeGauge(false,0)}
 // v39: targeting priority toggle (선두/강적/근접) + breakdown repair button (수리 25G) + continue banner
 const tm=$('targetModes');if(tm){const showTm=mode==='upgrade'&&!!selectedTower;tm.hidden=!showTm;if(showTm){const cur=selectedTower.mode||'first',cyc=$('targetCycle');if(cyc){cyc.dataset.mode=cur;cyc.dataset.active='true';const tx=`🎯 ${TARGET_MODE_NAMES[cur]||'선두'}`;if(cyc.textContent!==tx)cyc.textContent=tx;if(cyc.setAttribute)cyc.setAttribute('aria-pressed','true')}}}
 const rp=$('repairBtn');if(rp){const showRp=mode==='upgrade'&&!!selectedTower&&(selectedTower.disableTimer||0)>0;rp.style.display=showRp?'':'none';if(showRp){const tx=`수리 ${TOWER_REPAIR_COST}G`;if(rp.textContent!==tx)rp.textContent=tx;rp.disabled=gold<TOWER_REPAIR_COST;rp.dataset.affordable=String(gold>=TOWER_REPAIR_COST)}}
 // v46: 싱크홀 경고 중 그 타워를 선택하면 50G 보강 버튼
 const rfb=$('reinforceBtn');if(rfb){const showRf=mode==='upgrade'&&!!selectedTower&&!!disasterPending&&disasterPending.kind==='sinkhole'&&disasterPending.tower===selectedTower;rfb.style.display=showRf?'':'none';if(showRf){const tx=`🛠️ 보강 ${SINKHOLE_COST}G · ${Math.max(1,Math.ceil(disasterPending.warnT))}s`;if(rfb.textContent!==tx)rfb.textContent=tx;rfb.disabled=gold<SINKHOLE_COST;rfb.dataset.affordable=String(gold>=SINKHOLE_COST)}}
 const cbtn=$('continueBtn');if(cbtn){const d=(!active&&phase==='ready'&&wave===0&&towers.length===0&&completed===0&&!resultKind)?loadRun():null;const show=!!d&&((d.completed|0)>0||(Array.isArray(d.towers)&&d.towers.length>0));cbtn.hidden=!show;if(show){const tx=`⏩ 이어하기 · ${d.mapIndex+1}단계 웨이브 ${(d.completed|0)+1}`;if(cbtn.textContent!==tx)cbtn.textContent=tx;cbtn.dataset.stage=String(d.mapIndex)}}
 syncRegionChip();
 let boss=phase==='over'?null:enemies.find(e=>e.boss);$('bossbar').style.display=boss?'block':'none';if(boss){const vi=bossVariantOf(boss);$('bossFill').style.width=`${Math.max(0,boss.hp/boss.maxHP*100)}%`;const bn=$('bossName');if(bn)bn.textContent=BOSS_TAGS[vi];const bh=$('bossHp');if(bh)bh.textContent=`${Math.max(0,Math.ceil(boss.hp))}/${Math.round(boss.maxHP)}`;$('bossbar').dataset.variant=String(vi)}
 renderBestUi();
}
// v48: ⏸ 일시정지 버튼 — 전투 중 적·투사체·타이머·오토 정지, 건설·강화는 그대로 가능
function pauseUi(){const pb=$('pauseBtn');if(pb){const ic=$('pauseIco');if(ic)ic.textContent=userPaused?'▶\uFE0E':'⏸\uFE0E';const pl=$('pauseLbl')||pb.querySelector?.('small');if(pl)pl.textContent=userPaused?'재개':'일시정지';if(pb.dataset)pb.dataset.paused=userPaused?'1':'0';pb.setAttribute?.('aria-pressed',String(userPaused));pb.setAttribute?.('aria-label',userPaused?'전투 재개':'일시정지')}const pban=$('pauseBanner');if(pban)pban.hidden=!userPaused;const ap=$('app');if(ap&&ap.dataset)ap.dataset.paused=userPaused?'1':'0'}
function togglePause(){if(!canPlay()||resultKind)return false;userPaused=!userPaused;pauseUi();say(userPaused?'⏸ 일시정지 중 · 건설·강화 가능':'▶ 전투 재개',2.2,false,null,true);sync();return userPaused}
function selectCastle(){if(!canPlay())return;sellConfirm=0;selectedTile=null;selectedTower=null;selectedDeco=null;selectedCastle=true;say('성채를 강화할 수 있습니다');sync()}
function sellSelectedTower(){if(!canPlay()||!selectedTower||!towers.includes(selectedTower))return false;sellConfirm=0;const t=selectedTower,refund=towerSellValue(t),x=t.tile.x,y=t.tile.y;towers=towers.filter(v=>v!==t);gold+=refund;selectedTower=null;selectedTile=null;selectedCastle=false;fxSound('reward',.28);fx.push({kind:'pop',x,y:y-26,t:1.15,max:1.15,text:`+${refund}G`,color:'#ffe083'});fx.push({kind:'ring',x,y:y+4,t:.45,max:.45,color:'#ffd97a'});for(let i=0;i<9;i++){const ang=i*2.39996+.3,life=.45+(i%3)*.1;fx.push({kind:'santaSpark',x,y:y-10,ang,dist:20+(i%4)*10,t:life,max:life,sym:i%2?'✦':'✧',color:i%2?'#ffe083':'#ffd27a'})}say(`타워 판매 · 골드 +${refund}`);saveRun();sync();return true}
function requestSellTower(){if(!canPlay()||!selectedTower||!towers.includes(selectedTower))return false;if(sellConfirm>0)return sellSelectedTower();sellConfirm=3.5;sync();return 'confirm'}
// v36: 자동 강화도 같은 로직을 쓴다 — auto=true면 타일 선택 없이 성채를 강화한다(수동 클릭은 selectedCastle 그대로 검사)
function upgradeCastle(auto=false){if((!selectedCastle&&!auto)||!canPlay()||castleLevel>=maxLevelFor()||gold<castleUpgradeCost())return false;gold-=castleUpgradeCost();castleLevel++;hp=Math.min(castleMaxHP(),hp+8);const t=path.at(-1);fx.push({kind:'ring',x:t.x,y:t.y,t:.7,max:.7,color:'#ffe19b'});fxSound('build',.32);sfx('upgrade',.18);say(`성채 Lv.${castleLevel} · 내구도 +8`);if(castleLevel>=5)unlockAchievement('lv5');saveRun();sync();return true}
// v36: 타워 강화 로직을 함수로 분리 — 수동 강화 버튼과 전체 오토모드가 같은 길을 쓴다
function upgradeTower(t){if(!t||t.level>=maxLevelFor())return false;const price=costToUpgrade(t);if(gold<price)return false;gold-=price;t.invested=towerInvested(t)+price;t.level++;fxSound('build',.28);sfx('upgrade',.18);say(`${TYPES[t.type].name} Lv.${t.level}`);/* v58: 짧은 상태창 안내 */if(t.level>=5)unlockAchievement('lv5');saveRun();sync();return true}
// v39: 6초 고장(disableTimer) 타워 즉시 수리 — 25G
function repairTower(t=selectedTower){if(!t||!canPlay()||!(t.disableTimer>0))return false;if(gold<TOWER_REPAIR_COST){sayUser(`수리비가 부족합니다 (필요 ${TOWER_REPAIR_COST}G)`,1.8);sync();return false}gold-=TOWER_REPAIR_COST;t.disableTimer=0;t.hitFx=0;const x=t.tile.x,y=t.tile.y;fx.push({kind:'ring',x,y:y+2,t:.5,max:.5,color:'#ffe08a'});fx.push({kind:'flash',x,y:y-18,t:.3,max:.3,r:42,color:'#fff1c4'});for(let i=0;i<6;i++){const a=i*1.047+.3;fx.push({kind:'santaSpark',x,y:y-18,ang:a,dist:16+(i%3)*9,t:.45,max:.45,sym:i%2?'✦':'✧',color:'#ffe28a'})}sfx('build',.18);fxSound('build',.25);say(`${TYPES[t.type].name} 수리 완료 · 골드 -${TOWER_REPAIR_COST}`);saveRun();sync();return true}
// v39: targeting mode switch (선두 / 강적 / 근접)
function setTargetMode(mode,t=selectedTower){if(!TARGET_MODES.includes(mode))return false;if(t&&towers.includes(t)){t.mode=mode;say(`타겟 우선순위 · ${TARGET_MODE_NAMES[mode]}`,1.5);sync()}return true}
// v50: 선두/강적/근접 3버튼 → 단일 순환 버튼(🎯 선두 → 강적 → 근접 → 선두)
function cycleTargetMode(t=selectedTower){if(!t||!towers.includes(t))return false;const i=TARGET_MODES.indexOf(t.mode||'first');return setTargetMode(TARGET_MODES[(i+1)%TARGET_MODES.length],t)}
// ── v38: 일괄 업그레이드(⬆ 플로팅 버튼) — 지금 골드로 강화 가능한 가장 싼 타워 1기를 한 번에 강화 ──
function cheapestUpgradeTarget(){const cap=maxLevelFor();let best=null,price=Infinity;for(const t of towers){if(t.level>=cap)continue;const p=costToUpgrade(t);if(p<price){price=p;best=t}}return best}
// v49: 모든 타워·성채가 최대 레벨 — 강화↑ 버튼에 선명한 MAX 표시
function allUpgradesMaxed(){const cap=maxLevelFor();return towers.length>0&&towers.every(t=>t.level>=cap)&&castleLevel>=cap}
function batchUpgrade(){if(!canPlay())return false;const t=cheapestUpgradeTarget();if(!t){sayUser('강화 가능한 타워가 없습니다',1.8);sync();return false}const price=costToUpgrade(t);if(gold<price){sayUser(`골드가 부족합니다 (필요 ${price}G)`,1.8);sync();return false}return upgradeTower(t)/* v58: 강화 토스트 제거 — 상태창 안내만 */}
function selectTile(tile){if(!tile||!canPlay())return;sellConfirm=0;if(tile.castle){cardPick=false;selectCastle();return}const t=towers.find(v=>v.tile===tile);if(t){cardPick=false;selectedCastle=false;selectedTile=null;selectedDeco=null;selectedTower=t;say('타워를 강화할 수 있습니다');sync();return}if(cardPick&&selectedType&&TYPES[selectedType]&&!tile.road&&!tile.deco&&!tile.collapsedHole){const placed=build(tile,selectedType);if(placed)cardPick=false;sync();return}selectedCastle=false;selectedTower=null;if(tile.road){selectedTile=null;selectedDeco=null;say('적의 길에는 건설할 수 없습니다');sync();return}if(tile.deco){cardPick=false;if(tile.deco==='chest'){selectedTile=null;selectedDeco=null;removeDeco(tile);return}selectedTile=null;selectedDeco=tile;say(tile.deco==='trees'?'나무를 제거할 수 있습니다':tile.deco==='rock'?'바위를 제거할 수 있습니다':tile.deco==='totem'?'🔮 저주 토템을 파괴할 수 있습니다 (💎 +1)':'해골 무덤을 봉인할 수 있습니다');sync();return}selectedDeco=null;cardPick=false;selectedTile=tile;say('건설할 타워를 선택하세요');sync()}
// v39: 30% treasure roll on rock/tree removal (+40G~+80G)
function treasureRoll(){return Math.random()<TREASURE_CHANCE?TREASURE_MIN+Math.floor(Math.random()*(TREASURE_MAX-TREASURE_MIN+1)):0}
// v43: 보물상자 보상 롤 — 한 번의 난수로 10% 대박 150G와 기본 50~100G(5G 단위)를 정한다. 일일 챌린지는 타일 키 기반 시드 PRNG로 결정론 유지.
function chestRewardRoll(tile){const rand=dailyDate?dailyRandFor(dailyDate,'chestReward'+tile.k):Math.random;const r=rand();if(r<CHEST_JACKPOT_CHANCE)return {amount:CHEST_JACKPOT,jackpot:true};const steps=Math.floor((CHEST_MAX-CHEST_MIN)/CHEST_STEP)+1;const idx=Math.min(steps-1,Math.floor((r-CHEST_JACKPOT_CHANCE)/(1-CHEST_JACKPOT_CHANCE)*steps));return {amount:CHEST_MIN+CHEST_STEP*idx,jackpot:false}}
function removeDeco(tile=selectedDeco){if(!tile||!canPlay()||!tile.deco)return false;sellConfirm=0;const cost=decoCost(tile),kind=tile.deco,x=tile.x,y=tile.y;if(gold<cost){sayUser(`골드가 ${cost-gold} 더 필요합니다`,2.0);sync();return false}gold-=cost;tile.deco='';selectedDeco=null;selectedTower=null;selectedCastle=false;selectedTile=tile;
 // v52: 🎁 대박 보물상자 — 탭 즉시 무료 수확 +220G (+2💎 5단계+) · 황금 폭죽 + 보석 링 + `+220G` 플로팅 + 토스트
 if(kind==='chest'&&tile.bonusChest){tile.bonusChest=false;const reward=BONUS_CHEST_GOLD,gobGem=addGems(BONUS_CHEST_GEM);gold+=reward;fxSound('reward',.36);sfx('combo',.24);
  fx.push({kind:'flash',x,y:y-8,t:.38,max:.38,r:74,color:'#fff0a8'});fx.push({kind:'gemRing',x,y:y-4,t:.95,max:.95,color:'#ffe066'});fx.push({kind:'gemRing',x,y:y-4,t:.75,max:.75,color:'#fff3b0'});
  for(let i=0;i<22;i++){const ang=i*2.39996+.25,life=.6+(i%4)*.13;fx.push({kind:'fireworkShard',x,y:y-10,ang,dist:32+(i%5)*16,t:life,max:life,color:i%2?'#ffd24d':'#fff3b0',size:3+(i%2)})}
  for(let i=0;i<9;i++){const ang=i*.698+.2,life=.55+(i%3)*.1;fx.push({kind:'santaSpark',x,y:y-10,ang,dist:24+(i%3)*12,t:life,max:life,sym:i%2?'💎':'🎁',color:i%2?'#9ef4ff':'#ffe066'})}
  fx.push({kind:'pop',x,y:y-56,t:1.7,max:1.7,text:`+${reward}G`,color:'#ffe066',size:24});
  say(gobGem?`🎁 대박 보물상자 수확! +${reward}G · 💎 +${gobGem}`:`🎁 대박 보물상자 수확! +${reward}G`,3.0,true);unlockAchievement('goblin');saveRun();sync();return true}
 // v43: 보물상자 — 무료(0G) 즉시 열기, 기본 50~100G(5G 단위) · 10% 확률 대박 +150G (+황금 폭죽·보석 링)
 if(kind==='chest'){const roll=chestRewardRoll(tile),reward=roll.amount,jackpot=roll.jackpot;gold+=reward;fxSound('reward',.34);sfx('combo',.22);
  fx.push({kind:'flash',x,y:y-8,t:.34,max:.34,r:62,color:'#ffe9a0'});fx.push({kind:'gemRing',x,y:y-4,t:.9,max:.9,color:'#ffe066'});fx.push({kind:'gemRing',x,y:y-4,t:.7,max:.7,color:'#fff3b0'});
  for(let i=0;i<18;i++){const ang=i*2.39996+.25,life=.6+(i%4)*.13;fx.push({kind:'fireworkShard',x,y:y-10,ang,dist:30+(i%5)*15,t:life,max:life,color:i%2?'#ffd24d':'#fff3b0',size:3+(i%2)})}
  for(let i=0;i<8;i++){const ang=i*.785+.2,life=.55+(i%3)*.1;fx.push({kind:'santaSpark',x,y:y-10,ang,dist:24+(i%3)*12,t:life,max:life,sym:i%2?'💎':'✦',color:i%2?'#9ef4ff':'#ffe066'})}
  fx.push({kind:'pop',x,y:y-46,t:1.6,max:1.6,text:jackpot?`🎁 대박! +${reward}G`:`🎁 +${reward}G`,color:'#ffe066'});
  const gemRoll=dailyDate?dailyRandFor(dailyDate,'chestGem'+tile.k):Math.random,gemGain=gemRoll()<CHEST_GEM_CHANCE?CHEST_GEM_MIN+Math.floor((dailyDate?dailyRandFor(dailyDate,'chestGemN'+tile.k):Math.random)()*(CHEST_GEM_MAX-CHEST_GEM_MIN+1)):0;
  if(gemGain&&stage5Unlocked()){addGems(gemGain);fx.push({kind:'pop',x,y:y-64,t:1.5,max:1.5,text:`💎 +${gemGain}`,color:'#9ef4ff'});for(let i=0;i<5;i++){const ang=i*1.256+.2;fx.push({kind:'santaSpark',x,y:y-14,ang,dist:20+(i%3)*10,t:.55,max:.55,sym:'💎',color:'#9ef4ff'})}}
  say((jackpot?`🎁 대박! 보물상자에서 +${reward}G 발견!`:`🎁 보물상자에서 +${reward}G 발견!`)+(gemGain&&stage5Unlocked()?` · 💎 +${gemGain}`:''),2.6,true);saveRun();sync();return true}
 // v47: 🔮 저주 토템 파괴 — 75G(5~7단계), 파괴 시 💎 +1 + 보라 파편 셰터 VFX + 상태줄 안내
 if(kind==='totem'){addGems(TOTEM_GEM);fxSound('blast',.32);sfx('upgrade',.24);
  fx.push({kind:'totemShatter',x,y:y-16,t:.78,max:.78});fx.push({kind:'flash',x,y:y-16,t:.32,max:.32,r:60,color:'#c98cff'});fx.push({kind:'ring',x,y,t:.62,max:.62,color:'#9b5cff'});fx.push({kind:'ring',x,y:y-6,t:.5,max:.5,color:'#e6c2ff'});
  for(let i=0;i<14;i++){const ang=i*2.39996+.4,life=.5+(i%4)*.12;fx.push({kind:'santaSpark',x,y:y-14,ang,dist:22+(i%4)*12,t:life,max:life,sym:i%2?'✦':'✧',color:i%2?'#d9b8ff':'#9b5cff'})}
  fx.push({kind:'pop',x,y:y-48,t:1.5,max:1.5,text:`💎 +${TOTEM_GEM}`,color:'#9ef4ff'});fx.push({kind:'pop',x,y:y-28,t:1.2,max:1.2,text:`-${cost}G`,color:'#ffe083'});
  say(`🔮 저주 토템 파괴! 💎 +${TOTEM_GEM}`,3.2,true);saveRun();sync();return true}
 // v40: 해골 무덤 — 45G로 봉인하면 +60G + 영구 봉인 (더 이상 적이 출현하지 않음)
 if(kind==='tomb'){gold+=TOMB_REWARD;fxSound('reward',.3);sfx('upgrade',.22);
  fx.push({kind:'flash',x,y:y-8,t:.32,max:.32,r:52,color:'#e6d4ff'});fx.push({kind:'gemRing',x,y:y+2,t:.8,max:.8,color:'#c98cff'});fx.push({kind:'ring',x,y:y+2,t:.55,max:.55,color:'#9b7bff'});
  for(let i=0;i<12;i++){const ang=i*2.39996+.5,life=.5+(i%3)*.12;fx.push({kind:'santaSpark',x,y:y-10,ang,dist:22+(i%4)*11,t:life,max:life,sym:i%2?'⚡':'✦',color:i%2?'#c9f4ff':'#d9b8ff'})}
  fx.push({kind:'pop',x,y:y-42,t:1.5,max:1.5,text:`🔒 영구 봉인! +${TOMB_REWARD}G`,color:'#d9b8ff'});fx.push({kind:'pop',x,y:y-24,t:1.0,max:1.0,text:`-${cost}G`,color:'#ffe083'});
  say(`해골 무덤 영구 봉인! +${TOMB_REWARD}G`,2.6,true);saveRun();sync();return true}
 fxSound(kind==='trees'?'build':'blast',.32);fx.push({kind:'ring',x,y:y+2,t:.5,max:.5,color:kind==='trees'?'#b9e6a0':'#e8e1cc'});fx.push({kind:'flash',x,y:y-8,t:.28,max:.28,r:kind==='trees'?32:38,color:kind==='trees'?'#d8f3c2':'#f0e9d2'});fx.push({kind:'pop',x,y:y-26,t:.95,max:.95,text:`-${cost}G`,color:'#ffe083'});fx.push({kind:'stepDust',x:x-10,y:y+2,t:.46,max:.46,seed:1,dir:-1});fx.push({kind:'stepDust',x:x+10,y:y+2,t:.5,max:.5,seed:2,dir:1});
 for(let i=0;i<11;i++){const ang=i*2.39996+.35,life=.46+(i%3)*.12;fx.push({kind:'santaSpark',x,y:y-8,ang,dist:20+(i%4)*11,t:life,max:life,sym:kind==='trees'?(i%2?'✦':'✧'):(i%2?'◆':'✦'),color:kind==='trees'?(i%2?'#9fdc8a':'#d9f2a8'):(i%2?'#cfc9b6':'#f1ead6')})}
 // v39: 30% chance — hidden treasure +40G~+80G with golden gem ring + popup
 const treasure=treasureRoll();if(treasure>0){gold+=treasure;fx.push({kind:'gemRing',x,y:y-6,t:.85,max:.85,color:'#ffe066'});fx.push({kind:'pop',x,y:y-54,t:1.4,max:1.4,text:`💎 보물 발견! +${treasure}G`,color:'#ffe066'});for(let i=0;i<7;i++){const a=i*.8976+.3,life=.55+(i%3)*.1;fx.push({kind:'santaSpark',x,y:y-8,ang:a,dist:22+(i%3)*10,t:life,max:life,sym:i%2?'💎':'✦',color:i%2?'#9ef4ff':'#ffe066'})}sfx('combo',.16)}
 say(`${kind==='trees'?'나무':'바위'} 제거 완료 · 골드 -${cost}${treasure?` · 💎 숨겨진 보물 +${treasure}G!`:' · 빈 타일이 되었습니다'}`,2.4,!!treasure);saveRun();sync();return true}
function build(tile,type=selectedType){if(!tile||!canPlay()||!TYPES[type])return false;sellConfirm=0;let t=towers.find(v=>v.tile===tile);if(t){selectTile(tile);return false}if(tile.road||tile.deco||tile.collapsedHole){sayUser(tile.road?'적의 길에는 건설할 수 없습니다':tile.collapsedHole?'🕳️ 싱크홀 구멍 · 다음 웨이브에 복구됩니다':'바위·나무·상자·무덤을 먼저 제거하세요',2.0);sync();return false}let cost=towerBuildCost(type);if(gold<cost){sayUser(`골드가 ${cost-gold} 더 필요합니다`,2.0);sync();return false}gold-=cost;t={tile,type,level:1,cooldown:0,aim:0,invested:cost,mode:'first',kills:0};towers.push(t);selectedTile=null;selectedTower=null;selectedCastle=false;selectedDeco=null;cardPick=false;fx.push({kind:'ring',x:tile.x,y:tile.y,t:.52,max:.52,color:TYPES[type].color});fxSound('build',.32);sfx('build',.14);say(`${TYPES[type].name} 건설`);saveRun();sync();return true;}
// v38: stage-unlocked enemy roster — 3단계+ 방패병 / 4단계+ 치유사 / 5~6단계 암흑 기사
const ENEMY_UNLOCK={shield:2,healer:3,knight:4};
const enemyUnlocked=(kind,i=mapIndex)=>i>=(ENEMY_UNLOCK[kind]??0);
function waveSpawnKind(i,w,mi=mapIndex){
 if(enemyUnlocked('knight',mi)&&w>3&&i%8===6)return 'knight';
 if(enemyUnlocked('healer',mi)&&w>3&&i%9===4)return 'healer';
 if(enemyUnlocked('shield',mi)&&w>1&&i%6===2)return 'shield';
 if(w>2&&i%7===5)return 'tank';
 if(w>1&&i%4===3)return 'runner';
 return 'grunt';
}
const BOSS_WARN_TIME=2.3; // v47: 1.5s → 2.3s
function showBossWarn(){if(castleWarnT>0)return;hideComboBanner();hideGoblinBanner();hideDisasterBanner();/* v58: 배너 한 번에 하나만 */bossWarnT=BOSS_WARN_TIME;const el=$('bossWarn');if(el){el.hidden=false;if(el.dataset)el.dataset.on='1';if(typeof el.animate==='function'){try{el.animate([{opacity:0,transform:'translate(-50%,-40%) scale(.8)'},{opacity:1,transform:'translate(-50%,0) scale(1.07)',offset:.16},{opacity:1,transform:'translate(-50%,0) scale(1)',offset:.82},{opacity:0,transform:'translate(-50%,-6%) scale(1.03)'}],{duration:BOSS_WARN_TIME*1000,easing:'ease-out'})}catch{}}}}
function hideBossWarn(){bossWarnT=0;const el=$('bossWarn');if(el){el.hidden=true;if(el.dataset)el.dataset.on='0'}}
function isAbyssBossWave(w){return mapIndex>=5&&(w===waveMax()||(endless&&w>waveMax()&&w%4===0))}
// v42: 보물상자 랜짝 리스폰 — 4·8·12·16…웨이브 시작마다 보상 상자 2개 미만 & 빈 비경로 타일이 있으면 1개 등장 (일일 챌린지에서는 시드 PRNG)
const CHEST_MAX_ACTIVE=2,CHEST_RESPAWN_EVERY=4;
function spawnWaveChest(){if(wave<CHEST_RESPAWN_EVERY||wave%CHEST_RESPAWN_EVERY!==0)return null;if(tiles.filter(t=>t.deco==='chest').length>=CHEST_MAX_ACTIVE)return null;const free=tiles.filter(t=>!t.road&&!t.deco&&!t.castle&&!t.entry&&!towers.some(x=>x.tile===t));if(!free.length)return null;const rand=dailyDate?dailyRandFor(dailyDate,'chest'+wave):Math.random;const t=free[Math.floor(rand()*free.length)];t.deco='chest';fx.push({kind:'flash',x:t.x,y:t.y-8,t:.4,max:.4,r:56,color:'#ffe9a0'});fx.push({kind:'gemRing',x:t.x,y:t.y-4,t:.95,max:.95,color:'#ffe066'});fx.push({kind:'gemRing',x:t.x,y:t.y-4,t:.75,max:.75,color:'#fff3b0'});for(let i=0;i<8;i++){const a=i*2.39996+.4,life=.55+(i%3)*.1;fx.push({kind:'santaSpark',x:t.x,y:t.y-10,ang:a,dist:20+(i%3)*10,t:life,max:life,sym:i%2?'🎁':'✦',color:i%2?'#ffe066':'#fff3b0'})}sfx('reward',.2);return t}
// v52: 🎁 대박 보물상자 — 웨이브 시작 시 기존 황금 고블린 확률(GOBLIN_CHANCE)로 빈 비경로 타일에 등장 (제한 시간 없음 · 탭 즉시 무료 수확)
function bonusChestRewardText(){return stage5Unlocked()?`+${BONUS_CHEST_GOLD}G · 💎 +${BONUS_CHEST_GEM}`:`+${BONUS_CHEST_GOLD}G`}
function bonusChestTiles(){return tiles.filter(t=>t.deco==='chest'&&t.bonusChest)}
function spawnBonusChest(){if(bonusChestTiles().length||Math.random()>=GOBLIN_CHANCE)return null;const free=tiles.filter(t=>!t.road&&!t.castle&&!t.entry&&!t.deco&&!t.collapsedHole&&!towers.some(x=>x.tile===t));if(!free.length)return null;const t=free[Math.floor(Math.random()*free.length)];t.deco='chest';t.bonusChest=true;t.bonusAge=0;const msg=`🎁 대박 보물상자 등장! 탭해서 ${bonusChestRewardText()} 수확!`;showGoblinBanner(msg);sfx('reward',.22);fx.push({kind:'flash',x:t.x,y:t.y-8,t:.42,max:.42,r:62,color:'#fff0a8'});fx.push({kind:'gemRing',x:t.x,y:t.y-4,t:.95,max:.95,color:'#ffe066'});fx.push({kind:'gemRing',x:t.x,y:t.y-4,t:.75,max:.75,color:'#fff3b0'});for(let i=0;i<10;i++){const a=i*2.39996+.4,life=.6+(i%3)*.12;fx.push({kind:'santaSpark',x:t.x,y:t.y-10,ang:a,dist:24+(i%3)*12,t:life,max:life,sym:i%2?'🎁':'✦',color:i%2?'#ffe066':'#fff3b0'})}return t}
// v52: 타워 0기 상태에서 전투 시작을 누르면 조용히 무시되지 않고 명확한 안내를 띄운다 (타워를 지으면 정상 시작)
function nextWaveClick(){if(!active&&phase==='ready'&&towers.length===0){buildNudgeT=2.4;sayUser('먼저 빈 타일에 타워를 건설하세요!',2.6);sync();return false}return startWave()}
function startWave(){if(active||phase!=='ready'||(!endless&&wave>=waveMax()))return;autoStartBlocked=false;if(userPaused){userPaused=false;pauseUi()}autoTimer=0;waveBonus=0;waveHit=false;wave++;active=true;phase='combat';restoreCollapsedHoles();resetDisasterWave();const chestNew=spawnWaveChest();spawnQueue=[];let count=Math.min(60,8+wave*2);for(let i=0;i<count;i++)spawnQueue.push(waveSpawnKind(i,wave));const abyssBoss=isAbyssBossWave(wave),bossWave=wave%4===0||wave===waveMax()||abyssBoss; /* v47: 모든 단계 마지막 웨이브에 보스 */if(bossWave)spawnQueue.push(abyssBoss?'boss-abyss':'boss');const bonusChest=spawnBonusChest();spawnDelay=.1;fxSound('blast',.15);const bossSlow1x=bossWave&&bossAutoSlow1x&&speed>1;if(bossSlow1x)speed=1;if(bossWave){showBossWarn();sfx('skill',.16)}else sfx('arrow',.1);{const wmsg=(abyssBoss?`웨이브 ${wave} · ${ABYSS_NAME} 강림!`:bossWave?`웨이브 ${wave} · ${BOSS_NAMES[bossVariantForWave(wave)]} 출현!`:`웨이브 ${wave} · 적이 몰려옵니다`)+(bossSlow1x?' · 🐌 자동 1배속':'');say(chestNew?`${wmsg} · 🎁 보물상자가 나타났습니다!`:wmsg,3.2,abyssBoss||!!chestNew||!!bonusChest,null,true) /* v52: 대박 보물상자 등장은 상단 황금 배너(showGoblinBanner)가 안내 — 상태줄은 웨이브 문구 1줄 유지 */}sync()}
// v39: per-kind base speed spread (질주병 ~115 · 황금 고블린 ~125 · 보병 48 · 치유사 44 · 방패병 36 · 중갑병 28 · 암흑 기사 54/광폭 88 · 보스 25) + boss base HP 430→700
function enemyBase(kind){return {grunt:[43,48,5,1],runner:[28,115,6,1],tank:[96,28,10,2],shield:[110,36,12,2],healer:[70,44,14,1],knight:[135,54,16,3],goblin:[30,125,150,0],boss:[700,25,36,4],'boss-abyss':[700,25,90,8]}[kind]||[43,48,5,1]}
function enemyFactor(){return Math.pow(1.225,wave-1)*(HP_MULT[Math.min(HP_MULT.length-1,mapIndex)]??1)}
function enemySpeedMult(){return 1+mapIndex*STAGE_SPEED_STEP}
// v39: ±8% random per-spawn speed variance; 'boss-abyss' = 6단계 최종 보스 심연의 마왕 (free flight, flyFree)
// v46: 6·7단계(mapIndex>=5) 보스 전원(일반 3종 + 심연의 마왕) 최대 HP ×1.5
const BOSS_LATE_HP_MULT=1.5,BOSS_LATE_HP_FROM=5,BOSS_DOWNGRADE_FROM=2,BOSS_DESTROY_FROM=4;
function makeEnemy(kind){const abyss=kind==='boss-abyss',isBoss=kind==='boss'||abyss;const factor=enemyFactor(),base=enemyBase(abyss?'boss-abyss':kind);const bossVariant=isBoss?(abyss?3:bossVariantForWave(wave)):0;let maxHP=Math.round(base[0]*factor*(abyss?ABYSS_HP_MULT:1));if(isBoss&&mapIndex>=BOSS_LATE_HP_FROM)maxHP=Math.round(maxHP*BOSS_LATE_HP_MULT);if(isBoss&&bossVariant===2)maxHP=Math.round(maxHP*LICH_HP_MULT);const routes=paths.length?paths:[path],route=routes.length>1?routes[(gateSpawn++)%routes.length]:routes[0];const variance=.92+Math.random()*.16;const rawGold=base[2]+Math.floor(wave*.5),killGold=kind==='goblin'?GOBLIN_GOLD:Math.max(1,Math.round(Math.round(rawGold*killGoldMultFor())*stageKillGoldMult()));const e={kind:isBoss?'boss':kind,boss:isBoss,hp:maxHP,maxHP,speed:(base[1]+wave*.55)*enemySpeedMult()*variance,gold:killGold,damage:base[3],segment:0,progress:0,x:route[0].x,y:route[0].y,path:route,slow:0,slowTimer:0,stunTimer:0,hit:0,alive:true,walk:0,face:1};if(isBoss){e.bossVariant=bossVariant;e.patternCd=abyss?ABYSS_STRIKE_CD*.7:4.5}if(abyss){e.abyss=true;e.flyFree=true;e.flyT=0;e.x=W*.5;e.y=ABYSS_SPAWN_Y;e.face=1;abyssEnterT=2.6;abyssFlashT=.9;shakeScreen(6.5,.8);sfx('bossko',.3);fx.push({kind:'bossFlash',x:W*.5,y:48,lift:0,t:.55,max:.55,r:215,color:'#ff3d6e'});fx.push({kind:'bossRing',x:W*.5,y:48,lift:0,t:.95,max:.95,r:190,color:'#b44dff',color2:'#ff8ab0'})}if(kind==='goblin'){e.bonus=true;e.free=true;e.damage=0;e.freeT=0;e.freeLife=GOBLIN_LIFE_MIN+Math.random()*(GOBLIN_LIFE_MAX-GOBLIN_LIFE_MIN);e.freeTx=null;e.freeTy=null;e.hopT=Math.random()*6.28;e.gobPickN=0;const topTiles=tiles.filter(t=>t.r===0&&!t.castle);const st=topTiles.length?topTiles[Math.floor(Math.random()*topTiles.length)]:tiles[0];e.x=st.x;e.y=st.y;const gt=stage5Unlocked()?`+${GOBLIN_GOLD}G · 💎 +${GOBLIN_GEM}`:`+${GOBLIN_GOLD}G`;showGoblinBanner(`💰 황금 고블린 출현! 잡으면 ${gt}!`);say(`💰 황금 고블린 출현! 잡으면 ${gt}!`,GOBLIN_BANNER_TIME,true);sfx('combo',.12)}if(kind==='healer')e.healCd=3.5;enemies.push(e);return e}
// v40: skeleton tomb spawn — small enemy (grunt/runner) emerges at the road tile nearest to the tomb
function tombTiles(){return tiles.filter(t=>t.deco==='tomb')}
function spawnFromTombs(){const tombs=tombTiles();if(!tombs.length)return 0;let made=0;for(const tomb of tombs){const count=TOMB_SPAWN_MIN+Math.floor(Math.random()*(TOMB_SPAWN_MAX-TOMB_SPAWN_MIN+1));for(let n=0;n<count;n++){const kind=TOMB_SPAWN_KINDS[Math.floor(Math.random()*TOMB_SPAWN_KINDS.length)];const e=makeEnemy(kind);const rp=e.path||path;let seg=0,min=Infinity;for(let i=0;i<rp.length-1;i++){const d=Math.hypot(rp[i].x-tomb.x,rp[i].y-tomb.y);if(d<=min){min=d;seg=i}}e.segment=seg;e.progress=Math.min(10,n*7);e.x=rp[seg].x;e.y=rp[seg].y;e.walk=0;e.fromTomb=true;e.tombScale=TOMB_SPAWN_SCALE;e.maxHP=Math.max(1,Math.round(e.maxHP*TOMB_SPAWN_HP));e.hp=e.maxHP;e.speed*=TOMB_SPAWN_SPEED_MULT;made++}fx.push({kind:'tombPortal',x:tomb.x,y:tomb.y-6,t:.85,max:.85});fx.push({kind:'ring',x:tomb.x,y:tomb.y,t:.7,max:.7,color:'#9b7bff'});for(let i=0;i<10;i++){const ang=i*2.39996+.4,life=.5+(i%3)*.1;fx.push({kind:'santaSpark',x:tomb.x,y:tomb.y-10,ang,dist:18+(i%4)*10,t:life,max:life,sym:i%2?'✦':'⚡',color:i%2?'#d9b8ff':'#9ef4ff'})}}if(made){say('해골 무덤에서 꼬마 해골 출현!',1.9,true);sfx('summon',.16)}return made}
// ── v47: 🔮 저주 토템 — 전투 중 8~10초마다 주변(반경 TOTEM_CURSE_RANGE) 타워 1~2기를 4초 저주(disableTimer=4) + 보라 번개 빔 VFX ──
function totemCursePulse(tot){
 const near=towers.filter(t=>Math.hypot(t.tile.x-tot.x,t.tile.y-tot.y)<=TOTEM_CURSE_RANGE&&!(t.disableTimer>0));
 if(!near.length)return [];
 const n=Math.min(near.length,TOTEM_CURSE_MIN+Math.floor(Math.random()*(TOTEM_CURSE_MAX-TOTEM_CURSE_MIN+1))),pool=near.slice(),picked=[];
 for(let i=0;i<n;i++){const idx=Math.floor(Math.random()*pool.length);picked.push(pool.splice(idx,1)[0])}
 for(const t of picked){
  t.disableTimer=Math.max(t.disableTimer||0,TOTEM_CURSE_TIME);t.hitFx=.3;
  fx.push({kind:'totemBolt',x:tot.x,y:tot.y-30,x1:t.tile.x,y1:t.tile.y-18,seed:Math.floor(Math.random()*997),t:.6,max:.6});
  fx.push({kind:'ring',x:t.tile.x,y:t.tile.y,t:.55,max:.55,color:'#c98cff'});fx.push({kind:'ring',x:t.tile.x,y:t.tile.y-16,t:.46,max:.46,color:'#e6c2ff'});
  fx.push({kind:'flash',x:t.tile.x,y:t.tile.y-18,t:.28,max:.28,r:46,color:'#b388ff'});fx.push({kind:'pop',x:t.tile.x,y:t.tile.y-46,t:1.3,max:1.3,text:`저주 ${TOTEM_CURSE_TIME}초`,color:'#d9b8ff',size:13});
  for(let k=0;k<7;k++){const a=k*.8976+(t.tile.x%5)*.2;fx.push({kind:'santaSpark',x:t.tile.x,y:t.tile.y-18,ang:a,dist:16+(k%3)*11,t:.45+(k%2)*.08,max:.45+(k%2)*.08,sym:k%2?'✦':'✧',color:k%2?'#e6c2ff':'#9b5cff'})}
 }
 fx.push({kind:'ring',x:tot.x,y:tot.y,t:.7,max:.7,color:'#b388ff'});fx.push({kind:'flash',x:tot.x,y:tot.y-22,t:.32,max:.32,r:54,color:'#9b5cff'});
 const byType={};for(const t of picked){const nm=TOWER_SHORT[t.type]||TYPES[t.type].name;byType[nm]=(byType[nm]||0)+1}const listTxt=Object.keys(byType).map(n=>`${n} ${byType[n]}기`).join('·');sfx('stun',.14);say(`🔮 저주 토템 → ${listTxt} ${TOTEM_CURSE_TIME}초 마비!`,3.2,true);
 return picked;
}
function tickTotems(dt){
 if(!active||phase!=='combat')return;
 for(const tot of totemTiles()){
  if(tot.totemCd===undefined)tot.totemCd=TOTEM_CURSE_EVERY_MIN+Math.random()*(TOTEM_CURSE_EVERY_MAX-TOTEM_CURSE_EVERY_MIN);
  tot.totemCd-=dt;if(tot.totemCd>0)continue;
  const picked=totemCursePulse(tot);
  tot.totemCd=picked.length?TOTEM_CURSE_EVERY_MIN+Math.random()*(TOTEM_CURSE_EVERY_MAX-TOTEM_CURSE_EVERY_MIN):1.5;
 }
}
function makeSummon(kind,src){const factor=enemyFactor(),base=enemyBase(kind),maxHP=Math.max(1,Math.round(base[0]*factor*.75));const e={kind,summon:true,boss:false,hp:maxHP,maxHP,speed:(base[1]+wave*.55)*enemySpeedMult()*(.92+Math.random()*.16),gold:Math.max(1,Math.round(base[2]*killGoldMultFor())),damage:base[3],segment:src.segment,progress:src.progress,x:src.x,y:src.y,path:src.path||path,slow:0,slowTimer:0,stunTimer:0,hit:0,alive:true,walk:0,face:src.face||1};enemies.push(e);return e}
// v38: shield 30% damage reduction · kill attribution (tower MVP) · combo bonus gold accumulator
// v39: boss hit aura ring + dedicated flash · golden goblin jackpot (+150G fireworks) · achievement unlocks
function damage(e,amt,slow=0,src=null){if(!e.alive)return;if(e.kind==='shield')amt*=.7;if(src&&src.tile)src.dmg=(src.dmg||0)+amt;e.hp-=amt;e.hit=.12;e.slow=Math.max(e.slow,slow);e.slowTimer=Math.max(e.slowTimer||0,slow);
 if(e.boss&&(e.bossHitCd||0)<=0){e.bossHitCd=.30;const st=BOSS_STYLES[bossVariantOf(e)];fx.push({kind:'bossHitRing',x:e.x,y:e.y,t:.36,max:.36,color:st[1],color2:st[2],fly:!!e.flyFree});fx.push({kind:'bossHitFlash',x:e.x,y:e.y,t:.24,max:.24,color:st[2],lift:e.flyFree?62:(bossVariantOf(e)===1?60:54)})}
 if(e.hp<=0){e.alive=false;kills++;if(src&&src.tile)src.kills=(src.kills||0)+1;combo++;comboTimer=COMBO_WINDOW;comboPopSeq++;{const ct=comboTierOf(combo);if(ct>comboTier){comboTier=ct;showComboBanner()}}fxSound('reward',.19);{const baseGold=e.gold,gainGold=Math.round(baseGold*comboGoldMult(combo));comboBonusGold+=Math.max(0,gainGold-baseGold);gold+=gainGold;score+=Math.round((KILL_SCORE[e.kind]||100)*comboMult(combo));fx.push({kind:'pop',x:e.x,y:e.y-25,t:.7,max:.7,color:'#ffe5a1',text:`+${gainGold}`,minor:true})}
  if(combo>=30)unlockAchievement('combo30');
  if(e.bonus){const gg=Math.round(e.gold*comboGoldMult(combo));
   // v48: 금화 분수 파티클 + 큼직한 💰 +220G! 팝업 (보석 해금 시 💎 +2) + 금빛 폭죽
   fx.push({kind:'gemRing',x:e.x,y:e.y,t:.85,max:.85,color:'#ffe066'});fx.push({kind:'flash',x:e.x,y:e.y-16,t:.4,max:.4,r:74,color:'#ffe066'});
   for(let i=0;i<22;i++){const ang=-Math.PI/2+(i-10.5)*.15+(Math.random()-.5)*.12,dist=26+Math.random()*64;fx.push({kind:'santaSpark',x:e.x,y:e.y-16,ang,dist,t:.75+Math.random()*.5,max:1.25,sym:'🪙',color:'#ffe066'})}
   for(let i=0;i<14;i++){const ang=i*2.39996+.3,life=.55+(i%4)*.12;fx.push({kind:'fireworkShard',x:e.x,y:e.y-12,ang,dist:30+(i%5)*16,t:life,max:life,color:i%2?'#ffd24d':'#fff3b0',size:3+(i%2)})}
   const gobGem=addGems(GOBLIN_GEM),gobMsg=gobGem?`💰 황금 고블린 처치! +${gg}G · +${gobGem}💎`:`💰 황금 고블린 처치! +${gg}G`;
   fx.push({kind:'pop',x:e.x,y:e.y-64,t:2.0,max:2.0,text:gobMsg,color:'#ffe066',size:18});
   say(gobMsg,3.0,true);sfx('combo',.2);unlockAchievement('goblin')}
  if(e.abyss)unlockAchievement('abyss');
  if(e.boss){const bossGems=addGems(e.abyss?ABYSS_GEM:BOSS_GEM);if(bossGems)fx.push({kind:'pop',x:e.x,y:e.y-62,t:1.5,max:1.5,text:`💎 +${bossGems}`,color:'#9ef4ff'});}
  if(e.boss)triggerBossKill(e);}}
// v29/v31: 둔화·빙결(e.slowTimer>0) 적에게 루돌프(칼)·산타(폭탄) 피해 ×1.8 — 루돌프는 시안/금색 '빙결 분쇄!', 산타는 주황/금색 '열충격!'(플로팅 글씨는 1.2초 스로틀 + 다른 큰 스킬 텍스트가 떠 있으면 생략)
function isChilled(e){return (e.slowTimer||0)>0||e.slow>0||freezeTimer>0}
function heroDamage(e,amt,source){if(!e.alive)return 0;let dmg=amt;if(isChilled(e)&&(source==='rudolph'||source==='santa')){const rud=source==='rudolph';dmg=Math.max(1,Math.round(amt*SHATTER_MULT));for(let k=0;k<7;k++){const a=k*.8976+(Math.round(e.x*7)%10)*.1,life=.32+(k%2)*.08;fx.push({kind:'santaSpark',x:e.x,y:e.y-10,ang:a,dist:18+(k%3)*11,t:life,max:life,sym:k%2?'✦':(rud?'❄':'✧'),color:rud?(k%2?'#ffe08a':'#bff4ff'):(k%2?'#ffe08a':'#ffb15a')})}fx.push({kind:'ring',x:e.x,y:e.y,t:.38,max:.38,color:rud?'#bff4ff':'#ffb15a'});if(shatterTextCd<=0&&!fx.some(f=>f.kind==='skillText'||f.kind==='flurryText')){fx.push({kind:'skillText',style:rud?'shatter':'heat',size:SKILL_TEXT_SIZE,x:e.x,y:e.y-10,t:.8,max:.8,text:rud?'빙결 분쇄!':'열충격!'});shatterTextCd=SHATTER_TEXT_CD}}damage(e,dmg);return dmg}
function weaponMount(t){
 const k=TILE_SCALE,x=t.tile.x,top=t.tile.y-(27+t.level*8)*k;
 return {x,y:top-(t.type==='arrow'?8:t.type==='frost'?29:7)*k,length:(t.type==='sniper'?28:t.type==='cannon'?21:t.type==='arrow'?17:0)*k};
}
function targetHeight(e){const k=TILE_SCALE;return (e.flyFree?56:e.boss?33:e.kind==='tank'?22:e.kind==='runner'?14:18)*k}
function shoot(t,e){
 const v=TYPES[t.type],m=weaponMount(t),ty=e.y-targetHeight(e),crit=Math.random()<(v.crit||0),dmg=towerDamage(t)*(crit?CRIT_MULT:1)*(t.type==='sniper'&&e.boss?SNIPER_BOSS_MULT:1);
 t.aimGround={x:e.x,y:e.y,height:targetHeight(e)};t.aim=Math.atan2(ty-m.y,e.x-m.x);const cos=Math.cos(t.aim),sin=Math.sin(t.aim),dist=Math.max(0,Math.hypot(e.x-m.x,ty-m.y)-2),length=Math.min(m.length,dist),cx=m.x+cos*length,cy=m.y+sin*length;
 fxSound(t.type==='cannon'?'blast':t.type==='frost'?'reward':t.type==='sniper'?'blast':'arrow',t.type==='cannon'?.17:.12);
 sfx(t.type==='cannon'?'blast':t.type==='frost'?'frost':t.type==='sniper'?'sniper':'arrow',t.type==='cannon'?.13:.08);
 const life=t.type==='cannon'?.86:t.type==='frost'?.68:t.type==='sniper'?.52:.49;shots.push({source:{x:t.tile.x,y:t.tile.y},x:cx,y:cy,tx:e.x,ty,gy:e.y,target:e,t:life,max:life,color:v.color,type:t.type,level:t.level,aim:t.aim,crit});
 if(t.type==='cannon'){const splash=enemies.filter(target=>target.alive&&Math.hypot(target.x-e.x,target.y-e.y)<57).sort((a,b)=>(a===e?-1:b===e?1:Math.hypot(a.x-e.x,a.y-e.y)-Math.hypot(b.x-e.x,b.y-e.y))).slice(0,CANNON_MAX_TARGETS);for(const target of splash)damage(target,dmg*(target===e?1:.57),0,t)
  // v40: 화염 포탑 전방향 발사 모션 — 실제 aim(atan2) 방향 포구 섬광 + 연기 퍼프 + 반동 킥
  fx.push({kind:'cannonMuzzle',x:m.x+cos*m.length,y:m.y+sin*m.length,ang:t.aim,t:.3,max:.3,level:t.level});for(let i=0;i<3;i++){fx.push({kind:'cannonSmoke',x:m.x+cos*(m.length+4),y:m.y+sin*(m.length+4),ang:t.aim,dist:16+i*9,t:.5+i*.08,max:.5+i*.08,size:9+i*2,level:t.level,seed:i})}}else damage(e,dmg,t.type==='frost'?1.6:0,t);
 // v39: CRIT! ×2.0 — orange bold popup + spark burst + ring
 if(crit){fx.push({kind:'critText',x:e.x+(Math.random()-.5)*14,y:ty-10,t:.82,max:.82,text:'CRIT!',value:Math.round(dmg),color:'#ff9a2e'});sparks(e.x,ty,.5,8,cos,sin,'#ffb347','#fff3c4',1.15);fx.push({kind:'ring',x:e.x,y:ty,t:.36,max:.36,color:'#ffb347'})}
}
// v39: real-pixel circular range (smooth ellipse on the perspective board) + targeting priority (선두 / 강적 / 근접)
function nearestTileToPoint(x,y){let bestTile=null,min=Infinity;for(const t of tiles){const dx=x-t.x,dy=y-t.y,d=dx*dx+dy*dy;if(d<min){min=d;bestTile=t}}return bestTile}
function enemyInRange(t,e){if(!e||!e.alive)return false;return Math.hypot(e.x-t.tile.x,e.y-t.tile.y)<=towerRange(t)}
function findTarget(t){const mode=t.mode||'first';let target=null,best=0;for(const e of enemies){if(!enemyInRange(t,e))continue;if(mode==='strong'){if(!target||e.hp>target.hp)target=e}else if(mode==='near'){const d=Math.hypot(e.x-t.tile.x,e.y-t.tile.y);if(!target||d<best){best=d;target=e}}else if(!target||enemyPathRatio(e)>enemyPathRatio(target))target=e}return target}
function enemyPathRatio(e){if(e.flyFree)return Math.min(1,Math.max(0,e.flyT||0));const rp=e.path||path,last=rp.length-1;if(last<=0)return 0;const a=rp[e.segment],b=rp[e.segment+1];if(!a||!b)return 1;const d=Math.hypot(b.x-a.x,b.y-a.y)||1;return Math.min(1,(e.segment+Math.max(0,Math.min(1,e.progress/d)))/last)}
// ── v36: 전체 오토모드 (AI 자동 플레이) ─────────────────────────────
// v37: 0.3초마다 autoPlayTick이 스킬 즉시 판단 → 빈 명당 즉시 건설 → 강화(성채·저레벨 주력) → 웨이브 0 자동 시작 순으로 적극 가동한다.
// 기존 build() / upgradeTower() / upgradeCastle(true) / useSkill() / startWave()를 그대로 재사용하므로 수동 클릭과 충돌하지 않는다.
let autoBuild=false,autoSkill=false,autoTick=0,autoIdle=0,autoReadyT=0,autoStartBlocked=true,autoBuiltThisWave=0,autoUpgradedThisWave=0,autoWaveKey=-1;
const AUTO_UPGRADE_PER_WAVE=2,AUTO_SURPLUS_GOLD=350; // v59: 건설 한도 해제(골드 남으면 계속 건설) · 골드 350G↑ 강화 우선, 강화는 웨이브당 2회 — sim 20시드 오토 방치: 1~4단계 20/20·5단계 2/20·6·7단계 0/20(방치 패배 구조 유지), 패배 잔여 골드 중앙값 47/40/53G, 성채 중앙값 Lv.4
// v38: harder stages open with more gold
const STAGE_START_GOLD_STEP=150;
// v54: 건설 우선 목표 — 1~2단계 6기 · 3~4단계 8기 · 5단계 15기(명당 15칸 전부) · 6단계 6기 · 7단계 7기.
//  winsim(시드 1~30·31~60, 60판)에서 5·6·7단계 승률이 건강하게 유지되는 가장 넓은 값으로 실측 선택:
//  5단계 15기 46/60(77%) · 6단계 6기 47/60(78%) · 7단계 7기 46/60(77%) — 5단계 8기 36/60 · 6단계 7기 28/60 · 7단계 8기 33/60로 떨어진다
const autoBuildTarget=()=>99;/* v56: 골드 남으면 명당 빈 땅에 계속 건설(웨이브당 2기·강화 수동 유지) — sim 20시드: 오토 방치 1~4 전승·5~7 전패 유지 */
const AUTO_INTERVAL=.3,AUTO_CYCLE=['arrow','frost','cannon','sniper'],AUTO_PRIME_COV=1,AUTO_READY_MAX=.8,
 AUTO_HERO_MIN_ENEMIES=5,AUTO_HERO_PATH_RATIO=.60,AUTO_BURST_MIN_ENEMIES=7,AUTO_BURST_PATH_RATIO=.65;
// v54: 명당 기준은 가장 긴 사거리(저격탑 112px) — 궁수 사거리(102px) 밖이라 놀던 길 주변 땅까지 채운다
const AUTO_PRIME_RANGE=Math.max(...Object.values(TYPES).map(t=>t.range));
// v40: 건설 오토 스마트 타겟팅 — 룬 저격탑→강적(strong), 화염 포탑·서리 첨탑·수정 궁수→선두(first), 적이 위험할 때는 근접(near)
const AUTO_DANGER_RATIO=.7;
function autoApplyTargeting(){let danger=false;for(const e of enemies){if(e.alive&&enemyPathRatio(e)>=AUTO_DANGER_RATIO){danger=true;break}}for(const t of towers){t.mode=t.type==='sniper'?'strong':danger?'near':'first'}return danger}
// 사거리(육각 칸 수) 안에 들어오는 길 타일 수 — 클수록 적이 오래 머무는 명당
function allPathTiles(){const seen=new Set(),out=[];for(const p of (paths.length?paths.flat():path))if(!seen.has(p)){seen.add(p);out.push(p)}return out}
function roadCoverage(tile,type='arrow'){const range=typeof type==='number'?type:TYPES[type].range;let n=0;for(const p of allPathTiles())if(Math.hypot(tile.x-p.x,tile.y-p.y)<=range)n++;return n}
function emptyBuildTiles(){return tiles.filter(t=>!t.road&&!t.deco&&!towers.some(w=>w.tile===t))}
// v53 #7: 오토 건설은 적의 관문 타일과 바로 위/아래 라벨 영역(육각 1칸 이웃)을 피한다 — 수동 건설은 그대로 허용
function gateBlockedTileSet(){const out=new Set();{const ct=path&&path.at(-1);if(ct){out.add(ct);for(const [dc,dr] of [[0,-1],[-1,-1],[1,-1],[-1,0],[1,0]]){const t=find(ct.c+dc,ct.r+dr);if(t&&!t.road)out.add(t)}}}/* v55 D17: 성채 뒤 가림 영역 오토 건설 금지 */for(const gp of (paths.length?paths:[path])){const g=gp&&gp[0];if(!g)continue;out.add(g);for(const [dc,dr] of [[0,-1],[0,1]]){const t=find(g.c+dc,g.r+dr);if(t&&!t.road)out.add(t)}const lp=gateLabelPos(g),lt=nearestTileToPoint(lp.x,lp.y);if(lt)out.add(lt)}return out}
function autoBuildTiles(){const blocked=gateBlockedTileSet();return emptyBuildTiles().filter(t=>!blocked.has(t))}
// v37 균형 조합: 지금 골드로 지을 수 있는 타입 중 가장 적게 지은 것(동률이면 arrow → frost → cannon → sniper). 하나도 못 지으면 null.
function autoNextType(){const counts={arrow:0,frost:0,cannon:0,sniper:0};for(const t of towers)counts[t.type]=(counts[t.type]||0)+1;let best=null;for(const type of AUTO_CYCLE){if(gold<towerBuildCost(type))continue;if(!best||counts[type]<counts[best])best=type}return best}
function bestAutoTile(type){let best=null,bestCov=0;for(const tile of autoBuildTiles()){const cov=roadCoverage(tile,type);if(cov>bestCov){bestCov=cov;best=tile}}return best}
function anyAutoTile(type){return bestAutoTile(type)||autoBuildTiles().slice().sort((a,b)=>roadCoverage(b,type)-roadCoverage(a,type))[0]||null}
function bestPrimeTile(){let best=null,bc=0;for(const tile of autoBuildTiles()){const cov=roadCoverage(tile,AUTO_PRIME_RANGE);if(cov>bc){bc=cov;best=tile}}return best}
// v54 명당 = 최대 사거리(AUTO_PRIME_RANGE) 안에 길 타일이 1칸 이상(roadCoverage ≥ 1) 들어오는 빈 건설 타일
function autoPrimeSpots(){return autoBuildTiles().filter(t=>roadCoverage(t,AUTO_PRIME_RANGE)>=AUTO_PRIME_COV).length}
function autoUpgradeTarget(){const cap=maxLevelFor();let best=null;for(const t of towers){if(t.level>=cap)continue;if(!best||t.level<best.level||(t.level===best.level&&towerDamage(t)>towerDamage(best)))best=t}return best}
function autoSkillReady(k){if(!skills[k]||heroCd[k]>0)return false;if((k==='santa'||k==='rudolph')&&!christmasEnabled)return false;return gold>=skillCost(k)}
function autoEconomyTick(){
 // v59: 건설 한도 해제 — 골드가 남으면 빈 타일에 계속 건설하고, 골드 350G↑이면 타워·성채 강화를 먼저 한다(강화 웨이브당 2회).
 //  성채 HP 70%↓이면 성채 강화 우선, 그 외 가장 싼 타워 강화, 타워 강화 불가 시 성채 강화. 보석이 남으면 웨이브 시작 전 영웅 강화도 오토.
 const wk=phase==='ready'&&wave===0?0:wave;
 if(autoWaveKey!==wk){autoWaveKey=wk;autoBuiltThisWave=0;autoUpgradedThisWave=0}
 if(heroUpgradeAllowed()&&stage5Unlocked()&&heroGemAffordable()){
  let bk=null,bc=Infinity;for(const k of HERO_KEYS){if(heroLv[k]<HERO_MAX_LV&&gems>=heroUpgradeCost(k)&&heroUpgradeCost(k)<bc){bc=heroUpgradeCost(k);bk=k}}
  if(bk&&upgradeHero(bk))return true;
 }
 const tryUpgrade=()=>{
  if(autoUpgradedThisWave>=AUTO_UPGRADE_PER_WAVE)return false;
  if(hp<=castleMaxHP()*0.7&&castleLevel<maxLevelFor()&&gold>=castleUpgradeCost()&&upgradeCastle(true)){autoUpgradedThisWave++;return true}
  const t=cheapestUpgradeTarget();
  if(t&&gold>=costToUpgrade(t)&&upgradeTower(t)){autoUpgradedThisWave++;return true}
  if(castleLevel<maxLevelFor()&&gold>=castleUpgradeCost()&&upgradeCastle(true)){autoUpgradedThisWave++;return true}
  return false;
 };
 const tryBuild=()=>{
  const nextType=autoNextType();if(!nextType)return false;
  const spot=bestAutoTile(nextType)||autoBuildTiles().slice().sort((a,b)=>roadCoverage(b,nextType)-roadCoverage(a,nextType))[0]||null;
  if(spot&&build(spot,nextType)){autoBuiltThisWave++;return true}
  return false;
 };
 if(gold>=AUTO_SURPLUS_GOLD&&tryUpgrade())return true;
 return tryBuild()||tryUpgrade();
}
function autoSkillTick(){
 if(!active||phase!=='combat')return false;
 const alive=enemies.filter(e=>e.alive);
 if(!alive.length)return false;
 const maxRatio=alive.reduce((m,e)=>Math.max(m,enemyPathRatio(e)),0);
 // v37 비상: 적이 경로 55% 이상 진행하거나 6마리 이상 몰리면 freeze → burst 즉시 발동
 if(maxRatio>=AUTO_BURST_PATH_RATIO||alive.length>=AUTO_BURST_MIN_ENEMIES){
  for(const k of ['freeze','burst'])if(autoSkillReady(k)){useSkill(k);return true}
 }
 // v37 영웅: 보스 등장 또는 적 2마리 이상(또는 경로 45% 이상 진행) → 출격 중 영웅이 없으면 rudolph → santa → dragon 순차 발동
 if(!activeHero()&&(alive.some(e=>e.boss)||alive.length>=AUTO_HERO_MIN_ENEMIES||maxRatio>=AUTO_HERO_PATH_RATIO)){
  for(const k of ['rudolph','santa','dragon'])if(autoSkillReady(k)){useSkill(k);return true}
 }
 return false;
}
// v52: 🎁 대박 보물상자 — autoBuild ON이면 4틱(1.2초) 뒤 놓치지 않게 자동 수확
function autoBonusChestTick(){if(!autoBuild)return false;const bc=bonusChestTiles()[0];if(!bc)return false;bc.bonusAge=(bc.bonusAge||0)+1;if(bc.bonusAge>=BONUS_CHEST_AUTO_TICKS)return removeDeco(bc);return false}
function autoPlayTick(){
 if((!autoBuild&&!autoSkill)||paused||userPaused||!canPlay())return false;
 autoApplyTargeting();
 const bonusAct=autoBonusChestTick();
 // v37: 스킬 조건을 먼저 보고(골드가 밀려도 조건이 맞으면 즉시 발동) 이어서 건설·강화를 본다.
 const skilled=autoSkill?autoSkillTick():false;
 const econ=autoBuild?autoEconomyTick():false;
 let acted=skilled||econ||bonusAct;
 // v37: 웨이브 0 준비 중에는 건설 후 0.8초 안에 바로 첫 웨이브를 시작한다.
 if(autoBuild&&!active&&phase==='ready'&&wave===0&&!autoStartBlocked){ // v48: 새 단계 진입 직후에는 수동 '전투 시작'을 기다린다
  const buildable=autoPrimeSpots()>0&&autoNextType()!==null&&(towers.length<autoBuildTarget()||towers.every(t=>t.level>=maxLevelFor())); // v54: 명당이 남고 건설 목표 전이거나 모두 만렙이면 계속 건설(최대 AUTO_READY_MAX 만큼 준비 후 시작)
  if(!buildable||autoReadyT>=AUTO_READY_MAX-AUTO_INTERVAL){startWave();acted=true}
  autoReadyT+=AUTO_INTERVAL;
 }else autoReadyT=0;
 if(acted)autoIdle=0;else autoIdle++;
 return acted;
}
// ── v38: stage-unlocked enemy powers + boss unique patterns ──
// v39: healer 12→9% (stage 4 easing) · knight 54/88 · kings & bosses strike nearby towers → 6s breakdown (repair 25G) · abyss boss chain dark lightning
const SHIELD_DR=.7,HEALER_RADIUS=110,HEALER_CD=3.5,HEALER_HEAL_PCT=.09,KNIGHT_ENRAGE_HP=.5,KNIGHT_ENRAGE_MULT=88/54;
// v47: 어둠의 군주 강화 — 최대 HP +40%, 해골 소환 5.2초(≈26% 단축), 한 번에 꼬마 해골 3~4마리
const GOLEM_SLOW_CD=6,GOLEM_SLOW_RADIUS=110,GOLEM_SLOW_TIME=2.5,LICH_HP_MULT=1.4,LICH_SUMMON_CD=5.2,LICH_SUMMON_MIN=3,LICH_SUMMON_MAX=4,BEAM_CD=5,BEAM_STUN_TIME=1.8;
const KNIGHT_ATTACK_CD=2.4,KNIGHT_ATTACK_RADIUS=86,BOSS_ATTACK_RADIUS=96;
function nearestTowerInRange(e,radius){let best=null,min=Infinity;for(const t of towers){const d=Math.hypot(t.tile.x-e.x,t.tile.y-e.y);if(d<=radius&&d<min){min=d;best=t}}return best}
// v61: 보스 타워 공격 모션 — 타격 순간 타워 쪽으로 돌진(런지) + 회전 + 참격 아크. 피해/파괴 규칙은 기존 bossStrikeTower 유지
const BOSS_ATK_TIME=.6;
function bossAttackMotion(e,t){if(!e||!t)return null;const dx=t.tile.x-e.x,dy=t.tile.y-e.y,d=Math.hypot(dx,dy)||1;e.atkT=BOSS_ATK_TIME;e.atkDx=dx/d;e.atkDy=dy/d;e.atkTx=t.tile.x;e.atkTy=t.tile.y;e.face=dx<0?-1:1;fx.push({kind:'bossSlash',x:t.tile.x,y:t.tile.y-18,dir:e.face,t:.42,max:.42,color:(BOSS_STYLES[bossVariantOf(e)]||[])[1]||'#ffd24d'});return t}
function disableTower(t,time=TOWER_DISABLE_TIME){if(!t)return;t.disableTimer=Math.max(t.disableTimer||0,time);t.hitFx=.3}
// ── v46: 보스 4종의 타워 타격 단계별 차등 — 1~2단계 6초 고장만 / 3~4단계 6초+레벨 -1(Lv.1은 고장만) / 5~7단계 6초+레벨 -1+Lv.1 완전 파괴 ──
function destroyTower(t,explode=true){if(!t)return false;const idx=towers.indexOf(t);if(idx<0)return false;towers.splice(idx,1);if(selectedTower===t){selectedTower=null;selectedTile=null}const x=t.tile.x,y=t.tile.y;if(explode){fx.push({kind:'flash',x,y:y-12,t:.4,max:.4,r:74,color:'#ffb066'});fx.push({kind:'ring',x,y,t:.7,max:.7,color:'#ff8a5a'});fx.push({kind:'ring',x,y,t:.5,max:.5,color:'#ffe2a8'});for(let i=0;i<12;i++){const a=i*2.39996+.3,life=.5+(i%3)*.12;fx.push({kind:'fireworkShard',x,y:y-12,ang:a,dist:26+(i%4)*14,t:life,max:life,color:i%2?'#ffb066':'#ffe2a8',size:3+(i%2)})}for(let i=0;i<2;i++)fx.push({kind:'stepDust',x:x+(i?9:-9),y:y+2,t:.5+i*.06,max:.5+i*.06,seed:i+1,dir:i?1:-1});shakeScreen(3.4,.32);sfx('blast',.2);say('💥 타워가 파괴되었습니다!',2.4,true)}sync();return true}
function bossStrikeTower(t,time=TOWER_DISABLE_TIME){
 if(!t||!towers.includes(t))return null;
 const x=t.tile.x,y=t.tile.y;
 if(mapIndex<BOSS_DOWNGRADE_FROM){disableTower(t,time);return 'disable'}
 if(mapIndex<BOSS_DESTROY_FROM){if(t.level>1){t.level--;t.invested=Math.max(0,towerInvested(t));t.hitFx=.3;fx.push({kind:'pop',x,y:y-34,t:1.2,max:1.2,text:`${TYPES[t.type].name} Lv.${t.level} ↓`,color:'#ffb07a'});fx.push({kind:'ring',x,y,t:.5,max:.5,color:'#ff9a6a'});disableTower(t,time);say(`⚠️ ${TYPES[t.type].name} Lv.${t.level}로 강등 · 6초 고장!`,1.9,true);sync();return 'downgrade'}disableTower(t,time);return 'disable'}
 if(t.level<=1){destroyTower(t,true);return 'destroy'}
 t.level--;t.invested=Math.max(0,towerInvested(t));t.hitFx=.3;fx.push({kind:'pop',x,y:y-34,t:1.2,max:1.2,text:`${TYPES[t.type].name} Lv.${t.level} ↓`,color:'#ffb07a'});fx.push({kind:'ring',x,y,t:.5,max:.5,color:'#ff9a6a'});disableTower(t,time);say(`⚠️ ${TYPES[t.type].name} Lv.${t.level}로 강등 · 6초 고장!`,1.9,true);sync();return 'downgrade';
}
function healerPulse(e){let healed=0;for(const o of enemies){if(!o.alive)continue;if(o!==e&&Math.hypot(o.x-e.x,o.y-e.y)>HEALER_RADIUS)continue;if(o.hp>=o.maxHP)continue;const h=Math.max(1,Math.round(o.maxHP*HEALER_HEAL_PCT));o.hp=Math.min(o.maxHP,o.hp+h);o.healed=.3;healed++;fx.push({kind:'healSpark',x:o.x,y:o.y+2,sym:'✚',color:'#8ef0a8',t:.6,max:.6})}fx.push({kind:'healRing',x:e.x,y:e.y,r:HEALER_RADIUS,t:.65,max:.65});if(healed)sfx('healPulse',.12);return healed}
function golemSlowPulse(e){let n=0;for(const t of towers){if(Math.hypot(t.tile.x-e.x,t.tile.y-e.y)>GOLEM_SLOW_RADIUS)continue;t.slowTimer=GOLEM_SLOW_TIME;n++;fx.push({kind:'ring',x:t.tile.x,y:t.tile.y,t:.6,max:.6,color:'#9fe8ff'})}const hit=nearestTowerInRange(e,BOSS_ATTACK_RADIUS)||towers.find(t=>Math.hypot(t.tile.x-e.x,t.tile.y-e.y)<=GOLEM_SLOW_RADIUS)||null;if(hit){bossAttackMotion(e,hit);bossStrikeTower(hit);fx.push({kind:'bossStrike',x:hit.tile.x,y:hit.tile.y-16,t:.44,max:.44,color:'#8fe6ff',color2:'#ffffff'});fx.push({kind:'flash',x:hit.tile.x,y:hit.tile.y-16,t:.3,max:.3,r:52,color:'#c9f6ff'});for(let k=0;k<8;k++){const a=k*.785+(hit.tile.x%5)*.1;fx.push({kind:'santaSpark',x:hit.tile.x,y:hit.tile.y-16,ang:a,dist:18+(k%3)*10,t:.42+(k%2)*.08,max:.42+(k%2)*.08,sym:k%2?'❄':'✦',color:k%2?'#d6f7ff':'#8fe6ff'})}}fx.push({kind:'frostSlowRing',x:e.x,y:e.y,r:GOLEM_SLOW_RADIUS,t:.9,max:.9});fx.push({kind:'ring',x:e.x,y:e.y,t:.7,max:.7,color:'#bfeaff'});shakeScreen(2,.2);if(n||hit)say('서리 거인 · 냉기 폭풍!',1.8,true);sfx('frost',.16);return n}
function lichSummonPulse(e){fx.push({kind:'summonCircle',x:e.x,y:e.y,t:.95,max:.95});fx.push({kind:'ring',x:e.x,y:e.y,t:.75,max:.75,color:'#ecc4ff'});const made=[],sc=LICH_SUMMON_MIN+Math.floor(Math.random()*(LICH_SUMMON_MAX-LICH_SUMMON_MIN+1));for(let i=0;i<sc;i++){const s=makeSummon('grunt',e);s.x=e.x+((i%2?1:-1)*(13+i*7));s.y=e.y+((i%3)*5);made.push(s)}const hit=nearestTowerInRange(e,BOSS_ATTACK_RADIUS);if(hit){bossAttackMotion(e,hit);bossStrikeTower(hit);fx.push({kind:'bossStrike',x:hit.tile.x,y:hit.tile.y-16,t:.44,max:.44,color:'#c98cff',color2:'#ecc4ff'});fx.push({kind:'flash',x:hit.tile.x,y:hit.tile.y-16,t:.3,max:.3,r:48,color:'#e6c2ff'})}for(let k=0;k<10;k++){const a=k*.628+e.x*.01;fx.push({kind:'santaSpark',x:e.x,y:e.y-14,ang:a,dist:22+(k%4)*12,t:.55+(k%3)*.1,max:.55+(k%3)*.1,sym:k%2?'✦':'✧',color:k%2?'#ecc4ff':'#c98cff'})}shakeScreen(1.8,.18);say('어둠의 군주 · 해골 소환!',1.8,true);sfx('summon',.16);return made}
function jaeBeamPulse(e){if(!towers.length)return null;let best=null,min=Infinity;for(const t of towers){const d=Math.hypot(t.tile.x-e.x,t.tile.y-e.y);if(d<min){min=d;best=t}}if(!best)return null;best.stunTimer=BEAM_STUN_TIME;bossAttackMotion(e,best);bossStrikeTower(best);fx.push({kind:'sunglassesBeam',x:e.x,y:e.y-26,x1:best.tile.x,y1:best.tile.y-18,t:1.05,max:1.05});fx.push({kind:'flash',x:e.x,y:e.y-26,t:.3,max:.3,r:36,color:'#ffe27a'});fx.push({kind:'flash',x:best.tile.x,y:best.tile.y-18,t:.34,max:.34,r:58,color:'#fff3b0'});fx.push({kind:'ring',x:best.tile.x,y:best.tile.y,t:.7,max:.7,color:'#ffd24d'});fx.push({kind:'ring',x:best.tile.x,y:best.tile.y,t:.5,max:.5,color:'#fff3b0'});for(let k=0;k<10;k++){const a=k*.628+.2;fx.push({kind:'santaSpark',x:best.tile.x,y:best.tile.y-18,ang:a,dist:18+(k%3)*12,t:.5+(k%2)*.1,max:.5+(k%2)*.1,sym:k%2?'✦':'✧',color:k%2?'#fff3b0':'#ffd24d'})}shakeScreen(1.8,.18);say('JAEYEONG84 · 황금 선글라스 빔!',1.8,true);sfx('stun',.16);return best}
// v39: 심연의 마왕 — chain dark lightning strikes 1~2 towers (6s breakdown)
function abyssStrikePulse(e){if(!towers.length)return [];const near=towers.filter(t=>Math.hypot(t.tile.x-e.x,t.tile.y-e.y)<=ABYSS_STRIKE_RADIUS);const n=(near.length||towers.length)>=2&&Math.random()<.5?2:1,picked=[],pool=(near.length?near:towers).slice();for(let i=0;i<n&&pool.length;i++){const idx=Math.floor(Math.random()*pool.length);picked.push(pool.splice(idx,1)[0])}
 for(const t of picked){bossAttackMotion(e,t);bossStrikeTower(t);fx.push({kind:'abyssBolt',x:e.x,y:e.y-20,x1:t.tile.x,y1:t.tile.y-18,seed:Math.floor(Math.random()*997),t:.55,max:.55,color:'#ff4d7a',color2:'#b44dff'});fx.push({kind:'flash',x:t.tile.x,y:t.tile.y-18,t:.32,max:.32,r:56,color:'#d98cff'});fx.push({kind:'ring',x:t.tile.x,y:t.tile.y,t:.6,max:.6,color:'#ff5a8a'});fx.push({kind:'ring',x:t.tile.x,y:t.tile.y,t:.42,max:.42,color:'#c98cff'});for(let k=0;k<9;k++){const a=k*.6976+(t.tile.x%3)*.2;fx.push({kind:'santaSpark',x:t.tile.x,y:t.tile.y-18,ang:a,dist:18+(k%3)*12,t:.45+(k%2)*.08,max:.45+(k%2)*.08,sym:k%2?'⚡':'✦',color:k%2?'#ff7aa8':'#c98cff'})}}
 shakeScreen(2.8,.26);sfx('stun',.18);sfx('skill',.12);say(`${ABYSS_NAME} · 암흑 낙뢰!`,1.8,true);return picked}
// v39: 암흑 기사 — lunges at a nearby tower and slashes it dark (6s breakdown)
function knightAttackPulse(e,t){if(!t)return null;disableTower(t);e.lungeT=KNIGHT_LUNGE_TIME;fx.push({kind:'knightSlash',x:t.tile.x,y:t.tile.y-16,dir:e.face||1,t:.38,max:.38});fx.push({kind:'flash',x:t.tile.x,y:t.tile.y-16,t:.26,max:.26,r:40,color:'#ff5a6a'});fx.push({kind:'ring',x:t.tile.x,y:t.tile.y,t:.48,max:.48,color:'#ff3d4a'});for(let k=0;k<6;k++){const a=k*1.047+(e.x*.01);fx.push({kind:'santaSpark',x:t.tile.x,y:t.tile.y-14,ang:a,dist:16+(k%3)*10,t:.4,max:.4,sym:k%2?'✧':'✦',color:k%2?'#ff7a6a':'#6a1030'})}say('암흑 기사 · 타워 강타!',1.5,true);sfx('stun',.1);shakeScreen(1.5,.14);return t}
// ── v46: 🌪️ 천재지변 4종 — 웨이브당 단계별 스케일(1~2단계 0 / 3~4단계 1 / 5~6단계 2 / 7단계 3) + 2.5~3초 예고 ──
// v48: 천재지변은 🕳️ 싱크홀 하나만 — 낙뢰·유성·돌풍 3종 제거(아군 스킬과 혼동 방지)
const DISASTER_KINDS=['sinkhole'],DISASTER_LABEL={sinkhole:'싱크홀'},DISASTER_WARN=2.7,SINKHOLE_WARN=3,SINKHOLE_COST=50;
// ── v47/v48: 싱크홀 전용 노박스 상단 중앙 예고 배너(2.6s) + 화면 VFX ──
const DISASTER_BANNER_TIME=2.6,DISASTER_BANNER_TEXT={sinkhole:'🕳️ 싱크홀 발생!'};
let disasterMax=0,disasterCount=0,disasterTimer=0,disasterPending=null,disasterSeq=0,disasterBannerT=0,disasterScreen=null;
// ── v47/v48: 싱크홀 빈도 — 웨이브당 최대 1회 + 발생 후 2웨이브 쿨타임(3웨이브 뒤 해금) ──
let sinkholeWave=-9,sinkholeUnlockWave=0;
function sinkholeReady(){return towers.length>0&&wave>=sinkholeUnlockWave}
function pickDisasterKind(pool){return pool[0]}
// v48: 황금 고블린 등장 노박스 상단 배너(2.4s) — 천재지변 배너와 같은 자리, 황금색
function showGoblinBanner(text){if(bossWarnT>0||castleWarnT>0)return;hideComboBanner();hideDisasterBanner();/* v58: 배너 한 번에 하나만 */const el=$('goblinWarn');goblinBannerT=GOBLIN_BANNER_TIME;goblinBannerSeq++;if(!el)return;el.hidden=false;el.textContent=text;if(el.dataset){el.dataset.on='1';el.dataset.seq=String(goblinBannerSeq)}if(typeof el.animate==='function'){try{el.animate([{opacity:0,transform:'translate(-50%,-50%) scale(.7)'},{opacity:1,transform:'translate(-50%,-50%) scale(1.08)',offset:.14},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.24},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.82},{opacity:0,transform:'translate(-50%,-50%) scale(1.04)'}],{duration:GOBLIN_BANNER_TIME*1000,easing:'ease-out'})}catch{}}}
function hideGoblinBanner(){goblinBannerT=0;const el=$('goblinWarn');if(el){el.hidden=true;if(el.dataset)el.dataset.on='0'}}
function showDisasterBanner(kind){if(bossWarnT>0||castleWarnT>0)return;hideComboBanner();hideGoblinBanner();/* v58: 배너 한 번에 하나만 */const el=$('disasterWarn');disasterBannerT=DISASTER_BANNER_TIME;if(!el)return;el.hidden=false;el.textContent=DISASTER_BANNER_TEXT[kind]||DISASTER_LABEL[kind]||'';if(el.dataset){el.dataset.on='1';el.dataset.kind=kind||''}if(typeof el.animate==='function'){try{el.animate([{opacity:0,transform:'translate(-50%,-50%) scale(.7)'},{opacity:1,transform:'translate(-50%,-50%) scale(1.08)',offset:.14},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.24},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.82},{opacity:0,transform:'translate(-50%,-50%) scale(1.04)'}],{duration:DISASTER_BANNER_TIME*1000,easing:'ease-out'})}catch{}}}
function hideDisasterBanner(){disasterBannerT=0;const el=$('disasterWarn');if(el){el.hidden=true;if(el.dataset)el.dataset.on='0'}}
function tickDisasterVfx(dt,rdt=dt){if(goblinBannerT>0){goblinBannerT=Math.max(0,goblinBannerT-rdt);if(goblinBannerT===0)hideGoblinBanner()}if(disasterBannerT>0){disasterBannerT=Math.max(0,disasterBannerT-rdt);if(disasterBannerT===0)hideDisasterBanner()}if(disasterScreen){disasterScreen.t+=rdt;if(disasterScreen.t>=disasterScreen.max)disasterScreen=null}}
function disasterMaxFor(i=mapIndex){return i<4?0:i<=5?2:3} // v48: 1~4단계 0회 · 5~6단계 최대 2회 · 7단계 최대 3회
function resetDisasterWave(){disasterMax=disasterMaxFor();disasterCount=0;disasterPending=null;disasterBannerT=0;disasterScreen=null;disasterTimer=disasterMax>0?3.2+Math.random()*2.5:0}
function restoreCollapsedHoles(){let n=0;for(const t of tiles){if(t.collapsedHole){t.collapsedHole=false;n++;fx.push({kind:'ring',x:t.x,y:t.y,t:.55,max:.55,color:'#ffe2a8'})}}return n}
function beginDisaster(kind=null){
 if(!canPlay()||!active||phase!=='combat')return null;
 if(kind){if(kind!=='sinkhole'||!towers.length)return null} // v48: 싱크홀만 — 낙뢰·유성·돌풍 제거
 else{if(!sinkholeReady())return null;kind='sinkhole'}
 disasterSeq++;
 const p={kind:'sinkhole',warnT:SINKHOLE_WARN,warnMax:SINKHOLE_WARN,id:disasterSeq};
 sinkholeWave=wave;sinkholeUnlockWave=wave+3;const t=towers[Math.floor(Math.random()*towers.length)];p.tower=t;p.tile=t.tile;say('⚠️ 싱크홀 3s! 50G 보강',3,true,'gold');
 showDisasterBanner('sinkhole');disasterPending=p;return p;
}
function reinforceTower(t=selectedTower){const p=disasterPending;if(!p||p.kind!=='sinkhole'||!t||p.tower!==t)return false;if(!canPlay())return false;if(gold<SINKHOLE_COST){sayUser(`보강비가 부족합니다 (필요 ${SINKHOLE_COST}G)`,1.8);sync();return false}gold-=SINKHOLE_COST;disasterPending=null;const x=t.tile.x,y=t.tile.y;fx.push({kind:'flash',x,y:y-12,t:.34,max:.34,r:56,color:'#ffe9a0'});fx.push({kind:'ring',x,y,t:.55,max:.55,color:'#ffd97a'});for(let i=0;i<8;i++){const a=i*.785+.4,life=.45;fx.push({kind:'santaSpark',x,y:y-10,ang:a,dist:18+(i%3)*10,t:life,max:life,sym:'✦',color:'#ffe28a'})}sfx('build',.18);say('🛠️ 싱크홀 보강 완료! 타워를 지켰습니다',2.2,true);sync();return true}
function resolveDisaster(p){
 if(!p)return;
 const kind=p.kind;
 if(kind==='sinkhole'){const t=p.tower;if(t&&towers.includes(t)){towers.splice(towers.indexOf(t),1);if(selectedTower===t){selectedTower=null;selectedTile=null}const x=t.tile.x,y=t.tile.y;t.tile.collapsedHole=true;fx.push({kind:'flash',x,y:y-8,t:.42,max:.42,r:78,color:'#ff7a5a'});fx.push({kind:'ring',x,y,t:.75,max:.75,color:'#ff8a5a'});fx.push({kind:'ring',x,y,t:.55,max:.55,color:'#2a1a1a'});for(let i=0;i<12;i++){const a=i*2.39996+.2,life=.55+(i%3)*.12;fx.push({kind:'stepDust',x,y:y-4,ang:a,dist:20+(i%4)*12,t:life,max:life,seed:i,dir:i%2?1:-1})}disasterScreen={kind:'sinkhole',t:0,max:1.15,x,y};shakeScreen(4.2,.36);sfx('blast',.24);say('🕳️ 싱크홀! 타워 함몰 · 다음 웨이브 복구',2.6,true);sync()}
  return}
}
function tickDisaster(dt,rdt=dt){
 if(disasterMax<=0)return;
 if(disasterPending){disasterPending.warnT-=rdt;if(disasterPending.warnT<=0){const p=disasterPending;disasterPending=null;resolveDisaster(p)}return}
 if(disasterCount<disasterMax){disasterTimer-=dt;if(disasterTimer<=0){if(beginDisaster())disasterCount++;disasterTimer=6.5+Math.random()*6}}
}
// ── v48: 황금 고블린 자유 도주 AI — 경로 무시, 맵 전체 타일 사이를 가로·세로·대각 지그재그로 톡톡 튀며 10~12초간 도주, 못 잡으면 황금 포탈로 도망(피해 0) ──
function freeGoblinPick(e){const cand=tiles.filter(t=>!t.castle);if(!cand.length)return {x:e.x,y:e.y};e.gobPickN=(e.gobPickN||0)+1;const wantH=e.gobPickN%2===0;let fallback=null;
 for(let k=0;k<24;k++){const t=cand[Math.floor(Math.random()*cand.length)];const dx=t.x-e.x,dy=t.y-e.y,d=Math.hypot(dx,dy);if(d<70)continue;if(!fallback)fallback=t;const dirOK=wantH?Math.abs(dx)>=Math.abs(dy)*.8:Math.abs(dy)>=Math.abs(dx)*.8;if(dirOK)return t}
 return fallback||cand[Math.floor(Math.random()*cand.length)]}
function tickFreeGoblin(e,dt){e.freeT=(e.freeT||0)+dt;
 if(e.freeT>=(e.freeLife||GOBLIN_LIFE_MAX)){e.alive=false;fx.push({kind:'goblinPortal',x:e.x,y:e.y,t:.95,max:.95});fx.push({kind:'pop',x:e.x,y:e.y-40,t:1.6,max:1.6,text:'💨 황금 고블린 도주!',color:'#ffe066',size:20});say('💨 황금 고블린 도주!',2.2,true);sfx('stun',.12);return}
 const blocked=freezeTimer>0||e.stunTimer>0,spdMul=blocked?0:e.slow>0?.49:1;if(spdMul<=0)return;
 if(e.freeTx===null||e.freeTx===undefined||Math.hypot(e.freeTx-e.x,e.freeTy-e.y)<9){const t=freeGoblinPick(e);e.freeTx=t.x+(Math.random()*14-7);e.freeTy=t.y+(Math.random()*10-5)}
 const dx=e.freeTx-e.x,dy=e.freeTy-e.y,d=Math.hypot(dx,dy)||1,step=Math.min(d,dt*e.speed*spdMul);
 e.x+=dx/d*step;e.y+=dy/d*step;e.walk=(e.walk||0)+step;e.hopT=(e.hopT||0)+dt*spdMul;
 if(dx<-0.5)e.face=-1;else if(dx>0.5)e.face=1}
function tickEnemyPowers(dt){
 for(const e of enemies){
  if(!e.alive)continue;
  if(e.kind==='healer'){e.healCd=(e.healCd??HEALER_CD)-dt;if(e.healCd<=0){e.healCd=HEALER_CD;healerPulse(e)}}
  if(e.kind==='knight'&&!e.enraged&&e.hp<=e.maxHP*KNIGHT_ENRAGE_HP){e.enraged=true;fx.push({kind:'enrageRing',x:e.x,y:e.y,t:.55,max:.55,color:'#ff4a3a'});fx.push({kind:'ring',x:e.x,y:e.y,t:.45,max:.45,color:'#ff7a5a'});say('암흑 기사 · 광폭화 돌진!',1.6,true);sfx('stun',.12)}
  if(e.kind==='knight'){e.lungeT=Math.max(0,(e.lungeT||0)-dt);e.atkCd=(e.atkCd??KNIGHT_ATTACK_CD)-dt;if(e.atkCd<=0){const t=nearestTowerInRange(e,KNIGHT_ATTACK_RADIUS);if(t){e.atkCd=KNIGHT_ATTACK_CD;knightAttackPulse(e,t)}else e.atkCd=.3}}
  if(e.boss){e.atkT=Math.max(0,(e.atkT||0)-dt);e.patternCd=(e.patternCd??4.5)-dt;if(e.patternCd<=0){const vi=bossVariantOf(e);if(vi===3){e.patternCd=ABYSS_STRIKE_CD;abyssStrikePulse(e)}else if(vi===1){e.patternCd=GOLEM_SLOW_CD;golemSlowPulse(e)}else if(vi===2){e.patternCd=LICH_SUMMON_CD;lichSummonPulse(e)}else{e.patternCd=BEAM_CD;jaeBeamPulse(e)}}}
 }
}
function tick(dt,rdt=dt){if(paused||userPaused||!canPlay())return;
 // v29: hero cooldowns, hero-combo window, kill-combo timer & shatter text throttle run on real game time (paused stops)
 for(const k of COOLDOWN_KEYS){if(heroCd[k]>0){heroCd[k]=Math.max(0,heroCd[k]-dt);if(heroCd[k]===0&&(skills[k]||0)<1)skills[k]=Math.min(1,(skills[k]||0)+1)}}
 if(heroComboTimer>0)heroComboTimer=Math.max(0,heroComboTimer-dt);
 if(comboTimer>0){comboTimer=Math.max(0,comboTimer-dt);if(comboTimer===0){combo=0;comboTier=0}}
 if(shatterTextCd>0)shatterTextCd=Math.max(0,shatterTextCd-dt);
 // v37: 전체 오토모드 — 0.3초마다 자동 스킬·건설·강화. 일시정지·결과 화면에서는 tick()이 먼저 빠져나가 멈춘다.
 if(autoBuild||autoSkill){autoTick-=dt;if(autoTick<=0){autoTick=AUTO_INTERVAL;autoPlayTick(dt)}}
 if(!active&&phase==='ready'&&autoTimer>0){autoTimer=Math.max(0,autoTimer-dt/speed);if(autoTimer===0){startWave();return}}elapsed+=dt;noticeTimer-=rdt;if(noticeTimer<=0)tickNoticeExpire();freezeTimer=Math.max(0,freezeTimer-dt);if(active&&spawnQueue.length){spawnDelay-=dt;if(spawnDelay<=0){makeEnemy(spawnQueue.shift());spawnDelay=Math.max(.34,.75-wave*.025)}}
 // v40: skeleton tombs — every 12s of an active wave each unsealed tomb spawns one small enemy (grunt/runner) at the nearest road tile
 if(active&&phase==='combat'){tombTimer+=dt;if(tombTimer>=TOMB_SPAWN_CD){tombTimer=0;spawnFromTombs()}tickTotems(dt)}
screenShake.t=Math.max(0,screenShake.t-dt/speed);
castleHitT=Math.max(0,castleHitT-dt/speed);castleFlashT=Math.max(0,castleFlashT-dt/speed);
abyssEnterT=Math.max(0,abyssEnterT-dt/speed);abyssFlashT=Math.max(0,abyssFlashT-dt/speed);
if(bossWarnT>0){bossWarnT=Math.max(0,bossWarnT-rdt);if(bossWarnT===0)hideBossWarn()}
if(castleWarnT>0){castleWarnT=Math.max(0,castleWarnT-rdt);if(castleWarnT===0)hideCastleWarn()}
for(let e of enemies){if(!e.alive)continue;e.pt=e.pt>0?Math.max(0,e.pt-dt/speed):e.pt;e.slow=Math.max(0,e.slow-dt);e.slowTimer=Math.max(0,(e.slowTimer||0)-dt);e.stunTimer=Math.max(0,(e.stunTimer||0)-dt);if((e.burnTimer||0)>0){e.burnTimer=Math.max(0,e.burnTimer-dt);e.burnTick=(e.burnTick||0)+dt;if(e.burnTick>=.5){e.burnTick-=.5;if(e.alive){const bd=Math.max(1,Math.round((e.burnDps||0)*.5));damage(e,bd);fx.push({kind:'santaSpark',x:e.x,y:e.y-10,ang:Math.random()*6.28,dist:10,t:.4,max:.4,sym:'🔥',color:'#ff9a4d'})}}}e.hit=Math.max(0,(e.hit||0)-dt/speed);if(e.healed>0)e.healed=Math.max(0,e.healed-dt);e.bossHitCd=Math.max(0,(e.bossHitCd||0)-dt);
 if(e.flyFree){const dest=path.at(-1),blocked=(freezeTimer>0||e.stunTimer>0),spd=e.speed*(blocked?0:e.slow>0?.49:1);e.flyT=Math.min(1.001,(e.flyT||0)+dt*spd/ABYSS_FLIGHT_DIST);const q=Math.min(1,e.flyT),prevX=e.x,yEnd=dest.y-14;e.x=W*.5+Math.sin(q*Math.PI*4)*(W*.34)*(1-.26*q);e.y=ABYSS_SPAWN_Y+(yEnd-ABYSS_SPAWN_Y)*q;e.walk=(e.walk||0)+Math.abs(e.x-prevX);if(e.x-prevX<-0.5)e.face=-1;else if(e.x-prevX>0.5)e.face=1;if(q>=1){const dmg=e.damage;hp=Math.max(0,hp-dmg);waveHit=true;e.alive=false;leakCastle(e,dmg);showCastleWarn(dmg);fx.push({kind:'pop',x:dest.x,y:dest.y-104,t:1.3,max:1.3,text:`누수 -${dmg} HP`,color:'#ff9a8a',size:15});castleHitT=1.8;castleFlashT=.42;fx.push({kind:'ring',x:e.x,y:e.y,t:.5,max:.5,color:'#ff7968'});fx.push({kind:'castleHit',x:dest.x,y:dest.y-28,t:.55,max:.55});fx.push({kind:'flash',x:dest.x,y:dest.y-32,t:.34,max:.34,r:78,color:'#ff5b48'});fx.push({kind:'castleDmg',x:dest.x,y:dest.y-72,t:.95,max:.95,text:`-${dmg}`,color:'#ff6a5e'});shakeScreen(3.2,.3);fxSound('blast',.26)}continue}
 if(e.free){tickFreeGoblin(e,dt);continue} // v48: 황금 고블린 — 경로를 무시하고 맵 전체를 자유 지그재그로 도주
 const rp=e.path||path;
 let movement=dt*e.speed*(e.enraged?KNIGHT_ENRAGE_MULT:1)*((freezeTimer>0||e.stunTimer>0)?0:e.slow>0?.49:1);while(movement>0&&e.alive){let a=rp[e.segment],b=rp[e.segment+1];if(!b){if(e.bonus){e.alive=false;fx.push({kind:'goblinPortal',x:e.x,y:e.y,t:.95,max:.95});fx.push({kind:'pop',x:e.x,y:e.y-40,t:1.6,max:1.6,text:'💨 황금 고블린 도주!',color:'#ffe066',size:20});say('💨 황금 고블린 도주!',2.2,true);break}const dmg=e.damage,cc=rp.at(-1);hp=Math.max(0,hp-dmg);waveHit=true;e.alive=false;leakCastle(e,dmg);showCastleWarn(dmg);fx.push({kind:'pop',x:cc.x,y:cc.y-104,t:1.3,max:1.3,text:`누수 -${dmg} HP`,color:'#ff9a8a',size:15});castleHitT=1.8;castleFlashT=.42;fx.push({kind:'ring',x:e.x,y:e.y,t:.5,max:.5,color:'#ff7968'});fx.push({kind:'castleHit',x:cc.x,y:cc.y-28,t:.55,max:.55});fx.push({kind:'flash',x:cc.x,y:cc.y-32,t:.34,max:.34,r:78,color:'#ff5b48'});fx.push({kind:'castleDmg',x:cc.x,y:cc.y-72,t:.95,max:.95,text:`-${dmg}`,color:'#ff6a5e'});shakeScreen(2.8,.22);fxSound('blast',.26);break}let distance=Math.hypot(b.x-a.x,b.y-a.y);let left=distance-e.progress;let adv=Math.min(movement,left);e.progress+=adv;e.walk=(e.walk||0)+adv;movement-=adv;let ratio=e.progress/distance;e.x=a.x+(b.x-a.x)*ratio;e.y=a.y+(b.y-a.y)*ratio;if(b.x-a.x<-0.5)e.face=-1;else if(b.x-a.x>0.5)e.face=1;else if(e.face===undefined)e.face=1;if(e.progress>=distance-.001){e.segment++;e.progress=0}}}
tickEnemyPowers(dt);tickDisaster(dt,rdt);tickDisasterVfx(dt,rdt);
if(santaEvent)advanceSanta(dt/speed);if(rudolphEvent)advanceRudolph(dt/speed);if(dragonEvent)advanceDragon(dt/speed);if(sellConfirm>0)sellConfirm=Math.max(0,sellConfirm-dt/Math.max(1,speed));
for(let t of towers){if((t.disableTimer||0)>0){t.disableTimer=Math.max(0,t.disableTimer-dt);continue}if(t.stunTimer>0){t.stunTimer=Math.max(0,t.stunTimer-dt);continue}if(t.slowTimer>0){t.slowTimer=Math.max(0,t.slowTimer-dt);t.cooldown=Math.max(0,t.cooldown-dt*.5)}else t.cooldown=Math.max(0,t.cooldown-dt);if(t.cooldown>0)continue;const target=findTarget(t);if(target){shoot(t,target);t.cooldown=towerReloadMax(t);}}
enemies=enemies.filter(e=>e.alive);for(const s of shots){if((s.type==='frost'||s.type==='arrow')&&s.target.alive&&s.max-s.t<(s.type==='frost'?.24:.19)){s.tx=s.target.x;s.ty=s.target.y-targetHeight(s.target);s.gy=s.target.y}}shots=shots.filter(s=>(s.t-=dt/speed)>0);fx=fx.filter(f=>(f.t-=dt/speed)>0);
if(hp<=0){finish(false);return}if(active&&spawnQueue.length===0&&enemies.length===0){active=false;completed=wave;let clearGold=Math.round((22+wave*5+WAVE_GOLD_EXTRA*wave+stageWaveGoldExtra())*clearGoldMultFor());if(mapIndex>=DUAL_GATE_FROM&&wave>=waveMax()&&!endless)clearGold=Math.min(clearGold,150);/* v56 j안: 5~7단계 웨이브 보너스 -25% · 최종 웨이브 보너스 상한 150G */gold+=clearGold;waveBonus=clearGold;const waveGems=stage5Unlocked()?(wave%5===0?WAVE_GEM_MULT5:WAVE_GEM):0;if(waveGems)addGems(waveGems);const perfect=!waveHit,waveBase=WAVE_CLEAR_SCORE*wave;score+=waveBase+(perfect?PERFECT_WAVE_SCORE:0);waveHit=false;if(perfect)unlockAchievement('perfect');if(wave>=waveMax()&&!endless){if(mapIndex>=DUAL_GATE_FROM)unlockAchievement('dual');finish(true);return}phase='ready';autoTimer=3;say(`웨이브 ${wave} 성공 · 점수 +${fmt(waveBase)}${perfect?' · 퍼펙트':''} · 골드 +${waveBonus}${waveGems?` · 💎+${waveGems}`:''}`,9,false,null,true);saveRun();sync()}}
function bestMvpTower(){let best=null;for(const t of towers){if(!t.kills)continue;if(!best||t.kills>best.kills)best=t}return best}
function recordBest(){let rec=false;if(score>(bestByMap[mapIndex]||0)){bestByMap[mapIndex]=score;saveBestByMap();rec=true}if(score>best){best=score;try{localStorage.setItem('rune-bastion-best',String(best))}catch{}}return rec}
function finish(win){if(phase==='over')return;active=false;if(win)score+=hp*STAGE_HP_SCORE;clearRun();const prevMapBest=bestByMap[mapIndex]||0;const record=dailyDate?recordDailyBest(dailyDate,score):recordBest();lastTotalGain=dailyDate?0:Math.max(0,(bestByMap[mapIndex]||0)-prevMapBest);addHistoryEntry(win,record);if(win&&mapIndex===MAPS.length-1&&!endless)startCelebration();showResult(win?'win':'loss',record)}
function showResult(kind,newBest=false){
 releaseWakeLock();
 resultKind=kind;phase='over';active=false;autoTimer=0;santaEvent=null;rudolphEvent=null;dragonEvent=null;bossKillFx=null;shots=[];fx=[];if(kind==='loss')celebrationT=0;sellConfirm=0;combo=0;comboTimer=0;selectedTile=null;selectedTower=null;selectedCastle=false;selectedDeco=null;paused=false;clearNextStageCountdown();clearRetryCountdown();clearCombatBanners();
 const win=kind==='win',loss=kind==='loss';
 $('resultCard').dataset.kind=kind;$('resultStage').textContent=`${mapIndex+1}단계 · ${MAPS[mapIndex].name}${endless?' · 무한 방어':''}${dailyDate?` · 📅 일일 챌린지 ${dailyDate}`:''}${challengeScore>0?` · 🎯 도전 목표 ${fmt(challengeScore)}점`:''}`;
 $('resultEmblem').textContent=loss?'◆':'★'.repeat(survivingHP()>=15?3:survivingHP()>=7?2:1);
 $('resultTitle').textContent=win?`${mapIndex+1}단계 방어 성공!`:'성채가 함락되었습니다';
 $('finalScore').textContent=fmt(score);const recEl=$('record');if(recEl){recEl.textContent=newBest?(dailyDate?'✦ 오늘의 챌린지 신기록!':'✦ 신기록!'):'';recEl.hidden=!newBest}
 const reachedWave=Math.max(completed|0,wave|0);$('finalWaves').textContent=endless?`∞ ${reachedWave}웨이브`:`${completed}/${waveMax()}`;const fwl=$('finalWavesLabel');if(fwl)fwl.textContent=endless?'최종 도달 웨이브':'방어한 웨이브';$('finalKills').textContent=`${fmt(kills)}마리`;$('finalHP').textContent=`${hp}/${castleMaxHP()}`;
 const rleak=$('resultLeak');if(rleak){const lt=loss?leakSummaryText():'';rleak.hidden=!lt;rleak.textContent=lt}
 const mvpTower=bestMvpTower();$('resultMvp').textContent=mvpTower?`${TYPES[mvpTower.type].name} · ${mvpTower.kills}처치`:'—';$('resultComboGold').textContent=`+${fmt(comboBonusGold)} G`;$('rewardAmount').textContent=`${fmt(gold)} G`;
 $('resultPrimary').textContent=win?(mapIndex<MAPS.length-1?`${mapIndex+2}단계로 가기`:'무한 방어 시작'):'다시 도전';
 $('retry').style.display=win?'block':'none';$('endlessBtn').style.display=win&&mapIndex<MAPS.length-1?'block':'none';
 $('shareStatus').textContent='';$('stagePicker').style.display='none';$('result').style.display='flex';/* v55 C6: 결과 모달 수동 클릭 전환 — 자동 카운트다운 없음 */sync();
}
function beginEndless(){if(resultKind!=='win')return;clearNextStageCountdown();clearRetryCountdown();clearCombatBanners();celebrationT=0;endless=true;resultKind=null;phase='ready';$('result').style.display='none';$('stagePicker').style.display='none';autoTimer=3;{const em=`♾️ 무한 방어 · 체력 ${hp}/${castleMaxHP()} · ${wave+1}웨이브부터`;say(em,3.4,true);showCatchupToast(em)}sync()}
// v51: 무한 방어 패배 결과 → '다시 도전'은 같은 무한 방어를 11웨이브부터 즉시 다시 시작한다(fresh stage 7 + endless)
function retryEndless(){const mi=mapIndex;reset(mi,{retry:true});endless=true;wave=waveMax();completed=waveMax();phase='ready';active=false;autoTimer=3;autoStartBlocked=true;{const em=`♾️ 무한 방어 재도전 · ${wave+1}/∞ · 3초 뒤 시작`;say(em,3.2,true);showCatchupToast(em)}sync()}
let resultTransitionAt=0;function confirmRestart(){if(typeof confirm==='function'&&!confirm('처음부터 다시 시작할까요? 현재 진행이 초기화됩니다.'))return false;clearNextStageCountdown();clearRetryCountdown();reset();return true}
function primaryResult(){const wasEndless=endless;resultTransitionAt=Date.now();clearNextStageCountdown();clearRetryCountdown();if(resultKind==='win'){if(mapIndex<MAPS.length-1)reset(mapIndex+1,{keepCastleLevel:true,announceStage:true});else beginEndless()}else if(resultKind==='loss'){if(wasEndless)retryEndless();else reset(mapIndex,{retry:true})}}
function openStagePicker(fromMenu=false){closeMenu();clearRetryCountdown();if(resultKind){clearNextStageCountdown();$('result').style.display='none';paused=true}else if(fromMenu){clearNextStageCountdown();paused=true}else return;$('stagePicker').style.display='flex'}
function closeStagePicker(){clearNextStageCountdown();clearRetryCountdown();$('stagePicker').style.display='none';if(resultKind){$('result').style.display='flex';paused=false}else paused=false}
// ── v37: 중간 단계 승리 → 5초 카운트다운 후 자동으로 다음 단계 진입 (오토모드 유지) ──
// 마지막 단계(5단계) 승리·패배·무한 방어에서는 자동 전환하지 않는다. 다른 조작·일시정지·새 판 시작 시 즉시 취소한다.
const NEXT_STAGE_DELAY=5;
let nextStageTimer=null,nextStageLeft=0;
function nextStageEligible(){return resultKind==='win'&&!endless&&mapIndex<MAPS.length-1}
function clearNextStageCountdown(){if(nextStageTimer!==null){clearInterval(nextStageTimer);nextStageTimer=null}nextStageLeft=0;const el=$('nextCountdown');if(el){el.hidden=true;el.textContent='';if(el.dataset)el.dataset.left='0'}}
function paintNextStageCountdown(){const el=$('nextCountdown');if(!el)return;el.hidden=false;el.textContent=`${nextStageLeft}초 후 다음 단계로 이동`;if(el.dataset)el.dataset.left=String(nextStageLeft)}
function startNextStageCountdown(){
 clearNextStageCountdown();
 if(!nextStageEligible())return;
 nextStageLeft=NEXT_STAGE_DELAY;paintNextStageCountdown();
 nextStageTimer=setInterval(()=>{
  nextStageLeft--;
  if(nextStageLeft<=0){clearNextStageCountdown();if(nextStageEligible())advanceNextStage();return}
  paintNextStageCountdown();
 },1000);
}
function advanceNextStage(){
 clearNextStageCountdown();
 if(!nextStageEligible())return;
 const keepBuild=autoBuild,keepSkill=autoSkill;
 reset(mapIndex+1,{keepCastleLevel:true,announceStage:true});
 autoBuild=keepBuild;autoSkill=keepSkill;
 if(autoAny()){autoTick=AUTO_INTERVAL;autoPlayTick()}
 sync();
}
// ── v43: 패배(게임 오버) → 3초 카운트다운 후 자동으로 다시 도전 ──
// 패배 화면에서만 동작한다(중간 단계 승리 5초 다음 단계·최종 단계 승리에는 관여하지 않음). 다른 버튼/모달/reset 시 즉시 취소한다.
const RETRY_DELAY=5; // v47: 패배 자동 재도전 3초 → 5초
let retryTimer=null,retryLeft=0;
function retryEligible(){return resultKind==='loss'}
function clearRetryCountdown(){if(retryTimer!==null){clearInterval(retryTimer);retryTimer=null}retryLeft=0;const b=$('resultPrimary');if(b&&b.dataset){if(b.dataset.retry&&b.dataset.retry!=='0')b.textContent='다시 도전';b.dataset.retry='0'}}
function paintRetryCountdown(){const b=$('resultPrimary');if(!b)return;b.textContent=`다시 도전 (${retryLeft}초)`;if(b.dataset)b.dataset.retry=String(retryLeft)}
function startRetryCountdown(){
 clearRetryCountdown();
 if(!retryEligible())return;
 retryLeft=RETRY_DELAY;paintRetryCountdown();
 retryTimer=setInterval(()=>{
  retryLeft--;
  if(retryLeft<=0){clearRetryCountdown();if(retryEligible())reset();return}
  paintRetryCountdown();
 },1000);
}
// v31: one hero on the field at a time — activeHero() returns the hero currently out (or null)
function activeHero(){return rudolphEvent?'rudolph':santaEvent?'santa':dragonEvent?'dragon':null}
// v31: the HERO COMBO! window keeps at least 6s after the previous hero leaves the field
function onHeroExit(){if(lastHeroSkill&&heroComboTimer<HERO_COMBO_EXIT_WINDOW)heroComboTimer=HERO_COMBO_EXIT_WINDOW}
// v31: only one big skill pill stays on screen — a new skill text replaces every previous skill/flurry text
function pushSkillText(f){fx=fx.filter(v=>v.kind!=='skillText'&&v.kind!=='flurryText');fx.push({...f,max:f.t});return f}
// v29/v31: hero use starts its cooldown right away; using a different hero within the combo window (10s from use, >=6s after exit) fires HERO COMBO! (+1,000 score, +35G)
function startHeroUse(k){heroCd[k]=HERO_COOLDOWN[k];if(heroComboTimer>0&&lastHeroSkill&&lastHeroSkill!==k){score+=HERO_COMBO_SCORE;gold+=HERO_COMBO_GOLD;const cc=path.at(-1);pushSkillText({kind:'skillText',style:'hero',size:SKILL_TEXT_SIZE,x:cc.x,y:cc.y-10,t:1.15,text:'HERO COMBO!'});fx.push({kind:'ring',x:cc.x,y:cc.y-10,t:.6,max:.6,color:'#ffe58a'});say(`HERO COMBO! +${HERO_COMBO_GOLD}G`,2.4,true);fxSound('reward',.3);showComboBanner()}lastHeroSkill=k;heroComboTimer=HERO_COMBO_WINDOW}
function useSkill(which){if(!active||phase==='over')return;const c=path.at(-1);
 // v29/v31/v33: skills answer with the remaining cooldown first (no gold spent)
 if(HERO_COOLDOWN[which]!==undefined&&heroCd[which]>0){sayUser(`${heroDisplayName(which)} 쿨타임 ${Math.ceil(heroCd[which])}초 남음`,1.8);sync();return}
 // v31: hero skills wait while another hero is still on the field (no gold/cooldown spent)
 const busyHero=activeHero();
 if(HERO_KEYS.includes(which)&&busyHero&&busyHero!==which){sayUser('다른 영웅 출격 중 · 잠시 후 사용',1.8);sync();return}
 if(!skills[which])return;
 if((which==='santa'||which==='rudolph')&&(!christmasEnabled||!enemies.some(e=>e.alive)))return;
 // v33: every skill costs gold — insufficient gold blocks the use (gold & cooldown untouched)
 const cost=skillCost(which);
 if(gold<cost){sayUser(`골드가 부족합니다 (필요 ${cost}G)`,1.8);sync();return}
 gold-=cost;skillUses[which]=(skillUses[which]||0)+1;sfx(which==='freeze'?'freezeSkill':which==='burst'?'blast':'skill',.18);
 if(which==='santa'){
  santaEvent={time:0,drops:0,gifts:[],route:makeSantaRoute()};skills.santa--;shakeScreen(1.4,.22);
  fx.push({kind:'flash',x:c.x,y:c.y-22,t:.42,max:.42,r:64,color:'#ffe6a0'});
  for(let i=0;i<12;i++){const a=i*2.39996,r=16+(i%4)*12;fx.push({kind:'santaSpark',x:c.x+Math.cos(a)*r,y:c.y-8+Math.sin(a)*r*.5,t:.7+(i%3)*.15,max:.7+(i%3)*.15,ang:a,dist:26+(i%4)*12,sym:i%3===0?'✦':'❄',color:i%2?'#ffe08a':'#e6fbff'})}
  say('산타 썰매 출격 · 선물과 별똥별 폭격!',5,false,'gold');fxSound('reward',.32);startHeroUse('santa');showHeroCutin('santa');sync();return
 }
 if(which==='rudolph'){
  const prev=path[path.length-2]||c,land={x:c.x+(prev.x-c.x)*.34,y:c.y+(prev.y-c.y)*.34};
  // v39: Rudolph leaps from the castle roof/gate — parabolic jump → landing shockwave ring → dual-dagger charge
  rudolphEvent={time:0,x:c.x,y:c.y-42,dir:prev.x<c.x?-1:1,target:null,cooldown:0,swing:0,swingMax:.36,combo:0,step:0,stepMark:0,walk:0,walking:false,launched:0,beams:[],hits:0,flurry:[],flurryCount:0,whirl:0,skillIdx:0,jump:0,landed:false,jumpX0:c.x,jumpY0:c.y-42,jumpX1:land.x,jumpY1:land.y};skills.rudolph--;shakeScreen(1.2,.18);
  fx.push({kind:'flash',x:c.x,y:c.y-56,t:.36,max:.36,r:50,color:'#ffe2a8'});fx.push({kind:'ring',x:c.x,y:c.y-42,t:.45,max:.45,color:'#ffe2a8'});
  for(let i=0;i<10;i++){const a=i*2.39996,r=14+(i%4)*10;fx.push({kind:'santaSpark',x:c.x+Math.cos(a)*r,y:c.y-54+Math.sin(a)*r*.5,t:.6+(i%3)*.12,max:.6+(i%3)*.12,ang:a,dist:22+(i%4)*10,sym:i%2?'✦':'✧',color:i%2?'#ffe08a':'#fff5e0'})}
  say('루돌프 출격 · 성채에서 점프!',5,false,'gold');fxSound('arrow',.3);startHeroUse('rudolph');showHeroCutin('rudolph');sync();return
 }
 if(which==='dragon'){
  // v46: 화염 → 얼음 → 번개 순환 — 출격 시 그 속성으로 비행하고 버튼은 다음 속성을 미리 보여 준다
  const elem=dragonElem();
  dragonEvent={time:0,fired:0,breathTimer:0,puffs:[],shards:[],elem};dragonElemIdx=(dragonElemIdx+1)%3;skills.dragon--;shakeScreen(1.6,.2);
  say(`${dragonElemName(elem)} 출격 · ${elem==='fire'?'불꽃':elem==='lightning'?'전격':'얼음'} 브레스!`,5,false,'gold');fxSound('reward',.32);startHeroUse('dragon');showHeroCutin('dragon');sync();return
 }
 if(which==='burst'){shakeScreen(3.4,.34);fx.push({kind:'flash',x:c.x,y:c.y-10,t:.34,max:.34,r:68,color:'#ffd482'});for(let i=0;i<3;i++)fx.push({kind:'burstWave',x:c.x,y:c.y,t:.42+i*.13,max:.42+i*.13,rx:70+i*46,ry:42+i*30});for(let i=0;i<8;i++){const ang=i*Math.PI/4+.28;fx.push({kind:'burstCrack',x:c.x,y:c.y+2,ang,len:34+((i*13)%18),t:.62,max:.62,seed:i})}for(let i=0;i<10;i++){const ang=i*2.39996+.4,life=.4+(i%3)*.08;fx.push({kind:'burstSpark',x:c.x+Math.cos(ang)*10,y:c.y+Math.sin(ang)*6,ang,dist:44+(i%4)*16,t:life,max:life})}enemies.forEach(e=>{if(e.alive){damage(e,90+wave*12);e.hit=Math.max(e.hit||0,.16);recoilEnemy(e,c.x,c.y,7);fx.push({kind:'ring',x:e.x,y:e.y,t:.5,max:.5,color:'#ffce73'})}});say('룬 충격파 발동!',2.4,true,'gold')}else if(which==='freeze'){freezeTimer=5;shakeScreen(1.2,.18);for(let i=0;i<2;i++)fx.push({kind:'freezeWave',x:c.x,y:c.y,t:.75+i*.25,max:.75+i*.25,rx:96+i*70,ry:56+i*40});for(let i=0;i<12;i++){const a=i*2.39996,r=18+(i%4)*13,life=.9+(i%3)*.15;fx.push({kind:'freezeCrystal',x:c.x+Math.cos(a)*r,y:c.y+10+Math.sin(a)*r*.55,t:life,max:life,rot:i,size:5+(i%3)*2})}say('적을 5초 동안 멈춥니다',2.4,false,'cyan')}
 if(HERO_COOLDOWN[which]!==undefined)heroCd[which]=HERO_COOLDOWN[which];
 skills[which]--;fxSound(which==='burst'?'blast':'reward',.32);sync()
}
function poly(points,fill,stroke,width=1){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function hexPts(x,y,s=1){if(landscapeView){const h=RX*LAND_Y*s,w=RY*s;return [[x-w,y-h/2],[x,y-h],[x+w,y-h/2],[x+w,y+h/2],[x,y+h],[x-w,y+h/2]]}return [[x-RX*s,y],[x-RX*.5*s,y-RY*s],[x+RX*.5*s,y-RY*s],[x+RX*s,y],[x+RX*.5*s,y+RY*s],[x-RX*.5*s,y+RY*s]]}
function ellipse(x,y,rx,ry,color){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
function line(x,y,x2,y2,color,w=1){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap='round';ctx.stroke()}
function label(s,x,y,size=12,color='#fff',align='center'){ctx.font=`800 ${size}px system-ui,sans-serif`;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(s,x,y)}
// v50: 적의 관문 라벨은 포탈 바로 아래(어느 단계에서도 좌상단 지역 칩과 겹치지 않음) — 어두운 외곽선으로 도로 위에서도 또렷하게
function gateLabelPos(tile){const e=viewObject(tile),a=artScale();return {x:e.x,y:Math.max(10*a,e.y-(GATE_SPRITE_H*TILE_SCALE+2)*a)}} // v61: 라벨을 관문 위로 이동(아래 오브젝트 가림 해소)
function labelOutline(s,x,y,size=12,color='#fff',stroke='#0b1c26e6'){ctx.font=`800 ${size}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=3.6;ctx.strokeStyle=stroke;ctx.strokeText(s,x,y);ctx.fillStyle=color;ctx.fillText(s,x,y)}
// v50: 성채 Lv 라벨 + HP 바 레이아웃 — 캔버스 하단(상태줄 위 6px) 안전 영역에 고정해 어떤 화면 높이에서도 잘리지 않는다. 좌표는 좌우 플로팅 버튼(⏸·강화↑)과 겹치지 않게 클램프.
// v53 #5: 성채 스프라이트가 화면 모서리에서 잘리거나 하단 원형 버튼(37px)과 겹치지 않도록 x를 안전 영역(버튼 사이)으로 클램프
const MAP_FLOAT_PX=37,BTN_LEFT_EDGE=10+MAP_FLOAT_PX,BTN_RIGHT_EDGE=8+MAP_FLOAT_PX;
function castleDrawPos(t){if(landscapeView)return {x:t.x,y:t.y};const vw=viewWidth(),half=CASTLE_SPRITE_H*.847/2;const lo=BTN_LEFT_EDGE+half+3,hi=Math.max(lo,vw-BTN_RIGHT_EDGE-half-3);return {x:Math.min(hi,Math.max(lo,t.x)),y:t.y}}
function castleLabelLayout(c,a,ts){const vw=viewWidth(),vh=viewHeight(),lx=Math.min(Math.max(c.x,94),Math.max(94,vw-92)),hpShown=castleHpVisible(),barH=11*a,barGap=2*a,blockH=17+(hpShown?barH+barGap:0),blockTop=Math.max(2,Math.min(c.y+34*ts,vh-6-blockH)),ly=blockTop+(hpShown?barH+barGap:0);return {lx,ly,barY:ly-barGap,hpShown,blockTop,blockBottom:blockTop+blockH}}
function drawTile(t){let m=MAPS[mapIndex],{x,y}=t,p=hexPts(x,y),depth=landscapeView?Math.min(9,RY*.4):Math.min(10,RY*.42),source=t.original||t;let side=t.road?m.pathSide:m.side;poly([p[0],p[5],[p[5][0],p[5][1]+depth],[p[0][0],p[0][1]+depth]],side);poly([p[5],p[4],[p[4][0],p[4][1]+depth],[p[5][0],p[5][1]+depth]],side);poly([p[4],p[3],[p[3][0],p[3][1]+depth],[p[4][0],p[4][1]+depth]],m.edge);let fill=t.road?m.path:m.land[t.variant];poly(p,fill,t.road?'#3f2e20d9':m.edge+'99',t.road?2.2:1.6);line(p[1][0],p[1][1]+1,p[2][0],p[2][1]+1,t.road?'#fff8e0b0':'#ffffff55',1.6);poly(hexPts(x,y,.88),null,t.road?'#fff3cf4a':'#deefd226',1.4);if(t.road&&!t.entry&&!t.castle){for(let i=0;i<3;i++){let a=seeded(t.c+i,t.r+1);ellipse(x-15+a*30,y-12+i*9,2.8,1.5,'#7a684b33')}}else if(!t.deco&&!t.castle){let ns=seeded(t.c+1,t.r);line(x-17,y+ns*20-10,x-13,y+ns*20-12,'#52765b48',1.5);line(x+15,y-7,x+18,y-10,'#d7e2ad5c',1.5)}
if(source===selectedTile){const pul=.5+.5*Math.sin(elapsed*7);poly(hexPts(x,y,.92),null,'#295a4e',5);poly(hexPts(x,y,.84),'#f8d9828c','#fff0ae',4.2);ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.5+pul*.4;ctx.strokeStyle='#ffe36a';ctx.lineWidth=3;ctx.beginPath();const selh=hexPts(x,y,1.06+.03*pul);ctx.moveTo(selh[0][0],selh[0][1]);for(let i=1;i<selh.length;i++)ctx.lineTo(selh[i][0],selh[i][1]);ctx.closePath();ctx.stroke();ctx.restore();ellipse(x,y,12,12,'#244739');label('+',x,y,20,'#fff0bc')}else if(source===selectedDeco){poly(hexPts(x,y,.9),null,'#2c574a',5);poly(hexPts(x,y,.82),'#ffcf7a33','#ffe2a0',3.6)}else if(!t.road&&!t.deco&&!towers.some(a=>a.tile===source)&&phase==='ready'&&towers.length===0&&t.c>0&&t.c<COLS-1&&t.r>=1&&t.r<=ROWS-2&&path.some(p=>Math.hypot(p.x-source.x,p.y-source.y)<90)){poly(hexPts(x,y,.67),null,'#f6e4b2'+(Math.sin(elapsed*3)>0?'b0':'50'),2)}
 if(source.collapsedHole||t.collapsedHole){ctx.save();ellipse(x,y+2,RX*.62,RY*.5,'#120d16');ctx.strokeStyle='#ff6a4a';ctx.lineWidth=2.6;ctx.setLineDash?.([5,4]);ctx.beginPath();ctx.ellipse(x,y+2,RX*.66,RY*.54,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash?.([]);ctx.globalAlpha=.75;for(let i=0;i<6;i++){const an=i*1.047+.3;line(x+Math.cos(an)*RX*.22,y+2+Math.sin(an)*RY*.18,x+Math.cos(an)*RX*.54,y+2+Math.sin(an)*RY*.44,'#7a2a24',1.6)}label('🕳️',x,y-2,Math.round(RX*.78),'#ffb08a');ctx.restore()}}
function drawPine(x,y,s=1,color='#2c7869'){ellipse(x+5*s,y+2*s,13*s,6*s,'#193d3c47');poly([[x-2*s,y],[x+3*s,y],[x+3*s,y-11*s],[x-2*s,y-11*s]],'#725943');for(let k=0;k<3;k++){let h=(k===0?25:22)*s,r=(13-k*2)*s,base=y-5*s-k*9*s;poly([[x,base-h],[x-r,base],[x,base+3*s]],color);poly([[x,base-h],[x+r,base],[x,base+3*s]],k===0?'#22594f':'#397f70');}}
function drawRock(t){let x=t.x,y=t.y;const biome=MAPS[mapIndex].biome;
 if(spriteReady('rock')){
  // v23 3D boulder-cluster sprite: soft elliptical contact shadow, ground-anchored inside the tile.
  const baseY=y+11,im=SPRITES.rock,w=ROCK_SPRITE_H*im.naturalWidth/im.naturalHeight;
  ellipse(x+3,baseY-3,w*.42,7,'#10211f52');ellipse(x+3,baseY-4.5,w*.29,4.4,'#0b1a1947');
  drawGroundSprite('rock',x+1,baseY,ROCK_SPRITE_H);return;
 }
 const colors=biome==='ice'?['#86abc2','#d8edf5','#6b9cb5']:biome==='forest'?['#667a79','#a2a4ab','#536c75']:biome==='lava'?['#5e4c5d','#9a7775','#4c3e4c']:biome==='desert'?['#b49669','#ead3a0','#95754f']:['#6e8990','#a7bdb4','#547b7e'];ellipse(x+5,y+5,27,11,'#29474555');for(let i=0;i<2;i++){let a=1-i*.42,cx=x+i*6,cy=y-i*13;poly([[cx-21*a,cy],[cx-10*a,cy-17*a],[cx+13*a,cy-17*a],[cx+23*a,cy-2*a],[cx+12*a,cy+9*a],[cx-12*a,cy+9*a]],colors[0],MAPS[mapIndex].edge);poly([[cx-10*a,cy-17*a],[cx+13*a,cy-17*a],[cx+23*a,cy-2*a],[cx,cy+3*a],[cx-21*a,cy]],colors[1]);poly([[cx-21*a,cy],[cx,cy+3*a],[cx,cy+9*a],[cx-12*a,cy+9*a]],colors[2]);}if(biome==='lava'){line(x-10,y-2,x+2,y-10,'#ffb057',2);line(x+2,y-10,x+11,y-5,'#e67143',2)}else if(biome==='ice')crystal(x+8,y-10,.36,'#cbf6ff')}
function drawTrees(t){let x=t.x,y=t.y,b=MAPS[mapIndex].biome;
 if(spriteReady('trees')){
  // v23 3D pine-forest sprite: soft elliptical contact shadow, scaled to the tile (no overhang); the biome canvas art stays as fallback.
  const baseY=y+13,im=SPRITES.trees,w=TREES_SPRITE_H*im.naturalWidth/im.naturalHeight;
  ellipse(x+3,baseY-3,w*.40,7.4,'#10251d4d');ellipse(x+3,baseY-4.5,w*.27,4.6,'#0c1f1740');
  drawGroundSprite('trees',x,baseY,TREES_SPRITE_H);return;
 }
 if(b==='lava'){drawRock(t);for(let i of [-1,1])crystal(x+i*11,y-6,.65,i<0?'#ffb36b':'#ea795d');return}
 if(b==='desert'){ellipse(x+5,y+5,25,8,'#64472b43');for(let i of [-1,1]){const xx=x+i*12,yy=y+i*3;poly([[xx-8,yy+4],[xx-8,yy-25],[xx+5,yy-29],[xx+9,yy-25],[xx+9,yy+3]],'#b99c6a','#8c724e',1.4);poly([[xx-8,yy-25],[xx+5,yy-29],[xx+9,yy-25],[xx,yy-21]],'#f0d7a0');line(xx-2,yy-23,xx-2,yy-5,'#d5bc88',2)}return}
 if(b==='ice'){drawPine(x-13,y-7,.82,'#548b9c');drawPine(x+12,y-6,.96,'#4f8498');drawPine(x-2,y+10,1,'#4c8394');for(let i of [-1,0,1]){let xx=x+i*12,yy=y-(i===0?5:17);poly([[xx,yy-29],[xx-8,yy-12],[xx,yy-15],[xx+8,yy-12]],'#eaf7ff')}return}
 if(b==='forest'){drawPine(x-14,y-8,.8,'#367469');drawPine(x+11,y-7,.92,'#537987');drawPine(x-6,y+10,1.02,'#3a676d');ellipse(x+17,y+10,3,3,'#f1d48e');ellipse(x-13,y+6,2,2,'#f5bda2');return}
 drawPine(x-14,y-8,.8,'#3f8971');drawPine(x+11,y-7,.92,'#28796b');drawPine(x-6,y+10,1.02,'#3b947b');drawPine(x+17,y+13,.7,'#2b766b')
}
// v40: 보물상자 · 해골 무덤 — 3D 스프라이트(chest.png/tomb.png) + 캔버스 폴백
function drawChest(t){let x=t.x,y=t.y;
 // v52: 🎁 대박 보물상자 — 황금 후광·회전 별빛·🎁 표식으로 일반 상자와 즉시 구분
 if(t.bonusChest){const gp=.5+.5*Math.sin(elapsed*4+t.c);ctx.save();ctx.globalCompositeOperation='lighter';const hg=radialGrad(x,y-10,4,x,y-10,48+gp*8,[[0,'rgba(255,240,150,.95)'],[.45,'rgba(255,200,60,.62)'],[1,'rgba(255,150,0,0)']]);ctx.globalAlpha=.92;ctx.fillStyle=hg||'rgba(255,205,70,.42)';ctx.beginPath();ctx.arc(x,y-10,48+gp*8,0,Math.PI*2);ctx.fill();ctx.globalAlpha=.85+gp*.15;ctx.strokeStyle='#fff3b0';ctx.lineWidth=2.2;ctx.beginPath();ctx.ellipse(x,y+6,28+gp*4,11+gp*2,0,0,Math.PI*2);ctx.stroke();ctx.restore();for(let i=0;i<6;i++){const an=elapsed*1.6+i*1.047;label(i%2?'✦':'✧',x+Math.cos(an)*(29+gp*7),y-14+Math.sin(an)*(19+gp*5),i%3===0?12:9,i%2?'#ffe58a':'#fff3b0')}ctx.save();ctx.font='900 13px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.globalAlpha=.75+.25*Math.sin(elapsed*5);label('🎁',x+15,y-34,15,'#fff3b0');ctx.restore()}
 if(spriteReady('chest')){
  const baseY=y+12,im=SPRITES.chest,w=CHEST_SPRITE_H*im.naturalWidth/im.naturalHeight,gl=.5+.5*Math.sin(elapsed*2.6+t.c);
  ellipse(x+3,baseY-3,w*.42,7,'#10211f52');
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.12+gl*.10;ellipse(x,y-14,26,20,'#ffe06a');ctx.restore();
  drawGroundSprite('chest',x,baseY,CHEST_SPRITE_H);
  const q=(elapsed*.6+t.r*.13)%1;ctx.save();ctx.globalAlpha=(1-q)*.9;label('✦',x-16+q*30,y-36-q*10,9,'#ffe58a');ctx.restore();return;
 }
 ellipse(x+3,y+8,24,8,'#1f2a2466');poly([[x-20,y+6],[x-20,y-12],[x-13,y-19],[x+13,y-19],[x+20,y-12],[x+20,y+6]],'#b9793f','#5f3f22',2);poly([[x-20,y-6],[x+20,y-6],[x+20,y+6],[x-20,y+6]],'#8d5528','#5f3f22',1.4);line(x-20,y-5,x+20,y-5,'#ffd24d',3.4);line(x-2,y-8,x-2,y+6,'#ffd24d',3);ellipse(x-2,y-1,3,3,'#fff3b0');ellipse(x-10,y+1,2.4,2.4,'#ffe066');ellipse(x+8,y+2,2.4,2.4,'#ffe066');
}
function drawTomb(t){let x=t.x,y=t.y;
 if(spriteReady('tomb')){
  const baseY=y+14,im=SPRITES.tomb,w=TOMB_SPRITE_H*im.naturalWidth/im.naturalHeight,pl=.5+.5*Math.sin(elapsed*2.8+t.c);
  const tombProg=Math.max(0,Math.min(1,tombTimer/TOMB_SPAWN_CD)),urg=tombProg>.72?1:.4+.6*tombProg;
  ellipse(x+2,baseY-3,w*.44,8,'#16102666');ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(.12+pl*.12)*urg;ellipse(x,y-16,w*(.36+.06*urg),w*.44,'#8a48d6');ctx.globalAlpha=(.2+pl*.18)*urg;ellipse(x,y-6,w*.24,w*.10,'#5fe88a');
  // v46: 보라빛 연기 펄스 — 출현이 가까울수록 짙어지고 6초 링이 다 차면 터진다
  for(let i=0;i<5;i++){const q=(elapsed*(.55+urg*.5)+i*.21)%1;ctx.globalAlpha=(1-q)*.55*urg;ellipse(x+Math.sin(i*2.1+elapsed*1.8)*11,y-8-q*34*urg,4.5-q*2.5,6.5-q*3.5,i%2?'#b86bff':'#7d3cd6')}
  ctx.restore();
  drawGroundSprite('tomb',x,baseY,TOMB_SPRITE_H);
  // spawn timer ring (0→6s) under the tomb
  ctx.save();ctx.globalAlpha=.5;ctx.strokeStyle='#2a1a40';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x,y+14,20,5,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=.9;ctx.strokeStyle=tombProg>.72?'#e2a8ff':'#c98cff';ctx.beginPath();ctx.ellipse(x,y+14,20,5,0,-Math.PI/2,-Math.PI/2+Math.PI*2*tombProg);ctx.stroke();
  if(tombProg>.72){ctx.globalAlpha=.5+.4*Math.sin(elapsed*9);ctx.strokeStyle='#d9a8ff';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y+14,26,7,0,0,Math.PI*2);ctx.stroke()}ctx.restore();return;
 }
 ellipse(x+3,y+8,23,8,'#1d1a2566');poly([[x-16,y+6],[x-16,y-14],[x-8,y-24],[x+8,y-24],[x+16,y-14],[x+16,y+6]],'#a9a6a0','#5c5962',2);ellipse(x-4,y-12,4,4.5,'#2a2530');ellipse(x+5,y-12,4,4.5,'#2a2530');poly([[x-6,y-3],[x+6,y-3],[x+4,y+2],[x-4,y+2]],'#2a2530');ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.3+.2*Math.sin(elapsed*2.8+t.c);ellipse(x,y-4,12,5,'#8a48d6');ctx.restore();
}
// ── v47: 🔮 저주 토템 — 3D totem.png + 보랏빛 오라·연기·저주 타이머 링(캔버스 폴백 포함) ──
function totemTiles(){return tiles.filter(t=>t.deco==='totem')}
function drawTotem(t){const x=t.x,y=t.y,pl=.5+.5*Math.sin(elapsed*2.6+t.c),cycle=Math.max(1,TOTEM_CURSE_EVERY_MIN+TOTEM_CURSE_EVERY_MAX>>1),cd=Math.max(0,t.totemCd===undefined?0:t.totemCd),prog=1-Math.min(1,cd/cycle);
 if(spriteReady('totem')){
  const baseY=y+14,im=SPRITES.totem,w=TOTEM_SPRITE_H*im.naturalWidth/im.naturalHeight;
  ellipse(x+2,baseY-3,w*.46,8,'#120a2266');
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.15+pl*.12;ellipse(x,y-22,w*(.44+.06*pl),w*.64,'#7a3ce0');ctx.globalAlpha=.09+pl*.07;ellipse(x,y-18,w*.78,w*.95,'#b06bff');ctx.restore();
  drawGroundSprite('totem',x,baseY,TOTEM_SPRITE_H);
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=0;i<5;i++){const q=(elapsed*.42+i*.2)%1;ctx.globalAlpha=(1-q)*.6;ellipse(x+Math.sin(i*2.1+elapsed*2.1)*12,y-10-q*36,4-q*2.2,5.6-q*3,i%2?'#c98cff':'#7d3bd6')}
  for(let i=0;i<4;i++){const a=elapsed*1.3+i*Math.PI/2,rx=w*.42,ry=9;ctx.globalAlpha=.5+.3*Math.sin(elapsed*4+i);ellipse(x+Math.cos(a)*rx,y-24+Math.sin(a)*ry,2.6,2.6,i%2?'#e6c2ff':'#a970ff')}
  ctx.restore();
  // curse timer ring (0→8~10s) under the totem
  ctx.save();ctx.globalAlpha=.5;ctx.strokeStyle='#2a1a40';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x,y+14,21,5,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=.95;ctx.strokeStyle=prog>.78?'#f0d4ff':'#c98cff';ctx.beginPath();ctx.ellipse(x,y+14,21,5,0,-Math.PI/2,-Math.PI/2+Math.PI*2*prog);ctx.stroke();
  if(prog>.78){ctx.globalAlpha=.45+.4*Math.sin(elapsed*9);ctx.strokeStyle='#e2b8ff';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y+14,27,7,0,0,Math.PI*2);ctx.stroke()}
  ctx.restore();return;
 }
 // canvas fallback: dark violet totem pillar with a glowing cursed eye
 ellipse(x+3,y+9,22,8,'#120a2266');poly([[x-11,y+8],[x-14,y-34],[x-6,y-52],[x+6,y-52],[x+14,y-34],[x+11,y+8]],'#4b2a73','#2a1543',2);
 poly([[x-10,y+6],[x-13,y-32],[x-5,y-46],[x+5,y-46],[x+13,y-32],[x+10,y+6]],'#6a3da0');
 ellipse(x,y-30,8,6,'#1a0b2a');ellipse(x,y-30,4.6,4,'#e2b8ff');
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.25+.2*Math.sin(elapsed*2.6+t.c);ellipse(x,y-20,20,26,'#8a48d6');ctx.restore();
}
function drawTotemBolt(f,a){const q=Math.min(1,1-Math.pow(1-a,2.4)),x1=f.x+(f.x1-f.x)*q,y1=f.y+(f.y1-f.y)*q,seed=f.seed||1;
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
 const layers=[[9,.25*(1-a*.5),'#6a2bd8'],[4.2,.72*(1-a*.4),'#c98cff'],[1.7,.96,'#f6eaff']];
 for(const [w,al,col] of layers){ctx.globalAlpha=Math.max(0,al);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(f.x,f.y);const N=7;for(let i=1;i<=N;i++){const tt=i/N,jit=i<N?1:.2;ctx.lineTo(f.x+(x1-f.x)*tt+Math.sin(seed*1.7+i*2.3)*10*jit, f.y+(y1-f.y)*tt+Math.cos(seed*1.1+i*1.9)*8*jit)}ctx.stroke()}
 ctx.globalAlpha=Math.max(0,(1-a)*.55);ellipse(f.x1,f.y1,24+14*a,16+9*a,'#b388ff');ctx.globalAlpha=Math.max(0,(1-a)*.9);ellipse(f.x,f.y,12+4*a,12+4*a,'#c98cff');ctx.restore();
}
function drawTotemShatter(f,a){const q=1-Math.pow(1-a,2);ctx.save();ctx.globalCompositeOperation='lighter';
 ctx.globalAlpha=(1-a)*.42;ellipse(f.x,f.y,24+44*q,18+30*q,'#9b5cff');
 for(let i=0;i<16;i++){const ang=i*2.39996+.4,d=(16+(i%5)*14)*q,x=f.x+Math.cos(ang)*d,y=f.y+Math.sin(ang)*d*.62-a*12,sz=3.2+(i%3)*1.7;ctx.globalAlpha=(1-a)*.95;poly([[x,y-sz*1.7],[x+sz,y],[x,y+sz*1.3],[x-sz,y]],i%2?'#d4a8ff':'#8f4cf0','#f3e6ff',.8)}
 ctx.restore();
}
function crystal(x,y,s,color='#a0eadb'){poly([[x,y-27*s],[x-12*s,y-10*s],[x-6*s,y+4*s],[x+7*s,y+4*s],[x+13*s,y-10*s]],color,'#effffd66');poly([[x,y-27*s],[x+13*s,y-10*s],[x+7*s,y+4*s],[x,y-4*s]],'#458f9c');poly([[x,y-27*s],[x-12*s,y-10*s],[x,y-4*s]],'#e6ffef88');}
const STONE={warm:['#b6b5a6','#737e7e','#ced0be','#657075'],cool:['#a6b7b8','#667f89','#d7e0d7','#506977'],dark:['#8f929b','#595365','#c0b9c2','#443c52'],iron:['#9b9f98','#585f65','#c5c8b7','#484c51']};
function archDoor(x,y,w,h,fill,edge='#504b4b',weight=1.5){
 ctx.beginPath();ctx.moveTo(x-w/2,y);ctx.lineTo(x-w/2,y-h+w*.44);ctx.quadraticCurveTo(x,y-h-w*.18,x+w/2,y-h+w*.44);ctx.lineTo(x+w/2,y);ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=edge;ctx.lineWidth=weight;ctx.stroke()
}
function stoneBody(x,y,r,h,pal=STONE.warm){
 const top=y-h,front=r*.45;poly([[x-r,y],[x-r,top],[x,top-6],[x+r,top],[x+r,y],[x,y+front]],pal[0],pal[3],1.1);
 poly([[x,top-6],[x+r,top],[x+r,y],[x,y+front]],pal[1]);
 for(let yy=y-8,n=0;yy>top+5;yy-=8,n++){
  line(x-r+1,yy,x,yy+front-1,pal[3]+'7a',.9);line(x,yy+front-1,x+r-1,yy,pal[3]+'9a',.9);
  const k=n%2?-.3:.36,l=x-r*.48+k*r*.26,r2=x+r*.48-k*r*.26;
  line(l,yy+front*(1-Math.abs(l-x)/r),l,yy-7+front*(1-Math.abs(l-x)/r),pal[3]+'66',.8);
  line(r2,yy+front*(1-Math.abs(r2-x)/r),r2,yy-7+front*(1-Math.abs(r2-x)/r),pal[3]+'66',.8)
 }
 poly([[x-r-2,top],[x,top-8],[x+r+2,top],[x,top+8]],pal[2],pal[3],1);
 return top
}
function battlements(x,top,r,pal=STONE.warm){
 for(const k of [-1,0,1]){
  const xx=x+k*r*.64,yy=top+Math.abs(k)*-1+5;
  poly([[xx-4,yy],[xx-4,yy-7],[xx+3,yy-9],[xx+7,yy-5],[xx+7,yy+2],[xx+1,yy+4]],pal[0],pal[3],.8);
  poly([[xx-4,yy-7],[xx+3,yy-9],[xx+7,yy-5],[xx+1,yy-3]],pal[2]);
 }
}
function peakedRoof(x,y,r,h,colors){
 poly([[x-r-2,y],[x,y-h],[x+r+2,y],[x,y+6]],colors[0],colors[2],1.1);
 poly([[x,y-h],[x+r+2,y],[x,y+6]],colors[1],colors[2],.7);
 for(let i=1;i<=3;i++){const f=i/4,py=y-h+h*f;line(x-r*f,py,x,py+4*f,colors[2]+'80',.8);line(x,py+4*f,x+r*f,py,colors[2]+'85',.8)}
 ellipse(x,y-h,2.4,2.4,'#e5c281')
}
function banner(x,y,col,dir=1,len=17){
 line(x,y,x,y-len-7,'#6e5840',1.8);
 poly([[x,y-len-6],[x+dir*12,y-len-4],[x+dir*9,y-len+2],[x,y-len+1]],col,'#674d43',.8)
}
function drawCastle(t){
 const tx=t.x,y=t.y,x=castleDrawPos(t).x;ellipse(tx+7,y+9,42,17,'#19323a70');
 poly(hexPts(tx,y+3,.94),'#6a7c77',selectedCastle?'#ffe6a6':'#d9d1b088',selectedCastle?4:2);
 if(spriteReady('castle')){
  // v22 3D miniature castle: grounded shadow, hit shake + red flash, placed exactly where the canvas castle stood.
  const hit=castleHitT>0?Math.min(1,castleHitT/1.8):0,shake=hit?Math.sin(elapsed*62)*hit*2.6:0,tilt=hit?Math.sin(elapsed*55)*hit*.028:0,baseY=y+27;
  ellipse(x+4,baseY-2,36,9,'#0f202766');
  drawGroundSprite('castle',x+shake,baseY,CASTLE_SPRITE_H,{rotate:tilt});
  if(castleFlashT>0){const k=Math.min(1,castleFlashT/.42);drawGroundSprite('castle',x+shake,baseY,CASTLE_SPRITE_H,{rotate:tilt,tint:'red',alpha:k*.78});
   ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.3*k;ctx.fillStyle='#ff4a38';ctx.beginPath();ctx.ellipse(x,y-34,46,52,0,0,Math.PI*2);ctx.fill();ctx.restore()}
  return;
 }
 if(castleLevel>=2){poly(hexPts(x,y+3,.82),null,'#c9c3a3',2.2);for(const side of [-1,1]){const wall=stoneBody(x+side*32,y+11,7,15,STONE.warm);battlements(x+side*32,wall,7,STONE.warm)}}

 const middle=stoneBody(x,y-6,20,56,STONE.warm);const roof=castleLevel===3?['#745a9a','#403d68','#2a294d']:castleLevel===2?['#c57943','#925737','#6e3d37']:['#b9634d','#884339','#6e3d37'];peakedRoof(x,middle,23,22,roof);banner(x,middle-23,castleLevel===3?'#ffe198':'#d9a04f',1,13);
 // Leaded upper window, stone walls and side towers.
 archDoor(x-7,y-34,6,13,'#293b46','#e0c7a1',1.3);line(x-7,y-34,x-7,y-43,'#d2b98f',1);
 const ltop=stoneBody(x-25,y+3,12,40,STONE.warm),rtop=stoneBody(x+25,y+3,12,40,STONE.warm);
 peakedRoof(x-25,ltop,14,20,roof);peakedRoof(x+25,rtop,14,20,roof);
 if(castleLevel>=2){banner(x-25,ltop-20,castleLevel===3?'#f0c96d':'#db9f57',-1,9);banner(x+25,rtop-20,castleLevel===3?'#f0c96d':'#db9f57',1,9);line(x-37,ltop+2,x-25,ltop+6,'#e5c578',2);line(x+25,rtop+6,x+37,rtop+2,'#e5c578',2)}
 archDoor(x-29,y-14,5,13,'#31444e','#b9b6a6',.9);archDoor(x+23,y-14,5,13,'#31444e','#b9b6a6',.9);
 const gw=18,gateTop=stoneBody(x,y+7,gw,29,STONE.warm);battlements(x,gateTop,gw,STONE.warm);
 archDoor(x,y+12,17,24,'#533e35','#d0c4a6',2.8);archDoor(x,y+10,12,20,'#7b5c41','#49382f',1.4);
 for(const dx of [-4,0,4])line(x+dx,y+8,x+dx,y-6,'#3e382c',1.2);
 ellipse(x+2,y+3,1.5,1.5,'#efce84');
 if(castleLevel>=2){for(const xx of [-5,0,5]){line(x+xx,y+10,x+xx,y-7,'#bfa36e',1.7)}line(x-7,y-2,x+7,y-2,'#bfa36e',1.4)}
 if(castleLevel===3){for(const side of [-1,1]){poly([[x+side*13-4,y-17],[x+side*13+4,y-17],[x+side*13+4,y-8],[x+side*13,y-5],[x+side*13-4,y-8]],'#e7c46d','#715035',1);line(x+side*13,y-15,x+side*13,y-9,'#6f547f',1.4)}poly([[x,y-53],[x+5,y-48],[x,y-43],[x-5,y-48]],'#f9d78a','#735d39',1.2)}
 for(const sign of [-1,1]){poly([[x+sign*12-3,y-10],[x+sign*12+3,y-10],[x+sign*12+3,y],[x+sign*12,y+4],[x+sign*12-3,y]],'#be604d','#7c4940',.8)}
 if(castleFlashT>0){const k=Math.min(1,castleFlashT/.42);ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.34*k;ctx.fillStyle='#ff4a38';ctx.beginPath();ctx.ellipse(x,y-30,40,46,0,0,Math.PI*2);ctx.fill();ctx.restore()}
}
function drawEntry(t){
 const x=t.x,y=t.y;
 if(spriteReady('gate')){
  // v23 3D enemy-gate sprite on path[0]: ground shadow + faint pulsing red portal breath (screen blend), bottom-anchored on the entry tile.
  const baseY=y+GATE_BASE_DY,h=GATE_SPRITE_H,im=SPRITES.gate,w=h*im.naturalWidth/im.naturalHeight,pl=.5+.5*Math.sin(elapsed*2.4);
  ellipse(x+2,baseY-2,w*.46,8.5,'#0c1a2066');ellipse(x+2,baseY-3.5,w*.32,5,'#0a161c55');
  drawGroundSprite('gate',x,baseY,h);
  ctx.save();ctx.globalCompositeOperation='screen';
  ctx.globalAlpha=.13+pl*.07;ellipse(x,baseY-h*.47,w*.30,h*.27,'#ff4a38');
  ctx.globalAlpha=.09+pl*.05;ellipse(x,baseY-h*.52,w*.17,h*.17,'#ff7b57');
  for(let i=0;i<5;i++){const q=(elapsed*.36+i*.2)%1;ctx.globalAlpha=(1-q)*.55;ellipse(x+Math.sin(i*2.1+elapsed*1.7)*w*.13,baseY-h*.47-q*h*.34,2.1-q*1.1,2.1-q*1.1,i%2?'#ff8a5c':'#ffc08a')}
  ctx.restore();return;
 }
 ellipse(x,y+5,34,12,'#3f4b4260');
 for(const d of [-1,1]){const xx=x+d*23,top=stoneBody(xx,y+3,8,27,STONE.warm);battlements(xx,top,8,STONE.warm);banner(xx,top,'#8e5945',d,9)}
 poly([[x-24,y-21],[x-15,y-37],[x,y-42],[x+15,y-37],[x+24,y-21],[x+15,y-21],[x+9,y-30],[x,y-34],[x-9,y-30],[x-15,y-21]],'#bfc0ae','#646e68',1.2)
}
function barrel(x,y,a,length,energy){
 const ux=Math.cos(a),uy=Math.sin(a),vx=-uy,vy=ux,ex=x+ux*length,ey=y+uy*length;
 line(x,y,ex,ey,energy?'#292635':'#343b40',energy?12:13);
 line(x+vx*2,y+vy*2,ex+vx*2,ey+vy*2,energy?'#a28cbb':'#9f9c8b',3.6);
 line(x-vx*2,y-vy*2,ex-vx*2,ey-vy*2,energy?'#635277':'#6e7067',2.2);
 for(const k of [length*.38,length*.82])line(x+ux*k-vx*5.5,y+uy*k-vy*5.5,x+ux*k+vx*5.5,y+uy*k+vy*5.5,energy?'#b8a4ca':'#b69766',2.7);
 ellipse(ex,ey,energy?4.9:5.2,energy?4.9:5.2,energy?'#765a90':'#9b8b72');ellipse(ex,ey,energy?2.9:3.2,energy?2.9:3.2,energy?'#e9d5ff':'#242a30');
 if(energy)line(x+ux*4,y+uy*4,ex,ey,'#f1d9ff',1.5)
}
function drawCrossbow(t,m){
 const a=t.aim,ux=Math.cos(a),uy=Math.sin(a),vx=-uy,vy=ux,x=m.x,y=m.y;
 line(x-ux*7,y-uy*7,x+ux*17,y+uy*17,'#4d3828',4.5);
 line(x-ux*7,y-uy*7,x+ux*17,y+uy*17,'#d1a56c',2.6);
 const bx=x+ux*6,by=y+uy*6,ax=bx+vx*11-ux*4,ay=by+vy*11-uy*4,cx=bx-vx*11-ux*4,cy=by-vy*11-uy*4;
 line(ax,ay,bx,by,'#805735',4);line(bx,by,cx,cy,'#805735',4);line(ax,ay,bx,by,'#e9c086',1.6);line(bx,by,cx,cy,'#e9c086',1.6);
 line(ax,ay,x-ux*5,y-uy*5,'#efe0b1',1);line(cx,cy,x-ux*5,y-uy*5,'#efe0b1',1)
}
// v38: Lv.3+ awakening aura — Lv.3 golden/cyan ring, Lv.4 purple/diamond ring, Lv.5 golden crown aura
const AWAKEN_COLORS={3:['#ffd966','#9ef4ff'],4:['#d7a8ff','#f4e6ff'],5:['#ffe17a','#fff6c4']};
function drawTowerAwakening(t,x,y){
 const lv=t.level;if(lv<3)return;const [col,col2]=AWAKEN_COLORS[lv]||AWAKEN_COLORS[3];const pul=.5+.5*Math.sin(elapsed*4+(t.tile.c||0)*1.3);
 ctx.save();ctx.globalCompositeOperation='lighter';
 ctx.globalAlpha=.16+pul*.08;ellipse(x,y+7,25+lv*2.5,11+lv,col);
 ctx.globalAlpha=.55+pul*.25;effectRing(x,y+7,22+lv*2.2,9.5+lv*.9,col,lv>=5?2.8:2.2);
 if(lv>=4){ctx.globalAlpha=.4+pul*.2;effectRing(x,y+7,17+lv*1.6,7.4+lv*.7,col2,1.5)}
 for(let i=0;i<(lv-2)*3;i++){const a=elapsed*(.9+lv*.2)+i*Math.PI*2/((lv-2)*3),rx=22+lv*2.2,ry=9.5+lv*.9;label(i%2?'✦':'✧',x+Math.cos(a)*rx,y+7+Math.sin(a)*ry,8+lv,col2)}
 ctx.restore();
}
// v44: only the single MVP tower (highest cumulative damage this run, >0) wears one small subtle crown — no crown on every Lv.5 tower
function mvpDamageTower(){let best=null;for(const t of towers){if((t.dmg||0)>0&&(!best||t.dmg>best.dmg))best=t}return best}
function isMvpTower(t){const o=t&&(t.original||t);return !!(o&&(o.dmg||0)>0&&mvpDamageTower()===o)}
function drawTowerCrown(t,x,y,h){
 const s=.68,cy=y-h-8+Math.sin(elapsed*3)*1.2;
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.24+.07*Math.sin(elapsed*4);ellipse(x,cy,13,9,'#ffd24d');ctx.restore();
 ctx.save();ctx.globalAlpha=.9;
 const P=(px,py)=>[x+px*s,cy+py*s];
 poly([P(-11,6),P(-12,-8),P(-5,-1),P(0,-11),P(5,-1),P(12,-8),P(11,6)],'#ffe17a','#b8862f',1);
 poly([P(-8,4),P(-8,-3),P(-2,1),P(2,1),P(8,-3),P(8,4)],'#fff3b0');
 ellipse(x,cy+4*s,1.5*s,1.5*s,'#ff8f5a');
 ctx.restore();
}
// v44: one tidy small level badge at the tower's bottom-right (replaces the per-level crown stacking)
function drawTowerLevelBadge(x,y,lv){
 if(lv<2)return;
 const txt='Lv.'+lv,w=lv>=10?24:20,h=11,bx=x+15,by=y+12;
 ctx.save();ctx.globalAlpha=.94;ctx.beginPath();if(ctx.roundRect){ctx.roundRect(bx-w/2,by-h/2,w,h,5)}else{ctx.rect(bx-w/2,by-h/2,w,h)}
 ctx.fillStyle='rgba(10,22,34,.82)';ctx.fill();ctx.strokeStyle=lv>=5?'#ffd97a':lv>=4?'#d7a8ff':lv>=3?'#9fe8ff':'#8fb6c2';ctx.lineWidth=1;ctx.stroke();
 ctx.font='900 8px system-ui,-apple-system,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=lv>=5?'#ffe9a6':lv>=4?'#efe0ff':'#dff3f5';ctx.fillText(txt,bx,by+.5);ctx.restore();
}
// v53 #12: 수정 궁수 전용 선명한 청록·금 활/화살 실루엣 — 화염 포탑과 한눈에 구분
function drawArcherAimBow(t,m){const a=t.aim||0,sq=towerFiringPulse(t),len=21;ctx.save();ctx.translate(m.x,m.y);ctx.rotate(a);ctx.lineCap='round';ctx.globalAlpha=.96;
 ctx.strokeStyle='#06262a';ctx.lineWidth=5.6;ctx.beginPath();ctx.arc(-4,0,11,-1.15,1.15);ctx.stroke();
 ctx.strokeStyle='#ffd86b';ctx.lineWidth=3;ctx.beginPath();ctx.arc(-4,0,11,-1.15,1.15);ctx.stroke();
 ctx.strokeStyle='#d9fff9';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(-4+Math.cos(-1.15)*11,Math.sin(-1.15)*11);ctx.lineTo(-4+Math.cos(1.15)*11,Math.sin(1.15)*11);ctx.stroke();
 ctx.strokeStyle='#0a2a2c';ctx.lineWidth=4.6;ctx.beginPath();ctx.moveTo(-4,0);ctx.lineTo(len-sq*6,0);ctx.stroke();
 ctx.strokeStyle='#7df9e6';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(-4,0);ctx.lineTo(len-sq*6,0);ctx.stroke();
 ctx.fillStyle='#e9fffb';ctx.beginPath();ctx.moveTo(len+5-sq*6,0);ctx.lineTo(len-sq*6,-3.6);ctx.lineTo(len-sq*6,3.6);ctx.closePath();ctx.fill();
 ctx.fillStyle='#ffd86b';ctx.beginPath();ctx.moveTo(-4,0);ctx.lineTo(-7.4,-2.6);ctx.lineTo(-7.4,2.6);ctx.closePath();ctx.fill();
 ctx.restore()}
function drawArcherBowEmblem(t,x,y,h,lift=0){const cx=x,cy=y-h-10-(lift||0),pl=.5+.5*Math.sin(elapsed*4+(t.tile.c||0)*1.1);ctx.save();ctx.translate(cx,cy);
 ctx.globalAlpha=.92;ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.fillStyle='rgba(6,36,42,.94)';ctx.fill();ctx.lineWidth=2.2;ctx.strokeStyle='#59f0e0';ctx.stroke();
 ctx.globalAlpha=.3+pl*.35;ctx.strokeStyle='#b9fff6';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,11.8,0,Math.PI*2);ctx.stroke();
 ctx.globalAlpha=1;ctx.lineCap='round';
 ctx.strokeStyle='#3a2408';ctx.lineWidth=5.2;ctx.beginPath();ctx.arc(-2,0,7.4,-1.25,1.25);ctx.stroke();
 ctx.strokeStyle='#ffd86b';ctx.lineWidth=2.9;ctx.beginPath();ctx.arc(-2,0,7.4,-1.25,1.25);ctx.stroke();
 ctx.strokeStyle='#b9fff6';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(.2,-7);ctx.lineTo(.2,7);ctx.stroke();
 ctx.strokeStyle='#06262a';ctx.lineWidth=4.2;ctx.beginPath();ctx.moveTo(-4,0);ctx.lineTo(6,0);ctx.stroke();
 ctx.strokeStyle='#7df9e6';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-4,0);ctx.lineTo(6,0);ctx.stroke();
 ctx.fillStyle='#e9fffb';ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(5,-2.8);ctx.lineTo(5,2.8);ctx.closePath();ctx.fill();
 ctx.fillStyle='#ffd86b';ctx.beginPath();ctx.moveTo(-4.4,0);ctx.lineTo(-7.4,-2.4);ctx.lineTo(-7.4,2.4);ctx.closePath();ctx.fill();
 ctx.restore()}
function drawTower(t){
 const {x,y}=t.tile,v=TYPES[t.type],h=27+t.level*8,m=weaponMount(t);
 ellipse(x+6,y+6,22,9,'#16333b66');poly(hexPts(x,y,.57),'#758477','#c5cfb988',1.4);drawTowerAwakening(t,x,y);
 if(spriteReady('tower-'+t.type)){
  // v22 3D tower sprite: ground contact shadow, level-scaled height, firing recoil + squash & stretch bounce.
  const sh=towerSpriteHeight(t),baseY=y+16,im=SPRITES['tower-'+t.type],w=sh*im.naturalWidth/im.naturalHeight;
  const sq=towerFiringPulse(t),face=towerFace(t),recoil=(t.type==='cannon'?10.5:5.5)*sq;
  ellipse(x,baseY-1,w*.42,5.5,'#0d1a2066');
  ctx.save();ctx.translate(x-Math.cos(t.aim||0)*recoil,baseY-Math.sin(t.aim||0)*recoil);ctx.scale(face*(1+.09*sq),1-.12*sq);ctx.drawImage(im,-w/2,-sh,w,sh);ctx.restore();
  /* v56: 발리스타 스프라이트 위 활/화살 오버레이 완전 제거 */
 }else if(t.type==='arrow'){
  const top=stoneBody(x,y,12,h-9,STONE.warm);
  // Timber upper story, open firing platform and proper crossbow.
  const yy=top-9;
  poly([[x-13,top+5],[x-13,yy],[x,yy-5],[x+13,yy],[x+13,top+5],[x,top+10]],'#976c46','#5d4635',1);
  poly([[x,yy-5],[x+13,yy],[x+13,top+5],[x,top+10]],'#64482f');
  line(x-11,top+4,x-11,yy+1,'#d6aa72',2.7);line(x+11,top+4,x+11,yy+1,'#b98c56',2.7);line(x-10,top+2,x-1,yy+2,'#d6aa72',2);line(x+1,top+3,x+11,yy+2,'#bc8b56',2);
  poly([[x-17,yy],[x,yy-7],[x+17,yy],[x,yy+7]],'#b68b59','#644934',1.3);
  for(const k of [-1,1])line(x+k*13,yy-1,x+k*13,yy+3,'#69482e',4);
  drawCrossbow(t,m);drawArcherAimBow(t,m)
 }else if(t.type==='cannon'){
  const top=stoneBody(x,y,17,h,STONE.iron);
  archDoor(x-5,y-9,7,16,'#333c40','#c5c4b5',1.2);line(x-12,top+8,x+11,top+8,'#a48351',2.5);
  battlements(x,top,17,STONE.iron);ellipse(m.x,m.y+3,12,7,'#7b6b59');barrel(m.x,m.y,t.aim,m.length,false)
 }else if(t.type==='frost'){
  const top=stoneBody(x,y,12,h,STONE.cool);
  archDoor(x-4,y-11,7,17,'#356d8d','#b6d9df',1.3);line(x-4,y-12,x-4,y-25,'#a5e1ed',1.1);
  peakedRoof(x,top,16,24,['#4f88b3','#365b88','#294b69']);line(x,top-24,x,top-35,'#b6d6dd',1.8);
  poly([[x,top-38],[x-4,top-30],[x,top-23],[x+4,top-30]],'#c9fbff','#609db9',.9)
 }else{
  const top=stoneBody(x,y,15,h,STONE.dark);
  archDoor(x-4,y-9,7,17,'#4e3669','#bb9dd1',1.2);line(x-4,y-11,x-4,y-23,'#d3baff',1.2);
  battlements(x,top,15,STONE.dark);ellipse(m.x,m.y+4,12,7,'#726386');barrel(m.x,m.y,t.aim,m.length,true);
  poly([[x-10,top-1],[x-7,top-5],[x-4,top-1],[x-7,top+3]],'#d0a9ff','#6c548e',.8)
 }
 if(isMvpTower(t))drawTowerCrown(t,x,y,h);
 drawTowerLevelBadge(x,y,t.level);
 if((t.disableTimer||0)>0)drawTowerDisabled(t,x,y,h);
 if((t.original||t)===selectedTower){poly(hexPts(x,y,.73),null,v.color,3)}
}
function enemyGrad(x0,y0,x1,y1,stops,fallback){const g=ctx.createLinearGradient?ctx.createLinearGradient(x0,y0,x1,y1):null;if(g&&g.addColorStop){for(const st of stops)g.addColorStop(st[0],st[1]);return g}return fallback}
function linearGrad(x0,y0,x1,y1,stops){try{const g=ctx.createLinearGradient?ctx.createLinearGradient(x0,y0,x1,y1):null;if(g&&g.addColorStop){for(const st of stops)g.addColorStop(st[0],st[1]);return g}}catch{}return null}
function radialGrad(x0,y0,r0,x1,y1,r1,stops){try{const g=ctx.createRadialGradient?ctx.createRadialGradient(x0,y0,r0,x1,y1,r1):null;if(g&&g.addColorStop){for(const st of stops)g.addColorStop(st[0],st[1]);return g}}catch{}return null}
// Soft radial glow for the organic frost jet (no hard ellipses). Falls back to a low-alpha blob when gradients are unavailable (Node test mocks).
function softGlow(x,y,r,inner,mid,fallbackColor='#bff0ff'){const g=radialGrad(x,y,0,x,y,r,[[0,inner],[.42,mid],[1,'rgba(60,170,255,0)']]);if(g){ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();return true}const a=ctx.globalAlpha;ctx.globalAlpha=a*.28;ellipse(x,y,r,r*.7,fallbackColor);ctx.globalAlpha=a;return false}
let PUFF_CACHE;
function puffSprite(){if(PUFF_CACHE!==undefined)return PUFF_CACHE;PUFF_CACHE=null;try{if(typeof document==='undefined'||!document.createElement)return null;const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');if(!g||!g.createRadialGradient)return null;const rg=g.createRadialGradient(32,32,0,32,32,32);if(!rg||!rg.addColorStop)return null;rg.addColorStop(0,'rgba(255,255,255,1)');rg.addColorStop(.3,'rgba(170,236,255,.62)');rg.addColorStop(.68,'rgba(90,200,255,.2)');rg.addColorStop(1,'rgba(60,170,255,0)');g.fillStyle=rg;g.fillRect(0,0,64,64);PUFF_CACHE=c}catch{}return PUFF_CACHE}
function fitText(text,cx,cy,size,maxW,color,outline,ow){ctx.save();ctx.font=`900 ${size}px system-ui,-apple-system,'Segoe UI',sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';const m=ctx.measureText?ctx.measureText(text):null,w=m&&m.width?m.width:maxW,sx=w>0?Math.min(1,maxW/w):1;ctx.translate(cx,cy);ctx.scale(sx,1);if(outline){ctx.lineWidth=(ow||2)/sx;ctx.lineJoin='round';ctx.strokeStyle=outline;ctx.strokeText(text,0,0)}ctx.fillStyle=color;ctx.fillText(text,0,0);ctx.restore()}
// v27: real 4-frame walk cycles (f0→f1→f2→f3 foot-anchored PNGs) for the 6 walkers, driven by distance travelled (e.walk px),
// so slows and freezes slow or stop the stride automatically. JAEYEONG84 (boss) keeps its 2-frame boss.png ↔ boss-b.png pair.
// No hop, no squash/stretch, no tilt — the legs and arms do the walking.
const ENEMY_STEP_DIST={runner:12,grunt:14,tank:17,boss:30,'boss-golem':19,'boss-lich':19};
const WALK4_KEYS={runner:1,grunt:1,tank:1,'boss-golem':1,'boss-lich':1};
function enemyWalk(e){
 const kind=bossSpriteKey(e),stepDist=ENEMY_STEP_DIST[kind]||22,d=Math.max(0,e.walk||0);
 const frames=WALK4_KEYS[kind]?4:2,frame=Math.floor(d/stepDist)%frames,phase=d/stepDist*Math.PI;
 return{bounce:0,tilt:0,sx:1,sy:1,shadow:1,shiftX:0,phase,air:0,stepDist,frame,frames};
}
// ── v28: comic/arcade centre KO finisher (~1.25s real time) — camera stays fixed (zoom 1.0, no zoom-in),
// the fallen boss bounces to screen centre along an arc spinning wildly, bounces with comic focus lines,
// 3 spinning yellow ⭐ stars + KO!, then shrinks and flies off to the upper-right with ✦ sparkles and
// the boss's own colour light shards (pure light, no blood or gore).
const BOSS_KILL_DUR=1.25,BOSS_KILL_SLOW=.22,BOSS_KILL_ZOOM=1.0;
const BOSS_KO_T1=.38,BOSS_KO_T2=.85,BOSS_KO_CX=.5,BOSS_KO_CY=.44;
function bossKillZoom(t){return 1}
function bossKillTimeScale(t){
 if(t<=0||t>=BOSS_KILL_DUR)return 1;
 const p=t/BOSS_KILL_DUR;
 if(p<.78)return BOSS_KILL_SLOW;
 const q=(p-.78)/.22,e=q*q*(3-2*q);
 return BOSS_KILL_SLOW+(1-BOSS_KILL_SLOW)*e;
}
function advanceBossKill(dtReal){
 if(!bossKillFx)return;
 bossKillFx.t+=dtReal;
 if(bossKillFx.t>=BOSS_KILL_DUR)bossKillFx=null;
}
function bossKoPose(f,t){
 const vw=viewWidth(),vh=viewHeight(),cx=vw*BOSS_KO_CX,cy=vh*BOSS_KO_CY,sp=viewPoint(f.x,f.y),start={x:sp.x,y:sp.y-30};
 if(t<BOSS_KO_T1){
  const q=Math.max(0,t/BOSS_KO_T1),e=1-Math.pow(1-q,2.1),arc=Math.sin(q*Math.PI)*Math.min(120,Math.max(64,Math.hypot(cx-start.x,cy-start.y)*.26));
  return{x:start.x+(cx-start.x)*e,y:start.y+(cy-start.y)*e-arc,rot:q*Math.PI*4,scale:1,alpha:1,phase:0,q};
 }
 if(t<BOSS_KO_T2){
  const q=(t-BOSS_KO_T1)/(BOSS_KO_T2-BOSS_KO_T1),hop=Math.abs(Math.sin(q*Math.PI*2))*(1-q*.4);
  return{x:cx,y:cy-hop*40,rot:Math.sin(q*Math.PI*4)*.16,scale:1+.05*Math.sin(q*Math.PI*4),alpha:1,phase:1,q};
 }
 const q=Math.min(1,(t-BOSS_KO_T2)/(BOSS_KILL_DUR-BOSS_KO_T2)),e=q*q*(3-2*q);
 return{x:cx+(vw*1.1-cx)*e,y:cy+(-vh*.14-cy)*Math.pow(q,1.3),rot:q*Math.PI*6,scale:Math.max(.12,1-e*.78),alpha:Math.max(0,1-Math.max(0,q-.75)*1.2),phase:2,q};
}
function drawBossKo(f,t){
 const pose=bossKoPose(f,t),vw=viewWidth(),vh=viewHeight(),cx=vw*BOSS_KO_CX,cy=vh*BOSS_KO_CY,style=BOSS_STYLES[f.variant]||BOSS_STYLES[0],key=BOSS_SPRITES[f.variant]||'boss';
 if(pose.phase===1){const q=pose.q,env=Math.min(1,q*8)*Math.min(1,(1-q)*5);ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle='#fffbe6';ctx.lineCap='round';for(let i=0;i<26;i++){const an=i*2.39996+.3,r0=108+((i*37)%42),r1=r0+34+((i*13)%40);ctx.globalAlpha=.72*env*(i%3===0?.65:1);ctx.lineWidth=1.5+(i%3)*1.3;ctx.beginPath();ctx.moveTo(cx+Math.cos(an)*r0,cy+Math.sin(an)*r0*.8);ctx.lineTo(cx+Math.cos(an)*r1,cy+Math.sin(an)*r1*.8);ctx.stroke()}ctx.restore()}
 if(t>=BOSS_KO_T1){const stA=t>=BOSS_KO_T2?Math.max(0,1-pose.q*1.6):1,hy=pose.y-52*pose.scale;for(let i=0;i<3;i++){const an=t*7+i*2.094;ctx.save();ctx.globalAlpha=.95*stA;label('⭐',pose.x+Math.cos(an)*30*pose.scale,hy+Math.sin(an*1.35)*5*pose.scale-5,15+(i%2)*2,'#ffe066');ctx.restore()}}
 if(pose.phase===2){const q=pose.q,al=Math.max(0,Math.sin(Math.min(1,q*1.6)*Math.PI));ctx.save();for(let i=0;i<10;i++){const an=i*.628+.4,r=(36+(i%4)*26)*(.4+q);ctx.globalAlpha=al*.95;label(i%2?'✦':'✧',cx+Math.cos(an)*r,cy+Math.sin(an)*r*.7,12+(i%3)*3,i%3===0?style[1]:i%3===1?style[2]:'#fff3c4');ctx.save();ctx.translate(cx+Math.cos(an)*r*.7,cy+Math.sin(an)*r*.55);ctx.rotate(an+q*4);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=al*.9;poly([[5,0],[0,-2],[-4,0],[0,2]],i%3===0?style[1]:i%3===1?style[2]:style[3]);ctx.restore()}ctx.restore()}
 ctx.save();ctx.translate(pose.x,pose.y);ctx.rotate(pose.rot);ctx.scale(pose.scale,pose.scale);ctx.globalAlpha=pose.alpha;
 if(spriteReady(key)){const im=SPRITES[key],h=SPRITE_ENEMY_H[key]*1.1,w=h*im.naturalWidth/im.naturalHeight;ctx.drawImage(im,-w/2,-h/2,w,h)}
 else{ctx.fillStyle=style[0];ctx.beginPath();ctx.ellipse(0,0,34,40,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=style[2];ctx.beginPath();ctx.arc(0,-12,9,0,Math.PI*2);ctx.fill();label('★',0,-34,26,'#ffe066')}
 ctx.restore();
 if(t>=BOSS_KO_T1&&t<BOSS_KO_T2+.16){const q=t-BOSS_KO_T1,pop=q<.1?.3+q/.1*.95:q<.2?1.25-(q-.1)/.1*.25:1,fade=t>BOSS_KO_T2?Math.max(0,1-(t-BOSS_KO_T2)/.16):1;ctx.save();ctx.translate(cx,cy-14);ctx.rotate(-.07);ctx.scale(pop*1.25,pop*1.25);ctx.globalAlpha=fade;ctx.font='900 34px system-ui,-apple-system,"Segoe UI",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=9;ctx.strokeStyle='#2b1208';ctx.strokeText('KO!',0,0);ctx.lineWidth=4.5;ctx.strokeStyle='#ffe066';ctx.strokeText('KO!',0,0);ctx.fillStyle='#ff3b30';ctx.fillText('KO!',0,0);ctx.lineWidth=1.2;ctx.strokeStyle='#fff7d6';ctx.strokeText('KO!',0,0);ctx.restore()}
}
function triggerBossKill(e){
 sfx('bossko',.24);
 const vi=bossVariantOf(e),style=BOSS_STYLES[vi];
 bossKillFx={t:0,x:e.x,y:e.y,variant:vi,color:style[2]};
 shakeScreen(2.2,.2);
 fx.push({kind:'bossFlash',x:e.x,y:e.y,lift:52,t:.34,max:.34,r:134,color:style[2]});
 fx.push({kind:'bossRing',x:e.x,y:e.y,lift:52,t:.66,max:.66,r:98,color:style[1],color2:style[2]});
 fx.push({kind:'bossRing',x:e.x,y:e.y,lift:52,t:.86,max:.86,r:140,color:style[2],color2:'#ffffff'});
 for(let i=0;i<26;i++){const ang=i*2.39996+.4,life=.58+(i%4)*.12;fx.push({kind:'bossShard',x:e.x,y:e.y,lift:52,ang,dist:46+(i%5)*17,size:4+(i%4)*2.2,rot:i*.7,spin:i%2?1:-1,t:life,max:life,color:i%3===0?style[1]:i%3===1?style[2]:style[3]})}
}
function drawBossFlash(f,a){radialFlash(f.x,f.y-(f.lift||0)*artScale(),f.r*(.45+.55*a),1-a,f.color||'#ffe08a')}
function drawBossRing(f,a){const e=1-Math.pow(1-a,2),r=14+e*(f.r||98),cy=f.y-(f.lift||0)*artScale();ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-a)*.9;ctx.strokeStyle=f.color;ctx.lineWidth=5*(1-a)+1.2;ctx.beginPath();ctx.arc(f.x,cy,r,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=(1-a)*.65;ctx.strokeStyle=f.color2||'#ffffff';ctx.lineWidth=2.2*(1-a)+.6;ctx.beginPath();ctx.arc(f.x,cy,r*.68,0,Math.PI*2);ctx.stroke();ctx.restore()}
function drawBossShard(f,a){const d=f.dist*(1-Math.pow(1-a,2)),x=f.x+Math.cos(f.ang)*d,y=f.y-(f.lift||0)*artScale()+Math.sin(f.ang)*d*.62-a*8*artScale();ctx.save();ctx.translate(x,y);ctx.rotate(f.ang+f.rot+a*3*f.spin);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-a)*.95;poly([[f.size,0],[0,-f.size*.36],[-f.size*.8,0],[0,f.size*.36]],f.color);ctx.globalAlpha=(1-a)*.8;line(0,0,0,-f.size*1.6,f.color,1.6);ctx.restore()}
// v53 #17: 배경 대비 — 눈(서리 고원) 흰 적은 짙은 림/그림자, 어두운 배경(심연의 왕좌·공허의 대지)은 밝은 후광/림
function enemyContrastMode(){const b=(MAPS[mapIndex]&&MAPS[mapIndex].biome)||'';return b==='ice'?'snow':(b==='abyss'||b==='void'||b==='ember')?'dark':'none'}
function drawEnemy(e){
 const tombK=e.fromTomb?TOMB_SPAWN_SCALE:1,fly=!!e.flyFree,s=(e.boss?1.78:e.kind==='tank'?1.32:e.kind==='runner'?.95:e.kind==='knight'?1.24:e.kind==='shield'?1.08:e.kind==='healer'?.98:e.kind==='goblin'?1.104:1.04)*tombK; // v48: 황금 고블린 1.2× 크게(.92→1.104)
 const x=e.x+(e.pt>0?e.px*(e.pt/e.pmax):0),y=e.y+(e.pt>0?e.py*(e.pt/e.pmax):0)+(fly?Math.sin(elapsed*3.2)*6:0);
 const runner=e.kind==='runner',tank=e.kind==='tank',boss=e.boss,icy=e.slow>0||freezeTimer>0,vi=bossVariantOf(e),style=BOSS_STYLES[vi];
 const walk=enemyWalk(e);
 const bob=freezeTimer>0?0:Math.sin(elapsed*(runner?22:13)+e.segment*1.4+e.progress*.13)*2.5;
 const step=freezeTimer>0?0:Math.sin(elapsed*(runner?22:13)+e.segment*1.4+e.progress*.13);
 const ep=e.path||path,segA=ep[e.segment],segB=ep[e.segment+1],segDx=segB?segB.x-segA.x:0,face=e.face??(segDx<-0.5?-1:segDx>0.5?1:1),ink='#232b36',flash=e.hit>0,sprKey=bossSpriteKey(e)==='goblin'?'goblin':bossSpriteKey(e),useSprite=spriteReady(sprKey);
 // Local-space helpers: every point is scaled by the enemy size and anchored on its ground position.
 const P=(pts,col,stroke=ink,w=1)=>poly(pts.map(([px,py])=>[x+px*s,y+py*s]),col,stroke,w*s);
 const L=(a,b,c,d,col,w)=>line(x+a*s,y+b*s,x+c*s,y+d*s,col,w*s);
 const E=(a,b,rx,ry,col)=>ellipse(x+a*s,y+b*s,rx*s,ry*s,col);
 const G=(x0,y0,x1,y1,stops,fb)=>enemyGrad(x+x0*s,y+y0*s,x+x1*s,y+y1*s,stops,fb);
 // Frozen ground glow and the boss's golden/red aura ring.
 if(icy){ellipse(x,y,18*s,9*s,'#83d9ff5a');effectRing(x,y,18*s,9*s,'#1c7299',3);effectRing(x,y,18*s,9*s,'#b3f5ff',2)}
 if(boss){
   const pul=.5+.5*Math.sin(elapsed*4.2+walk.phase*.35);
   ctx.save();ctx.globalCompositeOperation='screen';
   ctx.globalAlpha=.22+pul*.08;E(0,4,32+pul*2.5,14+pul,style[0]);
   ctx.globalAlpha=.17+pul*.06;E(0,4,24,10.5,style[1]);
   ctx.restore();
   ctx.save();
   ctx.globalAlpha=.9;ctx.strokeStyle=style[1];ctx.lineWidth=2.2*s;ctx.beginPath();ctx.ellipse(x,y+4*s,(27+pul*1.5)*s,(11.5+pul*.7)*s,0,0,Math.PI*2);ctx.stroke();
   ctx.globalAlpha=.75;ctx.strokeStyle=style[3];ctx.lineWidth=1.3*s;ctx.beginPath();ctx.ellipse(x,y+4*s,(22-pul)*s,(9.2-pul*.4)*s,0,0,Math.PI*2);ctx.stroke();
   for(let i=0;i<8;i++){const a=elapsed*1.4+i*Math.PI/4,px=x+Math.cos(a)*(27+pul*1.5)*s,py=y+4*s+Math.sin(a)*(11.5+pul*.7)*s;ctx.globalAlpha=.5+.4*Math.sin(elapsed*5+i);ellipse(px,py,(i%2?2.1:1.5)*s,(i%2?1.5:1.1)*s,i%2?style[2]:style[3])}
   ctx.restore();
   ctx.save();for(let i=0;i<6;i++){const t=(elapsed*.5+i*.19)%1;ctx.globalAlpha=(1-t)*.85;label(i%2?'✦':'✧',x+Math.sin(i*2.1+elapsed*.9)*24*s,y-(8+t*50)*s,11+(i%3)*2,i%2?style[2]:style[3])}ctx.restore();
   // v39: 심연의 마왕 — crimson-purple wing aura waves + rising dark embers
   if(e.abyss){const wp=.5+.5*Math.sin(elapsed*3.1);ctx.save();/* v52: 심연의 마왕 — 보라 바닥에 묻히지 않게 밝은 진홍/연보라 원형 후광을 스프라이트 뒤에 */const hR=(56+wp*6)*s,hg=radialGrad(x,y-46*s,5,x,y-46*s,hR,[[0,'rgba(255,196,226,.9)'],[.42,'rgba(214,112,255,.62)'],[.75,'rgba(150,60,220,.3)'],[1,'rgba(90,30,160,0)']]);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=.95;ctx.fillStyle=hg||'rgba(190,110,255,.4)';ctx.beginPath();ctx.arc(x,y-46*s,hR,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ffc2e2';ctx.lineWidth=2.2*s;ctx.globalAlpha=.7;ctx.beginPath();ctx.arc(x,y-46*s,hR*.92,0,Math.PI*2);ctx.stroke();ctx.globalCompositeOperation='lighter';for(const sd of [-1,1]){ctx.globalAlpha=.26+wp*.16;ctx.fillStyle=sd<0?'#b44dff':'#ff3d6e';ctx.beginPath();ctx.moveTo(x,y-44*s);ctx.quadraticCurveTo(x+sd*(44+wp*10)*s,y-(92+wp*10)*s,x+sd*(74+wp*12)*s,y-(44+wp*8)*s);ctx.quadraticCurveTo(x+sd*(52+wp*8)*s,y-40*s,x,y-26*s);ctx.closePath();ctx.fill();ctx.globalAlpha=.7;ctx.strokeStyle=sd<0?'#c98cff':'#ff7aa8';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(x,y-44*s);ctx.quadraticCurveTo(x+sd*(44+wp*10)*s,y-(92+wp*10)*s,x+sd*(74+wp*12)*s,y-(44+wp*8)*s);ctx.stroke()}for(let i=0;i<6;i++){const q=(elapsed*.6+i*.17)%1;ctx.globalAlpha=(1-q)*.8;ellipse(x+Math.sin(i*2.2+elapsed*1.4)*34*s,y+(10-q*70)*s,2.2,3.4,i%2?'#c98cff':'#ff5a8a')}ctx.restore()}
 }
 E(3,3.6+(fly?46/s:0),boss?21:13.5,boss?7.2:6.2,'#12242e9e');
 E(3,3.6+(fly?46/s:0),boss?13:8.4,boss?4.6:3.4,'#0d1a2055');
 if(useSprite){
   // v24 3D enemy sprite: body-type walk cycle (runner sprint lean, grunt march waddle, tank stomp squash, boss wide stride),
   // ground shadow shrinks with the bounce, flip along travel direction (never for bosses so cap/name stays readable), frost tint + hit flash.
   const sh=SPRITE_ENEMY_H[sprKey]*tombK,im=SPRITES[sprKey],ew=sh*im.naturalWidth/im.naturalHeight;let gy=y+3;
   const fl=sprKey!=='boss'&&face<0;let wx=x+walk.shiftX;
   // v27: 4-frame cycle f0→f3 for the 6 walkers when that frame's PNG is ready; otherwise fall back to the A/B pair
   // (boss / JAEYEONG84 always uses boss.png ↔ boss-b.png). Bosses never flip horizontally in any frame.
   const f4Key=sprKey+'-f'+walk.frame,abKey=walk.frame%2===1&&spriteReady(sprKey+'-b')?sprKey+'-b':sprKey;
   const walkKey=walk.frames===4&&spriteReady(f4Key)?f4Key:abKey;
   // v39: knight lunge tilt · abyss flying sway · golden goblin coin afterimages + crown
   const atkQ=boss&&e.atkT>0?Math.sin(Math.min(1,e.atkT/BOSS_ATK_TIME)*Math.PI):0,atkOffX=atkQ*(e.atkDx||0)*20,atkOffY=atkQ*(e.atkDy||0)*12;const lungeRot=(e.kind==='knight'&&e.lungeT>0?face*.34*Math.sin(Math.min(1,e.lungeT/KNIGHT_LUNGE_TIME)*Math.PI):0)+(boss?face*.30*atkQ:0),flySway=fly?Math.sin(elapsed*2.2)*.05:0;
   wx+=atkOffX;gy+=atkOffY;ellipse(wx,gy+(fly?46:0),ew*.30*walk.shadow,Math.max(4.5,ew*.10)*walk.shadow,'#0d1a2066');
   if(e.kind==='goblin'){ctx.save();ctx.globalCompositeOperation='lighter';for(let k=1;k<=2;k++){ctx.globalAlpha=.16/k;drawGroundSprite(walkKey,wx-face*13*k,gy-walk.bounce,sh,{flip:fl,tint:'gold'})}const gh=.5+.5*Math.sin(elapsed*6.4);ctx.globalAlpha=.42+gh*.34;ellipse(wx,gy+3,sh*(.52+.10*gh),sh*(.17+.04*gh),'#ffd23c');ctx.globalAlpha=.9;ctx.strokeStyle='#fff2a8';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(wx,gy+3,sh*(.46+.16*gh),sh*(.14+.05*gh),0,0,Math.PI*2);ctx.stroke();ctx.restore();for(let i=0;i<3;i++){const q=(elapsed*1.9+i*.33)%1;ctx.save();ctx.globalAlpha=(1-q)*.85;label('🪙',wx-face*(12+q*24),gy-sh*.5-q*14,9,'#ffe066');ctx.restore()}for(let i=0;i<5;i++){const q=(elapsed*1.45+i*.21)%1;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-q)*.95;label(i%2?'✦':'✧',wx-face*(10+q*46)+Math.sin(i*2.1+elapsed*3)*6,gy-sh*(.28+.5*q)+Math.cos(i*1.7)*4,10-i*1.2,i%2?'#ffe066':'#fff6c8');ctx.restore()}for(let i=0;i<4;i++){const q=(elapsed*1.1+i*.27)%1;ctx.save();ctx.globalAlpha=(1-q)*.8;ellipse(wx-face*(8+q*40),gy+4-q*10+Math.sin(i+elapsed*4)*3,2.2,2.2,'#ffd866');ctx.restore()}
    // v46: 전용 3D 황금 고블린(goblin.png) — 중복 왕관 대신 머리 위 은은한 황금 글로우 링
    ctx.save();ctx.globalCompositeOperation='lighter';const gp=.5+.5*Math.sin(elapsed*5.2);ctx.globalAlpha=.34+gp*.22;ellipse(wx,gy-sh*.62,sh*.5,sh*.52,'#ffe066');ctx.globalAlpha=.6+gp*.3;ctx.strokeStyle='#fff3b0';ctx.lineWidth=1.6;ctx.beginPath();ctx.ellipse(wx,gy-sh*.18,sh*.34,sh*.12,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
   const cm=enemyContrastMode();
   if(cm==='snow'){ctx.save();ctx.globalAlpha=.46;ellipse(wx,gy-sh*.38,Math.max(ew*.5,sh*.32),sh*.5,'#0d2a3e');ctx.restore();drawGroundSprite(walkKey,wx,gy-walk.bounce,sh*1.08,{flip:fl,rotate:walk.tilt+lungeRot+flySway,tint:'dark',alpha:.88})}
   else if(cm==='dark'){const hr=Math.max(ew,sh)*.62,hg=radialGrad(wx,gy-sh*.46,2,wx,gy-sh*.46,hr,[[0,'rgba(255,240,196,.6)'],[.5,'rgba(255,216,140,.28)'],[1,'rgba(255,200,100,0)']]);ctx.save();ctx.fillStyle=hg||'rgba(255,230,170,.42)';ctx.beginPath();ctx.arc(wx,gy-sh*.46,hr,0,Math.PI*2);ctx.fill();ctx.restore();drawGroundSprite(walkKey,wx,gy-walk.bounce,sh*1.08,{flip:fl,rotate:walk.tilt+lungeRot+flySway,tint:'rim',alpha:.85})}
   drawGroundSprite(walkKey,wx,gy-walk.bounce,sh,{flip:fl,rotate:walk.tilt+lungeRot+flySway,sx:walk.sx,sy:walk.sy});
   if(icy)drawGroundSprite(walkKey,wx,gy-walk.bounce,sh,{flip:fl,rotate:walk.tilt+lungeRot+flySway,sx:walk.sx,sy:walk.sy,tint:'ice',alpha:.62});
   if(flash)drawGroundSprite(walkKey,wx,gy-walk.bounce,sh,{flip:fl,rotate:walk.tilt+lungeRot+flySway,sx:walk.sx,sy:walk.sy,tint:'flash',alpha:Math.min(1,(e.hit||0)*6)});
 }else if(runner){
   // ── RUNNER: hooded sprinter with a streaming crimson scarf, twin daggers and speed afterimages.
   const rHi=icy?'#e6fcff':'#f1b877',rMid=icy?'#9fd8ee':'#c97b50',rLo=icy?'#4f86a3':'#7e4a3c',rEdge=icy?'#2f5b70':'#4a2c26',sc1=icy?'#9fd8ee':'#ff9a4d',sc2=icy?'#6fa9c8':'#e2452f',glow=icy?'#d5fbff':'#ffe3a0';
   ctx.save();
   ctx.globalAlpha=.26*(freezeTimer>0?0:1);P([[-face*9,-24],[-face*18,-31],[-face*27,-23],[-face*19,-11],[-face*9,-6]],icy?'#bdf2ff':'#ffd28a');
   ctx.globalAlpha=.15*(freezeTimer>0?0:1);P([[-face*15,-21],[-face*27,-27],[-face*38,-17],[-face*27,-6],[-face*15,-1]],'#ffb066');
   ctx.restore();
   for(let i=0;i<3;i++){const off=(elapsed*70+i*13)%20;ctx.save();ctx.globalAlpha=.42*(1-off/20)*(freezeTimer>0?0:1);L(-face*(12+off),3.6-i*2.2,-face*(26+off),3.6-i*2.2,'#ffe6c0',1.5);ctx.restore()}
   ctx.save();if(step){ctx.translate(x,y);ctx.rotate(face*.15);ctx.translate(-x,-y)}
   const w1=Math.sin(elapsed*14+e.segment)*3.4,w2=Math.sin(elapsed*14+1.5+e.segment)*3.4;
   P([[-face*4,-25],[-face*15,-27+w1*.5],[-face*31,-23+w1],[-face*29,-18+w1],[-face*14,-20+w1*.4],[-face*4,-20]],G(-face*4,-26,-face*32,-18,[[0,sc1],[1,sc2]],sc1),'#7d2f28',1);
   P([[-face*4,-22],[-face*17,-18+w2*.6],[-face*32,-13+w2],[-face*29,-9+w2],[-face*14,-14+w2*.5],[-face*4,-17]],'#ffc074','#8c442f',.9);
   const stride=step;
   L(-3,-9,-3-face*(5+stride*4),1.2,rLo,3.8);L(3,-9,3+face*(5-stride*4),1.2,rMid,3.8);
   E(-3-face*(6+stride*4),1.7,3.1,1.9,rEdge);E(3+face*(6-stride*4),1.7,3.1,1.9,rEdge);
   P([[-6.5,-23],[-7,-12.5],[0,-8.5],[7,-12.5],[6.5,-23],[0,-26.5]],G(0,-26.5,0,-8.5,[[0,rHi],[.5,rMid],[1,rLo]],rMid),ink,1.15);
   P([[0,-26.5],[6.5,-23],[7,-12.5],[0,-8.5]],rLo);
   L(-6,-20.5,5.2,-11.5,'#4a3328',1.7);E(-.6,-15.6,1.5,1.5,icy?'#bfe9fa':'#f3ca6b');
   L(-6,-20,-11,-13.5,rLo,3.2);L(6,-20,11.5,-16,rLo,3.2);
   for(const [hx,hy,dx,dy] of [[-11.5,-12.5,face*11,-5],[11.5,-15,face*12,-2]]){
     L(hx,hy,hx+dx,hy+dy,'#3a4652',3.2);
     L(hx,hy,hx+dx,hy+dy,icy?'#e6fcff':'#eef5f8',1.9);
     L(hx+dx*.18,hy+dy*.18,hx+dx*.92,hy+dy*.92,'#ffffff',.7);
     L(hx-dy*.28,hy+dx*.28,hx+dy*.28,hy-dx*.28,icy?'#bfe9fa':'#d9a94e',1.7);
   }
   P([[-8,-24.5],[-9,-30],[-2,-36],[4,-36.3],[9,-31],[8,-24.5],[4,-21.5],[-4,-21.5]],G(-8,-36,8,-22,[[0,rHi],[.5,rMid],[1,rLo]],rMid),ink,1.2);
   P([[-5.4,-29.2],[5.4,-29.6],[4.4,-24.3],[0,-22.3],[-4.4,-24.3]],'#2a2128',ink,.8);
   E(-2.4,-27,1.4,1.15,glow);E(2.6,-27.1,1.4,1.15,glow);
   P([[-1,-36.4],[-face*4.5,-38.8],[3,-36.4]],rHi,ink,.9);
   P([[-5.4,-22.5],[5.4,-23],[4.4,-19.6],[-4.4,-19.6]],sc1,'#7d2f28',.9);
   ctx.restore();
 }else if(tank){
   // ── TANK: horned iron juggernaut with riveted tower shield and war hammer.
   const tHi=icy?'#e6fcff':'#cfd6df',tMid=icy?'#9fd8ee':'#8b95a3',tLo=icy?'#4f8fb0':'#4f5a6b',tEdge=icy?'#2f5d78':'#333c4a',brass=icy?'#bfe9fa':'#d9a94e',eyeC=icy?'#d5fbff':'#ffd27a';
   if(freezeTimer<=0){for(const side of [-1,1]){const ph=(elapsed*5.5+e.segment*.7+(side>0?.5:0))%1;ctx.save();ctx.globalAlpha=(1-ph)*.4;E(side*(9+ph*11),3.2-ph*1.5,3.2+ph*3.4,1.5+ph*1.5,'#d9e6e2');ctx.restore()}}
   const stomp=step;
   L(-6.5,-10,-7.5+stomp*1.2,1.5,tLo,6.4);L(6.5,-10,7.5-stomp*1.2,1.5,tLo,6.4);
   E(-8+stomp*1.2,2,5.2,2.5,tEdge);E(8-stomp*1.2,2,5.2,2.5,tEdge);
   // war hammer (back side, raised)
   const hx=-face*15.5,hy=-13;
   L(hx,hy,hx-face*3.4,-33-bob*.4,'#4c3628',4.8);
   L(hx,hy,hx-face*3.4,-33-bob*.4,'#a97d4f',2.8);
   P([[hx-face*3.4-7.5,-40-bob*.4],[hx-face*3.4+7.5,-40-bob*.4],[hx-face*3.4+7.5,-30-bob*.4],[hx-face*3.4-7.5,-30-bob*.4]],G(hx-face*3.4-7,-40,hx-face*3.4+7,-30,[[0,tHi],[.5,tMid],[1,tLo]],tMid),ink,1.4);
   P([[hx-face*3.4-7.5,-40-bob*.4],[hx-face*3.4+7.5,-40-bob*.4],[hx-face*3.4+7.5,-36.5-bob*.4],[hx-face*3.4-7.5,-36.5-bob*.4]],'#ffffff40');
   L(hx-face*3.4-3.8,-35-bob*.4,hx-face*3.4+3.8,-35-bob*.4,brass,1.3);
   // torso / cuirass
   P([[-12,-26],[-13,-13],[0,-8],[13,-13],[12,-26],[0,-29.5]],G(0,-29.5,0,-8,[[0,tHi],[.5,tMid],[1,tLo]],tMid),ink,1.5);
   P([[0,-29.5],[12,-26],[13,-13],[0,-8]],tLo);
   P([[-8,-24],[-2,-26],[-1,-15],[-7,-13]],'#ffffff2e');
   L(-10,-22,-6,-12,tHi,1.4);L(-9.5,-19,-8,-14,tHi,.9);
   P([[-12.5,-13],[12.5,-13],[12,-9],[0,-6.5],[-12,-9]],'#3c3430',ink,1.1);
   E(0,-10.2,2.4,2.1,brass);E(-8,-10.6,1.1,1.1,brass);E(8,-10.6,1.1,1.1,brass);
   P([[-10,-8],[-2,-6.8],[-3,-2],[-10,-3.4]],tMid,ink,1);P([[2,-6.8],[10,-8],[10,-3.4],[3,-2]],tMid,ink,1);
   // giant spiked pauldrons
   for(const sd of [-1,1]){
     P([[sd*16,-25],[sd*7,-29],[sd*5,-21],[sd*10,-16],[sd*17,-18]],G(sd*16,-29,sd*6,-18,[[0,tHi],[.55,tMid],[1,tLo]],tMid),ink,1.3);
     P([[sd*13,-27],[sd*17,-32.5],[sd*12,-29]],tHi,ink,.9);
     E(sd*12,-22.5,1.3,1.3,tEdge);E(sd*9.4,-24.2,1.1,1.1,tEdge);E(sd*14.6,-20,1.1,1.1,tEdge);
   }
   L(-14,-18,-16,-9,tLo,5.4);E(-16,-7.6,3.2,2.8,tEdge);
   L(14,-18,17,-12,tLo,5.4);
   // tower shield
   const sx=face*15.5,sy=-15;
   P([[sx-8.5,sy+9.5],[sx-9.5,sy-7],[sx-7,sy-13.5],[sx,sy-16],[sx+7,sy-13.5],[sx+9.5,sy-7],[sx+8.5,sy+9.5],[sx,sy+12.5]],G(sx-8,sy-15,sx+8,sy+11,[[0,tHi],[.45,tMid],[1,tLo]],tMid),ink,1.5);
   P([[sx,sy-16],[sx+7,sy-13.5],[sx+9.5,sy-7],[sx+8.5,sy+9.5],[sx,sy+12.5]],tLo);
   P([[sx-6.2,sy+7.6],[sx-7,sy-6],[sx-5,sy-11],[sx,sy-13],[sx+5,sy-11],[sx+7,sy-6],[sx+6.2,sy+7.6],[sx,sy+9.6]],icy?'#5a9fbe':'#414b5e',ink,.9);
   P([[sx,sy-7.5],[sx+4,sy-1.5],[sx,sy+6],[sx-4,sy-1.5]],brass,ink,.8);
   P([[sx,sy-3.4],[sx+1.9,sy-1.2],[sx,sy+2.6],[sx-1.9,sy-1.2]],icy?'#6fb7d4':'#5a4636');
   for(const [rx,ry] of [[-6.6,-8.8],[0,-12.6],[6.6,-8.8],[-7.1,0],[7.1,0],[-6.4,7.6],[0,10.2],[6.4,7.6]])P([[sx+rx-.9,sy+ry-.9],[sx+rx+.9,sy+ry-.9],[sx+rx+.9,sy+ry+.9],[sx+rx-.9,sy+ry+.9]],brass);
   L(sx-7.6,sy-9,sx-4.6,sy-12.2,'#ffffff88',1.4);
   // horned iron helm
   P([[-10.5,-27],[-10.5,-33],[-6,-37],[0,-38.5],[6,-37],[10.5,-33],[10.5,-27],[6,-24],[-6,-24]],G(-8,-38,8,-25,[[0,tHi],[.5,tMid],[1,tLo]],tMid),ink,1.5);
   P([[0,-38.5],[6,-37],[10.5,-33],[10.5,-27],[6,-24],[0,-25]],tLo);
   P([[-9.5,-35],[-14.5,-39.5],[-20.5,-39],[-16,-36],[-11,-32]],G(-20,-39.5,-10,-33,[[0,'#fff3d6'],[1,icy?'#9fd8ee':'#c9a06a']],'#e8d0ac'),ink,1.2);
   P([[9.5,-35],[14.5,-39.5],[20.5,-39],[16,-36],[11,-32]],G(20,-39.5,10,-33,[[0,'#fff3d6'],[1,icy?'#9fd8ee':'#c9a06a']],'#e8d0ac'),ink,1.2);
   L(-10,-33,10,-33,tLo,2.6);L(-10,-34.2,10,-34.2,tHi,1);
   for(const rx of [-7,-3.5,0,3.5,7])P([[rx-.9,-34.3],[rx+.9,-34.3],[rx+.9,-32.5],[rx-.9,-32.5]],brass);
   P([[-8,-31.5],[8,-31.5],[6.5,-28],[-6.5,-28]],'#1e2531',ink,.9);
   E(-3.2,-29.8,1.9,1.5,eyeC);E(3.2,-29.8,1.9,1.5,eyeC);
   ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.55;E(-3.2,-29.8,4,2.8,eyeC);E(3.2,-29.8,4,2.8,eyeC);ctx.restore();
   P([[-1.2,-33.6],[1.2,-33.6],[1.8,-27.5],[-1.8,-27.5]],tHi,ink,.8);
   L(-4,-26.2,4,-26.2,'#1e2531',1.8);L(-3,-26.2,-3,-24.4,'#1e2531',1.2);L(0,-26.2,0,-24.4,'#1e2531',1.2);L(3,-26.2,3,-24.4,'#1e2531',1.2);
 }else if(boss){
   // ── BOSS · JAEYEONG84: burgundy cap with white JAEYEONG84, gold mirrored sunglasses, 3-stripe teal sport tee.
   const capA=icy?'#9fc4da':'#a5303f',capB=icy?'#5b7f9c':'#5e1626',capHi=icy?'#d9f4ff':'#e2657a';
   const skinHi=icy?'#e3f5fb':'#f7ca9c',skinMid=icy?'#bcdbe6':'#e8a672',skinLo=icy?'#8fbccd':'#c7814f';
   const teeHi=icy?'#c4eef9':'#3f97b8',teeMid=icy?'#86bfd6':'#2a7d9e',teeLo=icy?'#4f8aa5':'#17475f';
   const white=icy?'#f2fdff':'#f7f4ea';
   const stp=step;
   // sneakers and legs
   L(-5.6,-14,-6.4+stp*1.4,-3.4,'#2c3545',5.6);L(5.6,-14,6.4-stp*1.4,-3.4,'#2c3545',5.6);
   E(-6.6+stp*1.4,-1.6,4.8,2.7,icy?'#e3f5fb':'#f5f2e9');E(6.6-stp*1.4,-1.6,4.8,2.7,icy?'#e3f5fb':'#f5f2e9');
   E(-6.6+stp*1.4,-.1,4.4,1.1,'#bfb8a8');E(6.6-stp*1.4,-.1,4.4,1.1,'#bfb8a8');
   // arms: sleeves, forearms, clenched fists
   L(-10.6,-24,-13.6,-16.5,teeMid,5.2);L(-13.6,-16.5,-13.2,-10.6,skinLo,3.6);E(-13.1,-9,2.7,2.5,skinHi);
   L(10.6,-24,13.6,-16.5,teeMid,5.2);L(13.6,-16.5,13.2,-10.6,skinLo,3.6);E(13.1,-9,2.7,2.5,skinHi);
   // sport tee torso
   P([[-10.5,-28],[0,-30.6],[10.5,-28],[11.2,-20],[9.2,-12],[0,-10],[-9.2,-12],[-11.2,-20]],G(-8,-30.5,8,-10.5,[[0,teeHi],[.55,teeMid],[1,teeLo]],teeMid),ink,1.5);
   P([[0,-30.6],[10.5,-28],[11.2,-20],[9.2,-12],[0,-10]],teeLo);
   P([[-8,-26],[-3,-28.4],[-2,-20],[-7,-17]],'#ffffff2b');
   E(0,-29.4,5,2.3,teeLo);E(0,-30,3.6,1.5,skinMid);
   // three white stripes flowing from collar over both shoulders and sleeves
   for(const sd of [-1,1])for(const k of [-1,0,1])L(sd*(3.2+k*2.2),-29.6+k*.3,sd*(12.6+k*1.6),-19.9+k*.3,white,.95);
   P([[5.2,-15.4],[7.4,-15.4],[6.9,-14],[5.7,-14]],white);P([[5.9,-16.2],[6.7,-16.2],[6.7,-15.7],[5.9,-15.7]],white);
   // neck and head
   E(0,-29.8,3.4,2.4,skinLo);
   E(-8.4,-33.6,2,2.6,skinMid);E(8.4,-33.6,2,2.6,skinMid);
   P([[-7.8,-36.6],[-8.6,-33],[-6.6,-29.8],[0,-28.4],[6.6,-29.8],[8.6,-33],[7.8,-36.6],[0,-38.4]],G(-6,-38,6,-29,[[0,skinHi],[.6,skinMid],[1,skinLo]],skinHi),ink,1.45);
   P([[0,-28.6],[6.6,-29.8],[8.4,-33],[0,-33.4]],icy?'#8fbccd66':'#c7814f55');
   E(-3.2,-31.4,1.8,1.05,icy?'#ffffff40':'#ffe2bd77');
   ctx.save();ctx.strokeStyle='#a2603c';ctx.lineWidth=1.05*s;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+.4*s,y-33*s);ctx.quadraticCurveTo(x+1.7*s,y-31.6*s,x+.7*s,y-31.1*s);ctx.stroke();
   ctx.strokeStyle='#7c4730';ctx.lineWidth=1.25*s;ctx.beginPath();ctx.moveTo(x-2.7*s,y-30.3*s);ctx.quadraticCurveTo(x+.3*s,y-29.2*s,x+3.2*s,y-30.7*s);ctx.stroke();ctx.restore();
   // gold mirrored sunglasses with thick black frame and diagonal reflections
   for(const side of [-1,1]){
     const pts=[[side*.9,-35.3],[side*7.9,-35.3],[side*8.4,-32.2],[side*6.8,-31.0],[side*2.7,-31.25],[side*.9,-32.25]].map(([px,py])=>[x+px*s,y+py*s]);
     ctx.save();ctx.beginPath();pts.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath();
     ctx.fillStyle=G(0,-36,0,-31,[[0,'#ffe27a'],[.32,'#ffab3d'],[.64,'#e8741f'],[.85,'#ffc45c'],[1,'#b8481a']],icy?'#bfe9fa':'#ffb347');ctx.fill();
     ctx.strokeStyle='#111318';ctx.lineWidth=2.2*s;ctx.stroke();ctx.clip();
     ctx.globalAlpha=.5;poly([[x+side*4.0*s,y-37*s],[x+side*5.8*s,y-37*s],[x+side*1.9*s,y-30.4*s],[x+side*.2*s,y-30.4*s]],'#fffbe6');
     ctx.globalAlpha=.26;poly([[x+side*6.9*s,y-37*s],[x+side*7.7*s,y-37*s],[x+side*3.8*s,y-30.4*s],[x+side*3.0*s,y-30.4*s]],'#ffffff');
     ctx.globalAlpha=.3;ellipse(x+side*4.5*s,y-32.6*s,4.0*s,.85*s,'#fff3c4');
     ctx.restore();
   }
   L(-8.2,-35.2,8.2,-35.2,'#111318',2.6);
   L(-1.5,-35.0,1.5,-35.0,'#111318',2.4);
   L(-8.8,-34.9,-10.2,-34.1,'#111318',1.8);L(8.8,-34.9,10.2,-34.1,'#111318',1.8);
   // burgundy cap: dome, curved brim, bold white JAEYEONG84 across the front panel
   P([[-9,-37.4],[-8.7,-39.6],[-4.6,-41],[0,-41.4],[4.6,-41],[8.7,-39.6],[9,-37.4],[0,-36.6]],G(-6,-41.4,6,-36.6,[[0,capHi],[.34,capA],[1,capB]],capA),'#2a1118',1.5);
   L(-4.4,-40.8,-2.2,-37.2,capB,1);L(4.4,-40.8,2.2,-37.2,capB,1);L(0,-41.4,0,-36.7,capB,.9);
   P([[-10.2,-37.5],[10.2,-37.5],[11,-36.5],[7.2,-35.9],[-7.2,-35.9],[-11,-36.5]],G(0,-37.6,0,-35.8,[[0,capA],[1,capB]],capA),'#2a1118',1.35);
   L(-8.4,-36.6,8.4,-36.6,capHi,.75);
   fitText('JAEYEONG84',x,y-39.05*s,6.1*s,15.4*s,'#fdf8f0','#3d1019',1.9*s);
   E(0,-41.5,1.5,1.1,capHi);
 }else{
   // ── GRUNT: armored footman with plumed helm, pauldrons, round shield and raised sword.
   const gHi=icy?'#e6fcff':'#cdd7e6',gMid=icy?'#9fd8ee':'#7f8ca3',gLo=icy?'#4f91b0':'#47536a',gEdge=icy?'#2f6788':'#2a3345';
   const capeA=icy?'#5f86ad':'#7a3f6a',capeB=icy?'#3d5e85':'#472444',eyeC=icy?'#d5fbff':'#f2c94c',crest=icy?'#c9f6ff':'#d2a1fc';
   // flowing cape behind the armour
   const cb=Math.sin(elapsed*6+e.segment)*2.2;
   P([[-11,-25],[11,-25],[16+cb*.6,-8],[12+cb,-1+bob*.3],[0,-4],[-12+cb,-1-bob*.3],[-16+cb*.6,-8]],G(-12,-25,12,-2,[[0,capeA],[1,capeB]],capeA),capeB,1.2);
   P([[0,-25],[11,-25],[16+cb*.6,-8],[12+cb,-1+bob*.3],[0,-4]],capeB);
   // stepping legs and boots
   L(-4.5,-7,-5.5+step*1.8,1.4,gLo,4.6);L(4.5,-7,5.5-step*1.8,1.4,gLo,4.6);
   E(-5.7+step*1.8,1.8,3.6,2.2,gEdge);E(5.7-step*1.8,1.8,3.6,2.2,gEdge);
   E(-6.2+step*1.8,.9,2.6,1.2,gMid);E(5.2-step*1.8,.9,2.6,1.2,gMid);
   // sword raised on the off-hand side
   const swx=-face*13,swy=-12;
   L(swx,swy,swx-face*3.5,-32-bob*.5,'#3d4754',4.2);
   L(swx,swy,swx-face*3.5,-32-bob*.5,icy?'#e6fcff':'#dfe7f0',2.4);
   L(swx-face*.5,swy-2,swx-face*3.9,-28-bob*.5,'#ffffff',.8);
   L(swx-face*2.3-2.4,swy-3.4,swx-face*2.3+2.4,swy-2.6,icy?'#bfe9fa':'#d9a94e',2.2);
   E(swx,swy+1.2,1.5,1.5,icy?'#bfe9fa':'#d9a94e');
   // off-hand arm
   L(-11,-18,-12.5,-13,gLo,4.2);E(-12.6,-11.6,2.5,2.2,'#5a4636');
   // armoured torso
   P([[-9,-25],[-10,-12],[0,-8],[10,-12],[9,-25],[0,-28]],G(0,-28,0,-8,[[0,gHi],[.55,gMid],[1,gLo]],gMid),ink,1.3);
   P([[0,-28],[9,-25],[10,-12],[0,-8]],gLo);
   L(-6,-24,-3,-13,gHi,1.6);L(-7.5,-22,-6,-15,gHi,1);
   P([[-9.5,-11],[9.5,-11],[9.5,-8],[0,-6.5],[-9.5,-8]],'#4c3a30',ink,1);
   E(0,-9.3,1.9,1.6,icy?'#c9f6ff':'#f1c659');
   P([[-8,-8],[-2,-7],[-3,-3],[-8,-4]],gMid,ink,.9);P([[2,-7],[8,-8],[8,-4],[3,-3]],gMid,ink,.9);
   // shoulder pauldrons with trim and rivets
   P([[-13,-24],[-7,-27],[-5,-21],[-9,-17],[-14,-19]],G(-13,-27,-6,-18,[[0,gHi],[1,gMid]],gMid),ink,1.2);
   P([[13,-24],[7,-27],[5,-21],[9,-17],[14,-19]],G(13,-27,6,-18,[[0,gHi],[1,gMid]],gMid),ink,1.2);
   E(-11,-22.5,1.1,1.1,gEdge);E(11,-22.5,1.1,1.1,gEdge);
   L(-12.5,-20,-8.5,-18,crest,1.3);L(12.5,-20,8.5,-18,crest,1.3);
   // front arm + round shield
   L(11,-18,13,-13,gLo,4.2);
   const shx=face*13.5,shy=-14-bob*.25;
   E(shx+.8,shy+.8,10.6,11.4,ink);
   E(shx,shy,10,10.8,G(shx-7,shy-9,shx+7,shy+9,[[0,gHi],[.45,gMid],[1,gLo]],gMid));
   E(shx,shy,7.2,8,icy?'#6fb7d4':'#384a63');
   E(shx-1.2,shy-1.4,5.4,6.2,G(shx-5,shy-6,shx+4,shy+5,[[0,'#9db0cc'],[1,'#4d5f7c']],'#5f7190'));
   P([[shx,shy-4.4],[shx+3.1,shy],[shx,shy+4.4],[shx-3.1,shy]],crest,ink,.8);
   E(shx,shy,1.3,1.3,'#fdf6d8');
   ctx.save();ctx.strokeStyle='#ffffff88';ctx.lineWidth=1.2*s;ctx.beginPath();ctx.arc(x+shx*s,y+shy*s,8.2*s,-2.5,-.9);ctx.stroke();ctx.restore();
   // gorget and plumed helm with visor slit and glowing eyes
   E(0,-26,4.2,2.2,gLo);
   P([[-8.5,-28.5],[-8,-33.5],[0,-36.5],[8,-33.5],[8.5,-28.5],[5,-25.5],[-5,-25.5]],G(-6,-36.5,6,-26,[[0,gHi],[.5,gMid],[1,gLo]],gMid),ink,1.3);
   P([[0,-36.5],[8,-33.5],[8.5,-28.5],[5,-25.5],[0,-26]],gLo);
   P([[-7,-31.8],[7,-31.8],[6,-28.4],[-6,-28.4]],'#232c3a',ink,.9);
   E(-3,-30.1,1.5,1.4,eyeC);E(3,-30.1,1.5,1.4,eyeC);
   ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.5;E(-3,-30.1,3.4,2.6,eyeC);E(3,-30.1,3.4,2.6,eyeC);ctx.restore();
   P([[-1.1,-33.2],[1.1,-33.2],[1.5,-27.8],[-1.5,-27.8]],gHi,ink,.8);
   L(-8.2,-33.6,8.2,-33.6,gLo,2.2);L(-8,-33.6,8,-33.6,gHi,.9);
   E(-6.4,-33.5,.9,.9,gEdge);E(6.4,-33.5,.9,.9,gEdge);
   P([[-1.4,-36.4],[0,-38.6+bob*.2],[1.4,-36.4],[1,-33.8],[-1,-33.8]],crest,ink,.9);
   P([[-4.6,-35.4],[-3,-38],[0,-37.6],[-1.6,-35.2]],crest,ink,.8);
   P([[4.6,-35.4],[3,-38],[0,-37.6],[1.6,-35.2]],crest,ink,.8);
 }
 // v38: stage-unlocked enemy tells — shield cyan aura, healer green pulse, enraged knight red afterimage, heal glow
 if(e.kind==='shield'){const pul=.5+.5*Math.sin(elapsed*5+e.segment);ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.26+pul*.14;E(0,-15,20+pul*1.5,23+pul*1.5,'#3fd0ff');ctx.restore();ctx.save();ctx.globalAlpha=.78;effectRing(x,y-15*s,18*s+pul*1.5,21*s+pul*1.5,'#7fe8ff',2.1);effectRing(x,y-15*s,13*s+pul,15*s+pul,'#bff4ff',1.2);ctx.restore()}
 if(e.kind==='healer'){const pul=.5+.5*Math.sin(elapsed*4.5+e.segment*.7);ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.2+pul*.12;E(0,-14,17+pul,21+pul,'#5fe88a');ctx.restore();ctx.save();ctx.globalAlpha=.8;effectRing(x,y-14*s,15*s+pul,18*s+pul,'#8ef0a8',1.8);ctx.restore()}
 if(e.kind==='knight'&&e.enraged){ctx.save();ctx.globalCompositeOperation='lighter';for(const [dx,al] of [[14,.26],[27,.15]]){ctx.save();ctx.globalAlpha=al;drawGroundSprite('knight',x-face*dx,y+3,SPRITE_ENEMY_H.knight,{flip:face<0});ctx.restore()}ctx.restore();effectRing(x,y-14*s,19*s,22*s,'#ff5a4a',2.2);for(let i=0;i<3;i++){const t2=(elapsed*2.4+i*.33)%1;label('✧',x+Math.sin(i*2.2+elapsed*5)*16*s,y-18*s-t2*30,10+6*t2*(1-t2),'#ff8a6a')}}
 if(e.kind==='knight'&&e.lungeT>0){const q=Math.max(0,e.lungeT/KNIGHT_LUNGE_TIME);ctx.save();ctx.translate(x+face*16*s,y-28*s);ctx.scale(face,1);ctx.globalCompositeOperation='lighter';ctx.lineCap='round';for(const [lw,col,al] of [[12,'#ff1f3a',.30],[6,'#ff4a5a',.62],[2.2,'#ffd1d6',.92]]){ctx.globalAlpha=al*q;ctx.strokeStyle=col;ctx.lineWidth=lw*q+1;ctx.beginPath();ctx.arc(0,0,30*s,-1.35+q*.5,.5+q*.6);ctx.stroke()}ctx.globalAlpha=.85*q;ctx.strokeStyle='#6a1030';ctx.lineWidth=3.2*q+.8;ctx.beginPath();ctx.arc(0,0,22*s,-1.1+q*.5,.35+q*.5);ctx.stroke();ctx.restore()}
 if(e.healed>0){ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=Math.min(1,e.healed*1.6);E(0,-16,18,22,'#8ef0a8');ctx.restore()}
 const sprH=useSprite?SPRITE_ENEMY_H[sprKey]*tombK:0,sprW=useSprite?sprH*SPRITES[sprKey].naturalWidth/SPRITES[sprKey].naturalHeight:0;
 if(flash){ctx.globalAlpha=Math.min(.85,(e.hit||0)*5);if(useSprite)effectRing(x,y-sprH*.52,sprW*.42,sprH*.44,'#fff5e4',2.6);else effectRing(x,y-16*s,12*s,14*s,'#fff5e4',2.4*s);ctx.globalAlpha=1}
 if(icy&&!useSprite){ctx.globalAlpha=.3;E(0,-20,boss?13:11,boss?19:16,'#a5e6ff');E(0,-31,boss?10:8,boss?8:7,'#d6f6ff');ctx.globalAlpha=1}
 const hw=useSprite?(boss?[62,68,56,80][vi]:tank?44:runner?30:32)*tombK:(boss?34:tank?25:22)*s,hy=useSprite?(y+3-sprH-5):(y-(boss?46.5:39)*s),bh=boss?4:2.8; // v53 #11: 체력바 슬림화 (보스 4px · 일반 2.8px)
 // v40: duplicate boss name tag above the sprite removed (boss name lives boxless in #bossbar)
 ctx.fillStyle='#162a33';ctx.fillRect(x-hw/2-1.5,hy-1.5,hw+3,bh+3);
 if(boss){ctx.strokeStyle=style[1];ctx.lineWidth=1.4;ctx.strokeRect(x-hw/2-1.5,hy-1.5,hw+3,bh+3)}
 if(e.bonus){ctx.strokeStyle='#ffe066';ctx.lineWidth=1.3;ctx.strokeRect(x-hw/2-1.5,hy-1.5,hw+3,bh+3)} // v48: 황금 고블린 금색 체력바 테두리
 ctx.fillStyle=e.boss?style[5]:icy?'#7fe3ff':e.bonus?'#ffd23c':'#f3a18d'; // v48: 황금 고블린 금색 체력바
 const fw=hw*Math.max(0,e.hp/e.maxHP);ctx.fillRect(x-hw/2,hy,fw,bh);
 ctx.fillStyle='#ffffff5c';ctx.fillRect(x-hw/2,hy,fw,bh*.34);
 if(e.bonus){const tag=GOBLIN_TAG,tw=tag.length*6.8;ctx.save();ctx.fillStyle='rgba(42,26,4,.88)';ctx.fillRect(x-tw/2-4,hy-21,tw+8,13);ctx.strokeStyle='#ffd966';ctx.lineWidth=1;ctx.strokeRect(x-tw/2-4,hy-21,tw+8,13);label(tag,x,hy-14.5,10,'#ffe066');ctx.restore()} // v48: 머리 위 💰 +220G 태그
 if(icy){ellipse(x+hw/2+8,hy+1,7,7,'#23648e');frostMark(x+hw/2+8,hy+1,5)}
 if(freezeTimer>0){const pul=Math.sin(elapsed*6+e.segment+e.progress*.05)*1.4;effectRing(x,y-10*s,21*s+pul,9.5*s,'#d9fbff',1.8)}
 // v40: small crisp status icons above the HP bar (❄ freeze/slow · ⚡ stun · 🛡 shield · ✚ healer/heal)
 drawEnemyStatusIcons(e,x,hy,boss?1:.96);
}
// v40: 적 머리 위(체력바 위) 상태 아이콘 — ❄️ 빙결/둔화 · ⚡ 스턴 · 🛡 방패병 · ✚ 치유 중/치유사
function enemyStatusIcons(e){const out=[];if((e.slowTimer||0)>0||e.slow>0||freezeTimer>0)out.push({sym:'❄',color:'#c9f4ff',key:'freeze'});if((e.stunTimer||0)>0)out.push({sym:'⚡',color:'#ffe066',key:'stun'});if((e.burnTimer||0)>0)out.push({sym:'🔥',color:'#ffb066',key:'burn'});if(e.kind==='shield')out.push({sym:'🛡',color:'#8fe6ff',key:'shield'});if(e.kind==='healer'||(e.healed||0)>0)out.push({sym:'✚',color:'#8ef0a8',key:'care'});return out}
function drawEnemyStatusIcons(e,x,barTop,scale=1){const icons=enemyStatusIcons(e);if(!icons.length)return;const size=(e.boss?12:10.5)*scale,gap=13*scale,y=barTop-size*.95;ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`900 ${size}px system-ui,-apple-system,'Segoe UI',sans-serif`;ctx.lineJoin='round';icons.forEach((ic,i)=>{const ix=x+(i-(icons.length-1)/2)*gap;ctx.lineWidth=3.4*scale;ctx.strokeStyle='#0a1a22';ctx.strokeText(ic.sym,ix,y);ctx.fillStyle=ic.color;ctx.fillText(ic.sym,ix,y)});ctx.restore()}
function effectRing(x,y,rx,ry,color,w=2){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke()}
function frostMark(x,y,r){for(let i=0;i<6;i++){const a=i*Math.PI/3,dx=Math.cos(a),dy=Math.sin(a);line(x,y,x+dx*r,y+dy*r,'#e3fcff',1.8);for(const side of [-1,1]){const b=a+side*2.4;line(x+dx*r*.72,y+dy*r*.72,x+dx*r*.72+Math.cos(b)*r*.3,y+dy*r*.72+Math.sin(b)*r*.3,'#e3fcff',1.4)}}}
function radialFlash(x,y,r,alpha,color='#ffc982'){
 if(r<=0||alpha<=0)return;ctx.globalAlpha=alpha*.25;ellipse(x,y,r,r,color);ctx.globalAlpha=alpha*.55;ellipse(x,y,r*.62,r*.62,color);ctx.globalAlpha=alpha;ellipse(x,y,r*.27,r*.27,'#fff6e6');ctx.globalAlpha=1
}
function sparks(x,y,q,n,cos,sin,colorA,colorB,spread=1){
 for(let i=0;i<n;i++){const a=(i*2.399963+Math.atan2(sin,cos)),d=(8+((i*7)%13))*q*spread,px=x+Math.cos(a)*d,py=y+Math.sin(a)*d-q*q*5;ctx.globalAlpha=(1-q)*.92;line(px,py,px+Math.cos(a)*(3+4*(1-q)),py+Math.sin(a)*(3+4*(1-q)),i%2?colorA:colorB,1.7+1.3*(1-q))}
 ctx.globalAlpha=1
}
function drawShot(s){
 const age=s.max-s.t,dx=s.tx-s.x,dy=s.ty-s.y,len=Math.max(1,Math.hypot(dx,dy)),ux=dx/len,uy=dy/len,vx=-uy,vy=ux;
 ctx.save();
 if(s.type==='arrow'){
   // v38: sleek crystal light-bolt — thin glowing shaft, faceted crystal head, streamlined fading tail, impact sparks
   const travel=.19,p=Math.min(1,age/travel),arc=q=>[s.x+dx*q,s.y+dy*q-Math.sin(q*Math.PI)*6],pt=arc(p),x=pt[0],y=pt[1];
   if(age<travel){
     const tail=Math.min(1,56/len),dq=tail/5;
     ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
     for(let j=0;j<5;j++){const q1=Math.max(0,p-j*dq),q0=Math.max(0,p-(j+1)*dq);if(q1-q0<.002)continue;const A=arc(q0),B=arc(q1);ctx.globalAlpha=(1-j*.19)*.5;ctx.strokeStyle=j<2?'#eafcff':'#7fe8ff';ctx.lineWidth=(j<2?2.4:1.6)*(1-j*.16);ctx.beginPath();ctx.moveTo(A[0],A[1]);ctx.lineTo(B[0],B[1]);ctx.stroke()}
     ctx.restore();
     if(age<.07){const k=1-age/.07;ctx.save();ctx.globalCompositeOperation='lighter';radialFlash(s.x,s.y,10+12*(1-k),k,'#aef4ff');ctx.restore()}
     ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(uy,ux));
     ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.35;ellipse(2,0,16,5,'#7fe8ff');ctx.globalAlpha=.55;ellipse(4,0,11,2.6,'#eafcff');ctx.restore();
     ctx.save();ctx.globalCompositeOperation='lighter';line(-20,0,4,0,'#5fd0ff',3.6);line(-20,0,4,0,'#d8fbff',1.6);ctx.restore();
     poly([[15,0],[3,-4.2],[6,0],[3,4.2]],'#eafcff','#4fc6f0',1);poly([[15,0],[3,-4.2],[6,0]],'#7fe8ff');
     line(-22,0,-6,0,'#9feaff',1.1);
     ctx.restore();
   }else{
     const q=Math.min(1,(age-travel)/(s.max-travel));radialFlash(s.tx,s.ty,10*(1-q)+2.5,(1-q)*.95,'#c9f6ff');sparks(s.tx,s.ty,q,8,ux,uy,'#9feaff','#ffffff',1.15);if(q<.5){ctx.globalAlpha=(1-q)*.8;effectRing(s.tx,s.ty,4+q*16,4+q*16,'#d8fbff',1.3);ctx.globalAlpha=1}
   }
 }else if(s.type==='cannon'){
   const travel=.25,p=Math.min(1,age/travel);
   if(age<.11){radialFlash(s.x,s.y,14*(1-age/.12)+4,1-age/.12,'#ffae5b');sparks(s.x,s.y,age/.12,5,ux,uy,'#ffa35c','#fff1bb',.6)}
   if(age<travel){
     for(let j=5;j>=1;j--){const q=Math.max(0,p-j*.075),x=s.x+dx*q,y=s.y+dy*q-Math.sin(q*Math.PI)*17;ctx.globalAlpha=.34*(1-j/7);ellipse(x,y,3+j*1.2,3+j*.95,'#696260')}
     ctx.globalAlpha=1;const x=s.x+dx*p,y=s.y+dy*p-Math.sin(p*Math.PI)*17;ellipse(x,y,7.2,7.2,'#28292d');ellipse(x,y,5.9,5.9,'#4f4542');ellipse(x-2,y-2,2.2,2,'#d0a17c');ctx.globalAlpha=.85;ellipse(x+1,y+2,2.8,2.8,'#f08841');ctx.globalAlpha=1;
   }else{
     const q=Math.min(1,(age-travel)/(s.max-travel)),r=8+49*Math.min(1,q*2.4);
     ctx.globalAlpha=(1-q)*.3;ellipse(s.tx,s.gy,r,r*.83,'#cf7036');ctx.globalAlpha=(1-q)*.85;effectRing(s.tx,s.gy,r,r*.83,'#f7ba75',3);ctx.globalAlpha=1;
     for(let j=0;j<9;j++){const a=j*2.399963,rr=(11+(j*9)%16)*q,px=s.tx+Math.cos(a)*rr,py=s.ty+Math.sin(a)*rr-q*15;ctx.globalAlpha=(1-q)*.75;ellipse(px,py,8+q*11,6+q*10,q<.25?'#aa603e':'#665352');ctx.globalAlpha=(1-q)*Math.max(0,1-q*2.1);ellipse(px,py,6+q*6,5+q*6,j%2?'#ff8e3c':'#ffc269')}
     ctx.globalAlpha=1;if(q<.27)radialFlash(s.tx,s.ty,18+q*22,1-q/.27,'#ffb45e');sparks(s.tx,s.ty,q,12,ux,uy,'#ff8e3c','#ffe1a0',2.7)
   }
 }else if(s.type==='sniper'){
   // A coherent pulse with a white-hot core, violet bloom, muzzle flare and contact discharge.
   const beam=.29,q=Math.min(1,age/beam);
   if(age<beam){
     const power=Math.pow(1-q,.7),width=1.5+4.5*power;
     ctx.globalCompositeOperation='screen';
     ctx.globalAlpha=.16*power;line(s.x,s.y,s.tx,s.ty,'#aa54ff',width*4.2);
     ctx.globalAlpha=.42*power;line(s.x,s.y,s.tx,s.ty,'#b66aff',width*2.1);
     ctx.globalAlpha=.9*power;line(s.x,s.y,s.tx,s.ty,'#c992ff',width);
     ctx.globalAlpha=power;line(s.x,s.y,s.tx,s.ty,'#fff5ff',Math.max(.9,width*.42));
     ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
     radialFlash(s.x,s.y,11+6*power,.8*power,'#ce8bff');radialFlash(s.tx,s.ty,15+5*power,power,'#ca86ff');
   }
   const impact=Math.min(1,age/s.max);sparks(s.tx,s.ty,impact,13,ux,uy,'#ae74ff','#fff2ff',1.5);
   if(impact<.6){ctx.globalAlpha=(.6-impact)*.55;effectRing(s.tx,s.ty,4+impact*21,4+impact*21,'#e3b9ff',1.4);ctx.globalAlpha=1}
 }else{
   // Ice spear travels through the air and bursts into small crystals on impact, not a laser.
   const travel=.24,p=Math.min(1,age/travel);
   if(age<travel){
     for(let j=5;j>=1;j--){const q=Math.max(0,p-j*.06),xx=s.x+dx*q,yy=s.y+dy*q-Math.sin(q*Math.PI)*8;ctx.globalAlpha=.17*(1-j/7);ellipse(xx,yy,7+j*1.3,5+j,'#cbf5ff')}
     ctx.globalAlpha=1;const x=s.x+dx*p,y=s.y+dy*p-Math.sin(p*Math.PI)*8;
     poly([[x+ux*12,y+uy*12],[x+vx*5-ux*4,y+vy*5-uy*4],[x-ux*10,y-uy*10],[x-vx*5-ux*4,y-vy*5-uy*4]],'#a0ebff','#39799b',1.4);
     poly([[x+ux*12,y+uy*12],[x+vx*5-ux*4,y+vy*5-uy*4],[x-ux*10,y-uy*10],[x,y]],'#e0fcff');
     line(x-ux*6,y-uy*6,x+ux*9,y+uy*9,'#f7ffff',1.5)
   }else{
     const q=Math.min(1,(age-travel)/(s.max-travel));ctx.globalAlpha=.32*(1-q);ellipse(s.tx,s.gy,10+q*30,7+q*18,'#b8f4ff');ctx.globalAlpha=(1-q)*.8;effectRing(s.tx,s.gy,8+q*28,5+q*18,'#9ce9ff',2.2);
     for(let i=0;i<7;i++){const a=i*2.399963,rr=5+q*(16+(i*7)%9),xx=s.tx+Math.cos(a)*rr,yy=s.ty+Math.sin(a)*rr-q*q*6,k=5*(1-q)+2;poly([[xx,yy-k],[xx+k*.48,yy],[xx,yy+k],[xx-k*.48,yy]],'#d8f8ff','#6eafd0',.9)}
     ctx.globalAlpha=(1-q)*.8;frostMark(s.tx,s.ty,8+q*7);ctx.globalAlpha=1
   }
 }
 ctx.restore();
}
// Original Christmas support animation. Real-time pacing keeps attacks visible at 3x.
// Santa raid (independent): sky sleigh, golden/snow trail, gift + shooting-star bombardment only.
// Santa's sleigh flies large across the middle band of the battlefield, left to right.
const SANTA_SCALE_PORTRAIT=1.02,SANTA_SCALE_LANDSCAPE=.88 /* v57: 1.27/1.09 → 1.02/.88 · 렌더 폭 96×1.02≈98px ≈1.5칸(타일 ~65px) */;
// v34: Santa gift-bomb explosion 1.6x — bigger blast radius + shockwave ring, white core flash, gold/orange firework shards + ribbon flames
const SANTA_BOMB_SCALE=1.25,SANTA_BOMB_R=78,SANTA_BOMB_RADIUS=Math.round(78*1.25) /* v53 #20: 폭발 반경 125 → 98 (면적 -39%) */;
// v39: Santa flies a random route each raid — 좌→우 / 우→좌 / 대각선 (height follows the enemy cluster) — and the sleigh always faces its travel direction (flipped when flying right→left).
const SANTA_ROUTES=['lr','rl','diag'],DEFAULT_SANTA_ROUTE={kind:'lr',dir:1,y0:H*.46,y1:H*.46};
function makeSantaRoute(){const alive=enemies.filter(e=>e.alive);let mid=H*.46;if(alive.length){const avg=alive.reduce((s,e)=>s+e.y,0)/alive.length;mid=Math.max(H*.28,Math.min(H*.64,avg))}const roll=Math.random(),kind=roll<.34?'lr':roll<.68?'rl':'diag',dir=kind==='rl'?-1:1;if(kind!=='diag')return{kind,dir,y0:mid,y1:mid};const span=H*.13,sign=Math.random()<.5?1:-1;return{kind,dir,y0:Math.max(H*.22,Math.min(H*.70,mid-span*sign)),y1:Math.max(H*.22,Math.min(H*.70,mid+span*sign))}}
function sleighPosition(t,ev=santaEvent){const r=(ev&&ev.route)||DEFAULT_SANTA_ROUTE,q=Math.min(1,t/3),x=r.dir>0?-150+(W+300)*q:W+150-(W+300)*q,y=r.y0+(r.y1-r.y0)*q+Math.sin(q*Math.PI)*H*.08;return{x,y}}
function advanceSanta(dt){
 const h=santaEvent;h.time+=dt;const sfs=heroFxScale('santa'),slv=heroLv.santa;
 while(h.drops<5&&h.time>=.42+h.drops*.43){
  const targets=enemies.filter(e=>e.alive).sort((a,b)=>b.segment-a.segment||b.progress-a.progress);
  const target=targets.length?targets[Math.min(targets.length-1,Math.floor(h.drops*targets.length/5))]:null;
  const from=sleighPosition(h.time,h),point=target||path[Math.min(path.length-2,Math.floor(path.length*.18+h.drops*(path.length*.66/4)))];
  h.gifts.push({kind:h.drops%2?'star':'gift',launch:h.time,x:from.x,y:from.y+14,tx:point.x,ty:point.y,target,age:0,life:.72,color:h.drops%2?'#689a68':'#c4564a'});h.drops++;
 }
 for(const g of h.gifts){
  g.age+=dt;if(g.target?.alive&&g.age<g.life-.14){g.tx=g.target.x;g.ty=g.target.y}
  if(g.age>=g.life&&!g.hit){g.hit=true;fxSound('blast',.3);
   /* v53 #20: 폭격 이펙트 정돈 — 알파/지속시간/면적 축소 */
   fx.push({kind:'flash',x:g.tx,y:g.ty-6,t:.26,max:.26,r:Math.round(46*SANTA_BOMB_SCALE*sfs),color:'#ffe4a0'});
   fx.push({kind:'flash',x:g.tx,y:g.ty-6,t:.16,max:.16,r:Math.round(46*SANTA_BOMB_SCALE*sfs*.42),color:'#ffffff'});
   fx.push({kind:'holiday',x:g.tx,y:g.ty,t:.66,max:.66,color:'#ffde83',r:Math.round(SANTA_BOMB_RADIUS*sfs)});
   for(let i=0;i<16+(slv-1)*3;i++){const ang=i*2.39996+g.tx,life=.38+(i%3)*.09;fx.push({kind:'fireworkShard',x:g.tx,y:g.ty-6,ang,dist:(24+(i%4)*13)*SANTA_BOMB_SCALE*sfs,t:life,max:life,color:i%2?'#ffd24d':'#ff9a3d',size:(3+(i%2))*sfs})}
   for(let i=0;i<10+(slv-1)*2;i++){const ang=i*.5236+g.tx*.13,life=.4+(i%2)*.1;fx.push({kind:'ribbonFlame',x:g.tx,y:g.ty-6,ang,dist:(18+(i%3)*12)*SANTA_BOMB_SCALE*sfs,t:life,max:life,color:i%2?'#ffb347':'#ffe066',spin:(i%2?1:-1)*(1.8+(i%3)*.35),size:(12+(i%3)*4)*sfs})}
   for(let i=0;i<8+(slv-1)*2;i++){const ang=i*.6283+g.tx,life=.36+(i%2)*.09;fx.push({kind:'santaSpark',x:g.tx,y:g.ty-6,ang,dist:(26+(i%3)*14)*SANTA_BOMB_SCALE*sfs,t:life,max:life,sym:i%2?'✦':'❄',color:i%3===0?'#ffd27a':'#fff7d6'})}
   shakeScreen(1.8,.18);
   for(const e of enemies)if(e.alive&&Math.hypot(e.x-g.tx,e.y-g.ty)<SANTA_BOMB_RADIUS){e.hit=Math.max(e.hit||0,.12);heroDamage(e,Math.round((100+wave*21)*heroLvMult('santa')),'santa')}
  }
 }
 h.gifts=h.gifts.filter(g=>!g.hit);
 if(h.time>=3.25&&h.gifts.length===0){santaEvent=null;onHeroExit()}
}
function drawGift(g){
 const pos=a=>[g.x+(g.tx-g.x)*a,g.y+(g.ty-g.y)*a-36*Math.sin(a*Math.PI)],a=Math.min(1,g.age/g.life);
 for(let i=6;i>=1;i--){const t2=a-i*.045;if(t2<=0)continue;const q=pos(t2);ctx.save();ctx.globalAlpha=.46-i*.055;if(i%2===0)ellipse(q[0],q[1],5.4-i*.5,5.4-i*.5,'#ffe6a2');else label('✦',q[0],q[1],9-i,'#fff2c4');ctx.restore()}
 const [x,y]=pos(a),star=g.kind==='star';
 ctx.save();ctx.translate(x,y);
 if(star){
  ctx.rotate(a*5);ctx.globalCompositeOperation='screen';ctx.globalAlpha=.5;ellipse(0,0,12,12,'#ffd97a');ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
  poly([[0,-13],[3.1,-3.1],[13,0],[3.1,3.1],[0,13],[-3.1,3.1],[-13,0],[-3.1,-3.1]],'#fff3c4','#e8a94e',1.3);ellipse(0,0,2.6,2.6,'#ffffff');
 }else{
  ctx.rotate(a*7);ctx.fillStyle=g.color;ctx.fillRect(-7,-7,14,14);ctx.strokeStyle='#553e36';ctx.lineWidth=1.2;ctx.strokeRect(-7,-7,14,14);ctx.fillStyle='#f8d77c';ctx.fillRect(-2,-8,4,16);ctx.fillRect(-8,-2,16,4);ellipse(-3,-9,4,2,'#f6d78d');ellipse(3,-9,4,2,'#f6d78d');
 }
 ctx.restore();
}
function drawReindeer(x,y,scale=1,redNose=false){
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
 ellipse(-1,0,18,9,'#9b6344');ellipse(12,-10,6,14,'#ad784d');ellipse(17,-20,9,6,'#c19264');ellipse(24,-19,3.5,3.1,redNose?'#ff4547':'#523b35');ellipse(17,-23,1.7,1.7,'#251d24');
 for(const k of [-1,1]){line(14+k*2,-24,10+k*4,-34,'#664632',2.5);line(10+k*4,-34,6+k*3,-39,'#664632',2);line(10+k*4,-34,15+k*2,-37,'#664632',2)}
 for(const dx of [-12,-5,6,12]){line(dx,4,dx+(dx%2?3:-3),16,'#7d503c',3.5);line(dx+(dx%2?3:-3),16,dx+2+(dx%2?3:-3),16,'#493c34',3)}
 poly([[-17,-2],[-25,-8],[-22,1]],'#be9465');line(8,-2,13,-7,'#e44043',3);ctx.restore()
}
function screenSleigh(t,ev=santaEvent){const w=sleighPosition(t,ev);if(landscapeView){const p=viewPoint(w.x,w.y);return{x:p.x,y:p.y}}return w}
function drawSleigh(t){
 const p=screenSleigh(t),s=landscapeView?SANTA_SCALE_LANDSCAPE:SANTA_SCALE_PORTRAIT,route=(santaEvent&&santaEvent.route)||DEFAULT_SANTA_ROUTE,flip=route.dir<0?-1:1;
 if(spriteReady('santa')){
  // v24: 3D Santa sleigh sprite (approx. 30% smaller: 96px base → ~139px rendered) crossing the middle band with a gentle vertical float + warm glow underneath.
  // v39: mirrored horizontally whenever the random route flies right→left so the reindeer always lead.
  const im=SPRITES.santa,w=SANTA_SPRITE_W,h=w*im.naturalHeight/im.naturalWidth,float=Math.sin(t*6.2)*5;
  ctx.save();ctx.translate(p.x,p.y+float);ctx.scale(s*flip,s);
  ctx.globalAlpha=.24;ellipse(4,18,46,5.2,'#ffe08a');ctx.globalAlpha=.13;ellipse(-8,27,38,4.2,'#fff3c4');ctx.globalAlpha=1;
  ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore();return;
 }
 ctx.save();ctx.translate(p.x,p.y);ctx.scale(s*flip,s);
 // Warm golden glow beneath the runners, then reins, reindeer team and ornate curved runners.
 ctx.globalAlpha=.28;ellipse(8,21,62,6,'#ffe08a');ctx.globalAlpha=1;
 line(-3,-8,48,-15,'#ad7851',1.8);drawReindeer(51,-8,.7,false);drawReindeer(88,-13,.7,false);
 poly([[-45,-8],[-31,11],[11,11],[31,-1],[26,-16],[18,-3],[-18,-4],[-28,-17]],'#ab4140','#6d3436',1.8);
 line(-42,16,14,17,'#f6cf77',3);line(14,17,30,8,'#f6cf77',3);line(-29,9,-28,16,'#e9c178',2);line(7,10,6,17,'#e9c178',2);
 poly([[-45,-6],[-31,12],[11,12],[31,0],[26,-16],[24,-15],[29,-1],[10,9],[-30,9],[-43,-7]],'#f3cf77','#a97a35',.9);
 // Gift sack and wrapped presents piled behind Santa, with golden bells on the rail.
 ellipse(-35,-22,11,12,'#8d5a3a');ellipse(-35,-22,8.2,9,'#b0794c');line(-31,-33,-39,-31,'#f3d58b',3);
 poly([[-46,-9],[-35,-9],[-35,4],[-46,4]],'#3f8d84','#245a55',1);line(-41,-9,-41,4,'#ffe19a',2.6);line(-46,-2.5,-35,-2.5,'#ffe19a',2.6);
 ellipse(-35,-25,2.3,2.3,'#ffe08a');ellipse(16,-12,2.6,2.6,'#ffe08a');
 ellipse(-25,-13,13,10,'#667e52');ellipse(-1,-9,14,13,'#cf4945');line(-12,0,11,0,'#f8eade',4);
 ellipse(3,-23,10,11,'#f0c4a4');ellipse(3,-18,11,9,'#f8f2e4');ellipse(7,-25,1.4,1.4,'#343238');ellipse(2,-21,1.6,1.1,'#f7b09c');
 poly([[-9,-27],[0,-41],[13,-28],[12,-25]],'#ce4145','#7e3637',1);line(-8,-27,13,-27,'#fff4df',4);ellipse(0,-41,3.5,3.5,'#fff4df');
 line(12,-8,27,-14,'#c84d45',6);ellipse(28,-14,3,3,'#f4d7c1');ctx.restore();
}
// Ice dragon raid (independent, always available): v25 cinematic breath.png ice-flame bursts.
// v25 flight: gentle ease-in/out ascent inside a narrow centre-band S-curve (W*0.16) with wing-synced buoyancy;
// three evenly spaced frost bursts (charge → eruption → rest) replace the old constant stream.
// v39: dragon flight 4.2s → 6.2s (more weighty), 3 breath bursts evenly re-spaced across the longer flight
// v53 #9: 렌더링 -27% (날개 폭 ≈2.5칸) · 체공 6.2s → 8.4s · 브레스 3펄스 균등 재배치
const DRAGON_FLIGHT=8.4,DRAGON_SCALE_PORTRAIT=.58,DRAGON_SCALE_LANDSCAPE=.57,DRAGON_MOUTH_V=154,DRAGON_BREATH_SPREAD=.86,DRAGON_ZIGZAG=.16,DRAGON_CYCLES=3.0,DRAGON_TILT_MAX=.44,DRAGON_EASE=.5;
// ── v46: 드래곤 3속성 순환(화염 → 얼음 → 번개) — 버튼은 다음에 나갈 속성을 미리 보여 준다 ──
const DRAGON_ELEMS=['fire','ice','lightning'],DRAGON_ELEM_LABEL={fire:'화염',ice:'얼음',lightning:'번개'},DRAGON_ELEM_EMOJI={fire:'🔥',ice:'❄️',lightning:'⚡'},DRAGON_ELEM_ICON={fire:'./sprites/icon-dragon-fire.png',ice:'./sprites/icon-dragon.png',lightning:'./sprites/icon-dragon-lightning.png'},DRAGON_ELEM_SPRITE={fire:'dragon-fire',ice:'dragon',lightning:'dragon-lightning'},DRAGON_ELEM_GLOW={fire:'#ff9a4d',ice:'#9eeaff',lightning:'#d0a0ff'},DRAGON_ELEM_RGB={fire:['255,154,77','255,90,40'],ice:['76,196,255','47,143,224'],lightning:['200,150,255','120,70,255']};
const DRAGON_FIRE_DMG=[200,28],DRAGON_ICE_DMG=[160,24],DRAGON_LIGHTNING_DMG=[140,20],DRAGON_BURN_TIME=4,DRAGON_BURN_RATE=.2,DRAGON_STUN_TIME=.8;
let dragonElemIdx=0;
function dragonElem(){return DRAGON_ELEMS[((dragonElemIdx%3)+3)%3]}
function dragonElemName(e=dragonElem()){return DRAGON_ELEM_LABEL[e]+' 드래곤'}
// v49: 드래곤 스킬 후 다음 속성 짧은 안내(다음 드래곤: 번개 ⚡ / 화염 🔥 / 얼음 ❄️)
function dragonNextHint(e=dragonElem()){return `다음 드래곤: ${DRAGON_ELEM_LABEL[e]} ${DRAGON_ELEM_EMOJI[e]}`}
function dragonEventElem(){return (dragonEvent&&dragonEvent.elem)||'ice'}
function heroDisplayName(k){if(k==='dragon')return dragonElemName(dragonElem());return HERO_NAMES[k]||''}
function setDragonElem(idx){dragonElemIdx=((idx%3)+3)%3;syncDragonButton();return dragonElem()}
function syncDragonButton(){const b=$('dragon');if(!b)return;const e=dragonElem(),nm=dragonElemName(e),lab=DRAGON_ELEM_LABEL[e];const img=b.querySelector?.('.skill-img');if(img)img.src=DRAGON_ELEM_ICON[e]+SPRITE_QUERY;const lo=b.querySelector?.('.skill-label .long'),sh=b.querySelector?.('.skill-label .short');if(lo)lo.textContent=lab+'용';if(sh)sh.textContent=lab+'용';if(b.dataset)b.dataset.element=e;b.setAttribute?.('aria-label',`${nm} 소환: 비행하며 ${lab} 브레스 광역 공격`);try{b.style?.setProperty?.('--skill-color',DRAGON_ELEM_GLOW[e])}catch{}}
function tintedSprite(k,key,color,alpha=1){if(!spriteReady(k)||typeof document==='undefined'||!document.createElement)return null;const ck='tint|'+k+'|'+key;if(SPRITE_TINTS[ck])return SPRITE_TINTS[ck];try{const im=SPRITES[k],c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext('2d');if(!g)return null;g.drawImage(im,0,0);g.globalCompositeOperation='source-atop';g.globalAlpha=alpha;g.fillStyle=color;g.fillRect(0,0,c.width,c.height);SPRITE_TINTS[ck]=c;return c}catch{return null}}
const DRAGON_PULSES=[1.45,3.2,4.95],DRAGON_CHARGE=.2,DRAGON_BURST=.42;
const DRAGON_BREATH_W=210,DRAGON_BREATH_H=390; // v53 #20: 280×498 → 210×390 (면적 -41%)
// Gentle ease-in/out: leaves the castle with a soft acceleration and glides gracefully past the top.
function dragonAscent(q){const s=q*q*(3-2*q);return q*(1-DRAGON_EASE)+s*DRAGON_EASE}
function dragonPosition(t){const q=Math.max(0,Math.min(1,t/DRAGON_FLIGHT)),e=dragonAscent(q);return{x:W*.5+Math.sin(e*Math.PI*DRAGON_CYCLES)*W*DRAGON_ZIGZAG,y:880-1110*e}}
// Heading tilt follows the real eased travel direction (same formula, e(q) inside the cosine).
function dragonTilt(t,lat=1){const q=Math.max(0,Math.min(1,t/DRAGON_FLIGHT)),e=dragonAscent(q),dx=W*DRAGON_ZIGZAG*Math.PI*DRAGON_CYCLES*Math.cos(e*Math.PI*DRAGON_CYCLES)*lat;return Math.max(-DRAGON_TILT_MAX,Math.min(DRAGON_TILT_MAX,Math.atan2(dx,1110)))}
// Wing-synced buoyancy: the body floats up and swells a touch right after the power downstroke (flapX minimum),
// then settles gently as the wings spread — path/aim stay logical, this is purely visual.
function dragonLift(t){const h=-Math.cos(t*8.5-.55);return{dy:-h*4,scale:1+h*.016}}
// Landscape camera turns the world 90° (world x → screen y, squashed by LAND_Y), so the on-screen heading tilt differs from the world tilt.
function dragonScreenTilt(t){return Math.atan2(LAND_Y*Math.sin(dragonTilt(t)),Math.cos(dragonTilt(t)))}
function dragonAngle(t){return -Math.PI/2+dragonTilt(t)}
function screenDragon(t){
 const w=dragonPosition(t),lift=dragonLift(t);
 if(landscapeView){const p=viewPoint(w.x,w.y);return{x:p.x+lift.dy,y:p.y,ang:-Math.PI/2-dragonScreenTilt(t),scale:DRAGON_SCALE_LANDSCAPE*lift.scale}}
 // v23: the top-view sprite's head is already up, so the portrait rotation is just the heading tilt (head leads the zigzag, not sideways).
 return{x:w.x,y:w.y+lift.dy,ang:dragonTilt(t),scale:DRAGON_SCALE_PORTRAIT*lift.scale}
}
// Mouth (breath origin) = the sprite's open jaws, local (0,−DRAGON_MOUTH_V) rotated by the same heading used to draw the sprite.
function dragonMouthWorld(t){const p=dragonPosition(t),a=dragonTilt(t),d=DRAGON_MOUTH_V*DRAGON_SCALE_PORTRAIT;return{x:p.x+Math.sin(a)*d,y:p.y-Math.cos(a)*d}}
function dragonMouthScreen(t){
 if(!landscapeView)return dragonMouthWorld(t);
 const w=dragonPosition(t),p=viewPoint(w.x,w.y),b=dragonScreenTilt(t),d=DRAGON_MOUTH_V*DRAGON_SCALE_LANDSCAPE;
 return{x:p.x-Math.cos(b)*d,y:p.y+Math.sin(b)*d};
}
// Breath axis = straight out of the jaws along the zigzag heading (identical angle to the sprite), extended to the map edge.
// Near the end of the flight the head leaves the top edge, so a minimum reach keeps the cone streaming in the heading direction.
const DRAGON_BEAM_MIN=320;
function dragonBeamEnd(t){
 if(landscapeView){const m=dragonMouthScreen(t),b=dragonScreenTilt(t),L=Math.max((m.x+30)/Math.cos(b),DRAGON_BEAM_MIN);return{x:m.x-Math.cos(b)*L,y:m.y+Math.sin(b)*L}}
 const m=dragonMouthWorld(t),a=dragonTilt(t),L=Math.max((m.y+30)/Math.cos(a),DRAGON_BEAM_MIN);
 return{x:m.x+Math.sin(a)*L,y:m.y-Math.cos(a)*L};
}
function dragonSweepX(t){return Math.max(18,Math.min(W-18,W*.5+Math.sin(t*2.6-.4)*W*.42))}
// v24: organic frost jet — soft glowing mist puffs, undulating energy ribbons and fast crystal shard/snow particles.
function dragonJetAxis(t){
 const m=dragonMouthScreen(t),e=dragonBeamEnd(t);
 const dx=e.x-m.x,dy=e.y-m.y,len=Math.max(60,Math.hypot(dx,dy));
 return{mx:m.x,my:m.y,ux:dx/len,uy:dy/len,vx:-dy/len,vy:dx/len,len,ang:Math.atan2(dy,dx)};
}
// v25 breath burst schedule: 3 evenly spaced frost bursts. Each = ~0.2s inhale charge → ~0.6s eruption → clean rest
// between bursts (the dragon never holds a constant stream; it opens its mouth and freezes the field only on a burst).
function dragonBreathPhase(t){
 for(let i=0;i<DRAGON_PULSES.length;i++){const dtp=t-DRAGON_PULSES[i];if(dtp>=-DRAGON_CHARGE&&dtp<DRAGON_BURST)return{i,charge:dtp<0,dt:dtp,u:dtp<0?1+dtp/DRAGON_CHARGE:dtp/DRAGON_BURST}}
 return null;
}
// Eruption envelope: scale 0.3 → 1.15 → 1.0 and alpha 0 → 1 → 0 (smooth fade in/out).
function dragonBreathEnvelope(u){
 const sm=x=>x*x*(3-2*x),out=1-Math.pow(1-Math.min(1,u/.2),3);
 const sc=u<.2?.3+.85*out:u<.45?1.15-.15*(u-.2)/.25:1+.04*(u-.45)/.55;
 const alpha=u<.15?sm(u/.15):u<.55?1:Math.max(0,1-sm((u-.55)/.45));
 return{sc,alpha};
}
function advanceDragon(dt){
 const d=dragonEvent;d.time+=dt;
 if(d.breathTimer===undefined)d.breathTimer=0;
 if(!d.puffs)d.puffs=[];if(!d.shards)d.shards=[];
 // v25: sparse ice particles exist only inside a burst eruption (never between bursts).
 const ph=dragonBreathPhase(d.time);
 if(ph&&!ph.charge){
  d.breathTimer-=dt;let emit=0;
  while(d.breathTimer<=0&&emit<4){
   d.breathTimer+=.06;emit++;
   const A=dragonJetAxis(d.time);
   if(d.puffs.length<30){
    const spd=240+Math.random()*260,lat=(Math.random()-.5)*130,r0=5+Math.random()*6;
    d.puffs.push({x:A.mx+A.vx*lat*.12+(Math.random()-.5)*8,y:A.my+A.vy*lat*.12+(Math.random()-.5)*8,vx:A.ux*spd+A.vx*lat*.6,vy:A.uy*spd+A.vy*lat*.6,age:0,life:.18+Math.random()*.18,r0,r1:(r0+15+Math.random()*20)*heroFxScale('dragon'),alpha:.2+Math.random()*.16,seed:Math.random()*6.28,swirl:18+Math.random()*22});
   }
   if(d.shards.length<30){
    const roll=Math.random(),kind=roll<.5?'shard':roll<.78?'flake':'spark';
    const a=A.ang+(Math.random()-.5)*.95,spd=kind==='spark'?300+Math.random()*360:380+Math.random()*340;
    d.shards.push({kind,x:A.mx+(Math.random()-.5)*8,y:A.my+(Math.random()-.5)*8,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd,age:0,life:.13+Math.random()*.17,size:(kind==='flake'?7+Math.random()*5:3+Math.random()*5)*heroFxScale('dragon'),spin:(Math.random()-.5)*13,rot:Math.random()*6.28,drag:.5+Math.random()*.5});
   }
  }
 }else d.breathTimer=0;
 // Puffs swell, drift, wobble and disperse; shards fly out fast and slow down.
 for(const p of d.puffs){p.age+=dt;p.x+=p.vx*dt+Math.cos(p.seed+p.age*23)*p.swirl*dt;p.y+=p.vy*dt+Math.sin(p.seed*1.7+p.age*19)*p.swirl*dt;p.vx*=(1-dt*1.5);p.vy*=(1-dt*1.5)}
 d.puffs=d.puffs.filter(p=>p.age<p.life);
 for(const s of d.shards){s.age+=dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.vx*=(1-dt*s.drag);s.vy*=(1-dt*s.drag);s.rot+=s.spin*dt}
 d.shards=d.shards.filter(s=>s.age<s.life);
 // Three frost bursts (t≈0.85 / 1.75 / 2.65s): the exact instant an eruption starts, its whole-field frost pulse lands.
 // Damage per burst is 4/3 of the old per-pulse value (160+wave*24) so three bursts keep the same total damage as four.
 while(d.fired<DRAGON_PULSES.length&&d.time>=DRAGON_PULSES[d.fired]){
  const k=d.fired;d.fired++;
  const elem=d.elem||'ice',mult=heroLvMult('dragon');
  const dmg=Math.round((elem==='fire'?(DRAGON_FIRE_DMG[0]+wave*DRAGON_FIRE_DMG[1]):elem==='lightning'?(DRAGON_LIGHTNING_DMG[0]+wave*DRAGON_LIGHTNING_DMG[1]):(DRAGON_ICE_DMG[0]+wave*DRAGON_ICE_DMG[1]))*mult);
  const pose=dragonPosition(d.time),fromW=dragonMouthWorld(d.time),dfs=heroFxScale('dragon'),dlv=heroLv.dragon;
  const sx=dragonSweepX(d.time),sy=Math.min(H-22,Math.max(42,pose.y-330));
  const c1=elem==='fire'?'#ff9a3c':elem==='lightning'?'#ffe066':'#9fe8ff',c2=elem==='fire'?'#ffd98a':elem==='lightning'?'#d0a0ff':'#f2fdff',s1=elem==='fire'?'#ffb066':elem==='lightning'?'#fff3a8':'#bff0ff',s2=elem==='fire'?'#ffe2a8':elem==='lightning'?'#d0a0ff':'#f2fdff',sym1=elem==='fire'?'🔥':elem==='lightning'?'⚡':'❄';
  shakeScreen(1.9,.2);fxSound('blast',.26);
  /* v53 #20: 드래곤 브레스 이펙트 정돈 — 면적·지속시간·알파 축소 */
  fx.push({kind:'frostBloom',x:sx,y:sy,r:Math.round(126*dfs),t:.56,max:.56,elem,color:c1,color2:c2});
  fx.push({kind:'flash',x:sx,y:sy-8,t:.26,max:.26,r:Math.round(86*dfs),color:c1});
  for(const e of enemies){
   if(!e.alive)continue;
   e.hit=Math.max(e.hit||0,.15);recoilEnemy(e,fromW.x,fromW.y,elem==='ice'?6.5:8);
   if(elem==='ice')damage(e,dmg,1.6);
   else if(elem==='lightning'){e.stunTimer=Math.max(e.stunTimer||0,DRAGON_STUN_TIME);damage(e,dmg);fx.push({kind:'abyssBolt',x:fromW.x,y:fromW.y,x1:e.x,y1:e.y-8,seed:Math.round(Math.abs(e.x*3+e.y))%997,t:.34,max:.34,color:'#ffe066',color2:'#b48cff'})}
   else{e.burnTimer=DRAGON_BURN_TIME;e.burnDps=Math.max(1,Math.round(dmg*DRAGON_BURN_RATE));damage(e,dmg);fx.push({kind:'santaSpark',x:e.x,y:e.y-14,ang:k*1.3+e.segment,dist:22,t:.6,max:.6,sym:'🔥',color:'#ff8a3c'})}
   if(elem==='ice')fx.push({kind:'freezeCrystal',x:e.x+((Math.round(e.x*3)%17)-8),y:e.y-6,t:.55+((Math.round(e.x)%3)*.08),max:.55+((Math.round(e.x)%3)*.08),rot:Math.round(e.x)%6,size:5+(Math.round(e.y)%3)});
   fx.push({kind:'ring',x:e.x,y:e.y,t:.36,max:.36,color:c1});
   for(let i=0;i<1;i++){const a=k*1.3+i*2.4+e.segment,life=.36+(i%3)*.08;fx.push({kind:'santaSpark',x:e.x,y:e.y-6,ang:a,dist:20+(i%4)*10,t:life,max:life,sym:i%2?sym1:'✦',color:i%2?s1:s2})}
  }
  for(let i=0;i<6+(dlv-1)*2;i++){const a=k*1.3+i*.8,life=.38+(i%3)*.08;fx.push({kind:'santaSpark',x:sx,y:sy-4,ang:a,dist:(24+(i%4)*14)*dfs,t:life,max:life,sym:i%2?sym1:'✦',color:i%2?s1:s2})}
 }
 if(d.time>=DRAGON_FLIGHT&&d.puffs.length===0&&d.shards.length===0){dragonEvent=null;onHeroExit()}
}
function drawDragonStorm(time){
 // Whole-map element storm while the dragon climbs (v46: fire / ice / lightning wash + glyphs).
 const vw=viewWidth(),vh=viewHeight(),elem=dragonEventElem();
 const wash=elem==='fire'?'#ff7a3c':elem==='lightning'?'#b48cff':'#9fe4ff',g0=elem==='fire'?'🔥':elem==='lightning'?'⚡':'❄',c0=elem==='fire'?'#ffe0c0':elem==='lightning'?'#f4e0ff':'#e4faff',c1=elem==='fire'?'#fff0d6':elem==='lightning'?'#fff6c4':'#f4feff',dot=elem==='fire'?'#ffc08a':elem==='lightning'?'#ffe58a':'#c9f2ff';
 ctx.save();
 ctx.globalAlpha=.10+.03*Math.sin(time*4);ctx.fillStyle=wash;ctx.fillRect(0,0,vw,vh);
 for(let i=0;i<40;i++){
  const sp=(i%2?1:-1)*(14+(i%6)*8),px=((i*67+time*sp*2.1)%(vw+70)+vw+70)%(vw+70)-35;
  const py=((i*97+time*(125+(i%5)*42))%(vh+60))-30;
  const a=.34+.36*Math.sin(time*5+i*1.7);
  ctx.globalAlpha=Math.max(.06,a);
  if(i%3===0)label(g0,px,py,11+(i%4)*3,c0);
  else if(i%3===1)label('✦',px,py,10+(i%4)*2,c1);
  else ellipse(px,py,2.4+(i%2),1.4+(i%2)*.6,dot);
 }
 ctx.restore();
}
function drawDragonAura(time){
 const pulse=.5+.5*Math.sin(time*7);
 ctx.save();ctx.globalCompositeOperation='screen';
 ctx.globalAlpha=.20+pulse*.07;ellipse(0,4,150,120,'#4cc4ff');
 ctx.globalAlpha=.12+pulse*.05;ellipse(0,-10,192,152,'#2f8fe0');
 ctx.restore();
}
function drawDragonTail(time){
 // Long tapered crystal tail trailing below the dragon, swaying gently side to side.
 const N=12,pts=[];
 for(let i=0;i<=N;i++){const q=i/N,tx=Math.sin(time*3.6-q*2.4)*24*Math.pow(q,1.5),ty=24+q*132,w=13*(1-q*.72);pts.push([tx,ty,w])}
 const left=[],right=[];
 for(const [tx,ty,w] of pts){left.push([tx-w,ty]);right.push([tx+w,ty])}
 ctx.beginPath();ctx.moveTo(left[0][0],left[0][1]);
 for(let i=1;i<=N;i++)ctx.lineTo(left[i][0],left[i][1]);
 for(let i=N;i>=0;i--)ctx.lineTo(right[i][0],right[i][1]);
 ctx.closePath();ctx.fillStyle='#1c5a86';ctx.fill();ctx.strokeStyle='#0b3350';ctx.lineWidth=1.8;ctx.lineJoin='round';ctx.stroke();
 const l2=[],r2=[];
 for(const [tx,ty,w] of pts){l2.push([tx-w*.42,ty]);r2.push([tx+w*.42,ty])}
 ctx.beginPath();ctx.moveTo(l2[0][0],l2[0][1]);
 for(let i=1;i<=N;i++)ctx.lineTo(l2[i][0],l2[i][1]);
 for(let i=N;i>=0;i--)ctx.lineTo(r2[i][0],r2[i][1]);
 ctx.closePath();ctx.fillStyle='#3f93c4';ctx.fill();
 // crystal dorsal fins down the tail
 for(let i=2;i<N;i+=2){const [tx,ty,w]=pts[i],sz=8*(1-i/N*.55);
  poly([[tx,ty-sz*1.5],[tx+w*1.05,ty],[tx,ty+sz*1.4],[tx-w*1.05,ty]],'#8fe0fb','#1c628c',1);
  line(tx,ty-sz*1.1,tx,ty+sz*.9,'#eaffff',1);
 }
 const tip=pts[N];
 poly([[tip[0],tip[1]+18],[tip[0]+10,tip[1]-2],[tip[0],tip[1]-8],[tip[0]-10,tip[1]-2]],'#dff8ff','#2b7ca8',1.2);
 line(tip[0],tip[1]-6,tip[0],tip[1]+15,'#ffffff',1);
}
function dragonWingPath(){
 ctx.beginPath();ctx.moveTo(14,22);
 ctx.quadraticCurveTo(74,40,134,10);
 ctx.lineTo(118,-22);ctx.lineTo(102,-4);
 ctx.lineTo(78,-32);ctx.lineTo(62,-8);
 ctx.lineTo(42,-30);ctx.lineTo(30,-6);
 ctx.lineTo(13,-12);ctx.closePath();
}
function drawDragonWing(span=1,flap=0){
 // One huge crystal wing extending outward from the body (+x). Caller mirrors it for the left/right symmetric pair.
 const fill=enemyGrad(14,0,134,0,[[0,'#15507c'],[.5,'#2b7fb3'],[1,'#63c3e8']],'#2b7dae');
 const inner=enemyGrad(14,0,134,0,[[0,'#3f97c8'],[1,'#a9ecff']],'#8fe2ff');
 const edge='#0b3350',rib='#a6e9ff',glint='#f1fdff';
 ctx.save();ctx.rotate(-.03-flap*.05);ctx.scale(Math.max(.6,span),1);
 dragonWingPath();
 ctx.globalAlpha=.98;ctx.fillStyle=fill;ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle=edge;ctx.lineWidth=2.2;ctx.lineJoin='round';ctx.stroke();
 ctx.save();ctx.translate(14,4);ctx.scale(.72,.72);ctx.translate(-14,-4);dragonWingPath();ctx.globalAlpha=.30;ctx.fillStyle=inner;ctx.fill();ctx.restore();ctx.globalAlpha=1;
 // crystal wing ribs and arm
 for(const [tx,ty] of [[118,-22],[78,-32],[42,-30]]){line(60,20,tx,ty,rib,2.1);line(60,20,tx,ty,'#ffffff88',.8)}
 line(14,10,60,20,glint,3.4);line(60,20,134,10,glint,2.8);
 // wrist crystals, claw and finger tips
 poly([[52,16],[64,22],[60,34],[52,24]],glint,edge,1);
 poly([[58,20],[70,14],[74,24],[64,30]],'#c9f4ff',edge,1.1);
 poly([[118,-22],[128,-14],[124,-4],[114,-13]],'#dff8ff',edge,1);
 poly([[78,-32],[88,-24],[84,-14],[74,-22]],'#c9f4ff',edge,1);
 poly([[42,-30],[52,-22],[48,-12],[38,-20]],'#bff0ff',edge,1);
 // frost glints on the membrane
 ctx.save();ctx.globalCompositeOperation='screen';
 for(const [gx,gy,gr] of [[90,6,8],[110,0,5],[66,0,4],[44,-14,4]]){ctx.globalAlpha=.45+.3*Math.sin(flap*3+gx);ellipse(gx,gy,gr,gr*.6,'#dff8ff')}
 ctx.restore();
 ctx.restore();
}
function drawDragonBody(time,pulse){
 // Angular crystal torso seen from above.
 const bodyG=enemyGrad(0,-40,0,36,[[0,'#57b0dd'],[.45,'#2a79aa'],[1,'#174f78']],'#246ea0');
 poly([[-14,-38],[-30,-22],[-34,0],[-26,22],[-12,36],[0,42],[12,36],[26,22],[34,0],[30,-22],[14,-38],[0,-44]],bodyG,'#0b2c46',2);
 // flank facets
 poly([[-30,-22],[-34,0],[-26,22],[-12,36],[-6,24],[-16,2],[-12,-24]],'#154a70');
 poly([[30,-22],[34,0],[26,22],[12,36],[6,24],[16,2],[12,-24]],'#1d5f8b');
 // shoulder crystals
 poly([[-22,-30],[-38,-22],[-34,-6],[-20,-14]],'#8fe0fb','#1c628c',1.2);
 poly([[22,-30],[38,-22],[34,-6],[20,-14]],'#8fe0fb','#1c628c',1.2);
 // dorsal crystal scales along the central spine (angular 3D diamonds)
 for(const [sy,sw,sh] of [[-26,13,11],[-10,16,13],[8,17,13],[26,14,11],[40,9,8]]){
  poly([[0,sy-sh],[sw,sy],[0,sy+sh*.8],[-sw,sy]],'#a9ecff','#1c628c',1.2);
  poly([[0,sy-sh],[sw,sy],[0,sy+sh*.8]],'#5fb6dd');
  line(-sw*.5,sy-.5,sw*.35,sy-.5,'#f2fdff',1);
  ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.35+pulse*.25;ellipse(0,sy-sh*.35,2.2,3,'#ffffff');ctx.restore();
 }
 // lateral crystal scales
 for(const [sx,sy,ss] of [[-20,14,6],[20,14,6],[-18,-4,5],[18,-4,5],[-12,28,4],[12,28,4]]){
  poly([[sx,sy-ss],[sx+ss,sy],[sx,sy+ss],[sx-ss,sy]],'#6cc2e4','#1c628c',.9);
 }
}
function drawDragonHead(time,open,pulse){
 // Swept-back symmetric crystal horns (pair), laid clearly over the wing roots behind the skull.
 for(const side of [-1,1]){
  ctx.save();ctx.scale(side,1);
  poly([[12,-48],[22,-46],[34,-30],[44,-8],[48,14],[41,30],[34,6],[26,-16],[18,-34]],'#eafcff','#1a5680',1.6);
  poly([[16,-44],[22,-44],[34,-30],[44,-8],[48,14],[40,8],[30,-14],[22,-30]],'#a9ecff');
  line(20,-44,44,-2,'#ffffff',1.2);
  poly([[18,-38],[26,-28],[34,-10],[35,6],[28,-10],[20,-26]],'#c9f4ff','#1a5680',1.2);
  ctx.restore();
 }
 // Angular crystal skull and sharp snout wedge pointing UP (-y, toward the enemy gate / travel direction).
 const headG=enemyGrad(0,-104,0,-40,[[0,'#7bd4f4'],[.45,'#3d96c8'],[1,'#246f9f']],'#3a8fc0');
 poly([[0,-104],[6,-94],[11,-82],[16,-70],[24,-58],[26,-46],[13,-40],[-13,-40],[-26,-46],[-24,-58],[-16,-70],[-11,-82],[-6,-94]],headG,'#0b2c46',2.2);
 // top ridge plate
 poly([[0,-102],[4,-92],[8,-78],[11,-66],[14,-56],[8,-46],[-8,-46],[-14,-56],[-11,-66],[-8,-78],[-4,-92]],'#8adcf6');
 line(0,-99,0,-48,'#f2fdff',1.3);
 // brow spikes
 poly([[-22,-58],[-10,-66],[-8,-54],[-19,-50]],'#1d5f8b');
 poly([[22,-58],[10,-66],[8,-54],[19,-50]],'#1d5f8b');
 // two slanted glowing pale cyan eyes, symmetric
 for(const side of [-1,1]){
  const ex=side*12.5,ey=-62;
  ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.55+pulse*.25;ellipse(ex,ey,9+pulse*1.6,6.5+pulse,'#59d4ff');ctx.restore();
  ctx.save();ctx.translate(ex,ey);ctx.rotate(-side*.42);
  ellipse(0,0,6,3.8,'#0b2c46');
  ellipse(0,0,4.8+pulse*.4,2.9+pulse*.3,'#c9f8ff');
  ellipse(0,0,1.5,2.4,'#08324c');
  ellipse(-1.3,-1.1,1.2,1.1,'#ffffff');
  ctx.restore();
 }
 // nostrils, fangs and open mouth at the snout tip
 ellipse(-3,-97,1.4,1,'#0b2c46');ellipse(3,-97,1.4,1,'#0b2c46');
 if(open)ellipse(0,-101,8,5.5,'#bff4ff');
 poly([[-5,-100],[-3,-93],[-1,-100]],'#f2fdff','#3d84a8',.8);
 poly([[5,-100],[3,-93],[1,-100]],'#f2fdff','#3d84a8',.8);
 // forehead crest crystal
 poly([[0,-90],[5,-80],[0,-70],[-5,-80]],'#dff8ff','#2b7ca8',1);line(0,-88,0,-72,'#ffffff',.9);
}
// v24: wing flap — slice split lines (left/right wing vs solid centre body) and the flap curve (flapX 0.68~1.08).
const DRAGON_WING_SPLIT_L=.32,DRAGON_WING_SPLIT_R=.68,DRAGON_WING_SHOULDER=.24;
function dragonFlap(time){const wave=Math.cos(time*8.5);return{flapX:.88+.20*wave,flapA:.115*wave,wave}}
function drawDragon(time,open=false){
 const p=screenDragon(time),s=p.scale,flap=Math.sin(time*9.2),flap2=Math.sin(time*9.2+.9),span=.84+.16*Math.cos(time*9.2),pulse=.5+.5*Math.sin(time*7);
 const elem=dragonEventElem(),dragonKey=DRAGON_ELEM_SPRITE[elem],dRgb=DRAGON_ELEM_RGB[elem];
 if(spriteReady(dragonKey)){
  // v24 3D dragon sprite: 3 vertical slices — left wing + right wing flap around their shoulder joints (scale flapX 0.68~1.08,
  // mirrored rotate ±flapAngle) while the centre body/head/tail stays rock solid; 2px seam overlap hides any gap.
  // v46: 화염(dragon-fire.png) · 얼음(dragon.png) · 번개(dragon-lightning.png) 3D 스프라이트 선택.
  const img=SPRITES[dragonKey],w=img.naturalWidth,h=img.naturalHeight,f=dragonFlap(time),ap=.5+.5*Math.sin(time*7);
  const lx=Math.round(w*DRAGON_WING_SPLIT_L),rx=Math.round(w*DRAGON_WING_SPLIT_R),ov=2,sy0=Math.round(h*DRAGON_WING_SHOULDER);
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.ang);ctx.scale(s,s);
  ctx.save();ctx.globalCompositeOperation='lighter';
  softGlow(0,10,186,'rgba('+dRgb[0]+','+(.20+ap*.07).toFixed(3)+')','rgba('+dRgb[1]+','+(.12+ap*.05).toFixed(3)+')',DRAGON_ELEM_GLOW[elem]);
  softGlow(0,-8,236,'rgba('+dRgb[1]+','+(.10+ap*.04).toFixed(3)+')','rgba('+dRgb[1]+','+(.06+ap*.03).toFixed(3)+')',DRAGON_ELEM_GLOW[elem]);
  ctx.restore();
  // left wing slice (0..32% + overlap), pivoted at the left shoulder joint
  ctx.save();ctx.translate(-w/2+lx,-h/2+sy0);ctx.rotate(-f.flapA);ctx.scale(f.flapX,1);ctx.translate(w/2-lx,h/2-sy0);
  ctx.drawImage(img,0,0,lx+ov,h,-w/2,-h/2,lx+ov,h);ctx.restore();
  // right wing slice (68%-overlap..100%), pivoted at the right shoulder joint (mirrored rotation)
  ctx.save();ctx.translate(-w/2+rx,-h/2+sy0);ctx.rotate(f.flapA);ctx.scale(f.flapX,1);ctx.translate(w/2-rx,h/2-sy0);
  ctx.drawImage(img,rx-ov,0,w-rx+ov,h,-w/2+rx-ov,-h/2,w-rx+ov,h);ctx.restore();
  // centre slice body+head+tail drawn last and untransformed so the seams are always covered
  ctx.drawImage(img,lx-1,0,rx-lx+2,h,-w/2+lx-1,-h/2,rx-lx+2,h);
  if(open){ctx.save();ctx.globalCompositeOperation='lighter';softGlow(0,-h/2+18,36,'rgba(232,252,255,'+(.5+pulse*.25).toFixed(3)+')','rgba(130,222,255,'+(.28+pulse*.12).toFixed(3)+')','#bff4ff');ctx.restore()}
  ctx.restore();return;
 }
 ctx.save();ctx.translate(p.x,p.y);
 if(landscapeView)ctx.transform(0,LAND_Y,1,0,0,0);
 ctx.scale(s,s);
 drawDragonAura(time);
 // long graceful tail trailing below the climbing dragon
 drawDragonTail(time);
 // huge crystal wings spread wide left and right (symmetric pair), flapping in sync
 for(const side of [-1,1]){ctx.save();ctx.scale(side,1);drawDragonWing(span,flap);ctx.restore()}
 // angular crystal torso with dorsal crystal scales along the spine
 drawDragonBody(time,pulse);
 // crystal head facing up along the flight path: swept-back horns, two glowing eyes, open mouth
 drawDragonHead(time,open,pulse);
 if(open){ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.45+pulse*.2;ellipse(0,-102,22,16,'#dff9ff');ctx.restore()}
 ctx.restore();
}
// v25: cinematic ice breath from breath.png (270×480 on pure black) — 'screen' blending drops the black backdrop
// so only the icy flame glows over the battlefield. Two living layers stream out of the jaws along the heading:
//   · main: 280×498 ice flame, width pulse 1+0.08·sin(22t) with a bottom→top flow swell
//   · core: inner flame, 'lighter' + alpha 0.72, mirror-flipped scale(-1,1), opposite phase cos(17t)
// The flame exists only inside a burst window (charge glow → scale 0.3→1.15→1.0, alpha 0→1→0, then it vanishes).
function drawDragonBreath(t){
 const d=dragonEvent;if(!d)return;
 const ph=dragonBreathPhase(t);if(!ph)return;
 const A=dragonJetAxis(t),mx=A.mx,my=A.my;
 const elem=d.elem||'ice',dRgb=DRAGON_ELEM_RGB[elem],glowCol=elem==='fire'?'#ffb066':elem==='lightning'?'#d9b0ff':'#bff4ff';
 if(ph.charge){
  // inhale: a tight chill/flame/spark charge condenses around the open jaws for ~0.2s before the eruption
  const c=Math.pow(Math.max(0,Math.min(1,ph.u)),1.4);
  ctx.save();ctx.globalCompositeOperation='lighter';
  softGlow(mx,my,10+c*36,'rgba('+dRgb[0]+','+(.34+.46*c).toFixed(3)+')','rgba('+dRgb[1]+','+(.16+.42*c).toFixed(3)+')',glowCol);
  for(let i=0;i<5;i++){const ang=A.ang+(i-2)*.42,rr=46-28*c,px=mx+Math.cos(ang)*rr,py=my+Math.sin(ang)*rr;ctx.globalAlpha=.35+.5*c;line(px,py,px-Math.cos(ang)*(6+8*c),py-Math.sin(ang)*(6+8*c),'#d9fbff',1.5)}
  ctx.restore();return;
 }
 const env=dragonBreathEnvelope(ph.u);if(env.alpha<=.004)return;
 ctx.save();ctx.translate(mx,my);ctx.rotate(A.ang+Math.PI/2);
 const flameSrc=elem==='ice'?null:tintedSprite('breath','flame-'+elem,elem==='fire'?'#ff7a2e':'#9f6bff',.86);
 if(spriteReady('breath')){
  const img=flameSrc||SPRITES.breath,bw=DRAGON_BREATH_W,bh=DRAGON_BREATH_H;
  // v38: breath.png is a true alpha-matted PNG (black backdrop removed offline) — plain source-over, no screen/lighter blend
  ctx.save();
  const mw=bw*env.sc*(1+.08*Math.sin(t*22)),mh=bh*env.sc*(1+.05*Math.sin(t*22+.7));
  ctx.globalAlpha=env.alpha*.72;ctx.drawImage(img,-mw/2,-mh,mw,mh);
  // mirrored inner core flame with its own phase — the two layers breathe against each other every frame
  ctx.save();ctx.scale(-1,1);
  const cw=bw*.72*env.sc*(1+.07*Math.cos(t*17)),ch=bh*.8*env.sc*(1+.05*Math.cos(t*17+.6));
  ctx.globalAlpha=env.alpha*.48;ctx.drawImage(img,-cw/2,-ch+4,cw,ch);
  ctx.restore();ctx.restore();
 }else{
  // canvas fallback (offline / Node): soft layered gradient flame, no ribbons or hard cone outline
  const FW=DRAGON_BREATH_W*env.sc,FH=DRAGON_BREATH_H*env.sc;
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=env.alpha;
  const g=linearGrad(0,2,0,-FH,[[0,'rgba(255,252,236,.92)'],[.32,'rgba('+dRgb[0]+',.55)'],[1,'rgba('+dRgb[1]+',0)']]);
  poly([[0,4],[-FW*.42,-FH*.95],[0,-FH],[FW*.42,-FH*.95]],g||'rgba(150,235,255,.35)');
  ctx.restore();
  softGlow(mx,my,46*env.sc,'rgba('+dRgb[0]+','+(.7*env.alpha).toFixed(3)+')','rgba('+dRgb[1]+','+(.38*env.alpha).toFixed(3)+')',glowCol);
 }
 ctx.restore();
 // a small handful of crisp crystal shards, snowflakes and sparkles flung out with the eruption
 const shards=d.shards||[];
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(const s of shards){
  const q=s.age/s.life,al=Math.sin(Math.min(1,q*1.12)*Math.PI)*.92;if(al<=0)continue;
  ctx.save();ctx.translate(s.x,s.y);ctx.rotate(s.rot);ctx.globalAlpha=al;
  if(s.kind==='shard'){poly([[0,-s.size*1.9],[s.size*.72,0],[0,s.size],[-s.size*.72,0]],'#eafcff','#8fdcff',.7);ctx.globalAlpha=al*.6;line(0,-s.size*1.4,0,s.size*.6,'#ffffff',1.1)}
  else if(s.kind==='flake'){label('❄',0,0,s.size+5,'#f2fdff')}
  else{poly([[0,-s.size*1.8],[s.size*.34,0],[0,s.size*1.8],[-s.size*.34,0]],'#ffffff','#bfefff',.5);ctx.globalAlpha=al*.8;line(-s.size*1.1,0,s.size*1.1,0,'#eafcff',.9);line(0,-s.size*1.1,0,s.size*1.1,'#eafcff',.9)}
  ctx.restore();
 }
 ctx.restore();
}
function drawFrostSlowRing(f,a){const e=1-Math.pow(1-a,2),R=f.r||110;ctx.save();ctx.globalCompositeOperation='lighter';const g=radialGrad(f.x,f.y,0,f.x,f.y,R,[[0,'rgba(159,232,255,'+(.4*(1-a)).toFixed(3)+')'],[.6,'rgba(120,200,255,'+(.18*(1-a)).toFixed(3)+')'],[1,'rgba(80,170,255,0)']]);if(g){ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(f.x,f.y,R*e,R*e*.55,0,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=(1-a)*.8;ctx.strokeStyle='#9fe8ff';ctx.lineWidth=4.4*(1-a)+1;ctx.beginPath();ctx.ellipse(f.x,f.y,R*e,R*e*.55,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=(1-a)*.6;ctx.strokeStyle='#d6f7ff';ctx.lineWidth=2.2;ctx.beginPath();ctx.ellipse(f.x,f.y,R*e*.82,R*e*.45,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=(1-a)*.45;ctx.strokeStyle='#7fd4ff';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(f.x,f.y,R*e*.55,R*e*.3,0,0,Math.PI*2);ctx.stroke();for(let i=0;i<10;i++){const an=i*Math.PI/5+a*2,r=R*e*(.7+.3*(i%2));ctx.globalAlpha=(1-a)*.95;label(i%2?'❄':'✦',f.x+Math.cos(an)*r,f.y+Math.sin(an)*r*.55,12+(i%3)*2,i%2?'#d6f7ff':'#ffffff')}for(let i=0;i<12;i++){const an=i*.5236+a*1.2,d=R*(.25+.75*e)*(.6+.4*((i*7)%5)/5);ctx.globalAlpha=(1-a)*.8;line(f.x+Math.cos(an)*d,f.y+Math.sin(an)*d*.55,f.x+Math.cos(an)*(d+12),f.y+Math.sin(an)*(d+12)*.55,i%2?'#bfeaff':'#ffffff',2)}ctx.restore()}
function drawSummonCircle(f,a){const e=1-Math.pow(1-a,2),R=38*(.4+e*.8);ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(f.x,f.y);ctx.scale(1,.55);ctx.rotate(a*2.4);ctx.globalAlpha=(1-a)*.9;for(const [rr,col,lw] of [[R,'#c98cff',3.4],[R*.82,'#ecc4ff',1.8],[R*.7,'#ecc4ff',1.6]]){ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.beginPath();ctx.arc(0,0,rr,0,Math.PI*2);ctx.stroke()}for(let i=0;i<6;i++){const an=i*Math.PI/3;ctx.beginPath();ctx.moveTo(Math.cos(an)*R*.35,Math.sin(an)*R*.35);ctx.lineTo(Math.cos(an)*R,Math.sin(an)*R);ctx.stroke();ctx.globalAlpha=(1-a)*.8;label('✦',Math.cos(an+1)*R*.55,Math.sin(an+1)*R*.55,10,'#e6c2ff');ctx.globalAlpha=(1-a)*.9}ctx.globalAlpha=(1-a)*.35;ctx.fillStyle='#8a3cf0';ctx.beginPath();ctx.arc(0,0,R,0,Math.PI*2);ctx.fill();ctx.restore();for(let i=0;i<6;i++){const an=i*Math.PI/3+a*3,q=(a*.9+i*.17)%1;ctx.save();ctx.globalAlpha=(1-q)*.85*(1-a*.3);label(i%2?'✦':'✧',f.x+Math.cos(an)*R*.9,f.y-(8+q*48),11,'#ecc4ff');ctx.restore()}}
function drawSunglassesBeam(f,a){const q=1-Math.pow(1-a,2),x1=f.x+(f.x1-f.x)*q,y1=f.y+(f.y1-f.y)*q,w=1-a*.5,dx=f.x1-f.x,dy=f.y1-f.y,len=Math.hypot(dx,dy)||1;ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';for(const [lw,col,al] of [[26,'#ff9a2f',.26],[14,'#ffd24d',.5],[6,'#fff3b0',.85],[2.4,'#ffffff',.95]]){ctx.globalAlpha=(1-a)*al;ctx.strokeStyle=col;ctx.lineWidth=lw*w+1.5;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(x1,y1);ctx.stroke()}ctx.globalAlpha=(1-a)*.9;for(let i=0;i<7;i++){const u=.14+i*.12,px=f.x+dx*u,py=f.y+dy*u,sn=.5+.5*Math.sin(elapsed*18+i*1.7);label(i%2?'✦':'✧',px+(i%2?-1:1)*8,py-6-6*sn,10+(i%2)*2,i%3===0?'#ffffff':'#ffe27a')}ctx.globalAlpha=1-a;ellipse(f.x,f.y,20*w,14*w,'#ffe27a');ellipse(x1,y1,16*w,12*w,'#fff3b0');for(let i=0;i<6;i++){const an=i*Math.PI/3+a*2,r=10+q*26;ctx.globalAlpha=(1-a)*.9;line(x1+Math.cos(an)*r,y1+Math.sin(an)*r,x1+Math.cos(an)*(r+10),y1+Math.sin(an)*(r+10),'#fff3b0',2.2)}ctx.restore()}
function drawEnrageRing(f,a){const e=1-Math.pow(1-a,2),R=12+e*34;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-a)*.9;ctx.strokeStyle=f.color||'#ff4a3a';ctx.lineWidth=4.4*(1-a)+1;ctx.beginPath();ctx.ellipse(f.x,f.y-14,R,R*.8,0,0,Math.PI*2);ctx.stroke();for(let i=0;i<8;i++){const an=i*Math.PI/4+.3;line(f.x+Math.cos(an)*R*.6,f.y-14+Math.sin(an)*R*.5,f.x+Math.cos(an)*(R+10*e),f.y-14+Math.sin(an)*(R*.8+8*e),'#ff7a5a',2.2)}ctx.restore()}
// ── v39 fx drawers: CRIT! popup · gem ring · boss hit aura/flash · abyss bolt · knight slash · boss strike · Rudolph landing ──
function drawCritText(f,a){const sc=a<.18?.5+1.15*(a/.18):a<.34?1.65-.65*((a-.18)/.16):1,x=f.x,y=f.y-a*26;ctx.save();ctx.translate(x,y);ctx.rotate(-.06);ctx.scale(sc,sc);ctx.globalAlpha=Math.min(1,(1-a)*2.6);ctx.font='900 19px system-ui,-apple-system,"Segoe UI",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=5;ctx.strokeStyle='#4a1a00';ctx.strokeText('CRIT!',0,0);ctx.fillStyle=f.color||'#ff9a2e';ctx.fillText('CRIT!',0,0);ctx.lineWidth=1.2;ctx.strokeStyle='#fff3c4';ctx.strokeText('CRIT!',0,0);if(f.value){ctx.font='900 13px system-ui,sans-serif';ctx.lineWidth=4;ctx.strokeStyle='#4a1a00';ctx.strokeText(`${f.value}`,0,16);ctx.fillStyle='#ffe08a';ctx.fillText(`${f.value}`,0,16)}ctx.restore()}
// v48: 황금 고블린 도주 포탈 — 황금빛 소용돌이 링이 수축하며 빛기둥이 솟는다
function drawGoblinPortal(f,a){const e=1-Math.pow(1-a,2),R=10+e*40;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-a)*.9;
 ctx.strokeStyle='#ffe066';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(f.x,f.y-6,Math.max(2,R),Math.max(1,R*.42),0,0,Math.PI*2);ctx.stroke();
 ctx.strokeStyle='#fff6c8';ctx.lineWidth=1.6;ctx.beginPath();ctx.ellipse(f.x,f.y-6,Math.max(1,R*.62),Math.max(1,R*.26),0,0,Math.PI*2);ctx.stroke();
 ctx.globalAlpha=(1-a)*.55;ctx.fillStyle='#ffd23c';ctx.fillRect(f.x-6,f.y-6-e*70,12,e*70+8);
 for(let i=0;i<8;i++){const ang=i*.785+a*3;ctx.globalAlpha=(1-a)*.9;label('✦',f.x+Math.cos(ang)*R*.9,f.y-10+Math.sin(ang)*R*.4,10,'#fff3b0')}
 ctx.restore()}
function drawGemRing(f,a){const e=1-Math.pow(1-a,2),R=14+e*46;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-a)*.9;ctx.strokeStyle=f.color||'#ffe066';ctx.lineWidth=4*(1-a)+1.2;ctx.beginPath();ctx.ellipse(f.x,f.y,R,R*.62,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#fff7d6';ctx.lineWidth=1.6;ctx.beginPath();ctx.ellipse(f.x,f.y,R*.72,R*.45,0,0,Math.PI*2);ctx.stroke();for(let i=0;i<6;i++){const an=i*Math.PI/3+a*1.6,r=R*.86,px=f.x+Math.cos(an)*r,py=f.y+Math.sin(an)*r*.62-10*e;ctx.globalAlpha=(1-a)*.95;label(i%2?'💎':'✦',px,py,12+(i%2)*2,i%2?'#9ef4ff':'#ffe066')}ctx.restore()}
function drawBossHitRing(f,a){const e=1-Math.pow(1-a,2),R=18+e*46,cy=f.y+(f.fly?46:6);ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-a)*.9;ctx.strokeStyle=f.color;ctx.lineWidth=4*(1-a)+1.2;ctx.beginPath();ctx.ellipse(f.x,cy,R,R*.5,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=(1-a)*.7;ctx.strokeStyle=f.color2||'#ffffff';ctx.lineWidth=2*(1-a)+.8;ctx.beginPath();ctx.ellipse(f.x,cy,R*.7,R*.35,0,0,Math.PI*2);ctx.stroke();for(let i=0;i<6;i++){const an=i*Math.PI/3+a*2.2;ctx.globalAlpha=(1-a)*.9;line(f.x+Math.cos(an)*R*.8,cy+Math.sin(an)*R*.4,f.x+Math.cos(an)*R*1.15,cy+Math.sin(an)*R*.58,f.color2||'#ffffff',2*(1-a)+.6)}ctx.restore()}
function drawBossHitFlash(f,a){radialFlash(f.x,f.y-(f.lift||0)*artScale(),34*(.5+.5*a),1-a,f.color||'#ffe08a')}
function drawAbyssBolt(f,a){const e=1-Math.pow(1-a,2),qe=Math.min(1,e*1.25),x1=f.x+(f.x1-f.x)*qe,y1=f.y+(f.y1-f.y)*qe,seed=f.seed||1,dx=f.x1-f.x,dy=f.y1-f.y,len=Math.hypot(dx,dy)||1;const pts=[[f.x,f.y]];for(let i=1;i<7;i++){const q=i/7,px=f.x+dx*qe*q,py=f.y+dy*qe*q,jit=(Math.sin(seed*1.7+i*2.3)*.5+Math.sin(seed*.7+i*4.1)*.5)*16*(1-q*.4);pts.push([px-dy/len*jit,py+dx/len*jit])}pts.push([x1,y1]);ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';ctx.lineJoin='round';for(const [w,col,al] of [[14,f.color2||'#b44dff',.30],[8,f.color||'#ff4d7a',.6],[3.4,'#ffd1e0',.92],[1.4,'#ffffff',.95]]){ctx.globalAlpha=(1-a)*al;ctx.strokeStyle=col;ctx.lineWidth=w*(1-a*.45)+1;ctx.beginPath();pts.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.stroke()}for(let i=2;i<7;i+=2){const [px,py]=pts[i],ang=Math.atan2(dy,dx)+(i%4?1:-1)*.7;ctx.globalAlpha=(1-a)*.9;line(px,py,px+Math.cos(ang)*18,py+Math.sin(ang)*14,'#ff9ab8',1.8)}ctx.globalAlpha=(1-a)*.9;ellipse(f.x,f.y,18*(1-a*.4),12*(1-a*.4),'#b44dff');ellipse(x1,y1,16*(1-a*.4),16*(1-a*.4),'#ffd1e0');ctx.restore()}
function drawKnightSlash(f,a){const e=1-Math.pow(1-a,2),dir=f.dir||1;ctx.save();ctx.translate(f.x,f.y);ctx.scale(dir,1);ctx.globalCompositeOperation='lighter';ctx.lineCap='round';for(const [r,w,col,al] of [[30,10,'#ff1f3a',.34],[30,5,'#ff4a5a',.7],[30,2,'#ffd1d6',.95]]){ctx.globalAlpha=(1-a)*al;ctx.strokeStyle=col;ctx.lineWidth=w*(1-a*.5)+.8;ctx.beginPath();ctx.arc(-6,4,r,-1.25+e*.5,.55+e*.5);ctx.stroke()}ctx.globalAlpha=(1-a)*.8;ctx.strokeStyle='#6a1030';ctx.lineWidth=3*(1-a)+1;ctx.beginPath();ctx.arc(-6,4,23,-1.1+e*.5,.4+e*.5);ctx.stroke();ctx.globalAlpha=(1-a)*.95;ellipse(8,-2,9*(1-a*.5),9*(1-a*.5),'#ffd1d6');ctx.restore()}
function drawBossSlash(f,a){const q=1-a;ctx.save();ctx.translate(f.x,f.y);ctx.scale(f.dir||1,1);ctx.globalCompositeOperation='lighter';ctx.lineCap='round';for(const [lw,col,al] of [[13,f.color||'#ffd24d',.32],[6,'#fff3b0',.7],[2.4,'#ffffff',.95]]){ctx.globalAlpha=al*(1-q*.6);ctx.strokeStyle=col;ctx.lineWidth=lw*(1-q*.5)+1;ctx.beginPath();ctx.arc(0,0,34,-1.5+q*1.1,.35+q*1.1);ctx.stroke()}ctx.restore()}
function drawBossStrike(f,a){const e=1-Math.pow(1-a,2),R=8+e*38;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-a)*.9;ctx.strokeStyle=f.color;ctx.lineWidth=4*(1-a)+1.1;ctx.beginPath();ctx.ellipse(f.x,f.y,R,R*.8,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=(1-a)*.7;ctx.strokeStyle=f.color2||'#ffffff';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(f.x,f.y,R*.6,R*.48,0,0,Math.PI*2);ctx.stroke();for(let i=0;i<6;i++){const an=i*1.047+a*2;ctx.globalAlpha=(1-a)*.95;line(f.x+Math.cos(an)*R*.7,f.y+Math.sin(an)*R*.56,f.x+Math.cos(an)*(R+12*e),f.y+Math.sin(an)*(R*.8+9*e),f.color2||'#ffffff',2.4*(1-a)+.6)}ctx.restore()}
function drawRudolphLand(f,a){const e=1-Math.pow(1-a,2);ctx.save();ctx.globalCompositeOperation='lighter';for(const [rx,ry,col,lw,al] of [[10+e*58,5+e*30,'#ffe08a',5,.95],[6+e*40,3+e*20,'#bff4ff',3,.8],[4+e*26,2+e*13,'#ffffff',1.8,.85]]){ctx.globalAlpha=(1-a)*al;ctx.strokeStyle=col;ctx.lineWidth=lw*(1-a)+.8;ctx.beginPath();ctx.ellipse(f.x,f.y,rx,ry,0,0,Math.PI*2);ctx.stroke()}for(let i=0;i<8;i++){const an=i*.785+a*1.5;ctx.globalAlpha=(1-a)*.95;label(i%2?'✦':'✧',f.x+Math.cos(an)*(14+e*52),f.y+Math.sin(an)*(7+e*26),10,'#fff1c2')}ctx.restore()}
function drawTowerDisabled(t,x,y,h){const rem=Math.max(0,t.disableTimer||0),pul=.5+.5*Math.sin(elapsed*7+(t.tile.c||0));ctx.save();ctx.globalAlpha=.34;ellipse(x,y-h*.45,h*.22,h*.42,'#0c0a14');ctx.globalCompositeOperation='lighter';for(let i=0;i<4;i++){const q=(elapsed*.9+i*.25)%1;ctx.globalAlpha=(1-q)*.5;ellipse(x+Math.sin(i*2.1+elapsed*1.6)*10,y-h*(.35+q*.75),4-q*2,4-q*2,i%2?'#9aa4b8':'#5f6a80')}ctx.globalAlpha=.85;const sp=(elapsed*2.2)%1;label('⚡',x+Math.sin(elapsed*9)*8,y-h-18-sp*12,13+pul*2,'#ffe066');ctx.restore();const ty=y-h-38;ctx.save();ctx.fillStyle='#1a1420d8';ctx.strokeStyle='#ff8a5a';ctx.lineWidth=1.4;ctx.beginPath();if(ctx.roundRect){ctx.roundRect(x-19,ty-9,38,18,7)}else{ctx.rect(x-19,ty-9,38,18)}ctx.fill();ctx.stroke();label(`${Math.ceil(rem)}s`,x,ty,11,'#ffd6a0');ctx.restore()}
function drawFrostBloom(f,a){
 // v24: soft expanding bloom for the dragon pulse (radial glow + broken wispy arcs, no hard full ring) · v46: element colors
 const e=1-Math.pow(1-a,2),r=f.r*(.28+e*.78),al=(1-a),el=f.elem||'ice';
 const mid=el==='fire'?'255,150,70':el==='lightning'?'190,140,255':'120,215,255',edge=el==='fire'?'255,110,40':el==='lightning'?'140,90,255':'70,170,255',rim=f.color2||'#c9f4ff';
 ctx.save();ctx.globalCompositeOperation='lighter';
 const g=radialGrad(f.x,f.y,0,f.x,f.y,r,[[0,'rgba(232,250,255,'+(.5*al).toFixed(3)+')'],[.42,'rgba('+mid+','+(.27*al).toFixed(3)+')'],[1,'rgba('+edge+',0)']]);
 if(g){ctx.fillStyle=g;ctx.beginPath();ctx.arc(f.x,f.y,r,0,Math.PI*2);ctx.fill()}else{ctx.globalAlpha=.3*al;ellipse(f.x,f.y,r,r*.7,'#7fd8ff')}
 ctx.globalAlpha=.5*al;ctx.strokeStyle=rim;ctx.lineCap='round';
 // irregular swirl wisps (varied radius/length/alpha so they never read as a closed ring)
 for(let i=0;i<9;i++){const rad=(.42+.5*((i*37)%9)/9)*r*.9,an=i*2.39996+a*1.1+(i%3)*.4,len=.22+.28*((i*53)%7)/7;ctx.globalAlpha=(.3+.22*Math.sin(i*1.7))*al;ctx.lineWidth=1.6+((i*13)%3)*.7;ctx.beginPath();ctx.arc(f.x,f.y,rad,an,an+len);ctx.stroke()}
 ctx.restore();
}
// Rudolph raid (independent): bipedal dual-wielding reindeer, 3-stage alternating/cross swings and crescent sword waves.
function rudolphSwingState(r){
 const max=r.swingMax||.36,restR=-.72,restL=-1.02,mode=(r.combo||0)%3;
 if(!(r.swing>0))return{aL:restL,aR:restR,lean:0,lunge:0,p:0,phase:'idle',mode};
 const p=1-r.swing/max;let aL=restL,aR=restR,lean=0,lunge=0,phase='slash';
 if(p<.28){const q=p/.28,e=1-Math.pow(1-q,2);lean=-.10*e;lunge=-3*e;phase='windup';
  if(mode===1){aR=restR-1.30*e;aL=restL+.12*e}
  else if(mode===2){aL=restL+1.95*e;aR=restR+.10*e}
  else{aR=restR-1.30*e;aL=restL+1.95*e}
 }else if(p<.64){const q=(p-.28)/.36,e=1-Math.pow(1-q,3);lean=-.10+e*.24;lunge=-3+e*8;phase='slash';
  if(mode===1){aR=-2.02+e*3.12;aL=restL+.12-e*.25}
  else if(mode===2){aL=restL+1.95-e*2.28;aR=restR+.10-e*.22}
  else{aR=-2.02+e*3.12;aL=restL+1.95-e*2.28}
 }else{const q=(p-.64)/.36,e=1-Math.pow(1-q,2);lean=.14*(1-e);lunge=5*(1-e);phase='recover';
  if(mode===1){aR=1.10-(1.10-restR)*e;aL=restL-.13*(1-e)}
  else if(mode===2){aL=(restL-.33)+.33*e;aR=(restR-.12)+.12*e}
  else{aR=1.10-(1.10-restR)*e;aL=(restL-.33)+.33*e}
 }
 return{aL,aR,lean,lunge,p,phase,mode};
}
function drawRudolphBlade(warm=true){
 const guard=warm?'#f0c25e':'#bfe9ff',guardEdge=warm?'#7a5a22':'#3f5a72',grip=warm?'#5b3a24':'#34485a',pom=warm?'#ffe08a':'#d8f5ff';
 // Wrapped dagger grip + pommel.
 poly([[-8,-1.7],[-8,1.7],[-2.4,2],[-2.4,-2]],grip,'#2b1b10',.8);for(let k=-7;k<=-3;k+=1.5)line(k,-1.7,k-1.1,1.8,warm?'#c99255':'#8fb2c7',.7);ellipse(-9.2,0,2.6,2.6,pom);ellipse(-9.2,0,1.1,1.1,'#ffffff');
 // Ricasso + swept crossguard.
 poly([[-2.4,-2.6],[0,-2.6],[0,2.6],[-2.4,2.6]],'#2e3b45',null);poly([[-1.6,-6.4],[1.2,-8.2],[2.4,-2.2],[2.4,2.2],[1.2,8.2],[-1.6,6.4],[0,0]],guard,guardEdge,.9);line(.2,-7,.2,7,'#fff3c4',.9);
 // Short, sharp dual-dagger blade with fuller and needle tip.
 poly([[2.2,-2.9],[11,-3.5],[18.5,0],[11,3.5],[2.2,2.9]],'#f6f9f4','#60758a',1.1);poly([[2.2,.2],[16.5,.1],[18.5,0],[11,3.5],[2.2,2.9]],'#9fb2c0',null);line(3,-.2,13.5,-.2,'#ffffff',.9);line(3.6,1.1,10,1.1,'#647a8c',1.1);ellipse(18.5,0,1.5,1.5,'#ffffff');ctx.globalAlpha=.55;line(18.5,0,23,0,warm?'#fff2b0':'#d6f6ff',2.2);ctx.globalAlpha=1;
}
function drawRudolphArm(px,py,angle,warm,ghost){
 ctx.save();ctx.translate(px,py);
 if(ghost){for(let k=3;k>=1;k--){ctx.save();ctx.rotate(-ghost*k*.2);ctx.globalAlpha=.24*(1-k*.25);ctx.fillStyle=warm?'#ffcf6e':'#c8f1ff';crescentPath(23);ctx.fill();ctx.globalAlpha=.17*(1-k*.24);ctx.fillStyle=warm?'#fff3c4':'#ffffff';crescentPath(15);ctx.fill();ctx.restore()}}
 ctx.rotate(angle);
 line(-9,1.6,-2.5,.5,'#a46d4a',5.4);line(-9,1.6,-2.5,.5,'#cfa377',2.3);ellipse(0,0,3.1,3.1,warm?'#8f5c3e':'#744a36');
 drawRudolphBlade(warm);
 ctx.restore();
}
// v27: Rudolph's non-attack dash is a 4-frame full walk cycle from r.walk (no hop, no tilt);
// the attack lunge / spin / afterimages / dual blade arcs below stay untouched.
function rudolphGait(r){
 const moving=!!r.walking&&!(r.swing>0),frame=Math.floor(Math.max(0,r.walk||0)/RUDOLPH_STEP_DIST)%4;
 return{moving,frame,hop:0,tilt:0};
}
// v39: Rudolph's castle-roof leap (parabolic jump → landing shockwave ring → dual-dagger charge)
const RUDOLPH_JUMP_DUR=.5,RUDOLPH_JUMP_ARC=74;
function drawRudolphBiped(r,time){
 const gait=rudolphGait(r),moving=gait.moving,stride=moving?Math.sin(r.step):0,liftL=moving?Math.max(0,Math.sin(r.step))*5.2:0,liftR=moving?Math.max(0,-Math.sin(r.step))*5.2:0;
 const bob=moving?Math.abs(Math.cos(r.step))*2.6:Math.sin(time*2.6)*1.3+.8,st=rudolphSwingState(r),p=st.p;
 const jumping=!r.landed,jq=jumping?Math.min(1,(r.jump||0)/RUDOLPH_JUMP_DUR):1,shadowY=jumping?(r.jumpY0+(r.jumpY1-r.jumpY0)*jq)+2:r.y+2,shs=jumping?1-.38*Math.sin(jq*Math.PI):1;
 if(spriteReady('rudolph')){
  // v24 3D Rudolph sprite: attack-driven sword swing — strong forward lunge + torso spin tilt, 2 sprite afterimages,
  // big vivid gold/cyan-white dual-dagger arc slashes sweeping around both hands, plus crescent ghosts.
  // v27: walking cycles rudolph-f0→f3 by distance (hop 0, tilt 0), falling back to rudolph.png ↔ rudolph-b.png; attack motion untouched.
  const rfKey='rudolph-f'+gait.frame;
  const walkKey=spriteReady(rfKey)?rfKey:(gait.frame%2===1&&spriteReady('rudolph-b')?'rudolph-b':'rudolph');
  const img=SPRITES[walkKey],h=RUDOLPH_SPRITE_H,w=h*img.naturalWidth/img.naturalHeight;
  const hop=moving?gait.hop:Math.sin(time*2.6)*1.1+.8;
  const swinging=r.swing>0,atk=swinging?(st.phase==='windup'?-(p/.28):st.phase==='slash'?(-1+2*((p-.28)/.36)):(1-((p-.64)/.36))):0;
  const vis=!swinging?0:st.phase==='windup'?.38:st.phase==='slash'?1:Math.max(0,1-((p-.64)/.36));
  const lunge=r.dir*(st.lunge*1.6),spin=swinging?atk*.26:0,lean=st.lean*.9+spin+(moving?gait.tilt:0)+(jumping?r.dir*.34*Math.sin(jq*Math.PI)*(r.dir<0?1:1):0);
  ellipse(r.x+lunge*.4,shadowY,24*shs-hop*.7,6.6*shs,'#172d3566');
  if(swinging){
   // 2 afterimage layers trailing behind the forward lunge
   for(const [back,alpha] of [[w*.52,.2],[w*.3,.34]]){
    ctx.save();ctx.translate(r.x+lunge-back*Math.max(.35,Math.abs(atk)),r.y+2-hop);ctx.rotate(lean-.05*back/w);ctx.scale(r.dir,1);ctx.globalAlpha=alpha;
    ctx.drawImage(img,-w/2,-h,w,h);ctx.restore();
   }
  }
  ctx.save();ctx.translate(r.x+lunge,r.y+2-hop);ctx.rotate(lean+(r.whirl>0?(1-r.whirl/RUDOLPH_WHIRL_SPIN)*Math.PI*2:0));ctx.scale(r.dir,1);
  ctx.drawImage(img,-w/2,-h,w,h);
  if(swinging&&vis>0){
   // Large vivid blade arcs sweeping around both hands (left dagger cyan-white, right dagger gold).
   const restL=-1.02,restR=-.72,mode=st.mode;
   const startL=mode===1?restL+.12:restL+1.95,startR=mode===2?restR+.10:restR-1.30;
   const arc=(px,py,startA,curA,warm)=>{
    if(curA<=startA+.03)return;
    ctx.save();ctx.translate(px,py);ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    ctx.globalAlpha=.28*vis;ctx.strokeStyle=warm?'#ff9d3c':'#5fc8ff';ctx.lineWidth=12;ctx.beginPath();ctx.arc(0,0,32,startA,curA);ctx.stroke();
    ctx.globalAlpha=.62*vis;ctx.strokeStyle=warm?'#ffd47c':'#c8f1ff';ctx.lineWidth=5.5;ctx.beginPath();ctx.arc(0,0,32,startA,curA);ctx.stroke();
    ctx.globalAlpha=.92*vis;ctx.strokeStyle=warm?'#fff7dc':'#ffffff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,32,startA,curA);ctx.stroke();
    ctx.globalAlpha=.72*vis;ctx.save();ctx.rotate(curA);ctx.fillStyle=warm?'#ffe08a':'#e6fbff';crescentPath(31);ctx.fill();ctx.fillStyle='#ffffff';ctx.globalAlpha=.85*vis;crescentPath(19);ctx.fill();ctx.restore();
    ctx.restore();
   };
   arc(-w*.28,-h*.52,startL,st.aL,false);
   arc(w*.16,-h*.52,startR,st.aR,true);
   // crescent ghosts kept on the blade tips
   for(const [ang,warm,px] of [[st.aL,false,-w*.28],[st.aR,true,w*.16]]){ctx.save();ctx.translate(px,-h*.52);ctx.rotate(ang);ctx.fillStyle=warm?'#ffcf6e':'#c8f1ff';ctx.globalAlpha=.42*vis;crescentPath(23);ctx.fill();ctx.fillStyle=warm?'#fff3c4':'#ffffff';ctx.globalAlpha=.62*vis;crescentPath(14);ctx.fill();ctx.restore()}
  }
  ctx.restore();
  if(time<6.8)label('루돌프',r.x,r.y+13,9,'#ffe5b0');
  return;
 }
 ctx.save();ctx.translate(r.x,r.y);
 ellipse(0,2,18-bob*.7,6.2,'#172d3566');
 ctx.scale(r.dir,1);
 // Bipedal hind legs: alternating raised steps with hooves and snow-dust ticks.
 ctx.save();ctx.translate(0,-bob*.35);
 line(-3,-17,-5-stride*4.5,-8.5-liftR*.6,'#8f5c3e',5.4);line(-5-stride*4.5,-8.5-liftR*.6,-4-stride*6.5,-1.2-liftR,'#8f5c3e',4.7);
 poly([[-7.6-stride*6.5,-2.2-liftR],[-1.2-stride*6.5,-2.2-liftR],[-2.2-stride*6.5,1.4-liftR],[-6.4-stride*6.5,1.4-liftR]],'#3f312c');
 line(4,-17,4+stride*4.5,-8.5-liftL*.6,'#b37b52',5.6);line(4+stride*4.5,-8.5-liftL*.6,4+stride*6.5,-1.2-liftL,'#b37b52',4.9);
 poly([[2+stride*6.5,-2.2-liftL],[8.4+stride*6.5,-2.2-liftL],[7.4+stride*6.5,1.4-liftL],[3.2+stride*6.5,1.4-liftL]],'#3f312c');
 ctx.restore();
 // Upper body: lean + lunge through the three-stage swing.
 ctx.save();ctx.translate(st.lunge*.55,-bob);ctx.rotate(st.lean);
 poly([[-10,-23],[-18,-26+Math.sin(time*8)*2],[-13,-17]],'#c9a071','#6f4c38',.8);
 ellipse(-2,-27,11.5,13.5,'#a56f4c');ellipse(4.5,-27,6.2,11,'#cfa377');
 line(-11,-20,9,-22,'#5a3d2e',3);ellipse(5,-21.4,2.3,2.3,'#f0c96c');
 poly([[-7,-37],[9,-36],[7,-31],[-6,-33]],'#c8453f','#7e3235',1.2);
 const wave=Math.sin(time*11)*3.2*(moving?1:.55);
 poly([[-5,-36],[-19-wave,-40+wave*.4],[-24-wave*.6,-34+wave*.3],[-9,-32]],'#d9574f','#883437',1);
 poly([[-6,-33],[-16-wave*.5,-30+wave*.3],[-18-wave*.4,-25],[-8,-29]],'#b53c3a','#7e3235',.9);
 poly([[-2,-36],[0,-45],[8,-44],[8,-35]],'#a56f4c');
 ellipse(5,-48,9.8,8.8,'#b07a52');ellipse(13,-45.5,6.6,5.2,'#d9b083');
 poly([[-2,-52],[-7,-57],[0,-56.5],[2,-51]],'#a56f4c','#6f4c38',.9);poly([[-1,-53],[-4,-55.5],[0,-55]],'#e4a394');
 line(1,-55,0,-63,'#6b4a35',2.4);line(0,-60,-5,-64,'#6b4a35',2);line(0,-61,4,-66,'#9a7250',2);line(1.6,-57,6.6,-62,'#6b4a35',1.8);
 line(8,-55,10,-63,'#6b4a35',2.4);line(9.5,-60,14,-64,'#6b4a35',2);line(9.7,-61,6.2,-66,'#9a7250',1.8);line(8.4,-57.5,3.4,-62,'#6b4a35',1.8);
 ellipse(10.5,-50,2.1,2.1,'#241c22');ellipse(11.1,-50.6,.7,.7,'#ffffff');
 ctx.globalAlpha=.32;ellipse(19.2,-45.6,6.5,5.5,'#ff5a55');ctx.globalAlpha=1;ellipse(19.2,-45.6,3.9,3.5,'#ff4547');ellipse(18.3,-46.5,1.2,1,'#ffc0bd');
 const ghost=r.swing>0&&(st.phase==='slash'||(st.phase==='recover'&&p<.8))?1:0;
 drawRudolphArm(1,-31,st.aL,false,ghost);
 drawRudolphArm(13,-31,st.aR,true,ghost);
 if(r.swing>0&&p>.3&&p<.74){const tipA=st.mode===2?st.aL:st.aR,tx=13+Math.cos(tipA)*26,ty=-31+Math.sin(tipA)*26;ctx.globalAlpha=(1-Math.abs(p-.5)/.24)*.95;label('✦',tx,ty,11,'#fff1c2');ctx.globalAlpha=.7;line(tx,ty,tx-Math.cos(tipA)*10,ty-Math.sin(tipA)*10,'#fff6dc',2);ctx.globalAlpha=1}
 ctx.restore();
 ctx.restore();
 if(time<6.8)label('루돌프',r.x,r.y+13,9,'#ffe5b0');
}
function spawnSwordWave(r,target,hand,angleOffset=0,size=1){
 const st=rudolphSwingState(r),angle=hand==='L'?st.aL:st.aR,pivot=hand==='L'?{x:1,y:-31}:{x:13,y:-31};
 const tip={x:r.x+r.dir*(pivot.x+Math.cos(angle)*25),y:r.y+pivot.y+Math.sin(angle)*25};
 const tx=target.x,ty=target.y-targetHeight(target)*.6-6;
 const base=Math.atan2(ty-tip.y,tx-tip.x)+angleOffset,vx=Math.cos(base),vy=Math.sin(base);
 r.beams.push({x:tip.x,y:tip.y,vx,vy,angle:base,age:0,life:.58,traveled:0,maxDist:225,speed:540,spin:(r.combo%2?1:-1)*(hand==='L'?-1:1),roll:0,size:size*heroFxScale('rudolph'),hand,dmg:Math.max(1,Math.round((46+wave*12)/2*heroLvMult('rudolph'))),hits:[]});
}
function advanceRudolph(dt){
 const r=rudolphEvent;r.time+=dt;r.cooldown=Math.max(0,r.cooldown-dt);if(r.whirl>0)r.whirl=Math.max(0,r.whirl-dt);
 if(r.flurry&&r.flurry.length){const due=r.flurry.filter(s=>!s.done&&r.time>=s.at);for(const s of due){s.done=true;emitRudolphFlurryStep(r,s)}r.flurry=r.flurry.filter(s=>!s.done)}
 if(!r.landed){r.jump=(r.jump||0)+dt;const q=Math.min(1,r.jump/RUDOLPH_JUMP_DUR),e=q*q*(3-2*q);r.x=r.jumpX0+(r.jumpX1-r.jumpX0)*e;r.y=r.jumpY0+(r.jumpY1-r.jumpY0)*q-Math.sin(q*Math.PI)*RUDOLPH_JUMP_ARC;r.walking=false;r.target=null;if(q>=1){r.landed=true;r.jump=RUDOLPH_JUMP_DUR;r.x=r.jumpX1;r.y=r.jumpY1;fx.push({kind:'rudolphLand',x:r.x,y:r.y+2,t:.6,max:.6});fx.push({kind:'ring',x:r.x,y:r.y+2,t:.5,max:.5,color:'#ffe2a8'});fx.push({kind:'flash',x:r.x,y:r.y-10,t:.3,max:.3,r:58,color:'#fff1c4'});for(let i=0;i<8;i++){const a=i*2.39996,life=.4+(i%3)*.08;fx.push({kind:'stepDust',x:r.x+Math.cos(a)*18,y:r.y+2+Math.sin(a)*8,t:life,max:life,seed:i,dir:i%2?1:-1})}shakeScreen(2.6,.24);sfx('blast',.2);say('루돌프 착지! 쌍검 돌격!',1.6,true)}if(r.time>=6.9&&r.beams.length===0&&!(r.flurry&&r.flurry.length)){rudolphEvent=null;onHeroExit()}return}
 const target=enemies.filter(e=>e.alive).sort((a,b)=>Math.hypot(a.x-r.x,a.y-r.y)-Math.hypot(b.x-r.x,b.y-r.y))[0];
 r.walking=false;r.target=target||null;
 let dist=Infinity,dx=0,dy=0;
 if(target){dx=target.x-r.x;dy=target.y-r.y;dist=Math.hypot(dx,dy);if(r.swing<=0){if(dx<-0.5)r.dir=-1;else if(dx>0.5)r.dir=1}}
 if(r.swing>0){
  const p=1-r.swing/r.swingMax,mode=r.combo%3,tgt=target||null;
  if(r.launched<1&&p>=.44&&tgt){r.launched=1;if(mode===0){spawnSwordWave(r,tgt,'R',.17,1);spawnSwordWave(r,tgt,'L',-.17,1);r.launched=2}else spawnSwordWave(r,tgt,mode===1?'R':'L',0,1)}
  if(r.launched===1&&mode!==0&&p>=.64&&tgt){r.launched=2;spawnSwordWave(r,tgt,mode===1?'L':'R',mode===1?-.13:.13,.86)}
  r.swing=Math.max(0,r.swing-dt);
 }
 if(r.time<6.6&&target){
  if(r.swing<=0&&dist>58){const move=Math.min(dist-54,dt*155);r.x+=dx/dist*move;r.y+=dy/dist*move;r.walking=true;r.walk=(r.walk||0)+move;r.step+=dt*15.5;
   const mark=Math.floor(r.step/Math.PI);if(mark!==r.stepMark){r.stepMark=mark;fx.push({kind:'stepDust',x:r.x-r.dir*6,y:r.y+2,t:.42,max:.42,seed:mark,dir:r.dir})}
  }else if(r.swing<=0&&r.cooldown===0&&dist<=58){
   r.cooldown=.43;r.swing=r.swingMax;r.launched=0;r.combo=(r.combo||0)+1;fxSound('arrow',.2);
   fx.push({kind:'stepDust',x:r.x-r.dir*10,y:r.y+2,t:.46,max:.46,seed:r.combo,dir:-r.dir});fx.push({kind:'stepDust',x:r.x-r.dir*4,y:r.y-2,t:.4,max:.4,seed:r.combo+1,dir:-r.dir});
  }
 }
 for(const w of r.beams){
  w.age+=dt;const step=w.speed*dt;w.x+=w.vx*step;w.y+=w.vy*step;w.traveled+=step;w.roll+=w.spin*dt*6.2;
  for(const e of enemies){
   if(!e.alive||w.hits.includes(e))continue;const ey=e.y-targetHeight(e)*.6;
   if(Math.hypot(e.x-w.x,ey-w.y)<24){
    w.hits.push(e);e.hit=Math.max(e.hit||0,.14);recoilEnemy(e,w.x,w.y,8.5);heroDamage(e,w.dmg,'rudolph');shakeScreen(1.9,.14);fxSound('blast',.17);r.hits=(r.hits||0)+1;
    fx.push({kind:'slashHit',x:e.x,y:e.y-14,angle:w.angle,rot:(((r.combo||0)%3)-1)*.24+(w.spin>=0?.16:-.16),size:Math.round((110+(((r.combo||0)*7+(w.hits.length-1)*9)%26))*heroFxScale('rudolph')),seed:(r.combo||0)*1.7+w.hits.length,t:.34,max:.34,dir:w.spin>=0?1:-1,color:'#fff2c8'});
    fx.push({kind:'clash',x:e.x,y:e.y-15,t:.3,max:.3,dir:r.dir});
    fx.push({kind:'ring',x:e.x,y:e.y,t:.42,max:.42,color:'#ffe0a0'});
    if(r.hits%4===0)triggerRudolphSignature(r,e);
   }
  }
 }
 r.beams=r.beams.filter(w=>w.age<w.life&&w.traveled<w.maxDist);
 if(r.time>=6.9&&r.beams.length===0&&!(r.flurry&&r.flurry.length)){rudolphEvent=null;onHeroExit()}
}
// ── v28/v31: cartoon-grade Rudolph dual-dagger VFX — slash.png screen-blended X-slash, plus the signature
// '쌍단검 난무!' flurry every 4th hit (r.hits % 4 === 0): up to 3 nearest enemies around the current target are
// dash-slashed in sequence with 3 afterimage layers and a 1.35× extra-large slash burst at each position,
// a gold/cyan-white shockwave ring with AoE bonus damage (base × 1.6) at the cast point, floating text, HUD callout.
const RUDOLPH_SLASH_W=120,RUDOLPH_FLURRY_SLASH_W=Math.round(RUDOLPH_SLASH_W*1.8),RUDOLPH_FLURRY_R=96;
function rudolphWaveDamage(){return Math.max(1,Math.round((46+wave*12)/2*heroLvMult('rudolph')))}
function triggerRudolphFlurry(r,center){
 if(!r)return;
 r.flurryCount=(r.flurryCount||0)+1;
 const cx=center?center.x:r.x,cy=center?center.y:r.y;
 const targets=enemies.filter(e=>e.alive).sort((a,b)=>Math.hypot(a.x-cx,a.y-cy)-Math.hypot(b.x-cx,b.y-cy)).slice(0,3);
 const base=rudolphWaveDamage(),extra=Math.max(1,Math.round(base*1.6)),rfs=heroFxScale('rudolph');
 fx.push({kind:'flurryRing',x:r.x,y:r.y+2,t:.55,max:.55,rx:Math.round(132*rfs),ry:Math.round(82*rfs)});
 fx.push({kind:'flurryRing',x:r.x,y:r.y+2,t:.64,max:.64,rx:Math.round(100*rfs),ry:Math.round(62*rfs),cyan:true});
 fx.push({kind:'flash',x:r.x,y:r.y-20,t:.3,max:.3,r:Math.round(78*rfs),color:'#ffe9a8'});
 fx.push({kind:'flash',x:r.x,y:r.y-20,t:.22,max:.22,r:Math.round(92*rfs),color:'#eef6ff'});
 fx.push({kind:'ring',x:r.x,y:r.y+2,t:.62,max:.62,color:'#f2f8ff'});
 pushSkillText({kind:'flurryText',style:'flurry',size:SKILL_TEXT_SIZE,x:r.x,y:r.y,t:1.05,text:'쌍단검 난무!'});
 shakeScreen(2.2,.22);fxSound('reward',.24);
 say('루돌프 · 쌍단검 난무!',1.5,true);
 for(const e of enemies){
  if(!e.alive)continue;
  if(targets.includes(e)||Math.hypot(e.x-r.x,e.y-r.y)<=RUDOLPH_FLURRY_R){
   heroDamage(e,extra,'rudolph');e.hit=Math.max(e.hit||0,.16);recoilEnemy(e,r.x,r.y,7);
   fx.push({kind:'ring',x:e.x,y:e.y,t:.44,max:.44,color:'#ffe0a0'});
  }
 }
 r.flurry=r.flurry||[];
 targets.forEach((e,i)=>{r.flurry.push({at:r.time+.04+i*.085,done:false,x:e.x,y:e.y,dir:e.x<r.x?-1:1,rot:(i%2?1:-1)*.34+i*.12,i,extra})});
}
// ── v29/v31: Rudolph's three rotating signature skills every 4th hit — idx = floor(hits/4 - 1) % 3
// 0 (4,16,…) 쌍단검 난무! · 1 (8,20,…) 붉은 코 돌진! · 2 (12,24,…) 회오리 참격! ──
const RUDOLPH_SKILL_NAMES=['쌍단검 난무!','붉은 코 돌진!','회오리 참격!'];
const RUDOLPH_RUSH_MULT=2.0,RUDOLPH_RUSH_MAX=5,RUDOLPH_RUSH_LEN=300,RUDOLPH_RUSH_STUN=1.0,RUDOLPH_RUSH_W=44;
const RUDOLPH_WHIRL_MULT=1.8,RUDOLPH_WHIRL_R=180,RUDOLPH_WHIRL_KNOCK=34,RUDOLPH_WHIRL_SPIN=.55,RUDOLPH_WHIRL_SLASH_W=200;
function rudolphSkillIndex(hits){return Math.floor((hits||0)/4-1)%3}
function triggerRudolphSignature(r,center){
 if(!r)return;const idx=rudolphSkillIndex(r.hits);r.skillIdx=idx;
 if(idx===1)triggerRudolphRush(r,center);else if(idx===2)triggerRudolphWhirl(r,center);else triggerRudolphFlurry(r,center);
}
function triggerRudolphRush(r,center){
 if(!r)return;const cx=r.x,cy=r.y;
 const tgt=(center&&center.alive)?center:enemies.filter(e=>e.alive).sort((a,b)=>Math.hypot(a.x-cx,a.y-cy)-Math.hypot(b.x-cx,b.y-cy))[0];
 let dx,dy;if(tgt){dx=tgt.x-cx;dy=tgt.y-cy}else{dx=r.dir||1;dy=0}
 const dlen=Math.hypot(dx,dy)||1;dx/=dlen;dy/=dlen;
 let ex=Math.max(6,Math.min(W-6,cx+dx*RUDOLPH_RUSH_LEN)),ey=Math.max(24,Math.min(H-8,cy+dy*RUDOLPH_RUSH_LEN));
 const vx=ex-cx,vy=ey-cy,vlen=Math.hypot(vx,vy)||1,ux=vx/vlen,uy=vy/vlen;
 const along=[];
 for(const e of enemies){if(!e.alive)continue;const px=e.x-cx,py=e.y-cy,t=px*ux+py*uy;if(t<-8||t>vlen+24)continue;const perp=Math.abs(px*uy-py*ux);if(perp>RUDOLPH_RUSH_W)continue;along.push({e,t})}
 along.sort((a,b)=>a.t-b.t);const targets=along.slice(0,RUDOLPH_RUSH_MAX).map(o=>o.e);
 const crit=Math.max(1,Math.round(rudolphWaveDamage()*RUDOLPH_RUSH_MULT));
 const noseX=cx+(r.dir||1)*15,noseY=cy-25;
 fx.push({kind:'flash',x:noseX,y:noseY,t:.46,max:.46,r:Math.round(72*heroFxScale('rudolph')),color:'#ff3b3b'});
 fx.push({kind:'flash',x:noseX,y:noseY,t:.34,max:.34,r:Math.round(34*heroFxScale('rudolph')),color:'#ffd0c0'});
 fx.push({kind:'ring',x:noseX,y:noseY,t:.55,max:.55,color:'#ff5a4a'});
 fx.push({kind:'ring',x:noseX,y:noseY,t:.42,max:.42,color:'#ffd0c0'});
 // v34: thick crimson comet rush beam (comet head + ember streaks) + star spark explosion on every pierced enemy
 fx.push({kind:'crimsonTrail',x:cx,y:cy-20,x1:ex,y1:ey-20,angle:Math.atan2(vy,vx),t:.62,max:.62});
 fx.push({kind:'flash',x:ex,y:ey-20,t:.36,max:.36,r:76,color:'#ff4a3a'});
 fx.push({kind:'flash',x:ex,y:ey-20,t:.24,max:.24,r:38,color:'#fff0e6'});
 fx.push({kind:'ring',x:ex,y:ey-20,t:.56,max:.56,color:'#ffd24d'});
 for(let i=0;i<18+(heroLv.rudolph-1)*4;i++){const t=i/(17+(heroLv.rudolph-1)*4),px=cx+vx*t,py=cy+vy*t-16,life=.42+(i%3)*.1;fx.push({kind:'santaSpark',x:px,y:py,ang:i*1.7,dist:(16+(i%4)*10)*heroFxScale('rudolph'),t:life,max:life,sym:i%3===0?'★':i%2?'✦':'✧',color:i%2?'#ffd24d':'#ffb15a'})}
 pushSkillText({kind:'skillText',style:'rush',size:SKILL_TEXT_SIZE,x:cx,y:cy,t:1.05,text:'붉은 코 돌진!'});
 shakeScreen(1.8,.18);fxSound('blast',.26);say('루돌프 · 붉은 코 돌진!',1.5,true);
 for(const e of targets){e.hit=Math.max(e.hit||0,.16);recoilEnemy(e,cx,cy,7);e.stunTimer=RUDOLPH_RUSH_STUN;heroDamage(e,crit,'rudolph');
  fx.push({kind:'ring',x:e.x,y:e.y,t:.46,max:.46,color:'#ff5a4a'});fx.push({kind:'ring',x:e.x,y:e.y,t:.54,max:.54,color:'#ffd24d'});
  fx.push({kind:'flash',x:e.x,y:e.y-12,t:.28,max:.28,r:62,color:'#ff3b3b'});fx.push({kind:'flash',x:e.x,y:e.y-12,t:.22,max:.22,r:36,color:'#fff3e6'});
  for(let k=0;k<12;k++){const life=.38+(k%3)*.09;fx.push({kind:'santaSpark',x:e.x,y:e.y-10,ang:k*.5236+.4,dist:24+(k%4)*12,t:life,max:life,sym:k%3===0?'★':k%2?'✦':'✧',color:k%3===0?'#fff0c8':k%2?'#ffd24d':'#ff8a7a'})}}
}
function triggerRudolphWhirl(r,center){
 if(!r)return;const cx=r.x,cy=r.y,R=RUDOLPH_WHIRL_R;
 r.whirl=RUDOLPH_WHIRL_SPIN;
 // v34: 180px super-sized 3-layer vortex ring + 3 consecutive slash.png rotational bursts
 const d=r.dir||1;
 fx.push({kind:'whirlSlash',x:cx,y:cy-14,t:.42,max:.42,rot:d*.35,size:Math.round(RUDOLPH_WHIRL_SLASH_W*heroFxScale('rudolph')),dir:d});
 fx.push({kind:'whirlSlash',x:cx+Math.cos(2.1)*46,y:cy-14+Math.sin(2.1)*30,t:.5,max:.5,rot:-d*.55,size:Math.round(RUDOLPH_WHIRL_SLASH_W*heroFxScale('rudolph')*.88),dir:-d,single:true});
 fx.push({kind:'whirlSlash',x:cx+Math.cos(4.2)*46,y:cy-14+Math.sin(4.2)*30,t:.58,max:.58,rot:d*.82,size:Math.round(RUDOLPH_WHIRL_SLASH_W*heroFxScale('rudolph')*.78),dir:d,single:true});
 for(const [i,col,spin] of [[0,'#ffe08a',1],[1,'#bff4ff',-1],[2,'#ff6a5a',1]])fx.push({kind:'whirlRing',x:cx,y:cy+2,r:R,color:col,spin,phase:i*2.1,t:.56+i*.05,max:.56+i*.05});
 fx.push({kind:'flash',x:cx,y:cy-18,t:.28,max:.28,r:Math.round(R*.42*heroFxScale('rudolph')),color:'#fff3c4'});
 fx.push({kind:'flash',x:cx,y:cy-18,t:.2,max:.2,r:Math.round(R*.22*heroFxScale('rudolph')),color:'#ffffff'});
 for(let k=0;k<26+(heroLv.rudolph-1)*4;k++){const a=k*.2416+((r.combo||0)*.13),life=.44+(k%3)*.1;fx.push({kind:'santaSpark',x:cx+Math.cos(a)*R*.86,y:cy+Math.sin(a)*R*.6-10,ang:a,dist:16+(k%4)*11,t:life,max:life,sym:k%3===0?'★':k%2?'✦':'✧',color:['#ffe08a','#bff4ff','#ff8a7a'][k%3]})}
 pushSkillText({kind:'skillText',style:'whirl',size:SKILL_TEXT_SIZE,x:cx,y:cy,t:1.05,text:'회오리 참격!'});
 shakeScreen(2.0,.2);fxSound('reward',.26);say('루돌프 · 회오리 참격!',1.5,true);
 const aoe=Math.max(1,Math.round(rudolphWaveDamage()*RUDOLPH_WHIRL_MULT));
 for(const e of enemies){if(!e.alive)continue;if(Math.hypot(e.x-cx,e.y-cy)>R)continue;e.hit=Math.max(e.hit||0,.16);recoilEnemy(e,cx,cy,9);heroDamage(e,aoe,'rudolph');knockbackEnemy(e,RUDOLPH_WHIRL_KNOCK);fx.push({kind:'ring',x:e.x,y:e.y,t:.44,max:.44,color:'#ffe08a'});fx.push({kind:'ring',x:e.x,y:e.y,t:.36,max:.36,color:'#bff4ff'})}
}
function knockbackEnemy(e,dist){
 const rp=e.path||path;let left=Math.max(0,dist||0);
 while(left>0){if(e.progress>=left){e.progress-=left;left=0;break}left-=e.progress;e.progress=0;if(e.segment>0){e.segment--;const a=rp[e.segment],b=rp[e.segment+1];e.progress=Math.hypot(b.x-a.x,b.y-a.y)}else break}
 const a=rp[e.segment],b=rp[e.segment+1]||a,d=Math.hypot(b.x-a.x,b.y-a.y)||1,k=Math.max(0,Math.min(1,e.progress/d));
 e.x=a.x+(b.x-a.x)*k;e.y=a.y+(b.y-a.y)*k;
 if(b.x-a.x<-0.5)e.face=-1;else if(b.x-a.x>0.5)e.face=1;
}
function emitRudolphFlurryStep(r,s){
 // v34: 1.8x slash.png + platinum impact flash + 4-layer afterimage + bigger spark burst
 const dir=s.dir||1;
 fx.push({kind:'flurrySlash',x:s.x,y:s.y-16,t:.36,max:.36,rot:s.rot||0,size:Math.round(RUDOLPH_FLURRY_SLASH_W*heroFxScale('rudolph')),dir});
 fx.push({kind:'flurryAfter',x:s.x,y:s.y,dir,t:.32,max:.32});
 fx.push({kind:'flash',x:s.x,y:s.y-16,t:.2,max:.2,r:34,color:'#ffe9a8'});
 fx.push({kind:'flash',x:s.x,y:s.y-16,t:.18,max:.18,r:44,color:'#f4fbff'});
 fx.push({kind:'ring',x:s.x,y:s.y-12,t:.36,max:.36,color:'#f2f8ff'});
 for(let k=0;k<10+(heroLv.rudolph-1)*3;k++){const an=k*.6283+(s.i||0)*.4,life=.36+(k%3)*.08;fx.push({kind:'burstSpark',x:s.x,y:s.y-10,ang:an,dist:(34+(k%4)*13)*heroFxScale('rudolph'),t:life,max:life})}
 shakeScreen(2.0,.13);fxSound('blast',.15);
}
function drawFlurryRing(f,a){
 const e=1-Math.pow(1-a,2),rx=10+e*(f.rx||96),ry=6+e*(f.ry||58);ctx.save();
 ctx.strokeStyle=f.cyan?'#c9f4ff':'#ffe3a0';ctx.lineWidth=5.5*(1-a)+1;ctx.globalAlpha=(1-a)*.95;ctx.beginPath();ctx.ellipse(f.x,f.y,rx,ry,0,0,Math.PI*2);ctx.stroke();
 ctx.strokeStyle=f.cyan?'#ffffff':'#fff7dd';ctx.lineWidth=1.8;ctx.globalAlpha=(1-a)*.85;ctx.beginPath();ctx.ellipse(f.x,f.y,rx*.84,ry*.84,0,0,Math.PI*2);ctx.stroke();ctx.restore();
}
function drawFlurrySlash(f,a){
 const q=a,W=f.size||RUDOLPH_FLURRY_SLASH_W;
 if(spriteReady('slash')){
  const img=SPRITES.slash,H=W*img.naturalHeight/img.naturalWidth,sc=q<.2?.5+.95*(q/.2):q<.42?1.45-.45*((q-.2)/.22):1;
  ctx.save();ctx.translate(f.x,f.y);ctx.rotate(fxViewAngle(f.rot||0));ctx.scale(sc,sc);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=Math.max(0,1-a);ctx.drawImage(img,-W/2,-H/2,W,H);ctx.restore();
 }else{
  ctx.save();ctx.translate(f.x,f.y);ctx.rotate(fxViewAngle(f.rot||0));ctx.globalCompositeOperation='screen';ctx.globalAlpha=(1-a)*.95;ctx.lineCap='round';
  for(const [rot,col,w,col2] of [[.55,'#ffcf6e',7,'#fff3c4'],[-.55,'#c8f1ff',6,'#ffffff']]){ctx.save();ctx.rotate(rot*(f.dir||1));ctx.strokeStyle=col;ctx.lineWidth=w*(1-a)+1.4;ctx.beginPath();ctx.moveTo(-30,-3);ctx.lineTo(30,1);ctx.stroke();ctx.strokeStyle=col2;ctx.lineWidth=w*.4*(1-a)+.8;ctx.beginPath();ctx.moveTo(-20,0);ctx.lineTo(24,0);ctx.stroke();ctx.restore()}
  ctx.restore();
 }
 // bright gold / cyan-white spark burst
 ctx.save();ctx.translate(f.x,f.y);ctx.globalCompositeOperation='lighter';
 for(let i=0;i<14;i++){const an=i*.4488+(f.rot||0),d=12+(i%4)*10,al=(1-a)*.95;ctx.globalAlpha=al;ctx.strokeStyle=i%2?'#ffe28e':'#d4f8ff';ctx.lineWidth=2.4*(1-a)+.6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(Math.cos(an)*d,Math.sin(an)*d*.8);ctx.lineTo(Math.cos(an)*(d+14+q*16),Math.sin(an)*(d+14+q*16)*.8);ctx.stroke()}
 ctx.restore();
}
function drawFlurryAfter(f,a){
 const q=a,dir=f.dir||1;ctx.save();
 if(spriteReady('rudolph')){
  const img=SPRITES.rudolph,h=RUDOLPH_SPRITE_H,w=h*img.naturalWidth/img.naturalHeight;
  // v34: 4-layer afterimage trail
  for(let k=1;k<=4;k++){const off=16*k+36*q;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-a)*(.34-k*.06);ctx.translate(f.x-dir*off,f.y);ctx.scale(dir,1);ctx.drawImage(img,-w/2,-h,w,h);ctx.restore()}
 }else{
  for(let k=1;k<=4;k++){const px=f.x-dir*(16*k+30*q);ctx.save();ctx.globalAlpha=(1-a)*(.42-k*.08);ctx.fillStyle=k%2?'#ffd47c':'#bfefff';ctx.beginPath();ctx.ellipse(px,f.y-26,7,24,dir*.18,0,Math.PI*2);ctx.fill();ctx.restore()}
 }
 ctx.restore();
}
// ── v35: the on-map skill/combo text pill is fully removed — 쌍단검 난무!/붉은 코 돌진!/회오리 참격!/빙결 분쇄!/열충격!/HERO COMBO!,
// play as pure VFX so nothing covers the slash/explosion. The names stay on the #notice status line (say(...,true)); constants kept for call sites/tests ──
const SKILL_TEXT_OFFSET=65,SKILL_TEXT_SIZE=14;
const SKILL_TEXT_STYLES={flurry:{color:'#ffe58a',border:'#ffb347'},rush:{color:'#ffe2da',border:'#ff5a4a'},whirl:{color:'#fff7c2',border:'#7fe0ff'},shatter:{color:'#7eeeff',border:'#7fe0ff'},heat:{color:'#ffb15a',border:'#ffb15a'},hero:{color:'#ffe58a',border:'#ffd45e'}};
function drawSkillText(f,a){return} // v35: never draws on the canvas — VFX stays 100% unobstructed
function drawFlurryText(f,a){return drawSkillText(f,a)}
function drawCrimsonTrail(f,a){
 // v34: thick crimson comet rush beam — layered glow + white-hot core + comet head burst + streaking embers
 const q=1-Math.pow(1-a,2),x1=f.x+(f.x1-f.x)*q,y1=f.y+(f.y1-f.y)*q,ang=Math.atan2(f.y1-f.y,f.x1-f.x),w=1-a*.55;
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
 for(const [lw,col,al] of [[52,'#ff1f33',.26],[36,'#ff2f3f',.42],[20,'#ff5a4a',.62],[9,'#ffd9cf',.88]]){ctx.globalAlpha=(1-a)*al;ctx.strokeStyle=col;ctx.lineWidth=lw*w+1;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(x1,y1);ctx.stroke()}
 ctx.globalAlpha=1-a;ctx.strokeStyle='#fff6f0';ctx.lineWidth=4.2*w+.8;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(x1,y1);ctx.stroke();
 // comet head burst
 ctx.globalAlpha=(1-a)*.95;ellipse(x1,y1,26*w,20*w,'#ff3b3b');ctx.globalAlpha=(1-a)*.9;ellipse(x1,y1,13*w,11*w,'#ffe6d8');
 for(let i=0;i<10;i++){const d=((i%3)+1)*18*w,px=x1-Math.cos(ang)*d+Math.cos(ang+1.57)*((i%5)-2)*7*w,py=y1-Math.sin(ang)*d+Math.sin(ang+1.57)*((i%5)-2)*7*w;ctx.globalAlpha=(1-a)*.75;line(px,py,px-Math.cos(ang)*22*w,py-Math.sin(ang)*22*w,i%2?'#ffd24d':'#ff8a5a',2.4*w)}
 ctx.restore();
}
function drawWhirlRing(f,a){
 const e=1-Math.pow(1-a,2),rad=(f.r||120)*(.22+e*.78),ry=rad*.62,col=f.color||'#ffe08a',spin=(f.spin||1)*(a*8+(f.phase||0));
 ctx.save();ctx.translate(f.x,f.y);ctx.globalCompositeOperation='lighter';
 ctx.strokeStyle=col;ctx.lineWidth=8*(1-a)+1.4;ctx.globalAlpha=(1-a)*.92;
 for(let k=0;k<4;k++){const a0=spin+k*Math.PI/2;ctx.beginPath();ctx.ellipse(0,0,rad,ry,0,a0,a0+Math.PI*.62);ctx.stroke()}
 ctx.strokeStyle='#ffffff';ctx.lineWidth=1.6;ctx.globalAlpha=(1-a)*.65;ctx.beginPath();ctx.ellipse(0,0,rad*.9,ry*.9,0,0,Math.PI*2);ctx.stroke();
 ctx.globalAlpha=(1-a)*.85;ctx.lineWidth=2.6*(1-a)+.8;ctx.strokeStyle=col;
 for(let k=0;k<10;k++){const an=spin*1.3+k*.6283,rr=rad*(.55+.45*((k%3)/2)),px=Math.cos(an)*rr,py=Math.sin(an)*rr*.62;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+Math.cos(an+.9)*16,py+Math.sin(an+.9)*11);ctx.stroke()}
 ctx.restore();
}
function drawWhirlSlash(f,a){
 const q=a,W=f.size||RUDOLPH_WHIRL_SLASH_W,cols=['#ffe08a','#bff4ff','#ff8a7a'];
 if(spriteReady('slash')){const img=SPRITES.slash,H=W*img.naturalHeight/img.naturalWidth,sc=q<.2?.5+.95*(q/.2):q<.42?1.45-.45*((q-.2)/.22):1;
  const rots=f.single?[f.rot||0]:[f.rot||0,(f.rot||0)+Math.PI/2]; // v34: first burst crossed, 2nd/3rd single (scattered, no white blow-out)
  for(const rot of rots){ctx.save();ctx.translate(f.x,f.y);ctx.rotate(fxViewAngle(rot));ctx.scale(sc,sc);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=Math.max(0,1-a);ctx.drawImage(img,-W/2,-H/2,W,H);ctx.restore()}
 }else{
  ctx.save();ctx.translate(f.x,f.y);ctx.globalCompositeOperation='screen';ctx.globalAlpha=(1-a)*.95;ctx.lineCap='round';
  for(const [rot,col,w] of [[f.rot||0,'#ffe08a',7],[(f.rot||0)+Math.PI/2,'#bff4ff',6],[(f.rot||0)+Math.PI/4,'#ff8a7a',5]]){ctx.save();ctx.rotate(fxViewAngle(rot));ctx.strokeStyle=col;ctx.lineWidth=w*(1-a)+1.4;ctx.beginPath();ctx.moveTo(-W*.42,0);ctx.lineTo(W*.42,0);ctx.stroke();ctx.restore()}
  ctx.restore();
 }
 ctx.save();ctx.translate(f.x,f.y);ctx.globalCompositeOperation='lighter';
 for(let i=0;i<16;i++){const an=i*.3927+(f.rot||0),d=14+(i%4)*12;ctx.globalAlpha=(1-a)*.95;ctx.strokeStyle=cols[i%3];ctx.lineWidth=2.4*(1-a)+.6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(Math.cos(an)*d,Math.sin(an)*d*.8);ctx.lineTo(Math.cos(an)*(d+15+q*18),Math.sin(an)*(d+15+q*18)*.8);ctx.stroke()}
 ctx.restore();
}
function drawHealRing(f,a){const e=1-Math.pow(1-a,2),R=f.r||46;ctx.save();ctx.strokeStyle='#8ef0a8';ctx.lineWidth=3.2*(1-a)+.8;ctx.globalAlpha=(1-a)*.95;ctx.beginPath();ctx.ellipse(f.x,f.y,18+e*R,10+e*R*.54,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#ffe290';ctx.lineWidth=2;ctx.globalAlpha=(1-a)*.7;ctx.beginPath();ctx.ellipse(f.x,f.y,10+e*R*.74,6+e*R*.39,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=(1-a)*.28;ctx.fillStyle='#9df5b4';ctx.beginPath();ctx.ellipse(f.x,f.y-10,30*(.5+e*.5),36*(.5+e*.5),0,0,Math.PI*2);ctx.fill();ctx.restore()}
function drawHealSpark(f,a){ctx.save();ctx.globalAlpha=1-a;label(f.sym,f.x,f.y-a*34,f.sym==='✚'?13:11,f.color);ctx.restore()}
function drawBurstWave(f,a){const e=1-Math.pow(1-a,2);ctx.save();ctx.strokeStyle='#ffe3a0';ctx.lineWidth=5*(1-a)+1;ctx.globalAlpha=(1-a)*.95;ctx.beginPath();ctx.ellipse(f.x,f.y,8+e*f.rx,5+e*f.ry,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#fff7dd';ctx.lineWidth=1.6;ctx.globalAlpha=(1-a)*.8;ctx.beginPath();ctx.ellipse(f.x,f.y,8+e*f.rx*.82,5+e*f.ry*.82,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
function drawBurstCrack(f,a){const e=1-Math.pow(1-a,3);ctx.save();ctx.globalAlpha=(1-a)*.9;const pts=[[f.x,f.y]];for(let i=1;i<=4;i++){const d=f.len*e*i/4,side=(i%2?1:-1)*(3+(f.seed%3));pts.push([f.x+Math.cos(f.ang)*d+Math.cos(f.ang+Math.PI/2)*side,f.y+Math.sin(f.ang)*d*.55+Math.sin(f.ang+Math.PI/2)*side*.55])}poly(pts,null,'#3a2a22',3.2*(1-a)+.6);poly(pts,null,'#ffb45e',1.4*(1-a)+.3);ctx.restore()}
function drawBurstSpark(f,a){const d=f.dist*(1-Math.pow(1-a,2)),x=f.x+Math.cos(f.ang)*d,y=f.y+Math.sin(f.ang)*d*.6-a*6;ctx.save();ctx.globalAlpha=1-a;line(x,y,x+Math.cos(f.ang)*8*(1-a),y+Math.sin(f.ang)*5*(1-a),'#ffe08a',2.2*(1-a)+.5);ellipse(x,y,1.8,1.8,'#fff5cf');ctx.restore()}
function drawFreezeWave(f,a){const e=1-Math.pow(1-a,2),rx=8+e*f.rx,ry=5+e*f.ry;ctx.save();ctx.strokeStyle='#b9efff';ctx.lineWidth=4.4*(1-a)+1;ctx.globalAlpha=(1-a)*.95;ctx.beginPath();ctx.ellipse(f.x,f.y,rx,ry,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#e6fbff';ctx.lineWidth=1.4;ctx.globalAlpha=(1-a)*.85;ctx.beginPath();ctx.ellipse(f.x,f.y,rx*.86,ry*.86,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=(1-a)*.95;for(let i=0;i<12;i++){const an=i*Math.PI/6+a*1.2,c=Math.cos(an),sn=Math.sin(an),k=i%3===0?1.07:1;line(f.x+c*rx*.92,f.y+sn*ry*.92,f.x+c*rx*k,f.y+sn*ry*k,'#d6f7ff',i%3===0?2.2:1.4)}line(f.x,f.y,f.x+Math.cos(-1.57+a*6.28)*rx*.6,f.y+Math.sin(-1.57+a*6.28)*ry*.6,'#ffffff',2);line(f.x,f.y,f.x+Math.cos(a*3.14)*rx*.42,f.y+Math.sin(a*3.14)*ry*.42,'#c9f4ff',1.6);ctx.restore()}
function drawFreezeCrystal(f,a){ctx.save();ctx.globalAlpha=1-a;ctx.translate(f.x,f.y-a*22);ctx.rotate(f.rot+a*1.5);const sc=f.size*(1-a*.3);poly([[0,-sc],[sc*.55,0],[0,sc],[-sc*.55,0]],'#c9f4ff','#6fc6e6',1.2);line(0,-sc*.7,0,sc*.7,'#ffffff',.9);line(-sc*.35,0,sc*.35,0,'#ffffff',.9);ctx.restore()}
// v40: 빙결 전체 화면 서리 VFX — 네모 박스 플래시 제거 → 화면 가장자리 서리 결정 비네팅 + 차가운 푸른 틴트 + 흩날리는 눈꽃 파티클
function drawFreezeAmbient(vw,vh){
 const k=Math.min(1,freezeTimer*2.5);if(k<=0)return;ctx.save();
 const rg=radialGrad(vw*.5,vh*.48,Math.min(vw,vh)*.30,vw*.5,vh*.48,Math.max(vw,vh)*.64,[[0,'rgba(140,215,255,0)'],[.62,'rgba(120,200,255,'+(.10*k).toFixed(3)+')'],[1,'rgba(90,170,235,'+(.34*k).toFixed(3)+')']]);
 if(rg){ctx.fillStyle=rg;ctx.fillRect(0,0,vw,vh)}else{ctx.globalAlpha=.12*k;ctx.fillStyle='#9bd8ff';ctx.fillRect(0,0,vw,vh)}
 ctx.globalAlpha=.05*k;ctx.fillStyle='#9bd8ff';ctx.fillRect(0,0,vw,vh);
 // frost crystal clusters hugging the edges and corners (irregular, no rectangular box flash)
 const n=Math.max(16,Math.round((vw+vh)/30));
 for(let i=0;i<n;i++){const seedF=i*2.39996,perim=(i/n)*2*(vw+vh);let fx0,fy0,edge;
  if(perim<vw){fx0=perim;fy0=0;edge=0}else if(perim<vw+vh){fx0=vw;fy0=perim-vw;edge=1}else if(perim<2*vw+vh){fx0=2*vw+vh-perim;fy0=vh;edge=2}else{fx0=0;fy0=2*(vw+vh)-perim;edge=3}
  const wob=Math.abs(Math.sin(elapsed*1.7+seedF))*7,sz=10+((i*7)%15),rot=seedF+elapsed*.25;
  ctx.save();ctx.translate(fx0+(edge===1?-4:edge===3?4:0),fy0+(edge===0?3:edge===2?-3:0));ctx.rotate(rot);ctx.globalAlpha=(.55+.35*Math.sin(elapsed*2.2+i))*k;
  ctx.fillStyle=i%3===0?'#eafaff':'#bfeaff';ctx.strokeStyle='#6fc6e6';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(0,-sz-wob);ctx.lineTo(sz*.32,-sz*.18);ctx.lineTo(0,sz*.6);ctx.lineTo(-sz*.32,-sz*.18);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.globalAlpha*=.55;ctx.strokeStyle='#ffffff';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(0,-sz*.8);ctx.lineTo(0,sz*.5);ctx.moveTo(-sz*.55,-sz*.1);ctx.lineTo(sz*.55,-sz*.1);ctx.moveTo(-sz*.32,sz*.4);ctx.lineTo(sz*.32,sz*.4);ctx.stroke();
  ctx.restore()}
 // drifting snowflake particles
 for(let i=0;i<26;i++){const sp=(i%2?1:-1)*(10+(i%5)*4),px=((i*97+elapsed*sp)%(vw+40)+vw+40)%(vw+40)-20,py=((i*131+elapsed*(16+(i%4)*6)+Math.sin(elapsed*1.5+i)*10)%(vh+30)+vh+30)%(vh+30)-15;
  ctx.globalAlpha=(.42+.28*Math.sin(elapsed*3+i))*k;label(i%3===0?'❄':'✦',px,py,8+(i%3)*3,i%3===0?'#e8fbff':'#c9f2ff')}
 ctx.restore();
}
// v40: 화염 포탑 포구 섬광(실제 aim 각도 방향 콘 플래시) + 연기 퍼프 + 해골 무덤 소환 포탈
function drawCannonMuzzle(f,a){const k=1-a,ang=f.ang||0,l=20+(f.level||1)*3;ctx.save();ctx.translate(f.x,f.y);ctx.rotate(ang);ctx.globalCompositeOperation='lighter';
 ctx.globalAlpha=k*.9;const g=ctx.createLinearGradient?ctx.createLinearGradient(0,0,l*1.8,0):null;if(g&&g.addColorStop){g.addColorStop(0,'#fff3c4');g.addColorStop(.45,'#ffb347');g.addColorStop(1,'rgba(255,90,20,0)');ctx.fillStyle=g}else ctx.fillStyle='#ffb347';
 ctx.beginPath();ctx.moveTo(-2,-3);ctx.lineTo(l*(1.2+a*.8),0);ctx.lineTo(-2,3);ctx.closePath();ctx.fill();
 ctx.globalAlpha=k*.85;ctx.fillStyle='#ffe9a0';ctx.beginPath();ctx.ellipse(l*.28,0,6+a*8,4+a*4,0,0,Math.PI*2);ctx.fill();
 ctx.globalAlpha=k*.55;ctx.fillStyle='#fff7d6';ctx.beginPath();ctx.ellipse(l*.16,0,3.6+a*3,2.6+a*2,0,0,Math.PI*2);ctx.fill();
 ctx.restore()}
function drawCannonSmoke(f,a){const q=1-Math.pow(1-a,2),ang=f.ang||0,d=f.dist*q,x=f.x+Math.cos(ang)*d,y=f.y+Math.sin(ang)*d*.8-q*10-(f.seed||0)*2;ctx.save();ctx.globalAlpha=(1-a)*.42;ellipse(x,y,(f.size||10)*(.5+q*.9),(f.size||10)*(.42+q*.7),'#8d8580');ctx.globalAlpha=(1-a)*.25;ellipse(x+2,y-2,(f.size||10)*(.4+q*.6),(f.size||10)*(.32+q*.5),'#d9d2c8');ctx.restore()}
function drawTombPortal(f,a){const e=1-Math.pow(1-a,2),R=10+e*26;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-a)*.9;ctx.strokeStyle='#b48cff';ctx.lineWidth=3*(1-a)+.8;ctx.beginPath();ctx.ellipse(f.x,f.y,R,R*.55,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=(1-a)*.5;ellipse(f.x,f.y,R*.7,R*.42,'#7a48c9');ctx.restore()}
// v40: 스테이지별 은은한 전경 파티클 — 서리 고원 눈송이 · 황혼 숲 반딧불 · 용암 불티 · 사막 모래바람 · 심연 보라 안개
function drawWeather(vw,vh){
 const biome=MAPS[mapIndex]?.biome||'valley';ctx.save();
 if(biome==='ice'){for(let i=0;i<22;i++){const sp=18+(i%5)*7,px=((i*97+elapsed*sp*.5+Math.sin(elapsed*1.1+i)*18)%(vw+30)+vw+30)%(vw+30)-15,py=((i*131+elapsed*sp)%(vh+20))-10;ctx.globalAlpha=.5+.25*Math.sin(elapsed*2+i);if(i%4===0)label('❄',px,py,8+(i%3)*2,'#eefaff');else ellipse(px,py,1.8+(i%3)*.7,1.8+(i%3)*.7,'#ffffff')}}
 else if(biome==='forest'){for(let i=0;i<16;i++){const px=((i*61+Math.sin(elapsed*.5+i*1.7)*36+elapsed*(6+(i%3)*3))%(vw+20)+vw+20)%(vw+20)-10,py=((i*83+Math.cos(elapsed*.42+i)*26+vh*.1)%(vh*.9)+vh*.9)%(vh*.9);const pul=.5+.5*Math.sin(elapsed*(1.6+(i%3)*.4)+i*2);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.18+pul*.5;ellipse(px,py,4+pul*3,4+pul*3,'#d9f27a');ctx.globalAlpha=.5+pul*.4;ellipse(px,py,1.6,1.6,'#ffffd0');ctx.globalCompositeOperation='source-over'}}
 else if(biome==='lava'){for(let i=0;i<24;i++){const q=(elapsed*.22*(.6+(i%4)*.18)+i*.137)%1,px=(i*97+Math.sin(elapsed*1.3+i*2.1)*22+vw*.05)%vw,py=vh-q*vh*.92;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-q)*.75*(.6+.4*Math.sin(elapsed*7+i));ellipse(px,py,1.6+(i%3)*.8,2.2+(i%3)*1.2,i%3===0?'#ffd27a':i%2?'#ff8a3c':'#ff5a3a');ctx.globalCompositeOperation='source-over'}}
 else if(biome==='desert'){for(let i=0;i<20;i++){const sp=120+(i%4)*50,px=((i*89+elapsed*sp)%(vw+80)+vw+80)%(vw+80)-40,py=(i*61)%vh+(Math.sin(elapsed*1.4+i)*6);ctx.globalAlpha=.16+.1*Math.sin(elapsed*2+i);line(px,py,px+18+(i%3)*10,py-2-(i%2)*2,'#f5e0ae',1.4+(i%2)*.8);ctx.globalAlpha=.22;ellipse(px+6,py+1,2,1.4,'#e8cf98')}}
 else if(biome==='abyss'){for(let i=0;i<10;i++){const px=((i*67+Math.sin(elapsed*.32+i*1.9)*40+elapsed*(4+(i%3)*2))%(vw+120)+vw+120)%(vw+120)-60,py=(vh*.15+(i*71)%(vh*.8)+Math.cos(elapsed*.27+i)*18);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.07+.05*Math.sin(elapsed*.9+i*1.3);ellipse(px,py,48+(i%3)*22,26+(i%3)*12,i%2?'#8a48d6':'#b44dff');ctx.globalCompositeOperation='source-over'}}
 else if(biome==='void'){for(let i=0;i<14;i++){const q=(elapsed*.09*(.6+(i%4)*.22)+i*.137)%1,px=(i*73+Math.sin(elapsed*.9+i*1.7)*26)%vw,py=vh-q*vh*.94;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-q)*.6*(.55+.45*Math.sin(elapsed*5+i));ellipse(px,py,1.8+(i%3)*.9,2.4+(i%3)*1.2,i%3===0?'#ffe08a':i%2?'#9ea8ff':'#c9b6ff');ctx.globalCompositeOperation='source-over'} for(let i=0;i<8;i++){const px=((i*67+Math.sin(elapsed*.3+i*1.9)*38+elapsed*(5+(i%3)*2))%(vw+120)+vw+120)%(vw+120)-60,py=(vh*.12+(i*79)%(vh*.82)+Math.cos(elapsed*.25+i)*16);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.06+.04*Math.sin(elapsed*.8+i*1.3);ellipse(px,py,44+(i%3)*20,24+(i%3)*11,i%2?'#5a6bd6':'#b9a2ff');ctx.globalCompositeOperation='source-over'}}
 else{for(let i=0;i<10;i++){const px=((i*57+elapsed*(9+(i%3)*4))%(vw+20)+vw+20)%(vw+20)-10,py=((i*79+Math.sin(elapsed*.8+i)*12)%(vh*.9)+vh*.9)%(vh*.9);ctx.globalAlpha=.22+.12*Math.sin(elapsed*1.8+i);ellipse(px,py,2.4,1.5,'#f6f0b0')}}
 ctx.restore();
}
// v40: 6단계 최종 클리어 축하 폭죽 — 화면 전체 다채로운 폭죽 파티클 (결과 모달 위 오버레이 캔버스)
const CELEBRATION_DUR=7.5;
function startCelebration(){celebrationT=CELEBRATION_DUR;celebrationSeed=(celebrationSeed+1)%97;sfx('combo',.22);sfx('bossko',.16)}
function drawCelebration(){
 const cv=$('fxOverlay');if(!cv)return;
 if(celebrationT<=0){if(cv.style&&cv.style.display!=='none')cv.style.display='none';return}
 const w=(typeof window!=='undefined'&&window.innerWidth)||424,h=(typeof window!=='undefined'&&window.innerHeight)||656,dpr=Math.min(2,(typeof window!=='undefined'&&window.devicePixelRatio)||1);
 const pw=Math.round(w*dpr),ph=Math.round(h*dpr);if(cv.width!==pw||cv.height!==ph){cv.width=pw;cv.height=ph}
 if(cv.style&&cv.style.display!=='block')cv.style.display='block';
 const g=cv.getContext&&cv.getContext('2d');if(!g)return;g.setTransform&&g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
 const t=CELEBRATION_DUR-celebrationT,k=Math.min(1,celebrationT/1.4),cols=['#ffd24d','#ff7a5a','#7fe8ff','#c98cff','#8ef0a8','#fff3b0','#ff5a8a'];
 g.save();g.globalCompositeOperation='lighter';
 for(let s=0;s<11;s++){const at=s*.5,life=1.7,q=(t-at)/life;if(q<0||q>1)continue;
  const cx=w*(.1+.8*(((s*37+celebrationSeed*13)%89)/89)),cy=h*(.12+.46*(((s*53+celebrationSeed*7)%83)/83)),hue=(s+celebrationSeed)%cols.length;
  if(q<.18){const r=q/.18;g.globalAlpha=r*.8;g.strokeStyle=cols[hue];g.lineWidth=2.4;g.beginPath();g.moveTo(cx,cy+(1-r)*h*.22);g.lineTo(cx,cy+(1-r)*h*.22+12);g.stroke();g.globalAlpha=r;g.fillStyle='#fff6d0';g.beginPath();g.arc(cx,cy+(1-r)*h*.22,2.6,0,Math.PI*2);g.fill();continue}
  const b=(q-.18)/.82,rad=b*(58+((s*23)%46)),al=Math.max(0,1-b)*k;
  if(b<.3){g.globalAlpha=(1-b/.3)*k;g.fillStyle='#fff7d6';g.beginPath();g.arc(cx,cy,12*(1-b/.3)+3,0,Math.PI*2);g.fill()}
  g.globalAlpha=al;g.strokeStyle=cols[hue];g.lineWidth=2.6;g.beginPath();g.arc(cx,cy,rad*.5,0,Math.PI*2);g.stroke();
  for(let i=0;i<18;i++){const an=i*2.39996+s*.7+celebrationSeed,d=rad*(.72+((i*7)%5)*.09),px=cx+Math.cos(an)*d,py=cy+Math.sin(an)*d*.86+b*b*18;
   g.globalAlpha=al;g.strokeStyle=cols[(hue+i)%cols.length];g.lineWidth=2.2*(1-b)+.5;g.lineCap='round';g.beginPath();g.moveTo(px,py);g.lineTo(px+Math.cos(an)*(7*(1-b)+2),py+Math.sin(an)*(7*(1-b)+2)+b*4);g.stroke();
   if(i%3===0){g.globalAlpha=al*.95;g.fillStyle='#fff6d6';g.beginPath();g.arc(px,py,2.4*(1-b)+1,0,Math.PI*2);g.fill()}}
 }
 g.restore();
}
function drawSantaSpark(f,a){const d=f.dist*(1-Math.pow(1-a,2)),x=f.x+Math.cos(f.ang)*d,y=f.y+Math.sin(f.ang)*d*.55-a*15;ctx.save();ctx.globalAlpha=1-a;label(f.sym,x,y,(f.sym==='✦'||f.sym==='★')?12:10,f.color);ctx.restore()}
// v34: Santa bomb firework particles — streaking gold/orange shards + curling ribbon flames
function drawFireworkShard(f,a){const d=f.dist*(1-Math.pow(1-a,2)),x=f.x+Math.cos(f.ang)*d,y=f.y+Math.sin(f.ang)*d*.68-a*12,sz=(f.size||3)*(1-a*.55);ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=1-a;line(x,y,x-Math.cos(f.ang)*sz*4.5,y-Math.sin(f.ang)*sz*3,f.color||'#ffd24d',sz*(1-a*.4)+.8);ellipse(x,y,sz*.9,sz*.9,'#fff6d0');ctx.restore()}
function drawRibbonFlame(f,a){const q=1-Math.pow(1-a,2),d=f.dist*q,x=f.x+Math.cos(f.ang)*d,y=f.y+Math.sin(f.ang)*d*.7-a*18,rot=f.ang+(f.spin||1)*q*2.4,sz=f.size||12;ctx.save();ctx.translate(x,y);ctx.rotate(rot);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-a)*.95;ctx.strokeStyle=f.color||'#ffb347';ctx.lineWidth=2.6*(1-a)+.9;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-sz,-sz*.4);ctx.quadraticCurveTo(sz*.25,-sz*.9,sz,0);ctx.quadraticCurveTo(sz*.35,sz*.7,-sz*.55,sz*.4);ctx.stroke();ctx.strokeStyle='#fff7d6';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(-sz*.7,-sz*.25);ctx.quadraticCurveTo(sz*.3,-sz*.6,sz*.72,0);ctx.stroke();ctx.restore()}
function drawClash(f,a){const e=1-Math.pow(1-a,2),dir=f.dir||1;ctx.save();ctx.strokeStyle='#ffe9b0';ctx.lineWidth=3.4*(1-a)+.8;ctx.globalAlpha=(1-a)*.95;ctx.beginPath();ctx.ellipse(f.x,f.y,8+e*26,5+e*17,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#fff8dc';ctx.lineWidth=4.2*(1-a)+.8;ctx.beginPath();ctx.arc(f.x,f.y,10+e*22,dir>0?-1.7:1.4,dir>0?.6:3.7);ctx.stroke();ctx.globalAlpha=(1-a)*.9;ellipse(f.x,f.y,10*(1-a*.5),10*(1-a*.5),'#fff6dc');for(let i=0;i<8;i++){const ang=i*2.39996+.7,d=(6+(i%4)*7)*(.3+a),x=f.x+Math.cos(ang)*d*1.4,y=f.y+Math.sin(ang)*d*.9;ctx.globalAlpha=1-a;line(x,y,x+Math.cos(ang)*7,y+Math.sin(ang)*5,'#ffe28e',1.8)}for(let i=0;i<4;i++){const ang=i*1.6+.5,d=10+a*24,x=f.x+Math.cos(ang)*d*dir,y=f.y+Math.sin(ang)*d*.7-a*10;ctx.globalAlpha=(1-a)*.9;poly([[x-2,y-1.5],[x+2,y],[x,y+2]],'#dfe9ee','#68798a',.6)}ctx.restore()}
function drawSleighTrail(t){const n=14;for(let i=1;i<=n;i++){const tt=t-i*.055;if(tt<0)continue;const p=screenSleigh(tt);ctx.save();ctx.globalAlpha=.5*(1-i/(n+1))*(1-Math.min(1,t/3)*.6);if(i%3===0)label('✦',p.x+(i%2?6:-6)*Math.sin(i),p.y+6+(i%4)*3,7+(i%3),'#ffe59a');else ellipse(p.x,p.y+8+(i%3)*4,3+(i%2)*2,1.8,'#f2f7ff');ctx.restore()}}
function drawHolidayFx(f,a){if(f.kind==='holiday'){const R=f.r||98;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha*=.78;ctx.strokeStyle='#ffe3a4';ctx.lineWidth=5.5*(1-a)+1;ctx.beginPath();ctx.ellipse(f.x,f.y,10+a*R,7+a*R*.74,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#fff7d7';ctx.lineWidth=2.4;ctx.beginPath();ctx.ellipse(f.x,f.y,10+a*R*.84,7+a*R*.62,0,0,Math.PI*2);ctx.stroke();for(let i=0;i<16;i++){let q=i*Math.PI/8,rr=14+a*(R*.45+(i%3)*R*.17),xx=f.x+Math.cos(q)*rr,yy=f.y+Math.sin(q)*rr*.7;label(i%2?'✦':'✧',xx,yy,12+(i%3)*2,['#ffe6a0','#ffd24d','#ff9a3d'][i%3])}ctx.restore()}else{ctx.strokeStyle='#fff7d7';ctx.lineWidth=5*(1-a)+1;ctx.beginPath();ctx.arc(f.x,f.y,12+a*23,f.dir>0?-1.7:1.4,f.dir>0?.6:3.7);ctx.stroke()}}
function crescentPath(r){ctx.beginPath();ctx.moveTo(-.5*r,-r);ctx.quadraticCurveTo(1.32*r,-r*.9,r*.92,0);ctx.quadraticCurveTo(1.32*r,r*.9,-.5*r,r);ctx.quadraticCurveTo(r*.06,0,-.5*r,-r);ctx.closePath()}
function drawSwordWave(w){
 const p=viewPoint(w.x,w.y),q=viewPoint(w.x+w.vx*24,w.y+w.vy*24),va=Math.atan2(q.y-p.y,q.x-p.x),s=(w.size||1)*artScale(),fade=Math.min(1,Math.max(0,(w.life-w.age)/.12));
 for(let k=8;k>=1;k--){const tp=viewPoint(w.x-w.vx*k*9,w.y-w.vy*k*9);ctx.save();ctx.translate(tp.x,tp.y);ctx.rotate(va+w.roll-k*.12);ctx.globalAlpha=.34*fade*(1-k/9.5);ctx.fillStyle=k%3===0?'#a9ecff':k%2?'#ffcf6e':'#fff4d2';ctx.scale(s*(1-k*.07),s*(1-k*.07));crescentPath(17);ctx.fill();ctx.restore()}
 ctx.save();ctx.translate(p.x,p.y);ctx.rotate(va+w.roll);ctx.scale(s,s);
 ctx.globalCompositeOperation='screen';ctx.globalAlpha=.36*fade;ctx.fillStyle='#ffab3d';crescentPath(32);ctx.fill();ctx.globalAlpha=.62*fade;ctx.fillStyle='#ffd47c';crescentPath(24);ctx.fill();ctx.globalAlpha=.72*fade;ctx.fillStyle='#a9ecff';crescentPath(19);ctx.fill();
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=.98*fade;ctx.fillStyle=w.hand==='L'?'#e4fbff':'#fffbe9';crescentPath(15);ctx.fill();ctx.strokeStyle=w.hand==='L'?'#8fe4ff':'#ffe6a0';ctx.lineWidth=1.8;ctx.globalAlpha=.95*fade;crescentPath(15.5);ctx.stroke();
 ctx.globalCompositeOperation='screen';ctx.globalAlpha=.95*fade;ellipse(7,0,4.8,3,'#ffffff');ctx.globalAlpha=.6*fade;line(-2,0,-13,0,'#bfefff',2);ctx.restore();
 for(let i=0;i<5;i++){const k=10+i*7+((w.age*70+i*5)%6),tp=viewPoint(w.x-w.vx*k,w.y-w.vy*k);ctx.save();ctx.globalAlpha=.6*fade*(1-i/6);label(i%2?'✦':'✧',tp.x+(i%2?4:-4),tp.y+(i%2?-3:3),7+(i%2),'#ffe7a6');ctx.restore()}
}
function fxViewAngle(angle){return landscapeView?Math.atan2(Math.cos(angle)*LAND_Y,Math.sin(angle)):angle}
function drawSlashHit(f,a){const e=1-Math.pow(1-a,2),ang=fxViewAngle(f.angle),dir=f.dir||1;
 if(spriteReady('slash')){
  // v28: slash.png screen-blended X-slash, width 110~135px, slight per-attack tilt, scale pop 0.45 → 1.18 → 1.0, fast alpha fade + spark burst
  const img=SPRITES.slash,W=f.size||RUDOLPH_SLASH_W,H=W*img.naturalHeight/img.naturalWidth;
  const sc=a<.3?.45+(1.18-.45)*(a/.3):a<.52?1.18-.18*((a-.3)/.22):1;
  ctx.save();ctx.translate(f.x,f.y);ctx.rotate(fxViewAngle((f.angle||0)+(f.rot||0)));ctx.scale(sc,sc);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=Math.max(0,1-a);ctx.drawImage(img,-W/2,-H/2,W,H);ctx.restore();
  ctx.save();ctx.translate(f.x,f.y);ctx.globalCompositeOperation='lighter';
  for(let i=0;i<10;i++){const an=i*.628+(f.seed||0),d=(10+(i%4)*9)*(.5+e);ctx.globalAlpha=(1-a)*.95;ctx.strokeStyle=i%2?'#ffe28e':'#d4f8ff';ctx.lineWidth=2.2*(1-a)+.6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(Math.cos(an)*d,Math.sin(an)*d*.8);ctx.lineTo(Math.cos(an)*(d+10+e*12),Math.sin(an)*(d+10+e*12)*.8);ctx.stroke()}
  ctx.globalCompositeOperation='screen';ctx.globalAlpha=(1-a)*.9;ellipse(f.x,f.y,18*(1-a)+4,18*(1-a)+4,'#fff3c9');
  ctx.restore();
  return;
 }
 // Fallback (Node / offline / sprite not loaded yet): original X cross slash + spark burst + impact ring.
 ctx.save();ctx.translate(f.x,f.y);ctx.rotate(ang);ctx.globalCompositeOperation='screen';
 // Two wide translucent slash arcs (gold + cyan-white) crossing into an X.
 for(const [rot,col,w,col2] of [[.55,'#ffcf6e',5.8,'#fff3c4'],[-.55,'#c8f1ff',5,'#ffffff']]){ctx.save();ctx.rotate(rot*dir);ctx.globalAlpha=(1-a)*.86;ctx.strokeStyle=col;ctx.lineWidth=w*(1-a)+1.1;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-15-e*12,-2);ctx.quadraticCurveTo(2,-7-e*5,21+e*19,0);ctx.stroke();ctx.globalAlpha=(1-a)*.65;ctx.strokeStyle=col2;ctx.lineWidth=w*.42*(1-a)+.6;ctx.beginPath();ctx.moveTo(-11-e*10,-1);ctx.quadraticCurveTo(2,-5-e*3,18+e*16,0);ctx.stroke();ctx.restore()}
 ctx.globalAlpha=(1-a)*.97;ctx.strokeStyle='#fffbe6';ctx.lineWidth=3.4*(1-a)+.7;ctx.lineCap='round';for(const s of [-1,1]){ctx.beginPath();ctx.moveTo(-13*s,-11);ctx.lineTo(13*s,11);ctx.stroke()}
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=(1-a);ellipse(0,0,9.5*(1-a*.55),9.5*(1-a*.55),'#fff3c9');
 for(let i=0;i<12;i++){const an=i*.5236+.3,d=(8+(i%4)*9)*(.45+e),x=Math.cos(an)*d,y=Math.sin(an)*d;ctx.globalAlpha=(1-a)*.95;line(x,y,x+Math.cos(an)*(6+e*8),y+Math.sin(an)*(6+e*8),i%2?'#ffe28e':'#d4f8ff',2.2*(1-a)+.6)}
 ctx.globalAlpha=(1-a)*.92;ctx.strokeStyle='#ffe9b0';ctx.lineWidth=2.8*(1-a)+.8;ctx.beginPath();ctx.ellipse(0,0,12+e*32,9+e*23,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
function drawStepDust(f,a){const dir=f.dir||1;ctx.save();ctx.globalAlpha=(1-a)*.55;ellipse(f.x,f.y-a*3,5+a*9,2.2+a*3.4,'#e9f4f7');ellipse(f.x+dir*(4+a*6),f.y-a*2,3+a*5,1.6+a*2,'#cfe3e8');ctx.globalAlpha=(1-a)*.75;label('❄',f.x+dir*(3+a*4),f.y-8-a*12,7,'#f1fbff');ctx.restore()}
// Project ground positions, then render all sprites upright. The underlying path, damage,
// attack ranges, cooldowns and score remain unchanged when the device turns.
function muzzleForView(type,level,source,ground,height){
 const p=viewPoint(source.x,source.y),target=viewPoint(ground.x,ground.y),a=artScale();
 const raw=weaponMount({tile:p,type,level}),m={x:raw.x,y:p.y+(raw.y-p.y)*a,length:raw.length*a};
 const ty=target.y-height*a,aim=Math.atan2(ty-m.y,target.x-m.x),distance=Math.max(0,Math.hypot(target.x-m.x,ty-m.y)-2),length=Math.min(m.length,distance);
 return{x:m.x+Math.cos(aim)*length,y:m.y+Math.sin(aim)*length,tx:target.x,ty,gy:target.y,aim};
}
function projectTower(t){
 if(!landscapeView)return t;
 const tile=viewObject(t.tile),aim=t.aimGround?muzzleForView(t.type,t.level,t.tile,t.aimGround,t.aimGround.height).aim:-.25;
 return {...t,tile,aim,original:t}
}
function projectShot(s){if(!landscapeView)return s;return {...s,...muzzleForView(s.type,s.level,s.source,{x:s.tx,y:s.gy},s.gy-s.ty)}}
function projectGift(g){if(!landscapeView)return g;const from=screenSleigh(g.launch),to=viewPoint(g.tx,g.ty);return {...g,x:from.x,y:from.y+14,tx:to.x,ty:to.y}}
function projectFx(f){if(!landscapeView)return f;const offset=f.kind==='pop'||f.kind==='flurryText'||f.kind==='skillText'?25:(f.kind==='sword'||f.kind==='clash'||f.kind==='slashHit'||f.kind==='flurrySlash'||f.kind==='flurryAfter')?15:0,p=viewPoint(f.x,f.y+offset);return {...f,x:p.x,y:p.y-offset*artScale()}}
function castleHpVisible(){return hp<castleMaxHP()||castleHitT>0}
function drawCastleHpBar(cx,cy,a){
 const max=castleMaxHP(),ratio=Math.max(0,Math.min(1,hp/max)),w=78*a,h=11*a,x=cx-w/2,y=cy-h,pulse=castleHitT>0?Math.min(1,castleHitT/1.8):0;
 ctx.save();
 if(pulse>0){ctx.globalAlpha=.28+.3*Math.sin(elapsed*20)*pulse;ctx.fillStyle='#ff5a48';ctx.fillRect(x-4*a,y-4*a,w+8*a,h+8*a);ctx.globalAlpha=1}
 ctx.fillStyle='#12222a';ctx.fillRect(x-1.6*a,y-1.6*a,w+3.2*a,h+3.2*a);
 ctx.strokeStyle=castleFlashT>0?'#fff0ea':(ratio>.5?'#bfe8a8':ratio>.25?'#ffe08a':'#ff9a86');ctx.lineWidth=1.6*a;ctx.strokeRect(x-1.6*a,y-1.6*a,w+3.2*a,h+3.2*a);
 ctx.fillStyle='#0b161c';ctx.fillRect(x,y,w,h);
 const col=ratio>.5?'#5fd46f':ratio>.25?'#ffcf4a':'#ff5f52';
 ctx.fillStyle=col;ctx.fillRect(x+1*a,y+1*a,Math.max(0,(w-2*a)*ratio),h-2*a);
 ctx.fillStyle='#ffffff59';ctx.fillRect(x+1*a,y+1*a,Math.max(0,(w-2*a)*ratio),h*.32);
 const txt=`${Math.max(0,Math.ceil(hp))}/${max}`;
 ctx.font=`900 ${Math.round(9.5*a)}px system-ui,-apple-system,'Segoe UI',sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.lineWidth=2.4*a;ctx.lineJoin='round';ctx.strokeStyle='#0a151bdd';ctx.strokeText(txt,cx,y+h/2+.5*a);
 ctx.fillStyle='#ffffff';ctx.fillText(txt,cx,y+h/2+.5*a);
 ctx.restore();
}
function drawCastleHit(f,a){const e=1-Math.pow(1-a,2);ctx.save();ctx.globalAlpha=(1-a)*.92;ctx.strokeStyle='#ff7a68';ctx.lineWidth=4.2*(1-a)+1;ctx.beginPath();ctx.ellipse(f.x,f.y,14+e*46,12+e*38,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#ffd0c4';ctx.lineWidth=1.8*(1-a)+.5;ctx.beginPath();ctx.ellipse(f.x,f.y,9+e*31,8+e*26,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
function drawCastleDmg(f,a){ctx.save();ctx.globalAlpha=Math.min(1,(1-a)*2.1);const yy=f.y-a*24;ctx.font='900 20px system-ui,-apple-system,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=4.4;ctx.lineJoin='round';ctx.strokeStyle='#3a0f10';ctx.strokeText(f.text,f.x,yy);ctx.fillStyle=f.color||'#ff6b5e';ctx.fillText(f.text,f.x,yy);ctx.restore()}
function drawGateCountdown(sec,t){
 const vw=viewWidth(),a=artScale(),txt=`웨이브 ${wave+1} · ${sec}초 후`;
 // v40: boxless — top 1-line centre (same line as #region & 🔊), thick-outline red text only, no dark box
 const cx=vw/2,cy=landscapeView?54:58/* v57: 콤보 칩 줄(HUD 아래)보다 아래로 내려 겹침 방지 */,pulse=1+.06*Math.sin(t*8);
 ctx.save();ctx.translate(cx,cy);ctx.scale(a*pulse,a*pulse);
 ctx.globalAlpha=.94;
 ctx.font='900 17px system-ui,-apple-system,"Segoe UI",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
 ctx.lineWidth=5.5;ctx.strokeStyle='#3a0606';ctx.strokeText(txt,0,0);
 ctx.lineWidth=2.6;ctx.strokeStyle='#ffe9d8';ctx.strokeText(txt,0,0);
 ctx.fillStyle='#ff3b30';ctx.fillText(txt,0,0);
 ctx.restore();
}
// ── v46: 스테이지별 은은한 배경 풍경 레이어 (단색 대신 절차적 그라데이션 + 실루엣) — 타일·타워·적 가독성은 타일이 덮으므로 100% 유지 ──
function drawBackdrop(vw,vh,m){
 const b=m.biome||'valley',t=elapsed;
 ctx.save();
 const P={valley:['#0a2630','#144652','#2c7e6f'],ice:['#0c2c44','#215a76','#86c9dc'],forest:['#16262a','#39493c','#7c563c'],lava:['#190a10','#451a22','#b8462a'],desert:['#2a2233','#74483c','#eeae58'],abyss:['#11061d','#38143e','#7d2856'],void:['#05071a','#1b1848','#4f369a'],ember:['#160608','#3d1218','#8a2c1e']}[b]||['#0a2630','#144652','#2c7e6f'];
 const g=ctx.createLinearGradient?ctx.createLinearGradient(0,0,0,vh):null;
 if(g&&g.addColorStop){g.addColorStop(0,P[0]);g.addColorStop(.5,P[1]);g.addColorStop(1,P[2]);ctx.fillStyle=g;ctx.fillRect(0,0,vw,vh)}else{ctx.fillStyle=P[1];ctx.fillRect(0,0,vw,vh)}
 const ridge=(base,amp,freq,seed,col,alpha)=>{ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,vh);for(let x=0;x<=vw+8;x+=8){const y=base+Math.sin(x*freq+seed)*amp+Math.sin(x*freq*2.7+seed*2.3)*amp*.4;ctx.lineTo(x,y)}ctx.lineTo(vw,vh);ctx.closePath();ctx.fill();ctx.restore()};
 const stars=(n,seed,col)=>{ctx.save();for(let i=0;i<n;i++){const sx=(i*197+seed*53)%vw,sy=(i*89+seed*31)%(vh*.5),tw=.4+.6*Math.abs(Math.sin(t*.8+i*1.7));ctx.globalAlpha=.25+tw*.5;ellipse(sx,sy,1+(i%3)*.7,1+(i%3)*.5,col)}ctx.restore()};
 if(b==='valley'){
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.22;ellipse(vw*.78,vh*.1,90,60,'#ffe9a8');ctx.restore();
  ridge(vh*.30,20,.018,1.2,'#0f3a45',.8);ridge(vh*.36,16,.026,4.1,'#15505a',.75);
  ctx.save();ctx.globalAlpha=.2;ctx.fillStyle='#bfe8df';for(let i=0;i<4;i++){const yy=vh*(.25+i*.05);ctx.fillRect(0,yy,vw,8+Math.sin(t*.4+i)*3)}ctx.restore();
  ridge(vh*.46,11,.03,7.3,'#1d6358',.6);
 }else if(b==='ice'){
  stars(46,3,'#e8fbff');
  ctx.save();ctx.globalCompositeOperation='lighter';for(let i=0;i<3;i++){const yy=vh*(.12+i*.06)+Math.sin(t*.6+i)*8;const ag=ctx.createLinearGradient?ctx.createLinearGradient(0,yy,vw,yy+40):null;if(ag&&ag.addColorStop){ag.addColorStop(0,'rgba(110,255,220,0)');ag.addColorStop(.4,'rgba(110,255,220,.22)');ag.addColorStop(.7,'rgba(140,160,255,.18)');ag.addColorStop(1,'rgba(140,160,255,0)');ctx.fillStyle=ag;ctx.globalAlpha=.8;ctx.beginPath();ctx.moveTo(0,yy+10);ctx.quadraticCurveTo(vw*.3,yy-18,vw*.55,yy+6);ctx.quadraticCurveTo(vw*.8,yy+26,vw,yy-4);ctx.lineTo(vw,yy+34);ctx.quadraticCurveTo(vw*.8,yy+50,vw*.55,yy+30);ctx.quadraticCurveTo(vw*.3,yy+6,0,yy+40);ctx.closePath();ctx.fill()}}ctx.restore();
  ridge(vh*.34,24,.02,2.4,'#123a55',.85);ridge(vh*.41,17,.03,5.6,'#1c5270',.7);
  ctx.save();ctx.globalAlpha=.16;ctx.fillStyle='#e6fbff';for(let i=0;i<5;i++)ctx.fillRect(0,vh*(.3+i*.06)+Math.sin(t*.5+i)*4,vw,6);ctx.restore();
 }else if(b==='forest'){
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.28;ellipse(vw*.5,vh*.14,150,70,'#ffb070');ctx.globalAlpha=.2;ellipse(vw*.5,vh*.16,80,40,'#ffe0a8');ctx.restore();
  ridge(vh*.32,18,.022,3.3,'#20302c',.85);
  const pines=(base,size,col,alpha)=>{ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=col;for(let i=0;i<12;i++){const px=(i*67+37)%vw,h=size+(i%4)*size*.22,py=base+Math.sin(i*1.3)*10;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px-h*.32,py+h*.55);ctx.lineTo(px-h*.14,py+h*.5);ctx.lineTo(px-h*.42,py+h);ctx.lineTo(px+h*.42,py+h);ctx.lineTo(px+h*.14,py+h*.5);ctx.lineTo(px+h*.32,py+h*.55);ctx.closePath();ctx.fill()}ctx.restore()};
  pines(vh*.36,28,'#14211f',.85);pines(vh*.44,36,'#0f1a19',.8);
  ctx.save();ctx.globalAlpha=.16;ctx.fillStyle='#ffd0a0';for(let i=0;i<3;i++)ctx.fillRect(0,vh*(.34+i*.05)+Math.sin(t*.4+i)*4,vw,7);ctx.restore();
 }else if(b==='lava'){
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.26;ellipse(vw*.25,vh*.3,130,70,'#ff5a2a');ctx.globalAlpha=.16;ellipse(vw*.75,vh*.5,150,60,'#ff7a3c');ctx.restore();
  ridge(vh*.30,26,.021,1.7,'#2a1016',.9);
  ctx.save();ctx.fillStyle='#200b11';ctx.beginPath();ctx.moveTo(vw*.1,vh*.46);ctx.lineTo(vw*.34,vh*.16);ctx.lineTo(vw*.4,vh*.2);ctx.lineTo(vw*.46,vh*.15);ctx.lineTo(vw*.72,vh*.46);ctx.closePath();ctx.fill();ctx.restore();
  ctx.save();ctx.globalCompositeOperation='lighter';for(let i=0;i<5;i++){const q=(t*.16+i*.2)%1;ctx.globalAlpha=(1-q)*.6;ellipse(vw*.38+Math.sin(i*2+t)*12,vh*.16-q*70,5+q*10,8+q*18,i%2?'#ff7a3c':'#ffb066')}ctx.globalAlpha=.35+.15*Math.sin(t*2);ellipse(vw*.38,vh*.17,26,10,'#ff5a2a');ctx.restore();
  ridge(vh*.44,14,.03,6.2,'#170a0e',.85);
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.4+.15*Math.sin(t*3);for(let i=0;i<6;i++){const yy=vh*(.62+i*.07);ctx.strokeStyle='#ff6a2a';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(0,yy);for(let x=0;x<=vw;x+=18)ctx.lineTo(x,yy+Math.sin(x*.08+i*2+t*.5)*3);ctx.stroke()}ctx.restore();
 }else if(b==='desert'){
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.34;ellipse(vw*.5,vh*.26,110,90,'#ffcf7a');ctx.globalAlpha=.22;ellipse(vw*.5,vh*.26,60,60,'#fff0c4');ctx.restore();
  ctx.save();ctx.globalAlpha=.55;ellipse(vw*.5,vh*.26,36,36,'#ffe0a0');ctx.restore();
  ridge(vh*.34,18,.018,3.9,'#3a2930',.85);ridge(vh*.42,14,.026,6.3,'#5c3a34',.8);
  ctx.save();ctx.fillStyle='#2c1d24';ctx.globalAlpha=.85;for(const [px,ph] of [[vw*.12,64],[vw*.2,44],[vw*.82,58],[vw*.9,72]]){ctx.fillRect(px,vh*.42-ph,9,ph);ctx.fillRect(px-5,vh*.42-ph-6,19,6)}ctx.restore();
  ridge(vh*.5,12,.02,8.1,'#6e4636',.7);
  ctx.save();ctx.globalAlpha=.14;ctx.fillStyle='#ffd9a0';for(let i=0;i<4;i++)ctx.fillRect((i*113+t*14)%vw,vh*(.35+i*.07),70,3);ctx.restore();
 }else if(b==='abyss'){
  stars(60,5,'#ffd9e8');
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.22;ellipse(vw*.3,vh*.18,150,80,'#b44dff');ctx.globalAlpha=.16;ellipse(vw*.72,vh*.3,130,70,'#ff3d6e');ctx.globalAlpha=.14;ellipse(vw*.5,vh*.5,180,90,'#8a2af0');ctx.restore();
  ridge(vh*.3,30,.02,2.2,'#150822',.9);ridge(vh*.4,20,.03,4.7,'#1f0c30',.85);
  ctx.save();ctx.fillStyle='#0c0414';for(let i=0;i<5;i++){const px=i*vw/4.2+18,ph=50+(i%3)*26;ctx.beginPath();ctx.moveTo(px-14,vh*.46);ctx.lineTo(px,vh*.46-ph);ctx.lineTo(px+16,vh*.46);ctx.closePath();ctx.fill()}ctx.restore();
  ridge(vh*.52,14,.028,7.1,'#2a103c',.7);
 }else if(b==='void'){
  stars(80,9,'#e8e4ff');
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.2;ellipse(vw*.7,vh*.16,160,90,'#7a5cff');ctx.globalAlpha=.14;ellipse(vw*.25,vh*.34,140,80,'#3c8cff');ctx.globalAlpha=.12;ellipse(vw*.55,vh*.56,180,100,'#c05cff');ctx.restore();
  ctx.save();ctx.translate(vw*.72,vh*.14);ctx.rotate(-.35);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.34;ctx.strokeStyle='#c9b0ff';ctx.lineWidth=2.4;ctx.beginPath();ctx.ellipse(0,0,54,16,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=.5;ellipse(0,0,26,26,'#8a70e0');ctx.restore();
  ridge(vh*.33,26,.02,4.4,'#0e1030',.9);ridge(vh*.42,18,.03,7.7,'#161848',.85);
  ctx.save();ctx.fillStyle='#0a0c24';for(let i=0;i<6;i++){const px=30+i*vw/6.4,py=vh*(.3+.03*Math.sin(t*.5+i)),ss=10+(i%3)*6;ctx.beginPath();ctx.moveTo(px,py-ss);ctx.lineTo(px+ss*.7,py);ctx.lineTo(px,py+ss);ctx.lineTo(px-ss*.7,py);ctx.closePath();ctx.fill()}ctx.restore();
  ridge(vh*.52,13,.028,9.2,'#211f5c',.7);
 }
 ctx.restore();
}
// ── v46/v48: 🕳️ 싱크홀 예고 시각 경고 (맵 위) ──
function drawDisasterWarnings(){
 const p=disasterPending,t=elapsed;
 if(p&&p.kind==='sinkhole'&&p.tile){const x=p.tile.x,y=p.tile.y,pul=.5+.5*Math.sin(t*10),sec=Math.max(1,Math.ceil(p.warnT));
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.35+pul*.35;ctx.strokeStyle='#ff4a3a';ctx.lineWidth=3.2;ctx.setLineDash?.([6,4]);ctx.beginPath();ctx.ellipse(x,y+2,RX*.78,RY*.62,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash?.([]);
  for(let i=0;i<7;i++){const an=i*.8976+.2;line(x+Math.cos(an)*6,y+2+Math.sin(an)*4,x+Math.cos(an)*RX*.66,y+2+Math.sin(an)*RY*.52,'#ff6a4a',2.2)}
  ctx.globalAlpha=.5+pul*.4;ellipse(x,y-18,RX*.6,RY*.5,'#ff3a2a44');ctx.restore();
  for(let i=0;i<12;i++){const q=(t*(.6+(i%4)*.2)+i*.13)%1;ctx.globalAlpha=(1-q)*.9;ellipse(x+Math.sin(i*2.3+t*1.7)*RX*.8,y+RY*.4-q*38,2.4+(i%3),1.8+(i%3)*.6,i%2?'#b98263':'#7c5a44')}
  ctx.globalAlpha=.55+pul*.4;for(let i=0;i<4;i++){const an=i*1.5708+.35+t*.2;line(x+Math.cos(an)*RX*.16,y+2+Math.sin(an)*RY*.12,x+Math.cos(an)*RX*.7,y+2+Math.sin(an)*RY*.55,'#ff3a22',2.6)}
  label('⚠️',x,y-34,22,'#ff8a6a');label(`🕳️ ${sec}s · 보강 ${SINKHOLE_COST}G`,x,y-56,12,'#ffd0a0');}
}
// ── v47/v48: 🕳️ 싱크홀 전용 화면 전체 VFX — 붉은 비네팅 + 먼지/자갈 ──
function drawDisasterScreen(vw,vh){
 const p=disasterPending,ds=disasterScreen,t=elapsed;
 if(p&&p.kind==='sinkhole'&&p.tile){const pul=.5+.5*Math.sin(t*10),g=radialGrad(vw*.5,vh*.5,Math.min(vw,vh)*.34,vw*.5,vh*.5,Math.max(vw,vh)*.62,[[0,'rgba(255,40,20,0)'],[.7,'rgba(200,30,16,'+(.15+pul*.12).toFixed(3)+')'],[1,'rgba(120,10,6,'+(.44+pul*.18).toFixed(3)+')']]);
  ctx.save();if(g){ctx.fillStyle=g;ctx.fillRect(0,0,vw,vh)}else{ctx.globalAlpha=.18+pul*.1;ctx.fillStyle='#8a1408';ctx.fillRect(0,0,vw,vh)}
  for(let i=0;i<14;i++){const q=(t*(.5+(i%4)*.18)+i*.13)%1,px=p.tile.x+Math.sin(i*2.3+t*1.7)*(RX*.95),py=p.tile.y+RY*.5-q*44;ctx.globalAlpha=(1-q)*.9;ellipse(px,py,2.6+(i%3),1.9+(i%3)*.6,i%2?'#c9906a':'#7c5a44')}
  ctx.restore()}
 if(ds&&ds.kind==='sinkhole'){
  const k=Math.max(0,1-ds.t/ds.max);
  const g=radialGrad(vw*.5,vh*.5,Math.min(vw,vh)*.30,vw*.5,vh*.5,Math.max(vw,vh)*.62,[[0,'rgba(255,50,25,0)'],[.65,'rgba(210,40,20,'+(.18*k).toFixed(3)+')'],[1,'rgba(110,10,6,'+(.54*k).toFixed(3)+')']]);
  ctx.save();if(g){ctx.fillStyle=g;ctx.fillRect(0,0,vw,vh)}else{ctx.globalAlpha=.2*k;ctx.fillStyle='#8a1408';ctx.fillRect(0,0,vw,vh)}
  ctx.globalAlpha=k;ctx.strokeStyle='#ff6a4a';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(ds.x||vw/2,ds.y||vh/2,30+(1-k)*130,20+(1-k)*88,0,0,Math.PI*2);ctx.stroke();ctx.restore();
 }
}
// v53 #18: 플로팅 팝업 정돈 — 같은 위치(반경 28px)·같은 유형(+NG/숫자) 합산 · 동시 상한 12개 · 2×/3× 배속에서는 일반 팝업 생략(보스·상자·중요 보상 유지)
const POP_MERGE_RADIUS=28,POP_MAX=12;
function popMergeInfo(f){if(!f||f.kind!=='pop'||typeof f.text!=='string')return null;const m=/^([+-])([\d,]+)(G?)$/.exec(f.text.trim());if(!m)return null;return {sign:m[1],value:Number(m[2].replace(/,/g,'')),suffix:m[3]}}
function compactFloatingFx(){
 const skipMinor=speed>=2;
 if(skipMinor){let changed=false;for(let i=fx.length-1;i>=0;i--){const f=fx[i];if(f.kind==='pop'&&f.minor){fx.splice(i,1);changed=true}}}
 const pops=fx.filter(f=>f.kind==='pop');if(pops.length<2)return;
 const dead=new Set();
 for(let i=0;i<pops.length;i++){const a=pops[i];if(dead.has(a))continue;const ia=popMergeInfo(a);if(!ia)continue;
  for(let j=i+1;j<pops.length;j++){const b=pops[j];if(dead.has(b))continue;const ib=popMergeInfo(b);if(!ib||ia.sign!==ib.sign||ia.suffix!==ib.suffix)continue;if(Math.hypot(a.x-b.x,a.y-b.y)>POP_MERGE_RADIUS)continue;
   ia.value+=ib.value;a.text=`${ia.sign}${fmt(ia.value)}${ia.suffix}`;a.t=Math.max(a.t,Math.min(a.max||a.t,b.t));a.merged=(a.merged||0)+1;dead.add(b)}}
 if(dead.size)fx=fx.filter(f=>!dead.has(f));
 const rest=fx.filter(f=>f.kind==='pop');if(rest.length>POP_MAX){const keep=new Set([...rest].sort((a,b)=>((b.important?1:0)-(a.important?1:0))||(b.t-a.t)).slice(0,POP_MAX));fx=fx.filter(f=>f.kind!=='pop'||keep.has(f))}
}
function draw(){
 compactFloatingFx();
 const vw=viewWidth(),vh=viewHeight();ctx.clearRect(0,0,vw,vh);let m=MAPS[mapIndex];
 const sk=screenShake.t>0?screenShake.amp*(screenShake.t/screenShake.max):0,skx=sk?Math.sin(elapsed*181+screenShake.t*310)*sk:0,sky=sk?Math.cos(elapsed*157+screenShake.t*270)*sk:0;
 ctx.save();
 // v28: camera stays fixed during the boss KO finisher (zoom 1.0 — no zoom-in)
 if(skx||sky)ctx.translate(skx,sky);
 drawBackdrop(vw,vh,m);
 for(let i=0;i<15;i++){let x=(i*113+elapsed*3)%vw,y=20+(i*101)%(vh-40);ellipse(x,y,12+(i%3)*12,2.5,m.biome==='lava'?'#ff926a25':m.biome==='ice'?'#d5f2ff25':m.biome==='desert'?'#f6dd9e25':'#a1d7d312')}
 const field=tiles.map(viewObject).sort((a,b)=>a.y-b.y);
 for(const t of field)drawTile(t);
 drawPathFlow();
 if(selectedTower)drawRangeTiles(selectedTower);
 let objects=[];
 for(const t of field){if(t.deco||t.castle||t.entry)objects.push({y:t.y,f:()=>drawUpright(t.x,t.y,()=>t.castle?drawCastle(t):t.entry?drawEntry(t):t.deco==='trees'?drawTrees(t):t.deco==='chest'?drawChest(t):t.deco==='tomb'?drawTomb(t):t.deco==='totem'?drawTotem(t):drawRock(t))})}
 for(const tower of towers){const t=projectTower(tower);objects.push({y:t.tile.y,f:()=>drawUpright(t.tile.x,t.tile.y,()=>drawTower(t))})}
 for(const enemy of enemies){const e=viewObject(enemy);if(landscapeView){const rp=enemy.path||path,next=rp[e.segment+1];e.face=next&&viewPoint(next.x,next.y).x<e.x?-1:1}objects.push({y:e.y,f:()=>drawUpright(e.x,e.y,()=>drawEnemy(e))})}
 if(rudolphEvent){const ro=rudolphEvent,r=viewObject(ro);if(landscapeView&&ro.target){const tp=viewPoint(ro.target.x,ro.target.y);r.dir=tp.x<r.x?-1:1}objects.push({y:r.y,f:()=>drawUpright(r.x,r.y,()=>drawRudolphBiped(r,ro.time))})}
 objects.sort((a,b)=>a.y-b.y).forEach(a=>a.f());
 for(const s of shots)drawShot(projectShot(s));
 if(rudolphEvent)for(const w of rudolphEvent.beams)drawSwordWave(w);
 if(santaEvent){for(const gift of santaEvent.gifts)drawGift(projectGift(gift));if(santaEvent.time<3){drawSleighTrail(santaEvent.time);drawSleigh(santaEvent.time)}}
 if(dragonEvent){const br=dragonBreathPhase(dragonEvent.time),breathing=!!br;drawDragon(dragonEvent.time,breathing);drawDragonBreath(dragonEvent.time);drawDragonStorm(dragonEvent.time)}
 for(const original of fx){const f=projectFx(original),a=1-f.t/f.max;ctx.globalAlpha=1-a;if(f.kind==='holiday'||f.kind==='sword'){drawHolidayFx(f,a)}else if(f.kind==='ring'){ctx.strokeStyle=f.color;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(f.x,f.y,8+a*40,4+a*27,0,0,Math.PI*2);ctx.stroke()}else if(f.kind==='healRing')drawHealRing(f,a);else if(f.kind==='healSpark')drawHealSpark(f,a);else if(f.kind==='burstWave')drawBurstWave(f,a);else if(f.kind==='burstCrack')drawBurstCrack(f,a);else if(f.kind==='burstSpark')drawBurstSpark(f,a);else if(f.kind==='freezeWave')drawFreezeWave(f,a);else if(f.kind==='frostBloom')drawFrostBloom(f,a);else if(f.kind==='freezeCrystal')drawFreezeCrystal(f,a);else if(f.kind==='santaSpark')drawSantaSpark(f,a);else if(f.kind==='fireworkShard')drawFireworkShard(f,a);else if(f.kind==='ribbonFlame')drawRibbonFlame(f,a);else if(f.kind==='clash')drawClash(f,a);else if(f.kind==='slashHit')drawSlashHit(f,a);else if(f.kind==='flurryRing')drawFlurryRing(f,a);else if(f.kind==='flurrySlash')drawFlurrySlash(f,a);else if(f.kind==='flurryAfter')drawFlurryAfter(f,a);else if(f.kind==='crimsonTrail')drawCrimsonTrail(f,a);else if(f.kind==='whirlRing')drawWhirlRing(f,a);else if(f.kind==='whirlSlash')drawWhirlSlash(f,a);else if(f.kind==='flurryText'||f.kind==='skillText'){}else if(f.kind==='castleHit')drawCastleHit(f,a);else if(f.kind==='castleDmg')drawCastleDmg(f,a);else if(f.kind==='stepDust')drawStepDust(f,a);else if(f.kind==='flash')radialFlash(f.x,f.y,f.r*(.45+.55*a),1-a,f.color||'#ffd482');else if(f.kind==='bossFlash')drawBossFlash(f,a);else if(f.kind==='bossRing')drawBossRing(f,a);else if(f.kind==='bossShard')drawBossShard(f,a);else if(f.kind==='frostSlowRing')drawFrostSlowRing(f,a);else if(f.kind==='summonCircle')drawSummonCircle(f,a);else if(f.kind==='sunglassesBeam')drawSunglassesBeam(f,a);else if(f.kind==='enrageRing')drawEnrageRing(f,a);else if(f.kind==='critText')drawCritText(f,a);else if(f.kind==='gemRing')drawGemRing(f,a);else if(f.kind==='bossHitRing')drawBossHitRing(f,a);else if(f.kind==='bossHitFlash')drawBossHitFlash(f,a);else if(f.kind==='abyssBolt')drawAbyssBolt(f,a);else if(f.kind==='knightSlash')drawKnightSlash(f,a);else if(f.kind==='bossStrike')drawBossStrike(f,a);else if(f.kind==='bossSlash')drawBossSlash(f,a);else if(f.kind==='rudolphLand')drawRudolphLand(f,a);else if(f.kind==='cannonMuzzle')drawCannonMuzzle(f,a);else if(f.kind==='cannonSmoke')drawCannonSmoke(f,a);else if(f.kind==='tombPortal')drawTombPortal(f,a);else if(f.kind==='totemBolt')drawTotemBolt(f,a);else if(f.kind==='totemShatter')drawTotemShatter(f,a);else if(f.kind==='goblinPortal')drawGoblinPortal(f,a);else label(f.text,f.x,f.y-a*26,f.size||15,f.color);ctx.globalAlpha=1}
 for(const original of fx){if(original.kind!=='flurryText'&&original.kind!=='skillText')continue;const f=projectFx(original),a=1-f.t/f.max;ctx.globalAlpha=1-a;drawSkillText(f,a);ctx.globalAlpha=1}
 drawDisasterWarnings();
 if(bossKillFx)drawBossKo(bossKillFx,bossKillFx.t);
 if(!active&&phase==='ready'&&autoTimer>0){const sec=autoCountdownSec(),tw=towerWarnActive(),t=tw?TOWER_WARN_TEXT:countdownNotice(),el=$('notice');if(el&&el.textContent!==t)el.textContent=t;if(el&&el.dataset){el.dataset.warn=tw?'1':'0';el.dataset.kind=''}if(el&&el.style)el.style.fontSize='13px';drawGateCountdown(sec,elapsed)}
 else if(!active&&wave===0){for(const gp of (paths.length?paths:[path])){const q=gateLabelPos(gp[0]);ctx.fillStyle='rgba(20,26,34,.55)';ctx.fillRect(q.x-28,q.y-8,56,16);labelOutline('적의 관문',q.x,q.y,10.5,'#fce6b6')}}
 const cf=path.at(-1),c0=viewObject(cf),c={x:castleDrawPos(cf).x,y:c0.y},a=artScale(),ts=TILE_SCALE,cl=castleLabelLayout(c,a,ts);{const lt=`성채 Lv.${castleLevel}`;ctx.font='900 11px system-ui,sans-serif';const lw=Math.ceil(((ctx.measureText&&ctx.measureText(lt))||{}).width||54)+14;ctx.fillStyle=selectedCastle?'#ffe09a':'#193b42';ctx.fillRect(cl.lx-lw/2,cl.ly,lw,17);label(lt,cl.lx,cl.ly+8.5,11,selectedCastle?'#25383c':'#e8e9d5')}
 if(cl.hpShown)drawCastleHpBar(cl.lx,cl.barY,a);
 ctx.restore();
 drawDisasterScreen(vw,vh);
 if(enemies.some(e=>e.abyss&&e.alive)||abyssEnterT>0){const k=abyssEnterT>0?Math.min(1,(2.6-abyssEnterT)/.8):1;drawAbyssVignette(vw,vh,k)}
 drawWeather(vw,vh);
 if(freezeTimer>0)drawFreezeAmbient(vw,vh);
 drawCelebration();
}
// v39: 심연의 마왕 presence — dark abyss vignette with pulsing crimson/violet rim glow (screen-space, over the battlefield)
function drawAbyssVignette(vw,vh,k){
 const pul=.85+.15*Math.sin(elapsed*2.4);ctx.save();
 const g=radialGrad(vw*.5,vh*.48,Math.min(vw,vh)*.22,vw*.5,vh*.48,Math.max(vw,vh)*.62,[[0,'rgba(8,2,18,0)'],[.62,'rgba(10,2,22,'+(.30*k*pul).toFixed(3)+')'],[1,'rgba(4,0,10,'+(.72*k*pul).toFixed(3)+')']]);
 if(g){ctx.fillStyle=g;ctx.fillRect(0,0,vw,vh)}else{ctx.globalAlpha=.3*k;ctx.fillStyle='#0a0216';ctx.fillRect(0,0,vw,vh)}
 ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.10*k*pul;
 const rg=ctx.createLinearGradient?ctx.createLinearGradient(0,0,vw,0):null;
 if(rg&&rg.addColorStop){rg.addColorStop(0,'#b44dff');rg.addColorStop(.5,'rgba(0,0,0,0)');rg.addColorStop(1,'#ff3d6e');ctx.fillStyle=rg;ctx.fillRect(0,0,vw,10)}else{ctx.fillStyle='#b44dff';ctx.fillRect(0,0,vw,6)}
 ctx.restore();
}
// v33: clean static road separation — moving chevrons, flowing dashes and the centre line are all gone (0 animated parts).
// Every road/non-road hex boundary gets a crisp pale "road edge" rim (with a soft dark under-rim so it reads on bright tiles),
// drawn above the tiles and below towers/enemies (portrait + landscape).
function roadEdgeSegments(){
 const out=[],SI=[0,5,4,3,2,1];
 for(const t of tiles){
  if(!t.road)continue;
  const v=viewPoint(t.x,t.y),p=hexPts(v.x,v.y),c=t.c,r=t.r,up=c%2===0?1:0;
  const nb=[[c-1,r-up],[c,r-1],[c+1,r-up],[c+1,r+(1-up)],[c,r+1],[c-1,r+(1-up)]];
  for(let j=0;j<6;j++){
   const s=landscapeView?SI[j]:j,q=nb[s],n=tilesByKey.get(key(q[0],q[1]));
   if(n&&n.road)continue;
   out.push([p[j][0],p[j][1],p[(j+1)%6][0],p[(j+1)%6][1]]);
  }
 }
 return out;
}
function drawPathFlow(){
 if(!path||path.length<2)return;
 const edges=roadEdgeSegments();if(!edges.length)return;
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 const trace=()=>{ctx.beginPath();for(const e of edges){ctx.moveTo(e[0],e[1]);ctx.lineTo(e[2],e[3])}};
 ctx.globalAlpha=.45;ctx.strokeStyle='#33241a';ctx.lineWidth=5;trace();ctx.stroke();
 ctx.globalAlpha=.94;ctx.strokeStyle='#fff3d2';ctx.lineWidth=2.4;trace();ctx.stroke();
 ctx.restore();
}
// v39: smooth real-pixel elliptical range ring — soft glowing ellipse (perspective-aware), bright outline, inner ring + rotating ticks.
// Replaces the v30–v38 hex-tile glow fills.
function drawRangeTiles(t){
 const r=towerRange(t),col=TYPES[t.type].color,c=viewPoint(t.tile.x,t.tile.y),rx=landscapeView?r*LAND_Y:r,ry=landscapeView?r:r*.8;
 ctx.save();ctx.lineJoin='round';
 ctx.globalAlpha=.16;ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(c.x,c.y,rx,ry,0,0,Math.PI*2);ctx.fill();
 ctx.globalAlpha=.45;ctx.shadowColor=col;ctx.shadowBlur=12;ctx.beginPath();ctx.ellipse(c.x,c.y,rx,ry,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
 ctx.globalAlpha=.94;ctx.strokeStyle=col;ctx.lineWidth=2.8;ctx.beginPath();ctx.ellipse(c.x,c.y,rx,ry,0,0,Math.PI*2);ctx.stroke();
 ctx.globalAlpha=.42;ctx.lineWidth=1.5;ctx.setLineDash?.([5,6]);ctx.beginPath();ctx.ellipse(c.x,c.y,rx*.62,ry*.62,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash?.([]);
 ctx.globalAlpha=.75;for(let i=0;i<8;i++){const an=i*Math.PI/4+elapsed*.25,ux=Math.cos(an),uy=Math.sin(an);line(c.x+ux*rx*.93,c.y+uy*ry*.93,c.x+ux*rx*1.045,c.y+uy*ry*1.045,col,1.8)}
 ctx.restore();
}
// v29: nearest hex centre decides first — the castle only answers inside its own tile, so the empty tile
// right above/beside the castle is always selected instead of being stolen by the tall castle hit box.
function nearestHexTile(px,py){
 let best=null,min=Infinity;
 for(const t of tiles){const dx=Math.abs(px-t.x),dy=Math.abs(py-t.y);if(dx<=RX&&dy<=RY&&dx/RX+dy/(2*RY)<=1.0001){const d=dx*dx+dy*dy;if(d<min){best=t;min=d}}}
 return best;
}
// ── v48: 타일↔화면 좌표 정확한 역함수 (렌더 좌표계와 1px 오차 없이 일치 — 클릭 어긋남 수정) ──
function tileAtWorldPoint(wx,wy){return nearestHexTile(wx,wy)}
function tileToView(tile){return viewPoint(tile.x,tile.y)}
function viewToTile(vx,vy){const wp=landscapeView?worldPoint(vx,vy):{x:vx,y:vy};return tileAtWorldPoint(wp.x,wp.y)}
function clientToView(clientX,clientY,rect,vw=viewWidth(),vh=viewHeight()){const sc=Math.min(rect.width/vw,rect.height/vh),ox=(rect.width-vw*sc)/2,oy=(rect.height-vh*sc)/2;return {x:(clientX-rect.left-ox)/sc,y:(clientY-rect.top-oy)/sc}}
function viewToClient(vx,vy,rect,vw=viewWidth(),vh=viewHeight()){const sc=Math.min(rect.width/vw,rect.height/vh),ox=(rect.width-vw*sc)/2,oy=(rect.height-vh*sc)/2;return {x:rect.left+ox+vx*sc,y:rect.top+oy+vy*sc}}
function tileToScreen(tile,rect,vw=viewWidth(),vh=viewHeight()){const p=tileToView(tile);return viewToClient(p.x,p.y,rect,vw,vh)}
function screenToTile(clientX,clientY,rect,vw=viewWidth(),vh=viewHeight()){const v=clientToView(clientX,clientY,rect,vw,vh);return viewToTile(v.x,v.y)}
function selectGround(px,py){const t=nearestHexTile(px,py);if(t)selectTile(t)}
function clickTile(px,py){
 const hex=nearestHexTile(px,py);if(hex){selectTile(hex);return}
 const c=path.at(-1),cx=Math.abs(px-castleDrawPos(c).x),cy=py-c.y;
 if(cx<=33&&cy>=24&&cy<=48){selectCastle();return}
 for(const t of [...towers].sort((a,b)=>b.tile.y-a.tile.y)){const dx=Math.abs(px-t.tile.x),dy=py-t.tile.y;if(dx<=17&&dy>=-(27+t.level*8+17)&&dy<=7){selectTile(t.tile);return}}
}
function clickViewTile(px,py){
 const wp=landscapeView?worldPoint(px,py):{x:px,y:py};
 const hex=nearestHexTile(wp.x,wp.y);if(hex){selectTile(hex);return}
 if(!landscapeView){
  const c=path.at(-1),cx=Math.abs(px-castleDrawPos(c).x),cy=py-c.y;
  if(cx<=33&&cy>=24&&cy<=48){selectCastle();return}
  for(const t of [...towers].sort((a,b)=>b.tile.y-a.tile.y)){const dx=Math.abs(px-t.tile.x),dy=py-t.tile.y;if(dx<=17&&dy>=-(27+t.level*8+17)&&dy<=7){selectTile(t.tile);return}}
  return;
 }
 const a=artScale(),c=path.at(-1),cp=viewPoint(c.x,c.y);
 const objects=[{tile:c,p:cp,castle:true},...towers.map(t=>({tile:t.tile,p:viewPoint(t.tile.x,t.tile.y),tower:t}))].sort((p,q)=>q.p.y-p.p.y);
 for(const o of objects){const dx=Math.abs(px-o.p.x)/a,dy=(py-o.p.y)/a;
  if(o.castle?(dx<=26&&dy>=-40&&dy<=20):(dx<=20&&dy>=-(27+o.tower.level*8+(o.tower.type==='frost'?38:20))&&dy<=11)){selectTile(o.tile);return}
 }
}
canvas.addEventListener('pointerup',e=>{
 if(Date.now()-resultTransitionAt<500)return; /* v55 C6 전환 직후 클릭 무시 */
 if(!canPlay()||resultKind)return;const rect=canvas.getBoundingClientRect();const v=clientToView(e.clientX,e.clientY,rect);
 clickViewTile(v.x,v.y)
});
document.querySelectorAll('[data-tower]').forEach(b=>b.onclick=()=>{if(selectedTile){build(selectedTile,b.dataset.tower);return}const type=b.dataset.tower;if(cardPick&&selectedType===type){cardPick=false;say('건설을 취소했습니다');sync();return}selectedCastle=false;selectedTower=null;selectedDeco=null;selectedType=type;cardPick=true;say(`${TYPES[type].name} · 빈 타일을 눌러 건설하세요`);sync()});$('castleSelect').onclick=selectCastle;const cancelBuildBtn=$('cancelBuild');if(cancelBuildBtn)cancelBuildBtn.onclick=()=>{selectedTile=null;say('건설을 취소했습니다');sync()};$('nextWave').onclick=nextWaveClick;const pzBtn=$('pauseBtn');if(pzBtn)pzBtn.onclick=togglePause;$('autoBuild').onclick=toggleAutoBuild;$('autoSkill').onclick=toggleAutoSkill;$('batchUpgrade').onclick=batchUpgrade;const rpBtn=$('repairBtn');if(rpBtn)rpBtn.onclick=()=>repairTower();const rfbBtn=$('reinforceBtn');if(rfbBtn)rfbBtn.onclick=()=>reinforceTower();const rhBtn=$('resultHeroUpgrade');if(rhBtn)rhBtn.onclick=openHeroUpgrade;const tmWrap=$('targetModes');if(tmWrap&&tmWrap.addEventListener)tmWrap.addEventListener('click',e=>{const b=e.target?.closest?.('[data-mode]');if(!b)return;if(b.id==='targetCycle'||b.dataset?.cycle!==undefined)cycleTargetMode();else setTargetMode(b.dataset.mode)});const contBtn=$('continueBtn');if(contBtn)contBtn.onclick=()=>continueGame();const cArrowL=$('combatArrowL'),cArrowR=$('combatArrowR'),cScroll=$('combatScroll');if(cArrowL)cArrowL.onclick=()=>{try{cScroll?.scrollBy({left:-140,behavior:'smooth'})}catch{}};if(cArrowR)cArrowR.onclick=()=>{try{cScroll?.scrollBy({left:140,behavior:'smooth'})}catch{}};const hList=$('historyList');if(hList&&hList.addEventListener)hList.addEventListener('click',e=>{const b=e.target?.closest?.('.h-share');if(b)shareHistoryEntry(Number(b.dataset.idx||0))});$('speed').onclick=()=>{speed=speed===1?2:speed===2?3:1;sync()};$('upgradeBtn').onclick=()=>{if(selectedCastle){upgradeCastle();return}if(selectedDeco){removeDeco(selectedDeco);return}upgradeTower(selectedTower)};$('sellTower').onclick=requestSellTower;$('closeUpgrade').onclick=()=>{selectedTower=null;selectedCastle=false;selectedDeco=null;sellConfirm=0;say('선택을 해제했습니다');sync()};for(const k of ['burst','freeze','santa','rudolph','dragon']){const b=$(k);if(b)b.onclick=()=>useSkill(k)}$('help').onclick=()=>{closeMenu();clearNextStageCountdown();clearRetryCountdown();modalPause();$('helpOverlay').style.display='flex'};$('closeHelp').onclick=()=>{modalResume();$('helpOverlay').style.display='none'};$('historyBtn').onclick=openHistory;if($('closeHistory'))$('closeHistory').onclick=closeHistory;if($('closeHistoryX'))$('closeHistoryX').onclick=closeHistory;if($('menuChangelog'))$('menuChangelog').onclick=openChangelog;if($('closeChangelog'))$('closeChangelog').onclick=closeChangelog;if($('closeChangelogX'))$('closeChangelogX').onclick=closeChangelog;$('menuStagePicker').onclick=()=>openStagePicker(true);const startTodayDaily=()=>{closeMenu();clearNextStageCountdown();enterDaily(todayStr())};if($('menuDaily'))$('menuDaily').onclick=startTodayDaily;if($('stageDaily'))$('stageDaily').onclick=startTodayDaily;$('menuRestart').onclick=()=>{closeMenu();confirmRestart()};if($('bossSlowToggle'))$('bossSlowToggle').onclick=toggleBossAutoSlow;$('heroUpgradeBtn').onclick=openHeroUpgrade;$('closeHero').onclick=closeHeroUpgrade;$('closeHeroX').onclick=closeHeroUpgrade;const heroListEl=$('heroList');if(heroListEl&&heroListEl.addEventListener)heroListEl.addEventListener('click',e=>{const b=e.target?.closest?.('[data-hero-btn]');if(b&&!b.disabled)upgradeHero(b.dataset.heroBtn)});$('restart').onclick=()=>confirmRestart();$('resultPrimary').onclick=primaryResult;$('retry').onclick=()=>confirmRestart();$('endlessBtn').onclick=beginEndless;$('stagePickerBtn').onclick=openStagePicker;$('closeStagePicker').onclick=closeStagePicker;$('stagePicker').addEventListener('click',e=>{if(e.target===$('stagePicker'))closeStagePicker()});for(let i=0;i<MAPS.length;i++)$('stage'+i).onclick=()=>reset(i);$('share').onclick=async()=>{clearNextStageCountdown();clearRetryCountdown();let text=buildShareText();try{if(navigator.share){await navigator.share({title:'룬의 성채',text});$('shareStatus').textContent=''}else if(navigator.clipboard){await navigator.clipboard.writeText(text);$('shareStatus').textContent='기록을 복사했습니다'}else{$('shareStatus').textContent=text}}catch{if(!navigator.share)$('shareStatus').textContent=text}};
let uiTimer=0;function loop(time){let frame=Math.min(.05,Math.max(0,(time-(lastFrame||time))/1000));lastFrame=time;if(bossKillFx)advanceBossKill(frame);tickComboBanner(frame);tickAchToast(frame);tickNoticePunch(frame);tickHeroToast(frame);tickCatchupToast(frame);tickHeroCutin(frame);if(buildNudgeT>0)buildNudgeT=Math.max(0,buildNudgeT-frame);if(celebrationT>0)celebrationT=Math.max(0,celebrationT-frame);if(!paused&&!userPaused){const ts=bossKillFx?bossKillTimeScale(bossKillFx.t):speed;let dt=frame*ts;while(dt>0){let step=Math.min(dt,.033);tick(step,step/ts);dt-=step}} /* v49: step/ts = 실제 시간(unscaled) — 배너·예고·중요 안내는 3배속에서도 정속 */draw();uiTimer+=frame;if(uiTimer>.12){sync();uiTimer=0}requestAnimationFrame(loop)}
function renderTowerPreviews(){if(typeof window==='undefined')return;const boardContext=ctx;for(const type of Object.keys(TYPES)){const preview=$('preview-'+type);if(!preview||!preview.getContext)continue;try{ctx=preview.getContext('2d');if(!ctx)continue;ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,90,90);drawTower({tile:{x:45,y:75},type,level:1,aim:-.4})}catch{}finally{ctx=boardContext}}}
const urlChallenge=parseChallenge(typeof location!=='undefined'?location.search:'');challengeScore=urlChallenge.score;challengeMap=urlChallenge.map;
if(challengeScore>0||challengeMap!==null)challengeSeed=((Math.imul(challengeScore||1,2654435761)^((challengeMap??0)+1)*40503^0x9e3779b9)>>>0);
urlChallengeSeed=challengeSeed;if(urlChallenge.daily){dailyDate=urlChallenge.daily;dailySeed=dailySeedFor(dailyDate);challengeSeed=dailySeed}
const combatScrollEl=$('combatScroll');if(combatScrollEl&&combatScrollEl.addEventListener)combatScrollEl.addEventListener('scroll',updateToolbarFade,{passive:true});
layoutCanvas();
reset(urlChallenge.daily?dailyMapFor(urlChallenge.daily):(challengeMap!==null?challengeMap:mapIndex),{init:true,daily:!!urlChallenge.daily});renderAchievements();renderChangelog();preloadSprites();renderTowerPreviews();refreshOrientation();syncDragonButton();
// v40: 저장된 진행본(rune-bastion-save)이 없으면 첫 진입 시 단계 선택 팝업을 바로 띄워 1~7단계 중 선택하게 한다
let firstRunNoSave=false;try{firstRunNoSave=!(challengeScore>0||challengeMap!==null||urlChallenge.daily)&&!localStorage.getItem(SAVE_KEY)}catch{}
if(firstRunNoSave)openStagePicker(true);
if(typeof window!=='undefined'){window.addEventListener('resize',refreshOrientation,{passive:true});window.addEventListener('orientationchange',refreshOrientation,{passive:true});window.addEventListener('resize',updateToolbarFade,{passive:true})}
// v40 내부 호환(테스트/구 스크립트): 단일 autoMode 접근자 — 브라우저 DOM에는 v40부터 자동 버튼이 #autoBuild/#autoSkill 둘로 나뉘어 있다
try{Object.defineProperty(globalThis,'autoMode',{configurable:true,get(){return autoBuild||autoSkill},set(v){autoBuild=autoSkill=!!v;autoTick=(autoBuild||autoSkill)?AUTO_INTERVAL:0}})}catch{}
if($('autoBtn')&&!$('autoBtn').onclick)$('autoBtn').onclick=toggleAutoBuild;if($('autoToggle')&&!$('autoToggle').onclick)$('autoToggle').onclick=toggleAutoBuild;
requestAnimationFrame(loop);
