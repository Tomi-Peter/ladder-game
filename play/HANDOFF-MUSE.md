# 룬의 성채 (Rune Bastion) 개발 인수인계 프롬프트 — 2026-12-26 최신 기준

너는 이제부터 모바일 웹 헥사 타워 디펜스 게임 **「룬의 성채 (Rune Bastion)」**의 개발·QA·밸런스·배포를 전담한다. 아래 현황, 확정 명세, 작업 원칙을 모두 읽고 이어서 진행해라.

---

## 1. 저장소 · 배포 · 구조
- **GitHub Repo**: `Tomi-Peter/ladder-game`
- **배포 브랜치**: `gh-pages`
- **게임 경로**: `play/` (`index.html`, `game.js`, `test.cjs`, `sprites/`, `audio/`, `README.md`, `ROADMAP.md`, `og-preview.png`, `HANDOFF-MUSE.md`) — 파일·에셋 전체 위치와 URL은 아래 **1-1** 참조
- **라이브 URL**: `https://tomi-peter.github.io/ladder-game/play/`
- **로컬 워크스페이스 기준**: `ladder-game-pages/play/`
- **현재 배포/진행 상태 (2026-12-26 14:30 KST 기준)**:
  - **라이브 배포 완료**: **`v=54`** (커밋 `33df233`, Pages `built`, `node test.cjs` 225 PASS × 2) — 7단계(`8×11`) `enumWideLanes()` 가운데 열(`col 3~4`) 개방(랜덤 `center 50 / other 72`, 40시드 29~33회 통과·26~34종·직선≤2·`hexDist≥2`), `autoPrimeSpots()` 최대 사거리(`AUTO_PRIME_RANGE=112`) 확대, `autoBonusChestTick` 자동 열기 유지(일반 상자는 탭 전용) + 단계별 건설 우선 목표 `[6, 6, 8, 8, 15, 6, 7]` (60시드 승률 5단계 `77%` · 6단계 `78%` · 7단계 `77%`).
  - **이전 라이브 기준**: `v=53` (커밋 `67c230c`, 223 PASS × 2)
  - **준비된 신규 에셋**: `play/sprites/tower-ballista-v55.png` (깃헙 `gh-pages`에 업로드 완료 · 기존 `화염 포탑 · 룬 저격탑`과 동일 3D 페인터리 화풍의 **수정 발리스타 타워**, `742×993` 투명 RGBA — **사용자 승인 완료**, `v=55`에서 교체 예정!)

## 1-1. GitHub `Tomi-Peter/ladder-game` (`gh-pages`) 오브젝트 위치 전체 목록 (2026-12-26 기준 · 실제 `ls` 결과)

- **저장소 경로 접두어**: `play/` (아래 표의 모든 경로는 `Tomi-Peter/ladder-game` 레포 `gh-pages` 브랜치 루트 기준)
- **GitHub blob URL 베이스**: `https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/` + 저장소 경로
  - 예: `play/game.js` → https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/game.js
- **GitHub raw URL 베이스**: `https://raw.githubusercontent.com/Tomi-Peter/ladder-game/gh-pages/` + 저장소 경로
  - 예: `play/sprites/tower-ballista-v55.png` → https://raw.githubusercontent.com/Tomi-Peter/ladder-game/gh-pages/play/sprites/tower-ballista-v55.png
