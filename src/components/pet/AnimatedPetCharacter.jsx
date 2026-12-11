import React, { useState } from 'react';

const MOOD_THEMES = {
  happy: {
    backdrop: 'from-amber-100 via-orange-50 to-rose-50 dark:from-amber-950/50 dark:via-orange-950/40 dark:to-slate-900',
    ring: 'border-amber-300/80 dark:border-amber-500/40',
    speech: 'Gâu gâu! Hôm nay mình siêu vui và khỏe luôn nè!',
    patSpeech: 'Hihi! Thích được sen xoa đầu quá đi!',
    badge: 'bg-emerald-500 text-white',
    badgeLabel: 'Vui vẻ & Khỏe mạnh',
    animClass: 'pet-anim-happy',
    tailClass: 'pet-tail-fast',
  },
  playful: {
    backdrop: 'from-sky-100 via-amber-50 to-orange-50 dark:from-sky-950/50 dark:via-slate-900 dark:to-orange-950/40',
    ring: 'border-sky-300/80 dark:border-sky-500/40',
    speech: 'Đi dạo công viên thôi sen ơi! Mình tràn đầy năng lượng!',
    patSpeech: 'Woa! Chơi ném bóng với mình đi sen!',
    badge: 'bg-sky-500 text-white',
    badgeLabel: 'Năng động & Hào hứng',
    animClass: 'pet-anim-playful',
    tailClass: 'pet-tail-fast',
  },
  sleepy: {
    backdrop: 'from-indigo-100 via-violet-50 to-slate-100 dark:from-indigo-950/60 dark:via-slate-900 dark:to-violet-950/40',
    ring: 'border-indigo-300/80 dark:border-indigo-500/40',
    speech: 'Khò khò... Mình hơi buồn ngủ, cho mình chợp mắt xíu nhé...',
    patSpeech: 'Ưm... ấm quá, ngủ ngon nha sen...',
    badge: 'bg-indigo-500 text-white',
    badgeLabel: 'Buồn ngủ & Nghỉ ngơi',
    animClass: 'pet-anim-sleepy',
    tailClass: 'pet-tail-slow',
  },
  sad: {
    backdrop: 'from-slate-200 via-sky-100/70 to-slate-100 dark:from-slate-800/90 dark:via-slate-900 dark:to-sky-950/40',
    ring: 'border-slate-300 dark:border-slate-600',
    speech: 'Huhu... Hôm nay mình hơi buồn và chưa ổn lắm sen ơi...',
    patSpeech: 'Cảm ơn sen đã ở bên cạnh vỗ về mình nhé...',
    badge: 'bg-amber-600 text-white',
    badgeLabel: 'Chưa ổn • Hơi buồn',
    animClass: 'pet-anim-sad',
    tailClass: '',
  },
  sick: {
    backdrop: 'from-rose-100 via-orange-50 to-slate-100 dark:from-rose-950/55 dark:via-slate-900 dark:to-slate-900',
    ring: 'border-rose-300 dark:border-rose-500/50',
    speech: 'Mình thấy mệt trong người quá... Sen theo dõi hoặc đưa mình đi khám nhé!',
    patSpeech: 'Sen nhớ ghi chú triệu chứng để bác sĩ xem giúp mình nha...',
    badge: 'bg-rose-600 text-white',
    badgeLabel: 'Cần theo dõi / Khám thú y',
    animClass: 'pet-anim-sick',
    tailClass: '',
  },
};

