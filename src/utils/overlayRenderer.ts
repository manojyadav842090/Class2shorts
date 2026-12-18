import { STELLAR_ASSETS } from '../constants/brandAssets';
import type { CaptionTheme, ExamCategory, ReelDesignId } from '../types/studio';
import outroBackdropImg from '../assets/images/steller_outro_backdrop_1797173393905.jpg';

export const OUTRO_BACKDROP_URL = outroBackdropImg;

interface DesignPalette {
  topScrimStops: [string, string, string];
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  titleColor: string;
  titleStroke: string;
  accentColor: string;
  frameLineStops: [string, string, string];
  bottomScrimTop: string;
  bottomScrimBottom: string;
  footerTextColor: string;
  captionBoxBg: string;
  captionBorder: string;
  captionHighlightColor: string;
  captionBodyColor: string;
  captionTextStroke: string;
  lightSurface: boolean;
  bannerCardFill?: string;
}

export function getDesignPalette(designId: ReelDesignId = 'stellar-classic'): DesignPalette {
  switch (designId) {
    case 'gold-spotlight':
      return {
        topScrimStops: ['rgba(12, 8, 2, 0.94)', 'rgba(28, 17, 4, 0.72)', 'rgba(28, 17, 4, 0)'],
        badgeBg: '#F59E0B',
        badgeBorder: 'rgba(254, 240, 138, 0.85)',
        badgeText: '#090D16',
        titleColor: '#FEF3C7',
        titleStroke: 'rgba(12, 8, 2, 0.92)',
        accentColor: '#F59E0B',
        frameLineStops: ['rgba(245, 158, 11, 0.25)', '#FBBF24', 'rgba(245, 158, 11, 0.25)'],
        bottomScrimTop: 'rgba(12, 8, 2, 0)',
        bottomScrimBottom: 'rgba(12, 8, 2, 0.92)',
        footerTextColor: '#FDE68A',
        captionBoxBg: 'rgba(14, 10, 4, 0.92)',
        captionBorder: 'rgba(245, 158, 11, 0.7)',
        captionHighlightColor: '#FBBF24',
        captionBodyColor: '#FFFFFF',
        captionTextStroke: 'rgba(0, 0, 0, 0.96)',
        lightSurface: false,
      };
    case 'crimson-alert':
      return {
        topScrimStops: ['rgba(22, 6, 9, 0.95)', 'rgba(42, 10, 15, 0.75)', 'rgba(22, 6, 9, 0)'],
        badgeBg: '#DC2626',
        badgeBorder: 'rgba(254, 202, 202, 0.75)',
        badgeText: '#FFFFFF',
        titleColor: '#FFFFFF',
        titleStroke: 'rgba(20, 4, 6, 0.94)',
        accentColor: '#EF4444',
        frameLineStops: ['rgba(239, 68, 68, 0.22)', '#F87171', 'rgba(239, 68, 68, 0.22)'],
        bottomScrimTop: 'rgba(16, 4, 6, 0)',
        bottomScrimBottom: 'rgba(16, 4, 6, 0.92)',
        footerTextColor: '#FECACA',
        captionBoxBg: 'rgba(18, 5, 8, 0.92)',
        captionBorder: 'rgba(239, 68, 68, 0.65)',
        captionHighlightColor: '#FDE047',
        captionBodyColor: '#FFFFFF',
        captionTextStroke: 'rgba(10, 2, 4, 0.98)',
        lightSurface: false,
      };
    case 'ivory-editorial':
      return {
        topScrimStops: ['rgba(248, 250, 252, 0.96)', 'rgba(241, 245, 249, 0.88)', 'rgba(241, 245, 249, 0)'],
        badgeBg: '#1B439B',
        badgeBorder: 'rgba(27, 67, 155, 0.45)',
        badgeText: '#FFFFFF',
        titleColor: '#0F172A',
        titleStroke: 'rgba(255, 255, 255, 0.9)',
        accentColor: '#1B439B',
        frameLineStops: ['rgba(27, 67, 155, 0.2)', '#1B439B', 'rgba(27, 67, 155, 0.2)'],
        bottomScrimTop: 'rgba(241, 245, 249, 0)',
        bottomScrimBottom: 'rgba(248, 250, 252, 0.94)',
        footerTextColor: '#0F172A',
        captionBoxBg: 'rgba(255, 255, 255, 0.95)',
        captionBorder: 'rgba(27, 67, 155, 0.45)',
        captionHighlightColor: '#1B439B',
        captionBodyColor: '#0F172A',
        captionTextStroke: 'rgba(255, 255, 255, 0)',
        lightSurface: true,
        bannerCardFill: 'rgba(255, 255, 255, 0.92)',
      };
    case 'emerald-focus':
      return {
        topScrimStops: ['rgba(4, 16, 14, 0.92)', 'rgba(6, 26, 22, 0.68)', 'rgba(6, 26, 22, 0)'],
        badgeBg: 'rgba(6, 78, 59, 0.88)',
        badgeBorder: 'rgba(16, 185, 129, 0.55)',
        badgeText: '#6EE7B7',
        titleColor: '#F8FAFC',
        titleStroke: 'rgba(4, 12, 10, 0.92)',
        accentColor: '#10B981',
        frameLineStops: ['rgba(16, 185, 129, 0.18)', '#34D399', 'rgba(16, 185, 129, 0.18)'],
        bottomScrimTop: 'rgba(4, 16, 14, 0)',
        bottomScrimBottom: 'rgba(4, 16, 14, 0.9)',
        footerTextColor: '#A7F3D0',
        captionBoxBg: 'rgba(5, 18, 16, 0.9)',
        captionBorder: 'rgba(16, 185, 129, 0.5)',
        captionHighlightColor: '#6EE7B7',
        captionBodyColor: '#FFFFFF',
        captionTextStroke: 'rgba(2, 8, 6, 0.96)',
        lightSurface: false,
      };
    case 'stellar-classic':
    default:
      return {
        topScrimStops: ['rgba(6, 11, 24, 0.92)', 'rgba(8, 15, 34, 0.72)', 'rgba(8, 15, 34, 0)'],
        badgeBg: 'rgba(12, 26, 51, 0.85)',
        badgeBorder: 'rgba(250, 204, 21, 0.42)',
        badgeText: '#FCD34D',
        titleColor: '#FFFFFF',
        titleStroke: 'rgba(4, 9, 20, 0.88)',
        accentColor: '#F59E0B',
        frameLineStops: ['rgba(59, 130, 246, 0.18)', '#FACC15', 'rgba(59, 130, 246, 0.18)'],
        bottomScrimTop: 'rgba(6, 11, 24, 0)',
        bottomScrimBottom: 'rgba(6, 11, 24, 0.88)',
        footerTextColor: '#E2E8F0',
        captionBoxBg: 'rgba(7, 13, 27, 0.9)',
        captionBorder: 'rgba(250, 204, 21, 0.45)',
        captionHighlightColor: '#FACC15',
        captionBodyColor: '#FFFFFF',
        captionTextStroke: 'rgba(2, 6, 23, 0.96)',
        lightSurface: false,
      };
  }
}

