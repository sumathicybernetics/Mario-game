import {
  BiomePalette,
  BossEntity,
  BossKind,
  DecorationProp,
  DonutItem,
  DonutKind,
  Enemy,
  Hazard,
  LevelData,
  Platform,
  SpringPad,
} from './types';

export const BIOMES: BiomePalette[] = [
  {
    id: 'meadow',
    name: 'Sunny Meadow',
    skyTop: '#38bdf8',
    skyBottom: '#e0f2fe',
    sunColor: '#fde047',
    sunGlow: 'rgba(253, 224, 71, 0.35)',
    cloudColor: '#ffffff',
    cloudShade: '#bae6fd',
    hillFar: '#67e8a5',
    hillMid: '#34d399',
    hillNear: '#22c55e',
    groundTop: '#4ade80',
    groundTrim: '#16a34a',
    groundBody: '#c27b48',
    groundAccent: '#9a5b32',
    brickMain: '#e27d42',
    brickShade: '#b45327',
    pipeMain: '#22c55e',
    pipeLight: '#86efac',
    pipeDark: '#15803d',
    hazardColor: '#e11d48',
    treeFoliage: '#22c55e',
    treeTrunk: '#854d0e',
  },
  {
    id: 'sunset',
    name: 'Sunset Orchard',
    skyTop: '#f97316',
    skyBottom: '#fef08a',
    sunColor: '#fef9c3',
    sunGlow: 'rgba(254, 240, 138, 0.45)',
    cloudColor: '#fff7ed',
    cloudShade: '#fed7aa',
    hillFar: '#fb923c',
    hillMid: '#ea580c',
    hillNear: '#c2410c',
    groundTop: '#fbbf24',
    groundTrim: '#d97706',
    groundBody: '#9a3412',
    groundAccent: '#7c2d12',
    brickMain: '#f59e0b',
    brickShade: '#b45309',
    pipeMain: '#f43f5e',
    pipeLight: '#fda4af',
    pipeDark: '#be123c',
    hazardColor: '#7e22ce',
    treeFoliage: '#fb923c',
    treeTrunk: '#78350f',
  },
  {
    id: 'mint',
    name: 'Minty Skyways',
    skyTop: '#06b6d4',
    skyBottom: '#cffafe',
    sunColor: '#fef08a',
    sunGlow: 'rgba(165, 243, 252, 0.5)',
    cloudColor: '#ffffff',
    cloudShade: '#a5f3fc',
    hillFar: '#5eead4',
    hillMid: '#2dd4bf',
    hillNear: '#14b8a6',
    groundTop: '#5eead4',
    groundTrim: '#0d9488',
    groundBody: '#f472b6',
    groundAccent: '#db2777',
    brickMain: '#38bdf8',
    brickShade: '#0284c7',
    pipeMain: '#a855f7',
    pipeLight: '#d8b4fe',
    pipeDark: '#7e22ce',
    hazardColor: '#e11d48',
    treeFoliage: '#f472b6',
    treeTrunk: '#fde68a',
  },
  {
    id: 'berry',
    name: 'Berry Canyon',
    skyTop: '#8b5cf6',
    skyBottom: '#f5d0fe',
    sunColor: '#fbcfe8',
    sunGlow: 'rgba(244, 114, 182, 0.4)',
    cloudColor: '#fdf4ff',
    cloudShade: '#e9d5ff',
    hillFar: '#c084fc',
    hillMid: '#a855f7',
    hillNear: '#7e22ce',
    groundTop: '#e879f9',
    groundTrim: '#c026d3',
    groundBody: '#6b21a8',
    groundAccent: '#581c87',
    brickMain: '#ec4899',
    brickShade: '#be185d',
    pipeMain: '#2dd4bf',
    pipeLight: '#99f6e4',
    pipeDark: '#0f766e',
    hazardColor: '#facc15',
    treeFoliage: '#e879f9',
    treeTrunk: '#4c1d95',
  },
  {
    id: 'citrus',
    name: 'Citrus Harbor',
    skyTop: '#0ea5e9',
    skyBottom: '#fef3c7',
    sunColor: '#facc15',
    sunGlow: 'rgba(250, 204, 21, 0.45)',
    cloudColor: '#ffffff',
    cloudShade: '#fde68a',
    hillFar: '#a3e635',
    hillMid: '#84cc16',
    hillNear: '#65a30d',
    groundTop: '#facc15',
    groundTrim: '#ca8a04',
    groundBody: '#fb7185',
    groundAccent: '#e11d48',
    brickMain: '#fb923c',
    brickShade: '#c2410c',
    pipeMain: '#10b981',
    pipeLight: '#6ee7b7',
    pipeDark: '#047857',
    hazardColor: '#991b1b',
    treeFoliage: '#84cc16',
    treeTrunk: '#92400e',
  },
  {
    id: 'volcano',
    name: 'Volcano Bakehouse',
    skyTop: '#991b1b',
    skyBottom: '#fb923c',
    sunColor: '#fde047',
    sunGlow: 'rgba(251, 146, 60, 0.5)',
    cloudColor: '#ffedd5',
    cloudShade: '#fdba74',
    hillFar: '#b91c1c',
    hillMid: '#7f1d1d',
    hillNear: '#450a0a',
    groundTop: '#f59e0b',
    groundTrim: '#b45309',
    groundBody: '#572a23',
    groundAccent: '#3d1c17',
    brickMain: '#d97706',
    brickShade: '#92400e',
    pipeMain: '#64748b',
    pipeLight: '#cbd5e1',
    pipeDark: '#334155',
    hazardColor: '#fef08a',
    treeFoliage: '#f59e0b',
    treeTrunk: '#451a03',
  },
];

