export type GamePhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_CLEAR'
  | 'BOSS_INTRO'
  | 'GAME_OVER';

export type DonutKind = 'strawberry' | 'glazed' | 'golden' | 'heart' | 'star';

export type PlatformKind = 'ground' | 'brick' | 'question' | 'pipe' | 'moving' | 'crumble' | 'bossFloor';

export type EnemyKind = 'crumb' | 'gumdrop' | 'bird' | 'roller';

export type BossKind = 'king_crumb' | 'baron_glaze' | 'chef_magma';

export type BossState = 'enter' | 'patrol' | 'telegraph' | 'leap' | 'charge' | 'barrage' | 'dizzy' | 'hurt' | 'defeated';

export interface BiomePalette {
  id: string;
  name: string;
  skyTop: string;
  skyBottom: string;
  sunColor: string;
  sunGlow: string;
  cloudColor: string;
  cloudShade: string;
  hillFar: string;
  hillMid: string;
  hillNear: string;
  groundTop: string;
  groundTrim: string;
  groundBody: string;
  groundAccent: string;
  brickMain: string;
  brickShade: string;
  pipeMain: string;
  pipeLight: string;
  pipeDark: string;
  hazardColor: string;
  treeFoliage: string;
  treeTrunk: string;
}

export interface Platform {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  // Question block state
  used?: boolean;
  bumpOffset?: number;
  bumpVel?: number;
  reward?: DonutKind;
  // Moving platform state
  originX?: number;
  originY?: number;
  moveAxis?: 'x' | 'y';
  moveRange?: number;
  moveSpeed?: number;
  movePhase?: number;
  dx?: number;
  dy?: number;
  // Crumble platform state
  crumbleState?: 'idle' | 'shaking' | 'fallen';
  crumbleTimer?: number;
  // Pipe decorative flag
  pipeTopH?: number;
}

export interface Hazard {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'spikes';
}

export interface SpringPad {
  x: number;
  y: number;
  w: number;
  h: number;
  compress: number;
  power: number;
}

export interface DonutItem {
  id: number;
  x: number;
  y: number;
  radius: number;
  kind: DonutKind;
  collected: boolean;
  bobOffset: number;
  vy?: number;
  fromBlock?: boolean;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  minX: number;
  maxX: number;
  baseY: number;
  phase: number;
  alive: boolean;
  squishTimer: number;
  facing: 1 | -1;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  kind: 'fireball' | 'shockwave' | 'crumb_drop';
  color: string;
  life: number;
  maxLife: number;
  direction?: 1 | -1;
}

export interface BossEntity {
  kind: BossKind;
  name: string;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  facing: 1 | -1;
  state: BossState;
  stateTimer: number;
  attackPattern: number;
  hitFlash: number;
  squashX: number;
  squashY: number;
  onGround: boolean;
  defeatedTimer: number;
  arenaLeft: number;
  arenaRight: number;
  floorY: number;
  telegraphType: 'leap' | 'charge' | 'barrage' | null;
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  jumpsLeft: number;
  maxJumps: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  runCycle: number;
  squashX: number;
  squashY: number;
  invulnTimer: number;
  starTimer: number;
  hp: number;
  maxHp: number;
  blinkTimer: number;
  blinkPhase: number;
  ridePlatformId: number | null;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'star' | 'rect' | 'ring';
  rotation: number;
  vRot: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface Checkpoint {
  x: number;
  y: number;
  reached: boolean;
}

export interface LevelData {
  levelNumber: number;
  isBossLevel: boolean;
  biome: BiomePalette;
  worldWidth: number;
  worldHeight: number;
  groundY: number;
  spawnX: number;
  spawnY: number;
  goalX: number;
  goalY: number;
  arenaLockX?: number;
  arenaLeft?: number;
  arenaRight?: number;
  platforms: Platform[];
  hazards: Hazard[];
  springs: SpringPad[];
  donuts: DonutItem[];
  enemies: Enemy[];
  boss: BossEntity | null;
  checkpoint: Checkpoint | null;
  decorations: DecorationProp[];
}

export interface DecorationProp {
  x: number;
  y: number;
  kind: 'bush' | 'flower' | 'tree' | 'sign' | 'banner' | 'lamp' | 'candy';
  scale: number;
  color?: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  level: number;
  biomeName: string;
  isBossLevel: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  hp: number;
  maxHp: number;
  donuts: number;
  totalDonuts: number;
  score: number;
  bestScore: number;
  bestLevel: number;
  starTimeLeft: number;
  elapsedTime: number;
  levelDonutsCollected: number;
  comboCount: number;
  muted: boolean;
  defeatedBossName: string | null;
  gameOverReason: string;
  bossIntroTitle: string;
  bossIntroName: string;
}

export interface SavedProgress {
  bestScore: number;
  bestLevel: number;
  totalDonutsEver: number;
}
