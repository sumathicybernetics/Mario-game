import { generateLevel } from './levels';
import { renderFrame } from './renderer';
import { sound } from './sound';
import {
  BossEntity,
  DonutItem,
  DonutKind,
  Enemy,
  FloatingText,
  GamePhase,
  HudSnapshot,
  LevelData,
  Particle,
  Platform,
  PlayerState,
  Projectile,
  SavedProgress,
} from './types';

const STORAGE_KEY = 'donut_dash_progress_v1';

const GRAVITY = 1650;
const MOVE_ACCEL = 2200;
const MOVE_DECEL = 2400;
const AIR_ACCEL = 1650;
const MAX_SPEED = 295;
const STAR_SPEED_BOOST = 1.24;
const JUMP_VEL = -620;
const DOUBLE_JUMP_VEL = -565;
const MAX_FALL_SPEED = 920;
const COYOTE_TIME = 0.125;
const JUMP_BUFFER = 0.125;

interface InputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private worldTime = 0;
  private hudEmitTimer = 0;

  private phase: GamePhase = 'TITLE_MENU';
  private currentLevelNum = 1;
  private level: LevelData;
  private player: PlayerState;
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private score = 0;
  private totalDonutsRun = 0;
  private levelDonutsCollected = 0;
  private comboCount = 0;
  private comboTimer = 0;

  private cameraX = 0;
  private cameraY = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private arenaLocked = false;
  private bossIntroTimer = 0;
  private bossClearDelay = 0;
  private defeatedBossName: string | null = null;
  private gameOverReason = '';
  private bossIntroTitle = '';
  private bossIntroName = '';
  private projIdCounter = 1;
  private saved: SavedProgress;

  private input: InputState = {
    left: false,
    right: false,
    jumpHeld: false,
    jumpPressed: false,
  };

  private keyDownHandler: (e: KeyboardEvent) => void;
  private keyUpHandler: (e: KeyboardEvent) => void;
  private resizeHandler: () => void;

  private viewW = 1280;
  private viewH = 720;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;

    this.saved = this.loadProgress();
    this.level = generateLevel(1);
    this.player = this.createPlayer(this.level.spawnX, this.level.spawnY);

    this.keyDownHandler = this.handleKeyDown.bind(this);
    this.keyUpHandler = this.handleKeyUp.bind(this);
    this.resizeHandler = this.handleResize.bind(this);

    window.addEventListener('keydown', this.keyDownHandler);
    window.addEventListener('keyup', this.keyUpHandler);
    window.addEventListener('resize', this.resizeHandler);
    this.handleResize();
    this.emitHud();
  }

  private loadProgress(): SavedProgress {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedProgress>;
        return {
          bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
          bestLevel: typeof parsed.bestLevel === 'number' ? Math.max(1, parsed.bestLevel) : 1,
          totalDonutsEver: typeof parsed.totalDonutsEver === 'number' ? parsed.totalDonutsEver : 0,
        };
      }
    } catch {
      // ignore storage errors
    }
    return { bestScore: 0, bestLevel: 1, totalDonutsEver: 0 };
  }

  private saveProgress(): void {
    if (this.score > this.saved.bestScore) {
      this.saved.bestScore = this.score;
    }
    if (this.currentLevelNum > this.saved.bestLevel) {
      this.saved.bestLevel = this.currentLevelNum;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.saved));
    } catch {
      // ignore storage errors
    }
  }

  private createPlayer(x: number, y: number, hp = 3): PlayerState {
    return {
      x,
      y,
      w: 34,
      h: 52,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      jumpsLeft: 2,
      maxJumps: 2,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      runCycle: 0,
      squashX: 1,
      squashY: 1,
      invulnTimer: 0,
      starTimer: 0,
      hp,
      maxHp: 3,
      blinkTimer: 2.2,
      blinkPhase: 0,
      ridePlatformId: null,
    };
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.keyDownHandler);
    window.removeEventListener('keyup', this.keyUpHandler);
    window.removeEventListener('resize', this.resizeHandler);
  }

  private handleResize(): void {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(320, width);
    this.viewH = Math.max(320, height);
    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
      e.preventDefault();
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'PLAYING') this.setPaused(true);
      else if (this.phase === 'PAUSED') this.setPaused(false);
      return;
    }

    if (this.phase === 'TITLE_MENU' && (code === 'Enter' || code === 'Space')) {
      this.startNewGame(1);
      return;
    }

    if (this.phase === 'LEVEL_CLEAR' && (code === 'Enter' || code === 'Space')) {
      this.nextLevel();
      return;
    }

    if (this.phase === 'GAME_OVER' && (code === 'Enter' || code === 'Space')) {
      this.retryLevel();
      return;
    }

    if (code === 'ArrowLeft' || code === 'KeyA') this.input.left = true;
    if (code === 'ArrowRight' || code === 'KeyD') this.input.right = true;
    if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
      if (!this.input.jumpHeld) {
        this.input.jumpPressed = true;
      }
      this.input.jumpHeld = true;
      sound.unlock();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    const code = e.code;
    if (code === 'ArrowLeft' || code === 'KeyA') this.input.left = false;
    if (code === 'ArrowRight' || code === 'KeyD') this.input.right = false;
    if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
      this.input.jumpHeld = false;
    }
  }

  // Public touch / button controls
  public setVirtualInput(action: 'left' | 'right' | 'jump', pressed: boolean): void {
    sound.unlock();
    if (action === 'left') this.input.left = pressed;
    if (action === 'right') this.input.right = pressed;
    if (action === 'jump') {
      if (pressed && !this.input.jumpHeld) {
        this.input.jumpPressed = true;
      }
      this.input.jumpHeld = pressed;
    }
  }

  public startNewGame(levelNum = 1): void {
    sound.unlock();
    this.score = 0;
    this.totalDonutsRun = 0;
    this.loadLevel(levelNum, 3);
  }

  public loadLevel(levelNum: number, keepHp = 3): void {
    this.currentLevelNum = Math.max(1, levelNum);
    this.level = generateLevel(this.currentLevelNum);
    this.player = this.createPlayer(this.level.spawnX, this.level.spawnY, Math.max(1, Math.min(3, keepHp)));
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.levelDonutsCollected = 0;
    this.elapsedTime = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.cameraX = 0;
    this.cameraY = 0;
    this.arenaLocked = false;
    this.bossIntroTimer = 0;
    this.bossClearDelay = 0;
    this.defeatedBossName = null;
    this.gameOverReason = '';
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.input.left = false;
    this.input.right = false;
    this.input.jumpHeld = false;
    this.input.jumpPressed = false;
    this.phase = 'PLAYING';
    this.saveProgress();
    this.emitHud();
  }

  public nextLevel(): void {
    sound.unlock();
    // Restore at least 2 HP or +1 HP when clearing a level!
    const bonusHp = Math.min(3, Math.max(2, this.player.hp + 1));
    this.loadLevel(this.currentLevelNum + 1, bonusHp);
  }

  public retryLevel(): void {
    sound.unlock();
    this.loadLevel(this.currentLevelNum, 3);
  }

  public returnToTitle(): void {
    this.phase = 'TITLE_MENU';
    this.level = generateLevel(1);
    this.player = this.createPlayer(this.level.spawnX, this.level.spawnY);
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.cameraX = 0;
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (paused && this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.input.left = false;
      this.input.right = false;
      this.input.jumpHeld = false;
      this.emitHud();
    } else if (!paused && this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.emitHud();
    }
  }

  public toggleMute(): void {
    sound.toggleMute();
    this.emitHud();
  }

  private getScale(): number {
    return Math.max(0.65, Math.min(1.4, this.viewH / this.level.worldHeight));
  }

  private triggerShake(intensity: number, duration: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private spawnParticles(
    x: number,
    y: number,
    count: number,
    colors: string[],
    options?: {
      speedMin?: number;
      speedMax?: number;
      sizeMin?: number;
      sizeMax?: number;
      gravity?: number;
      life?: number;
      shape?: Particle['shape'];
      upwardBias?: number;
    }
  ): void {
    const speedMin = options?.speedMin ?? 80;
    const speedMax = options?.speedMax ?? 260;
    const sizeMin = options?.sizeMin ?? 4;
    const sizeMax = options?.sizeMax ?? 8;
    const gravity = options?.gravity ?? 480;
    const life = options?.life ?? 0.55;
    const shape = options?.shape ?? 'circle';
    const upwardBias = options?.upwardBias ?? 90;

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - upwardBias,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        color: colors[Math.floor(Math.random() * colors.length)],
        life: life * (0.7 + Math.random() * 0.6),
        maxLife: life,
        gravity,
        shape,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color = '#fde047', scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -78,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
      scale,
    });
  }

  private update(dt: number): void {
    this.worldTime += dt;

    // Gentle live demo animation behind the title screen!
    if (this.phase === 'TITLE_MENU') {
      this.cameraX = 0;
      const demoX = 190 + Math.sin(this.worldTime * 0.75) * 45;
      const demoHop = Math.abs(Math.sin(this.worldTime * 2.5));
      this.player.x = demoX;
      this.player.y = this.level.groundY - this.player.h - demoHop * 52;
      this.player.vx = Math.cos(this.worldTime * 0.75) >= 0 ? 110 : -110;
      this.player.facing = this.player.vx >= 0 ? 1 : -1;
      this.player.onGround = demoHop < 0.08;
      this.player.runCycle += dt * 11;
      this.player.squashX = 1;
      this.player.squashY = 1;
      return;
    }

    if (this.phase === 'PAUSED' || this.phase === 'LEVEL_CLEAR' || this.phase === 'GAME_OVER') {
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);
      return;
    }

    // Decay screen shake & hitstop
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) this.shakeIntensity = 0;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Boss intro dramatic pause
    if (this.phase === 'BOSS_INTRO') {
      this.bossIntroTimer -= dt;
      this.updateParticles(dt);
      this.updateCamera(dt);
      if (this.bossIntroTimer <= 0) {
        this.phase = 'PLAYING';
        if (this.level.boss) {
          this.level.boss.state = 'patrol';
          this.level.boss.stateTimer = 0.85;
        }
        this.emitHud();
      }
      return;
    }

    // Active play update
    this.elapsedTime += dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    this.updatePlatforms(dt);
    this.updatePlayer(dt);
    this.updateSprings(dt);
    this.updateDonuts(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateProjectiles(dt);
    this.updateCheckpointAndGoal();
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updateCamera(dt);

    // Clear consumed edge-trigger jump
    this.input.jumpPressed = false;

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updatePlatforms(dt: number): void {
    for (const p of this.level.platforms) {
      // Bumped question block bounce spring
      if (p.bumpOffset !== undefined && p.bumpVel !== undefined) {
        if (p.bumpOffset !== 0 || p.bumpVel !== 0) {
          p.bumpOffset += p.bumpVel * dt;
          p.bumpVel += 950 * dt;
          if (p.bumpOffset >= 0) {
            p.bumpOffset = 0;
            p.bumpVel = 0;
          }
        }
      }

      // Moving platforms
      if (p.kind === 'moving' && p.originX !== undefined && p.originY !== undefined) {
        const prevX = p.x;
        const prevY = p.y;
        const phase = (p.movePhase || 0) + this.worldTime * (p.moveSpeed || 1.5);
        const offset = Math.sin(phase) * (p.moveRange || 80);
        if (p.moveAxis === 'x') {
          p.x = p.originX + offset;
        } else {
          p.y = p.originY + offset;
        }
        p.dx = p.x - prevX;
        p.dy = p.y - prevY;
      }

      // Crumbling wafer platforms
      if (p.kind === 'crumble') {
        if (p.crumbleState === 'shaking') {
          p.crumbleTimer = (p.crumbleTimer || 0) + dt;
          if (p.crumbleTimer >= 0.58) {
            p.crumbleState = 'fallen';
            p.crumbleTimer = 0;
            this.spawnParticles(p.x + p.w / 2, p.y + p.h / 2, 10, ['#fde68a', '#d97706', '#92400e'], {
              shape: 'rect',
              sizeMin: 4,
              sizeMax: 7,
            });
          }
        } else if (p.crumbleState === 'fallen') {
          p.crumbleTimer = (p.crumbleTimer || 0) + dt;
          if (p.crumbleTimer >= 2.8) {
            p.crumbleState = 'idle';
            p.crumbleTimer = 0;
          }
        }
      }
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;

    // Timers
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.starTimer > 0) {
      p.starTimer = Math.max(0, p.starTimer - dt);
      if (Math.random() < 0.4) {
        const starColors = ['#fde047', '#f472b6', '#38bdf8', '#4ade80'];
        this.spawnParticles(
          p.x + Math.random() * p.w,
          p.y + Math.random() * p.h,
          1,
          starColors,
          { speedMin: 20, speedMax: 70, gravity: 80, life: 0.35, upwardBias: 20, shape: 'star' }
        );
      }
    }

    // Blinking eyes
    p.blinkTimer -= dt;
    if (p.blinkTimer <= 0) {
      p.blinkPhase = 0.13;
      p.blinkTimer = 2.6 + Math.random() * 2.4;
    }
    if (p.blinkPhase > 0) p.blinkPhase -= dt;

    // Relax squash & stretch smoothly back to (1, 1)
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    // Carry player with moving platform
    if (p.ridePlatformId !== null && p.onGround) {
      const rp = this.level.platforms.find((pl) => pl.id === p.ridePlatformId);
      if (rp && rp.kind === 'moving') {
        p.x += rp.dx || 0;
        p.y += rp.dy || 0;
      }
    }

    // Horizontal acceleration
    const moveDir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const speedCap = MAX_SPEED * (p.starTimer > 0 ? STAR_SPEED_BOOST : 1);
    const accel = p.onGround ? MOVE_ACCEL : AIR_ACCEL;

    if (moveDir !== 0) {
      p.vx += moveDir * accel * dt;
      if (Math.abs(p.vx) > speedCap) {
        p.vx = Math.sign(p.vx) * speedCap;
      }
      p.facing = moveDir as 1 | -1;
    } else {
      const decel = p.onGround ? MOVE_DECEL : MOVE_DECEL * 0.45;
      if (Math.abs(p.vx) <= decel * dt) {
        p.vx = 0;
      } else {
        p.vx -= Math.sign(p.vx) * decel * dt;
      }
    }

    // Coyote time & jump buffering
    if (p.onGround) {
      p.coyoteTimer = COYOTE_TIME;
      p.jumpsLeft = p.maxJumps;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (this.input.jumpPressed) {
      p.jumpBufferTimer = JUMP_BUFFER;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    // Execute Jump or Double Jump
    if (p.jumpBufferTimer > 0) {
      if (p.coyoteTimer > 0) {
        // Primary ground jump
        p.vy = JUMP_VEL;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.jumpsLeft = p.maxJumps - 1;
        p.ridePlatformId = null;
        p.squashX = 0.78;
        p.squashY = 1.26;
        sound.playJump(false);
        this.spawnParticles(p.x + p.w / 2, p.y + p.h, 5, ['#f8fafc', '#fde68a'], {
          speedMin: 40,
          speedMax: 110,
          upwardBias: 20,
          gravity: 160,
          life: 0.3,
          sizeMin: 4,
          sizeMax: 6,
        });
      } else if (p.jumpsLeft > 0) {
        // Double jump!
        p.vy = DOUBLE_JUMP_VEL;
        p.jumpBufferTimer = 0;
        p.jumpsLeft -= 1;
        p.squashX = 0.75;
        p.squashY = 1.28;
        sound.playJump(true);
        this.spawnParticles(p.x + p.w / 2, p.y + p.h - 4, 8, ['#fde047', '#f472b6', '#ffffff'], {
          speedMin: 50,
          speedMax: 140,
          upwardBias: 0,
          gravity: 90,
          life: 0.36,
          shape: 'star',
        });
      }
    }

    // Variable jump height (short hop when releasing jump early)
    if (!this.input.jumpHeld && p.vy < -220) {
      p.vy *= 0.86;
    }

    // Gravity
    p.vy = Math.min(MAX_FALL_SPEED, p.vy + GRAVITY * dt);

    // Move & collide X
    p.x += p.vx * dt;
    const minX = this.arenaLocked && this.level.arenaLeft !== undefined ? this.level.arenaLeft : 0;
    const maxX =
      this.arenaLocked && this.level.arenaRight !== undefined
        ? this.level.arenaRight - p.w
        : this.level.worldWidth - p.w;
    if (p.x < minX) {
      p.x = minX;
      p.vx = 0;
    }
    if (p.x > maxX) {
      p.x = maxX;
      p.vx = 0;
    }

    for (const pl of this.level.platforms) {
      if (pl.kind === 'crumble' && pl.crumbleState === 'fallen') continue;
      if (this.aabbOverlap(p.x, p.y, p.w, p.h, pl.x, pl.y, pl.w, pl.h)) {
        if (p.vx > 0) {
          p.x = pl.x - p.w;
          p.vx = 0;
        } else if (p.vx < 0) {
          p.x = pl.x + pl.w;
          p.vx = 0;
        }
      }
    }

    // Move & collide Y
    const wasOnGround = p.onGround;
    p.y += p.vy * dt;
    p.onGround = false;
    p.ridePlatformId = null;

    for (const pl of this.level.platforms) {
      if (pl.kind === 'crumble' && pl.crumbleState === 'fallen') continue;
      if (this.aabbOverlap(p.x, p.y, p.w, p.h, pl.x, pl.y, pl.w, pl.h)) {
        if (p.vy >= 0) {
          p.y = pl.y - p.h;
          if (!wasOnGround && p.vy > 180) {
            p.squashX = 1.24;
            p.squashY = 0.78;
            this.spawnParticles(p.x + p.w / 2, p.y + p.h, 4, ['#e2e8f0', '#fef3c7'], {
              speedMin: 35,
              speedMax: 95,
              gravity: 140,
              upwardBias: 15,
              life: 0.25,
            });
          }
          p.vy = 0;
          p.onGround = true;
          if (pl.kind === 'moving') p.ridePlatformId = pl.id;
          if (pl.kind === 'crumble' && pl.crumbleState === 'idle') {
            pl.crumbleState = 'shaking';
            pl.crumbleTimer = 0;
          }
        } else if (p.vy < 0) {
          // Bonk head on bottom of block!
          p.y = pl.y + pl.h;
          p.vy = 40;
          if (pl.kind === 'question' && !pl.used) {
            this.triggerQuestionBlock(pl);
          } else if (pl.kind === 'brick') {
            pl.bumpOffset = -8;
            pl.bumpVel = 120;
            sound.playBlockBump();
          }
        }
      }
    }

    // Hazards (spikes)
    for (const hz of this.level.hazards) {
      if (this.aabbOverlap(p.x + 5, p.y + 6, p.w - 10, p.h - 8, hz.x + 4, hz.y + 5, hz.w - 8, hz.h - 5)) {
        this.damagePlayer('Spiky obstacle!', p.x + p.w / 2);
      }
    }

    // Run cycle animation
    if (p.onGround && Math.abs(p.vx) > 20) {
      p.runCycle += dt * (Math.abs(p.vx) * 0.052);
    }

    // Fall into pit
    if (p.y > this.level.worldHeight + 130) {
      if (p.hp > 1) {
        p.hp -= 1;
        sound.playHurt();
        const respawnX = this.level.checkpoint?.reached ? this.level.checkpoint.x : this.level.spawnX;
        p.x = respawnX;
        p.y = this.level.groundY - p.h - 60;
        p.vx = 0;
        p.vy = -120;
        p.invulnTimer = 2.0;
        this.spawnFloatingText(p.x + p.w / 2, p.y - 12, '-1 Heart', '#fb7185');
        this.emitHud();
      } else {
        p.hp = 0;
        this.triggerGameOver('Oops! Pip tumbled into a canyon.');
      }
    }
  }

  private triggerQuestionBlock(pl: Platform): void {
    pl.used = true;
    pl.bumpOffset = -12;
    pl.bumpVel = 140;
    const reward: DonutKind = pl.reward || 'strawberry';
    sound.playBlockBump();
    const spawned: DonutItem = {
      id: Date.now() + Math.floor(Math.random() * 9999),
      x: pl.x + pl.w / 2,
      y: pl.y - 22,
      radius: reward === 'golden' ? 20 : 16,
      kind: reward,
      collected: false,
      bobOffset: 0,
      vy: -260,
      fromBlock: true,
    };
    this.level.donuts.push(spawned);
    this.spawnParticles(pl.x + pl.w / 2, pl.y, 7, ['#fde047', '#f59e0b', '#ffffff'], {
      speedMin: 60,
      speedMax: 150,
      shape: 'star',
      upwardBias: 130,
    });
  }

  private updateSprings(dt: number): void {
    const p = this.player;
    for (const s of this.level.springs) {
      if (s.compress > 0) {
        s.compress = Math.max(0, s.compress - dt * 4.5);
      }
      if (
        p.vy >= 0 &&
        this.aabbOverlap(p.x, p.y + p.h - 14, p.w, 16, s.x, s.y - 4, s.w, s.h + 4)
      ) {
        p.vy = s.power;
        p.onGround = false;
        p.jumpsLeft = p.maxJumps;
        p.squashX = 0.72;
        p.squashY = 1.35;
        s.compress = 1;
        sound.playSpring();
        this.spawnParticles(s.x + s.w / 2, s.y, 8, ['#fde047', '#ef4444', '#ffffff'], {
          speedMin: 70,
          speedMax: 180,
          upwardBias: 150,
          life: 0.4,
        });
      }
    }
  }

  private updateDonuts(dt: number): void {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;

    for (const d of this.level.donuts) {
      if (d.collected) continue;

      if (d.fromBlock && d.vy !== undefined) {
        d.y += d.vy * dt;
        d.vy += 680 * dt;
        if (d.vy > 0) {
          d.fromBlock = false;
          d.vy = undefined;
        }
      }

      const dx = pcx - d.x;
      const dy = pcy - d.y;
      const collectDist = d.radius + 24;
      if (dx * dx + dy * dy <= collectDist * collectDist) {
        d.collected = true;
        this.collectItem(d);
      }
    }
  }

  private collectItem(d: DonutItem): void {
    if (d.kind === 'heart') {
      if (this.player.hp < this.player.maxHp) {
        this.player.hp += 1;
        this.spawnFloatingText(d.x, d.y - 12, '+1 Heart!', '#fb7185', 1.15);
      } else {
        this.score += 100;
        this.spawnFloatingText(d.x, d.y - 12, '+100', '#fb7185', 1.15);
      }
      sound.playHeart();
      this.spawnParticles(d.x, d.y, 12, ['#f43f5e', '#fda4af', '#ffffff'], {
        shape: 'star',
        speedMin: 70,
        speedMax: 180,
      });
      return;
    }

    if (d.kind === 'star') {
      this.player.starTimer = 7.0;
      this.score += 150;
      sound.playStarPower();
      this.spawnFloatingText(d.x, d.y - 14, 'Star Power!', '#fde047', 1.25);
      this.spawnParticles(d.x, d.y, 18, ['#fde047', '#38bdf8', '#f472b6', '#4ade80'], {
        shape: 'star',
        speedMin: 100,
        speedMax: 260,
        life: 0.65,
      });
      return;
    }

    // Donut pickup with fun rapid combo multiplier!
    this.levelDonutsCollected += 1;
    this.totalDonutsRun += 1;
    this.saved.totalDonutsEver += 1;
    this.comboCount = Math.min(8, this.comboCount + 1);
    this.comboTimer = 2.0;

    const base = d.kind === 'golden' ? 50 : d.kind === 'glazed' ? 15 : 10;
    const bonus = d.kind === 'golden' ? 0 : (this.comboCount - 1) * 2;
    const pts = base + bonus;
    this.score += pts;

    sound.playDonut(this.comboCount, d.kind === 'golden');
    const colors =
      d.kind === 'golden'
        ? ['#fde047', '#f59e0b', '#ffffff']
        : d.kind === 'glazed'
          ? ['#fef3c7', '#fbbf24', '#ffffff']
          : ['#f472b6', '#fde047', '#38bdf8', '#4ade80'];

    this.spawnParticles(d.x, d.y, d.kind === 'golden' ? 14 : 8, colors, {
      speedMin: 60,
      speedMax: 190,
      sizeMin: 3,
      sizeMax: 6,
      shape: d.kind === 'golden' ? 'star' : 'rect',
    });
    this.spawnFloatingText(
      d.x,
      d.y - 12,
      this.comboCount >= 4 && d.kind !== 'golden' ? `+${pts} (${this.comboCount}x)` : `+${pts}`,
      d.kind === 'golden' ? '#fde047' : '#ffffff',
      d.kind === 'golden' ? 1.2 : 0.95
    );
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    for (const e of this.level.enemies) {
      if (!e.alive) {
        e.squishTimer = Math.max(0, e.squishTimer - dt);
        continue;
      }

      if (e.kind === 'bird') {
        e.x += e.vx * dt;
        if (e.x < e.minX) {
          e.x = e.minX;
          e.vx = Math.abs(e.vx);
        } else if (e.x > e.maxX) {
          e.x = e.maxX;
          e.vx = -Math.abs(e.vx);
        }
        e.facing = e.vx >= 0 ? 1 : -1;
        e.y = e.baseY + Math.sin(this.worldTime * 3.8 + e.phase) * 26;
      } else {
        e.x += e.vx * dt;
        if (e.x < e.minX) {
          e.x = e.minX;
          e.vx = Math.abs(e.vx);
        } else if (e.x > e.maxX) {
          e.x = e.maxX;
          e.vx = -Math.abs(e.vx);
        }
        e.facing = e.vx >= 0 ? 1 : -1;

        if (e.kind === 'gumdrop') {
          const hop = Math.abs(Math.sin(this.worldTime * 4.5 + e.phase));
          e.y = e.baseY - hop * 46;
        }
      }

      // Collision with player
      if (this.aabbOverlap(p.x + 3, p.y + 4, p.w - 6, p.h - 4, e.x + 3, e.y + 3, e.w - 6, e.h - 6)) {
        if (p.starTimer > 0) {
          this.defeatEnemy(e, false);
        } else if (p.vy > 0 && p.y + p.h - p.vy * dt <= e.y + e.h * 0.62) {
          this.defeatEnemy(e, true);
        } else {
          this.damagePlayer(`Bumped by a ${e.kind}!`, e.x + e.w / 2);
        }
      }
    }
  }

  private defeatEnemy(e: Enemy, bounce: boolean): void {
    e.alive = false;
    e.squishTimer = 0.35;
    this.comboCount = Math.min(8, this.comboCount + 1);
    this.comboTimer = 2.2;
    const pts = 50 + (this.comboCount - 1) * 25;
    this.score += pts;

    if (bounce) {
      this.player.vy = this.input.jumpHeld ? -570 : -430;
      this.player.jumpsLeft = this.player.maxJumps;
      this.player.squashX = 0.8;
      this.player.squashY = 1.24;
    }
    this.hitstopTimer = 0.04;
    this.triggerShake(5, 0.14);
    sound.playStomp(this.comboCount);
    this.spawnParticles(e.x + e.w / 2, e.y + e.h / 2, 12, ['#fde047', '#f472b6', '#ffffff'], {
      shape: 'star',
      speedMin: 80,
      speedMax: 220,
    });
    this.spawnFloatingText(e.x + e.w / 2, e.y - 6, `+${pts}`, '#fde047', 1.15);
  }

  private updateBoss(dt: number): void {
    const b = this.level.boss;
    if (!b) return;
    const p = this.player;

    // Trigger Arena Lock & Boss Intro when player approaches
    if (!this.arenaLocked && this.level.arenaLockX !== undefined && p.x >= this.level.arenaLockX) {
      this.arenaLocked = true;
      this.phase = 'BOSS_INTRO';
      this.bossIntroTimer = 1.65;
      this.bossIntroName = b.name;
      this.bossIntroTitle = b.title;
      sound.playBossWarning();
      this.triggerShake(7, 0.32);
      this.emitHud();
      return;
    }

    if (!this.arenaLocked) return;

    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
    b.squashX += (1 - b.squashX) * Math.min(1, dt * 11);
    b.squashY += (1 - b.squashY) * Math.min(1, dt * 11);

    if (b.state === 'defeated') {
      b.defeatedTimer += dt;
      this.bossClearDelay += dt;
      if (this.bossClearDelay >= 1.85) {
        this.completeLevel(b.name);
      }
      return;
    }

    const bCenterX = b.x + b.w / 2;
    const pCenterX = p.x + p.w / 2;
    const rageFactor = 1 + (1 - b.hp / b.maxHp) * 0.45; // subtly faster as HP drops!

    // Boss state machine
    if (b.state === 'patrol') {
      b.facing = pCenterX < bCenterX ? -1 : 1;
      const moveSpeed = 95 * rageFactor;
      b.vx = b.facing * moveSpeed;
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.vx = 0;
        b.state = 'telegraph';
        b.stateTimer = 0.65 / Math.min(1.25, rageFactor);
        // Cycle attack types by boss!
        const patternMod = b.kind === 'king_crumb' ? 2 : 3;
        const pick = b.attackPattern % patternMod;
        b.attackPattern += 1;
        if (b.kind === 'baron_glaze') {
          b.telegraphType = pick === 0 ? 'barrage' : pick === 1 ? 'charge' : 'leap';
        } else if (b.kind === 'king_crumb') {
          b.telegraphType = pick === 0 ? 'leap' : 'charge';
        } else {
          b.telegraphType = pick === 0 ? 'leap' : pick === 1 ? 'barrage' : 'charge';
        }
        b.squashX = 1.24;
        b.squashY = 0.78;
      }
    } else if (b.state === 'telegraph') {
      b.facing = pCenterX < bCenterX ? -1 : 1;
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        if (b.telegraphType === 'leap') {
          b.state = 'leap';
          const dir = Math.sign(pCenterX - bCenterX) || -1;
          const dist = Math.min(340, Math.abs(pCenterX - bCenterX));
          b.vx = dir * Math.max(200, dist * 1.15);
          b.vy = -660;
          b.onGround = false;
          b.squashX = 0.78;
          b.squashY = 1.28;
          sound.playJump(false);
        } else if (b.telegraphType === 'charge') {
          b.state = 'charge';
          b.facing = pCenterX < bCenterX ? -1 : 1;
          b.vx = b.facing * (330 * rageFactor);
          b.stateTimer = 1.15;
          b.squashX = 1.2;
          b.squashY = 0.84;
          sound.playBossWarning();
        } else {
          b.state = 'barrage';
          b.stateTimer = 0.9;
          this.fireBossBarrage(b);
        }
      }
    } else if (b.state === 'leap') {
      b.vy += GRAVITY * dt;
      if (b.onGround && b.vy >= 0) {
        // Big ground slam! Spawn twin low shockwave rings to jump over
        b.vx = 0;
        b.squashX = 1.38;
        b.squashY = 0.68;
        this.triggerShake(10, 0.28);
        sound.playBossSlam();
        this.spawnBossShockwaves(b);
        b.state = 'dizzy';
        b.stateTimer = 2.0; // Clear rewarding stomp window!
      }
    } else if (b.state === 'charge') {
      b.stateTimer -= dt;
      if (b.x <= b.arenaLeft + 8 || b.x + b.w >= b.arenaRight - 8 || b.stateTimer <= 0) {
        b.vx = 0;
        this.triggerShake(6, 0.2);
        b.state = 'dizzy';
        b.stateTimer = 1.85;
      }
    } else if (b.state === 'barrage') {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.state = 'dizzy';
        b.stateTimer = 1.75;
      }
    } else if (b.state === 'dizzy') {
      b.vx = 0;
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.state = 'patrol';
        b.stateTimer = 0.95;
      }
    } else if (b.state === 'hurt') {
      b.vx = 0;
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.state = 'patrol';
        b.stateTimer = 0.65;
      }
    }

    // Integrate boss motion
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y + b.h >= b.floorY) {
      b.y = b.floorY - b.h;
      b.vy = 0;
      b.onGround = true;
    } else {
      b.onGround = false;
    }
    if (b.x < b.arenaLeft + 4) b.x = b.arenaLeft + 4;
    if (b.x + b.w > b.arenaRight - 4) b.x = b.arenaRight - b.w - 4;

    // Player vs Boss collision (generous stomp detection!)
    if (this.aabbOverlap(p.x + 4, p.y + 4, p.w - 8, p.h - 4, b.x + 6, b.y + 4, b.w - 12, b.h - 6)) {
      const playerFalling = p.vy > -10;
      const landedAbove = p.y + p.h - p.vy * dt <= b.y + b.h * 0.56;
      if ((playerFalling && landedAbove && b.state !== 'hurt') || (p.starTimer > 0 && b.state !== 'hurt')) {
        this.damageBoss(b);
      } else if (b.state !== 'hurt' && b.state !== 'dizzy') {
        this.damagePlayer(`Hit by ${b.name}!`, b.x + b.w / 2);
      } else if (b.state === 'dizzy' && landedAbove) {
        this.damageBoss(b);
      }
    }
  }

  private spawnBossShockwaves(b: BossEntity): void {
    const baseY = b.floorY - 12;
    const spd = b.kind === 'chef_magma' ? 320 : 265;
    const color = b.kind === 'chef_magma' ? '#f97316' : '#fbbf24';
    this.projectiles.push(
      {
        id: this.projIdCounter++,
        x: b.x + 12,
        y: baseY,
        vx: -spd,
        vy: 0,
        radius: 17,
        kind: 'shockwave',
        color,
        life: 3.2,
        maxLife: 3.2,
        direction: -1,
      },
      {
        id: this.projIdCounter++,
        x: b.x + b.w - 12,
        y: baseY,
        vx: spd,
        vy: 0,
        radius: 17,
        kind: 'shockwave',
        color,
        life: 3.2,
        maxLife: 3.2,
        direction: 1,
      }
    );
    this.spawnParticles(b.x + b.w / 2, b.floorY - 4, 14, ['#fde68a', '#f59e0b', '#ffffff'], {
      speedMin: 120,
      speedMax: 280,
      upwardBias: 80,
    });
  }

  private fireBossBarrage(b: BossEntity): void {
    const count = b.kind === 'chef_magma' ? 3 : 2;
    const pCenterX = this.player.x + this.player.w / 2;
    const bCenterX = b.x + b.w / 2;
    const dir = Math.sign(pCenterX - bCenterX) || -1;
    sound.playBossWarning();

    for (let i = 0; i < count; i++) {
      this.projectiles.push({
        id: this.projIdCounter++,
        x: bCenterX + dir * 24,
        y: b.y + b.h * 0.35,
        vx: dir * (210 + i * 95),
        vy: -280 - i * 65,
        radius: 13,
        kind: 'fireball',
        color: b.kind === 'baron_glaze' ? '#ec4899' : '#f97316',
        life: 3.4,
        maxLife: 3.4,
      });
    }
  }

  private damageBoss(b: BossEntity): void {
    b.hp -= 1;
    b.hitFlash = 0.7;
    b.squashX = 1.42;
    b.squashY = 0.62;
    this.score += 250;

    // Safely launch player up & away
    this.player.vy = -590;
    this.player.jumpsLeft = this.player.maxJumps;
    this.player.invulnTimer = 0.65;
    this.hitstopTimer = 0.075;
    this.triggerShake(11, 0.28);

    this.spawnParticles(b.x + b.w / 2, b.y + 18, 22, ['#fde047', '#f472b6', '#38bdf8', '#ffffff'], {
      shape: 'star',
      speedMin: 110,
      speedMax: 310,
      life: 0.68,
    });

    if (b.hp <= 0) {
      b.state = 'defeated';
      b.defeatedTimer = 0;
      this.projectiles = [];
      this.score += 500;
      sound.playBossDefeat();
      this.spawnFloatingText(b.x + b.w / 2, b.y - 24, `${b.name} Defeated!`, '#fde047', 1.35);

      // Shower the arena with joyful golden donuts!
      for (let i = 0; i < 10; i++) {
        this.level.donuts.push({
          id: Date.now() + i * 71,
          x: b.x + b.w / 2 + (Math.random() - 0.5) * 240,
          y: b.y - 40 - Math.random() * 80,
          radius: 18,
          kind: 'golden',
          collected: false,
          bobOffset: i * 0.4,
        });
      }
      this.emitHud();
    } else {
      b.state = 'hurt';
      b.stateTimer = 0.7;
      sound.playBossHit();
      this.spawnFloatingText(b.x + b.w / 2, b.y - 16, `Ouch! (${b.hp}/${b.maxHp})`, '#fde047', 1.2);
      // Spawn a helpful floating donut after each hit
      this.level.donuts.push({
        id: Date.now() + 991,
        x: b.arenaLeft + 160 + Math.random() * (b.arenaRight - b.arenaLeft - 320),
        y: b.floorY - 190,
        radius: 17,
        kind: 'glazed',
        collected: false,
        bobOffset: 0,
      });
      this.emitHud();
    }
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;
    const kept: Projectile[] = [];

    for (const proj of this.projectiles) {
      proj.life -= dt;
      proj.x += proj.vx * dt;
      if (proj.kind === 'fireball') {
        proj.vy += 680 * dt;
        proj.y += proj.vy * dt;
        if (proj.y + proj.radius >= this.level.groundY) {
          proj.y = this.level.groundY - proj.radius;
          proj.vy = -Math.abs(proj.vy) * 0.72;
        }
      }

      if (proj.life <= 0) continue;

      const pcx = p.x + p.w / 2;
      const pcy = p.y + p.h / 2;
      const dx = pcx - proj.x;
      const dy = pcy - proj.y;
      const hitDist = proj.radius + 17;
      if (dx * dx + dy * dy <= hitDist * hitDist) {
        if (p.starTimer > 0) {
          this.spawnParticles(proj.x, proj.y, 8, ['#fde047', '#ffffff'], { shape: 'star' });
          continue;
        }
        this.damagePlayer('Caught by a boss attack!', proj.x);
        continue;
      }

      kept.push(proj);
    }

    this.projectiles = kept;
  }

  private damagePlayer(reason: string, sourceX: number): void {
    const p = this.player;
    if (p.invulnTimer > 0 || p.starTimer > 0) return;

    p.hp -= 1;
    p.invulnTimer = 1.6;
    p.vy = -380;
    p.vx = p.x + p.w / 2 < sourceX ? -240 : 240;
    p.squashX = 1.25;
    p.squashY = 0.78;
    this.comboCount = 0;
    this.hitstopTimer = 0.05;
    this.triggerShake(8, 0.25);
    sound.playHurt();
    this.spawnParticles(p.x + p.w / 2, p.y + p.h / 2, 12, ['#fb7185', '#fef08a', '#ffffff'], {
      speedMin: 80,
      speedMax: 210,
    });
    this.spawnFloatingText(p.x + p.w / 2, p.y - 12, '-1 Heart', '#fb7185');

    if (p.hp <= 0) {
      this.triggerGameOver(reason);
    } else {
      this.emitHud();
    }
  }

  private triggerGameOver(reason: string): void {
    this.gameOverReason = reason;
    this.phase = 'GAME_OVER';
    this.saveProgress();
    sound.playGameOver();
    this.emitHud();
  }

  private updateCheckpointAndGoal(): void {
    const p = this.player;
    if (this.level.checkpoint && !this.level.checkpoint.reached) {
      if (p.x + p.w >= this.level.checkpoint.x - 16) {
        this.level.checkpoint.reached = true;
        sound.playCheckpoint();
        this.spawnFloatingText(this.level.checkpoint.x, this.level.checkpoint.y - 108, 'Checkpoint!', '#4ade80', 1.2);
        this.spawnParticles(this.level.checkpoint.x, this.level.checkpoint.y - 70, 14, ['#4ade80', '#fde047', '#ffffff'], {
          shape: 'star',
        });
      }
    }

    if (!this.level.isBossLevel) {
      if (p.x + p.w / 2 >= this.level.goalX - 18) {
        this.completeLevel(null);
      }
    }
  }

  private completeLevel(bossName: string | null): void {
    if (this.phase === 'LEVEL_CLEAR') return;
    this.defeatedBossName = bossName;
    this.score += 200 + this.level.levelNumber * 50;
    this.phase = 'LEVEL_CLEAR';
    if (this.currentLevelNum + 1 > this.saved.bestLevel) {
      this.saved.bestLevel = this.currentLevelNum + 1;
    }
    this.saveProgress();
    if (!bossName) sound.playLevelClear();
    this.spawnParticles(
      this.player.x + this.player.w / 2,
      this.player.y,
      28,
      ['#fde047', '#f472b6', '#38bdf8', '#4ade80', '#ffffff'],
      { shape: 'rect', speedMin: 120, speedMax: 340, life: 1.0, upwardBias: 180 }
    );
    this.emitHud();
  }

  private updateParticles(dt: number): void {
    const alive: Particle[] = [];
    for (const pt of this.particles) {
      pt.life -= dt;
      if (pt.life <= 0) continue;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      pt.rotation += pt.vRot * dt;
      alive.push(pt);
    }
    this.particles = alive;
  }

  private updateFloatingTexts(dt: number): void {
    const alive: FloatingText[] = [];
    for (const ft of this.floatingTexts) {
      ft.life -= dt;
      if (ft.life <= 0) continue;
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
      alive.push(ft);
    }
    this.floatingTexts = alive;
  }

  private updateCamera(dt: number): void {
    const scale = this.getScale();
    const visibleW = this.viewW / scale;
    let targetX = this.player.x - visibleW * 0.36;

    if (this.arenaLocked && this.level.arenaLeft !== undefined && this.level.arenaRight !== undefined) {
      const arenaCenter = (this.level.arenaLeft + this.level.arenaRight) / 2;
      targetX = arenaCenter - visibleW / 2;
    }

    const maxCamX = Math.max(0, this.level.worldWidth - visibleW);
    targetX = Math.max(0, Math.min(maxCamX, targetX));
    this.cameraX += (targetX - this.cameraX) * Math.min(1, dt * 7.5);
  }

  private aabbOverlap(
    ax: number,
    ay: number,
    aw: number,
    ah: number,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  private render(): void {
    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;

    renderFrame(this.ctx, this.viewW, this.viewH, {
      level: this.level,
      player: this.player,
      projectiles: this.projectiles,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      shakeX,
      shakeY,
      time: this.worldTime,
    });
  }

  private emitHud(): void {
    const boss = this.level.boss;
    const totalDonuts = this.level.donuts.filter(
      (d) => d.kind === 'strawberry' || d.kind === 'glazed' || d.kind === 'golden'
    ).length;

    this.onHudUpdate({
      phase: this.phase,
      level: this.currentLevelNum,
      biomeName: this.level.biome.name,
      isBossLevel: this.level.isBossLevel,
      bossName: boss ? boss.name : '',
      bossHp: boss ? Math.max(0, boss.hp) : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      donuts: this.totalDonutsRun,
      totalDonuts,
      score: this.score,
      bestScore: Math.max(this.saved.bestScore, this.score),
      bestLevel: Math.max(this.saved.bestLevel, this.currentLevelNum),
      starTimeLeft: this.player.starTimer,
      elapsedTime: this.elapsedTime,
      levelDonutsCollected: this.levelDonutsCollected,
      comboCount: this.comboCount,
      muted: sound.isMuted(),
      defeatedBossName: this.defeatedBossName,
      gameOverReason: this.gameOverReason,
      bossIntroTitle: this.bossIntroTitle,
      bossIntroName: this.bossIntroName,
    });
  }
}
