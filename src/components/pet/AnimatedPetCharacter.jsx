import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause } from 'lucide-react';

const MOOD_THEMES = {
  happy: {
    backdrop:
      'from-amber-100 via-orange-50 to-rose-50 dark:from-amber-950/50 dark:via-orange-950/40 dark:to-slate-900',
    ring: 'border-amber-300/80 dark:border-amber-500/40',
    speech: 'Gâu gâu! Hôm nay mình siêu vui và khỏe luôn nè!',
    patSpeech: 'Hihi! Thích được sen xoa đầu quá đi! ♥',
    badge: 'bg-emerald-500 text-white',
    badgeLabel: 'Vui vẻ & Khỏe mạnh',
  },
  playful: {
    backdrop:
      'from-sky-100 via-amber-50 to-orange-50 dark:from-sky-950/50 dark:via-slate-900 dark:to-orange-950/40',
    ring: 'border-sky-300/80 dark:border-sky-500/40',
    speech: 'Chơi ném bóng với mình đi sen ơi! Mình tràn đầy năng lượng!',
    patSpeech: 'Gâu gâu! Ném bóng nữa đi sen ơi!!',
    badge: 'bg-sky-500 text-white',
    badgeLabel: 'Năng động & Hào hứng',
  },
  sleepy: {
    backdrop:
      'from-indigo-100 via-violet-50 to-slate-100 dark:from-indigo-950/60 dark:via-slate-900 dark:to-violet-950/40',
    ring: 'border-indigo-300/80 dark:border-indigo-500/40',
    speech: 'Khò khò... Mình hơi buồn ngủ, cho mình chợp mắt xíu nhé...',
    patSpeech: 'Ưm... ấm quá, ngủ ngon nha sen...',
    badge: 'bg-indigo-500 text-white',
    badgeLabel: 'Buồn ngủ & Nghỉ ngơi',
  },
  sad: {
    backdrop:
      'from-slate-200 via-sky-100/70 to-slate-100 dark:from-slate-800/90 dark:via-slate-900 dark:to-sky-950/40',
    ring: 'border-slate-300 dark:border-slate-600',
    speech: 'Huhu... Hôm nay mình hơi buồn và chưa ổn lắm sen ơi...',
    patSpeech: 'Cảm ơn sen đã xoa đầu vỗ về mình nhé...',
    badge: 'bg-amber-600 text-white',
    badgeLabel: 'Chưa ổn • Hơi buồn',
  },
  sick: {
    backdrop:
      'from-rose-100 via-orange-50 to-slate-100 dark:from-rose-950/55 dark:via-slate-900 dark:to-slate-900',
    ring: 'border-rose-300 dark:border-rose-500/50',
    speech: 'Mình thấy mệt và lạnh trong người quá... Sen theo dõi mình nhé!',
    patSpeech: 'Sen nhớ ghi chú triệu chứng để bác sĩ xem giúp mình nha...',
    badge: 'bg-rose-600 text-white',
    badgeLabel: 'Cần theo dõi / Khám thú y',
  },
};