// Simple deterministic PRNG so each level feels consistent and handcrafted
function createRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

let nextId = 1;
const uid = () => nextId++;

export const GROUND_Y = 520;
export const WORLD_HEIGHT = 680;

function addDonutArc(
  donuts: DonutItem[],
  startX: number,
  endX: number,
  baseY: number,
  peakHeight: number,
  count: number,
  kind: DonutKind = 'strawberry',
  includeGoldenPeak = false
): void {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = startX + (endX - startX) * t;
    const arch = 4 * t * (1 - t);
    const y = baseY - arch * peakHeight;
    const isPeak = includeGoldenPeak && i === Math.floor(count / 2);
    donuts.push({
      id: uid(),
      x,
      y,
      radius: isPeak ? 20 : 16,
      kind: isPeak ? 'golden' : kind,
      collected: false,
      bobOffset: i * 0.55,
    });
  }
}

function addDecorations(
  decorations: DecorationProp[],
  biome: BiomePalette,
  startX: number,
  endX: number,
  y: number,
  rng: () => number
): void {
  let cx = startX + 35;
  while (cx < endX - 50) {
    const roll = rng();
    if (roll < 0.34) {
      decorations.push({ x: cx, y, kind: 'bush', scale: 0.8 + rng() * 0.5 });
    } else if (roll < 0.62) {
      decorations.push({
        x: cx,
        y,
        kind: 'flower',
        scale: 0.85 + rng() * 0.35,
        color: rng() < 0.5 ? '#fb7185' : '#facc15',
      });
    } else if (roll < 0.86) {
      decorations.push({
        x: cx,
        y,
        kind: biome.id === 'mint' || biome.id === 'berry' ? 'candy' : 'tree',
        scale: 0.8 + rng() * 0.45,
        color: rng() < 0.5 ? '#f472b6' : '#38bdf8',
      });
    }
    cx += 90 + rng() * 90;
  }
}

