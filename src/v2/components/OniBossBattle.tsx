import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { hammerRuntime } from '../lib/ballCursorBridge';
import {
  buildProceduralFallbackSprite,
  getCachedBossSprite,
  loadProcessedBossSprite,
  type ProcessedSprite,
} from '../lib/bossSprites';
import { playImpactHit, playSuccessChime } from '../../utils/soundHaptics';

interface OniBossBattleProps {
  onExit: () => void;
  onVictory?: () => void;
  onDefeat?: () => void;
  celebrationPalette?: string[];
}

interface OniOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  reflected: boolean;
}

interface PixelParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  alpha: number;
  gravity: number;
}

type BossSpriteKey = 'default' | 'shooting' | 'damaged' | 'death';
type BattlePhase = 'descend' | 'anger' | 'battle' | 'dying' | 'celebration' | 'defeated';

const SPRITE_URLS = {
  default: '/bossfight/01_default.png',
  shooting: '/bossfight/02_shooting.png',
  damaged: '/bossfight/03_damaged.png',
  death: '/bossfight/04_death.png',
  orb: '/bossfight/orb_16bit.png',
  orbDeflected: '/bossfight/orb_16bit_deflected.png',
  heartFull: '/bossfight/heart_full.png',
  heartEmpty: '/bossfight/heart_empty.png',
};

interface SpritePack {
  default: ProcessedSprite;
  shooting: ProcessedSprite;
  damaged: ProcessedSprite;
  death: ProcessedSprite;
  orb: ProcessedSprite;
  orbDeflected: ProcessedSprite;
  heartFull: ProcessedSprite;
  heartEmpty: ProcessedSprite;
}

function sampleSpriteAshCells(
  sprite: ProcessedSprite,
  centerX: number,
  centerY: number,
  drawW: number,
  drawH: number
): { rx: number; ry: number; color: string; threshold: number }[] {
  const ctx = sprite.canvas.getContext('2d');
  if (!ctx) return [];
  const { width, height } = sprite;
  const data = ctx.getImageData(0, 0, width, height).data;
  const cells: { rx: number; ry: number; color: string; threshold: number }[] = [];
  const stepX = Math.max(8, Math.floor(width / 34));
  const stepY = Math.max(8, Math.floor(height / 26));

  for (let y = 0; y < height; y += stepY) {
    for (let x = 0; x < width; x += stepX) {
      const idx = (y * width + x) * 4;
      if (data[idx + 3] < 90) continue;
      const nx = x / width;
      const ny = y / height;
      const edgeBias = 1 - ny * 0.55 + (Math.random() - 0.5) * 0.45;
      cells.push({
        rx: centerX - drawW / 2 + nx * drawW,
        ry: centerY - drawH / 2 + ny * drawH,
        color: `rgb(${data[idx]}, ${data[idx + 1]}, ${data[idx + 2]})`,
        threshold: Math.max(0.02, Math.min(0.95, edgeBias)),
      });
    }
  }
  return cells;
}

