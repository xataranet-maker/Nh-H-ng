import React, { useEffect, useRef, useState } from 'react';

export const LOGIN_FRUIT_SPLASH_IMAGE =
  '/assets/aistudio/_Pngtree_animated_3d_fruit_movement_of_8465946_b3538719.jpg';

interface SpriteRegion {
  id: 'full' | 'leftCluster' | 'rightCluster' | 'kiwi' | 'strawberry';
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  feather?: boolean;
}

interface ExtractedSprites {
  full: HTMLCanvasElement;
  leftCluster: HTMLCanvasElement;
  rightCluster: HTMLCanvasElement;
  kiwi: HTMLCanvasElement;
  strawberry: HTMLCanvasElement;
}

interface WaterDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  decay: number;
  hue: 'cyan' | 'teal' | 'mint' | 'amber';
  streak: number;
}

interface WaterStreamArc {
  originX: number;
  originY: number;
  angle: number;
  reach: number;
  curvature: number;
  thickness: number;
  life: number;
  maxLife: number;
  tint: string;
}

interface ImpactRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

const SPRITE_REGIONS: SpriteRegion[] = [
  { id: 'full', sx: 0.18, sy: 0.04, sw: 0.61, sh: 0.82, feather: false },
  { id: 'leftCluster', sx: 0.2, sy: 0.04, sw: 0.26, sh: 0.8, feather: true },
  { id: 'rightCluster', sx: 0.42, sy: 0.14, sw: 0.36, sh: 0.65, feather: true },
  { id: 'kiwi', sx: 0.37, sy: 0.56, sw: 0.12, sh: 0.24, feather: true },
  { id: 'strawberry', sx: 0.52, sy: 0.15, sw: 0.11, sh: 0.22, feather: true },
];

function extractTransparentFruitSprites(img: HTMLImageElement): ExtractedSprites | null {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (!natW || !natH) return null;

  const targetW = Math.min(1200, natW);
  const scale = targetW / natW;
  const targetH = Math.max(1, Math.round(natH * scale));

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = targetW;
  baseCanvas.height = targetH;
  const bCtx = baseCanvas.getContext('2d', { willReadFrequently: true });
  if (!bCtx) return null;

  bCtx.drawImage(img, 0, 0, targetW, targetH);
  const imgData = bCtx.getImageData(0, 0, targetW, targetH);
  const data = imgData.data;

  // Key out the pure black background cleanly while preserving saturated dark berries & glossy highlights
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const satSpan = maxC - minC;

    if (maxC <= 12 && satSpan <= 6) {
      data[i + 3] = 0;
    } else if (maxC < 44 && satSpan < 16) {
      const t = Math.max(0, (maxC - 12) / 32);
      data[i + 3] = Math.round(t * t * 255);
    } else {
      data[i + 3] = 255;
    }
  }
  bCtx.putImageData(imgData, 0, 0);

  const buildRegionCanvas = (region: SpriteRegion): HTMLCanvasElement => {
    const rx = Math.max(0, Math.floor(region.sx * targetW));
    const ry = Math.max(0, Math.floor(region.sy * targetH));
    const rw = Math.max(1, Math.min(targetW - rx, Math.floor(region.sw * targetW)));
    const rh = Math.max(1, Math.min(targetH - ry, Math.floor(region.sh * targetH)));

    const out = document.createElement('canvas');
    out.width = rw;
    out.height = rh;
    const oCtx = out.getContext('2d');
    if (!oCtx) return out;

    oCtx.drawImage(baseCanvas, rx, ry, rw, rh, 0, 0, rw, rh);

    if (region.feather) {
      // Soft elliptical edge feathering so cropped fruit clusters blend naturally with zero hard seams
      oCtx.globalCompositeOperation = 'destination-in';
      const grad = oCtx.createRadialGradient(
        rw * 0.5,
        rh * 0.5,
        Math.min(rw, rh) * 0.34,
        rw * 0.5,
        rh * 0.5,
        Math.max(rw, rh) * 0.54
      );
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.74, 'rgba(255,255,255,0.95)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      oCtx.fillStyle = grad;
      oCtx.fillRect(0, 0, rw, rh);
      oCtx.globalCompositeOperation = 'source-over';
    }

    return out;
  };

  const map: Partial<ExtractedSprites> = {};
  for (const r of SPRITE_REGIONS) {
    map[r.id] = buildRegionCanvas(r);
  }
  return map as ExtractedSprites;
}