function buildBossLevel(levelNumber: number): LevelData {
  const biomeIndex = (levelNumber - 1) % BIOMES.length;
  const biome = BIOMES[biomeIndex];
  const tier = Math.floor(levelNumber / 2); // 1, 2, 3, 4...
  const cycle = Math.floor((tier - 1) / 3); // 0, 0, 0, 1...

  const bossKinds: BossKind[] = ['king_crumb', 'baron_glaze', 'chef_magma'];
  const bossKind = bossKinds[(tier - 1) % bossKinds.length];

  const bossMeta: Record<BossKind, { name: string; title: string; baseHp: number; w: number; h: number }> = {
    king_crumb: { name: 'King Crumb', title: 'Donut Thief Royalty', baseHp: 3, w: 96, h: 86 },
    baron_glaze: { name: 'Baron Glaze', title: 'Frost Swirl Wizard', baseHp: 4, w: 88, h: 108 },
    chef_magma: { name: 'Chef Magma', title: 'Master of the Oven', baseHp: 5, w: 106, h: 98 },
  };
  const meta = bossMeta[bossKind];
  const bossMaxHp = meta.baseHp + cycle;

  const platforms: Platform[] = [];
  const hazards: Hazard[] = [];
  const springs: SpringPad[] = [];
  const donuts: DonutItem[] = [];
  const enemies: Enemy[] = [];
  const decorations: DecorationProp[] = [];
  const rng = createRng(levelNumber * 7919);

  // Brief friendly runway into the arena
  const runwayEnd = 520;
  const arenaLeft = 420;
  const arenaRight = 1360;
  const worldWidth = arenaRight + 160;

  // Main continuous floor across runway & arena
  platforms.push({
    id: uid(),
    x: 0,
    y: GROUND_Y,
    w: worldWidth,
    h: 200,
    kind: 'bossFloor',
  });

  // Runway warm-up donuts and a helpful heart berry
  addDonutArc(donuts, 160, 380, GROUND_Y - 56, 36, 5, 'strawberry', true);
  donuts.push({
    id: uid(),
    x: 340,
    y: GROUND_Y - 125,
    radius: 17,
    kind: 'heart',
    collected: false,
    bobOffset: 0,
  });

  // Two side elevated brick platforms + one center high platform for tactical dodging & stomps
  platforms.push({
    id: uid(),
    x: arenaLeft + 85,
    y: GROUND_Y - 130,
    w: 160,
    h: 30,
    kind: 'brick',
  });
  platforms.push({
    id: uid(),
    x: arenaRight - 245,
    y: GROUND_Y - 130,
    w: 160,
    h: 30,
    kind: 'brick',
  });
  platforms.push({
    id: uid(),
    x: (arenaLeft + arenaRight) / 2 - 75,
    y: GROUND_Y - 220,
    w: 150,
    h: 30,
    kind: 'question',
    reward: tier >= 2 ? 'star' : 'golden',
    used: false,
    bumpOffset: 0,
    bumpVel: 0,
  });

  // Decorative spring pads on far arena edges so player can leap sky-high effortlessly!
  springs.push({
    x: arenaLeft + 22,
    y: GROUND_Y - 24,
    w: 50,
    h: 24,
    compress: 0,
    power: -790,
  });
  springs.push({
    x: arenaRight - 72,
    y: GROUND_Y - 24,
    w: 50,
    h: 24,
    compress: 0,
    power: -790,
  });

  // Arena celebratory banners & props
  addDecorations(decorations, biome, 40, worldWidth - 40, GROUND_Y, rng);
  decorations.push({ x: arenaLeft + 40, y: GROUND_Y, kind: 'banner', scale: 1 });
  decorations.push({ x: arenaRight - 40, y: GROUND_Y, kind: 'banner', scale: 1 });

  // Bonus donuts resting above arena platforms
  addDonutArc(donuts, arenaLeft + 100, arenaLeft + 230, GROUND_Y - 175, 22, 3, 'glazed');
  addDonutArc(donuts, arenaRight - 230, arenaRight - 100, GROUND_Y - 175, 22, 3, 'glazed');

  const boss: BossEntity = {
    kind: bossKind,
    name: cycle > 0 ? `${meta.name} +${cycle}` : meta.name,
    title: meta.title,
    x: arenaRight - 220,
    y: GROUND_Y - meta.h,
    w: meta.w,
    h: meta.h,
    vx: 0,
    vy: 0,
    hp: bossMaxHp,
    maxHp: bossMaxHp,
    facing: -1,
    state: 'enter',
    stateTimer: 1.0,
    attackPattern: 0,
    hitFlash: 0,
    squashX: 1,
    squashY: 1,
    onGround: true,
    defeatedTimer: 0,
    arenaLeft,
    arenaRight,
    floorY: GROUND_Y,
    telegraphType: null,
  };

  return {
    levelNumber,
    isBossLevel: true,
    biome,
    worldWidth,
    worldHeight: WORLD_HEIGHT,
    groundY: GROUND_Y,
    spawnX: 90,
    spawnY: GROUND_Y - 56,
    goalX: arenaRight - 90,
    goalY: GROUND_Y,
    arenaLockX: runwayEnd,
    arenaLeft,
    arenaRight,
    platforms,
    hazards,
    springs,
    donuts,
    enemies,
    boss,
    checkpoint: null,
    decorations,
  };
}

