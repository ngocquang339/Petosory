import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Camera, Sparkles, PawPrint } from 'lucide-react';

const MOOD_THEMES = {
  happy: {
    backdrop:
      'from-amber-100 via-orange-50 to-rose-50 dark:from-amber-950/50 dark:via-orange-950/40 dark:to-slate-900',
    ring: 'border-amber-300/80 dark:border-amber-500/40',
    speech: {
      dog: 'Gâu gâu! Hôm nay mình siêu vui và khỏe luôn nè!',
      cat: 'Meo meo~ Hôm nay mình siêu vui, lông mượt và khỏe re luôn nè!',
    },
    patSpeech: {
      dog: 'Hihi! Thích được sen xoa đầu quá đi! ♥',
      cat: 'Grừ grừ~ Xoa cằm thêm đi sen ơi, thích quá đi! ♥',
    },
    badge: 'bg-emerald-500 text-white',
    badgeLabel: 'Vui vẻ & Khỏe mạnh',
  },
  playful: {
    backdrop:
      'from-sky-100 via-amber-50 to-orange-50 dark:from-sky-950/50 dark:via-slate-900 dark:to-orange-950/40',
    ring: 'border-sky-300/80 dark:border-sky-500/40',
    speech: {
      dog: 'Chơi ném bóng với mình đi sen ơi! Mình tràn đầy năng lượng!',
      cat: 'Meo! Tung cuộn len cho mình vồ đi sen ơi, mình sung lắm rồi!',
    },
    patSpeech: {
      dog: 'Gâu gâu! Ném bóng nữa đi sen ơi!!',
      cat: 'Meo meo! Vồ cuộn len nữa đi sen ơi!!',
    },
    badge: 'bg-sky-500 text-white',
    badgeLabel: 'Năng động & Hào hứng',
  },
  sleepy: {
    backdrop:
      'from-indigo-100 via-violet-50 to-slate-100 dark:from-indigo-950/60 dark:via-slate-900 dark:to-violet-950/40',
    ring: 'border-indigo-300/80 dark:border-indigo-500/40',
    speech: {
      dog: 'Khò khò... Mình hơi buồn ngủ, cho mình chợp mắt xíu nhé...',
      cat: 'Grừ... Khò khò... Mình muốn cuộn tròn ngủ một giấc ấm áp quá...',
    },
    patSpeech: {
      dog: 'Ưm... ấm quá, ngủ ngon nha sen...',
      cat: 'Ưm... grừ grừ... ấm quá, ngủ ngon nha sen...',
    },
    badge: 'bg-indigo-500 text-white',
    badgeLabel: 'Buồn ngủ & Nghỉ ngơi',
  },
  sad: {
    backdrop:
      'from-slate-200 via-sky-100/70 to-slate-100 dark:from-slate-800/90 dark:via-slate-900 dark:to-sky-950/40',
    ring: 'border-slate-300 dark:border-slate-600',
    speech: {
      dog: 'Huhu... Hôm nay mình hơi buồn và chưa ổn lắm sen ơi...',
      cat: 'Meo... Hôm nay mình hơi buồn và chưa ổn lắm sen ơi...',
    },
    patSpeech: {
      dog: 'Cảm ơn sen đã xoa đầu vỗ về mình nhé...',
      cat: 'Cảm ơn sen đã vuốt ve an ủi mình nhé...',
    },
    badge: 'bg-amber-600 text-white',
    badgeLabel: 'Chưa ổn • Hơi buồn',
  },
  sick: {
    backdrop:
      'from-rose-100 via-orange-50 to-slate-100 dark:from-rose-950/55 dark:via-slate-900 dark:to-slate-900',
    ring: 'border-rose-300 dark:border-rose-500/50',
    speech: {
      dog: 'Mình thấy mệt và lạnh trong người quá... Sen theo dõi mình nhé!',
      cat: 'Meo yếu... Mình thấy mệt và lạnh trong người quá... Sen theo dõi mình nhé!',
    },
    patSpeech: {
      dog: 'Sen nhớ ghi chú triệu chứng để bác sĩ xem giúp mình nha...',
      cat: 'Sen nhớ ghi chú triệu chứng để bác sĩ thú y xem giúp mình nha...',
    },
    badge: 'bg-rose-600 text-white',
    badgeLabel: 'Cần theo dõi / Khám thú y',
  },
};