export const AnimatedPetCharacter = ({
  mood = 'happy',
  petName = 'Lucky',
  notePreview = '',
}) => {
  const [patted, setPatted] = useState(false);
  const theme = MOOD_THEMES[mood] || MOOD_THEMES.happy;
  const isUpbeat = mood === 'happy' || mood === 'playful';
  const isDown = mood === 'sad' || mood === 'sick';

  const handlePat = () => {
    setPatted(true);
    setTimeout(() => setPatted(false), 1800);
  };

  return (
    <div
      className={`relative rounded-3xl border ${theme.ring} bg-gradient-to-br ${theme.backdrop} p-6 sm:p-7 flex flex-col items-center justify-between gap-4 transition-all duration-500 overflow-hidden shadow-inner`}
    >
      {/* Top Status Pill & Pet Name */}
      <div className="w-full flex items-center justify-between gap-2 z-10">
        <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200 bg-white/80 dark:bg-slate-900/75 backdrop-blur-xs px-3 py-1 rounded-full border border-white/70 dark:border-slate-700/70 shadow-xs">
          Bé {petName}
        </span>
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

      {/* 2D Animated Puppy Stage */}
      <button
        type="button"
        onClick={handlePat}
        title="Nhấn để xoa đầu bé cún"
        className="relative group focus:outline-none cursor-pointer select-none my-1"
        aria-label={`Hoạt họa cún 2D ${petName} đang ở trạng thái ${theme.badgeLabel}. Nhấn để tương tác.`}
      >
        <svg
          viewBox="0 0 280 265"
          className="w-56 h-52 sm:w-64 sm:h-60 drop-shadow-md overflow-visible"
          role="img"
          aria-hidden="true"
        >
          {/* Ambient Floor Shadow */}
          <ellipse
            cx="140"
            cy="242"
            rx={isDown ? 64 : 70}
            ry="12"
            fill="rgba(15, 23, 42, 0.14)"
          />

          {/* Weather / Mood Background Particles */}
          {mood === 'happy' && (
            <g>
              {/* Floating Hearts */}
              <path
                className="pet-particle-1"
                d="M54 78 c-4-6-13-4-13 3 0 6 13 13 13 13 s13-7 13-13 c0-7-9-9-13-3z"
                fill="#fb7185"
              />
              <path
                className="pet-particle-2"
                d="M232 68 c-3-5-10-3-10 2.5 0 5 10 10.5 10 10.5 s10-5.5 10-10.5 c0-5.5-7-7.5-10-2.5z"
                fill="#f43f5e"
              />
              <path
                className="pet-particle-3"
                d="M214 38 l3 7 7 3 -7 3 -3 7 -3-7 -7-3 7-3z"
                fill="#fbbf24"
              />
            </g>
          )}

          {mood === 'playful' && (
            <g>
              {/* Sparkle Stars & Playful Energy Lines */}
              <path
                className="pet-particle-1"
                d="M48 64 l4 9 9 4 -9 4 -4 9 -4-9 -9-4 9-4z"
                fill="#f59e0b"
              />
              <path
                className="pet-particle-2"
                d="M232 54 l4 9 9 4 -9 4 -4 9 -4-9 -9-4 9-4z"
                fill="#38bdf8"
              />
              <circle className="pet-particle-3" cx="62" cy="40" r="5" fill="#fb7185" />
              <circle className="pet-particle-2" cx="215" cy="96" r="4" fill="#fbbf24" />
            </g>
          )}

          {mood === 'sleepy' && (
            <g fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="900" fill="#6366f1">
              <text x="196" y="72" fontSize="16" className="pet-zzz-1">Z</text>
              <text x="212" y="54" fontSize="20" className="pet-zzz-2">Z</text>
              <text x="228" y="36" fontSize="24" className="pet-zzz-3">z</text>
            </g>
          )}

          {mood === 'sad' && (
            <g>
              {/* Soft Sad Cloud above puppy */}
              <g opacity="0.88">
                <circle cx="205" cy="42" r="15" fill="#94a3b8" />
                <circle cx="222" cy="38" r="18" fill="#cbd5e1" />
                <circle cx="238" cy="44" r="13" fill="#94a3b8" />
                <rect x="204" y="42" width="35" height="15" rx="7" fill="#94a3b8" />
              </g>
              {/* Gentle Rain Drops */}
              <path
                className="pet-tear-anim"
                d="M214 62 q-3 6 0 9 q3-3 0-9z"
                fill="#38bdf8"
              />
              <path
                className="pet-tear-anim"
                style={{ animationDelay: '0.7s' }}
                d="M230 64 q-3 6 0 9 q3-3 0-9z"
                fill="#60a5fa"
              />
            </g>
          )}

          {mood === 'sick' && (
            <g>
              {/* Medical Care Alert Icon */}
              <g className="pet-particle-1">
                <circle cx="228" cy="52" r="16" fill="#ffe4e6" stroke="#f43f5e" strokeWidth="2" />
                <rect x="224" y="43" width="8" height="18" rx="2" fill="#e11d48" />
                <rect x="219" y="48" width="18" height="8" rx="2" fill="#e11d48" />
              </g>
            </g>
          )}

          {/* Extra Heart Pop when User Pats the Puppy */}
          {patted && (
            <path
              className="animate-scale-up"
              d="M140 28 c-6-9-19-6-19 4.5 0 9 19 19.5 19 19.5 s19-10.5 19-19.5 c0-10.5-13-13.5-19-4.5z"
              fill="#f43f5e"
            />
          )}

          {/* MAIN ANIMATED PUPPY BODY GROUP */}
          <g className={theme.animClass}>
            {/* Tail */}
            <g className={theme.tailClass}>
              <path
                d={
                  isDown
                    ? 'M198 198 Q224 214 222 228 Q212 224 196 210 Z'
                    : 'M196 196 Q234 176 232 146 Q218 148 206 168 Q200 180 192 190 Z'
                }
                fill="#d97706"
                stroke="#92400e"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {/* Cream tail tip */}
              {!isDown && (
                <circle cx="226" cy="152" r="7" fill="#fef3c7" />
              )}
            </g>

            {/* Torso / Body */}
            <ellipse
              cx="140"
              cy="192"
              rx="58"
              ry="48"
              fill="#f59e0b"
              stroke="#92400e"
              strokeWidth="2.8"
            />
            {/* Soft Cream Belly / Chest */}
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

            {/* Front Paws */}
            <g>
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
              {/* Paw toe lines */}
              <line x1="112" y1="230" x2="112" y2="237" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="120" y1="230" x2="120" y2="237" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="160" y1="230" x2="160" y2="237" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="168" y1="230" x2="168" y2="237" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" />
            </g>

            {/* Signature Petosory Collar & Golden Tag */}
            <path
              d="M98 158 Q140 174 182 158 Q185 168 180 172 Q140 187 100 172 Q95 168 98 158 Z"
              fill="#ea580c"
              stroke="#7c2d12"
              strokeWidth="2.2"
            />
            <circle
              cx="140"
              cy="178"
              r="9"
              fill="#fde047"
              stroke="#a16207"
              strokeWidth="2"
            />
            <circle cx="140" cy="178" r="3" fill="#ca8a04" />

            {/* Left Ear (Perky when happy/playful, drooped when sad/sick/sleepy) */}
            <g className={isUpbeat ? 'pet-ear-left-wiggle' : ''}>
              {isUpbeat ? (
                <g>
                  <path
                    d="M88 94 Q68 38 108 54 Q118 68 112 92 Z"
                    fill="#d97706"
                    stroke="#92400e"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M91 84 Q80 54 103 63 Q108 72 104 86 Z"
                    fill="#fda4af"
                  />
                </g>
              ) : (
                <g>
                  <path
                    d="M88 96 Q52 108 58 148 Q72 154 88 128 Z"
                    fill="#d97706"
                    stroke="#92400e"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M82 106 Q64 114 67 136 Q75 138 82 122 Z"
                    fill="#fda4af"
                    opacity="0.7"
                  />
                </g>
              )}
            </g>

            {/* Right Ear */}
            <g className={isUpbeat ? 'pet-ear-right-wiggle' : ''}>
              {isUpbeat ? (
                <g>
                  <path
                    d="M192 94 Q212 38 172 54 Q162 68 168 92 Z"
                    fill="#d97706"
                    stroke="#92400e"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M189 84 Q200 54 177 63 Q172 72 176 86 Z"
                    fill="#fda4af"
                  />
                </g>
              ) : (
                <g>
                  <path
                    d="M192 96 Q228 108 222 148 Q208 154 192 128 Z"
                    fill="#d97706"
                    stroke="#92400e"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M198 106 Q216 114 213 136 Q205 138 198 122 Z"
                    fill="#fda4af"
                    opacity="0.7"
                  />
                </g>
              )}
            </g>

            {/* Head */}
            <ellipse
              cx="140"
              cy="115"
              rx="62"
              ry="54"
              fill="#fbbf24"
              stroke="#92400e"
              strokeWidth="2.8"
            />

            {/* Cute Forehead Fur Tuft */}
            <path
              d="M128 63 Q140 50 148 62 Q156 54 154 66"
              fill="#fbbf24"
              stroke="#92400e"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Cream Muzzle & Lower Face Patch */}
            <path
              d="M90 124 Q95 162 140 165 Q185 162 190 124 Q174 114 140 120 Q106 114 90 124 Z"
              fill="#fffbeb"
            />
            {/* Cute Eyebrow Cream Dots */}
            <ellipse cx="114" cy="92" rx="7" ry="4" fill="#fef3c7" />
            <ellipse cx="166" cy="92" rx="7" ry="4" fill="#fef3c7" />

            {/* Fever Cooling Patch when SICK */}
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

            {/* Rosy Cheeks */}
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

            {/* EYES BY MOOD */}
            {mood === 'happy' && (
              <g stroke="#1e293b" strokeWidth="4" fill="none" strokeLinecap="round">
                {/* Joyful smiling arc eyes ^ ^ */}
                <path d="M104 112 Q115 98 126 112" />
                <path d="M154 112 Q165 98 176 112" />
              </g>
            )}

            {mood === 'playful' && (
              <g>
                {/* Wide sparkling starry eyes */}
                <circle cx="115" cy="109" r="10" fill="#1e293b" />
                <circle cx="165" cy="109" r="10" fill="#1e293b" />
                <circle cx="111" cy="105" r="3.8" fill="#ffffff" />
                <circle cx="118" cy="112" r="1.8" fill="#ffffff" />
                <circle cx="161" cy="105" r="3.8" fill="#ffffff" />
                <circle cx="168" cy="112" r="1.8" fill="#ffffff" />
              </g>
            )}

            {mood === 'sleepy' && (
              <g stroke="#1e293b" strokeWidth="3.6" fill="none" strokeLinecap="round">
                {/* Peaceful closed sleeping eyes u u */}
                <path d="M104 109 Q115 119 126 109" />
                <path d="M154 109 Q165 119 176 109" />
              </g>
            )}

            {mood === 'sad' && (
              <g>
                {/* Worried angled sad eyebrows */}
                <path d="M102 96 L122 90" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M178 96 L158 90" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
                {/* Big glossy sad puppy eyes */}
                <circle cx="115" cy="111" r="9.5" fill="#1e293b" />
                <circle cx="165" cy="111" r="9.5" fill="#1e293b" />
                <circle cx="112" cy="108" r="3.5" fill="#ffffff" />
                <circle cx="117" cy="114" r="2.2" fill="#bae6fd" />
                <circle cx="162" cy="108" r="3.5" fill="#ffffff" />
                <circle cx="167" cy="114" r="2.2" fill="#bae6fd" />
                {/* Falling animated teardrop */}
                <path
                  className="pet-tear-anim"
                  d="M123 118 Q119 125 123 128 Q127 125 123 118 Z"
                  fill="#38bdf8"
                />
              </g>
            )}

            {mood === 'sick' && (
              <g>
                {/* Tired half-closed sick eyes */}
                <path d="M103 102 L125 108" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M177 102 L155 108" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M105 113 Q115 118 124 113" stroke="#1e293b" strokeWidth="3.5" fill="none" strokeLinecap="round" />
                <path d="M156 113 Q165 118 175 113" stroke="#1e293b" strokeWidth="3.5" fill="none" strokeLinecap="round" />
              </g>
            )}

            {/* Cute Puppy Nose */}
            <ellipse cx="140" cy="126" rx="10" ry="7.5" fill="#1e293b" />
            <ellipse cx="137" cy="124" rx="3" ry="1.8" fill="#ffffff" opacity="0.55" />

            {/* MOUTH & TONGUE BY MOOD */}
            {isUpbeat && (
              <g>
                {/* Happy Open Smile */}
                <path
                  d="M122 136 Q131 146 140 137 Q149 146 158 136"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Cute Animated Pink Tongue */}
                <g className="pet-tongue-anim">
                  <path
                    d="M132 141 Q140 162 148 141 Z"
                    fill="#fb7185"
                    stroke="#be123c"
                    strokeWidth="1.8"
                  />
                  <line x1="140" y1="142" x2="140" y2="152" stroke="#e11d48" strokeWidth="1.5" strokeLinecap="round" />
                </g>
              </g>
            )}

            {mood === 'sleepy' && (
              <g>
                {/* Cozy small O yawn / relaxed mouth */}
                <ellipse cx="140" cy="142" rx="5" ry="4" fill="#fb7185" stroke="#1e293b" strokeWidth="2.2" />
              </g>
            )}

            {mood === 'sad' && (
              <g>
                {/* Sad downturned frown */}
                <path
                  d="M124 147 Q140 136 156 147"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
              </g>
            )}

            {mood === 'sick' && (
              <g>
                {/* Wavy uncomfortable mouth + thermometer */}
                <path
                  d="M125 145 Q132 140 140 145 Q148 150 155 144"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                {/* Cute Thermometer */}
                <g transform="rotate(24 158 144)">
                  <rect x="148" y="140" width="32" height="7" rx="3.5" fill="#ffffff" stroke="#64748b" strokeWidth="1.6" />
                  <rect x="150" y="142" width="14" height="3" rx="1.5" fill="#ef4444" />
                  <circle cx="177" cy="143.5" r="2.2" fill="#ef4444" />
                </g>
              </g>
            )}
          </g>
        </svg>

        <span className="block text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1 group-hover:text-orange-500 transition-colors">
          Nhấn vào bé {petName} để tương tác
        </span>
      </button>
    </div>
  );
};

export default AnimatedPetCharacter;
