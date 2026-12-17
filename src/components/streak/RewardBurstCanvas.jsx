import React, { useEffect, useRef } from 'react';

const COLORS = ['#f97316', '#f59e0b', '#fbbf24', '#10b981', '#0ea5e9', '#f43f5e', '#fef08a'];

/**
 * 60fps HTML5 Canvas confetti + golden coin burst overlay triggered on daily check-in reward claim.
 */
export const RewardBurstCanvas = ({ burstKey = 0, isGrand = false }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!burstKey) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || 600;
    const height = rect.height || 260;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = isGrand ? 75 : 46;
    const originX = width * 0.5;
    const originY = height * 0.45;

    const particles = Array.from({ length: count }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / count + (Math.random() - 0.5) * 0.4;
      const speed = 2.6 + Math.random() * (isGrand ? 7.2 : 5.4);
      const isCoin = idx % 5 === 0;
      return {
        x: originX + (Math.random() - 0.5) * 80,
        y: originY + (Math.random() - 0.5) * 30,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.2 - Math.random() * 2.2,
        gravity: 0.16 + Math.random() * 0.06,
        drag: 0.985,
        size: isCoin ? 7 + Math.random() * 3 : 5 + Math.random() * 5,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.24,
        color: COLORS[idx % COLORS.length],
        isCoin,
        alpha: 1,
        decay: 0.011 + Math.random() * 0.008,
      };
    });

    let rafId;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      let alive = 0;

      for (const p of particles) {
        if (p.alpha <= 0.02) continue;
        alive += 1;

        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.rotSpeed;
        p.alpha = Math.max(0, p.alpha - p.decay);

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);

        if (p.isCoin) {
          // Shimmering Gold Coin
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fillStyle = '#fbbf24';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#d97706';
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
          ctx.fillStyle = '#fef3c7';
          ctx.fill();
        } else {
          // Confetti Ribbon
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size * 0.65, -p.size * 0.35, p.size * 1.3, p.size * 0.7);
        }

        ctx.restore();
      }

      if (alive > 0) {
        rafId = requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [burstKey, isGrand]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-30"
    />
  );
};

export default RewardBurstCanvas;