export const FruitSplashLoginBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [spritesReady, setSpritesReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reducedMotion) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let isDisposed = false;
    let sprites: ExtractedSprites | null = null;

    const droplets: WaterDroplet[] = [];
    const streams: WaterStreamArc[] = [];
    const ripples: ImpactRipple[] = [];

    const pointer = { x: -9999, y: -9999, active: false };

    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    let dpr = Math.min(2, window.devicePixelRatio || 1);

    const resize = () => {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
    };
    resize();

    const spawnCollisionSplash = (cx: number, cy: number, intensity = 1) => {
      ripples.push({
        x: cx,
        y: cy,
        radius: 10,
        maxRadius: (130 + Math.random() * 80) * intensity,
        alpha: 0.72,
      });

      const streamCount = Math.round(7 * intensity);
      const tints = ['#67e8f9', '#22d3ee', '#2dd4bf', '#7dd3fc', '#a7f3d0'];
      for (let i = 0; i < streamCount; i++) {
        const baseAngle = (Math.PI * 2 * i) / streamCount + (Math.random() - 0.5) * 0.45;
        streams.push({
          originX: cx + (Math.random() - 0.5) * 20,
          originY: cy + (Math.random() - 0.5) * 20,
          angle: baseAngle,
          reach: (150 + Math.random() * 190) * intensity,
          curvature: (Math.random() > 0.5 ? 1 : -1) * (40 + Math.random() * 85),
          thickness: (6 + Math.random() * 9) * intensity,
          life: 0,
          maxLife: 48 + Math.random() * 34,
          tint: tints[i % tints.length],
        });
      }

      const dropCount = Math.round(28 * intensity);
      const hues: WaterDroplet['hue'][] = ['cyan', 'teal', 'mint', 'cyan', 'amber'];
      for (let i = 0; i < dropCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (2.8 + Math.random() * 7.8) * intensity;
        droplets.push({
          x: cx + Math.cos(angle) * (6 + Math.random() * 18),
          y: cy + Math.sin(angle) * (6 + Math.random() * 18),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.6,
          radius: 1.8 + Math.random() * 4.4,
          alpha: 0.78 + Math.random() * 0.22,
          decay: 0.011 + Math.random() * 0.012,
          hue: hues[i % hues.length],
          streak: 0.6 + Math.random() * 1.4,
        });
      }

      // Cap pools for steady 60fps performance
      if (droplets.length > 260) droplets.splice(0, droplets.length - 260);
      if (streams.length > 44) streams.splice(0, streams.length - 44);
      if (ripples.length > 16) ripples.splice(0, ripples.length - 16);
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = LOGIN_FRUIT_SPLASH_IMAGE;
    img.onload = () => {
      if (isDisposed) return;
      sprites = extractTransparentFruitSprites(img);
      if (sprites) {
        setSpritesReady(true);
        // Initial energetic splash burst so the screen opens alive
        const isWide = viewW >= 768;
        if (isWide) {
          spawnCollisionSplash(viewW * 0.2, viewH * 0.5, 1.15);
          spawnCollisionSplash(viewW * 0.8, viewH * 0.48, 1.15);
        } else {
          spawnCollisionSplash(viewW * 0.5, viewH * 0.24, 0.95);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      if (Math.random() < 0.16) {
        droplets.push({
          x: e.clientX + (Math.random() - 0.5) * 14,
          y: e.clientY + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 2.2,
          vy: -0.8 - Math.random() * 2.2,
          radius: 1.6 + Math.random() * 2.8,
          alpha: 0.72,
          decay: 0.02,
          hue: Math.random() > 0.45 ? 'cyan' : 'teal',
          streak: 0.8,
        });
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      spawnCollisionSplash(e.clientX, e.clientY, 0.85);
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    let prevLeftImpactCycle = -1;
    let prevRightImpactCycle = -1;
    const startTime = performance.now();

    const drawSprite = (
      sprite: HTMLCanvasElement,
      cx: number,
      cy: number,
      targetWidth: number,
      angleRad: number,
      scaleX = 1,
      scaleY = 1,
      alpha = 1
    ) => {
      const aspect = sprite.height / Math.max(1, sprite.width);
      const w = targetWidth;
      const h = w * aspect;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      ctx.rotate(angleRad);
      ctx.scale(scaleX, scaleY);
      ctx.shadowColor = 'rgba(34, 211, 238, 0.28)';
      ctx.shadowBlur = 24;
      ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
      ctx.restore();
    };

    const drawFlowingRefreshRibbon = (
      tSec: number,
      yBase: number,
      amp: number,
      phase: number,
      colorPrimary: string,
      colorHighlight: string,
      lineW: number
    ) => {
      ctx.save();
      ctx.lineCap = 'round';

      // Outer aqua luminescence
      ctx.beginPath();
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = -60 + (viewW + 120) * u;
        const wave =
          Math.sin(u * Math.PI * 2.4 + tSec * 1.45 + phase) * amp +
          Math.cos(u * Math.PI * 4.2 - tSec * 1.9 + phase) * (amp * 0.35);
        const y = yBase + wave;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = colorPrimary;
      ctx.lineWidth = lineW;
      ctx.shadowColor = 'rgba(45, 212, 191, 0.45)';
      ctx.shadowBlur = 22;
      ctx.stroke();

      // Inner crisp liquid specular core
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = -60 + (viewW + 120) * u;
        const wave =
          Math.sin(u * Math.PI * 2.4 + tSec * 1.45 + phase) * amp +
          Math.cos(u * Math.PI * 4.2 - tSec * 1.9 + phase) * (amp * 0.35);
        const y = yBase + wave - lineW * 0.14;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = colorHighlight;
      ctx.lineWidth = Math.max(1.5, lineW * 0.22);
      ctx.shadowBlur = 8;
      ctx.stroke();
      ctx.restore();
    };

    const renderFrame = (nowMs: number) => {
      if (isDisposed) return;
      const tSec = (nowMs - startTime) / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      // 1. Refreshing Aqua-Teal Tropical Gradient Canvas
      const bgGrad = ctx.createLinearGradient(0, 0, viewW, viewH);
      bgGrad.addColorStop(0, '#02121b');
      bgGrad.addColorStop(0.45, '#042430');
      bgGrad.addColorStop(0.75, '#031b26');
      bgGrad.addColorStop(1, '#020b14');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, viewW, viewH);

      // Ambient animated aqua caustic light pools
      const orb1X = viewW * (0.2 + Math.sin(tSec * 0.35) * 0.05);
      const orb1Y = viewH * (0.48 + Math.cos(tSec * 0.4) * 0.06);
      const rad1 = ctx.createRadialGradient(orb1X, orb1Y, 10, orb1X, orb1Y, Math.max(viewW, viewH) * 0.36);
      rad1.addColorStop(0, 'rgba(34, 211, 238, 0.24)');
      rad1.addColorStop(0.5, 'rgba(20, 184, 166, 0.10)');
      rad1.addColorStop(1, 'rgba(2, 12, 20, 0)');
      ctx.fillStyle = rad1;
      ctx.fillRect(0, 0, viewW, viewH);

      const orb2X = viewW * (0.8 + Math.cos(tSec * 0.32) * 0.05);
      const orb2Y = viewH * (0.5 + Math.sin(tSec * 0.38) * 0.06);
      const rad2 = ctx.createRadialGradient(orb2X, orb2Y, 10, orb2X, orb2Y, Math.max(viewW, viewH) * 0.36);
      rad2.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
      rad2.addColorStop(0.5, 'rgba(16, 185, 129, 0.10)');
      rad2.addColorStop(1, 'rgba(2, 12, 20, 0)');
      ctx.fillStyle = rad2;
      ctx.fillRect(0, 0, viewW, viewH);

      // 2. Continuous Refreshing Water Streams Flowing Across Backdrop
      drawFlowingRefreshRibbon(
        tSec,
        viewH * 0.32,
        viewH * 0.065,
        0.2,
        'rgba(34, 211, 238, 0.22)',
        'rgba(207, 250, 254, 0.55)',
        18
      );
      drawFlowingRefreshRibbon(
        tSec,
        viewH * 0.62,
        viewH * 0.075,
        2.1,
        'rgba(45, 212, 191, 0.24)',
        'rgba(167, 243, 208, 0.52)',
        22
      );
      drawFlowingRefreshRibbon(
        tSec,
        viewH * 0.78,
        viewH * 0.05,
        4.0,
        'rgba(56, 189, 248, 0.18)',
        'rgba(224, 242, 254, 0.45)',
        13
      );

      const isDesktop = viewW >= 960;
      const isTablet = viewW >= 640 && viewW < 960;

      // 3. Colliding Animated 3D Fruit Clusters
      if (sprites) {
        const period = 2.8; // seconds between rhythmic collisions per stage

        if (isDesktop || isTablet) {
          // --- LEFT FLANK COLLISION STAGE ---
          const leftPhase = (tSec % period) / period;
          const leftCycle = Math.floor(tSec / period);
          // Smooth approach -> impact at phase ~ 0.48 -> spring bounce apart
          const leftClosing = Math.exp(-Math.pow((leftPhase - 0.48) / 0.14, 2));
          const leftSquash = Math.exp(-Math.pow((leftPhase - 0.5) / 0.05, 2));

          const leftStageX = viewW * (isDesktop ? 0.19 : 0.14);
          const leftStageY = viewH * 0.5;
          const leftBaseW = Math.min(320, viewW * 0.24);

          if (leftPhase >= 0.48 && leftCycle !== prevLeftImpactCycle) {
            prevLeftImpactCycle = leftCycle;
            spawnCollisionSplash(leftStageX + 10, leftStageY - 8, 1.15);
          }

          // Pineapple cluster coming from upper-left into collision center
          const l1X = leftStageX - (1 - leftClosing) * 68;
          const l1Y = leftStageY - (1 - leftClosing) * 34 + Math.sin(tSec * 1.8) * 8;
          drawSprite(
            sprites.leftCluster,
            l1X,
            l1Y,
            leftBaseW * 0.88,
            -0.12 + leftClosing * 0.14,
            1 - leftSquash * 0.07,
            1 + leftSquash * 0.06,
            0.96
          );

          // Banana + Orange + Strawberry cluster colliding from lower-right of left stage
          const l2X = leftStageX + 36 + (1 - leftClosing) * 72;
          const l2Y = leftStageY + 26 + (1 - leftClosing) * 28 + Math.cos(tSec * 1.6) * 8;
          drawSprite(
            sprites.rightCluster,
            l2X,
            l2Y,
            leftBaseW * 0.92,
            0.12 - leftClosing * 0.16,
            1 + leftSquash * 0.06,
            1 - leftSquash * 0.07,
            0.95
          );

          // Flying Kiwi popping out from collision
          const lKiwiX = leftStageX - 24 + Math.sin(tSec * 2.1) * 28;
          const lKiwiY = leftStageY + 115 + Math.cos(tSec * 2.4) * 18 - leftSquash * 18;
          drawSprite(
            sprites.kiwi,
            lKiwiX,
            lKiwiY,
            leftBaseW * 0.34,
            tSec * 0.75,
            1,
            1,
            0.94
          );

          // --- RIGHT FLANK COLLISION STAGE (phase-shifted by half period) ---
          const rightTime = tSec + period * 0.5;
          const rightPhase = (rightTime % period) / period;
          const rightCycle = Math.floor(rightTime / period);
          const rightClosing = Math.exp(-Math.pow((rightPhase - 0.48) / 0.14, 2));
          const rightSquash = Math.exp(-Math.pow((rightPhase - 0.5) / 0.05, 2));

          const rightStageX = viewW * (isDesktop ? 0.81 : 0.86);
          const rightStageY = viewH * 0.48;
          const rightBaseW = Math.min(340, viewW * 0.25);

          if (rightPhase >= 0.48 && rightCycle !== prevRightImpactCycle) {
            prevRightImpactCycle = rightCycle;
            spawnCollisionSplash(rightStageX - 10, rightStageY, 1.15);
          }

          // Full/Right Banana & Berry cluster surging from right
          const r1X = rightStageX + (1 - rightClosing) * 68;
          const r1Y = rightStageY - (1 - rightClosing) * 26 + Math.cos(tSec * 1.7) * 9;
          drawSprite(
            sprites.rightCluster,
            r1X,
            r1Y,
            rightBaseW * 0.96,
            -0.08 + rightClosing * 0.15,
            1 - rightSquash * 0.07,
            1 + rightSquash * 0.06,
            0.96
          );

          // Pineapple + Berries surging from inner-left of right stage
          const r2X = rightStageX - 38 - (1 - rightClosing) * 68;
          const r2Y = rightStageY + 22 + (1 - rightClosing) * 24 + Math.sin(tSec * 1.9) * 8;
          drawSprite(
            sprites.leftCluster,
            r2X,
            r2Y,
            rightBaseW * 0.84,
            0.14 - rightClosing * 0.15,
            1 + rightSquash * 0.06,
            1 - rightSquash * 0.07,
            0.95
          );

          // Top Strawberry bouncing above right stage
          const rBerryX = rightStageX - 28 + Math.cos(tSec * 2.2) * 24;
          const rBerryY = rightStageY - 125 - Math.abs(Math.sin(tSec * 2.2)) * 20;
          drawSprite(
            sprites.strawberry,
            rBerryX,
            rBerryY,
            rightBaseW * 0.34,
            Math.sin(tSec * 1.6) * 0.35,
            1,
            1,
            0.95
          );
        } else {
          // --- COMPACT / MOBILE VIEWPORT: TOP & BOTTOM COLLISION ARCS ---
          const mobPhase = (tSec % period) / period;
          const mobCycle = Math.floor(tSec / period);
          const mobClosing = Math.exp(-Math.pow((mobPhase - 0.48) / 0.15, 2));
          const mobSquash = Math.exp(-Math.pow((mobPhase - 0.5) / 0.05, 2));

          const topX = viewW * 0.5;
          const topY = viewH * 0.2;
          if (mobPhase >= 0.48 && mobCycle !== prevLeftImpactCycle) {
            prevLeftImpactCycle = mobCycle;
            spawnCollisionSplash(topX, topY, 0.95);
          }

          drawSprite(
            sprites.leftCluster,
            topX - 42 - (1 - mobClosing) * 52,
            topY + Math.sin(tSec * 1.9) * 8,
            Math.min(200, viewW * 0.44),
            -0.1 + mobClosing * 0.15,
            1 - mobSquash * 0.06,
            1 + mobSquash * 0.06,
            0.9
          );
          drawSprite(
            sprites.rightCluster,
            topX + 42 + (1 - mobClosing) * 52,
            topY + 12 + Math.cos(tSec * 1.9) * 8,
            Math.min(210, viewW * 0.46),
            0.12 - mobClosing * 0.15,
            1 + mobSquash * 0.06,
            1 - mobSquash * 0.06,
            0.9
          );
          drawSprite(
            sprites.kiwi,
            viewW * 0.16 + Math.sin(tSec * 1.5) * 18,
            viewH * 0.82 + Math.cos(tSec * 1.8) * 14,
            Math.min(100, viewW * 0.24),
            tSec * 0.65,
            1,
            1,
            0.88
          );
          drawSprite(
            sprites.strawberry,
            viewW * 0.84 + Math.cos(tSec * 1.7) * 16,
            viewH * 0.8 + Math.sin(tSec * 1.6) * 14,
            Math.min(92, viewW * 0.22),
            -0.25 + Math.sin(tSec * 1.4) * 0.25,
            1,
            1,
            0.88
          );
        }
      }

      // 4. Expanding Impact Water Shockwave Rings
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.radius += (rp.maxRadius - rp.radius) * 0.08 + 2.2;
        rp.alpha *= 0.94;
        if (rp.alpha <= 0.02 || rp.radius >= rp.maxRadius) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(103, 232, 249, ${rp.alpha.toFixed(3)})`;
        ctx.lineWidth = 2.6;
        ctx.shadowColor = 'rgba(34, 211, 238, 0.7)';
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.restore();
      }

      // 5. Impact Refreshing Water Splash Streams (Curved Fluid Jets)
      for (let i = streams.length - 1; i >= 0; i--) {
        const st = streams[i];
        st.life += 1;
        const p = st.life / st.maxLife;
        if (p >= 1) {
          streams.splice(i, 1);
          continue;
        }

        const easeOut = 1 - Math.pow(1 - p, 3);
        const fade = Math.sin(p * Math.PI);
        const curReach = st.reach * easeOut;

        const endX = st.originX + Math.cos(st.angle) * curReach;
        const endY = st.originY + Math.sin(st.angle) * curReach + p * p * 38;
        const perpX = -Math.sin(st.angle);
        const perpY = Math.cos(st.angle);
        const ctrlX =
          (st.originX + endX) * 0.5 + perpX * st.curvature * (0.6 + p * 0.4);
        const ctrlY =
          (st.originY + endY) * 0.5 + perpY * st.curvature * (0.6 + p * 0.4);

        const startTrim = Math.max(0, p * 0.45);
        const sx =
          (1 - startTrim) * (1 - startTrim) * st.originX +
          2 * (1 - startTrim) * startTrim * ctrlX +
          startTrim * startTrim * endX;
        const sy =
          (1 - startTrim) * (1 - startTrim) * st.originY +
          2 * (1 - startTrim) * startTrim * ctrlY +
          startTrim * startTrim * endY;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalAlpha = Math.min(0.9, fade * 0.95);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        ctx.strokeStyle = st.tint;
        ctx.lineWidth = Math.max(1.2, st.thickness * (1 - p * 0.65));
        ctx.shadowColor = st.tint;
        ctx.shadowBlur = 16;
        ctx.stroke();

        // Specular bright white highlight inside the splash stream
        ctx.globalAlpha = Math.min(0.85, fade * 0.9);
        ctx.beginPath();
        ctx.moveTo(sx, sy - 1);
        ctx.quadraticCurveTo(ctrlX, ctrlY - 1.5, endX, endY - 1);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(0.8, st.thickness * 0.25 * (1 - p * 0.7));
        ctx.shadowBlur = 4;
        ctx.stroke();
        ctx.restore();
      }

      // 6. Crystal Water Droplets & Mist Spray
      for (let i = droplets.length - 1; i >= 0; i--) {
        const d = droplets[i];
        d.x += d.vx;
        d.y += d.vy;
        d.vy += 0.11; // gentle juicy gravity
        d.vx *= 0.985;
        d.alpha -= d.decay;

        if (pointer.active) {
          const dx = d.x - pointer.x;
          const dy = d.y - pointer.y;
          const dist2 = dx * dx + dy * dy;
          if (dist2 < 14000 && dist2 > 4) {
            const dist = Math.sqrt(dist2);
            d.vx += (dx / dist) * 0.22;
            d.vy += (dy / dist) * 0.22;
          }
        }

        if (d.alpha <= 0.02 || d.y > viewH + 40) {
          droplets.splice(i, 1);
          continue;
        }

        const fill =
          d.hue === 'cyan'
            ? `rgba(103, 232, 249, ${d.alpha.toFixed(3)})`
            : d.hue === 'teal'
            ? `rgba(45, 212, 191, ${d.alpha.toFixed(3)})`
            : d.hue === 'mint'
            ? `rgba(167, 243, 208, ${d.alpha.toFixed(3)})`
            : `rgba(253, 224, 71, ${(d.alpha * 0.75).toFixed(3)})`;

        ctx.save();
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.shadowColor = fill;
        ctx.shadowBlur = 10;
        ctx.fill();

        // Tiny bright glint inside each droplet
        if (d.radius > 2.2) {
          ctx.beginPath();
          ctx.arc(d.x - d.radius * 0.3, d.y - d.radius * 0.3, d.radius * 0.32, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, d.alpha * 1.1).toFixed(3)})`;
          ctx.shadowBlur = 0;
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      isDisposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [reducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 bg-[#020d16]"
    >
      {/* Direct Embedded Fruit Image Layer (Instant load + fallback + reduced-motion display) */}
      <div
        className={`absolute inset-0 flex items-center justify-center transition-opacity duration-700 ${
          spritesReady && !reducedMotion ? 'opacity-20' : 'opacity-85'
        }`}
      >
        <img
          src={LOGIN_FRUIT_SPLASH_IMAGE}
          alt="Trái cây tươi va vào nhau tạo dòng nước thanh mát"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover mix-blend-screen select-none animate-fruit-drift"
        />
      </div>

      {/* Live 60fps Canvas Physics: Colliding Fruit Clusters + Refreshing Aqua Water Streams */}
      {!reducedMotion && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full block"
        />
      )}

      {/* Subtle Center Contrast Scrim so the Login Glass Card remains sharp & legible (WCAG AA) */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_46%_58%_at_50%_48%,rgba(2,10,18,0.56)_0%,rgba(2,12,22,0.24)_60%,rgba(2,8,16,0.42)_100%)]" />
    </div>
  );
};
