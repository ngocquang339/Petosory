/**
 * Synthesized Web Audio API celebration & coin reward sound effects.
 * Zero external audio files required — plays instantly on user click with full browser compatibility.
 */

let sharedAudioCtx = null;

const getAudioContext = () => {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
};

const playTone = (ctx, { freq, start, duration, type = 'triangle', gain = 0.16, slideTo = null }) => {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
  }

  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.linearRampToValueAtTime(gain, start + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(amp);
  amp.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.02);
};

// Soft party-popper / firework burst noise
const playConfettiPop = (ctx, start, volume = 0.14) => {
  const bufferSize = Math.floor(ctx.sampleRate * 0.12);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1400, start);
  filter.Q.setValueAtTime(0.8, start);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  noise.start(start);
};

/**
 * Cheerful coin chime + pop for regular daily Pet Xu check-in
 */
export const playCoinRewardSound = () => {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  playConfettiPop(ctx, now, 0.09);

  // Bright ascending coin sparkle (B5 -> E6 -> G#6)
  playTone(ctx, { freq: 987.77, start: now + 0.02, duration: 0.14, type: 'sine', gain: 0.16 });
  playTone(ctx, { freq: 1318.51, start: now + 0.11, duration: 0.24, type: 'sine', gain: 0.18 });
  playTone(ctx, { freq: 1975.53, start: now + 0.12, duration: 0.28, type: 'triangle', gain: 0.08 });
  playTone(ctx, { freq: 1567.98, start: now + 0.22, duration: 0.34, type: 'sine', gain: 0.13 });
};

/**
 * Festive firework pop + joyful celebratory fanfare chord for Voucher & Day 7 Grand Prize milestones
 */
export const playCelebrationFanfareSound = (isGrand = false) => {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  // Double firework/confetti pop
  playConfettiPop(ctx, now, 0.16);
  playConfettiPop(ctx, now + 0.14, 0.12);
  if (isGrand) {
    playConfettiPop(ctx, now + 0.34, 0.14);
  }

  // Celebratory rising arpeggio (C5 - E5 - G5 - C6 - E6 - G6)
  const notes = isGrand
    ? [
        { freq: 523.25, t: 0.03, d: 0.18, g: 0.15 },
        { freq: 659.25, t: 0.11, d: 0.18, g: 0.15 },
        { freq: 783.99, t: 0.19, d: 0.18, g: 0.16 },
        { freq: 1046.5, t: 0.28, d: 0.32, g: 0.18 },
        { freq: 1318.51, t: 0.38, d: 0.42, g: 0.16 },
        { freq: 1567.98, t: 0.48, d: 0.58, g: 0.17 },
      ]
    : [
        { freq: 523.25, t: 0.03, d: 0.16, g: 0.14 },
        { freq: 659.25, t: 0.11, d: 0.16, g: 0.15 },
        { freq: 783.99, t: 0.19, d: 0.2, g: 0.16 },
        { freq: 1046.5, t: 0.28, d: 0.48, g: 0.18 },
      ];

  notes.forEach((n) => {
    playTone(ctx, { freq: n.freq, start: now + n.t, duration: n.d, type: 'triangle', gain: n.g });
    playTone(ctx, { freq: n.freq * 2, start: now + n.t, duration: n.d * 0.8, type: 'sine', gain: n.g * 0.3 });
  });

  // Warm sparkling finale chord
  const chordStart = now + (isGrand ? 0.52 : 0.32);
  [523.25, 659.25, 783.99, 1046.5].forEach((freq) => {
    playTone(ctx, { freq, start: chordStart, duration: 0.65, type: 'sine', gain: 0.07 });
  });
};

/**
 * Dramatic rising fire-whoosh + glowing power-up fanfare synced to the center-screen flame color morph
 */
export const playFlameEvolutionSound = () => {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // 1. Rising flame charge-up whoosh (0s -> 0.72s)
  const whooshLen = Math.floor(ctx.sampleRate * 0.75);
  const whooshBuf = ctx.createBuffer(1, whooshLen, ctx.sampleRate);
  const data = whooshBuf.getChannelData(0);
  for (let i = 0; i < whooshLen; i++) {
    const p = i / whooshLen;
    data[i] = (Math.random() * 2 - 1) * Math.sin(p * Math.PI) * 0.9;
  }

  const whoosh = ctx.createBufferSource();
  whoosh.buffer = whooshBuf;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(280, now);
  filter.frequency.exponentialRampToValueAtTime(2200, now + 0.68);
  filter.Q.setValueAtTime(1.4, now);

  const whooshGain = ctx.createGain();
  whooshGain.gain.setValueAtTime(0.02, now);
  whooshGain.gain.linearRampToValueAtTime(0.18, now + 0.62);
  whooshGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

  whoosh.connect(filter);
  filter.connect(whooshGain);
  whooshGain.connect(ctx.destination);
  whoosh.start(now);

  // Subtle rising shimmer pitch during charge-up
  playTone(ctx, { freq: 330, slideTo: 660, start: now + 0.05, duration: 0.6, type: 'sine', gain: 0.08 });

  // 2. Ignition burst + triumphant sparkling fanfare right as the color transforms (0.68s+)
  const burstAt = now + 0.68;
  playConfettiPop(ctx, burstAt, 0.2);
  playConfettiPop(ctx, burstAt + 0.14, 0.14);

  const fanfare = [
    { freq: 523.25, t: 0.0, d: 0.22, g: 0.16 },
    { freq: 659.25, t: 0.09, d: 0.22, g: 0.16 },
    { freq: 783.99, t: 0.18, d: 0.24, g: 0.17 },
    { freq: 1046.5, t: 0.28, d: 0.45, g: 0.2 },
    { freq: 1318.51, t: 0.38, d: 0.55, g: 0.17 },
    { freq: 1567.98, t: 0.48, d: 0.72, g: 0.18 },
  ];

  fanfare.forEach((n) => {
    playTone(ctx, { freq: n.freq, start: burstAt + n.t, duration: n.d, type: 'triangle', gain: n.g });
    playTone(ctx, { freq: n.freq * 2, start: burstAt + n.t, duration: n.d * 0.85, type: 'sine', gain: n.g * 0.28 });
  });

  // Grand shimmering chord sustain
  [523.25, 659.25, 783.99, 1046.5].forEach((freq) => {
    playTone(ctx, { freq, start: burstAt + 0.52, duration: 0.85, type: 'sine', gain: 0.075 });
  });
};
