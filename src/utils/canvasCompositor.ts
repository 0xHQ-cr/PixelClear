import { MESH_GRADIENT_PRESETS } from '../config';
import { StudioProjectState, TextLayer } from '../types/studio';
import {
  buildCanvasFilterString,
  computeAspectDimensions,
  computeContainRect,
  computeCoverRect,
  Dimensions,
} from './studioMath';

export interface RenderCompositionOptions {
  targetCanvas: HTMLCanvasElement;
  originalImage: HTMLImageElement;
  maskCanvas: HTMLCanvasElement;
  customBgImage?: HTMLImageElement | null;
  state: StudioProjectState;
  scale?: number;
  maxDimension?: number;
}

function createMaskedSubjectCanvas(
  originalImage: HTMLImageElement,
  maskCanvas: HTMLCanvasElement,
  w: number,
  h: number
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(originalImage, 0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(maskCanvas, 0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

function createTintedSilhouetteCanvas(
  maskCanvas: HTMLCanvasElement,
  color: string,
  w: number,
  h: number
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(maskCanvas, 0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

function drawTextLayer(ctx: CanvasRenderingContext2D, layer: TextLayer, canvasW: number, canvasH: number): void {
  if (!layer.text.trim()) return;
  const minDim = Math.min(canvasW, canvasH);
  const pxSize = Math.max(12, Math.round((layer.fontSize / 100) * minDim));
  const cx = layer.x * canvasW;
  const cy = layer.y * canvasH;

  ctx.save();
  ctx.globalAlpha = layer.opacity;
  ctx.translate(cx, cy);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.font = `${layer.fontWeight} ${pxSize}px "${layer.fontFamily}", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (layer.shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = Math.max(4, pxSize * 0.14);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(2, pxSize * 0.06);
  }

  const lines = layer.text.split('\n');
  const lineHeight = pxSize * 1.15;
  const startY = -((lines.length - 1) * lineHeight) / 2;

  lines.forEach((line, idx) => {
    const yPos = startY + idx * lineHeight;
    if (layer.strokeWidth > 0) {
      ctx.lineWidth = layer.strokeWidth * (minDim / 600);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = layer.strokeColor;
      ctx.strokeText(line, 0, yPos);
    }
    ctx.fillStyle = layer.color;
    ctx.fillText(line, 0, yPos);
  });

  ctx.restore();
}

export function getOutputDimensions(
  origWidth: number,
  origHeight: number,
  state: StudioProjectState,
  scale = 1,
  maxDimension?: number
): Dimensions {
  const base = computeAspectDimensions(origWidth, origHeight, state.aspectPreset);
  let width = Math.round(base.width * scale);
  let height = Math.round(base.height * scale);

  if (maxDimension && Math.max(width, height) > maxDimension) {
    const ratio = maxDimension / Math.max(width, height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }
  return { width, height };
}

export function renderComposition({
  targetCanvas,
  originalImage,
  maskCanvas,
  customBgImage,
  state,
  scale = 1,
  maxDimension,
}: RenderCompositionOptions): Dimensions {
  const dims = getOutputDimensions(
    originalImage.naturalWidth,
    originalImage.naturalHeight,
    state,
    scale,
    maxDimension
  );
  const { width: W, height: H } = dims;

  if (targetCanvas.width !== W || targetCanvas.height !== H) {
    targetCanvas.width = W;
    targetCanvas.height = H;
  }

  const ctx = targetCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, W, H);

  const bgFilter = buildCanvasFilterString(state.backgroundAdjust);
  const subjFilter = buildCanvasFilterString(state.subjectAdjust);

  // 1. BACKGROUND LAYER
  if (state.background.mode === 'solid') {
    ctx.save();
    ctx.filter = bgFilter;
    ctx.fillStyle = state.background.solidColor;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  } else if (state.background.mode === 'gradient') {
    const preset =
      MESH_GRADIENT_PRESETS.find((g) => g.id === state.background.gradientId) ||
      MESH_GRADIENT_PRESETS[0];
    const rad = (preset.angle * Math.PI) / 180;
    const x0 = W / 2 - (Math.cos(rad) * W) / 2;
    const y0 = H / 2 - (Math.sin(rad) * H) / 2;
    const x1 = W / 2 + (Math.cos(rad) * W) / 2;
    const y1 = H / 2 + (Math.sin(rad) * H) / 2;
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const stop of preset.stops) {
      grad.addColorStop(stop.offset, stop.color);
    }
    ctx.save();
    ctx.filter = bgFilter;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  } else if (state.background.mode === 'image' && customBgImage) {
    const cover = computeCoverRect(customBgImage.naturalWidth, customBgImage.naturalHeight, W, H);
    ctx.save();
    ctx.filter = bgFilter;
    ctx.drawImage(customBgImage, cover.x, cover.y, cover.width, cover.height);
    ctx.restore();
  } else if (state.background.mode === 'bokeh') {
    const cover = computeCoverRect(originalImage.naturalWidth, originalImage.naturalHeight, W, H);
    const blurPx = Math.max(1, Math.round((state.background.bokehBlur / 1080) * Math.min(W, H)));
    ctx.save();
    ctx.filter = `${bgFilter} blur(${blurPx}px)`;
    // Slight overscan so blur never leaves transparent canvas edges
    const pad = blurPx * 2;
    ctx.drawImage(
      originalImage,
      cover.x - pad,
      cover.y - pad,
      cover.width + pad * 2,
      cover.height + pad * 2
    );
    ctx.restore();
  }

  // 2. TEXT BEHIND SUBJECT LAYER
  for (const layer of state.textLayers) {
    if (layer.placement === 'behind') {
      drawTextLayer(ctx, layer, W, H);
    }
  }

  // Compute subject placement rect inside canvas
  const padRatio = state.sticker.enabled || state.shadow.enabled ? 0.03 : 0;
  const subjRect = computeContainRect(
    originalImage.naturalWidth,
    originalImage.naturalHeight,
    W,
    H,
    state.aspectPreset === 'original' ? 0 : padRatio
  );

  // Work at subject draw size for crisp mask + sticker + shadow
  const sw = Math.max(1, Math.round(subjRect.width));
  const sh = Math.max(1, Math.round(subjRect.height));
  const subjectCanvas = createMaskedSubjectCanvas(originalImage, maskCanvas, sw, sh);

  // 3A. STUDIO DROP SHADOW LAYER
  if (state.shadow.enabled) {
    const scaleFactor = Math.min(W, H) / 1080;
    ctx.save();
    ctx.globalAlpha = state.shadow.opacity;
    ctx.shadowColor = state.shadow.color;
    ctx.shadowBlur = Math.max(1, state.shadow.blur * scaleFactor);
    ctx.shadowOffsetX = state.shadow.offsetX * scaleFactor;
    ctx.shadowOffsetY = state.shadow.offsetY * scaleFactor;
    // Draw offscreen silhouette offset far enough or directly with shadow
    ctx.drawImage(subjectCanvas, subjRect.x, subjRect.y, subjRect.width, subjRect.height);
    ctx.restore();
  }

  // 3B. YOUTUBE STICKER BORDER (SMOOTH RADIAL ALPHA DILATION)
  if (state.sticker.enabled && state.sticker.thickness > 0) {
    const scaleFactor = Math.min(W, H) / 1080;
    const radius = Math.max(1, state.sticker.thickness * scaleFactor);
    const silhouette = createTintedSilhouetteCanvas(maskCanvas, state.sticker.color, sw, sh);
    const steps = 16;
    ctx.save();
    for (let i = 0; i < steps; i++) {
      const angle = (i * 2 * Math.PI) / steps;
      const dx = Math.cos(angle) * radius;
      const dy = Math.sin(angle) * radius;
      ctx.drawImage(silhouette, subjRect.x + dx, subjRect.y + dy, subjRect.width, subjRect.height);
    }
    // Inner pass at 50% radius to guarantee solid gapless stroke even for thick borders
    if (radius > 6) {
      for (let i = 0; i < 8; i++) {
        const angle = (i * 2 * Math.PI) / 8;
        ctx.drawImage(
          silhouette,
          subjRect.x + Math.cos(angle) * (radius * 0.5),
          subjRect.y + Math.sin(angle) * (radius * 0.5),
          subjRect.width,
          subjRect.height
        );
      }
    }
    ctx.restore();
  }

  // 4. SUBJECT CUTOUT LAYER
  ctx.save();
  ctx.filter = subjFilter;
  ctx.drawImage(subjectCanvas, subjRect.x, subjRect.y, subjRect.width, subjRect.height);
  ctx.restore();

  // 5. FOREGROUND TEXT LAYER
  for (const layer of state.textLayers) {
    if (layer.placement === 'front') {
      drawTextLayer(ctx, layer, W, H);
    }
  }

  return dims;
}

export function cloneCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement('canvas');
  copy.width = src.width;
  copy.height = src.height;
  const ctx = copy.getContext('2d')!;
  ctx.drawImage(src, 0, 0);
  return copy;
}