- **GitHub Pages 라이브 URL 베이스**: `https://tomi-peter.github.io/ladder-game/` + 저장소 경로 (게임 진입점 `play/index.html` → https://tomi-peter.github.io/ladder-game/play/)
  - 예: `play/sprites/tower-ballista-v55.png` → https://tomi-peter.github.io/ladder-game/play/sprites/tower-ballista-v55.png
- **로컬 워크스페이스 대응 경로**: `ladder-game-pages/` = 레포 루트, `ladder-game-pages/play/` = `play/`

### `play/` 루트 (핵심 파일 7개 + 폴더 2개: `sprites/`·`audio/`)

| 파일 (저장소 경로) | 크기 | GitHub blob URL |
|---|---|---|
| `play/index.html` | 107,826 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/index.html |
| `play/game.js` | 412,672 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/game.js |
| `play/test.cjs` | 704,925 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/test.cjs |
| `play/README.md` | 70,743 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/README.md |
| `play/ROADMAP.md` | 1,940 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/ROADMAP.md |
| `play/og-preview.png` | 361,879 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/og-preview.png |
| `play/HANDOFF-MUSE.md` | (이 문서) | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/HANDOFF-MUSE.md |

### `play/audio/` (효과음·BGM 5개)

| 파일 (저장소 경로) | 크기 | GitHub blob URL |
|---|---|---|
| `play/audio/arrow.mp3` | 4,076 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/audio/arrow.mp3 |
| `play/audio/bgm.mp3` | 236,713 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/audio/bgm.mp3 |
| `play/audio/blast.mp3` | 9,836 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/audio/blast.mp3 |
| `play/audio/build.mp3` | 4,940 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/audio/build.mp3 |
| `play/audio/reward.mp3` | 10,412 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/audio/reward.mp3 |

### `play/sprites/` (전체 64개 PNG — 2026-12-26 `ls` 기준 전수)

| 파일 (저장소 경로) | 크기 | GitHub blob URL |
|---|---|---|
| `play/sprites/boss-abyss.png` | 148,247 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss-abyss.png |
| `play/sprites/boss-b.png` | 66,759 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss-b.png |
| `play/sprites/boss-golem-b.png` | 187,459 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss-golem-b.png |
| `play/sprites/boss-golem-f0.png` | 128,988 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss-golem-f0.png |
| `play/sprites/boss-golem-f1.png` | 126,367 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss-golem-f1.png |
| `play/sprites/boss-golem-f2.png` | 129,042 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss-golem-f2.png |
| `play/sprites/boss-golem-f3.png` | 126,456 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss-golem-f3.png |
| `play/sprites/boss-golem.png` | 187,087 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss-golem.png |
| `play/sprites/boss-lich-b.png` | 129,140 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss-lich-b.png |
| `play/sprites/boss-lich-f0.png` | 97,644 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss-lich-f0.png |
| `play/sprites/boss-lich-f1.png` | 95,955 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss-lich-f1.png |
| `play/sprites/boss-lich-f2.png` | 96,351 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss-lich-f2.png |
| `play/sprites/boss-lich-f3.png` | 94,878 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss-lich-f3.png |
| `play/sprites/boss-lich.png` | 127,649 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss-lich.png |
| `play/sprites/boss.png` | 65,813 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/boss.png |
| `play/sprites/breath.png` | 255,761 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/breath.png |
| `play/sprites/castle.png` | 141,758 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/castle.png |
| `play/sprites/chest.png` | 91,270 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/chest.png |
| `play/sprites/dragon-fire.png` | 127,475 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/dragon-fire.png |
| `play/sprites/dragon-lightning.png` | 130,248 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/dragon-lightning.png |
| `play/sprites/dragon.png` | 121,317 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/dragon.png |
| `play/sprites/enemy-healer.png` | 73,615 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/enemy-healer.png |
| `play/sprites/enemy-knight.png` | 91,982 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/enemy-knight.png |
| `play/sprites/enemy-shield.png` | 81,651 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/enemy-shield.png |
| `play/sprites/gate.png` | 121,598 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/gate.png |
| `play/sprites/goblin.png` | 110,969 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/goblin.png |
| `play/sprites/grunt-b.png` | 77,152 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/grunt-b.png |
| `play/sprites/grunt-f0.png` | 65,630 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/grunt-f0.png |
| `play/sprites/grunt-f1.png` | 61,563 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/grunt-f1.png |
| `play/sprites/grunt-f2.png` | 65,867 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/grunt-f2.png |
| `play/sprites/grunt-f3.png` | 62,377 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/grunt-f3.png |
| `play/sprites/grunt.png` | 78,425 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/grunt.png |
| `play/sprites/icon-dragon-fire.png` | 61,012 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/icon-dragon-fire.png |
| `play/sprites/icon-dragon-lightning.png` | 57,102 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/icon-dragon-lightning.png |
| `play/sprites/icon-dragon.png` | 46,491 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/icon-dragon.png |
| `play/sprites/rock.png` | 68,748 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/rock.png |
| `play/sprites/rudolph-b.png` | 72,244 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/rudolph-b.png |
| `play/sprites/rudolph-f0.png` | 62,574 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/rudolph-f0.png |
| `play/sprites/rudolph-f1.png` | 58,577 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/rudolph-f1.png |
| `play/sprites/rudolph-f2.png` | 63,299 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/rudolph-f2.png |
| `play/sprites/rudolph-f3.png` | 57,528 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/rudolph-f3.png |
| `play/sprites/rudolph.png` | 69,915 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/rudolph.png |
| `play/sprites/runner-b.png` | 82,015 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/runner-b.png |
| `play/sprites/runner-f0.png` | 74,196 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/runner-f0.png |
| `play/sprites/runner-f1.png` | 71,352 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/runner-f1.png |
| `play/sprites/runner-f2.png` | 74,216 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/runner-f2.png |
| `play/sprites/runner-f3.png` | 71,443 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/runner-f3.png |
| `play/sprites/runner.png` | 81,856 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/runner.png |
| `play/sprites/santa.png` | 125,484 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/santa.png |
| `play/sprites/slash.png` | 162,708 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/slash.png |
| `play/sprites/tank-b.png` | 110,456 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/tank-b.png |
| `play/sprites/tank-f0.png` | 88,508 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/tank-f0.png |
| `play/sprites/tank-f1.png` | 88,237 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/tank-f1.png |
| `play/sprites/tank-f2.png` | 87,708 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/tank-f2.png |
| `play/sprites/tank-f3.png` | 87,276 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/tank-f3.png |
| `play/sprites/tank.png` | 112,954 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/tank.png |
| `play/sprites/tomb.png` | 85,499 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/tomb.png |
| `play/sprites/totem.png` | 57,208 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/totem.png |
| `play/sprites/tower-archer.png` | 74,820 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/tower-archer.png |
| `play/sprites/tower-ballista-v55.png` | 1,023,090 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/tower-ballista-v55.png |
| `play/sprites/tower-cannon.png` | 107,349 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/tower-cannon.png |
| `play/sprites/tower-frost.png` | 82,266 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/tower-frost.png |
| `play/sprites/tower-sniper.png` | 60,567 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/tower-sniper.png |
| `play/sprites/trees.png` | 63,070 B | https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/trees.png |

- **`v=55` 신규 승인 타워 에셋 (현재는 파일만 업로드, 게임 코드 미연결)**: `play/sprites/tower-ballista-v55.png` — https://github.com/Tomi-Peter/ladder-game/blob/gh-pages/play/sprites/tower-ballista-v55.png · 라이브 https://tomi-peter.github.io/ladder-game/play/sprites/tower-ballista-v55.png · raw https://raw.githubusercontent.com/Tomi-Peter/ladder-game/gh-pages/play/sprites/tower-ballista-v55.png
- **현재 `v=54` 라이브에서 쓰는 타워 4종 스프라이트**: `tower-archer.png`(수정 궁수 · `v=55`에서 `tower-ballista-v55.png`로 교체 예정), `tower-frost.png`(서리 첨탑), `tower-cannon.png`(화염 포탑), `tower-sniper.png`(룬 저격탑)
- **주요 오브젝트·보스·영웅 스프라이트(모두 위 표와 동일 디렉터리)**: `castle.png`, `gate.png`, `chest.png`, `tomb.png`, `totem.png`, `goblin.png`, `rock.png`, `trees.png`, `boss.png`, `boss-b.png`, `boss-abyss.png`, `boss-golem.png`/`boss-golem-b.png`/`boss-golem-f0~f3.png`, `boss-lich.png`/`boss-lich-b.png`/`boss-lich-f0~f3.png`, `dragon.png`, `dragon-fire.png`, `dragon-lightning.png`, `breath.png`, `santa.png`, `rudolph.png`/`rudolph-b.png`/`rudolph-f0~f3.png`, `grunt.png`/`-b`/`-f0~f3`, `runner.png`/`-b`/`-f0~f3`, `tank.png`/`-b`/`-f0~f3`, `enemy-knight.png`, `enemy-shield.png`, `enemy-healer.png`, `slash.png`, `icon-dragon.png`, `icon-dragon-fire.png`, `icon-dragon-lightning.png`
- **GitHub 오브젝트 존재 검증 명령**: `curl -sI https://raw.githubusercontent.com/Tomi-Peter/ladder-game/gh-pages/play/sprites/tower-ballista-v55.png` → `HTTP/2 200`, `curl -sI https://tomi-peter.github.io/ladder-game/play/HANDOFF-MUSE.md` → `HTTP/2 200`


## 2. 게임 핵심 스펙 (현재 기준)
- **스테이지 & 그리드**: 7단계 점진 확장
  - `1~5단계`: `6×9` (54타일)
  - `6단계`: `7×10` (70타일)
  - `7단계`: `8×11` (88타일)
- **웨이브 수**: `STAGE_WAVES = [3, 4, 5, 6, 7, 8, 10]` (각 단계 마지막 웨이브 보스 보장)
- **해금 구조**:
  - `1~4단계`: 기본 디펜스 (`💎 보석`·`영웅 강화`·`싱크홀`·`저주 토템`·`해골 무덤` 미해금)
  - **`5단계+` 일괄 해금**: `Lv.5` 강화 · `쌍관문` · `💎 보석` / `영웅 강화` · `🕳️ 싱크홀` · `🔮 저주 토템` · `💀 해골 무덤`
  - **관문 경로 규칙**:
    - 전 단계 **3칸 이상 일직선 금지** (`routeMaxStraight <= 2`)
    - `5·6단계`: 쌍관문 → 곡선 **Y자 합류** (1갈래)
    - `7단계`: 쌍관문 → **성채 앞까지 분리된 곡선 두 갈래** (`hexDist >= 2`, `col 3~4` 가운데 열까지 랜덤 사용)
    - **매 판 랜덤 유지** (고정 경로 금지, 직전 판과 연속 중복 방지)
- **타워 4종 (가격 위계)**:
  - `수정 궁수 (arrow)` **45G** (기본 · 단일 연사) → `v=55`에서 **`수정 발리스타` 스프라이트 교체** 예정
  - `서리 첨탑 (frost)` **65G** (감속)
  - `화염 포탑 (cannon)` **75G** (범위 폭발 · 최대 **4기** 상한 `CANNON_MAX_TARGETS=4`)
  - `룬 저격탑 (sniper)` **100G** (장거리 · 보스 **`×1.5`** 추가 피해)
- **보너스/오브젝트**:
  - `🎁 대박 보물상자` (기존 황금 고블린 전면 교체 · 탭 즉시 `+220G · 💎 +2`(5단계+))
  - `보물상자` (0G 즉시 열기) · `💀 해골 무덤` (6초마다 `0.55×` 꼬마 2~3마리) · `🔮 저주 토템` (주변 타워 4초 마비 · 파괴 시 `💎 +1`)
  - **천재지변**: 5단계+ **`🕳️ 싱크홀` 단일화** (낙뢰·유성·돌풍 제거 완료)
- **영웅·스킬·보석**:
  - 드래곤 3속성 순환: **`화염용 → 얼음용 → 번개용`**
  - 영웅/스킬 쿨타임: 루돌프 `30s`, 버스트/빙결/산타/드래곤 **`45s`**
  - 영웅 강화 비용(`💎`): **`30 / 60 / 120 / 200`** (결과 화면 전용)
  - `⚙` 메뉴: **`보스 등장 시 자동 1배속`** 토글 (기본 ON)
  - 배속: 1×/2×/3× 처음부터 모두 개방, **새 판·재도전·새로고침 기본값 `1×`**
- **조작**:
  - **일시정지 중 건설·강화·판매 허용** (`paused=true` 상태에서 타이머/전투만 정지)
  - **타워 선선택 → 빈 타일 즉시 건설** + 기존 타일→카드 양방향 지원

## 3. 반드시 지켜야 할 작업 원칙 (매우 중요)
1. **임의 숫자/상한 하드코딩 금지**: 밸런스 수치, 타워 개수 상한, 승률 트레이드오프, 기능 제거 등은 **절대 혼자 판단해서 조용히 넣지 말고** 실제 시뮬레이션 수치/근거와 함께 사용자에게 먼저 물어 확정해라.
2. **실제 플레이 화면까지 먼저 생각하고 코딩**: 편하게 조건을 잘라 전장 한가운데를 비우거나(구 `enumWideLanes`), 옛날 상한을 그대로 방치하는 식의 설계 실수를 하지 마라.
3. **기존 정상 기능 보존**: 수정 시 이미 통과한 기능·회귀 테스트를 깨지 마라.
4. **화풍 일관성 유지**: 신규 스프라이트는 기존 3종(`tower-cannon.png`, `tower-frost.png`, `tower-sniper.png`)의 **3D 페인터리 다크 판타지 미니어처**(어두운 석재 받침 + 황동 리벳 + 발광 코어, **캐릭터 없음 · 굵은 검은 벡터 외곽선 없음**) 화풍을 반드시 유지한다.
5. **사실·미확인 구분**: 확인 못 한 것(예: 전투 중 캡처 실패한 팝업/배너/드래곤 크기)은 정상이라고 말하지 말고 반드시 **"미확인"**으로 명시해라.
6. **배포/검증 절차**:
   - 버전업 시 `SPRITE_VERSION`, `index.html` `?v=NN`, `CHANGELOG`(최신 2~3줄 핵심 요약), `README.md` 모두 동기화
   - `node test.cjs` **2회 연속 전체 PASS** 필수
   - Playwright `390×844` 실제 화면 스크린샷 캡처 & 눈 검수(특히 **전투 중 프레임** 직접 캡처!)
   - `gh-pages` 커밋·푸시 → GitHub Pages `built` 확인 → `curl -sI .../play/game.js?v=NN` HTTP 200 확인 → `https://tomi-peter.github.io/ladder-game/play/?r=NN` 라이브 확인 후 보고
7. **메인 화면 버전 표기 금지**: 게임 메인 화면에 버전 번호를 띄우지 마라.

## 4. `v=55` 확정 백로그 (다음 작업 — 빠짐없이 구현)

### A. 신규 승인 에셋 & 진행감 (2건)
1. **`수정 발리스타` 스프라이트 교체**: `play/sprites/tower-ballista-v55.png` (깃헙 `gh-pages`에 업로드 완료) → `play/sprites/tower-archer.png`(또는 기존 arrow 스프라이트 경로에 교체) + 기존 청록 활 배지 오버레이 제거.
2. **`성채 레벨` 스테이지 계승**: 클리어 후 **다음 단계 넘어갈 때 `castleLevel` 그대로 유지** (`새 게임`·`다시 시작` 시에만 `Lv.1` 초기화).

### B. 오토 약화안 1+3 (사용자 확정 설계!)
3. **건설 속도 제한**: 오토는 준비 단계에서 한 번에 다 짓지 않고 **웨이브당 최대 1~2기**로 나눠 건설(초반 누수·수동 개입 구간 확보).
4. **강화 수동 분리**: 오토는 **건설만 담당**. **타워 강화·성채 강화·`일괄 강화` 버튼은 수동 전용**으로 완전 분리!
   - 적용 후 실측 보고 필수: `2~4단계 누수 발생 여부` · `오토 방치 패배 / 수동 개입 승리` · `6~7단계 후반 체감 난이도`.

### C. v53 플레이 QA 최우선 버그 (5건)
5. **#1 단계 전환 완전 초기화 + 골드 설명**: 이전 단계 타워·상자·토스트가 남는지(또는 오토 즉시 재건설인지) 원인 규명·완전 초기화 + 새 단계 진입 시 `새 단계 시작 · 기본 골드 NG` 안내.
6. **결과 모달 `수동 클릭` 전환**: 5초 자동 전환 제거 + 큼직한 `다음 단계` / `다시 도전` 버튼 + **전환 직후 `500ms` 클릭 무시 가드**(클릭 샘 0%).
7. **오늘의 챌린지 표기 불일치 수정**: 설치 기수·골드·저격 가격(카드/실제) 동기화 + **달력 아이콘 `17` 고정 → 오늘 날짜/배지**.
8. **`다시 시작` 확인창 추가** (오탭 방지).
9. **설정·기록·도움말·업데이트 내역 모달 열릴 때 전투 자동 일시정지** (닫으면 복귀).

### D. 텍스트·박스·정렬·UI 폴리시 (전수)
10. **도움말 모달**: 닫기 버튼 하단 테두리 잘림 수정 · `word-break: keep-all`(`"지켜/라!"` 방지) · 정렬 통일 · 이모지 타원 찌그러짐 수정.
11. **스킬/영웅 버튼**: 4개 스킬 + 영웅 버튼에 **이름 텍스트** 명확히 표시(비용·쿨타임만 보이는 상태 해소).
12. **보석 HUD 고정 자리**: 1~4단계 미해금 숨김은 유지하되, 5단계 해금 순간에도 골드·점수 위치가 안 밀리게 레이아웃 고정.
13. **설정 메뉴 컴팩트화**: 화면 오른쪽 절반 이상 차지·버튼 9개 세로 나열·좌측 쏠림 해소, 모든 항목 여백 리듬 통일.
14. **토스트 분리**: 하단 안내 제목 자리를 덮어쓰지 않고 **별도 박스**로 띄우고 **`스킬 오토` 버튼을 가리지 않게** 배치.
15. **타워 카드 정렬 통일**: 색 밴드 높이 통일(현재 궁수 전체/화염 절반/서리 1/3/저격 얇은 띠), 아이콘 크기/세로 중앙 정렬, 가격 칩 고정 폭.
16. **좌우 원형 버튼 가독성**: 반투명도 낮춰(불투명↑) 뒤 타일/나무와 겹쳐도 `"강화 49G"` 대비 확보 + 두 줄 여백 확보.
17. **성채·관문 라벨 정리**: 성채 라벨 폭 글자 맞춤+중앙 정렬, 오토 **성채 뒤(가림 영역) 건설 금지**, 관문 라벨 반투명 배경 박스 추가.
18. **단계 선택 카드 통일**: `01~04` 여백 정리, `07` 최고점 위치를 다른 카드(`좌하단`)와 통일, 총 최고점 알약↔닫기 `×` 간격 확보.
19. **기록/업데이트 모달**: 마지막 카드 하단 잘림 수정 · 스크롤 힌트 추가 · `word-break: keep-all`(`"영/웅"`, `"일/시정지"` 방지).
20. **자잘한 마감**: HUD 골드·점수 라벨/숫자 기준선 정렬, 성채 체력·웨이브 높이 통일, 타워 방향 배지 원 안으로 정리(가장자리 잘림 방지), 결과 모달 `"점"` 기준선 맞춤, 성채 강화 중복 제목 제거, 영웅 패널 쿨타임 헤더 **`30/45초`** 정정 + `"고정"` 한 단어 줄바꿈 수정, 타워 0기 안내 문구 순서(`타일 먼저 vs 카드 먼저`) 일치, 골드 보정 표기(`+30%→+15%→+75%`) 직관화.

### E. 밸런스 확인 & 전투 중 실측 캡처 (필수!)
21. **스킬 비용 곡선 점검**: 제시값(`35→50→70G`)과 실제값(`30→35→…→50G`) 불일치 해소/명확 안내.
22. **1단계 수동 난이도 의도 확인** (성채 20→9 체감) & **7단계 골드 과잉(`2,040G` 잔여)** 진단·제안.
23. **Playwright 전투 중 프레임 직접 캡처 증빙**:
    - **드래곤 날개 폭 `2.5칸` · 산타 `1.5칸`** 타일 폭 대비 픽셀 실측!
    - **데미지·`CRIT!`·`+골드` 합산/상한(12개)** & **후반 이펙트 투명도** 실제 화면 캡처
    - **`WAVE`/`BOSS INCOMING!`/`성채 피해!`/`COMBO!` 배너** 겹침 여부 확인
    - **화염 포탑 최대 4기** · **룬 저격탑 보스 `×1.5`** 동작 로그 검증

---
**첫 행동**: `ladder-game-pages/play/`는 이미 **`v=54`(`33df233`, Pages `built`, 225 PASS × 2)**까지 배포 완료 상태다. `git status`/`git log -n 3`로 확인한 뒤, 곧바로 **`v=55`** 구현 계획을 사용자에게 짧게 브리핑(확인 필요한 밸런스 수치는 먼저 물어보고 확정!)하고 작업에 착수해라.