function canvasToUint8Array(
  canvas: HTMLCanvasElement,
  mime = 'image/png'
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode overlay canvas to PNG'));
          return;
        }
        const buf = await blob.arrayBuffer();
        resolve(new Uint8Array(buf));
      },
      mime,
      0.95
    );
  });
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), 8000);
    if (url.startsWith('http://') || url.startsWith('https://')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(() => finish(img));
      } else {
        finish(img);
      }
    };
    img.onerror = () => finish(null);
    img.src = url;
  });
}

function drawImageContained(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  boxW: number,
  boxH: number
): void {
  const ratio = Math.min(boxW / img.naturalWidth, boxH / img.naturalHeight);
  const drawW = img.naturalWidth * ratio;
  const drawH = img.naturalHeight * ratio;
  const offsetX = x + (boxW - drawW) / 2;
  const offsetY = y + (boxH - drawH) / 2;
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const next = `${current} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const remaining = words.slice(i).join(' ');
        current = remaining;
        break;
      }
    }
  }
  lines.push(current);

  if (lines.length > 0) {
    let last = lines[lines.length - 1];
    while (ctx.measureText(last).width > maxWidth && last.length > 4) {
      last = `${last.slice(0, -4).trimEnd()}...`;
    }
    lines[lines.length - 1] = last;
  }

  return lines.slice(0, maxLines);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Broadcast-grade top Reel header stylized per ReelDesignId
 */
export async function renderHeaderBannerPng(options: {
  width: number;
  title: string;
  examCategory: ExamCategory;
  brandName: string;
  logoUrl?: string | null;
  designId?: ReelDesignId;
}): Promise<Uint8Array> {
  const designId = options.designId || 'stellar-classic';
  const palette = getDesignPalette(designId);
  const scale = options.width / 1080;
  const height = Math.round(470 * scale);
  const canvas = document.createElement('canvas');
  canvas.width = options.width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Cinematic top scrim matched to template
  const topGrad = ctx.createLinearGradient(0, 0, 0, height);
  topGrad.addColorStop(0, palette.topScrimStops[0]);
  topGrad.addColorStop(0.68, palette.topScrimStops[1]);
  topGrad.addColorStop(1, palette.topScrimStops[2]);
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, canvas.width, height);

  const centerX = canvas.width / 2;

  const defaultBadge = palette.lightSurface
    ? STELLAR_ASSETS.badgeLight
    : STELLAR_ASSETS.badgeDark;
  const logoImg = await loadImageFromUrl(options.logoUrl || defaultBadge);

  const kickerPrefix =
    designId === 'crimson-alert'
      ? `EXAM ALERT  •  ${options.examCategory.toUpperCase()}`
      : `${options.brandName.toUpperCase()}  •  ${options.examCategory.toUpperCase()}`;

  const metaFontSize = Math.round(28 * scale);
  ctx.font = `700 ${metaFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const textW = ctx.measureText(kickerPrefix).width;
  const badgeSize = Math.round(62 * scale);
  const gap = Math.round(16 * scale);
  const totalBrandW = (logoImg ? badgeSize + gap : 0) + textW;
  const pillPadX = Math.round(28 * scale);
  const pillH = Math.round(82 * scale);
  const pillW = Math.min(canvas.width - Math.round(90 * scale), totalBrandW + pillPadX * 2);
  const pillX = centerX - pillW / 2;
  const pillY = Math.round(50 * scale);

  // Header brand ribbon / chip
  ctx.save();
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, Math.round(designId === 'gold-spotlight' || designId === 'crimson-alert' ? 18 * scale : 41 * scale));
  ctx.fillStyle = palette.badgeBg;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, Math.round(2.5 * scale));
  ctx.strokeStyle = palette.badgeBorder;
  ctx.stroke();

  let cursorX = centerX - totalBrandW / 2;
  if (logoImg) {
    drawImageContained(
      ctx,
      logoImg,
      cursorX,
      pillY + (pillH - badgeSize) / 2,
      badgeSize,
      badgeSize
    );
    cursorX += badgeSize + gap;
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.badgeText;
  ctx.fillText(kickerPrefix, cursorX, pillY + pillH / 2 + Math.round(1 * scale));
  ctx.restore();

  // Centered Viral Hook Headline
  const titleFontSize = Math.round(53 * scale);
  ctx.font = `800 ${titleFontSize}px "Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxTextW = canvas.width - Math.round(124 * scale);
  const lines = wrapTextLines(ctx, options.title, maxTextW, 3);

  const lineHeight = Math.round(66 * scale);
  const titleStartY = pillY + pillH + Math.round(78 * scale);

  // Paper & Ink design sits title on a crisp ivory editorial card
  if (palette.bannerCardFill && lines.length > 0) {
    const cardW = canvas.width - Math.round(76 * scale);
    const cardH = lines.length * lineHeight + Math.round(44 * scale);
    const cardX = (canvas.width - cardW) / 2;
    const cardY = titleStartY - lineHeight / 2 - Math.round(20 * scale);
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
    ctx.shadowBlur = Math.round(20 * scale);
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, Math.round(24 * scale));
    ctx.fillStyle = palette.bannerCardFill;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
    ctx.strokeStyle = 'rgba(27, 67, 155, 0.25)';
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  if (!palette.lightSurface) {
    ctx.shadowColor = 'rgba(2, 6, 23, 0.88)';
    ctx.shadowBlur = Math.round(18 * scale);
    ctx.shadowOffsetY = Math.round(4 * scale);
  }

  lines.forEach((line, idx) => {
    const y = titleStartY + idx * lineHeight;
    if (!palette.lightSurface) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.round(8 * scale);
      ctx.strokeStyle = palette.titleStroke;
      ctx.strokeText(line, centerX, y);
    }
    ctx.fillStyle = palette.titleColor;
    ctx.fillText(line, centerX, y);
  });
  ctx.restore();

  // Bottom accent rule under headline
  const barY = titleStartY + (lines.length - 1) * lineHeight + Math.round(48 * scale);
  const barW = Math.round(190 * scale);
  const barGrad = ctx.createLinearGradient(centerX - barW / 2, 0, centerX + barW / 2, 0);
  barGrad.addColorStop(0, 'rgba(0,0,0,0)');
  barGrad.addColorStop(0.5, palette.accentColor);
  barGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = barGrad;
  ctx.fillRect(centerX - barW / 2, barY, barW, Math.round(5 * scale));

  return canvasToUint8Array(canvas, 'image/png');
}

/**
 * Full-frame 9:16 studio framing hairlines + corner brand watermark + footer bar
 */
export async function renderVideoWatermarkPng(options: {
  width: number;
  height: number;
  brandName: string;
  logoUrl?: string | null;
  opacity?: number;
  designId?: ReelDesignId;
}): Promise<Uint8Array> {
  const designId = options.designId || 'stellar-classic';
  const palette = getDesignPalette(designId);
  const scale = options.width / 1080;
  const canvas = document.createElement('canvas');
  canvas.width = options.width;
  canvas.height = options.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const baseOpacity = Math.max(0.2, Math.min(0.78, options.opacity ?? 0.4));
  const defaultBadge = palette.lightSurface
    ? STELLAR_ASSETS.badgeLight
    : STELLAR_ASSETS.badgeDark;
  const badgeImg = await loadImageFromUrl(options.logoUrl || defaultBadge);

  const halfLectureH = Math.round((options.width * 9) / 32);
  const lectureTopY = Math.round(options.height / 2 - halfLectureH);
  const lectureBottomY = Math.round(options.height / 2 + halfLectureH);

  // 1. Sleek framing hairlines at top & bottom edge of centered 16:9 lecture box
  const lineGrad = ctx.createLinearGradient(0, 0, options.width, 0);
  lineGrad.addColorStop(0, palette.frameLineStops[0]);
  lineGrad.addColorStop(0.5, palette.frameLineStops[1]);
  lineGrad.addColorStop(1, palette.frameLineStops[2]);
  ctx.fillStyle = lineGrad;
  const lineH = Math.max(3, Math.round(4 * scale));
  ctx.fillRect(0, lectureTopY - lineH, options.width, lineH);
  ctx.fillRect(0, lectureBottomY, options.width, lineH);

  // 2. Corner brand watermark inside lower-right safe margin of the 16:9 lecture box
  const badgeSize = Math.round(52 * scale);
  const fontSize = Math.round(24 * scale);

  ctx.save();
  ctx.globalAlpha = baseOpacity;
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const labelText = options.brandName.trim() || 'Stellar Exam Prep';
  const textW = ctx.measureText(labelText).width;

  const padX = Math.round(16 * scale);
  const padY = Math.round(10 * scale);
  const gap = Math.round(12 * scale);
  const boxW = (badgeImg ? badgeSize + gap : 0) + textW + padX * 2;
  const boxH = badgeSize + padY * 2;
  const boxX = options.width - boxW - Math.round(32 * scale);
  const boxY = lectureBottomY - boxH - Math.round(20 * scale);

  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, Math.round(36 * scale));
  ctx.fillStyle = palette.lightSurface
    ? 'rgba(255, 255, 255, 0.88)'
    : 'rgba(6, 11, 24, 0.72)';
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
  ctx.strokeStyle = palette.badgeBorder;
  ctx.stroke();

  let cursorX = boxX + padX;
  if (badgeImg) {
    drawImageContained(ctx, badgeImg, cursorX, boxY + padY, badgeSize, badgeSize);
    cursorX += badgeSize + gap;
  }

  ctx.fillStyle = palette.lightSurface ? '#0F172A' : '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(labelText, cursorX, boxY + boxH / 2 + Math.round(1 * scale));
  ctx.restore();

  // 3. Bottom gradient scrim + clean channel footer strip
  const bottomScrimH = Math.round(260 * scale);
  const botGrad = ctx.createLinearGradient(0, options.height - bottomScrimH, 0, options.height);
  botGrad.addColorStop(0, palette.bottomScrimTop);
  botGrad.addColorStop(1, palette.bottomScrimBottom);
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, options.height - bottomScrimH, options.width, bottomScrimH);

  ctx.save();
  ctx.globalAlpha = Math.max(0.7, baseOpacity + 0.3);
  const footSeal = Math.round(52 * scale);
  const footFont = Math.round(24 * scale);
  const footText = `${labelText}  ·  Follow for Daily Exam Tricks`;
  ctx.font = `600 ${footFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const footTextW = ctx.measureText(footText).width;
  const totalFootW = (badgeImg ? footSeal + Math.round(14 * scale) : 0) + footTextW;
  let footX = (options.width - totalFootW) / 2;
  const footY = options.height - Math.round(108 * scale);

  if (badgeImg) {
    drawImageContained(ctx, badgeImg, footX, footY - footSeal / 2, footSeal, footSeal);
    footX += footSeal + Math.round(14 * scale);
  }
  ctx.fillStyle = palette.footerTextColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(footText, footX, footY);
  ctx.restore();

  return canvasToUint8Array(canvas, 'image/png');
}

export async function renderCaptionLinePng(options: {
  width: number;
  text: string;
  theme: CaptionTheme;
  designId?: ReelDesignId;
}): Promise<Uint8Array> {
  const palette = getDesignPalette(options.designId || 'stellar-classic');
  const scale = options.width / 1080;
  const height = Math.round(260 * scale);
  const canvas = document.createElement('canvas');
  canvas.width = options.width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const fontSize = Math.round(52 * scale);
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxTextW = canvas.width - Math.round(130 * scale);
  const lines = wrapTextLines(ctx, options.text, maxTextW, 3);
  if (lines.length === 0) {
    return canvasToUint8Array(canvas, 'image/png');
  }

  const lineHeight = Math.round(68 * scale);
  const totalTextH = lines.length * lineHeight;
  const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width));

  const boxPadX = Math.round(42 * scale);
  const boxPadY = Math.round(24 * scale);
  const boxW = Math.min(
    canvas.width - Math.round(64 * scale),
    maxLineW + boxPadX * 2
  );
  const boxH = totalTextH + boxPadY * 2;
  const boxX = (canvas.width - boxW) / 2;
  const boxY = (height - boxH) / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = Math.round(24 * scale);
  ctx.shadowOffsetY = Math.round(8 * scale);
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, Math.round(24 * scale));
  if (options.theme === 'high-contrast' && !palette.lightSurface) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.94)';
  } else {
    ctx.fillStyle = palette.captionBoxBg;
  }
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, Math.round(24 * scale));
  ctx.lineWidth = Math.max(1.5, Math.round(2.5 * scale));
  ctx.strokeStyle = palette.captionBorder;
  ctx.stroke();
  ctx.restore();

  const startY = boxY + boxPadY + lineHeight / 2;
  lines.forEach((line, idx) => {
    const y = startY + idx * lineHeight;
    if (!palette.lightSurface) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.round(9 * scale);
      ctx.strokeStyle = palette.captionTextStroke;
      ctx.strokeText(line, canvas.width / 2, y);
    }

    if (options.theme === 'white-box' && !palette.lightSurface) {
      ctx.fillStyle = '#FFFFFF';
    } else if (options.theme === 'high-contrast' && !palette.lightSurface) {
      ctx.fillStyle = '#FDE047';
    } else {
      ctx.fillStyle = idx === 0 ? palette.captionHighlightColor : palette.captionBodyColor;
    }
    ctx.fillText(line, canvas.width / 2, y);
  });

  return canvasToUint8Array(canvas, 'image/png');
}

