// AI Virtual Pet Avatar Generator & Real Photo Processor
// - Uses Google Gemini Image-to-Image API (via /api/pet-avatar/generate) when GEMINI_API_KEY is configured in .env.
// - When no API key is set yet, extracts the pet's real multi-zone fur palette (primary coat, ear shade, muzzle/chest tint)
//   from the uploaded photo and illustrates a genuine virtual cartoon pet in 4 completely distinct art styles
//   (Chibi 2D, 3D Pixar, Anime Pastel, Watercolor) — NEVER just pasting the raw photo into a frame.

export const AI_PET_STYLES = [
  {
    id: 'chibi',
    label: 'Chibi 2D dễ thương',
    desc: 'Đầu tròn chibi, viền nét đậm, mắt long lanh kiểu sticker',
    badge: 'Chibi 2D',
    ringFrom: '#fb923c',
    ringTo: '#f472b6',
  },
  {
    id: 'pixar',
    label: 'Hoạt hình 3D Pixar',
    desc: 'Khối 3D mềm mịn, ánh sáng studio ấm áp, không viền đen',
    badge: '3D Pixar',
    ringFrom: '#38bdf8',
    ringTo: '#818cf8',
  },
  {
    id: 'anime',
    label: 'Anime Pastel',
    desc: 'Đổ bóng cel-shading, mắt ngọc lấp lánh, nền hoa anh đào',
    badge: 'Anime',
    ringFrom: '#c084fc',
    ringTo: '#fb7185',
  },
  {
    id: 'watercolor',
    label: 'Màu nước nghệ thuật',
    desc: 'Loang màu nước mềm mại, nét bút mực nâu kiểu sách tranh',
    badge: 'Màu nước',
    ringFrom: '#34d399',
    ringTo: '#60a5fa',
  },
];

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_RAW_BYTES = 8 * 1024 * 1024;

export const compressPetPhotoFile = (file, maxDim = 768) =>
  new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Chưa chọn tệp ảnh thú cưng.'));
    const mime = String(file.type || '').toLowerCase();
    if (!ALLOWED_MIMES.has(mime)) {
      return reject(new Error('Vui lòng chọn ảnh định dạng JPG, PNG hoặc WEBP.'));
    }
    if (file.size <= 0 || file.size > MAX_RAW_BYTES) {
      return reject(new Error('Dung lượng ảnh tối đa 8MB.'));
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh từ thiết bị.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sx = Math.max(0, Math.floor((img.width - side) / 2));
        const sy = Math.max(0, Math.floor((img.height - side) / 2));
        const outSize = Math.min(maxDim, side);

        const canvas = document.createElement('canvas');
        canvas.width = outSize;
        canvas.height = outSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(dataUrl);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, outSize, outSize);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });

// ===================== COLOR HELPERS & REAL FUR PALETTE EXTRACTION =====================

const clamp = (v, lo = 0, hi = 255) => Math.max(lo, Math.min(hi, Math.round(v)));
const rgbToHex = (r, g, b) =>
  `#${[r, g, b].map((v) => clamp(v).toString(16).padStart(2, '0')).join('')}`;

const mixRgb = (a, b, t) => [
  clamp(a[0] + (b[0] - a[0]) * t),
  clamp(a[1] + (b[1] - a[1]) * t),
  clamp(a[2] + (b[2] - a[2]) * t),
];

function buildPaletteFromRgb(mainRgb, darkRgb, lightRgb) {
  const furPrimary = rgbToHex(...mainRgb);
  const furHighlight = rgbToHex(...mixRgb(mainRgb, [255, 252, 245], 0.34));
  const furShadow = rgbToHex(...mixRgb(mainRgb, darkRgb, 0.55));
  const earColor = rgbToHex(...mixRgb(darkRgb, [55, 32, 18], 0.22));
  const bellyColor = rgbToHex(...lightRgb);
  const outlineColor = rgbToHex(...mixRgb(darkRgb, [30, 20, 18], 0.65));
  return {
    furPrimary,
    furHighlight,
    furShadow,
    earColor,
    bellyColor,
    outlineColor,
    swatches: [furPrimary, earColor, bellyColor],
  };
}

// ===================== 4 DISTINCT ART-STYLE CARTOON PET ILLUSTRATORS =====================

