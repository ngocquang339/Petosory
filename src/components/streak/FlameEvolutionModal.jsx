import React, { useEffect, useId, useRef, useState } from 'react';

const parseHex = (hex = '#f97316') => {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
};

const lerpRgb = (hexA, hexB, t) => {
  const a = parseHex(hexA);
  const b = parseHex(hexB);
  const c = Math.max(0, Math.min(1, t));
  return {
    r: Math.round(a.r + (b.r - a.r) * c),
    g: Math.round(a.g + (b.g - a.g) * c),
    b: Math.round(a.b + (b.b - a.b) * c),
  };
};

const rgbStr = ({ r, g, b }, alpha = 1) =>
  alpha >= 0.999 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;

const smoothstep = (x) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};

/**
 * AAA Pure Full-Screen Flame Evolution VFX:
 * - Zero panel, zero borders, zero text clutter — darkened viewport focusing 100% on the giant flame.
 * - Phase 1 (0–680ms): Inward-spiraling ember vortex gathers energy into the old-color flame.
 * - Phase 2 (680–1650ms): White-hot ignition flash + rotating god-rays + plasma shockwaves +
 *   bottom-to-top vertical color-wave sweep transforming the multi-tongue volumetric flame +
 *   130 additive-blended glowing embers & diamond star-sparks!
 * - Phase 3 (1650–3100ms): Blazing triumphant dance in the new color, then silky fade-out.
 */
