import QRCode from 'qrcode';
import { localizeModeFull, localizePieceTitle, STRINGS, type Lang } from './i18n';
import { getDefaultInstrument } from './instruments';
import { PianoStage } from './visualizer';
import type { InstrumentId, ModeSpec, ModeTheme, Piece, PieceTimeline } from './types';

export interface ShareCardPayload {
  scope: 'result';
  lang: Lang;
  brand: string;
  piece: Piece;
  instrument: InstrumentId;
  modeIndex: number;
  mode: ModeSpec;
  autoMorph: boolean;
  timeline: PieceTimeline | null;
  timeSec: number;
  url: string;
  qrUrl: string;
}

const INK = '#2b2438';
const THEME_COLORS: Record<ModeTheme, { accent: string; soft: string; badgeInk: string }> = {
  major: { accent: '#ffae2b', soft: '#fff0c7', badgeInk: '#2b2438' },
  minor: { accent: '#4a8df8', soft: '#dcebff', badgeInk: '#ffffff' },
  harmonic: { accent: '#6e62e8', soft: '#e5e2ff', badgeInk: '#ffffff' }
};

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawBrandPianoIcon(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, accent: string) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 40;
  ctx.scale(s, s);
  ctx.fillStyle = accent;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  roundRect(ctx, 2.5, 4, 35, 32, 9);
  ctx.fill();
  ctx.stroke();

  const whites = [7.5, 14, 20.5, 27];
  const widths = [6.5, 6.5, 6.5, 5.5];
  ctx.fillStyle = '#fffdf8';
  ctx.lineWidth = 1.8;
  whites.forEach((wx, i) => {
    roundRect(ctx, wx, 12, widths[i], 18.5, 2);
    ctx.fill();
    ctx.stroke();
  });
  ctx.fillStyle = INK;
  [11.8, 18.4, 24.8].forEach((bx) => {
    roundRect(ctx, bx, 12, 4.4, 11, 1.4);
    ctx.fill();
  });
  ctx.restore();
}