function drawStarSparkle(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + r * 0.22, cy - r * 0.22, cx + r, cy);
  ctx.quadraticCurveTo(cx + r * 0.22, cy + r * 0.22, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.22, cy + r * 0.22, cx - r, cy);
  ctx.quadraticCurveTo(cx - r * 0.22, cy - r * 0.22, cx, cy - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBackdropByStyle(ctx, size, styleId) {
  if (styleId === 'pixar') {
    // Warm cinematic Pixar studio gradient + soft bokeh lights
    const g = ctx.createRadialGradient(size * 0.35, size * 0.25, 20, size * 0.5, size * 0.5, size * 0.72);
    g.addColorStop(0, '#fef9c3');
    g.addColorStop(0.45, '#bae6fd');
    g.addColorStop(1, '#6366f1');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    const bokeh = [
      [84, 96, 48, 'rgba(255,255,255,0.28)'],
      [428, 118, 56, 'rgba(254,240,138,0.28)'],
      [410, 412, 62, 'rgba(196,181,253,0.3)'],
      [96, 398, 42, 'rgba(186,230,253,0.28)'],
    ];
    for (const [x, y, r, col] of bokeh) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (styleId === 'anime') {
    // Dreamy pastel twilight sky + sakura petals + twinkling stars
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, '#f5d0fe');
    g.addColorStop(0.5, '#fbcfe8');
    g.addColorStop(1, '#c7d2fe');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    // Radiant anime speed-glow behind head
    const halo = ctx.createRadialGradient(size / 2, size * 0.48, 30, size / 2, size * 0.48, 220);
    halo.addColorStop(0, 'rgba(255,255,255,0.85)');
    halo.addColorStop(0.7, 'rgba(255,255,255,0.2)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, size, size);

    // Sakura petals
    const petals = [
      [78, 108, 0.4],
      [430, 92, -0.5],
      [444, 340, 0.8],
      [66, 355, -0.7],
      [130, 62, 0.2],
    ];
    for (const [px, py, rot] of petals) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.fillStyle = '#f472b6';
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawStarSparkle(ctx, 416, 158, 18, '#ffffff');
    drawStarSparkle(ctx, 92, 186, 14, '#fef08a');
  } else if (styleId === 'watercolor') {
    // Warm cream watercolor paper + soft organic washes
    ctx.fillStyle = '#fdf8ef';
    ctx.fillRect(0, 0, size, size);

    const washes = [
      [150, 150, 175, 'rgba(167, 243, 208, 0.42)'],
      [365, 165, 165, 'rgba(191, 219, 254, 0.45)'],
      [255, 360, 185, 'rgba(254, 215, 170, 0.42)'],
      [135, 345, 120, 'rgba(251, 207, 232, 0.35)'],
    ];
    for (const [x, y, r, col] of washes) {
      const wg = ctx.createRadialGradient(x, y, 15, x, y, r);
      wg.addColorStop(0, col);
      wg.addColorStop(0.75, col);
      wg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Delicate watercolor paper speckles
    ctx.fillStyle = 'rgba(148, 125, 96, 0.14)';
    for (let i = 0; i < 65; i += 1) {
      const sx = ((i * 73) % (size - 40)) + 20;
      const sy = ((i * 137) % (size - 40)) + 20;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3) + 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Chibi 2D sticker: bright sunny peach-pink gradient + polka dots + sparkle stars
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, '#ffedd5');
    g.addColorStop(0.55, '#fef3c7');
    g.addColorStop(1, '#fce7f3');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = 'rgba(251, 146, 60, 0.15)';
    for (let y = 36; y < size; y += 64) {
      for (let x = 36; x < size; x += 64) {
        ctx.beginPath();
        ctx.arc(x + ((y / 64) % 2) * 24, y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawStarSparkle(ctx, 74, 90, 20, '#f59e0b');
    drawStarSparkle(ctx, 434, 102, 16, '#fb7185');
    drawStarSparkle(ctx, 424, 412, 18, '#38bdf8');
  }
}

function drawVirtualCartoonPetCharacter(ctx, size, palette, styleId, petType) {
  const isCat = String(petType || '').toLowerCase().includes('cat');
  const cx = size / 2;
  const isPixar = styleId === 'pixar';
  const isAnime = styleId === 'anime';
  const isWatercolor = styleId === 'watercolor';
  const isChibi = styleId === 'chibi';

  const strokeWidth = isPixar ? 0 : isWatercolor ? 3.2 : isAnime ? 4.2 : 6.2;
  const strokeColor = isWatercolor ? '#6b4c35' : palette.outlineColor;

  const applyStroke = () => {
    if (strokeWidth > 0) {
      ctx.lineWidth = strokeWidth;
      ctx.strokeStyle = strokeColor;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  };

  // Helper: fill with style-appropriate shading (3D radial for Pixar, cel-flat for Chibi/Anime, translucent wash for Watercolor)
  const makeFurFill = (x, y, r, baseColor = palette.furPrimary) => {
    if (isPixar) {
      const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.35, r * 0.1, x, y, r * 1.08);
      grad.addColorStop(0, palette.furHighlight);
      grad.addColorStop(0.55, baseColor);
      grad.addColorStop(1, palette.furShadow);
      return grad;
    }
    if (isWatercolor) {
      const grad = ctx.createRadialGradient(x - r * 0.18, y - r * 0.2, r * 0.08, x, y, r * 1.05);
      grad.addColorStop(0, palette.furHighlight);
      grad.addColorStop(0.75, baseColor);
      grad.addColorStop(1, palette.furShadow);
      return grad;
    }
    return baseColor;
  };

  ctx.save();
  if (isWatercolor) ctx.globalAlpha = 0.93;

  // Ground soft shadow
  ctx.save();
  ctx.fillStyle = isPixar ? 'rgba(30, 41, 59, 0.25)' : 'rgba(15, 23, 42, 0.14)';
  ctx.beginPath();
  ctx.ellipse(cx, 444, 126, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ---- 1. CUTE WAGGING TAIL ----
  ctx.save();
  ctx.beginPath();
  if (isCat) {
    ctx.moveTo(cx + 76, 396);
    ctx.bezierCurveTo(cx + 168, 386, cx + 172, 294, cx + 132, 274);
  } else {
    ctx.moveTo(cx + 78, 388);
    ctx.quadraticCurveTo(cx + 150, 356, cx + 146, 306);
  }
  ctx.lineCap = 'round';
  if (strokeWidth > 0) {
    ctx.lineWidth = 34 + strokeWidth * 1.5;
    ctx.strokeStyle = strokeColor;
    ctx.stroke();
  }
  ctx.lineWidth = 32;
  ctx.strokeStyle = palette.earColor;
  ctx.stroke();
  // Cream tail tip
  ctx.fillStyle = palette.bellyColor;
  ctx.beginPath();
  ctx.arc(isCat ? cx + 132 : cx + 146, isCat ? 274 : 306, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ---- 2. BODY TORSO ----
  const bodyY = isChibi ? 366 : 360;
  const bodyRx = isChibi ? 88 : 96;
  const bodyRy = isChibi ? 74 : 84;
  ctx.beginPath();
  ctx.ellipse(cx, bodyY, bodyRx, bodyRy, 0, 0, Math.PI * 2);
  ctx.fillStyle = makeFurFill(cx, bodyY, bodyRx);
  ctx.fill();
  applyStroke();

  // Fluffy Belly / Chest Patch
  ctx.beginPath();
  ctx.ellipse(cx, bodyY + 12, bodyRx * 0.56, bodyRy * 0.68, 0, 0, Math.PI * 2);
  ctx.fillStyle = palette.bellyColor;
  ctx.fill();

  // Cute Front Paws
  const pawY = 418;
  for (const dir of [-1, 1]) {
    const px = cx + dir * 48;
    ctx.beginPath();
    ctx.ellipse(px, pawY, 27, 20, dir * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = palette.bellyColor;
    ctx.fill();
    applyStroke();
    // Little paw toe lines
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(px - 7, pawY + 6);
    ctx.lineTo(px - 7, pawY + 16);
    ctx.moveTo(px + 7, pawY + 6);
    ctx.lineTo(px + 7, pawY + 16);
    ctx.stroke();
  }

  // ---- 3. COLLAR & GOLDEN BELL / TAG ----
  ctx.beginPath();
  ctx.ellipse(cx, 314, 72, 18, 0, 0.15, Math.PI - 0.15);
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.strokeStyle = isAnime ? '#ec4899' : isPixar ? '#0ea5e9' : '#ef4444';
  ctx.stroke();
  // Golden Tag
  ctx.beginPath();
  ctx.arc(cx, 336, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#fbbf24';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#b45309';
  ctx.stroke();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(cx - 4, 331, 4, 0, Math.PI * 2);
  ctx.fill();

  // ---- 4. EARS (CAT POINTED vs DOG FLOPPY/PERKY) ----
  const headY = isChibi ? 210 : 214;
  const headRx = isChibi ? 132 : isAnime ? 124 : 122;
  const headRy = isChibi ? 114 : isAnime ? 110 : 112;

  if (isCat) {
    // Pointed Feline Ears
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 38, headY - 76);
      ctx.quadraticCurveTo(cx + dir * 108, headY - 154, cx + dir * 124, headY - 118);
      ctx.quadraticCurveTo(cx + dir * 130, headY - 62, cx + dir * 104, headY - 14);
      ctx.closePath();
      ctx.fillStyle = makeFurFill(cx + dir * 88, headY - 82, 70, palette.earColor);
      ctx.fill();
      applyStroke();

      // Inner pink ear triangle
      ctx.beginPath();
      ctx.moveTo(cx + dir * 56, headY - 68);
      ctx.quadraticCurveTo(cx + dir * 98, headY - 122, cx + dir * 108, headY - 98);
      ctx.quadraticCurveTo(cx + dir * 108, headY - 64, cx + dir * 92, headY - 34);
      ctx.closePath();
      ctx.fillStyle = '#fda4af';
      ctx.fill();
    }
  } else {
    // Adorable Dog Ears (folded floppy cute ears matching Rex & most dogs!)
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 68, headY - 82);
      ctx.bezierCurveTo(
        cx + dir * 164,
        headY - 112,
        cx + dir * 176,
        headY + 12,
        cx + dir * 126,
        headY + 46
      );
      ctx.bezierCurveTo(
        cx + dir * 96,
        headY + 54,
        cx + dir * 86,
        headY + 2,
        cx + dir * 68,
        headY - 82
      );
      ctx.closePath();
      ctx.fillStyle = makeFurFill(cx + dir * 116, headY - 18, 80, palette.earColor);
      ctx.fill();
      applyStroke();
    }
  }

  // ---- 5. HEAD SHAPE ----
  ctx.beginPath();
  ctx.ellipse(cx, headY, headRx, headRy, 0, 0, Math.PI * 2);
  ctx.fillStyle = makeFurFill(cx, headY, headRx);
  ctx.fill();

  // Cel-shadow crescent on right cheek for Anime / Chibi depth
  if (isAnime || isChibi) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = palette.furShadow;
    ctx.globalAlpha = isAnime ? 0.34 : 0.22;
    ctx.beginPath();
    ctx.ellipse(cx + 58, headY + 28, headRx, headRy, 0, 0, Math.PI * 2);
    ctx.fill();
    // Top gloss highlight curve
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.ellipse(cx - 32, headY - 76, 62, 24, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(cx, headY, headRx, headRy, 0, 0, Math.PI * 2);
  applyStroke();

  // Cute forehead fur tuft
  ctx.beginPath();
  ctx.moveTo(cx - 22, headY - headRy + 8);
  ctx.quadraticCurveTo(cx - 6, headY - headRy - 26, cx + 6, headY - headRy - 4);
  ctx.quadraticCurveTo(cx + 18, headY - headRy - 24, cx + 24, headY - headRy + 8);
  ctx.fillStyle = palette.furHighlight;
  ctx.fill();
  applyStroke();

  // Cream Muzzle / Snout Patch
  ctx.beginPath();
  ctx.ellipse(cx, headY + 46, isCat ? 52 : 64, isCat ? 36 : 46, 0, 0, Math.PI * 2);
  ctx.fillStyle = palette.bellyColor;
  ctx.fill();

  // Cute Forehead Eyebrow Dots (gives huge puppy personality!)
  if (!isCat) {
    ctx.fillStyle = palette.bellyColor;
    ctx.beginPath();
    ctx.ellipse(cx - 46, headY - 46, 14, 9, -0.25, 0, Math.PI * 2);
    ctx.ellipse(cx + 46, headY - 46, 14, 9, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- 6. EXPRESSIVE EYES (DISTINCT PER STYLE!) ----
  const eyeY = headY - 4;
  const eyeOffset = isChibi ? 52 : 48;
  for (const dir of [-1, 1]) {
    const ex = cx + dir * eyeOffset;
    if (isAnime) {
      // Jewel-like Anime Eyes with iris gradient & sparkle
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 22, 26, 0, 0, Math.PI * 2);
      const eg = ctx.createLinearGradient(ex, eyeY - 24, ex, eyeY + 24);
      eg.addColorStop(0, '#1e1b4b');
      eg.addColorStop(0.55, '#6d28d9');
      eg.addColorStop(1, '#f472b6');
      ctx.fillStyle = eg;
      ctx.fill();
      // Pupil
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY - 2, 11, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      // Twin glossy catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 7, eyeY - 10, 7.5, 0, Math.PI * 2);
      ctx.arc(ex + 7, eyeY + 9, 4, 0, Math.PI * 2);
      ctx.fill();
      // Upper anime lash arc
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(ex, eyeY + 2, 23, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else if (isPixar) {
      // 3D Pixar Glassy Warm Eyes
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 24, 25, 0, 0, Math.PI * 2);
      ctx.fill();
      const irisG = ctx.createRadialGradient(ex - 3, eyeY - 3, 2, ex, eyeY, 18);
      irisG.addColorStop(0, '#92400e');
      irisG.addColorStop(0.65, '#451a03');
      irisG.addColorStop(1, '#1c1917');
      ctx.fillStyle = irisG;
      ctx.beginPath();
      ctx.arc(ex, eyeY + 1, 17.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 1, 9.5, 0, Math.PI * 2);
      ctx.fill();
      // Soft studio window reflection
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.ellipse(ex - 6, eyeY - 7, 6.5, 5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 6, eyeY + 7, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Big Cute Chibi / Watercolor Glossy Eyes
      const er = isChibi ? 22 : 18;
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(ex, eyeY, er, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - er * 0.32, eyeY - er * 0.34, er * 0.34, 0, Math.PI * 2);
      ctx.arc(ex + er * 0.28, eyeY + er * 0.28, er * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---- 7. ROSY CHEEK BLUSH ----
  for (const dir of [-1, 1]) {
    const bx = cx + dir * 74;
    const by = headY + 26;
    ctx.save();
    ctx.fillStyle = '#fb7185';
    ctx.globalAlpha = isPixar ? 0.24 : 0.42;
    ctx.beginPath();
    ctx.ellipse(bx, by, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isAnime) {
      ctx.strokeStyle = '#e11d48';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2.2;
      for (const dx of [-6, 0, 6]) {
        ctx.beginPath();
        ctx.moveTo(bx + dx - 3, by + 4);
        ctx.lineTo(bx + dx + 3, by - 4);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---- 8. NOSE, HAPPY SMILE & TONGUE ----
  const noseY = headY + 24;
  ctx.beginPath();
  if (isCat) {
    ctx.moveTo(cx - 11, noseY - 4);
    ctx.lineTo(cx + 11, noseY - 4);
    ctx.lineTo(cx, noseY + 9);
    ctx.closePath();
    ctx.fillStyle = '#fb7185';
  } else {
    ctx.ellipse(cx, noseY, 17, 12.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
  }
  ctx.fill();
  // Gloss highlight on nose
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.ellipse(cx - 5, noseY - 3.5, 5, 2.8, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Happy W-Smile
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = isChibi ? 4.4 : 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 26, noseY + 20);
  ctx.quadraticCurveTo(cx - 12, noseY + 34, cx, noseY + 21);
  ctx.quadraticCurveTo(cx + 12, noseY + 34, cx + 26, noseY + 20);
  ctx.stroke();

  // Cute pink tongue for dogs
  if (!isCat) {
    ctx.beginPath();
    ctx.moveTo(cx - 11, noseY + 26);
    ctx.quadraticCurveTo(cx, noseY + 54, cx + 11, noseY + 26);
    ctx.closePath();
    ctx.fillStyle = '#fb7185';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#be123c';
    ctx.stroke();
  }

  // Cat whiskers
  if (isCat) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.4;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 56, headY + 22);
      ctx.lineTo(cx + dir * 106, headY + 14);
      ctx.moveTo(cx + dir * 58, headY + 34);
      ctx.lineTo(cx + dir * 108, headY + 36);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Infer a fitting coat palette directly from pet profile metadata (species, breed, appearance text)
 * — completely independent of any real photo!
 */
      export function inferPaletteFromPetProfile({ petType = 'dog', breed = '', appearancePrompt = '' }) {
        const text = `${breed} ${appearancePrompt}`.toLowerCase();
        if (/trắng|white|samoyed|bichon|maltese|ba tư trắng/.test(text)) {
          return buildPaletteFromRgb([244, 240, 236], [202, 195, 190], [255, 255, 255]);
        }
        if (/đen|black|doberman|rottweiler|mèo đen|mun/.test(text)) {
          return buildPaletteFromRgb([74, 78, 88], [38, 40, 48], [220, 224, 232]);
        }
        if (/xám|grey|gray|anh lông ngắn|aln|russian|husky|alaska|silver/.test(text)) {
          return buildPaletteFromRgb([156, 168, 184], [96, 108, 124], [244, 247, 252]);
        }
        if (/cam|orange|mướp vàng|ginger|corgi|shiba|golden/.test(text)) {
          return buildPaletteFromRgb([232, 146, 68], [166, 86, 28], [254, 242, 224]);
        }
        if (/nâu|chocolate|poodle|socola|chó ta|vàng/.test(text)) {
          return buildPaletteFromRgb([180, 114, 62], [108, 60, 28], [248, 232, 212]);
        }
        if (String(petType).toLowerCase().includes('cat')) {
          return buildPaletteFromRgb([186, 192, 202], [118, 126, 138], [248, 250, 252]);
        }
        return buildPaletteFromRgb([224, 152, 74], [148, 82, 32], [254, 243, 226]);
      }

      /**
       * Render a standalone stylized virtual pet illustration purely from Pet Profile details
       * (fallback when GEMINI_API_KEY is not configured yet).
       */
      export const renderVirtualPetFromProfile = ({
        styleId = 'chibi',
        petType = 'dog',
        breed = '',
        appearancePrompt = '',
      }) => {
        const size = 512;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const palette = inferPaletteFromPetProfile({ petType, breed, appearancePrompt });
        drawBackdropByStyle(ctx, size, styleId);
        drawVirtualCartoonPetCharacter(ctx, size, palette, styleId, petType);
        return {
          aiAvatarUrl: canvas.toDataURL('image/png'),
          dominantHex: palette.furPrimary,
          swatches: palette.swatches,
          palette,
        };
      };

export const petAvatarAiService = {
  /**
   * Generate a standalone AI Virtual Pet character purely from the pet's profile details
   * (species, breed, age, weight, gender, optional appearance description) via Google Gemini API.
   * Completely independent of any uploaded real photo!
   */
  async generateVirtualPetAvatar({
    style = 'chibi',
    petName = 'Bé cưng',
    petType = 'dog',
    breed = '',
    age = '',
    weight = '',
    gender = '',
    appearancePrompt = '',
  }) {
      let missingGeminiKey = false;
      let geminiError = '';
      try {
        const res = await fetch('/api/pet-avatar/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            style,
            petName,
            petType,
            breed,
            age,
            weight,
            gender,
            appearancePrompt,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.aiAvatarUrl) {
          return {
            aiAvatarUrl: data.aiAvatarUrl,
            engine: data.engine || 'gemini-ai',
            model: data.model || 'gemini-2.5-flash-image',
            style,
            summary:
              data.summary || `Google Gemini AI đã tạo nhân vật thú cưng ảo cho bé ${petName}!`,
          };
        }
        missingGeminiKey = Boolean(data?.missingGeminiKey);
        geminiError = data?.geminiError || '';
      } catch (err) {
        geminiError = err?.message || '';
      }

      const local = renderVirtualPetFromProfile({
        styleId: style,
        petType,
        breed,
        appearancePrompt,
      });
      const styleLabel = AI_PET_STYLES.find((s) => s.id === style)?.label || style;
      return {
        aiAvatarUrl: local.aiAvatarUrl,
        dominantHex: local.dominantHex,
        swatches: local.swatches,
        engine: 'petosory-profile-fallback',
        missingGeminiKey,
        geminiError,
        style,
        summary: `Đã tạo bản minh họa phong cách "${styleLabel}" theo hồ sơ bé ${petName}${breed ? ` (${breed})` : ''}.`,
      };
    },
  };
