import {
  BiomePalette,
  BossEntity,
  Checkpoint,
  DecorationProp,
  DonutItem,
  Enemy,
  FloatingText,
  Hazard,
  LevelData,
  Particle,
  Platform,
  PlayerState,
  Projectile,
  SpringPad,
} from './types';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  biome: BiomePalette,
  viewW: number,
  viewH: number,
  cameraX: number,
  time: number
): void {
  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
  skyGrad.addColorStop(0, biome.skyTop);
  skyGrad.addColorStop(1, biome.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  // Sun with soft glow rings
  const sunX = viewW * 0.78 - ((cameraX * 0.02) % (viewW * 0.5));
  const sunY = viewH * 0.2;
  ctx.save();
  ctx.fillStyle = biome.sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 96 + Math.sin(time * 1.4) * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = biome.sunColor;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Fluffy parallax clouds
  const drawCloud = (cx: number, cy: number, scale: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    // Soft underside shadow
    ctx.fillStyle = biome.cloudShade;
    ctx.beginPath();
    ctx.arc(-26, 8, 22, 0, Math.PI * 2);
    ctx.arc(0, 2, 28, 0, Math.PI * 2);
    ctx.arc(28, 8, 22, 0, Math.PI * 2);
    ctx.fill();
    // Crisp white puff
    ctx.fillStyle = biome.cloudColor;
    ctx.beginPath();
    ctx.arc(-26, 3, 21, 0, Math.PI * 2);
    ctx.arc(0, -4, 27, 0, Math.PI * 2);
    ctx.arc(28, 3, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const cloudWrap = viewW + 320;
  for (let i = 0; i < 6; i++) {
    const rawX = i * 260 + time * (10 + (i % 3) * 4) - cameraX * (0.1 + (i % 2) * 0.05);
    const cx = (((rawX % cloudWrap) + cloudWrap) % cloudWrap) - 160;
    const cy = 72 + (i % 3) * 52;
    drawCloud(cx, cy, 0.8 + (i % 3) * 0.24);
  }

  // Rolling parallax hills (far, mid, near)
  const drawHillLayer = (
    color: string,
    baseY: number,
    amp: number,
    freq: number,
    parallax: number,
    phase: number
  ) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, viewH);
    const step = 28;
    for (let sx = 0; sx <= viewW + step; sx += step) {
      const worldSample = sx + cameraX * parallax;
      const h =
        Math.sin(worldSample * freq + phase) * amp +
        Math.sin(worldSample * freq * 2.1 + phase * 1.4) * (amp * 0.25);
      ctx.lineTo(sx, baseY - h);
    }
    ctx.lineTo(viewW, viewH);
    ctx.closePath();
    ctx.fill();
  };

  drawHillLayer(biome.hillFar, viewH * 0.72, 46, 0.0032, 0.14, 0.4);
  drawHillLayer(biome.hillMid, viewH * 0.8, 36, 0.0046, 0.26, 2.2);
  drawHillLayer(biome.hillNear, viewH * 0.88, 22, 0.0064, 0.4, 4.1);
}

function drawDecorations(
  ctx: CanvasRenderingContext2D,
  decorations: DecorationProp[],
  biome: BiomePalette,
  time: number
): void {
  for (const d of decorations) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.scale(d.scale, d.scale);

    if (d.kind === 'bush') {
      ctx.fillStyle = biome.groundTrim;
      ctx.beginPath();
      ctx.arc(-18, -12, 16, 0, Math.PI * 2);
      ctx.arc(0, -20, 22, 0, Math.PI * 2);
      ctx.arc(20, -12, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = biome.groundTop;
      ctx.beginPath();
      ctx.arc(-16, -15, 13, 0, Math.PI * 2);
      ctx.arc(0, -23, 18, 0, Math.PI * 2);
      ctx.arc(18, -15, 13, 0, Math.PI * 2);
      ctx.fill();

      // Tiny berry highlight dots
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-8, -22, 2.8, 0, Math.PI * 2);
      ctx.arc(10, -17, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'flower') {
      const sway = Math.sin(time * 2.5 + d.x * 0.05) * 3;
      ctx.strokeStyle = biome.groundTrim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(sway * 0.5, -12, sway, -22);
      ctx.stroke();

      ctx.translate(sway, -22);
      ctx.fillStyle = d.color || '#fb7185';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 6, Math.sin(a) * 6, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'tree') {
      ctx.fillStyle = biome.treeTrunk;
      roundRect(ctx, -8, -58, 16, 60, 4);
      ctx.fill();
      ctx.fillStyle = biome.groundTrim;
      ctx.beginPath();
      ctx.arc(0, -68, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = biome.treeFoliage;
      ctx.beginPath();
      ctx.arc(-14, -64, 22, 0, Math.PI * 2);
      ctx.arc(14, -64, 22, 0, Math.PI * 2);
      ctx.arc(0, -78, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(-8, -84, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'candy') {
      ctx.fillStyle = '#f8fafc';
      roundRect(ctx, -5, -62, 10, 64, 4);
      ctx.fill();
      ctx.strokeStyle = d.color || '#f472b6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -74, 18, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -74, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -74, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = d.color || '#f472b6';
      ctx.fill();
    } else if (d.kind === 'sign') {
      ctx.fillStyle = '#78350f';
      roundRect(ctx, -5, -48, 10, 48, 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3;
      roundRect(ctx, -28, -68, 56, 30, 6);
      ctx.fill();
      ctx.stroke();
      // Right arrow painted on sign
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(-14, -56);
      ctx.lineTo(4, -56);
      ctx.lineTo(4, -61);
      ctx.lineTo(16, -53);
      ctx.lineTo(4, -45);
      ctx.lineTo(4, -50);
      ctx.lineTo(-14, -50);
      ctx.closePath();
      ctx.fill();
    } else if (d.kind === 'banner') {
      ctx.fillStyle = '#78350f';
      roundRect(ctx, -4, -108, 8, 108, 3);
      ctx.fill();
      const wave = Math.sin(time * 4 + d.x) * 4;
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.moveTo(4, -104);
      ctx.quadraticCurveTo(28, -96 + wave, 52, -92 + wave);
      ctx.lineTo(38, -78 + wave * 0.6);
      ctx.lineTo(52, -64 + wave);
      ctx.quadraticCurveTo(28, -66, 4, -64);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -110, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawPlatform(
  ctx: CanvasRenderingContext2D,
  p: Platform,
  biome: BiomePalette,
  time: number
): void {
  if (p.kind === 'crumble' && p.crumbleState === 'fallen') {
    // Faint dashed ghost outline showing where wafer will respawn
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    roundRect(ctx, p.x, p.y, p.w, p.h, 8);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const shakeX = p.kind === 'crumble' && p.crumbleState === 'shaking' ? Math.sin(time * 55) * 4 : 0;
  const bumpY = p.bumpOffset || 0;
  const x = p.x + shakeX;
  const y = p.y + bumpY;

  ctx.save();
  if (p.kind === 'ground' || p.kind === 'bossFloor') {
    // Earth body
    ctx.fillStyle = biome.groundBody;
    ctx.fillRect(x, y + 18, p.w, p.h);

    // Subtle earthy pebble/checkered pattern for rich tactile depth
    ctx.fillStyle = biome.groundAccent;
    const step = 48;
    for (let tx = x + 12; tx < x + p.w - 12; tx += step) {
      for (let ty = y + 36; ty < y + Math.min(p.h, 150); ty += 40) {
        const offset = ((Math.floor(ty / 40) % 2) * 20);
        roundRect(ctx, tx + (offset % 24), ty, 20, 14, 5);
        ctx.fill();
      }
    }

    // Grass trim shadow
    ctx.fillStyle = biome.groundTrim;
    roundRect(ctx, x - 2, y + 12, p.w + 4, 16, 6);
    ctx.fill();

    // Lush rounded grass cap
    ctx.fillStyle = biome.groundTop;
    roundRect(ctx, x - 4, y - 2, p.w + 8, 22, 8);
    ctx.fill();

    // Crisp dark border on top edge for figure-ground clarity
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + p.w, y);
    ctx.stroke();

    // Top specular grass rim
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    roundRect(ctx, x + 6, y + 2, Math.max(0, p.w - 12), 5, 3);
    ctx.fill();
  } else if (p.kind === 'brick') {
    ctx.fillStyle = biome.brickShade;
    roundRect(ctx, x, y + 3, p.w, p.h, 7);
    ctx.fill();
    ctx.fillStyle = biome.brickMain;
    roundRect(ctx, x, y, p.w, p.h - 2, 7);
    ctx.fill();
    ctx.strokeStyle = '#3b1d0f';
    ctx.lineWidth = 2.5;
    roundRect(ctx, x, y, p.w, p.h, 7);
    ctx.stroke();

    // Brick seams
    ctx.strokeStyle = 'rgba(59, 29, 15, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 3, y + p.h * 0.5);
    ctx.lineTo(x + p.w - 3, y + p.h * 0.5);
    for (let bx = x + 32; bx < x + p.w - 8; bx += 32) {
      ctx.moveTo(bx, y + 2);
      ctx.lineTo(bx, y + p.h * 0.5);
      ctx.moveTo(bx - 16, y + p.h * 0.5);
      ctx.lineTo(bx - 16, y + p.h - 2);
    }
    ctx.stroke();

    // Top highlight
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    roundRect(ctx, x + 4, y + 3, p.w - 8, 5, 3);
    ctx.fill();
  } else if (p.kind === 'question') {
    const used = !!p.used;
    const pulse = used ? 0 : Math.sin(time * 5 + p.id) * 0.08;
    ctx.fillStyle = used ? '#9ca3af' : '#f59e0b';
    roundRect(ctx, x, y, p.w, p.h, 8);
    ctx.fill();
    ctx.fillStyle = used ? '#cbd5e1' : '#facc15';
    roundRect(ctx, x + 3, y + 3, p.w - 6, p.h - 8, 6);
    ctx.fill();
    ctx.strokeStyle = used ? '#475569' : '#78350f';
    ctx.lineWidth = 2.8;
    roundRect(ctx, x, y, p.w, p.h, 8);
    ctx.stroke();

    // Corner rivets
    ctx.fillStyle = used ? '#64748b' : '#b45309';
    const rivets = [
      [x + 8, y + 8],
      [x + p.w - 8, y + 8],
      [x + 8, y + p.h - 8],
      [x + p.w - 8, y + p.h - 8],
    ];
    for (const [rx, ry] of rivets) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!used) {
      ctx.save();
      ctx.translate(x + p.w / 2, y + p.h / 2 + 1);
      ctx.scale(1 + pulse, 1 + pulse);
      ctx.font = '700 24px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#78350f';
      ctx.fillText('?', 1.5, 1.5);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('?', 0, 0);
      ctx.restore();
    }
  } else if (p.kind === 'pipe') {
    const topH = p.pipeTopH || 22;
    const bodyX = x + 6;
    const bodyW = p.w - 12;

    // Body
    ctx.fillStyle = biome.pipeMain;
    ctx.fillRect(bodyX, y + topH - 2, bodyW, p.h - topH + 4);
    ctx.fillStyle = biome.pipeLight;
    ctx.fillRect(bodyX + 8, y + topH - 2, 12, p.h - topH + 4);
    ctx.fillStyle = biome.pipeDark;
    ctx.fillRect(bodyX + bodyW - 14, y + topH - 2, 14, p.h - topH + 4);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(bodyX, y + topH - 2, bodyW, p.h - topH + 4);

    // Lip
    ctx.fillStyle = biome.pipeMain;
    roundRect(ctx, x, y, p.w, topH, 5);
    ctx.fill();
    ctx.fillStyle = biome.pipeLight;
    ctx.fillRect(x + 9, y + 3, 14, topH - 6);
    ctx.fillStyle = biome.pipeDark;
    ctx.fillRect(x + p.w - 16, y + 3, 13, topH - 6);
    ctx.strokeStyle = '#0f172a';
    roundRect(ctx, x, y, p.w, topH, 5);
    ctx.stroke();
  } else if (p.kind === 'moving') {
    // Cloud-styled metal glide platform
    ctx.fillStyle = '#475569';
    roundRect(ctx, x, y + 4, p.w, p.h, 12);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    roundRect(ctx, x, y, p.w, p.h - 4, 12);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    roundRect(ctx, x + 8, y + 6, p.w - 16, 7, 3);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.5;
    roundRect(ctx, x, y, p.w, p.h, 12);
    ctx.stroke();
  } else if (p.kind === 'crumble') {
    // Crispy wafer biscuit platform
    ctx.fillStyle = '#d97706';
    roundRect(ctx, x, y, p.w, p.h, 7);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    roundRect(ctx, x + 2, y + 2, p.w - 4, p.h - 7, 5);
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.4;
    roundRect(ctx, x, y, p.w, p.h, 7);
    ctx.stroke();
    // Waffle grid cracks
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.6;
    for (let gx = x + 16; gx < x + p.w - 10; gx += 18) {
      ctx.beginPath();
      ctx.moveTo(gx, y + 4);
      ctx.lineTo(gx, y + p.h - 4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHazard(ctx: CanvasRenderingContext2D, h: Hazard, biome: BiomePalette): void {
  const spikeCount = Math.max(2, Math.round(h.w / 17));
  const sw = h.w / spikeCount;

  ctx.save();
  ctx.fillStyle = biome.hazardColor;
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 2;
  for (let i = 0; i < spikeCount; i++) {
    const sx = h.x + i * sw;
    ctx.beginPath();
    ctx.moveTo(sx, h.y + h.h);
    ctx.lineTo(sx + sw * 0.5, h.y);
    ctx.lineTo(sx + sw, h.y + h.h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Specular edge
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.moveTo(sx + 3, h.y + h.h - 3);
    ctx.lineTo(sx + sw * 0.5, h.y + 4);
    ctx.stroke();
    ctx.strokeStyle = '#1e1b4b';
  }
  ctx.restore();
}

function drawSpring(ctx: CanvasRenderingContext2D, s: SpringPad): void {
  ctx.save();
  const c = s.compress * 10;
  const topY = s.y + c;
  // Base plate
  ctx.fillStyle = '#334155';
  roundRect(ctx, s.x, s.y + s.h - 7, s.w, 7, 3);
  ctx.fill();
  // Coils
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(s.x + 12, s.y + s.h - 7);
  ctx.lineTo(s.x + s.w - 12, topY + 12);
  ctx.moveTo(s.x + s.w - 12, s.y + s.h - 7);
  ctx.lineTo(s.x + 12, topY + 12);
  ctx.stroke();
  // Bouncy red cap
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 2.4;
  roundRect(ctx, s.x - 2, topY, s.w + 4, 13, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fca5a5';
  roundRect(ctx, s.x + 6, topY + 2, s.w - 12, 4, 2);
  ctx.fill();
  ctx.restore();
}

export function drawDonut(ctx: CanvasRenderingContext2D, d: DonutItem, time: number): void {
  if (d.collected) return;
  const bob = Math.sin(time * 4 + d.bobOffset) * 5;
  const x = d.x;
  const y = d.y + bob;
  const r = d.radius;

  ctx.save();
  ctx.translate(x, y);

  if (d.kind === 'heart') {
    const pulse = 1 + Math.sin(time * 5) * 0.08;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#f43f5e';
    ctx.strokeStyle = '#881337';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.72);
    ctx.bezierCurveTo(-r * 1.15, r * 0.05, -r * 0.95, -r * 0.92, 0, -r * 0.28);
    ctx.bezierCurveTo(r * 0.95, -r * 0.92, r * 1.15, r * 0.05, 0, r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 0.22, r * 0.16, r * 0.25, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (d.kind === 'star') {
    ctx.rotate(Math.sin(time * 3) * 0.22);
    const pulse = 1 + Math.sin(time * 7) * 0.1;
    ctx.scale(pulse, pulse);
    // Glow
    ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.fill();
    // 5-point star
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 1.15 : r * 0.52;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cute eyes
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.arc(-4.5, -1, 2.1, 0, Math.PI * 2);
    ctx.arc(4.5, -1, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Soft golden aura for golden donuts
  if (d.kind === 'golden') {
    ctx.fillStyle = 'rgba(253, 224, 71, 0.38)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Slight subtle wobble
  ctx.rotate(Math.sin(time * 2.5 + d.bobOffset) * 0.14);

  // Outer dough base
  ctx.fillStyle = d.kind === 'golden' ? '#f59e0b' : '#d97706';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Frosting ring
  const icingColor =
    d.kind === 'golden'
      ? '#fde047'
      : d.kind === 'glazed'
        ? '#fef3c7'
        : '#f472b6';
  ctx.fillStyle = icingColor;
  ctx.beginPath();
  ctx.arc(0, -1, r * 0.88, 0, Math.PI * 2);
  ctx.fill();

  // Cute icing drips
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center donut hole
  ctx.fillStyle = 'rgba(12, 74, 110, 0.2)';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rainbow sprinkles!
  const sprinkles =
    d.kind === 'golden'
      ? ['#ffffff', '#f97316', '#ef4444', '#ffffff']
      : d.kind === 'glazed'
        ? ['#92400e', '#b45309', '#f59e0b', '#92400e']
        : ['#fde047', '#38bdf8', '#ffffff', '#4ade80', '#ef4444'];
  for (let i = 0; i < sprinkles.length; i++) {
    const a = (i / sprinkles.length) * Math.PI * 2 + 0.2;
    ctx.save();
    ctx.translate(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
    ctx.rotate(a + 0.9);
    ctx.fillStyle = sprinkles[i];
    roundRect(ctx, -3, -1.3, 6, 2.6, 1.3);
    ctx.fill();
    ctx.restore();
  }

  // Gloss shine highlight
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.42, -r * 0.42, r * 0.22, r * 0.11, -0.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, p: PlayerState, time: number): void {
  // Flash transparency during damage invulnerability
  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0 && p.starTimer <= 0) {
    return;
  }

  ctx.save();
  const feetX = p.x + p.w / 2;
  const feetY = p.y + p.h;
  ctx.translate(feetX, feetY);

  // Ground shadow ellipse (helps judge jump landing cleanly)
  ctx.fillStyle = 'rgba(15,23,42,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, -1, 18 * (p.onGround ? 1 : 0.72), 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rainbow star aura!
  if (p.starTimer > 0) {
    const hue = (time * 360) % 360;
    ctx.save();
    ctx.fillStyle = `hsla(${hue}, 95%, 60%, 0.35)`;
    ctx.beginPath();
    ctx.arc(0, -p.h * 0.5, 34 + Math.sin(time * 18) * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.scale(p.facing * p.squashX, p.squashY);

  // Subtle run bounce & tilt
  const moving = Math.abs(p.vx) > 20 && p.onGround;
  const legSwing = moving ? Math.sin(p.runCycle) * 8 : p.onGround ? 0 : 7;
  const bodyBob = moving ? Math.abs(Math.cos(p.runCycle)) * -3.5 : 0;
  ctx.translate(0, bodyBob);

  // Back boot
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = '#3b1d0f';
  ctx.lineWidth = 2.2;
  roundRect(ctx, -11 - legSwing * 0.65, -11, 15, 11, 5);
  ctx.fill();
  ctx.stroke();

  // Front boot
  roundRect(ctx, -1 + legSwing * 0.65, -11, 16, 11, 5);
  ctx.fill();
  ctx.stroke();

  // Blue Overalls torso
  ctx.fillStyle = '#2563eb';
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 2.2;
  roundRect(ctx, -14, -30, 28, 22, 8);
  ctx.fill();
  ctx.stroke();

  // Red shirt sleeves / shoulders
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#7f1d1d';
  roundRect(ctx, -17, -29, 10, 14, 5);
  ctx.fill();
  ctx.stroke();

  // Overall straps
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(-9, -31, 6, 11);
  ctx.fillRect(4, -31, 6, 11);

  // Shiny yellow overall buttons
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(-6, -21, 3, 0, Math.PI * 2);
  ctx.arc(7, -21, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Back hand (white glove)
  const armSwing = moving ? -legSwing * 0.6 : p.onGround ? 0 : -6;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(13 + armSwing * 0.4, -20 + (p.onGround ? 0 : -7), 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Round cute head
  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.arc(1, -39, 15.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute round ear
  ctx.beginPath();
  ctx.arc(-13, -38, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rosy cheek
  ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
  ctx.beginPath();
  ctx.ellipse(9, -35, 3.8, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes (with occasional blink!)
  const isBlinking = p.blinkPhase > 0;
  if (isBlinking) {
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(4, -41);
    ctx.lineTo(10, -41);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(7.5, -41, 2.8, 4.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(8.5, -42.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cute button nose
  ctx.fillStyle = '#fdba74';
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(15.5, -36.5, 4.5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fluffy signature mustache
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.ellipse(10.5, -31.8, 4.5, 2.6, 0.25, 0, Math.PI * 2);
  ctx.ellipse(5, -32.2, 3.8, 2.4, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Red Mario-inspired cap!
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, -44.5, 15.8, Math.PI, Math.PI * 2);
  ctx.lineTo(15.8, -43);
  ctx.lineTo(-15.8, -43);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cap visor
  ctx.fillStyle = '#dc2626';
  roundRect(ctx, 2, -46.5, 18.5, 6.2, 3);
  ctx.fill();
  ctx.stroke();

  // White emblem with tiny pink donut icon on cap!
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(5, -52.5, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f472b6';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(5, -52.5, 2.9, 0, Math.PI * 2);
  ctx.stroke();

  // Front hand (white glove swinging)
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-11 - armSwing * 0.45, -18 + (p.onGround ? 0 : -4), 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  if (!e.alive && e.squishTimer <= 0) return;

  ctx.save();
  const cx = e.x + e.w / 2;
  const feetY = e.y + e.h;
  ctx.translate(cx, feetY);

  if (!e.alive) {
    ctx.scale(1.3, 0.32);
  }

  const walk = Math.sin(time * 9 + e.id);

  if (e.kind === 'crumb') {
    // Cute grumpy brown puff mushroom-beetle
    ctx.fillStyle = '#3b1d0f';
    roundRect(ctx, -15 + walk * 2.5, -8, 12, 8, 4);
    ctx.fill();
    roundRect(ctx, 3 - walk * 2.5, -8, 12, 8, 4);
    ctx.fill();

    // Stem/belly
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2.2;
    roundRect(ctx, -11, -18, 22, 13, 6);
    ctx.fill();
    ctx.stroke();

    // Mushroom cap dome
    ctx.fillStyle = '#9a3412';
    ctx.beginPath();
    ctx.moveTo(-20, -16);
    ctx.quadraticCurveTo(0, -44, 20, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Frosting speckles on cap
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(-9, -25, 3, 0, Math.PI * 2);
    ctx.arc(8, -26, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Expressive angry eyebrows & eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-6, -15, 4.2, 0, Math.PI * 2);
    ctx.arc(6, -15, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-5.5, -14.5, 2, 0, Math.PI * 2);
    ctx.arc(5.5, -14.5, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-10, -21);
    ctx.lineTo(-2, -18);
    ctx.moveTo(10, -21);
    ctx.lineTo(2, -18);
    ctx.stroke();
  } else if (e.kind === 'gumdrop') {
    // Bouncy purple jelly slime
    ctx.fillStyle = '#a855f7';
    ctx.strokeStyle = '#4c1d95';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-18, -4);
    ctx.quadraticCurveTo(-18, -36, 0, -36);
    ctx.quadraticCurveTo(18, -36, 18, -4);
    ctx.quadraticCurveTo(0, 2, -18, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(-7, -25, 5, 3, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-6, -16, 2.7, 0, Math.PI * 2);
    ctx.arc(6, -16, 2.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'bird') {
    // Fluttering berry bird
    ctx.translate(0, -16);
    ctx.scale(e.facing, 1);
    const wing = Math.sin(time * 16 + e.phase) * 9;

    // Wing
    ctx.fillStyle = '#fb7185';
    ctx.strokeStyle = '#881337';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-4, -2 + wing * 0.4, 10, 7, wing * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Body
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Beak
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(14, -4);
    ctx.lineTo(24, 1);
    ctx.lineTo(14, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(8, -4, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(9.5, -4, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'roller') {
    // Spinning sprinkle boulder
    ctx.translate(0, -19);
    ctx.rotate(time * (e.vx > 0 ? 5 : -5));
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = '#271203';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Frost swirl lines
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 1.4);
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(-5, -5, 2.5, 0, Math.PI * 2);
    ctx.arc(7, 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawBoss(ctx: CanvasRenderingContext2D, b: BossEntity, time: number): void {
  if (b.state === 'defeated' && b.defeatedTimer > 1.2) return;

  ctx.save();
  const cx = b.x + b.w / 2;
  const feetY = b.y + b.h;
  ctx.translate(cx, feetY);

  // Ground shadow
  ctx.fillStyle = 'rgba(15,23,42,0.24)';
  ctx.beginPath();
  ctx.ellipse(0, -2, b.w * 0.48, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Telegraph glow ring before big attacks!
  if (b.state === 'telegraph') {
    const pulse = 0.5 + 0.5 * Math.sin(time * 24);
    ctx.fillStyle = `rgba(251, 191, 36, ${0.25 + pulse * 0.25})`;
    ctx.beginPath();
    ctx.arc(0, -b.h * 0.45, b.w * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }

  // Defeated fade/spin
  if (b.state === 'defeated') {
    ctx.globalAlpha = Math.max(0, 1 - b.defeatedTimer / 1.2);
    ctx.rotate(b.defeatedTimer * 4);
  }

  ctx.scale(b.facing * b.squashX, b.squashY);

  const isFlashing = b.hitFlash > 0 && Math.floor(b.hitFlash * 20) % 2 === 0;

  if (b.kind === 'king_crumb') {
    // Giant crowned grumpy crumb king!
    const bob = b.onGround ? Math.sin(time * 6) * 2.5 : 0;
    ctx.translate(0, bob);

    // Big royal boots
    ctx.fillStyle = '#451a03';
    roundRect(ctx, -38, -18, 26, 18, 8);
    ctx.fill();
    roundRect(ctx, 12, -18, 26, 18, 8);
    ctx.fill();

    // Belly
    ctx.fillStyle = isFlashing ? '#ffffff' : '#fef3c7';
    ctx.strokeStyle = '#3b1d0f';
    ctx.lineWidth = 3.5;
    roundRect(ctx, -36, -54, 72, 42, 16);
    ctx.fill();
    ctx.stroke();

    // Giant shell/cap dome
    ctx.fillStyle = isFlashing ? '#fef08a' : '#b45309';
    ctx.beginPath();
    ctx.moveTo(-48, -40);
    ctx.quadraticCurveTo(0, -108, 48, -40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pink frosting crown trim
    ctx.fillStyle = isFlashing ? '#ffffff' : '#ec4899';
    ctx.beginPath();
    ctx.moveTo(-44, -42);
    for (let i = -3; i <= 3; i++) {
      ctx.arc(i * 13, -44 + (i % 2 === 0 ? 4 : 0), 8, 0, Math.PI);
    }
    ctx.lineTo(44, -42);
    ctx.closePath();
    ctx.fill();

    // Golden Crown on top!
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-24, -76);
    ctx.lineTo(-28, -98);
    ctx.lineTo(-10, -86);
    ctx.lineTo(0, -104);
    ctx.lineTo(10, -86);
    ctx.lineTo(28, -98);
    ctx.lineTo(24, -76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Ruby jewel
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -83, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Fierce expressive eyes
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(-15, -34, 9, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(15, -34, 9, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-13, -33, 4, 0, Math.PI * 2);
    ctx.arc(17, -33, 4, 0, Math.PI * 2);
    ctx.fill();

    // Thick angry brows
    ctx.strokeStyle = '#3b1d0f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-27, -47);
    ctx.lineTo(-5, -39);
    ctx.moveTo(27, -47);
    ctx.lineTo(5, -39);
    ctx.stroke();
  } else if (b.kind === 'baron_glaze') {
    // Tall Frost-Swirl Wizard Boss
    const bob = Math.sin(time * 5) * 4;
    ctx.translate(0, bob);

    // Cloak robe
    ctx.fillStyle = isFlashing ? '#ffffff' : '#6d28d9';
    ctx.strokeStyle = '#2e1065';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-40, 0);
    ctx.quadraticCurveTo(-36, -68, 0, -76);
    ctx.quadraticCurveTo(36, -68, 40, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cream frosting cape collar
    ctx.fillStyle = isFlashing ? '#fde047' : '#f5d0fe';
    ctx.beginPath();
    ctx.ellipse(0, -60, 34, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing yellow eyes under shadow brim
    ctx.fillStyle = '#1e1b4b';
    roundRect(ctx, -26, -74, 52, 22, 10);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(-11, -63, 5.5, 6.5, 0, 0, Math.PI * 2);
    ctx.ellipse(11, -63, 5.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Swirl wizard hat
    ctx.fillStyle = '#ec4899';
    ctx.strokeStyle = '#831843';
    ctx.beginPath();
    ctx.moveTo(-34, -74);
    ctx.quadraticCurveTo(0, -124, 18, -112);
    ctx.quadraticCurveTo(10, -90, 34, -74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cherry topper!
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(17, -114, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Magic sprinkle wand
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(26, -34);
    ctx.lineTo(48, -62);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(48, -64, 9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Chef Magma: fiery beetle-chef boss!
    const bob = b.onGround ? Math.sin(time * 7) * 3 : 0;
    ctx.translate(0, bob);

    // Armored ember boots
    ctx.fillStyle = '#450a0a';
    roundRect(ctx, -40, -18, 28, 18, 7);
    ctx.fill();
    roundRect(ctx, 12, -18, 28, 18, 7);
    ctx.fill();

    // Body
    ctx.fillStyle = isFlashing ? '#ffffff' : '#b91c1c';
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 3.6;
    roundRect(ctx, -46, -68, 92, 56, 22);
    ctx.fill();
    ctx.stroke();

    // Apron front
    ctx.fillStyle = '#fff7ed';
    roundRect(ctx, -28, -50, 56, 36, 10);
    ctx.fill();
    ctx.stroke();

    // Puffy white chef toque hat
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-20, -88, 16, 0, Math.PI * 2);
    ctx.arc(0, -96, 20, 0, Math.PI * 2);
    ctx.arc(20, -88, 16, 0, Math.PI * 2);
    ctx.fill();
    roundRect(ctx, -30, -84, 60, 20, 5);
    ctx.fill();
    ctx.stroke();

    // Flame stripe on hat
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-28, -72, 56, 6);

    // Fierce glowing eyes + mustache
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(-16, -42, 7.5, 8.5, 0, 0, Math.PI * 2);
    ctx.ellipse(16, -42, 7.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.arc(-15, -42, 3.6, 0, Math.PI * 2);
    ctx.arc(17, -42, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.ellipse(-10, -28, 11, 4.5, 0.2, 0, Math.PI * 2);
    ctx.ellipse(10, -28, 11, 4.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Floating telegraph exclamation mark OR dizzy stomp stars (always upright!)
  ctx.save();
  ctx.translate(cx, b.y - 26);
  if (b.state === 'telegraph') {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -14, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 22px Fredoka, sans-serif';
    ctx.fillStyle = '#7f1d1d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, -13);
  } else if (b.state === 'dizzy') {
    // Orbiting stars + clear "STOMP!" arrow cue
    for (let i = 0; i < 3; i++) {
      const a = time * 5 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 32;
      const sy = Math.sin(a) * 9 - 14;
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    const bounce = Math.sin(time * 9) * 5;
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -2 + bounce);
    ctx.lineTo(-10, -16 + bounce);
    ctx.lineTo(10, -16 + bounce);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawProjectile(ctx: CanvasRenderingContext2D, proj: Projectile, time: number): void {
  ctx.save();
  ctx.translate(proj.x, proj.y);
  if (proj.kind === 'shockwave') {
    ctx.fillStyle = proj.color;
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, proj.radius * 1.15, proj.radius * 0.9, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(0, -proj.radius * 0.35, proj.radius * 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.rotate(time * 10);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.38)';
    ctx.beginPath();
    ctx.arc(0, 0, proj.radius * 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = proj.color;
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(-3, -3, proj.radius * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCheckpoint(ctx: CanvasRenderingContext2D, cp: Checkpoint, time: number): void {
  ctx.save();
  ctx.translate(cp.x, cp.y);
  ctx.fillStyle = '#475569';
  roundRect(ctx, -4, -92, 8, 92, 3);
  ctx.fill();

  const wave = cp.reached ? Math.sin(time * 7) * 4 : 0;
  ctx.fillStyle = cp.reached ? '#22c55e' : '#f59e0b';
  ctx.strokeStyle = cp.reached ? '#14532d' : '#78350f';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(4, -88);
  ctx.lineTo(44, -74 + wave);
  ctx.lineTo(4, -56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(0, -94, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGoalArch(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  ctx.save();
  ctx.translate(x, y);

  // Two candy striped pillars
  const pillarX = [-44, 34];
  for (const px of pillarX) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.5;
    roundRect(ctx, px, -138, 12, 138, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f43f5e';
    for (let sy = -126; sy < -10; sy += 26) {
      ctx.fillRect(px + 1, sy, 10, 12);
    }
  }

  // Spinning giant golden goal donut crown above arch!
  const bob = Math.sin(time * 3.5) * 6;
  ctx.save();
  ctx.translate(0, -158 + bob);
  ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(0, -1, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Checkered finish banner across pillars
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, -40, -116, 82, 18, 4);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(-38 + i * 10, i % 2 === 0 ? -115 : -107, 9, 8);
  }
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  roundRect(ctx, -40, -116, 82, 18, 4);
  ctx.stroke();

  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const pt of particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rotation);

    if (pt.shape === 'circle') {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'rect') {
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size, -pt.size * 0.55, pt.size * 2, pt.size * 1.1);
    } else if (pt.shape === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * (1.8 - alpha * 0.8), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? pt.size * 1.4 : pt.size * 0.55;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
  for (const ft of texts) {
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(ft.x, ft.y);
    ctx.scale(ft.scale, ft.scale);
    ctx.font = '700 20px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);
    ctx.restore();
  }
}

export interface RenderContext {
  level: LevelData;
  player: PlayerState;
  projectiles: Projectile[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  cameraX: number;
  cameraY: number;
  shakeX: number;
  shakeY: number;
  time: number;
}

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  state: RenderContext
): void {
  const { level, player, projectiles, particles, floatingTexts, cameraX, shakeX, shakeY, time } = state;

  // Responsive vertical scaling so the world fills any desktop/tablet/mobile height cleanly
  const scale = Math.max(0.65, Math.min(1.4, viewH / level.worldHeight));
  const scaledW = viewW / scale;
  const scaledH = viewH / scale;
  const worldOffsetY = scaledH - level.worldHeight;

  ctx.save();
  // Sky & hills fill entire physical screen cleanly
  drawBackground(ctx, level.biome, viewW, viewH, cameraX, time);

  // Transform into world coordinates with screen shake
  ctx.scale(scale, scale);
  ctx.translate(-cameraX + shakeX, worldOffsetY + shakeY);

  // Decorations behind actors
  drawDecorations(ctx, level.decorations, level.biome, time);

  // Checkpoint & Goal Arch
  if (level.checkpoint) {
    drawCheckpoint(ctx, level.checkpoint, time);
  }
  if (!level.isBossLevel) {
    drawGoalArch(ctx, level.goalX, level.goalY, time);
  }

  // Platforms (skip offscreen for smooth performance)
  for (const p of level.platforms) {
    if (p.x + p.w < cameraX - 80 || p.x > cameraX + scaledW + 80) continue;
    drawPlatform(ctx, p, level.biome, time);
  }

  // Hazards & Springs
  for (const h of level.hazards) {
    if (h.x + h.w < cameraX - 60 || h.x > cameraX + scaledW + 60) continue;
    drawHazard(ctx, h, level.biome);
  }
  for (const s of level.springs) {
    if (s.x + s.w < cameraX - 60 || s.x > cameraX + scaledW + 60) continue;
    drawSpring(ctx, s);
  }

  // Donuts & Powerups
  for (const d of level.donuts) {
    if (d.collected || d.x < cameraX - 60 || d.x > cameraX + scaledW + 60) continue;
    drawDonut(ctx, d, time);
  }

  // Enemies
  for (const e of level.enemies) {
    if (e.x + e.w < cameraX - 80 || e.x > cameraX + scaledW + 80) continue;
    drawEnemy(ctx, e, time);
  }

  // Boss
  if (level.boss) {
    drawBoss(ctx, level.boss, time);
  }

  // Boss projectiles & shockwaves
  for (const proj of projectiles) {
    drawProjectile(ctx, proj, time);
  }

  // Hero Pip!
  drawPlayer(ctx, player, time);

  // Juice particles & floating score popups
  drawParticles(ctx, particles);
  drawFloatingTexts(ctx, floatingTexts);

  ctx.restore();
}