const normalizePetSpecies = (petType) => {
  const raw = String(petType || '').trim().toLowerCase();
  if (raw === 'cat' || raw.includes('mèo') || raw.includes('meo') || raw.includes('feline')) {
    return 'cat';
  }
  return 'dog';
};

export const AnimatedPetCharacter = ({
  mood = 'happy',
  petName = 'Lucky',
  petType = 'dog',
  notePreview = '',
  avatarMode = 'default_2d',
  realPhoto = '',
  aiAvatarUrl = '',
  aiStyle = 'chibi',
  onOpenAvatarStudio,
  onQuickSwitchMode,
}) => {
  const [patted, setPatted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isBlinking, setIsBlinking] = useState(false);

  const species = normalizePetSpecies(petType);
  const isCat = species === 'cat';
  const activeVisualMode =
    avatarMode === 'ai_virtual' && aiAvatarUrl
      ? 'ai_virtual'
      : avatarMode === 'real_photo' && realPhoto
      ? 'real_photo'
      : 'default_2d';
  const customPortraitUrl =
    activeVisualMode === 'ai_virtual'
      ? aiAvatarUrl
      : activeVisualMode === 'real_photo'
      ? realPhoto
      : '';

  const theme = MOOD_THEMES[mood] || MOOD_THEMES.happy;
  const isUpbeat = mood === 'happy' || mood === 'playful';
  const isDown = mood === 'sad' || mood === 'sick';

  // Refs for 60fps articulated 2D cartoon rig (zero React re-renders per frame)
  const moodRef = useRef(mood);
  const isCatRef = useRef(isCat);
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

  useEffect(() => {
    isCatRef.current = isCat;
  }, [isCat]);

  // Natural periodic eye blinking for open-eye moods
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setIsBlinking(true);
      setTimeout(() => setIsBlinking(false), 150);
    }, 3200);
    return () => clearInterval(interval);
  }, [isPlaying]);

  // Core 60fps Articulated Animation Engine (supports both Dog and Cat rigs)
  useEffect(() => {
    if (!isPlaying) return;

    let rafId = 0;
    const startTime = performance.now();

    const animate = (now) => {
      const t = (now - startTime) / 1000;
      const currentMood = moodRef.current;
      const catMode = isCatRef.current;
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
        const hop = Math.abs(Math.sin(t * (catMode ? 3.8 : 4.4)));
        bodyY = -hop * (catMode ? 11 : 14) - patJump;
        bodyRot = Math.sin(t * (catMode ? 3.8 : 4.4)) * (catMode ? 2.8 : 3.5);
        bodyScaleY = 0.96 + hop * 0.075;
        bodyScaleX = 1.04 - hop * 0.055;

        headY = -Math.abs(Math.sin(t * (catMode ? 3.8 : 4.4) - 0.35)) * 4;
        headRot = Math.sin(t * (catMode ? 3.2 : 4.4) - 0.3) * 7;

        // Cat ears twitch gracefully; dog ears bounce perkily
        earLRot = catMode ? -Math.sin(t * 6.5) * 6 : -Math.sin(t * 8.8) * 11;
        earRRot = catMode ? Math.sin(t * 6.5) * 6 : Math.sin(t * 8.8) * 11;
        // Cat tail does graceful smooth S-sway; dog tail wags fast
        tailRot = catMode ? Math.sin(t * 4.2) * 18 : Math.sin(t * 16) * 26;

        pawLY = -Math.max(0, Math.sin(t * (catMode ? 6.4 : 8.8))) * (catMode ? 6 : 7);
        pawRY = -Math.max(0, -Math.sin(t * (catMode ? 6.4 : 8.8))) * (catMode ? 6 : 7);
        tongueY = Math.abs(Math.sin(t * 9.5)) * 3.5;
      } else if (currentMood === 'playful') {
        const leap = Math.abs(Math.sin(t * (catMode ? 5.2 : 5.8)));
        bodyY = -leap * (catMode ? 18 : 20) - patJump;
        bodyRot = Math.sin(t * (catMode ? 5.2 : 5.8)) * 6;
        bodyScaleY = 0.94 + leap * 0.1;
        bodyScaleX = 1.06 - leap * 0.08;

        headY = -Math.abs(Math.sin(t * 5.6 - 0.25)) * 5;
        headRot = Math.sin(t * 3.0) * 11;

        earLRot = catMode ? -Math.sin(t * 9.5) * 9 : -Math.sin(t * 11.6) * 15;
        earRRot = catMode ? Math.sin(t * 9.5) * 9 : Math.sin(t * 11.6) * 15;
        tailRot = catMode ? Math.sin(t * 7.5) * 24 : Math.sin(t * 21) * 32;

        pawLY = -Math.max(0, Math.sin(t * 11)) * 10;
        pawRY = -Math.max(0, -Math.sin(t * 11)) * 10;
        tongueY = Math.abs(Math.sin(t * 12)) * 4;
      } else if (currentMood === 'sleepy') {
        const breathe = (Math.sin(t * 1.9) + 1) / 2;
        bodyY = breathe * 4 - patJump * 0.4;
        bodyScaleY = 1 - breathe * 0.045;
        bodyScaleX = 1 + breathe * 0.035;

        headY = breathe * 5;
        headRot = Math.sin(t * 1.1) * 5 + 3;

        earLRot = -breathe * 5;
        earRRot = breathe * 5;
        tailRot = Math.sin(t * 1.8) * (catMode ? 10 : 8);
      } else if (currentMood === 'sad') {
        const sigh = (Math.sin(t * 1.6) + 1) / 2;
        bodyY = 4 + sigh * 5 - patJump * 0.35;
        bodyScaleY = 0.98 - sigh * 0.03;
        bodyScaleX = 1.01 + sigh * 0.02;

        headY = 4 + sigh * 5;
        headRot = -5 + Math.sin(t * 1.3) * 4;

        earLRot = catMode ? -14 - sigh * 6 : -4 - sigh * 6;
        earRRot = catMode ? 14 + sigh * 6 : 4 + sigh * 6;
        tailRot = -6 + Math.sin(t * 1.5) * 3;
      } else if (currentMood === 'sick') {
        const shiver = Math.sin(t * 28) * 2.4;
        const weakBreath = (Math.sin(t * 2.4) + 1) / 2;
        bodyX = shiver;
        bodyY = 5 + weakBreath * 3;
        bodyRot = Math.sin(t * 14) * 1.2;

        headY = 5 + weakBreath * 4;
        headRot = -4 + Math.sin(t * 18) * 2;

        earLRot = catMode ? -16 + Math.sin(t * 24) * 3 : -6 + Math.sin(t * 24) * 3;
        earRRot = catMode ? 16 - Math.sin(t * 24) * 3 : 6 - Math.sin(t * 24) * 3;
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
        const pivotX = catMode ? 96 : 92;
        const pivotY = catMode ? 84 : 92;
        leftEarRef.current.setAttribute(
          'transform',
          `rotate(${earLRot.toFixed(2)} ${pivotX} ${pivotY})`
        );
      }
      if (rightEarRef.current) {
        const pivotX = catMode ? 184 : 188;
        const pivotY = catMode ? 84 : 92;
        rightEarRef.current.setAttribute(
          'transform',
          `rotate(${earRRot.toFixed(2)} ${pivotX} ${pivotY})`
        );
      }

      if (tailRef.current) {
        const pivotX = catMode ? 190 : 198;
        const pivotY = catMode ? 206 : 196;
        tailRef.current.setAttribute(
          'transform',
          `rotate(${tailRot.toFixed(2)} ${pivotX} ${pivotY})`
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

      // Playful bouncing toy (Tennis ball for Dog / Yarn ball for Cat)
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
  }, [isPlaying, mood, isCat]);

  const handlePat = () => {
    patBoostUntilRef.current = performance.now() + 1400;
    setPatted(true);
    setTimeout(() => setPatted(false), 1800);
  };

  const speciesLabel = isCat ? 'Mèo' : 'Chó';
  const speechText = patted
    ? theme.patSpeech[species]
    : notePreview?.trim()
    ? notePreview.trim()
    : theme.speech[species];

  return (
    <div
      data-testid="animated-pet-stage"
      data-pet-type={species}
      data-avatar-mode={activeVisualMode}
      className={`relative rounded-3xl border ${theme.ring} bg-gradient-to-br ${theme.backdrop} p-5 sm:p-6 flex flex-col items-center justify-between gap-3.5 transition-all duration-500 overflow-hidden shadow-inner`}
    >
      {/* Top Status Pill, Pet Name & Play/Pause Control */}
      <div className="w-full flex items-center justify-between gap-2 z-10">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200 bg-white/85 dark:bg-slate-900/80 backdrop-blur-xs px-3 py-1 rounded-full border border-white/70 dark:border-slate-700/70 shadow-xs">
            Bé {petName} • {speciesLabel}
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
        <div
          data-testid="animated-pet-speech"
          className="px-4 py-2.5 rounded-2xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-700/80 shadow-md text-xs font-semibold text-slate-700 dark:text-slate-200 leading-relaxed transition-all"
        >
          “{speechText}”
        </div>
        <div className="w-3 h-3 bg-white dark:bg-slate-900 border-r border-b border-slate-200/80 dark:border-slate-700/80 rotate-45 mx-auto -mt-1.5" />
      </div>

      {/* 60FPS 2D ARTICULATED PET STAGE (DOG OR CAT) */}
      <button
        type="button"
        onClick={handlePat}
        title={`Nhấn để xoa đầu bé ${isCat ? 'mèo' : 'cún'}`}
        className="relative group focus:outline-none cursor-pointer select-none my-1"
        aria-label={`Hoạt họa ${isCat ? 'mèo' : 'cún'} 2D ${petName} đang ở trạng thái ${theme.badgeLabel}. Nhấn để tương tác.`}
      >
        <svg
          viewBox="0 0 280 265"
          className="w-60 h-56 sm:w-68 sm:h-64 drop-shadow-md overflow-visible"
          role="img"
          aria-hidden="true"
        >
          {/* Dynamic Floor Shadow (shrinks as pet jumps) */}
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
              ARTICULATED BODY RIG (PERSONALIZED AI/REAL PORTRAIT vs CAT/DOG 2D RIG)
             ===================================================== */}
          {customPortraitUrl ? (
            <g ref={bodyGroupRef} data-testid={`pet-custom-portrait-${activeVisualMode}`}>
              <defs>
                <clipPath id="pet-custom-portrait-clip">
                  <circle cx="140" cy="142" r="78" />
                </clipPath>
                <linearGradient id="pet-portrait-aura" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={activeVisualMode === 'ai_virtual' ? '#8b5cf6' : '#38bdf8'} />
                  <stop offset="100%" stopColor={activeVisualMode === 'ai_virtual' ? '#f97316' : '#f59e0b'} />
                </linearGradient>
              </defs>

              {/* Soft White Sticker Rim + Animated Mood Aura */}
              <circle
                cx="140"
                cy="142"
                r="86"
                fill="#ffffff"
                opacity="0.95"
              />
              <circle
                cx="140"
                cy="142"
                r="82"
                fill="none"
                stroke="url(#pet-portrait-aura)"
                strokeWidth="6"
              />

              {/* Personalized Real Photo or AI Virtual Pet Image */}
              <image
                href={customPortraitUrl}
                x="62"
                y="64"
                width="156"
                height="156"
                preserveAspectRatio="xMidYMid slice"
                clipPath="url(#pet-custom-portrait-clip)"
              />

              {/* Mode Pill Badge on Portrait Rim */}
              <g transform="translate(140, 224)">
                <rect
                  x="-54"
                  y="-12"
                  width="108"
                  height="22"
                  rx="11"
                  fill={activeVisualMode === 'ai_virtual' ? '#7c3aed' : '#0284c7'}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="800"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {activeVisualMode === 'ai_virtual'
                    ? `✨ AI ${String(aiStyle || 'chibi').toUpperCase()}`
                    : '📷 ẢNH THẬT'}
                </text>
              </g>

              {/* Mood Thermometer overlay when sick */}
              {mood === 'sick' && (
                <g transform="rotate(24 196 184)">
                  <rect x="180" y="178" width="38" height="9" rx="4.5" fill="#ffffff" stroke="#64748b" strokeWidth="1.8" />
                  <rect ref={thermoRef} x="183" y="180.5" width="16" height="4" rx="2" fill="#ef4444" />
                  <circle cx="214" cy="182.5" r="2.8" fill="#ef4444" />
                </g>
              )}
            </g>
          ) : isCat ? (
            <g ref={bodyGroupRef} data-testid="cat-svg-rig">
              {/* Graceful S-Curved Feline Tail */}
              <g ref={tailRef}>
                {isDown ? (
                  <path
                    d="M188 212 Q226 226 232 214 Q236 205 224 206"
                    fill="none"
                    stroke="#64748b"
                    strokeWidth="13"
                    strokeLinecap="round"
                  />
                ) : (
                  <g>
                    <path
                      d="M188 206 Q236 202 238 166 Q240 138 220 136"
                      fill="none"
                      stroke="#475569"
                      strokeWidth="17"
                      strokeLinecap="round"
                    />
                    <path
                      d="M188 206 Q236 202 238 166 Q240 138 220 136"
                      fill="none"
                      stroke="#94a3b8"
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                    <circle cx="220" cy="136" r="6" fill="#f8fafc" />
                  </g>
                )}
              </g>

              {/* Soft Round Cat Torso (British Shorthair / Silver-Cream Kitty) */}
              <ellipse
                cx="140"
                cy="196"
                rx="54"
                ry="44"
                fill="#cbd5e1"
                stroke="#475569"
                strokeWidth="2.8"
              />
              {/* Fluffy White Chest & Belly */}
              <ellipse cx="140" cy="201" rx="34" ry="33" fill="#f8fafc" />

              {/* Hind Haunches */}
              <ellipse
                cx="96"
                cy="226"
                rx="18"
                ry="12"
                fill="#94a3b8"
                stroke="#475569"
                strokeWidth="2.4"
              />
              <ellipse
                cx="184"
                cy="226"
                rx="18"
                ry="12"
                fill="#94a3b8"
                stroke="#475569"
                strokeWidth="2.4"
              />

              {/* Articulated Front Left Cat Paw (White Mitten) */}
              <g ref={leftPawRef}>
                <rect
                  x="108"
                  y="209"
                  width="22"
                  height="30"
                  rx="11"
                  fill="#ffffff"
                  stroke="#475569"
                  strokeWidth="2.4"
                />
                <line x1="115" y1="232" x2="115" y2="238" stroke="#64748b" strokeWidth="1.7" strokeLinecap="round" />
                <line x1="123" y1="232" x2="123" y2="238" stroke="#64748b" strokeWidth="1.7" strokeLinecap="round" />
              </g>

              {/* Articulated Front Right Cat Paw (White Mitten) */}
              <g ref={rightPawRef}>
                <rect
                  x="150"
                  y="209"
                  width="22"
                  height="30"
                  rx="11"
                  fill="#ffffff"
                  stroke="#475569"
                  strokeWidth="2.4"
                />
                <line x1="157" y1="232" x2="157" y2="238" stroke="#64748b" strokeWidth="1.7" strokeLinecap="round" />
                <line x1="165" y1="232" x2="165" y2="238" stroke="#64748b" strokeWidth="1.7" strokeLinecap="round" />
              </g>

              {/* Coral Collar & Golden Kitty Bell */}
              <path
                d="M100 160 Q140 175 180 160 Q183 170 178 174 Q140 188 102 174 Q97 170 100 160 Z"
                fill="#f43f5e"
                stroke="#881337"
                strokeWidth="2.2"
              />
              <circle cx="140" cy="180" r="8.5" fill="#fde047" stroke="#a16207" strokeWidth="2" />
              <line x1="135" y1="181" x2="145" y2="181" stroke="#a16207" strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="140" cy="183.5" r="2" fill="#a16207" />

              {/* =================================================
                  ARTICULATED CAT HEAD GROUP
                 ================================================= */}
              <g ref={headGroupRef}>
                {/* Pointy Triangular Left Cat Ear */}
                <g ref={leftEarRef}>
                  <path
                    d="M84 96 L74 42 Q82 36 92 44 L120 74 Z"
                    fill="#94a3b8"
                    stroke="#475569"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  <path d="M88 86 L82 54 L108 74 Z" fill="#fda4af" />
                </g>

                {/* Pointy Triangular Right Cat Ear */}
                <g ref={rightEarRef}>
                  <path
                    d="M196 96 L206 42 Q198 36 188 44 L160 74 Z"
                    fill="#94a3b8"
                    stroke="#475569"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  <path d="M192 86 L198 54 L172 74 Z" fill="#fda4af" />
                </g>

                {/* Round Chubby Kitty Head */}
                <ellipse
                  cx="140"
                  cy="118"
                  rx="64"
                  ry="52"
                  fill="#cbd5e1"
                  stroke="#475569"
                  strokeWidth="2.8"
                />

                {/* Cute Forehead Tabby Stripes (M-mark) */}
                <path
                  d="M140 67 L140 82 M127 70 L131 83 M153 70 L149 83"
                  stroke="#64748b"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />

                {/* Soft White Kitty Muzzle & Lower Cheeks */}
                <path
                  d="M96 128 Q104 164 140 166 Q176 164 184 128 Q166 118 140 124 Q114 118 96 128 Z"
                  fill="#f8fafc"
                />

                {/* Delicate Cat Whiskers (Left & Right) */}
                <g stroke="#475569" strokeWidth="2.2" strokeLinecap="round" opacity="0.85">
                  <line x1="60" y1="118" x2="94" y2="124" />
                  <line x1="56" y1="130" x2="92" y2="131" />
                  <line x1="62" y1="142" x2="95" y2="138" />
                  <line x1="220" y1="118" x2="186" y2="124" />
                  <line x1="224" y1="130" x2="188" y2="131" />
                  <line x1="218" y1="142" x2="185" y2="138" />
                </g>

                {/* Fever Cooling Patch (SICK) */}
                {mood === 'sick' && (
                  <g transform="rotate(-5 140 84)">
                    <rect
                      x="116"
                      y="76"
                      width="48"
                      height="17"
                      rx="6"
                      fill="#e0f2fe"
                      stroke="#38bdf8"
                      strokeWidth="2"
                    />
                    <line x1="126" y1="84.5" x2="154" y2="84.5" stroke="#7dd3fc" strokeWidth="2.5" strokeLinecap="round" />
                  </g>
                )}

                {/* Rosy Kitty Cheeks */}
                <ellipse
                  cx="96"
                  cy="128"
                  rx="10"
                  ry="5.5"
                  fill={mood === 'sick' ? '#fb7185' : '#fda4af'}
                  opacity={mood === 'sad' ? 0.25 : 0.72}
                />
                <ellipse
                  cx="184"
                  cy="128"
                  rx="10"
                  ry="5.5"
                  fill={mood === 'sick' ? '#fb7185' : '#fda4af'}
                  opacity={mood === 'sad' ? 0.25 : 0.72}
                />

                {/* CAT EYES BY MOOD */}
                {mood === 'happy' && (
                  <g stroke="#1e293b" strokeWidth="4" fill="none" strokeLinecap="round">
                    <path d="M103 114 Q114 99 125 114" />
                    <path d="M155 114 Q166 99 177 114" />
                  </g>
                )}

                {mood === 'playful' &&
                  (isBlinking ? (
                    <g stroke="#1e293b" strokeWidth="3.6" fill="none" strokeLinecap="round">
                      <path d="M104 112 L124 112" />
                      <path d="M156 112 L176 112" />
                    </g>
                  ) : (
                    <g>
                      {/* Big gleaming emerald-amber cat eyes */}
                      <circle cx="114" cy="111" r="11.5" fill="#10b981" stroke="#064e3b" strokeWidth="1.8" />
                      <circle cx="166" cy="111" r="11.5" fill="#10b981" stroke="#064e3b" strokeWidth="1.8" />
                      <ellipse cx="114" cy="111" rx="6.5" ry="9" fill="#0f172a" />
                      <ellipse cx="166" cy="111" rx="6.5" ry="9" fill="#0f172a" />
                      <circle cx="110" cy="106" r="3.6" fill="#ffffff" />
                      <circle cx="117" cy="114" r="1.8" fill="#ffffff" />
                      <circle cx="162" cy="106" r="3.6" fill="#ffffff" />
                      <circle cx="169" cy="114" r="1.8" fill="#ffffff" />
                    </g>
                  ))}

                {mood === 'sleepy' && (
                  <g stroke="#1e293b" strokeWidth="3.6" fill="none" strokeLinecap="round">
                    <path d="M103 112 Q114 122 125 112" />
                    <path d="M155 112 Q166 122 177 112" />
                  </g>
                )}

                {mood === 'sad' && (
                  <g>
                    <path d="M101 98 L121 92" stroke="#475569" strokeWidth="3" strokeLinecap="round" />
                    <path d="M179 98 L159 92" stroke="#475569" strokeWidth="3" strokeLinecap="round" />
                    {isBlinking ? (
                      <g stroke="#1e293b" strokeWidth="3.4" fill="none" strokeLinecap="round">
                        <path d="M105 114 Q114 118 123 114" />
                        <path d="M157 114 Q166 118 175 114" />
                      </g>
                    ) : (
                      <>
                        <circle cx="114" cy="113" r="10" fill="#1e293b" />
                        <circle cx="166" cy="113" r="10" fill="#1e293b" />
                        <circle cx="111" cy="110" r="3.5" fill="#ffffff" />
                        <circle cx="116" cy="116" r="2.2" fill="#bae6fd" />
                        <circle cx="163" cy="110" r="3.5" fill="#ffffff" />
                        <circle cx="168" cy="116" r="2.2" fill="#bae6fd" />
                      </>
                    )}
                    <path
                      ref={tearRef}
                      d="M122 120 Q118 128 122 132 Q126 128 122 120 Z"
                      fill="#38bdf8"
                    />
                  </g>
                )}

                {mood === 'sick' && (
                  <g>
                    <path d="M102 104 L124 110" stroke="#475569" strokeWidth="3.2" strokeLinecap="round" />
                    <path d="M178 104 L156 110" stroke="#475569" strokeWidth="3.2" strokeLinecap="round" />
                    <path d="M104 115 Q114 120 123 115" stroke="#1e293b" strokeWidth="3.5" fill="none" strokeLinecap="round" />
                    <path d="M157 115 Q166 120 176 115" stroke="#1e293b" strokeWidth="3.5" fill="none" strokeLinecap="round" />
                  </g>
                )}

                {/* Cute Pink Triangular Cat Nose */}
                <path
                  d="M133 125 Q140 123 147 125 L142 132 Q140 134 138 132 Z"
                  fill="#fb7185"
                  stroke="#be123c"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />

                {/* CAT MOUTH (:3) BY MOOD */}
                {isUpbeat && (
                  <g>
                    <path
                      d="M125 137 Q132.5 146 140 137 Q147.5 146 155 137"
                      fill="none"
                      stroke="#1e293b"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <g ref={tongueRef}>
                      <path
                        d="M135 141 Q140 153 145 141 Z"
                        fill="#fb7185"
                        stroke="#be123c"
                        strokeWidth="1.5"
                      />
                    </g>
                  </g>
                )}

                {mood === 'sleepy' && (
                  <ellipse cx="140" cy="143" rx="4.5" ry="3.6" fill="#fda4af" stroke="#1e293b" strokeWidth="2" />
                )}

                {mood === 'sad' && (
                  <path
                    d="M126 149 Q140 137 154 149"
                    fill="none"
                    stroke="#1e293b"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                )}

                {mood === 'sick' && (
                  <g>
                    <path
                      d="M126 146 Q133 141 140 146 Q147 151 154 145"
                      fill="none"
                      stroke="#1e293b"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                    <g transform="rotate(24 158 145)">
                      <rect x="148" y="141" width="32" height="7" rx="3.5" fill="#ffffff" stroke="#64748b" strokeWidth="1.6" />
                      <rect ref={thermoRef} x="150" y="143" width="14" height="3" rx="1.5" fill="#ef4444" />
                      <circle cx="177" cy="144.5" r="2.2" fill="#ef4444" />
                    </g>
                  </g>
                )}
              </g>
            </g>
          ) : (
            <g ref={bodyGroupRef} data-testid="dog-svg-rig">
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
                  ARTICULATED DOG HEAD GROUP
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

                {/* DOG EYES BY MOOD */}
                {mood === 'happy' && (
                  <g stroke="#1e293b" strokeWidth="4" fill="none" strokeLinecap="round">
                    <path d="M104 112 Q115 97 126 112" />
                    <path d="M154 112 Q165 97 176 112" />
                  </g>
                )}

                {mood === 'playful' &&
                  (isBlinking ? (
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
                  ))}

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
          )}

          {/* Foreground Bouncing Toy (Playful mood: Yarn Ball for Cat / Tennis Ball for Dog) */}
          {mood === 'playful' && (
            <g ref={ballRef}>
              {isCat ? (
                <g data-testid="cat-yarn-ball">
                  <circle cx="238" cy="224" r="14" fill="#f472b6" stroke="#be185d" strokeWidth="2.2" />
                  <path d="M226 219 Q238 212 250 220" fill="none" stroke="#fce7f3" strokeWidth="2" strokeLinecap="round" />
                  <path d="M225 226 Q238 221 251 227" fill="none" stroke="#fbcfe8" strokeWidth="2" strokeLinecap="round" />
                  <path d="M229 234 Q239 229 248 233" fill="none" stroke="#fce7f3" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M249 232 Q259 239 266 233" fill="none" stroke="#db2777" strokeWidth="2.2" strokeLinecap="round" />
                </g>
              ) : (
                <g data-testid="dog-tennis-ball">
                  <circle cx="238" cy="224" r="14" fill="#a3e635" stroke="#4d7c0f" strokeWidth="2.2" />
                  <path d="M227 216 Q238 224 227 232" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
                  <path d="M249 216 Q238 224 249 232" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
                </g>
              )}
            </g>
          )}
        </svg>

        <span className="block text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1 group-hover:text-orange-500 transition-colors">
          Nhấn vào bé {petName} để {isCat ? 'vuốt ve / xoa cằm' : 'xoa đầu'} tương tác
        </span>
      </button>

      {/* Personalized Camera / AI Virtual Pet Studio Bar */}
      {onOpenAvatarStudio && (
        <div className="w-full pt-2.5 border-t border-white/60 dark:border-slate-700/60 flex flex-col gap-2 z-10">
          {(realPhoto || aiAvatarUrl) && onQuickSwitchMode && (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {aiAvatarUrl && (
                <button
                  type="button"
                  data-testid="stage-switch-ai"
                  onClick={() => onQuickSwitchMode('ai_virtual')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                    activeVisualMode === 'ai_virtual'
                      ? 'bg-violet-600 text-white shadow-xs'
                      : 'bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700'
                  }`}
                >
                  <Sparkles className="w-3 h-3" /> Thú cưng ảo AI
                </button>
              )}
              {realPhoto && (
                <button
                  type="button"
                  data-testid="stage-switch-real"
                  onClick={() => onQuickSwitchMode('real_photo')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                    activeVisualMode === 'real_photo'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700'
                  }`}
                >
                  <Camera className="w-3 h-3" /> Ảnh thật
                </button>
              )}
              <button
                type="button"
                data-testid="stage-switch-default"
                onClick={() => onQuickSwitchMode('default_2d')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                  activeVisualMode === 'default_2d'
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700'
                }`}
              >
                <PawPrint className="w-3 h-3" /> Hoạt họa 2D
              </button>
            </div>
          )}

          <button
            type="button"
            data-testid="open-pet-avatar-studio-btn"
            onClick={onOpenAvatarStudio}
            className="w-full py-2 px-3.5 rounded-2xl bg-white/90 dark:bg-slate-900/85 hover:bg-orange-500 hover:text-white dark:hover:bg-orange-500 text-slate-800 dark:text-slate-100 border border-orange-200/90 dark:border-slate-700 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {realPhoto || aiAvatarUrl
                ? 'Đổi ảnh thật / Tạo lại thú cưng ảo AI'
                : 'Chụp ảnh thật & Tạo thú cưng ảo AI cho bé'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};

export default AnimatedPetCharacter;
