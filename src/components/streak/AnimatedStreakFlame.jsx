import React, { useEffect, useId, useRef } from 'react';
import { getFlameTier } from '@/features/spa/services/streakService';

/**
 * 60fps sculpted multi-tongue SVG living flame with soft bloom glow that evolves
 * across streak milestones (0 -> 1-9 yellow -> 10-29 red-tip -> 30-99 deep red -> 100-199 purple -> 200+ deep purple).
 */
export const AnimatedStreakFlame = ({ streak = 0, celebrateTrigger = 0, size = 56 }) => {
  const uid = useId().replace(/:/g, '');
  const outerRef = useRef(null);
  const leftRef = useRef(null);
  const rightRef = useRef(null);
  const innerRef = useRef(null);
  const coreRef = useRef(null);
  const glowRef = useRef(null);
  const spark1Ref = useRef(null);
  const spark2Ref = useRef(null);
  const spark3Ref = useRef(null);
  const spark4Ref = useRef(null);
  const burstUntilRef = useRef(0);

  const tier = getFlameTier(streak);

  useEffect(() => {
    if (celebrateTrigger > 0) {
      burstUntilRef.current = performance.now() + 950;
    }
  }, [celebrateTrigger]);

  useEffect(() => {
    let rafId;
    const startTime = performance.now();

    const isLit = streak >= 3;

    const intensity =
      streak >= 200
        ? 1.18
        : streak >= 100
        ? 1.13
        : streak >= 30
        ? 1.08
        : streak >= 10
        ? 1.02
        : isLit
        ? 0.94
        : 0.74;

    const speed =
      streak >= 200
        ? 1.4
        : streak >= 100
        ? 1.28
        : streak >= 30
        ? 1.18
        : streak >= 10
        ? 1.08
        : 0.95;

    const tick = (now) => {
      const t = ((now - startTime) / 1000) * speed;
      const inBurst = now < burstUntilRef.current;
      const burstProgress = inBurst ? (burstUntilRef.current - now) / 950 : 0;
      const burstBoost = inBurst ? 1 + Math.sin(burstProgress * Math.PI) * 0.28 : 1;

      const sway = Math.sin(t * 5.2) * (isLit ? 3.8 : 1.1);
      const stretchY =
        (1 + Math.sin(t * 7.8) * (isLit ? 0.068 : 0.024)) * intensity * burstBoost;
      const stretchX =
        (1 + Math.cos(t * 6.4) * (isLit ? 0.045 : 0.015)) * intensity * burstBoost;

      if (outerRef.current) {
        outerRef.current.setAttribute(
          'transform',
          `translate(32 54) rotate(${sway.toFixed(2)}) scale(${stretchX.toFixed(3)} ${stretchY.toFixed(3)}) translate(-32 -54)`
        );
      }

      if (leftRef.current) {
        const lSway = -3 + Math.sin(t * 7.2 + 1) * (isLit ? 6 : 1);
        leftRef.current.setAttribute(
          'transform',
          `translate(24 47) rotate(${lSway.toFixed(2)}) scale(${intensity.toFixed(3)}) translate(-24 -47)`
        );
      }

      if (rightRef.current) {
        const rSway = 3 + Math.cos(t * 6.8 + 0.5) * (isLit ? 6 : 1);
        rightRef.current.setAttribute(
          'transform',
          `translate(40 48) rotate(${rSway.toFixed(2)}) scale(${intensity.toFixed(3)}) translate(-40 -48)`
        );
      }

      if (innerRef.current) {
        const innerSway = Math.cos(t * 6.8) * (isLit ? 4.4 : 1);
        const innerScaleY = (1 + Math.sin(t * 9.1 + 0.8) * 0.085) * intensity * burstBoost;
        innerRef.current.setAttribute(
          'transform',
          `translate(32 52) rotate(${innerSway.toFixed(2)}) scale(${intensity.toFixed(3)} ${innerScaleY.toFixed(3)}) translate(-32 -52)`
        );
      }

      if (coreRef.current) {
        const cScale = (1 + Math.sin(t * 11) * 0.08) * intensity * burstBoost;
        coreRef.current.setAttribute(
          'transform',
          `translate(32 48) scale(${cScale.toFixed(3)}) translate(-32 -48)`
        );
      }

      if (glowRef.current) {
        const baseGlow = streak >= 100 ? 0.55 : streak >= 10 ? 0.45 : isLit ? 0.36 : 0.14;
        const glowOpacity = baseGlow + Math.sin(t * 4.5) * 0.12 + (inBurst ? 0.3 : 0);
        const glowScale = 0.96 + Math.sin(t * 4.5) * 0.09 + (inBurst ? 0.24 : 0);
        glowRef.current.setAttribute('opacity', Math.min(0.92, Math.max(0.08, glowOpacity)).toFixed(3));
        glowRef.current.setAttribute(
          'transform',
          `translate(32 36) scale(${glowScale.toFixed(3)}) translate(-32 -36)`
        );
      }

      const animateSpark = (el, phase, xBase, ampX, minRequiredStreak = 3) => {
        if (!el) return;
        if (streak < minRequiredStreak && !inBurst) {
          el.setAttribute('opacity', '0');
          return;
        }
        const cycle = (t * 0.92 + phase) % 1;
        const y = 44 - cycle * 38;
        const x = xBase + Math.sin(cycle * Math.PI * 2 + phase * 4) * ampX;
        const opacity = Math.sin(cycle * Math.PI) * (streak >= 10 || inBurst ? 0.95 : 0.68);
        const r = (1 - cycle * 0.52) * (streak >= 100 ? 2.6 : streak >= 30 ? 2.2 : 1.9);
        el.setAttribute('cx', x.toFixed(2));
        el.setAttribute('cy', y.toFixed(2));
        el.setAttribute('r', r.toFixed(2));
        el.setAttribute('opacity', opacity.toFixed(3));
      };

      animateSpark(spark1Ref.current, 0.0, 22, 4.5, 3);
      animateSpark(spark2Ref.current, 0.35, 42, 4.2, 3);
      animateSpark(spark3Ref.current, 0.68, 32, 5.5, 10);
      animateSpark(spark4Ref.current, 0.18, 28, 6.0, 100);

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [streak]);

  const outerGradId = `petosoryFlameOuter-${uid}`;
  const innerGradId = `petosoryFlameInner-${uid}`;
  const glowGradId = `petosoryFlameGlow-${uid}`;
  const blurId = `petosoryFlameBlur-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0 overflow-visible"
    >
      <defs>
        <linearGradient id={outerGradId} x1="32" y1="6" x2="32" y2="57" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={tier.outerTop} />
          <stop offset="50%" stopColor={tier.outerMid} />
          <stop offset="100%" stopColor={tier.outerBottom} />
        </linearGradient>
        <linearGradient id={innerGradId} x1="32" y1="20" x2="32" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={tier.innerTop} />
          <stop offset="100%" stopColor={tier.innerBottom} />
        </linearGradient>
        <radialGradient id={glowGradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={tier.glow} stopOpacity="0.9" />
          <stop offset="100%" stopColor={tier.glow} stopOpacity="0" />
        </radialGradient>
        <filter id={blurId} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="1.4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Ambient Aura */}
      <circle ref={glowRef} cx="32" cy="36" r="26" fill={`url(#${glowGradId})`} opacity="0.38" />

      <g filter={streak >= 3 ? `url(#${blurId})` : undefined}>
        {/* Left & Right Licking Flame Tongues */}
        <g ref={leftRef}>
          <path
            d="M25 51C16 47 13 38 17 29C19 25 22 23 22.5 20C24.5 24 24.5 30 27.5 33C26 39 26.5 46 25 51Z"
            fill={`url(#${outerGradId})`}
            opacity="0.9"
          />
        </g>
        <g ref={rightRef}>
          <path
            d="M39 51C48 47 51 37 47 28C45 24 42 22 41.5 19C39.5 23.5 39.5 29 36.5 32.5C38 38.5 37.5 46 39 51Z"
            fill={`url(#${outerGradId})`}
            opacity="0.9"
          />
        </g>

        {/* Main Sculpted Flame */}
        <g ref={outerRef}>
          <path
            d="M32 6C34 15.5 43.5 21 46 33.5C48.2 44.8 41.5 55 32 55C22.5 55 15.8 44.8 18 33.5C19.2 26.5 23.2 22 24.8 17.5C25.5 21.8 28 24 28.8 24C27.6 17.5 29 11.2 32 6Z"
            fill={`url(#${outerGradId})`}
          />
        </g>

        {/* Mid Inner Flame */}
        <g ref={innerRef}>
          <path
            d="M32 20C34.8 27.5 40.5 32 41.2 41C41.8 48.5 37.5 53.2 32 53.2C26.5 53.2 22.2 48.5 22.8 41C23.5 33.5 28.5 28.5 32 20Z"
            fill={`url(#${innerGradId})`}
          />
        </g>

        {/* Luminous Core */}
        <g ref={coreRef}>
          <path
            d="M32 33C34 38 37.2 41 37.5 46C37.8 50.2 35.2 52.5 32 52.5C28.8 52.5 26.2 50.2 26.5 46C26.8 41.5 29.8 38.2 32 33Z"
            fill={tier.core}
            opacity="0.92"
          />
          <ellipse cx="32" cy="48" rx="3.4" ry="4.4" fill="#ffffff" opacity="0.9" />
        </g>
      </g>

      {/* Rising Ember Sparks */}
      <circle ref={spark1Ref} cx="22" cy="24" r="2" fill={tier.sparkColors[0]} opacity="0" />
      <circle ref={spark2Ref} cx="42" cy="20" r="2" fill={tier.sparkColors[1]} opacity="0" />
      <circle ref={spark3Ref} cx="32" cy="14" r="2.2" fill={tier.sparkColors[2]} opacity="0" />
      <circle ref={spark4Ref} cx="28" cy="18" r="2.4" fill={tier.sparkColors[0]} opacity="0" />
    </svg>
  );
};

export default AnimatedStreakFlame;
