// 10차 묶음 1: 무기 표와 총알 계산 (서버·화면 공용). 수치는 원본에서 읽어 옮김:
//   hedgewars/uVariables.pas (Ammoz: Slot·NumPerTurn·TimeAfterTurn·각도 제한), uGearsList.pas (Boom·Radius·Health·Timer·Karma),
//   uGearsHedgehog.pas (발사 속도 xx*0.5, 미니건 0.8), uGearsHandlersMess.pas (doStepBulletWork·doStepShotgunShot·doStepMinigunWork),
//   uGearsUtils.pas (ShotgunShot·AmmoShoveImpl), uConsts.pas (cShotgunRadius 22)
// 시작 개수: 사용자 결정(2026-11-28) 샷건 무제한·데저트 이글 2·저격총 2·미니건 1 (원본 기본 구성은 이글 2·저격 2·미니건 0 → 미니건만 다름)
(function (root) {
  'use strict';
  const Sim = root.Sim || require('./sim.js');
  const INF = -1;   // 무한
  // icon: 원본 TAmmoType 번호 (Ammos_base.png 칸 = 번호-1, 세로 16칸씩), slot: 원본 메뉴 줄(F1=0), aim: arc(각도+힘) | direct(각도만)
  const AMMO = {
    bazooka: { icon: 3, slot: 0, name: '바주카', aim: 'arc', wind: true, count: INF, shots: 1, retreat: 3000, altUse: true,
      desc: '곡사: 각도와 누른 만큼의 힘으로 쏩니다. 바람을 탑니다. 닿는 곳에서 터집니다.' },
    grenade: { icon: 1, slot: 1, name: '수류탄', aim: 'arc', wind: false, count: INF, shots: 1, retreat: 3000, timer: true, altUse: true,
      desc: '곡사: 바람을 타지 않습니다. 튕기다가 1~5초 뒤 터집니다(타이머 1~5).' },
    shotgun: { icon: 5, slot: 2, name: '샷건', aim: 'direct', wind: false, count: INF, shots: 2, retreat: 3000, delay: 900,
      desc: '직사 2발: 조준한 방향으로 바로 쏩니다(힘 없음). 맞은 곳 근처 땅을 파고 최대 25 피해. 바람을 안 탑니다.' },
    deagle: { icon: 10, slot: 2, name: '데저트 이글', aim: 'direct', wind: false, count: 2, shots: 4, retreat: 3000,
      desc: '직사 4발: 땅을 조금 뚫고 지나가며 맞은 고슴도치마다 7 피해. 바람을 안 탑니다.' },
    sniper: { icon: 38, slot: 2, name: '저격총', aim: 'direct', wind: false, count: 2, shots: 2, retreat: 3000, osc: true, noMoveAfter: true,
      desc: '직사 2발: 멀리 날아갈수록 피해가 커지고 세게 밀어냅니다. 조준이 조금씩 흔들립니다. 쏜 뒤에는 못 움직입니다.' },
    minigun: { icon: 59, slot: 2, name: '미니건', aim: 'direct', wind: false, count: 1, shots: 1, retreat: 3000,
      minAngle: Math.floor(2048 / 6), maxAngle: Math.floor(5 * 2048 / 6), windup: 601, fireMs: 3451,
      desc: '연사: 누르면 0.6초 뒤 3.5초 동안 총알을 퍼붓습니다(한 발 2 피해). 쏘는 동안 위아래로 조준을 움직일 수 있습니다.' },
    // 2-가-1 이동 도구 (원본 슬롯 7 = F8). 개수는 원본 기본 구성(hwconsts.cpp cDefaultAmmoStore) 그대로: 로프 4·낙하산 2 (사용자 결정 2026-11-28: 둘 다 무제한으로 바꿈), 낙하산 2
    rope: { icon: 8, slot: 7, name: '로프', aim: 'rope', wind: false, count: INF, shots: 1, retreat: 0, minAngle: 0, maxAngle: 1024, tool: true,
      desc: '발사를 누르고 있으면 로프가 날아가 땅에 붙습니다. 좌우로 흔들고 위아래로 길이를 바꿉니다. 발사를 다시 누르면 놓고 날아가며, 공중에서 또 쏠 수 있습니다. 쓴 뒤에도 공격할 수 있습니다. 매달린 채 점프 단추를 누르면 고른 바주카나 수류탄을 떨어뜨립니다.' },
    parachute: { icon: 15, slot: 7, name: '낙하산', aim: 'none', wind: false, count: INF, shots: 1, retreat: 0, tool: true,
      desc: '떨어지는 중에 발사를 누르면 펼쳐져 천천히 내려옵니다. 바람을 타고, 좌우로 움직이며, 다시 누르면 접습니다. 쓴 뒤에도 공격할 수 있습니다.' },
    // 2-가-2 이동 도구. 슬롯·개수·조준 범위는 원본 그대로 (곡괭이·토치 슬롯 6 = F7, 순간이동·제트팩 슬롯 7 = F8; 기본 구성 곡괭이 2·토치 3·순간이동 2·제트팩 1)
    pickhammer: { icon: 6, slot: 6, name: '곡괭이', aim: 'none', wind: false, count: 2, shots: 1, retreat: 0, tool: true,
      desc: '발사를 누르면 4초 동안 발밑을 파며 내려갑니다. 좌우 단추로 조금 옮기고, 발사를 다시 누르면 멈춥니다. 옆에 있는 고슴도치는 다칩니다. 쓰고 나면 차례가 끝납니다.' },
    blowtorch: { icon: 18, slot: 6, name: '토치', aim: 'torch', wind: false, count: 3, shots: 1, retreat: 3000, minAngle: 804, maxAngle: 1327, tool: true,
      desc: '조준한 방향으로 7.5초 동안 걸으며 굴을 팝니다. 위아래로 방향을 바꾸고, 발사를 다시 누르면 멈춥니다. 앞을 막은 고슴도치를 밀어냅니다. 쓰고 나면 3초 도망 시간.' },
    teleport: { icon: 20, slot: 7, name: '순간이동', aim: 'target', wind: false, count: 2, shots: 1, retreat: 0, tool: true,
      desc: '고른 뒤 지도에서 갈 곳을 누르면(클릭·터치) 그곳으로 옮겨 갑니다. 땅 속처럼 들어갈 수 없는 곳은 안 됩니다. 쓰고 나면 차례가 끝납니다.' },
    jetpack: { icon: 39, slot: 7, name: '제트팩', aim: 'none', wind: false, count: 1, shots: 1, retreat: 3000, tool: true,
      desc: '발사를 누르면 켜집니다. 위 단추를 누를 때마다 위로, 좌우 단추를 누를 때마다 옆으로 밀어 줍니다(연료를 씀). 발사를 다시 누르거나 땅에 내려앉으면 꺼집니다. 쓴 뒤에도 공격할 수 있고, 나는 중에 점프 단추로 고른 바주카·수류탄을 떨어뜨립니다.' },
    // ---- 묶음 3 (원본 수치: uVariables.pas Ammoz, uGearsList.pas, uGearsHedgehog.pas, uGearsHandlersMess.pas) ----
    // 곡사·투척 (슬롯 F1·F2)
    mortar: { icon: 22, slot: 0, name: '박격포', aim: 'arc', fullPower: true, wind: false, count: 5, shots: 1, retreat: 3000, altUse: true,
      desc: '각도만 맞추고 누르면 항상 최대 힘으로 쏩니다. 닿으면 터지며 작은 파편 5개가 튑니다. 바람을 안 탑니다.' },
    drill: { icon: 29, slot: 0, name: '드릴 로켓', aim: 'arc', wind: true, count: 2, shots: 1, retreat: 3000, altUse: true,
      desc: '곡사: 땅에 닿으면 5초 동안 땅을 뚫고 들어가다가, 땅 밖으로 나오거나 고슴도치에 닿으면 터집니다. 날아가는 동안 바람을 탑니다.' },
    snowball: { icon: 51, slot: 0, name: '눈덩이', aim: 'arc', wind: true, count: 1, shots: 1, retreat: 0, noRoundEnd: true, altUse: true,
      desc: '곡사: 피해는 없고 맞은 고슴도치를 세게 밀어냅니다. 바람을 탑니다. 던진 뒤에도 차례가 이어집니다.' },
    cluster: { icon: 2, slot: 1, name: '집속탄', aim: 'arc', wind: false, count: 3, shots: 1, retreat: 3000, timer: true, altUse: true,
      desc: '곡사: 타이머(1~5초) 뒤 터지면서 작은 폭탄 5개가 흩어집니다. 바람을 안 탑니다.' },
    melon: { icon: 26, slot: 1, name: '수박 폭탄', aim: 'arc', wind: false, count: 0, shots: 1, retreat: 3000, timer: true, altUse: true,
      desc: '곡사: 타이머 뒤 크게 터지고 큰 조각 6개가 다시 터집니다. 처음에는 없고 상자에서 나옵니다.' },
    hellish: { icon: 27, slot: 1, name: '지옥 폭탄', aim: 'arc', wind: false, count: 0, shots: 1, retreat: 3000, altUse: true,
      desc: '곡사: 5초 뒤 아주 크게 터지며 사방에 불을 뿌립니다. 처음에는 없고 상자에서 나옵니다.' },
    molotov: { icon: 40, slot: 1, name: '화염병', aim: 'arc', wind: false, count: 1, shots: 1, retreat: 3000, altUse: true,
      desc: '곡사: 깨지는 곳에 불이 번집니다. 불은 땅을 태우고 닿은 고슴도치를 계속 다치게 합니다.' },
    gas: { icon: 44, slot: 1, name: '가스탄', aim: 'arc', wind: false, count: 1, shots: 1, retreat: 3000, timer: true, altUse: true,
      desc: '곡사: 터지면 독가스 구름이 생깁니다. 구름에 닿은 고슴도치는 중독되어 턴마다 체력 5를 잃습니다(체력 상자로 낫습니다).' },
    // 근접 (슬롯 F4)
    firepunch: { icon: 12, slot: 3, name: '화염 주먹', aim: 'none', melee: true, wind: false, count: INF, shots: 1, retreat: 3000,
      desc: '위로 솟구치며 앞의 고슴도치를 때려 30 피해를 주고 위로 띄웁니다. 땅도 뚫고 올라갑니다.' },
    whip: { icon: 13, slot: 3, name: '채찍', aim: 'none', melee: true, wind: false, count: INF, shots: 1, retreat: 3000,
      desc: '바로 앞의 고슴도치를 채찍으로 쳐서 30 피해를 주고 앞으로 밀어냅니다.' },
    bat: { icon: 14, slot: 3, name: '야구 방망이', aim: 'direct', melee: true, wind: false, count: 1, shots: 1, retreat: 5000, minAngle: 0, maxAngle: 1024, skip: 2,
      desc: '조준한 방향으로 바로 앞의 고슴도치를 세게 쳐서 날려 보냅니다(30 피해). 처음 2턴 동안은 못 씁니다.' },
    hammer: { icon: 48, slot: 3, name: '망치', aim: 'none', melee: true, wind: false, count: 1, shots: 1, retreat: 3000,
      desc: '바로 앞의 고슴도치를 내리쳐 남은 체력의 3분의 1을 빼고 땅속으로 박아 넣습니다.' },
    // 설치 (슬롯 F5)
    mine: { icon: 9, slot: 4, name: '지뢰', aim: 'none', place: true, wind: false, count: 2, shots: 1, retreat: 5000,
      desc: '발밑 앞에 지뢰를 놓습니다. 차례가 끝나면 켜지고, 고슴도치가 가까이 오면 3초 뒤 터집니다.' },
    dynamite: { icon: 11, slot: 4, name: '다이너마이트', aim: 'none', place: true, wind: false, count: 1, shots: 1, retreat: 5000,
      desc: '발밑 앞에 놓으면 5초 뒤 크게 터집니다. 놓고 얼른 도망가세요.' },
    smine: { icon: 47, slot: 4, name: '끈끈이 지뢰', aim: 'arc', wind: false, count: 0, shots: 2, retreat: 5000, altUse: true,
      desc: '곡사: 닿은 땅·벽·천장에 붙습니다. 차례가 끝나면 켜지고, 고슴도치가 가까이 오면 0.5초 뒤 터집니다. 한 턴에 2개. 처음에는 없고 상자에서 나옵니다.' },
    // 지점 지정
    airattack: { icon: 16, slot: 5, name: '공습', aim: 'target', wind: false, count: 1, shots: 1, retreat: 0, skip: 5,
      desc: '지도에서 누른 곳 위로 비행기가 지나가며 폭탄 6개를 떨어뜨립니다. 비행기는 바라보는 쪽 뒤에서 옵니다. 처음 5턴 동안은 못 씁니다.' },
    girder: { icon: 19, slot: 6, name: '대들보', aim: 'target', wind: false, count: 2, shots: 1, retreat: 0, noRoundEnd: true, util: true,
      desc: '지도에서 누른 곳에 대들보(땅)를 놓습니다. 좌우 단추로 모양(짧은·긴, 가로·세로·비스듬히 8가지)을 고릅니다. 고슴도치에서 256 안, 빈 곳에만 놓을 수 있습니다. 놓은 뒤에도 차례가 이어집니다.' },
    // 즉시 사용 (슬롯 F10)
    switch: { icon: 21, slot: 9, name: '고슴도치 바꾸기', aim: 'instant', wind: false, count: 3, shots: 1, retreat: 0, noRoundEnd: true, util: true,
      desc: '내 다른 고슴도치로 바꿉니다. 발사를 누를 때마다 다음 고슴도치로, 움직이면 그 고슴도치로 차례를 이어 갑니다.' },
    // 넘기기 (원본 amSkip, 슬롯 9 = F10): 고른 뒤 발사를 눌러야 차례가 끝남 (실수 방지). AI 는 쓰지 않음
    skip: { icon: 7, slot: 9, name: '넘기기', aim: 'instant', wind: false, count: INF, shots: 1, retreat: 0,
      desc: '아무것도 쏘지 않고 차례를 넘깁니다. 무기 창에서 고른 뒤 발사를 눌러야 넘어갑니다.' },
  };
  const ORDER = ['bazooka', 'mortar', 'drill', 'snowball', 'grenade', 'cluster', 'melon', 'hellish', 'molotov', 'gas', 'shotgun', 'deagle', 'sniper', 'minigun',
    'firepunch', 'whip', 'bat', 'hammer', 'mine', 'dynamite', 'smine', 'airattack', 'pickhammer', 'blowtorch', 'girder', 'rope', 'parachute', 'teleport', 'jetpack', 'switch', 'skip'];
  // 원본 기본 구성 (frontend-qt6/weapons.h AMMOLINE_DEFAULT_PROB·CRATE·DELAY): 상자 가중치, 상자 속 개수, 처음 몇 턴 못 씀. 무한인 무기는 상자에 안 나옴
  const CRATE = { cluster: [100, 3], pickhammer: [100, 1], rope: [200, 3], mine: [100, 1], deagle: [20, 2], dynamite: [400, 1], bat: [400, 1], parachute: [200, 1],
    airattack: [200, 1], blowtorch: [100, 2], girder: [400, 3], teleport: [200, 1], switch: [200, 1], mortar: [100, 4], melon: [600, 1], hellish: [600, 1], drill: [200, 1],
    sniper: [20, 2], jetpack: [200, 1], molotov: [200, 1], gas: [20, 1], smine: [20, 1], hammer: [20, 1], snowball: [20, 1], minigun: [600, 1] };
  const UTILITY = ['rope', 'parachute', 'teleport', 'jetpack', 'switch', 'girder'];
  // 묶음 3 새 무기·상자·맵 위 지뢰와 폭발통: 서버 판정(arms.js)은 만들었지만 화면 그리기가 아직이라 꺼 둠 (2026-11-28 사용자 지시로 중단).
  // 켜려면 ARMS_ON = true (화면 쪽 client.js 그리기와 test/arms_test.js 통과가 먼저)
  const ARMS_ON = false;
  const ARMS_NEW = ['mortar', 'drill', 'snowball', 'cluster', 'melon', 'hellish', 'molotov', 'gas', 'firepunch', 'whip', 'bat', 'hammer', 'mine', 'dynamite', 'smine', 'airattack', 'girder', 'switch'];
  if (!ARMS_ON) for (let i = ORDER.length - 1; i >= 0; i--) if (ARMS_NEW.includes(ORDER[i])) ORDER.splice(i, 1);   // 원본 ammoprop_Utility (도구 상자)
  // 로프·낙하산 개수: 방 설정 (사용자 결정 2026-11-28). 'inf' = 무제한(기본, AI 대전은 항상), 'orig' = 원본 기본 구성(로프 4, 낙하산 2)
  const ORIG_TOOL = { rope: 4, parachute: 2 };
  function startAmmo(toolMode) { const a = {}; for (const k of ORDER) a[k] = AMMO[k].count; if (toolMode === 'orig') Object.assign(a, ORIG_TOOL); return a; }

  // ---- 총알: 원본 doStepBulletWork: 한 틱에 (dx,dy) 를 100번 더함. 땅 칸을 지날 때마다 Damage+1, Health 를 넘으면 멈춤.
  //      경로에 걸린 고슴도치(반지름 9)는 한 번씩 맞음(쏜 고슴도치 제외). 땅을 지난 칸은 굴(폭 3)이 됨.
  // opts: health(이글·저격 50, 미니건 2: 미니건은 땅에 닿자마자 멈춤), stopOnLand, owner, maxTicks
  // 반환: { x, y, ticks, hits: [{ h, tick }], tunnel: [시작 x, y, dx, dy, 칸 수] 목록, end: 'land'|'water'|'out'|'spent' }
  function traceBullet(world, x, y, dx, dy, opts) {
    const L = world.land, R = Sim.HH_RADIUS, hogs = (world.hogs || []).filter(h => h.alive && h !== opts.owner);
    let dmg = 0, ticks = 0, end = 'out';
    const hits = [], hitSet = new Set(), tunnel = [];
    let run = null;
    const maxT = opts.maxTicks || 400;
    outer: for (ticks = 1; ticks <= maxT; ticks++) {
      for (let i = 0; i < 100; i++) {
        x += dx; y += dy;
        const ix = Math.round(x), iy = Math.round(y);
        if (ix < -200 || ix > L.W + 200 || iy < -3000 || iy >= L.H) { end = 'out'; break outer; }
        if (y >= (world.waterY != null ? world.waterY : L.waterY)) { end = 'water'; break outer; }
        for (const h of hogs) if (!hitSet.has(h) && (h.x - x) * (h.x - x) + (h.y - y) * (h.y - y) <= R * R) { hitSet.add(h); hits.push({ h, tick: ticks, x, y }); }
        const solid = ix >= 0 && ix < L.W && iy >= 0 && L[iy * L.W + ix] !== 0;
        if (solid) {
          if (opts.stopOnLand) { end = 'land'; break outer; }
          dmg++;
          if (L[iy * L.W + ix] === 2) { end = 'land'; break outer; }          // 부서지지 않는 땅
          if (!run) { run = [x - dx, y - dy, dx, dy, 0]; tunnel.push(run); }
          run[4]++;
          if (dmg >= opts.health) { end = 'spent'; break outer; }
        } else run = null;
      }
    }
    return { x, y, ticks, hits, tunnel, end };
  }
  // 굴 파기 (원본 DrawTunnel 폭 1 → 3픽셀): 시작점에서 (dx,dy) 를 n 번 더하며 반지름 1 원을 지움. 서버·화면이 같은 값으로 부름
  function carveTunnel(land, x, y, dx, dy, n) {
    for (let i = 0; i < n; i++) { x += dx; y += dy; Sim.carve(land, x, y, 1); }
  }
  // 샷건 탄 (doStepShotgunShot): 반지름 2, 땅이나 고슴도치에 닿으면 6칸 더 들어간 자리에서 ShotgunShot
  function traceShotgun(world, x, y, dx, dy, owner) {
    const L = world.land, R = Sim.HH_RADIUS, hogs = (world.hogs || []).filter(h => h.alive && h !== owner);
    for (let t = 0; t < 400; t++) for (let i = 0; i < 100; i++) {
      x += dx; y += dy;
      const ix = Math.round(x), iy = Math.round(y);
      if (ix < -200 || ix > L.W + 200 || iy < -3000) return null;
      if (y >= (world.waterY != null ? world.waterY : L.waterY)) return null;
      let hit = false;
      for (let a = -2; a <= 2 && !hit; a++) for (let b = -2; b <= 2 && !hit; b++) if (a * a + b * b <= 4 && Sim.landAt(L, ix + a, iy + b)) hit = true;
      if (!hit) for (const h of hogs) if ((h.x - x) * (h.x - x) + (h.y - y) * (h.y - y) <= (R + 2) * (R + 2)) { hit = true; break; }
      if (hit) return { x: x + dx * 6, y: y + dy * 6 };
    }
    return null;
  }
  // ShotgunShot: 반지름 22 + 상대 반지름 9 안의 고슴도치에게 min(r - 거리, 25) 피해, 반지름 22 땅 파기
  const SHOTGUN_R = 22, SHOTGUN_BOOM = 25;
  function shotgunDamage(dist) { const r = SHOTGUN_R + Sim.HH_RADIUS; return Math.max(0, Math.min(r - Math.round(dist), SHOTGUN_BOOM)); }

  const Weapons = { AMMO, ORDER, CRATE, UTILITY, ARMS_ON, ARMS_NEW, INF, ORIG_TOOL, startAmmo, traceBullet, carveTunnel, traceShotgun, shotgunDamage, SHOTGUN_R,
    DEAGLE_DMG: 7, MINIGUN_DMG: 2, MINIGUN_HOLE: 5, BULLET_SPEED: 0.5, MINIGUN_SPEED: 0.8 };
  if (typeof module !== 'undefined' && module.exports) module.exports = Weapons; else root.Weapons = Weapons;
})(typeof self !== 'undefined' ? self : this);