function drawCartoonMascot(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, theme: ModeTheme) {
  ctx.save();
  ctx.translate(cx, cy);
  const scale = radius / 22;
  ctx.scale(scale, scale);

  if (theme === 'major') {
    // Sun rays
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 17, Math.sin(a) * 17);
      ctx.lineTo(Math.cos(a) * 20.5, Math.sin(a) * 20.5);
      ctx.stroke();
    }
    // Face
    ctx.fillStyle = '#ffd15c';
    ctx.beginPath();
    ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Rosy cheeks
    ctx.fillStyle = 'rgba(255, 143, 143, 0.85)';
    ctx.beginPath();
    ctx.ellipse(-7.5, 2.2, 2.6, 1.6, 0, 0, Math.PI * 2);
    ctx.ellipse(7.5, 2.2, 2.6, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Laughing eyes
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(-5.5, -0.8, 2.2, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(5.5, -0.8, 2.2, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    // Open happy grin
    ctx.fillStyle = '#ff736a';
    ctx.beginPath();
    ctx.moveTo(-4.8, 2.8);
    ctx.bezierCurveTo(-3.6, 6.8, 3.6, 6.8, 4.8, 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (theme === 'minor') {
    // Sad raincloud creature
    ctx.fillStyle = '#a8cbff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 2, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cloud hat
    ctx.fillStyle = '#dcebff';
    ctx.beginPath();
    ctx.arc(-4.5, -11.5, 4.2, 0, Math.PI * 2);
    ctx.arc(1.5, -13.2, 5, 0, Math.PI * 2);
    ctx.arc(6.8, -11, 3.6, 0, Math.PI * 2);
    ctx.fill();
    roundRect(ctx, -9.5, -13.5, 19, 5.5, 2.8);
    ctx.fill();
    ctx.stroke();
    // Worried brows & teary eyes
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -2.5);
    ctx.lineTo(-4.2, -4);
    ctx.moveTo(8, -2.5);
    ctx.lineTo(4.2, -4);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-5.2, 1.2, 2.1, 0, Math.PI * 2);
    ctx.arc(5.2, 1.2, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-4.6, 0.5, 0.7, 0, Math.PI * 2);
    ctx.arc(5.8, 0.5, 0.7, 0, Math.PI * 2);
    ctx.fill();
    // Teardrop
    ctx.fillStyle = '#4a8df8';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(7.4, 3.5);
    ctx.quadraticCurveTo(9.4, 6.8, 7.4, 8.2);
    ctx.quadraticCurveTo(5.4, 6.8, 7.4, 3.5);
    ctx.fill();
    ctx.stroke();
    // Sad mouth
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 10.2, 4.2, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
  } else {
    // Cool midnight spirit
    ctx.fillStyle = '#6e62e8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, 11);
    ctx.lineTo(-5.5, 6.5);
    ctx.lineTo(0, 9);
    ctx.lineTo(5.5, 6.5);
    ctx.lineTo(11, 11);
    ctx.lineTo(0, 15.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Face
    ctx.fillStyle = '#d8d3ff';
    ctx.beginPath();
    ctx.arc(0, 0.5, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Half-lidded cool eyes
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-5.2, -0.8, 2.5, 0, Math.PI);
    ctx.arc(5.2, -0.8, 2.5, 0, Math.PI);
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8.5, -0.8);
    ctx.lineTo(-2, -0.8);
    ctx.moveTo(2, -0.8);
    ctx.lineTo(8.5, -0.8);
    ctx.stroke();
    // Cool smirk
    ctx.beginPath();
    ctx.moveTo(-3.2, 5.8);
    ctx.quadraticCurveTo(0.8, 6.6, 3.4, 4.6);
    ctx.stroke();
  }

  ctx.restore();
}

export function buildShareUrls(
  pieceId: string,
  modeId: string,
  autoMorph: boolean,
  lang: Lang = 'zh',
  instrument?: InstrumentId
): { url: string; qrUrl: string } {
  const base = new URL(window.location.href);
  base.search = '';
  base.hash = '';
  base.searchParams.set('piece', pieceId);
  base.searchParams.set('mode', modeId);
  if (instrument && instrument !== getDefaultInstrument(pieceId)) {
    base.searchParams.set('inst', instrument);
  }
  if (autoMorph) base.searchParams.set('auto', '1');
  if (lang === 'en') base.searchParams.set('lang', 'en');
  const url = base.toString();

  const qr = new URL(url);
  qr.searchParams.set('utm_source', 'share_card');
  qr.searchParams.set('utm_medium', 'qr');
  return { url, qrUrl: qr.toString() };
}

export async function renderShareCardCanvas(payload: ShareCardPayload): Promise<HTMLCanvasElement> {
  const W = 1080;
  const H = 1360;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const theme = THEME_COLORS[payload.mode.theme];
  const t = STRINGS[payload.lang];
  const pieceTitle = localizePieceTitle(payload.piece.id, payload.piece.title, payload.lang);
  const modeName = localizeModeFull(payload.mode.name, payload.lang);
  const origModeName = localizeModeFull(payload.piece.modes[0].name, payload.lang);
  const fontSans =
    payload.lang === 'en'
      ? '-apple-system, BlinkMacSystemFont, "SF Pro Rounded", "Segoe UI", "Helvetica Neue", Arial, sans-serif'
      : '"PingFang SC", "Hiragino Maru Gothic ProN", "Fredoka", system-ui, sans-serif';
  const fontMono = '"SF Mono", ui-monospace, Menlo, Consolas, monospace';

  // 1. Warm cream storybook sketchbook background with soft dot pattern
  ctx.fillStyle = '#fbf6ec';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(43, 36, 56, 0.075)';
  for (let gx = 24; gx < W; gx += 32) {
    for (let gy = 24; gy < H; gy += 32) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Outer cartoon card shell with bold ink border & offset drop shadow
  const pad = 44;
  const cardW = W - pad * 2;
  const cardH = H - pad * 2;
  ctx.fillStyle = INK;
  roundRect(ctx, pad + 8, pad + 10, cardW, cardH, 34);
  ctx.fill();
  ctx.fillStyle = '#fffdf8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  roundRect(ctx, pad, pad, cardW, cardH, 34);
  ctx.fill();
  ctx.stroke();

  // 3. Card Header: Brand icon + "大调转小调" + Mode/Auto pill
  const innerX = pad + 44;
  const innerW = cardW - 88;
  drawBrandPianoIcon(ctx, innerX, pad + 38, 60, theme.accent);

  ctx.fillStyle = INK;
  ctx.font = `800 36px ${fontSans}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(payload.brand, innerX + 76, pad + 69);

  // Top-right mood pill
  const moodLabel = t.moodLabels[payload.mode.theme];
  const pillText = payload.autoMorph ? t.cardAutoBadge(moodLabel) : moodLabel;
  ctx.font = `700 24px ${fontSans}`;
  const pillW = Math.min(430, ctx.measureText(pillText).width + 48);
  const pillX = innerX + innerW - pillW;
  const pillY = pad + 44;
  ctx.fillStyle = theme.soft;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  roundRect(ctx, pillX, pillY, pillW, 50, 25);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(pillText, pillX + pillW / 2, pillY + 26);
  ctx.textAlign = 'left';

  // 4. High-Res Live Piano Roll + Keyboard Snapshot (re-rendered cleanly offscreen!)
  const stageY = pad + 126;
  const stageH = 440;
  const artCanvas = document.createElement('canvas');
  artCanvas.style.width = `${innerW}px`;
  artCanvas.style.height = `${stageH}px`;
  // Provide an explicit size via getBoundingClientRect shim for offscreen render
  artCanvas.getBoundingClientRect = () =>
    ({
      width: innerW,
      height: stageH,
      top: 0,
      left: 0,
      right: innerW,
      bottom: stageH,
      x: 0,
      y: 0,
      toJSON: () => ({})
    }) as DOMRect;
  const offStage = new PianoStage(artCanvas, () => {});
  const snapTime = payload.timeSec > 1.2 ? payload.timeSec : Math.min(payload.piece.duration * 0.28, 12.0);
  if (payload.timeline) {
    offStage.setPiece(payload.timeline, payload.piece.tonicPc, payload.modeIndex, payload.mode);
  }
  offStage.render(snapTime, false);
  offStage.destroy();

  // Clip stage into rounded cartoon box
  ctx.save();
  roundRect(ctx, innerX, stageY, innerW, stageH, 24);
  ctx.clip();
  ctx.drawImage(artCanvas, innerX, stageY, innerW, stageH);
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  roundRect(ctx, innerX, stageY, innerW, stageH, 24);
  ctx.stroke();

  // 5. Result Section: Cartoon Mascot + Piece Title + Mode Transformation
  const infoY = stageY + stageH + 62;
  drawCartoonMascot(ctx, innerX + 54, infoY + 34, 52, payload.mode.theme);

  ctx.fillStyle = INK;
  ctx.font = `800 56px ${fontSans}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(pieceTitle, innerX + 130, infoY + 30, innerW - 140);

  const modeLine =
    payload.modeIndex === 0
      ? t.cardOriginalPrefix(modeName)
      : `${origModeName}  →  ${modeName}`;
  ctx.fillStyle = '#5c5370';
  ctx.font = `700 28px ${fontSans}`;
  ctx.fillText(modeLine, innerX + 130, infoY + 74, innerW - 140);

  // 6. 7-Degree Scale Transformation Row
  const scaleY = infoY + 114;
  const cellGap = 12;
  const cellW = (innerW - cellGap * 6) / 7;
  const cellH = 104;
  const degrees = payload.mode.formula.split(' · ');
  const origPitches = payload.piece.modes[0].scalePitches;

  payload.mode.scalePitches.forEach((pitch, i) => {
    const cx = innerX + i * (cellW + cellGap);
    const changed = payload.mode.changedDegrees.includes(i);

    ctx.fillStyle = INK;
    roundRect(ctx, cx, scaleY + 4, cellW, cellH, 16);
    ctx.fill();

    ctx.fillStyle = changed ? theme.soft : '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRect(ctx, cx, scaleY, cellW, cellH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = changed ? INK : '#685f7a';
    ctx.font = `700 24px ${fontMono}`;
    ctx.fillText(degrees[i] ?? String(i + 1), cx + cellW / 2, scaleY + 34);

    ctx.fillStyle = INK;
    ctx.font = `700 ${changed ? 23 : 26}px ${fontMono}`;
    const origPitch = (origPitches[i] ?? '').split('/')[0];
    const pitchLabel = changed ? `${origPitch}→${pitch}` : pitch;
    ctx.fillText(pitchLabel, cx + cellW / 2, scaleY + 72, cellW - 12);
  });
  ctx.textAlign = 'left';

  // One-line summary description
  const descY = scaleY + cellH + 46;
  ctx.fillStyle = '#685f7a';
  ctx.font = `600 25px ${fontSans}`;
  ctx.textBaseline = 'middle';
  const desc = payload.autoMorph ? t.cardAutoDesc : t.cardManualDesc;
  ctx.fillText(desc, innerX, descY, innerW);

  // 7. Footer QR Bar
  const footY = H - pad - 244;
  const footH = 244;
  ctx.save();
  roundRect(ctx, pad + 2, footY, cardW - 4, footH - 2, 30);
  ctx.clip();
  ctx.fillStyle = theme.soft;
  ctx.fillRect(pad, footY, cardW, footH);
  ctx.restore();

  // Horizontal divider above footer
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(pad, footY);
  ctx.lineTo(pad + cardW, footY);
  ctx.stroke();

  // Left text inside footer
  ctx.fillStyle = INK;
  ctx.font = `800 34px ${fontSans}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(t.cardScanTitle, innerX, footY + 96);

  ctx.fillStyle = '#5a516e';
  ctx.font = `600 24px ${fontSans}`;
  ctx.fillText(t.cardScanSub(pieceTitle, t.instrumentCardLabels[payload.instrument]), innerX, footY + 142, innerW - 220);

  ctx.fillStyle = '#685f7a';
  ctx.font = `600 20px ${fontMono}`;
  const cleanDisplayUrl = payload.url.replace(/^https?:\/\//, '');
  ctx.fillText(cleanDisplayUrl, innerX, footY + 188, innerW - 220);

  // Right scannable QR Code rendered cleanly onto offscreen canvas
  const qrSize = 180;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, payload.qrUrl, {
    width: qrSize,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: INK, light: '#ffffff' }
  });
  const qrX = innerX + innerW - qrSize - 6;
  const qrY = footY + (footH - qrSize) / 2;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  roundRect(ctx, qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 16);
  ctx.fill();
  ctx.stroke();
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  return canvas;
}

export interface ShareDialogController {
  open: (payload: ShareCardPayload) => Promise<void>;
}

export function setupShareDialog(): ShareDialogController {
  const dialog = document.getElementById('shareDialog') as HTMLDialogElement;
  const titleEl = document.getElementById('shareDialogTitle') as HTMLHeadingElement;
  const closeBtn = document.getElementById('closeShareBtn') as HTMLButtonElement;
  const previewImg = document.getElementById('sharePreview') as HTMLImageElement;
  const statusEl = document.getElementById('shareStatus') as HTMLParagraphElement;
  const urlInput = document.getElementById('shareUrlInput') as HTMLInputElement;
  const downloadBtn = document.getElementById('downloadCardBtn') as HTMLAnchorElement;
  const nativeBtn = document.getElementById('nativeShareBtn') as HTMLButtonElement;
  const copyBtn = document.getElementById('copyLinkBtn') as HTMLButtonElement;

  let revision = 0;
  let currentLang: Lang = 'zh';
  let currentUrl = '';
  let currentPieceId = '';
  let currentPieceTitle = '';
  let currentFile: File | null = null;
  let objectUrl = '';

  const track = (event: string) => {
    window.umami?.track?.(event, { scope: 'result', result_id: currentPieceId, format: 'png' });
  };

  const close = () => {
    if (dialog.open) dialog.close();
  };

  closeBtn.addEventListener('click', close);
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });

  copyBtn.addEventListener('click', async () => {
    const t = STRINGS[currentLang];
    let copied = false;
    try {
      await navigator.clipboard.writeText(currentUrl);
      copied = true;
    } catch {
      urlInput.focus();
      urlInput.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
    }
    statusEl.textContent = copied ? t.shareCopied : t.shareCopyFallback;
    if (copied) track('share_link_copy');
  });

  downloadBtn.addEventListener('click', () => {
    track('share_card_download');
    statusEl.textContent = STRINGS[currentLang].shareDownloading;
  });

  nativeBtn.addEventListener('click', async () => {
    if (!currentFile) return;
    const t = STRINGS[currentLang];
    try {
      await navigator.share({
        files: [currentFile],
        title: t.brand,
        text: t.shareNativeText(currentPieceTitle),
        url: currentUrl
      });
      track('share_card_native');
      statusEl.textContent = t.shareNativeSuccess;
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      statusEl.textContent = name === 'AbortError' ? t.shareNativeCancelled : t.shareNativeUnsupported;
    }
  });

  async function open(payload: ShareCardPayload) {
    const token = ++revision;
    currentLang = payload.lang;
    const t = STRINGS[currentLang];
    const pieceTitle = localizePieceTitle(payload.piece.id, payload.piece.title, currentLang);
    const modeName = localizeModeFull(payload.mode.name, currentLang);
    currentUrl = payload.url;
    currentPieceId = payload.piece.id;
    currentPieceTitle = pieceTitle;
    currentFile = null;

    titleEl.textContent = t.shareDialogTitle;
    closeBtn.setAttribute('aria-label', t.shareCloseAria);
    urlInput.setAttribute('aria-label', t.shareUrlAria);
    downloadBtn.textContent = t.downloadPng;
    nativeBtn.textContent = t.nativeShare;
    copyBtn.textContent = t.copyLink;
    urlInput.value = payload.url;
    track('share_card_open');

    statusEl.textContent = t.shareGenerating;
    previewImg.hidden = true;
    downloadBtn.hidden = true;
    nativeBtn.hidden = true;
    downloadBtn.removeAttribute('href');

    if (objectUrl) {
      const stale = objectUrl;
      window.setTimeout(() => URL.revokeObjectURL(stale), 60000);
      objectUrl = '';
    }

    if (!dialog.open) dialog.showModal();

    try {
      await document.fonts.ready;
      if (token !== revision) return;
      const canvas = await renderShareCardCanvas(payload);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (token !== revision) return;
      if (!blob) throw new Error('PNG encoding failed');

      objectUrl = URL.createObjectURL(blob);
      const filename = `${pieceTitle} - ${modeName} - ${t.brand}.png`;
      previewImg.src = objectUrl;
      previewImg.alt = `${pieceTitle} (${modeName}) — ${t.brand}`;
      downloadBtn.href = objectUrl;
      downloadBtn.download = filename;

      previewImg.hidden = false;
      downloadBtn.hidden = false;
      statusEl.textContent = t.shareReady;

      if (typeof File === 'function' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
        const file = new File([blob], filename, { type: 'image/png' });
        try {
          if (navigator.canShare({ files: [file] })) {
            currentFile = file;
            nativeBtn.hidden = false;
          }
        } catch {
          nativeBtn.hidden = true;
        }
      }
    } catch {
      if (token === revision) {
        statusEl.textContent = t.shareFailed;
      }
    }
  }

  return { open };
}