function buildRegularLevel(levelNumber: number): LevelData {
  const biomeIndex = (levelNumber - 1) % BIOMES.length;
  const biome = BIOMES[biomeIndex];
  const rng = createRng(levelNumber * 4099 + 137);
  const difficulty = Math.min(1, (levelNumber - 1) * 0.16); // scales smoothly 0 -> 1

  const platforms: Platform[] = [];
  const hazards: Hazard[] = [];
  const springs: SpringPad[] = [];
  const donuts: DonutItem[] = [];
  const enemies: Enemy[] = [];
  const decorations: DecorationProp[] = [];

  // Brisk, rewarding length that gets slightly longer as you progress
  const segmentCount = Math.min(13, 6 + levelNumber);
  let cursorX = 0;

  // Starting safe zone with welcoming donuts & sign
  const startWidth = 540;
  platforms.push({
    id: uid(),
    x: cursorX,
    y: GROUND_Y,
    w: startWidth,
    h: 220,
    kind: 'ground',
  });
  decorations.push({ x: 75, y: GROUND_Y, kind: 'sign', scale: 1 });
  addDecorations(decorations, biome, 120, startWidth, GROUND_Y, rng);
  addDonutArc(donuts, 190, 420, GROUND_Y - 52, 42, 5, 'strawberry', true);

  // Small welcoming block trio on Level 1 to teach bumping
  if (levelNumber === 1) {
    platforms.push({ id: uid(), x: 320, y: GROUND_Y - 128, w: 48, h: 42, kind: 'brick' });
    platforms.push({
      id: uid(),
      x: 368,
      y: GROUND_Y - 128,
      w: 48,
      h: 42,
      kind: 'question',
      reward: 'golden',
      used: false,
      bumpOffset: 0,
      bumpVel: 0,
    });
    platforms.push({ id: uid(), x: 416, y: GROUND_Y - 128, w: 48, h: 42, kind: 'brick' });
  }

  cursorX += startWidth;

  let checkpoint: LevelData['checkpoint'] = null;
  const checkpointIndex = Math.floor(segmentCount / 2);

  for (let i = 0; i < segmentCount; i++) {
    const progress = i / Math.max(1, segmentCount - 1);
    const localDiff = Math.min(1, difficulty + progress * 0.25);

    // Choose segment archetype based on level progression
    let archetype = 0;
    const r = rng();
    if (levelNumber === 1) {
      archetype = [0, 1, 2, 0, 3, 1, 2][i % 7];
    } else if (levelNumber === 3) {
      if (r < 0.22) archetype = 4; // moving platform
      else if (r < 0.42) archetype = 2; // pipe + enemies
      else if (r < 0.62) archetype = 3; // spring sky arc
      else if (r < 0.8) archetype = 1; // block bridge
      else archetype = 5; // bird + spike challenge
    } else {
      if (r < 0.18) archetype = 6; // crumbling wafer run
      else if (r < 0.36) archetype = 4; // moving platform
      else if (r < 0.54) archetype = 5; // spikes & flying bird
      else if (r < 0.7) archetype = 2; // double pipes & gumdrop
      else if (r < 0.86) archetype = 3; // spring high road
      else archetype = 1; // brick staircase + blocks
    }

    // Place checkpoint halfway on longer levels (Level 3+)
    if (levelNumber >= 3 && i === checkpointIndex && !checkpoint) {
      const cpW = 240;
      platforms.push({ id: uid(), x: cursorX, y: GROUND_Y, w: cpW, h: 220, kind: 'ground' });
      addDecorations(decorations, biome, cursorX, cursorX + cpW, GROUND_Y, rng);
      checkpoint = { x: cursorX + cpW * 0.5, y: GROUND_Y, reached: false };
      donuts.push({
        id: uid(),
        x: cursorX + cpW * 0.5,
        y: GROUND_Y - 125,
        radius: 17,
        kind: 'heart',
        collected: false,
        bobOffset: 0,
      });
      cursorX += cpW;
    }

    if (archetype === 0) {
      // Friendly jump gap + patrolling crumb enemies + donut arc
      const gapW = 85 + Math.floor(rng() * 55 + localDiff * 35);
      addDonutArc(donuts, cursorX + 12, cursorX + gapW - 12, GROUND_Y - 62, 68, 3, 'strawberry', true);
      cursorX += gapW;

      const segW = 340 + Math.floor(rng() * 140);
      platforms.push({ id: uid(), x: cursorX, y: GROUND_Y, w: segW, h: 220, kind: 'ground' });
      addDecorations(decorations, biome, cursorX, cursorX + segW, GROUND_Y, rng);

      const enemyCount = levelNumber >= 3 && rng() < 0.5 ? 2 : 1;
      for (let e = 0; e < enemyCount; e++) {
        enemies.push({
          id: uid(),
          kind: e === 1 && levelNumber >= 3 ? 'gumdrop' : 'crumb',
          x: cursorX + 100 + e * 120,
          y: GROUND_Y - 38,
          w: 40,
          h: 38,
          vx: (70 + localDiff * 48) * (rng() < 0.5 ? -1 : 1),
          vy: 0,
          minX: cursorX + 26,
          maxX: cursorX + segW - 66,
          baseY: GROUND_Y - 38,
          phase: rng() * Math.PI * 2,
          alive: true,
          squishTimer: 0,
          facing: -1,
        });
      }

      addDonutArc(donuts, cursorX + 55, cursorX + segW - 55, GROUND_Y - 125, 32, 4, 'glazed');
      cursorX += segW;
    } else if (archetype === 1) {
      // Brick + Question blocks elevated reward lane
      const segW = 420;
      platforms.push({ id: uid(), x: cursorX, y: GROUND_Y, w: segW, h: 220, kind: 'ground' });
      addDecorations(decorations, biome, cursorX, cursorX + segW, GROUND_Y, rng);

      const blockY = GROUND_Y - 126;
      const startBX = cursorX + 110;
      for (let b = 0; b < 4; b++) {
        const isQ = b === 1 || (b === 3 && rng() < 0.55);
        const reward: DonutKind = b === 3 && rng() < 0.25 ? 'star' : b === 1 ? 'golden' : 'strawberry';
        platforms.push({
          id: uid(),
          x: startBX + b * 50,
          y: blockY,
          w: 48,
          h: 42,
          kind: isQ ? 'question' : 'brick',
          reward: isQ ? reward : undefined,
          used: false,
          bumpOffset: 0,
          bumpVel: 0,
        });
      }
      addDonutArc(donuts, startBX + 20, startBX + 170, blockY - 46, 40, 4, 'strawberry', true);

      enemies.push({
        id: uid(),
        kind: levelNumber >= 5 && rng() < 0.35 ? 'roller' : 'crumb',
        x: cursorX + 260,
        y: GROUND_Y - 38,
        w: 40,
        h: 38,
        vx: -(75 + localDiff * 55),
        vy: 0,
        minX: cursorX + 25,
        maxX: cursorX + segW - 65,
        baseY: GROUND_Y - 38,
        phase: 0,
        alive: true,
        squishTimer: 0,
        facing: -1,
      });

      cursorX += segW;
    } else if (archetype === 2) {
      // Pipe hurdles! Jump over classic rounded pipes
      const segW = levelNumber >= 3 ? 470 : 390;
      platforms.push({ id: uid(), x: cursorX, y: GROUND_Y, w: segW, h: 220, kind: 'ground' });
      addDecorations(decorations, biome, cursorX, cursorX + segW, GROUND_Y, rng);

      const pipe1H = 74 + Math.floor(rng() * 34);
      const pipe1X = cursorX + 95;
      platforms.push({
        id: uid(),
        x: pipe1X,
        y: GROUND_Y - pipe1H,
        w: 66,
        h: pipe1H,
        kind: 'pipe',
        pipeTopH: 22,
      });
      addDonutArc(donuts, pipe1X - 28, pipe1X + 94, GROUND_Y - pipe1H - 46, 32, 3, 'strawberry', true);

      if (levelNumber >= 3) {
        const pipe2H = 104 + Math.floor(rng() * 28);
        const pipe2X = cursorX + 290;
        platforms.push({
          id: uid(),
          x: pipe2X,
          y: GROUND_Y - pipe2H,
          w: 66,
          h: pipe2H,
          kind: 'pipe',
          pipeTopH: 22,
        });
        addDonutArc(donuts, pipe2X - 24, pipe2X + 90, GROUND_Y - pipe2H - 46, 30, 3, 'glazed');

        // Patrol enemy between pipes
        enemies.push({
          id: uid(),
          kind: 'gumdrop',
          x: pipe1X + 100,
          y: GROUND_Y - 36,
          w: 38,
          h: 36,
          vx: 65 + localDiff * 40,
          vy: 0,
          minX: pipe1X + 70,
          maxX: pipe2X - 42,
          baseY: GROUND_Y - 36,
          phase: 0,
          alive: true,
          squishTimer: 0,
          facing: 1,
        });
      }

      cursorX += segW;
    } else if (archetype === 3) {
      // Bouncy spring pad launching into a sky donut arc & elevated brick terrace!
      const segW = 240;
      platforms.push({ id: uid(), x: cursorX, y: GROUND_Y, w: segW, h: 220, kind: 'ground' });
      addDecorations(decorations, biome, cursorX, cursorX + segW, GROUND_Y, rng);

      springs.push({
        x: cursorX + 110,
        y: GROUND_Y - 24,
        w: 54,
        h: 24,
        compress: 0,
        power: -790,
      });

      // Sky gap bridged by optional high terrace
      addDonutArc(donuts, cursorX + 130, cursorX + 410, GROUND_Y - 190, 95, 6, 'golden');
      platforms.push({
        id: uid(),
        x: cursorX + 275,
        y: GROUND_Y - 150,
        w: 150,
        h: 32,
        kind: 'brick',
      });
      if (levelNumber >= 2) {
        platforms.push({
          id: uid(),
          x: cursorX + 295,
          y: GROUND_Y - 270,
          w: 46,
          h: 40,
          kind: 'question',
          reward: rng() < 0.4 ? 'heart' : 'golden',
          used: false,
          bumpOffset: 0,
          bumpVel: 0,
        });
      }

      cursorX += segW + 210;
      const landW = 220;
      platforms.push({ id: uid(), x: cursorX, y: GROUND_Y, w: landW, h: 220, kind: 'ground' });
      addDecorations(decorations, biome, cursorX, cursorX + landW, GROUND_Y, rng);
      cursorX += landW;
    } else if (archetype === 4) {
      // Moving platform chasm!
      const chasmW = 360 + Math.floor(localDiff * 80);
      platforms.push({
        id: uid(),
        x: cursorX + 70,
        y: GROUND_Y - 60,
        w: 120,
        h: 28,
        kind: 'moving',
        originX: cursorX + 70,
        originY: GROUND_Y - 60,
        moveAxis: rng() < 0.5 ? 'x' : 'y',
        moveRange: 85,
        moveSpeed: 1.5 + localDiff * 0.85,
        movePhase: rng() * Math.PI * 2,
        dx: 0,
        dy: 0,
      });

      addDonutArc(donuts, cursorX + 40, cursorX + chasmW - 40, GROUND_Y - 135, 65, 5, 'glazed', true);

      if (levelNumber >= 3) {
        enemies.push({
          id: uid(),
          kind: 'bird',
          x: cursorX + chasmW * 0.5,
          y: GROUND_Y - 190,
          w: 42,
          h: 32,
          vx: -(85 + localDiff * 40),
          vy: 0,
          minX: cursorX + 20,
          maxX: cursorX + chasmW - 40,
          baseY: GROUND_Y - 180,
          phase: rng() * Math.PI * 2,
          alive: true,
          squishTimer: 0,
          facing: -1,
        });
      }

      cursorX += chasmW;
      const landW = 240;
      platforms.push({ id: uid(), x: cursorX, y: GROUND_Y, w: landW, h: 220, kind: 'ground' });
      addDecorations(decorations, biome, cursorX, cursorX + landW, GROUND_Y, rng);
      cursorX += landW;
    } else if (archetype === 5) {
      // Spike pit patches + fluttering berry birds
      const segW = 460;
      platforms.push({ id: uid(), x: cursorX, y: GROUND_Y, w: segW, h: 220, kind: 'ground' });
      addDecorations(decorations, biome, cursorX, cursorX + segW, GROUND_Y, rng);

      hazards.push({ x: cursorX + 110, y: GROUND_Y - 24, w: 68, h: 24, kind: 'spikes' });
      addDonutArc(donuts, cursorX + 95, cursorX + 195, GROUND_Y - 72, 48, 3, 'strawberry', true);

      if (levelNumber >= 4) {
        hazards.push({ x: cursorX + 280, y: GROUND_Y - 24, w: 68, h: 24, kind: 'spikes' });
        addDonutArc(donuts, cursorX + 265, cursorX + 365, GROUND_Y - 72, 48, 3, 'glazed');
      }

      enemies.push({
        id: uid(),
        kind: 'bird',
        x: cursorX + 220,
        y: GROUND_Y - 155,
        w: 42,
        h: 32,
        vx: -(95 + localDiff * 45),
        vy: 0,
        minX: cursorX + 30,
        maxX: cursorX + segW - 50,
        baseY: GROUND_Y - 145,
        phase: rng() * Math.PI * 2,
        alive: true,
        squishTimer: 0,
        facing: -1,
      });

      cursorX += segW;
    } else {
      // Crumbling wafer bridge over a canyon gap!
      const bridgeStart = cursorX;
      for (let c = 0; c < 3; c++) {
        const cx = bridgeStart + 45 + c * 145;
        const cy = GROUND_Y - (c % 2 === 1 ? 45 : 10);
        platforms.push({
          id: uid(),
          x: cx,
          y: cy,
          w: 96,
          h: 26,
          kind: 'crumble',
          crumbleState: 'idle',
          crumbleTimer: 0,
        });
        donuts.push({
          id: uid(),
          x: cx + 48,
          y: cy - 48,
          radius: c === 1 ? 20 : 16,
          kind: c === 1 ? 'golden' : 'strawberry',
          collected: false,
          bobOffset: c * 0.8,
        });
      }
      cursorX += 510;
      const landW = 240;
      platforms.push({ id: uid(), x: cursorX, y: GROUND_Y, w: landW, h: 220, kind: 'ground' });
      addDecorations(decorations, biome, cursorX, cursorX + landW, GROUND_Y, rng);
      cursorX += landW;
    }
  }

  // Final victory stretch with giant Golden Donut Arch / Flag
  const finalW = 540;
  platforms.push({ id: uid(), x: cursorX, y: GROUND_Y, w: finalW, h: 220, kind: 'ground' });
  addDecorations(decorations, biome, cursorX, cursorX + finalW, GROUND_Y, rng);
  // Staircase of donuts leading into the goal
  addDonutArc(donuts, cursorX + 70, cursorX + 240, GROUND_Y - 56, 56, 4, 'golden');
  const goalX = cursorX + 340;
  const worldWidth = cursorX + finalW;

  return {
    levelNumber,
    isBossLevel: false,
    biome,
    worldWidth,
    worldHeight: WORLD_HEIGHT,
    groundY: GROUND_Y,
    spawnX: 90,
    spawnY: GROUND_Y - 56,
    goalX,
    goalY: GROUND_Y,
    platforms,
    hazards,
    springs,
    donuts,
    enemies,
    boss: null,
    checkpoint,
    decorations,
  };
}

export function generateLevel(levelNumber: number): LevelData {
  if (levelNumber > 0 && levelNumber % 2 === 0) {
    return buildBossLevel(levelNumber);
  }
  return buildRegularLevel(levelNumber);
}