// Vector icons drawn directly onto Canvas so the 2-second outro looks razor-sharp at 1080x1920
function drawThumbUpIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = size * 0.095;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  drawRoundedRect(ctx, size * 0.08, size * 0.44, size * 0.22, size * 0.46, size * 0.06);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(size * 0.36, size * 0.44);
  ctx.lineTo(size * 0.54, size * 0.12);
  ctx.quadraticCurveTo(size * 0.66, size * 0.1, size * 0.64, size * 0.28);
  ctx.lineTo(size * 0.6, size * 0.4);
  ctx.lineTo(size * 0.84, size * 0.4);
  ctx.quadraticCurveTo(size * 0.94, size * 0.42, size * 0.9, size * 0.56);
  ctx.lineTo(size * 0.83, size * 0.82);
  ctx.quadraticCurveTo(size * 0.8, size * 0.9, size * 0.7, size * 0.9);
  ctx.lineTo(size * 0.36, size * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawShareIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = size * 0.1;
  ctx.lineCap = 'round';
  const r = size * 0.13;
  const p1 = { x: size * 0.22, y: size * 0.5 };
  const p2 = { x: size * 0.76, y: size * 0.22 };
  const p3 = { x: size * 0.76, y: size * 0.78 };
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.stroke();
  [p1, p2, p3].forEach((p) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawBellIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.08;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.18, size * 0.72);
  ctx.quadraticCurveTo(size * 0.24, size * 0.62, size * 0.26, size * 0.42);
  ctx.arc(size * 0.5, size * 0.4, size * 0.24, Math.PI, 0, false);
  ctx.quadraticCurveTo(size * 0.76, size * 0.62, size * 0.82, size * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.84, size * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Broadcast-grade 2-second "LIKE · SHARE · SUBSCRIBE" Brand Outro Card with Official Stellar Logo
 */
export async function renderBrandOutroCardPng(options: {
  width: number;
  height: number;
  brandName: string;
  brandTagline: string;
  examCategory: ExamCategory;
  logoUrl?: string | null;
  designId?: ReelDesignId;
}): Promise<Uint8Array> {
  const palette = getDesignPalette(options.designId || 'stellar-classic');
  const scale = options.width / 1080;
  const canvas = document.createElement('canvas');
  canvas.width = options.width;
  canvas.height = options.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  if (palette.lightSurface) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bgGrad.addColorStop(0, '#FFFFFF');
    bgGrad.addColorStop(1, '#EFF6FF');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    const bgGrad = ctx.createRadialGradient(
      canvas.width / 2,
      canvas.height * 0.36,
      Math.round(60 * scale),
      canvas.width / 2,
      canvas.height * 0.48,
      Math.round(980 * scale)
    );
    bgGrad.addColorStop(0, '#132B5E');
    bgGrad.addColorStop(0.52, '#0C1A33');
    bgGrad.addColorStop(1, '#060C1B');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const backdrop = await loadImageFromUrl(OUTRO_BACKDROP_URL);
    if (backdrop) {
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.drawImage(backdrop, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
  }

  const centerX = canvas.width / 2;

  ctx.save();
  drawRoundedRect(
    ctx,
    Math.round(44 * scale),
    Math.round(44 * scale),
    canvas.width - Math.round(88 * scale),
    canvas.height - Math.round(88 * scale),
    Math.round(44 * scale)
  );
  ctx.lineWidth = Math.max(1.5, Math.round(2.5 * scale));
  ctx.strokeStyle = palette.badgeBorder;
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(26 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = palette.lightSurface ? '#1B439B' : '#FCD34D';
  ctx.fillText(
    `THANKS FOR WATCHING  ·  ${options.examCategory.toUpperCase()}`,
    centerX,
    Math.round(230 * scale)
  );

  if (options.logoUrl) {
    const logoImg = await loadImageFromUrl(options.logoUrl);
    if (logoImg) {
      const size = Math.round(260 * scale);
      drawImageContained(
        ctx,
        logoImg,
        centerX - size / 2,
        Math.round(360 * scale),
        size,
        size
      );
    }
    ctx.font = `800 ${Math.round(74 * scale)}px "Bricolage Grotesque", sans-serif`;
    ctx.fillStyle = palette.lightSurface ? '#0F172A' : '#FFFFFF';
    ctx.fillText(options.brandName, centerX, Math.round(700 * scale));

    ctx.font = `500 ${Math.round(32 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = palette.lightSurface ? '#475569' : '#CBD5E1';
    ctx.fillText(options.brandTagline, centerX, Math.round(780 * scale));
  } else {
    const horizontalLogo = await loadImageFromUrl(
      palette.lightSurface
        ? STELLAR_ASSETS.horizontalLight
        : STELLAR_ASSETS.horizontalDark
    );
    if (horizontalLogo) {
      const cardW = Math.round(820 * scale);
      const cardH = Math.round(640 * scale);
      const cardX = Math.round((canvas.width - cardW) / 2);
      const cardY = Math.round(330 * scale);

      ctx.save();
      ctx.shadowColor = palette.lightSurface
        ? 'rgba(15, 23, 42, 0.12)'
        : 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = Math.round(40 * scale);
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, Math.round(36 * scale));
      ctx.fillStyle = palette.lightSurface ? '#FFFFFF' : '#0C1A33';
      ctx.fill();
      ctx.lineWidth = Math.max(2, Math.round(3 * scale));
      ctx.strokeStyle = palette.badgeBorder;
      ctx.stroke();
      ctx.clip();

      drawImageContained(
        ctx,
        horizontalLogo,
        cardX + Math.round(28 * scale),
        cardY + Math.round(20 * scale),
        cardW - Math.round(56 * scale),
        cardH - Math.round(40 * scale)
      );
      ctx.restore();
    }
  }

  const divY = Math.round(1080 * scale);
  const divW = Math.round(360 * scale);
  const divGrad = ctx.createLinearGradient(centerX - divW / 2, 0, centerX + divW / 2, 0);
  divGrad.addColorStop(0, 'rgba(0,0,0,0)');
  divGrad.addColorStop(0.5, palette.accentColor);
  divGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = divGrad;
  ctx.fillRect(centerX - divW / 2, divY, divW, Math.round(4 * scale));

  const rowY = Math.round(1170 * scale);
  const tileW = Math.round(270 * scale);
  const tileH = Math.round(200 * scale);
  const tileGap = Math.round(36 * scale);
  const totalRowW = tileW * 3 + tileGap * 2;
  const startX = centerX - totalRowW / 2;

  const actions = [
    {
      label: 'LIKE',
      bg: palette.lightSurface ? '#FFFFFF' : 'rgba(255, 255, 255, 0.08)',
      border: palette.lightSurface ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.35)',
      iconColor: palette.lightSurface ? '#1B439B' : '#38BDF8',
      textColor: palette.lightSurface ? '#0F172A' : '#F8FAFC',
      draw: drawThumbUpIcon,
    },
    {
      label: 'SHARE',
      bg: palette.lightSurface ? '#FFFFFF' : 'rgba(255, 255, 255, 0.08)',
      border: palette.lightSurface ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.35)',
      iconColor: '#D97706',
      textColor: palette.lightSurface ? '#0F172A' : '#F8FAFC',
      draw: drawShareIcon,
    },
    {
      label: 'SUBSCRIBE',
      bg: '#DC2626',
      border: 'rgba(254, 202, 202, 0.55)',
      iconColor: '#FFFFFF',
      textColor: '#FFFFFF',
      draw: drawBellIcon,
    },
  ];

  actions.forEach((act, idx) => {
    const x = startX + idx * (tileW + tileGap);
    ctx.save();
    drawRoundedRect(ctx, x, rowY, tileW, tileH, Math.round(28 * scale));
    ctx.fillStyle = act.bg;
    ctx.fill();
    ctx.lineWidth = Math.max(2, Math.round(2.5 * scale));
    ctx.strokeStyle = act.border;
    ctx.stroke();

    act.draw(ctx, x + tileW / 2, rowY + Math.round(76 * scale), Math.round(68 * scale), act.iconColor);

    ctx.font = `800 ${Math.round(30 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = act.textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(act.label, x + tileW / 2, rowY + Math.round(150 * scale));
    ctx.restore();
  });

  const ctaW = Math.round(760 * scale);
  const ctaH = Math.round(92 * scale);
  const ctaY = Math.round(1455 * scale);
  ctx.save();
  drawRoundedRect(ctx, centerX - ctaW / 2, ctaY, ctaW, ctaH, Math.round(46 * scale));
  ctx.fillStyle = palette.accentColor;
  ctx.fill();
  ctx.font = `800 ${Math.round(32 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = palette.lightSurface || options.designId === 'crimson-alert' ? '#FFFFFF' : '#080D1A';
  ctx.fillText(
    `DAILY ${options.examCategory.toUpperCase()} SHORT TRICKS & PYQs`,
    centerX,
    ctaY + ctaH / 2 + Math.round(1 * scale)
  );
  ctx.restore();

  ctx.font = `600 ${Math.round(26 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = palette.lightSurface ? '#64748B' : '#94A3B8';
  ctx.fillText(
    'SSC  ·  BANKING  ·  RAILWAY  ·  UP STATE EXAMS',
    centerX,
    Math.round(1660 * scale)
  );

  return canvasToUint8Array(canvas, 'image/png');
}

/**
 * Generates a crisp 1080x1920 9:16 YouTube Shorts / Instagram Reels Cover Thumbnail PNG
 * directly from the current video frame + chosen Reel Design header & Stellar watermark.
 */
export async function renderReelCoverThumbnailPng(options: {
  videoEl: HTMLVideoElement | null;
  title: string;
  examCategory: ExamCategory;
  brandName: string;
  logoUrl?: string | null;
  designId?: ReelDesignId;
}): Promise<Blob> {
  const designId = options.designId || 'stellar-classic';
  const palette = getDesignPalette(designId);
  const w = 1080;
  const h = 1920;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Backdrop gradient
  const bg = ctx.createRadialGradient(w / 2, h * 0.45, 80, w / 2, h * 0.5, 1100);
  if (palette.lightSurface) {
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(1, '#E2E8F0');
  } else {
    bg.addColorStop(0, '#132854');
    bg.addColorStop(0.55, '#091329');
    bg.addColorStop(1, '#050914');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // If video element has a decoded frame, draw blurred backdrop + centered lecture window
  const vid = options.videoEl;
  if (vid && vid.videoWidth > 0 && vid.videoHeight > 0 && vid.readyState >= 2) {
    ctx.save();
    ctx.filter = palette.lightSurface ? 'blur(26px) brightness(1.08)' : 'blur(28px) brightness(0.62)';
    const coverScale = Math.max(w / vid.videoWidth, h / vid.videoHeight);
    const bw = vid.videoWidth * coverScale;
    const bh = vid.videoHeight * coverScale;
    ctx.drawImage(vid, (w - bw) / 2, (h - bh) / 2, bw, bh);
    ctx.restore();

    const fitScale = Math.min(w / vid.videoWidth, (h * 0.5) / vid.videoHeight);
    const fw = vid.videoWidth * fitScale;
    const fh = vid.videoHeight * fitScale;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, (h - fh) / 2, w, fh);
    ctx.drawImage(vid, (w - fw) / 2, (h - fh) / 2, fw, fh);
  }

  // Render & composite exact Watermark + Header Banner PNGs onto cover
  const [wmBytes, hdrBytes] = await Promise.all([
    renderVideoWatermarkPng({
      width: w,
      height: h,
      brandName: options.brandName,
      logoUrl: options.logoUrl,
      opacity: 0.5,
      designId,
    }),
    renderHeaderBannerPng({
      width: w,
      title: options.title,
      examCategory: options.examCategory,
      brandName: options.brandName,
      logoUrl: options.logoUrl,
      designId,
    }),
  ]);

  const drawBytesOverlay = async (bytes: Uint8Array) => {
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const blob = new Blob([ab], { type: 'image/png' });
    const url = URL.createObjectURL(blob);
    try {
      const img = await loadImageFromUrl(url);
      if (img) ctx.drawImage(img, 0, 0);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  await drawBytesOverlay(wmBytes);
  await drawBytesOverlay(hdrBytes);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to export cover PNG'))),
      'image/png',
      0.95
    );
  });
}