export function OniBossBattle({
  onExit,
  onVictory,
  onDefeat,
  celebrationPalette = ['#ffff02', '#ff6100', '#056ff7', '#ff2a43', '#ffffff'],
}: OniBossBattleProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<BattlePhase>('descend');
  const [hearts, setHearts] = useState(5);
  const [bossHp, setBossHp] = useState(100);
  const [hurtFlash, setHurtFlash] = useState(false);
  const [bossHurtShake, setBossHurtShake] = useState(false);
  const [heartUrls, setHeartUrls] = useState<{ full: string; empty: string }>({
    full: SPRITE_URLS.heartFull,
    empty: SPRITE_URLS.heartEmpty,
  });

  const onExitRef = useRef(onExit);
  const onVictoryRef = useRef(onVictory);
  const onDefeatRef = useRef(onDefeat);
  const paletteRef = useRef(celebrationPalette);
  onExitRef.current = onExit;
  onVictoryRef.current = onVictory;
  onDefeatRef.current = onDefeat;
  paletteRef.current = celebrationPalette;

  const spritesRef = useRef<SpritePack | null>(null);
  const dissolveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const gameRef = useRef({
    phase: 'descend' as BattlePhase,
    descendT: 0,
    angerT: 0,
    dyingT: 0,
    celebrationT: 0,
    defeatedT: 0,
    hearts: 5,
    bossHp: 100,
    bossX: 0,
    bossY: -150,
    bossPhase: 0,
    bossSprite: 'default' as BossSpriteKey,
    bossSpriteTimer: 0,
    fireCooldown: 55,
    bossShake: 0,
    clangCooldown: 0,
    orbs: [] as OniOrb[],
    particles: [] as PixelParticle[],
    evapCells: [] as { rx: number; ry: number; color: string; threshold: number; spawned?: boolean }[],
    evapPrepared: false,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onExitRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let alive = true;
    if (!spritesRef.current) {
      spritesRef.current = {
        default: getCachedBossSprite(SPRITE_URLS.default) ?? buildProceduralFallbackSprite(SPRITE_URLS.default),
        shooting: getCachedBossSprite(SPRITE_URLS.shooting) ?? buildProceduralFallbackSprite(SPRITE_URLS.shooting),
        damaged: getCachedBossSprite(SPRITE_URLS.damaged) ?? buildProceduralFallbackSprite(SPRITE_URLS.damaged),
        death: getCachedBossSprite(SPRITE_URLS.death) ?? buildProceduralFallbackSprite(SPRITE_URLS.death),
        orb: getCachedBossSprite(SPRITE_URLS.orb) ?? buildProceduralFallbackSprite(SPRITE_URLS.orb),
        orbDeflected: getCachedBossSprite(SPRITE_URLS.orbDeflected) ?? buildProceduralFallbackSprite(SPRITE_URLS.orbDeflected),
        heartFull: getCachedBossSprite(SPRITE_URLS.heartFull) ?? buildProceduralFallbackSprite(SPRITE_URLS.heartFull),
        heartEmpty: getCachedBossSprite(SPRITE_URLS.heartEmpty) ?? buildProceduralFallbackSprite(SPRITE_URLS.heartEmpty),
      };
    }
    Promise.all([
      loadProcessedBossSprite(SPRITE_URLS.default),
      loadProcessedBossSprite(SPRITE_URLS.shooting),
      loadProcessedBossSprite(SPRITE_URLS.damaged),
      loadProcessedBossSprite(SPRITE_URLS.death),
      loadProcessedBossSprite(SPRITE_URLS.orb),
      loadProcessedBossSprite(SPRITE_URLS.orbDeflected),
      loadProcessedBossSprite(SPRITE_URLS.heartFull),
      loadProcessedBossSprite(SPRITE_URLS.heartEmpty),
    ])
      .then(([def, shoot, dmg, death, orb, orbDefl, hFull, hEmpty]) => {
        if (!alive) return;
        spritesRef.current = {
          default: def,
          shooting: shoot,
          damaged: dmg,
          death,
          orb,
          orbDeflected: orbDefl,
          heartFull: hFull,
          heartEmpty: hEmpty,
        };
        setHeartUrls({
          full: hFull.dataUrl,
          empty: hEmpty.dataUrl,
        });
      })
      .catch(() => {
        // Fallback sprites are synthesized individually inside loadProcessedBossSprite
      });

    return () => {
      alive = false;
    };
  }, []);

  const exitedRef = useRef(false);

  // NOTE: Empty dependency array ensures prop updates never tear down the active boss fight canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const g = gameRef.current;
    g.bossX = width / 2;
    g.bossY = -150;

    const resize = () => {
      width = Math.max(320, window.innerWidth);
      height = Math.max(320, window.innerHeight);
      canvas.width = width;
      canvas.height = height;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (g.phase === 'descend' || g.phase === 'anger') {
        g.bossX = width / 2;
      }
    };
    resize();
    window.addEventListener('resize', resize);

    const spawnPixelBurst = (
      x: number,
      y: number,
      colors: string[],
      count: number,
      speedMin: number,
      speedMax: number,
      gravity = 0.08
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        const sz = Math.random() > 0.45 ? 6 : 4;
        g.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          w: sz,
          h: sz,
          color: colors[i % colors.length],
          alpha: 1,
          gravity,
        });
      }
    };

    let rafId = 0;
    const step = () => {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, width, height);

      // During celebration, fade out dark backdrop cleanly to reveal the portfolio beneath
      if (g.phase === 'celebration') {
        const liftProgress = Math.min(1, g.celebrationT / 92);
        const smoothLift = liftProgress * liftProgress * (3 - 2 * liftProgress);
        const darkAlpha = Math.max(0, 1 - smoothLift);
        if (darkAlpha > 0.005) {
          ctx.fillStyle = `rgba(6, 6, 9, ${darkAlpha.toFixed(3)})`;
          ctx.fillRect(0, 0, width, height);
        }
      } else {
        ctx.fillStyle = '#060609';
        ctx.fillRect(0, 0, width, height);
      }

      // Spotlight beam framing the arena (softens cleanly as celebration lifts darkness)
      const beamRadius = Math.max(240, Math.min(460, width * 0.38));
      const grad = ctx.createRadialGradient(g.bossX, 185, 24, g.bossX, 220, beamRadius * 1.45);
      grad.addColorStop(
        0,
        g.phase === 'anger'
          ? 'rgba(255, 42, 67, 0.28)'
          : g.phase === 'celebration'
          ? `rgba(255, 255, 2, ${Math.max(0, 0.14 * (1 - g.celebrationT / 140)).toFixed(3)})`
          : g.phase === 'defeated'
          ? 'rgba(59, 130, 246, 0.12)'
          : g.phase === 'dying'
          ? 'rgba(255, 255, 255, 0.06)'
          : 'rgba(255, 255, 255, 0.14)'
      );
      grad.addColorStop(0.55, 'rgba(30, 12, 18, 0.08)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      const restY = Math.min(158, height * 0.23);

      // PHASE 1: Classic 16-bit Oni descent from top of pitch-dark screen
      if (g.phase === 'descend') {
        g.descendT += 1;
        const frac = Math.min(1, g.descendT / 88);
        const steppedFrac = Math.floor(frac * 28) / 28;
        g.bossX = width / 2;
        g.bossY = -150 + (restY + 150) * steppedFrac;
        g.bossSprite = 'default';

        if (frac < 0.72) {
          ctx.fillStyle = '#0f0f15';
          const barCount = 10;
          const barH = Math.ceil(height / barCount);
          const wipeW = width * (1 - frac / 0.72);
          for (let b = 0; b < barCount; b++) {
            const xStart = b % 2 === 0 ? 0 : width - wipeW;
            ctx.fillRect(Math.round(xStart), b * barH, Math.round(wipeW), barH - 2);
          }
        }

        if (g.descendT >= 92) {
          g.phase = 'anger';
          g.angerT = 0;
          g.bossY = restY;
          setPhase('anger');
        }
      }

      // PHASE 2: Oni expresses anger (roar + crimson pixel shockwaves)
      else if (g.phase === 'anger') {
        g.angerT += 1;
        g.bossSprite = g.angerT % 18 < 12 ? 'shooting' : 'default';
        g.bossShake = Math.sin(g.angerT * 1.4) * 7;
        g.bossX = width / 2;
        g.bossY = restY;

        const ringCycle = (g.angerT % 24) / 24;
        const sqR = 70 + ringCycle * 150;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 42, 67, ${(1 - ringCycle) * 0.9})`;
        ctx.lineWidth = 4;
        ctx.strokeRect(
          Math.round(g.bossX - sqR),
          Math.round(g.bossY - sqR * 0.72),
          Math.round(sqR * 2),
          Math.round(sqR * 1.44)
        );
        ctx.restore();

        if (g.angerT % 9 === 0) {
          spawnPixelBurst(g.bossX, g.bossY - 10, ['#ff2a43', '#ff7a00', '#ffff02'], 8, 3, 7, 0);
        }

        if (g.angerT >= 68) {
          g.bossShake = 0;
          g.phase = 'battle';
          g.bossSprite = 'default';
          setPhase('battle');
        }
      }

      // PHASE 3: Active Battle
      else if (g.phase === 'battle') {
        g.bossPhase += 0.025;
        const maxDrift = Math.min(260, width * 0.34);
        g.bossX = width / 2 + Math.sin(g.bossPhase) * maxDrift;
        g.bossY = restY + Math.cos(g.bossPhase * 2.1) * 12;

        if (g.bossSpriteTimer > 0) {
          g.bossSpriteTimer -= 1;
          if (g.bossSpriteTimer === 0) g.bossSprite = 'default';
        }
        if (g.bossShake > 0) {
          g.bossShake *= 0.84;
          if (g.bossShake < 0.4) g.bossShake = 0;
        }
        if (g.clangCooldown > 0) g.clangCooldown -= 1;

        // Direct hammer hits on Oni head deal 0 damage (metallic clang only)
        if (
          hammerRuntime.active &&
          g.clangCooldown === 0 &&
          (hammerRuntime.speed > 2.2 || hammerRuntime.smashing)
        ) {
          const distBoss = Math.hypot(hammerRuntime.headX - g.bossX, hammerRuntime.headY - g.bossY);
          if (distBoss < 92) {
            g.clangCooldown = 14;
            g.bossShake = 4;
            spawnPixelBurst(
              hammerRuntime.headX,
              hammerRuntime.headY,
              ['#ffffff', '#94a3b8', '#cbd5e1'],
              10,
              3,
              6.5,
              0.08
            );
          }
        }

        g.fireCooldown -= 1;
        if (g.fireCooldown <= 0) {
          const volley = g.bossHp < 45 ? 2 : 1;
          for (let v = 0; v < volley; v++) {
            const aimJitter = (Math.random() - 0.5) * 3.8 + (v - (volley - 1) / 2) * 1.9;
            g.orbs.push({
              x: g.bossX + (v === 0 ? -10 : 12),
              y: g.bossY + 52,
              vx: aimJitter,
              vy: 4.3 + Math.random() * 2.1 + (100 - g.bossHp) * 0.015,
              r: 25,
              phase: Math.random() * Math.PI * 2,
              reflected: false,
            });
          }
          g.bossSprite = 'shooting';
          g.bossSpriteTimer = 18;
          g.fireCooldown = g.bossHp < 40 ? 48 : 66;
        }
      }

      // PHASE 4: Celebration Fireworks as light gradually returns (no banner/popup)
      else if (g.phase === 'celebration') {
        g.celebrationT += 1;
        if (g.celebrationT < 145 && g.celebrationT % 14 === 1) {
          const burstX = width * (0.14 + Math.random() * 0.72);
          const burstY = height * (0.12 + Math.random() * 0.44);
          spawnPixelBurst(
            burstX,
            burstY,
            paletteRef.current.length > 0
              ? paletteRef.current
              : ['#ffff02', '#ff6100', '#056ff7', '#ffffff'],
            30,
            2.6,
            8.4,
            0.09
          );
        }
        if (g.celebrationT < 140 && g.celebrationT % 4 === 0) {
          g.particles.push({
            x: Math.random() * width,
            y: -12,
            vx: (Math.random() - 0.5) * 1.4,
            vy: 2.2 + Math.random() * 2.2,
            w: 6,
            h: 6,
            color:
              paletteRef.current[Math.floor(Math.random() * paletteRef.current.length)] || '#ffff02',
            alpha: 0.9,
            gravity: 0.01,
          });
        }
        if (g.celebrationT >= 36) {
          if (!exitedRef.current) {
            exitedRef.current = true;
            onExitRef.current();
          }
          return;
        }
      }

      // Step Orbs
      for (let i = g.orbs.length - 1; i >= 0; i--) {
        const orb = g.orbs[i];
        orb.phase += 0.14;

        if (g.phase === 'battle' && orb.reflected) {
          const tx = g.bossX - orb.x;
          const ty = g.bossY - orb.y;
          const dist = Math.hypot(tx, ty) || 1;
          const steer = 16.5;
          orb.vx = (tx / dist) * steer;
          orb.vy = (ty / dist) * steer;
        }

        orb.x += orb.vx;
        orb.y += orb.vy;

        if (!orb.reflected && (orb.x - orb.r < 12 || orb.x + orb.r > width - 12)) {
          orb.vx *= -1;
          orb.x = Math.max(12 + orb.r, Math.min(width - 12 - orb.r, orb.x));
        }

        if (
          g.phase === 'battle' &&
          !orb.reflected &&
          hammerRuntime.active &&
          (hammerRuntime.speed > 1.6 || hammerRuntime.smashing)
        ) {
          const dist = Math.hypot(orb.x - hammerRuntime.headX, orb.y - hammerRuntime.headY);
          if (dist < orb.r + 48) {
            orb.reflected = true;
            const dx = g.bossX - orb.x;
            const dy = g.bossY - orb.y;
            const dLen = Math.hypot(dx, dy) || 1;
            orb.vx = (dx / dLen) * 16.5;
            orb.vy = (dy / dLen) * 16.5;
            spawnPixelBurst(orb.x, orb.y, ['#ffff02', '#ffffff', '#fbbf24'], 14, 4, 8, 0.06);
            continue;
          }
        }

        if (g.phase === 'battle' && orb.reflected) {
          const distBoss = Math.hypot(orb.x - g.bossX, orb.y - g.bossY);
          if (distBoss < 84) {
            g.orbs.splice(i, 1);
            spawnPixelBurst(orb.x, orb.y, ['#ffff02', '#ff2a43', '#ff7a00', '#ffffff'], 24, 4, 9, 0.14);
            g.bossHp = Math.max(0, g.bossHp - 12);
            g.bossSprite = 'damaged';
            g.bossSpriteTimer = 24;
            g.bossShake = 14;
            setBossHp(g.bossHp);
            setBossHurtShake(true);
            playImpactHit(true, true);
            window.setTimeout(() => setBossHurtShake(false), 240);

            if (g.bossHp <= 0) {
              g.bossShake = 0;
              g.orbs = [];
              g.phase = 'dying';
              g.dyingT = 0;
              g.evapPrepared = false;
              g.bossSprite = 'death';
              setPhase('dying');
              // Hard 1.5s fail-safe timer so throttled RAF can never leave screen stuck black
              window.setTimeout(() => {
                if (!exitedRef.current) {
                  exitedRef.current = true;
                  onVictoryRef.current?.();
                  onExitRef.current();
                }
              }, 1500);
            }
            continue;
          }
        }

        if (g.phase === 'battle' && !orb.reflected && orb.y - orb.r > height) {
          g.orbs.splice(i, 1);
          g.hearts = Math.max(0, g.hearts - 1);
          setHearts(g.hearts);
          setHurtFlash(true);
          window.setTimeout(() => setHurtFlash(false), 260);
          spawnPixelBurst(orb.x, height - 10, ['#ff2a43', '#7f1d1d'], 14, 3, 7, 0.18);

          if (g.hearts <= 0) {
            g.orbs = [];
            if (!exitedRef.current) {
              exitedRef.current = true;
              onDefeatRef.current?.();
              onExitRef.current();
            }
            return;
          }
        }
      }

      // Draw 16-bit Orbs with chunky pixel trails
      const pack = spritesRef.current;
      for (const orb of g.orbs) {
        ctx.fillStyle = orb.reflected ? '#ffff02' : '#ff2a43';
        for (let t = 1; t <= 3; t++) {
          const tx = Math.round(orb.x - orb.vx * t * 0.7 - (4 - t));
          const ty = Math.round(orb.y - orb.vy * t * 0.7 - (4 - t));
          const sz = (4 - t) * 4;
          ctx.globalAlpha = 0.65 - t * 0.16;
          ctx.fillRect(tx, ty, sz, sz);
        }
        ctx.globalAlpha = 1;

        const orbSprite = orb.reflected ? pack?.orbDeflected : pack?.orb;
        const drawD = Math.round(orb.r * 2.55);
        ctx.save();
        ctx.shadowColor = orb.reflected ? 'rgba(250, 204, 21, 0.85)' : 'rgba(168, 85, 247, 0.85)';
        ctx.shadowBlur = orb.reflected ? 18 : 14;
        if (orbSprite) {
          ctx.drawImage(
            orbSprite.canvas,
            Math.round(orb.x - drawD / 2),
            Math.round(orb.y - drawD / 2),
            drawD,
            drawD
          );
        } else {
          ctx.fillStyle = orb.reflected ? '#ffff02' : '#ff2a43';
          ctx.fillRect(Math.round(orb.x - 16), Math.round(orb.y - 16), 32, 32);
        }
        ctx.restore();
      }

      // Advance dying clock even before/during sprite decode so fight never hangs
      if (g.phase === 'dying') {
        g.dyingT += 1;
      }

      // Draw Oni Sprite (hidden during celebration once evaporated)
      if (pack && g.phase !== 'celebration') {
        const sp = pack[g.bossSprite];
        // All 4 Oni sprites are normalized to uniform 640x640 ear-to-ear canvases
        const targetH = Math.min(310, height * 0.43);
        const drawW = Math.round((sp.width / sp.height) * targetH);
        const drawH = Math.round(targetH);

        if (g.phase === 'dying') {
          if (!g.evapPrepared) {
            g.evapPrepared = true;
            g.evapCells = sampleSpriteAshCells(pack.death, g.bossX, g.bossY, drawW, drawH);
          }

          const evapProgress = Math.max(0, Math.min(1, (g.dyingT - 24) / 88));

          if (evapProgress < 1) {
            if (!dissolveCanvasRef.current) {
              dissolveCanvasRef.current = document.createElement('canvas');
            }
            const dc = dissolveCanvasRef.current;
            dc.width = drawW;
            dc.height = drawH;
            const dctx = dc.getContext('2d');
            if (dctx) {
              dctx.imageSmoothingEnabled = true;
              dctx.imageSmoothingQuality = 'high';
              dctx.clearRect(0, 0, drawW, drawH);
              dctx.drawImage(pack.death.canvas, 0, 0, drawW, drawH);
              if (evapProgress > 0) {
                const block = 6;
                for (let by = 0; by < drawH; by += block) {
                  for (let bx = 0; bx < drawW; bx += block) {
                    const hash =
                      Math.abs(Math.sin(bx * 12.9898 + by * 78.233) * 43758.5453) % 1;
                    const thresh = Math.max(0.02, 1 - (by / drawH) * 0.45 + (hash - 0.5) * 0.48);
                    if (evapProgress > thresh * 0.85) {
                      dctx.clearRect(bx, by, block, block);
                    }
                  }
                }
              }
              ctx.drawImage(dc, Math.round(g.bossX - drawW / 2), Math.round(g.bossY - drawH / 2));
            }
          }

          if (evapProgress > 0) {
            for (const cell of g.evapCells) {
              if (!cell.spawned && evapProgress >= cell.threshold * 0.8) {
                cell.spawned = true;
                g.particles.push({
                  x: cell.rx,
                  y: cell.ry,
                  vx: (Math.random() - 0.5) * 1.4,
                  vy: -(1.2 + Math.random() * 2.6),
                  w: 6,
                  h: 6,
                  color: cell.color,
                  alpha: 0.95,
                  gravity: -0.02,
                });
              }
            }
          }
        } else {
          ctx.save();
          if (g.phase === 'defeated') ctx.globalAlpha = 0.58;
          ctx.shadowColor =
            g.bossSprite === 'damaged'
              ? 'rgba(239, 68, 68, 0.92)'
              : g.phase === 'anger' || g.bossSprite === 'shooting'
                ? 'rgba(168, 85, 247, 0.72)'
                : 'rgba(220, 38, 38, 0.48)';
          ctx.shadowBlur = g.phase === 'anger' ? 28 : 18;
          const sx = Math.round(
            g.bossX + (g.phase === 'anger' ? g.bossShake : (Math.random() - 0.5) * g.bossShake)
          );
          const sy = Math.round(g.bossY + (Math.random() - 0.5) * g.bossShake * 0.5);
          ctx.drawImage(sp.canvas, Math.round(sx - drawW / 2), Math.round(sy - drawH / 2), drawW, drawH);
          ctx.restore();
        }
      }

      if (g.phase === 'dying' && g.dyingT >= 48) {
        g.phase = 'celebration';
        g.celebrationT = 0;
        setPhase('celebration');
        playSuccessChime(true);
        onVictoryRef.current?.();
      }

      // Step & draw chunky 16-bit particles / fireworks / sad rain
      for (let i = g.particles.length - 1; i >= 0; i--) {
        const pt = g.particles[i];
        pt.vy += pt.gravity;
        pt.x += pt.vx;
        pt.y += pt.vy;
        if (g.phase === 'defeated' && pt.y > height + 20) {
          g.particles.splice(i, 1);
          continue;
        }
        pt.alpha -= g.phase === 'defeated' ? 0.004 : pt.gravity < 0 ? 0.015 : 0.02;
        if (pt.alpha <= 0 || pt.y > height + 30) {
          g.particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, pt.alpha);
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x - pt.w / 2), Math.round(pt.y - pt.h / 2), pt.w, pt.h);
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <motion.div
      className={`bossfight-overlay ${hurtFlash ? 'hurt-flash shake-player' : ''} ${bossHurtShake ? 'shake-boss' : ''}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
    >
      <canvas
        ref={canvasRef}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          imageRendering: 'auto',
        }}
      />

      {/* Exit Fail-Safe fixed top-left, separated from center HP HUD */}
      {phase !== 'celebration' && (
        <button
          type="button"
          className="bossfight-exit-btn"
          onClick={() => onExitRef.current()}
          aria-label="Exit boss battle"
        >
          EXIT · ESC
        </button>
      )}

      {/* Minimal 16-bit Boss HP HUD */}
      {phase !== 'celebration' && (phase === 'anger' || phase === 'battle') && (
        <div className="bossfight-top-hud">
          <div className="bossfight-hp-wrap">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="bossfight-hud-label">ONI</span>
              <span className="bossfight-hud-label">{bossHp}</span>
            </div>
            <div className="bossfight-pixel-hp-frame">
              <div className="bossfight-pixel-hp-fill" style={{ width: `${bossHp}%` }} />
            </div>
          </div>
        </div>
      )}

      {/* Bottom-left 5 16-bit Sprite Hearts */}
      {phase !== 'celebration' && (
        <div className="bossfight-hearts-pixel-hud" aria-label={`Health: ${hearts} of 5 hearts`}>
          {Array.from({ length: 5 }).map((_, i) => {
            const alive = i < hearts;
            return (
              <img
                key={i}
                src={alive ? heartUrls.full : heartUrls.empty}
                alt=""
                draggable={false}
                style={{
                  width: 36,
                  height: 36,
                  display: 'block',
                  imageRendering: 'auto',
                  filter: alive ? 'drop-shadow(0 2px 6px rgba(239, 68, 68, 0.5))' : undefined,
                  opacity: alive ? 1 : 0.78,
                }}
              />
            );
          })}
        </div>
      )}

    </motion.div>
  );
}