export const FlameEvolutionModal = ({ isOpen, fromTier, toTier, onClose }) => {
  const uid = useId().replace(/:/g, '');
  const [fadingOut, setFadingOut] = useState(false);

  const canvasRef = useRef(null);
  const onCloseRef = useRef(onClose);

  // Sculpted 5-layer SVG flame refs
  const mainFlameRef = useRef(null);
  const leftTongueRef = useRef(null);
  const rightTongueRef = useRef(null);
  const midFlameRef = useRef(null);
  const coreFlameRef = useRef(null);
  const hotHeartRef = useRef(null);
  const wisp1Ref = useRef(null);
  const wisp2Ref = useRef(null);

  // Gradient stop refs for bottom-to-top organic color-wave morph
  const stopOuterTopRef = useRef(null);
  const stopOuterMidRef = useRef(null);
  const stopOuterBotRef = useRef(null);
  const stopMidTopRef = useRef(null);
  const stopMidBotRef = useRef(null);
  const stopCoreTopRef = useRef(null);
  const stopCoreBotRef = useRef(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    setFadingOut(false);

    const handleKey = (e) => {
      if (e.key === 'Escape' && onCloseRef.current) onCloseRef.current();
    };
    window.addEventListener('keydown', handleKey);

    const fadeTimer = setTimeout(() => setFadingOut(true), 2750);
    const closeTimer = setTimeout(() => {
      if (onCloseRef.current) onCloseRef.current();
    }, 3250);

    return () => {
      window.removeEventListener('keydown', handleKey);
      clearTimeout(fadeTimer);
      clearTimeout(closeTimer);
    };
  }, [isOpen, fromTier, toTier]);

  useEffect(() => {
    if (!isOpen || !fromTier || !toTier) return;

    const startTime = performance.now();
    let rafId;
    let burstSpawned = false;

    const canvas = canvasRef.current;
    const ctx = canvas ? canvas.getContext('2d') : null;
    let cWidth = window.innerWidth;
    let cHeight = window.innerHeight;

    const resizeCanvas = () => {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cWidth = window.innerWidth;
      cHeight = window.innerHeight;
      canvas.width = cWidth * dpr;
      canvas.height = cHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // 1. Inward-spiraling charge orbs (gather energy before color transformation!)
    const vortexOrbs = Array.from({ length: 34 }, (_, idx) => ({
      angle: (Math.PI * 2 * idx) / 34 + Math.random() * 0.4,
      startDist: 140 + Math.random() * 190,
      speed: 2.2 + Math.random() * 1.8,
      size: 2.2 + Math.random() * 3.8,
      delay: Math.random() * 0.22,
    }));

    // 2. Explosion embers + diamond star-sparks spawned at ignition moment
    let burstParticles = [];
    const spawnExplosion = () => {
      const cx = cWidth * 0.5;
      const cy = cHeight * 0.5;
      const colors = [
        toTier.outerTop,
        toTier.outerMid,
        toTier.innerTop,
        toTier.core,
        '#ffffff',
        ...(toTier.sparkColors || []),
      ];

      burstParticles = Array.from({ length: 135 }, (_, idx) => {
        const angle = (Math.PI * 2 * idx) / 135 + (Math.random() - 0.5) * 0.3;
        const isFastRay = idx % 4 === 0;
        const speed = isFastRay ? 7 + Math.random() * 10 : 2.5 + Math.random() * 7.5;
        return {
          x: cx + (Math.random() - 0.5) * 26,
          y: cy + (Math.random() - 0.5) * 26,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (isFastRay ? 0.8 : 2.2),
          gravity: isFastRay ? 0.04 : 0.08 + Math.random() * 0.06,
          drag: isFastRay ? 0.962 : 0.976,
          size: isFastRay ? 3 + Math.random() * 3.5 : 2 + Math.random() * 4.5,
          color: colors[idx % colors.length],
          alpha: 1,
          decay: 0.0085 + Math.random() * 0.009,
          kind: idx % 5 === 0 ? 'star' : idx % 2 === 0 ? 'ember' : 'streak',
          twinklePhase: Math.random() * Math.PI * 2,
        };
      });
    };

    // 3. Continuous rising luminous fire embers around the giant flame
    const ambientEmbers = Array.from({ length: 28 }, (_, idx) => ({
      phase: idx / 28,
      xOffset: (Math.random() - 0.5) * 145,
      swayAmp: 12 + Math.random() * 24,
      speed: 0.45 + Math.random() * 0.45,
      size: 1.8 + Math.random() * 3.4,
    }));

    const CHARGE_END = 680;
    const MORPH_END = 1620;

    const drawDiamondStar = (c, x, y, r) => {
      c.beginPath();
      c.moveTo(x, y - r * 1.9);
      c.quadraticCurveTo(x, y, x + r * 1.9, y);
      c.quadraticCurveTo(x, y, x, y + r * 1.9);
      c.quadraticCurveTo(x, y, x - r * 1.9, y);
      c.quadraticCurveTo(x, y, x, y - r * 1.9);
      c.closePath();
      c.fill();
    };

    const tick = (now) => {
      const elapsed = now - startTime;
      const t = elapsed / 1000;

      // Bottom-to-top vertical color-wave sweep (base transforms first, tip finishes last!)
      const rawMorph =
        elapsed <= CHARGE_END
          ? 0
          : Math.min(1, (elapsed - CHARGE_END) / (MORPH_END - CHARGE_END));

      const botT = smoothstep(rawMorph * 1.55);
      const midT = smoothstep((rawMorph - 0.14) * 1.45);
      const topT = smoothstep((rawMorph - 0.28) * 1.4);

      if (elapsed >= CHARGE_END && !burstSpawned) {
        burstSpawned = true;
        spawnExplosion();
      }

      const cOuterBot = lerpRgb(fromTier.outerBottom, toTier.outerBottom, botT);
      const cOuterMid = lerpRgb(fromTier.outerMid, toTier.outerMid, midT);
      const cOuterTop = lerpRgb(fromTier.outerTop, toTier.outerTop, topT);
      const cInnerBot = lerpRgb(fromTier.innerBottom, toTier.innerBottom, botT);
      const cInnerTop = lerpRgb(fromTier.innerTop, toTier.innerTop, midT);
      const cCore = lerpRgb(fromTier.core, toTier.core, topT);
      const cGlow = lerpRgb(fromTier.glow, toTier.glow, midT);

      // Update SVG gradient stops
      if (stopOuterTopRef.current) stopOuterTopRef.current.setAttribute('stop-color', rgbStr(cOuterTop));
      if (stopOuterMidRef.current) stopOuterMidRef.current.setAttribute('stop-color', rgbStr(cOuterMid));
      if (stopOuterBotRef.current) stopOuterBotRef.current.setAttribute('stop-color', rgbStr(cOuterBot));
      if (stopMidTopRef.current) stopMidTopRef.current.setAttribute('stop-color', rgbStr(cInnerTop));
      if (stopMidBotRef.current) stopMidBotRef.current.setAttribute('stop-color', rgbStr(cInnerBot));
      if (stopCoreTopRef.current) stopCoreTopRef.current.setAttribute('stop-color', '#ffffff');
      if (stopCoreBotRef.current) stopCoreBotRef.current.setAttribute('stop-color', rgbStr(cCore));

      // Scale & organic multi-tongue fire motion
      let scaleBase = 1;
      let jitterX = 0;
      let flashIntensity = 0;

      if (elapsed < 260) {
        const p = smoothstep(elapsed / 260);
        scaleBase = 0.15 + p * 0.9;
      } else if (elapsed < CHARGE_END) {
        const p = (elapsed - 260) / (CHARGE_END - 260);
        scaleBase = 1.05 - p * 0.14;
        jitterX = Math.sin(t * 64) * (1.0 + p * 3.0);
      } else if (elapsed < MORPH_END) {
        const p = (elapsed - CHARGE_END) / (MORPH_END - CHARGE_END);
        scaleBase = 0.91 + Math.sin(p * Math.PI) * 0.36 + p * 0.22;
        flashIntensity = Math.pow(Math.max(0, 1 - p * 2.1), 2);
      } else {
        scaleBase = 1.13;
      }

      const mainSway = Math.sin(t * 5.6) * 3.8 + Math.sin(t * 11.3) * 1.1;
      const mainSx = scaleBase * (1 + Math.cos(t * 6.5) * 0.048);
      const mainSy = scaleBase * (1 + Math.sin(t * 8.2) * 0.075);

      if (mainFlameRef.current) {
        mainFlameRef.current.setAttribute(
          'transform',
          `translate(${(100 + jitterX).toFixed(2)} 168) rotate(${mainSway.toFixed(2)}) scale(${mainSx.toFixed(3)} ${mainSy.toFixed(3)}) translate(-100 -168)`
        );
      }

      if (leftTongueRef.current) {
        const lSway = -4 + Math.sin(t * 7.8 + 1.1) * 7.5;
        const lSy = scaleBase * (0.95 + Math.sin(t * 9.4 + 0.5) * 0.12);
        leftTongueRef.current.setAttribute(
          'transform',
          `translate(${(76 + jitterX).toFixed(2)} 146) rotate(${lSway.toFixed(2)}) scale(${scaleBase.toFixed(3)} ${lSy.toFixed(3)}) translate(-76 -146)`
        );
      }

      if (rightTongueRef.current) {
        const rSway = 4 + Math.cos(t * 7.2 + 0.4) * 7.5;
        const rSy = scaleBase * (0.95 + Math.cos(t * 8.8 + 1.3) * 0.12);
        rightTongueRef.current.setAttribute(
          'transform',
          `translate(${(124 + jitterX).toFixed(2)} 148) rotate(${rSway.toFixed(2)}) scale(${scaleBase.toFixed(3)} ${rSy.toFixed(3)}) translate(-124 -148)`
        );
      }

      if (midFlameRef.current) {
        const mSway = Math.cos(t * 6.9) * 4.8;
        const mSy = scaleBase * (1 + Math.sin(t * 9.6 + 0.9) * 0.09);
        midFlameRef.current.setAttribute(
          'transform',
          `translate(${(100 + jitterX).toFixed(2)} 164) rotate(${mSway.toFixed(2)}) scale(${scaleBase.toFixed(3)} ${mSy.toFixed(3)}) translate(-100 -164)`
        );
      }

      if (coreFlameRef.current) {
        const cSway = Math.sin(t * 8.6 + 0.7) * 3.2;
        const cScale = scaleBase * (1 + Math.sin(t * 11.4) * 0.07 + flashIntensity * 0.35);
        coreFlameRef.current.setAttribute(
          'transform',
          `translate(${(100 + jitterX).toFixed(2)} 160) rotate(${cSway.toFixed(2)}) scale(${cScale.toFixed(3)}) translate(-100 -160)`
        );
      }

      if (hotHeartRef.current) {
        const hScale = 1 + Math.sin(t * 13) * 0.1 + flashIntensity * 0.55;
        hotHeartRef.current.setAttribute(
          'transform',
          `translate(${(100 + jitterX).toFixed(2)} 146) scale(${hScale.toFixed(3)}) translate(-100 -146)`
        );
      }

      // Detached rising fire wisps near tip
      const animateWisp = (el, phase, xBase, amp) => {
        if (!el) return;
        const cyc = (t * 1.15 + phase) % 1;
        const y = 62 - cyc * 44;
        const x = xBase + Math.sin(cyc * Math.PI * 2 + phase * 6) * amp;
        const sc = (1 - cyc * 0.7) * scaleBase;
        const op = Math.sin(cyc * Math.PI) * 0.85;
        el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${sc.toFixed(2)})`);
        el.setAttribute('opacity', op.toFixed(3));
        el.setAttribute('fill', rgbStr(cOuterTop));
      };
      animateWisp(wisp1Ref.current, 0.0, 96, 12);
      animateWisp(wisp2Ref.current, 0.52, 108, 10);

      // ================================================================
      // CANVAS VOLUMETRIC ADDITIVE LIGHTING, GOD-RAYS, SHOCKWAVES & EMBERS
      // ================================================================
      if (ctx) {
        ctx.clearRect(0, 0, cWidth, cHeight);
        const cx = cWidth * 0.5;
        const cy = cHeight * 0.5;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // A. Deep Volumetric Bloom Corona behind flame
        const bloomRadius = (195 + Math.sin(t * 5) * 18 + flashIntensity * 95) * Math.min(1.15, scaleBase);
        const bloomGrad = ctx.createRadialGradient(cx, cy + 12, 10, cx, cy + 12, bloomRadius);
        bloomGrad.addColorStop(0, rgbStr(cInnerTop, 0.52 + flashIntensity * 0.35));
        bloomGrad.addColorStop(0.38, rgbStr(cGlow, 0.34 + flashIntensity * 0.2));
        bloomGrad.addColorStop(0.72, rgbStr(cOuterBot, 0.12));
        bloomGrad.addColorStop(1, rgbStr(cGlow, 0));
        ctx.fillStyle = bloomGrad;
        ctx.beginPath();
        ctx.arc(cx, cy + 12, bloomRadius, 0, Math.PI * 2);
        ctx.fill();

        // B. Rotating Luminous God-Rays (intensify right as the flame morphs!)
        const rayAlpha =
          elapsed < CHARGE_END
            ? 0.04 + (elapsed / CHARGE_END) * 0.08
            : 0.16 + flashIntensity * 0.24 + Math.sin(t * 3.5) * 0.03;
        const rayCount = 12;
        ctx.save();
        ctx.translate(cx, cy + 6);
        ctx.rotate(t * 0.32);
        for (let i = 0; i < rayCount; i++) {
          ctx.rotate((Math.PI * 2) / rayCount);
          const rayLen = (i % 2 === 0 ? 270 : 210) + flashIntensity * 110;
          const rGrad = ctx.createLinearGradient(0, 0, rayLen, 0);
          rGrad.addColorStop(0, rgbStr(cInnerTop, rayAlpha));
          rGrad.addColorStop(0.55, rgbStr(cOuterTop, rayAlpha * 0.45));
          rGrad.addColorStop(1, rgbStr(cOuterTop, 0));
          ctx.fillStyle = rGrad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(rayLen, -18);
          ctx.lineTo(rayLen, 18);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // C. Phase 1 Inward-Spiraling Charge Orbs
        if (elapsed < CHARGE_END + 140) {
          const pAll = Math.min(1, elapsed / CHARGE_END);
          for (const orb of vortexOrbs) {
            const p = Math.max(0, Math.min(1, (pAll - orb.delay) / (1 - orb.delay)));
            if (p <= 0) continue;
            const dist = orb.startDist * (1 - p * p);
            const ang = orb.angle + p * orb.speed;
            const ox = cx + Math.cos(ang) * dist;
            const oy = cy + 10 + Math.sin(ang) * dist;
            const alpha = Math.sin(p * Math.PI) * 0.9;
            ctx.fillStyle = rgbStr(cInnerTop, alpha);
            ctx.beginPath();
            ctx.arc(ox, oy, orb.size * (1 - p * 0.4), 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // D. Expanding Double Plasma Shockwave Rings + White-Hot Ignition Flash
        const drawShockwave = (delayMs, maxR, width) => {
          const rEl = elapsed - (CHARGE_END + delayMs);
          if (rEl <= 0 || rEl > 920) return;
          const p = rEl / 920;
          const eased = 1 - Math.pow(1 - p, 3);
          const radius = 24 + eased * maxR;
          const alpha = (1 - p) * 0.82;
          ctx.strokeStyle = rgbStr(cOuterTop, alpha);
          ctx.lineWidth = Math.max(1, width * (1 - p * 0.7));
          ctx.beginPath();
          ctx.arc(cx, cy + 8, radius, 0, Math.PI * 2);
          ctx.stroke();
        };
        drawShockwave(0, 260, 7);
        drawShockwave(130, 210, 4);
        drawShockwave(250, 165, 2.5);

        if (flashIntensity > 0.01) {
          const fGrad = ctx.createRadialGradient(cx, cy + 8, 4, cx, cy + 8, 185);
          fGrad.addColorStop(0, `rgba(255, 255, 255, ${(flashIntensity * 0.92).toFixed(3)})`);
          fGrad.addColorStop(0.45, rgbStr(cInnerTop, flashIntensity * 0.55));
          fGrad.addColorStop(1, rgbStr(cGlow, 0));
          ctx.fillStyle = fGrad;
          ctx.beginPath();
          ctx.arc(cx, cy + 8, 185, 0, Math.PI * 2);
          ctx.fill();
        }

        // E. Continuous Rising Ambient Fire Embers
        for (const emb of ambientEmbers) {
          const cyc = (t * emb.speed + emb.phase) % 1;
          const ey = cy + 95 - cyc * 280;
          const ex = cx + emb.xOffset + Math.sin(cyc * Math.PI * 2 + emb.phase * 10) * emb.swayAmp;
          const alpha = Math.sin(cyc * Math.PI) * 0.85;
          const col = emb.phase > 0.5 ? cInnerTop : cOuterTop;
          ctx.fillStyle = rgbStr(col, alpha);
          ctx.beginPath();
          ctx.arc(ex, ey, emb.size * (1 - cyc * 0.55), 0, Math.PI * 2);
          ctx.fill();
        }

        // F. Explosion Embers, Light Streaks & Shimmering Diamond Star-Sparks
        for (const p of burstParticles) {
          if (p.alpha <= 0.015) continue;
          const prevX = p.x;
          const prevY = p.y;
          p.vx *= p.drag;
          p.vy = p.vy * p.drag + p.gravity;
          p.x += p.vx;
          p.y += p.vy;
          p.alpha = Math.max(0, p.alpha - p.decay);

          const twinkle = 0.72 + Math.sin(t * 18 + p.twinklePhase) * 0.28;
          ctx.globalAlpha = p.alpha * twinkle;
          ctx.fillStyle = p.color;
          ctx.strokeStyle = p.color;

          if (p.kind === 'star') {
            drawDiamondStar(ctx, p.x, p.y, p.size * 0.9);
          } else if (p.kind === 'streak') {
            ctx.lineWidth = Math.max(1.2, p.size * 0.45);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(p.x + p.vx * 1.4, p.y + p.vy * 1.4);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [isOpen, fromTier, toTier]);

  if (!isOpen || !toTier) return null;

  const outerGradId = `aaaOuter-${uid}`;
  const midGradId = `aaaMid-${uid}`;
  const coreGradId = `aaaCore-${uid}`;
  const bloomFilterId = `aaaBloom-${uid}`;

  return (
    <div
      role="presentation"
      onClick={onClose}
      className={`fixed inset-0 z-[2000] flex items-center justify-center bg-black/86 backdrop-blur-[3px] cursor-pointer transition-opacity duration-500 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Full-Screen Additive Lighting, God-Rays, Vortex, Shockwaves & Sparks */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 w-full h-full z-0"
      />

      {/* Sculpted 5-Layer Volumetric Giant Flame — Zero Panel */}
      <div className="relative z-10 w-80 h-80 sm:w-96 sm:h-96 flex items-center justify-center pointer-events-none">
        <svg
          viewBox="0 0 200 200"
          className="w-full h-full overflow-visible"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={outerGradId} x1="100" y1="16" x2="100" y2="174" gradientUnits="userSpaceOnUse">
              <stop ref={stopOuterTopRef} offset="0%" stopColor={fromTier.outerTop} />
              <stop ref={stopOuterMidRef} offset="52%" stopColor={fromTier.outerMid} />
              <stop ref={stopOuterBotRef} offset="100%" stopColor={fromTier.outerBottom} />
            </linearGradient>
            <linearGradient id={midGradId} x1="100" y1="54" x2="100" y2="168" gradientUnits="userSpaceOnUse">
              <stop ref={stopMidTopRef} offset="0%" stopColor={fromTier.innerTop} />
              <stop ref={stopMidBotRef} offset="100%" stopColor={fromTier.innerBottom} />
            </linearGradient>
            <linearGradient id={coreGradId} x1="100" y1="92" x2="100" y2="162" gradientUnits="userSpaceOnUse">
              <stop ref={stopCoreTopRef} offset="0%" stopColor="#ffffff" />
              <stop ref={stopCoreBotRef} offset="100%" stopColor={fromTier.core} />
            </linearGradient>
            <filter id={bloomFilterId} x="-35%" y="-35%" width="170%" height="170%">
              <feGaussianBlur stdDeviation="5.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <g filter={`url(#${bloomFilterId})`}>
            {/* Left Licking Flame Tongue */}
            <g ref={leftTongueRef}>
              <path
                d="M78 158C52 146 42 118 52 92C57 78 66 72 68 62C75 76 74 92 84 102C80 120 82 142 78 158Z"
                fill={`url(#${outerGradId})`}
                opacity="0.92"
              />
            </g>

            {/* Right Licking Flame Tongue */}
            <g ref={rightTongueRef}>
              <path
                d="M122 158C148 145 157 115 145 88C139 75 131 70 129 58C123 73 124 89 114 101C118 119 118 142 122 158Z"
                fill={`url(#${outerGradId})`}
                opacity="0.92"
              />
            </g>

            {/* Main Sculpted Outer Flame */}
            <g ref={mainFlameRef}>
              <path
                d="M100 18C105 42 132 58 140 94C147 128 130 168 100 168C70 168 53 128 60 94C64 72 75 60 80 46C83 59 90 66 93 66C89 48 92 31 100 18Z"
                fill={`url(#${outerGradId})`}
              />
            </g>

            {/* Mid Luminous Flame Layer */}
            <g ref={midFlameRef}>
              <path
                d="M100 54C108 75 126 89 128 117C130 144 118 164 100 164C82 164 70 144 72 117C74 95 88 78 100 54Z"
                fill={`url(#${midGradId})`}
              />
            </g>

            {/* Incandescent White-Hot Inner Flame */}
            <g ref={coreFlameRef}>
              <path
                d="M100 94C106 108 116 118 117 134C118 149 110 159 100 159C90 159 82 149 83 134C84 120 93 109 100 94Z"
                fill={`url(#${coreGradId})`}
                opacity="0.95"
              />
            </g>

            {/* Bright White Heart */}
            <ellipse
              ref={hotHeartRef}
              cx="100"
              cy="146"
              rx="10"
              ry="13"
              fill="#ffffff"
              opacity="0.92"
            />

            {/* Detached Rising Flame Wisps */}
            <path
              ref={wisp1Ref}
              d="M0 -8C3 -3 5 1 4 5C3 8 -3 8 -4 5C-5 1 -3 -3 0 -8Z"
              fill={toTier.outerTop}
              opacity="0"
            />
            <path
              ref={wisp2Ref}
              d="M0 -6C2.5 -2 4 1 3 4C2 6 -2 6 -3 4C-4 1 -2.5 -2 0 -6Z"
              fill={toTier.innerTop}
              opacity="0"
            />
          </g>
        </svg>
      </div>
    </div>
  );
};

export default FlameEvolutionModal;