export const AnimatedPetCharacter = ({
  mood = 'happy',
  petName = 'Lucky',
  notePreview = '',
}) => {
  const [patted, setPatted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isBlinking, setIsBlinking] = useState(false);

  const theme = MOOD_THEMES[mood] || MOOD_THEMES.happy;
  const isUpbeat = mood === 'happy' || mood === 'playful';
  const isDown = mood === 'sad' || mood === 'sick';

  // Refs for 60fps articulated 2D cartoon rig (zero React re-renders per frame)
  const moodRef = useRef(mood);
  const patBoostUntilRef = useRef(0);
  const shadowRef = useRef(null);
  const bodyGroupRef = useRef(null);
  const headGroupRef = useRef(null);
  const leftEarRef = useRef(null);
  const rightEarRef = useRef(null);
  const tailRef = useRef(null);
  const leftPawRef = useRef(null);
  const rightPawRef = useRef(null);
  const tongueRef = useRef(null);
  const ballRef = useRef(null);
  const tearRef = useRef(null);
  const rain1Ref = useRef(null);
  const rain2Ref = useRef(null);
  const rain3Ref = useRef(null);
  const p1Ref = useRef(null);
  const p2Ref = useRef(null);
  const p3Ref = useRef(null);
  const thermoRef = useRef(null);
  const patHeartsRef = useRef(null);

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  // Natural periodic eye blinking for open-eye moods
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setIsBlinking(true);
      setTimeout(() => setIsBlinking(false), 150);
    }, 3200);
    return () => clearInterval(interval);
  }, [isPlaying]);

  // Core 60fps Articulated Animation Engine
  useEffect(() => {
    if (!isPlaying) return;

    let rafId = 0;
    const startTime = performance.now();

    const animate = (now) => {
      const t = (now - startTime) / 1000;
      const currentMood = moodRef.current;
      const patRemaining = Math.max(0, (patBoostUntilRef.current - now) / 1400);
      const patJump = patRemaining > 0 ? Math.abs(Math.sin(t * 14)) * 14 * patRemaining : 0;

      let bodyX = 0;
      let bodyY = 0;
      let bodyRot = 0;
      let bodyScaleX = 1;
      let bodyScaleY = 1;

      let headY = 0;
      let headRot = 0;

      let earLRot = 0;
      let earRRot = 0;
      let tailRot = 0;
      let pawLY = 0;
      let pawRY = 0;
      let tongueY = 0;

      if (currentMood === 'happy') {
        // Joyful cartoon bounce with squash & stretch + happy tippy-taps
        const hop = Math.abs(Math.sin(t * 4.4));
        bodyY = -hop * 14 - patJump;
        bodyRot = Math.sin(t * 4.4) * 3.5;
        bodyScaleY = 0.96 + hop * 0.08;
        bodyScaleX = 1.04 - hop * 0.06;

        // Head bobs slightly behind body (overlapping cartoon motion)
        headY = -Math.abs(Math.sin(t * 4.4 - 0.35)) * 4;
        headRot = Math.sin(t * 4.4 - 0.3) * 7;

        // Perky bouncing ears & fast happy tail wag
        earLRot = -Math.sin(t * 8.8) * 11;
        earRRot = Math.sin(t * 8.8) * 11;
        tailRot = Math.sin(t * 16) * 26;

        // Excited alternating paw taps
        pawLY = -Math.max(0, Math.sin(t * 8.8)) * 7;
        pawRY = -Math.max(0, -Math.sin(t * 8.8)) * 7;

        // Panting happy tongue
        tongueY = Math.abs(Math.sin(t * 9.5)) * 4;
      } else if (currentMood === 'playful') {
        // High-energy leaps + tracking bouncing tennis ball!
        const leap = Math.abs(Math.sin(t * 5.8));
        bodyY = -leap * 20 - patJump;
        bodyRot = Math.sin(t * 5.8) * 6;
        bodyScaleY = 0.94 + leap * 0.1;
        bodyScaleX = 1.06 - leap * 0.08;

        headY = -Math.abs(Math.sin(t * 5.8 - 0.25)) * 5;
        headRot = Math.sin(t * 3.0) * 11;

        earLRot = -Math.sin(t * 11.6) * 15;
        earRRot = Math.sin(t * 11.6) * 15;
        tailRot = Math.sin(t * 21) * 32;

        pawLY = -Math.max(0, Math.sin(t * 11.6)) * 10;
        pawRY = -Math.max(0, -Math.sin(t * 11.6)) * 10;
        tongueY = Math.abs(Math.sin(t * 12)) * 4.5;
      } else if (currentMood === 'sleepy') {
        // Slow cozy breathing & gentle sleepy head nod
        const breathe = (Math.sin(t * 1.9) + 1) / 2;
        bodyY = breathe * 4 - patJump * 0.4;
        bodyScaleY = 1 - breathe * 0.045;
        bodyScaleX = 1 + breathe * 0.035;

        headY = breathe * 5;
        headRot = Math.sin(t * 1.1) * 5 + 3;

        earLRot = -breathe * 5;
        earRRot = breathe * 5;
        tailRot = Math.sin(t * 2.2) * 8;
      } else if (currentMood === 'sad') {
        // Deep sad sighing droop, slow heavy head sway, low droopy ears
        const sigh = (Math.sin(t * 1.6) + 1) / 2;
        bodyY = 4 + sigh * 5 - patJump * 0.35;
        bodyScaleY = 0.98 - sigh * 0.03;
        bodyScaleX = 1.01 + sigh * 0.02;

        headY = 4 + sigh * 5;
        headRot = -5 + Math.sin(t * 1.3) * 4;

        earLRot = -4 - sigh * 6;
        earRRot = 4 + sigh * 6;
        tailRot = -6 + Math.sin(t * 1.5) * 3;
      } else if (currentMood === 'sick') {
        // Noticeable shivering tremble + weak head droop
        const shiver = Math.sin(t * 28) * 2.4;
        const weakBreath = (Math.sin(t * 2.4) + 1) / 2;
        bodyX = shiver;
        bodyY = 5 + weakBreath * 3;
        bodyRot = Math.sin(t * 14) * 1.2;

        headY = 5 + weakBreath * 4;
        headRot = -4 + Math.sin(t * 18) * 2;

        earLRot = -6 + Math.sin(t * 24) * 3;
        earRRot = 6 - Math.sin(t * 24) * 3;
        tailRot = -8 + Math.sin(t * 22) * 2;
      }

      // Apply transforms to articulated SVG parts
      if (shadowRef.current) {
        const liftFactor = Math.max(0, -bodyY / 28);
        const sScale = Math.max(0.62, 1 - liftFactor * 0.35);
        shadowRef.current.setAttribute(
          'transform',
          `translate(140 242) scale(${sScale.toFixed(3)} ${(sScale * 0.95).toFixed(3)}) translate(-140 -242)`
        );
        shadowRef.current.setAttribute('opacity', (0.2 - liftFactor * 0.09).toFixed(3));
      }

      if (bodyGroupRef.current) {
        bodyGroupRef.current.setAttribute(
          'transform',
          `translate(${bodyX.toFixed(2)} ${bodyY.toFixed(2)}) translate(140 236) rotate(${bodyRot.toFixed(2)}) scale(${bodyScaleX.toFixed(3)} ${bodyScaleY.toFixed(3)}) translate(-140 -236)`
        );
      }

      if (headGroupRef.current) {
        headGroupRef.current.setAttribute(
          'transform',
          `translate(0 ${headY.toFixed(2)}) rotate(${headRot.toFixed(2)} 140 155)`
        );
      }

      if (leftEarRef.current) {
        leftEarRef.current.setAttribute(
          'transform',
          `rotate(${earLRot.toFixed(2)} 92 92)`
        );
      }
      if (rightEarRef.current) {
        rightEarRef.current.setAttribute(
          'transform',
          `rotate(${earRRot.toFixed(2)} 188 92)`
        );
      }

      if (tailRef.current) {
        tailRef.current.setAttribute(
          'transform',
          `rotate(${tailRot.toFixed(2)} 198 196)`
        );
      }

      if (leftPawRef.current) {
        leftPawRef.current.setAttribute('transform', `translate(0 ${pawLY.toFixed(2)})`);
      }
      if (rightPawRef.current) {
        rightPawRef.current.setAttribute('transform', `translate(0 ${pawRY.toFixed(2)})`);
      }

      if (tongueRef.current) {
        tongueRef.current.setAttribute('transform', `translate(0 ${tongueY.toFixed(2)})`);
      }

      // Playful bouncing tennis ball
      if (ballRef.current) {
        const ballBounce = Math.abs(Math.sin(t * 4.5));
        const bx = Math.sin(t * 2.2) * 14;
        const by = -ballBounce * 54;
        const bRot = t * 180;
        ballRef.current.setAttribute(
          'transform',
          `translate(${bx.toFixed(2)} ${by.toFixed(2)}) rotate(${(bRot % 360).toFixed(1)} 234 222)`
        );
      }

      // Sad falling teardrop from cheek
      if (tearRef.current) {
        const phase = (t * 0.65) % 1;
        const ty = phase * 32;
        const op = phase < 0.15 ? phase / 0.15 : phase > 0.8 ? (1 - phase) / 0.2 : 0.95;
        tearRef.current.setAttribute('transform', `translate(0 ${ty.toFixed(2)})`);
        tearRef.current.setAttribute('opacity', op.toFixed(2));
      }

      // Sad raindrops from cloud
      [rain1Ref, rain2Ref, rain3Ref].forEach((rRef, idx) => {
        if (!rRef.current) return;
        const phase = (t * 0.9 + idx * 0.33) % 1;
        const ry = phase * 34;
        const op = phase < 0.15 ? phase / 0.15 : phase > 0.8 ? (1 - phase) / 0.2 : 0.9;
        rRef.current.setAttribute('transform', `translate(0 ${ry.toFixed(2)})`);
        rRef.current.setAttribute('opacity', op.toFixed(2));
      });

      // Floating mood particles (hearts / stars / Zzz / medical cross)
      [p1Ref, p2Ref, p3Ref].forEach((pRef, idx) => {
        if (!pRef.current) return;
        const phase = (t * 0.55 + idx * 0.33) % 1;
        const py = -phase * 34;
        const px = Math.sin(phase * Math.PI * 2 + idx) * 6;
        const sc = 0.72 + Math.sin(phase * Math.PI) * 0.42;
        const op = phase < 0.2 ? phase / 0.2 : phase > 0.8 ? (1 - phase) / 0.2 : 1;
        pRef.current.setAttribute(
          'transform',
          `translate(${px.toFixed(2)} ${py.toFixed(2)}) scale(${sc.toFixed(2)})`
        );
        pRef.current.setAttribute('opacity', op.toFixed(2));
      });

      // Sick pulsing fever thermometer bar
      if (thermoRef.current) {
        const feverWidth = 10 + ((Math.sin(t * 4) + 1) / 2) * 11;
        thermoRef.current.setAttribute('width', feverWidth.toFixed(1));
      }

      // Pat burst hearts
      if (patHeartsRef.current) {
        if (patRemaining > 0) {
          const progress = 1 - patRemaining;
          patHeartsRef.current.setAttribute(
            'transform',
            `translate(0 ${(-progress * 32).toFixed(1)})`
          );
          patHeartsRef.current.setAttribute('opacity', Math.min(1, patRemaining * 1.4).toFixed(2));
        } else {
          patHeartsRef.current.setAttribute('opacity', '0');
        }
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, mood]);

  const handlePat = () => {
    patBoostUntilRef.current = performance.now() + 1400;
    setPatted(true);
    setTimeout(() => setPatted(false), 1800);
  };

  return (
    <div
      className={`relative rounded-3xl border ${theme.ring} bg-gradient-to-br ${theme.backdrop} p-5 sm:p-6 flex flex-col items-center justify-between gap-3.5 transition-all duration-500 overflow-hidden shadow-inner`}
    >
      {/* Top Status Pill, Pet Name & Play/Pause Control */}
      <div className="w-full flex items-center justify-between gap-2 z-10">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200 bg-white/85 dark:bg-slate-900/80 backdrop-blur-xs px-3 py-1 rounded-full border border-white/70 dark:border-slate-700/70 shadow-xs">
            Bé {petName}
          </span>
          <button
            type="button"
            onClick={() => setIsPlaying((prev) => !prev)}
            title={isPlaying ? 'Tạm dừng hoạt ảnh' : 'Phát hoạt ảnh'}
            aria-label={isPlaying ? 'Tạm dừng hoạt ảnh' : 'Phát hoạt ảnh'}
            className="w-7 h-7 rounded-full bg-white/85 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-orange-600 flex items-center justify-center shadow-xs transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
        </div>

        <span
          className={`text-[11px] font-bold px-3 py-1 rounded-full shadow-sm transition-colors duration-300 ${theme.badge}`}
        >
          {theme.badgeLabel}
        </span>
      </div>

      {/* Speech Bubble */}
      <div className="relative z-10 max-w-xs text-center">
        <div className="px-4 py-2.5 rounded-2xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-700/80 shadow-md text-xs font-semibold text-slate-700 dark:text-slate-200 leading-relaxed transition-all">
          “{patted ? theme.patSpeech : notePreview?.trim() ? notePreview.trim() : theme.speech}”
        </div>
        <div className="w-3 h-3 bg-white dark:bg-slate-900 border-r border-b border-slate-200/80 dark:border-slate-700/80 rotate-45 mx-auto -mt-1.5" />
      </div>

      {/* 60FPS 2D ARTICULATED PUPPY STAGE */}
      <button
        type="button"
        onClick={handlePat}
        title="Nhấn để xoa đầu bé cún"
        className="relative group focus:outline-none cursor-pointer select-none my-1"
        aria-label={`Hoạt họa cún 2D ${petName} đang ở trạng thái ${theme.badgeLabel}. Nhấn để tương tác.`}
      >
        <svg
          viewBox="0 0 280 265"
          className="w-60 h-56 sm:w-68 sm:h-64 drop-shadow-md overflow-visible"
          role="img"
          aria-hidden="true"
        >
          {/* Dynamic Floor Shadow (shrinks as puppy jumps) */}
          <ellipse
            ref={shadowRef}
            cx="140"
            cy="242"
            rx="68"
            ry="11"
            fill="#0f172a"
            opacity="0.16"
          />

          {/* MOOD FLOATING SCENE PARTICLES */}
          {mood === 'happy' && (
            <g>
              <g transform="translate(52, 82)">
                <g ref={p1Ref}>
                  <path
                    d="M0 0 c-4-6-13-4-13 3 0 6 13 13 13 13 s13-7 13-13 c0-7-9-9-13-3z"
                    fill="#fb7185"
                  />
                </g>
              </g>
              <g transform="translate(232, 74)">
                <g ref={p2Ref}>
                  <path
                    d="M0 0 c-3-5-10-3-10 2.5 0 5 10 10.5 10 10.5 s10-5.5 10-10.5 c0-5.5-7-7.5-10-2.5z"
                    fill="#f43f5e"
                  />
                </g>
              </g>
              <g transform="translate(216, 42)">
                <g ref={p3Ref}>
                  <path
                    d="M0 -9 l2.5 6.5 6.5 2.5 -6.5 2.5 -2.5 6.5 -2.5-6.5 -6.5-2.5 6.5-2.5z"
                    fill="#f59e0b"
                  />
                </g>
              </g>
            </g>
          )}

          {mood === 'playful' && (
            <g>
              <g transform="translate(46, 72)">
                <g ref={p1Ref}>
                  <path
                    d="M0 -10 l3 7 7 3 -7 3 -3 7 -3-7 -7-3 7-3z"
                    fill="#f59e0b"
                  />
                </g>
              </g>
              <g transform="translate(234, 58)">
                <g ref={p2Ref}>
                  <path
                    d="M0 -10 l3 7 7 3 -7 3 -3 7 -3-7 -7-3 7-3z"
                    fill="#38bdf8"
                  />
                </g>
              </g>
              <g transform="translate(64, 42)">
                <g ref={p3Ref}>
                  <circle cx="0" cy="0" r="5" fill="#fb7185" />
                </g>
              </g>
              {/* Bouncing Tennis Ball! */}
              <g ref={ballRef}>
                <circle cx="234" cy="222" r="14" fill="#a3e635" stroke="#4d7c0f" strokeWidth="2.2" />
                <path d="M223 214 Q234 222 223 230" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
                <path d="M245 214 Q234 222 245 230" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
              </g>
            </g>
          )}

          {mood === 'sleepy' && (
            <g fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="900" fill="#6366f1">
              <g transform="translate(198, 76)">
                <g ref={p1Ref}>
                  <text x="0" y="0" fontSize="17">Z</text>
                </g>
              </g>
              <g transform="translate(216, 58)">
                <g ref={p2Ref}>
                  <text x="0" y="0" fontSize="22">Z</text>
                </g>
              </g>
              <g transform="translate(234, 40)">
                <g ref={p3Ref}>
                  <text x="0" y="0" fontSize="26">z</text>
                </g>
              </g>
            </g>
          )}

          {mood === 'sad' && (
            <g>
              {/* Raincloud */}
              <g opacity="0.92">
                <circle cx="204" cy="40" r="15" fill="#94a3b8" />
                <circle cx="222" cy="35" r="19" fill="#cbd5e1" />
                <circle cx="240" cy="42" r="14" fill="#94a3b8" />
                <rect x="202" y="40" width="38" height="15" rx="7" fill="#94a3b8" />
              </g>
              {/* Falling Raindrops */}
              <path ref={rain1Ref} d="M210 58 q-3 6 0 9 q3-3 0-9z" fill="#38bdf8" />
              <path ref={rain2Ref} d="M224 60 q-3 6 0 9 q3-3 0-9z" fill="#60a5fa" />
              <path ref={rain3Ref} d="M238 58 q-3 6 0 9 q3-3 0-9z" fill="#38bdf8" />
            </g>
          )}

          {mood === 'sick' && (
            <g>
              <g transform="translate(228, 56)">
                <g ref={p1Ref}>
                  <circle cx="0" cy="0" r="16" fill="#ffe4e6" stroke="#f43f5e" strokeWidth="2.2" />
                  <rect x="-4" y="-9" width="8" height="18" rx="2" fill="#e11d48" />
                  <rect x="-9" y="-4" width="18" height="8" rx="2" fill="#e11d48" />
                </g>
              </g>
              <g transform="translate(52, 68)">
                <g ref={p2Ref}>
                  <path d="M-7 -3 Q0 -11 7 -3 Q0 6 -7 -3 Z" fill="#93c5fd" opacity="0.85" />
                </g>
              </g>
            </g>
          )}

          {/* Burst Hearts on Tap/Pat */}
          <g ref={patHeartsRef} opacity="0">
            <path d="M140 30 c-5-8-16-5-16 4 0 8 16 17 16 17 s16-9 16-17 c0-9-11-12-16-4z" fill="#f43f5e" />
            <path d="M104 42 c-3-5-10-3-10 2.5 0 5 10 10.5 10 10.5 s10-5.5 10-10.5 c0-5.5-7-7.5-10-2.5z" fill="#fb7185" />
            <path d="M176 42 c-3-5-10-3-10 2.5 0 5 10 10.5 10 10.5 s10-5.5 10-10.5 c0-5.5-7-7.5-10-2.5z" fill="#fb7185" />
          </g>

          {/* =====================================================
              ARTICULATED PUPPY BODY RIG
             ===================================================== */}
          <g ref={bodyGroupRef}>
            {/* Wagging Tail */}
            <g ref={tailRef}>
              <path
                d={
                  isDown
                    ? 'M196 198 Q224 214 222 228 Q212 224 195 210 Z'
                    : 'M195 196 Q234 176 232 145 Q218 148 206 168 Q199 180 191 190 Z'
                }
                fill="#d97706"
                stroke="#92400e"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {!isDown && <circle cx="226" cy="152" r="7" fill="#fef3c7" />}
            </g>

            {/* Torso */}
            <ellipse
              cx="140"
              cy="192"
              rx="58"
              ry="48"
              fill="#f59e0b"
              stroke="#92400e"
              strokeWidth="2.8"
            />
            <ellipse cx="140" cy="197" rx="36" ry="35" fill="#fffbeb" />

            {/* Hind Legs */}
            <ellipse
              cx="94"
              cy="224"
              rx="20"
              ry="14"
              fill="#d97706"
              stroke="#92400e"
              strokeWidth="2.5"
            />
            <ellipse
              cx="186"
              cy="224"
              rx="20"
              ry="14"
              fill="#d97706"
              stroke="#92400e"
              strokeWidth="2.5"
            />

            {/* Articulated Front Left Paw */}
            <g ref={leftPawRef}>
              <rect
                x="104"
                y="206"
                width="24"
                height="32"
                rx="12"
                fill="#fef3c7"
                stroke="#92400e"
                strokeWidth="2.5"
              />
              <line x1="112" y1="230" x2="112" y2="237" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="120" y1="230" x2="120" y2="237" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" />
            </g>

            {/* Articulated Front Right Paw */}
            <g ref={rightPawRef}>
              <rect
                x="152"
                y="206"
                width="24"
                height="32"
                rx="12"
                fill="#fef3c7"
                stroke="#92400e"
                strokeWidth="2.5"
              />
              <line x1="160" y1="230" x2="160" y2="237" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="168" y1="230" x2="168" y2="237" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" />
            </g>

            {/* Petosory Collar & Tag */}
            <path
              d="M98 158 Q140 174 182 158 Q185 168 180 172 Q140 187 100 172 Q95 168 98 158 Z"
              fill="#ea580c"
              stroke="#7c2d12"
              strokeWidth="2.2"
            />
            <circle cx="140" cy="178" r="9" fill="#fde047" stroke="#a16207" strokeWidth="2" />
            <circle cx="140" cy="178" r="3" fill="#ca8a04" />

            {/* =================================================
                ARTICULATED HEAD GROUP (overlapping bob + tilt)
               ================================================= */}
            <g ref={headGroupRef}>
              {/* Left Ear */}
              <g ref={leftEarRef}>
                {isUpbeat ? (
                  <g>
                    <path
                      d="M88 94 Q68 38 108 54 Q118 68 112 92 Z"
                      fill="#d97706"
                      stroke="#92400e"
                      strokeWidth="2.8"
                      strokeLinejoin="round"
                    />
                    <path d="M91 84 Q80 54 103 63 Q108 72 104 86 Z" fill="#fda4af" />
                  </g>
                ) : (
                  <g>
                    <path
                      d="M88 96 Q50 110 57 150 Q72 156 88 128 Z"
                      fill="#d97706"
                      stroke="#92400e"
                      strokeWidth="2.8"
                      strokeLinejoin="round"
                    />
                    <path d="M82 106 Q64 114 67 136 Q75 138 82 122 Z" fill="#fda4af" opacity="0.7" />
                  </g>
                )}
              </g>

              {/* Right Ear */}
              <g ref={rightEarRef}>
                {isUpbeat ? (
                  <g>
                    <path
                      d="M192 94 Q212 38 172 54 Q162 68 168 92 Z"
                      fill="#d97706"
                      stroke="#92400e"
                      strokeWidth="2.8"
                      strokeLinejoin="round"
                    />
                    <path d="M189 84 Q200 54 177 63 Q172 72 176 86 Z" fill="#fda4af" />
                  </g>
                ) : (
                  <g>
                    <path
                      d="M192 96 Q230 110 223 150 Q208 156 192 128 Z"
                      fill="#d97706"
                      stroke="#92400e"
                      strokeWidth="2.8"
                      strokeLinejoin="round"
                    />
                    <path d="M198 106 Q216 114 213 136 Q205 138 198 122 Z" fill="#fda4af" opacity="0.7" />
                  </g>
                )}
              </g>

              {/* Head Shape */}
              <ellipse
                cx="140"
                cy="115"
                rx="62"
                ry="54"
                fill="#fbbf24"
                stroke="#92400e"
                strokeWidth="2.8"
              />

              {/* Forehead Fur Tuft */}
              <path
                d="M128 63 Q140 50 148 62 Q156 54 154 66"
                fill="#fbbf24"
                stroke="#92400e"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Cream Muzzle & Lower Face */}
              <path
                d="M90 124 Q95 162 140 165 Q185 162 190 124 Q174 114 140 120 Q106 114 90 124 Z"
                fill="#fffbeb"
              />
              <ellipse cx="114" cy="92" rx="7" ry="4" fill="#fef3c7" />
              <ellipse cx="166" cy="92" rx="7" ry="4" fill="#fef3c7" />

              {/* Fever Cooling Patch (SICK) */}
              {mood === 'sick' && (
                <g transform="rotate(-6 140 82)">
                  <rect
                    x="116"
                    y="74"
                    width="48"
                    height="17"
                    rx="6"
                    fill="#e0f2fe"
                    stroke="#38bdf8"
                    strokeWidth="2"
                  />
                  <line x1="126" y1="82.5" x2="154" y2="82.5" stroke="#7dd3fc" strokeWidth="2.5" strokeLinecap="round" />
                </g>
              )}

              {/* Cheeks */}
              <ellipse
                cx="98"
                cy="127"
                rx="10"
                ry="6"
                fill={mood === 'sick' ? '#fb7185' : '#fda4af'}
                opacity={mood === 'sad' ? 0.25 : 0.72}
              />
              <ellipse
                cx="182"
                cy="127"
                rx="10"
                ry="6"
                fill={mood === 'sick' ? '#fb7185' : '#fda4af'}
                opacity={mood === 'sad' ? 0.25 : 0.72}
              />

              {/* EYES BY MOOD (with natural blinking) */}
              {mood === 'happy' && (
                <g stroke="#1e293b" strokeWidth="4" fill="none" strokeLinecap="round">
                  <path d="M104 112 Q115 97 126 112" />
                  <path d="M154 112 Q165 97 176 112" />
                </g>
              )}

              {mood === 'playful' && (
                isBlinking ? (
                  <g stroke="#1e293b" strokeWidth="3.6" fill="none" strokeLinecap="round">
                    <path d="M105 110 L125 110" />
                    <path d="M155 110 L175 110" />
                  </g>
                ) : (
                  <g>
                    <circle cx="115" cy="109" r="10.5" fill="#1e293b" />
                    <circle cx="165" cy="109" r="10.5" fill="#1e293b" />
                    <circle cx="111" cy="105" r="3.8" fill="#ffffff" />
                    <circle cx="118" cy="112" r="2" fill="#ffffff" />
                    <circle cx="161" cy="105" r="3.8" fill="#ffffff" />
                    <circle cx="168" cy="112" r="2" fill="#ffffff" />
                  </g>
                )
              )}

              {mood === 'sleepy' && (
                <g stroke="#1e293b" strokeWidth="3.6" fill="none" strokeLinecap="round">
                  <path d="M104 109 Q115 119 126 109" />
                  <path d="M154 109 Q165 119 176 109" />
                </g>
              )}

              {mood === 'sad' && (
                <g>
                  <path d="M102 96 L122 90" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
                  <path d="M178 96 L158 90" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
                  {isBlinking ? (
                    <g stroke="#1e293b" strokeWidth="3.4" fill="none" strokeLinecap="round">
                      <path d="M106 112 Q115 116 124 112" />
                      <path d="M156 112 Q165 116 174 112" />
                    </g>
                  ) : (
                    <>
                      <circle cx="115" cy="111" r="9.5" fill="#1e293b" />
                      <circle cx="165" cy="111" r="9.5" fill="#1e293b" />
                      <circle cx="112" cy="108" r="3.5" fill="#ffffff" />
                      <circle cx="117" cy="114" r="2.2" fill="#bae6fd" />
                      <circle cx="162" cy="108" r="3.5" fill="#ffffff" />
                      <circle cx="167" cy="114" r="2.2" fill="#bae6fd" />
                    </>
                  )}
                  {/* Falling Teardrop */}
                  <path
                    ref={tearRef}
                    d="M123 118 Q119 126 123 130 Q127 126 123 118 Z"
                    fill="#38bdf8"
                  />
                </g>
              )}

              {mood === 'sick' && (
                <g>
                  <path d="M103 102 L125 108" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
                  <path d="M177 102 L155 108" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
                  <path d="M105 113 Q115 118 124 113" stroke="#1e293b" strokeWidth="3.5" fill="none" strokeLinecap="round" />
                  <path d="M156 113 Q165 118 175 113" stroke="#1e293b" strokeWidth="3.5" fill="none" strokeLinecap="round" />
                </g>
              )}

              {/* Nose */}
              <ellipse cx="140" cy="126" rx="10" ry="7.5" fill="#1e293b" />
              <ellipse cx="137" cy="124" rx="3" ry="1.8" fill="#ffffff" opacity="0.55" />

              {/* MOUTH & TONGUE BY MOOD */}
              {isUpbeat && (
                <g>
                  <path
                    d="M122 136 Q131 146 140 137 Q149 146 158 136"
                    fill="none"
                    stroke="#1e293b"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <g ref={tongueRef}>
                    <path
                      d="M132 141 Q140 163 148 141 Z"
                      fill="#fb7185"
                      stroke="#be123c"
                      strokeWidth="1.8"
                    />
                    <line x1="140" y1="142" x2="140" y2="153" stroke="#e11d48" strokeWidth="1.5" strokeLinecap="round" />
                  </g>
                </g>
              )}

              {mood === 'sleepy' && (
                <ellipse cx="140" cy="142" rx="5.5" ry="4.2" fill="#fb7185" stroke="#1e293b" strokeWidth="2.2" />
              )}

              {mood === 'sad' && (
                <path
                  d="M124 148 Q140 135 156 148"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
              )}

              {mood === 'sick' && (
                <g>
                  <path
                    d="M125 145 Q132 140 140 145 Q148 150 155 144"
                    fill="none"
                    stroke="#1e293b"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  {/* Pulsing Fever Thermometer */}
                  <g transform="rotate(24 158 144)">
                    <rect x="148" y="140" width="32" height="7" rx="3.5" fill="#ffffff" stroke="#64748b" strokeWidth="1.6" />
                    <rect ref={thermoRef} x="150" y="142" width="14" height="3" rx="1.5" fill="#ef4444" />
                    <circle cx="177" cy="143.5" r="2.2" fill="#ef4444" />
                  </g>
                </g>
              )}
            </g>
          </g>
        </svg>

        <span className="block text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1 group-hover:text-orange-500 transition-colors">
          Nhấn vào bé {petName} để xoa đầu tương tác
        </span>
      </button>
    </div>
  );
};

export default AnimatedPetCharacter;
