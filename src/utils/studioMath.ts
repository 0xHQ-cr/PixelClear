import { AspectPresetId, ColorAdjustments } from '../types/studio';

export interface Dimensions {
  width: number;
  height: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const PRESET_MAP: Record<Exclude<AspectPresetId, 'original'>, Dimensions> = {
  square: { width: 1080, height: 1080 },
  youtube: { width: 1920, height: 1080 },
  reels: { width: 1080, height: 1920 },
  id: { width: 1050, height: 1350 },
};

export function computeAspectDimensions(
  origWidth: number,
  origHeight: number,
  preset: AspectPresetId
): Dimensions {
  const safeW = Math.max(1, Math.round(origWidth));
  const safeH = Math.max(1, Math.round(origHeight));
  if (preset === 'original') {
    return { width: safeW, height: safeH };
  }
  return PRESET_MAP[preset];
}

export function computeContainRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  paddingRatio = 0
): Rect {
  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  const availW = Math.max(1, dstW * (1 - paddingRatio * 2));
  const availH = Math.max(1, dstH * (1 - paddingRatio * 2));
  const scale = Math.min(availW / safeSrcW, availH / safeSrcH);
  const width = safeSrcW * scale;
  const height = safeSrcH * scale;
  const x = (dstW - width) / 2;
  const y = (dstH - height) / 2;
  return { x, y, width, height };
}

export function computeCoverRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Rect {
  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  const scale = Math.max(dstW / safeSrcW, dstH / safeSrcH);
  const width = safeSrcW * scale;
  const height = safeSrcH * scale;
  const x = (dstW - width) / 2;
  const y = (dstH - height) / 2;
  return { x, y, width, height };
}

export function clampZoom(zoom: number, min = 0.5, max = 4.0): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(max, Math.max(min, Math.round(zoom * 100) / 100));
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildCanvasFilterString(adj: ColorAdjustments): string {
  const b = Math.max(10, adj.brightness);
  const c = Math.max(10, adj.contrast);
  const s = Math.max(0, adj.saturation);
  const parts = [`brightness(${b}%)`, `contrast(${c}%)`, `saturate(${s}%)`];
  if (adj.warmth > 0) {
    parts.push(`sepia(${Math.min(60, adj.warmth)}%)`);
  } else if (adj.warmth < 0) {
    parts.push(`hue-rotate(${Math.round(adj.warmth * 0.45)}deg)`);
  }
  return parts.join(' ');
}

export interface HistoryStack<T> {
  past: T[];
  present: T;
  future: T[];
}

export function createHistory<T>(initial: T): HistoryStack<T> {
  return { past: [], present: initial, future: [] };
}

export function pushHistory<T>(stack: HistoryStack<T>, next: T, maxDepth = 25): HistoryStack<T> {
  const nextPast = [...stack.past, stack.present].slice(-maxDepth);
  return {
    past: nextPast,
    present: next,
    future: [],
  };
}

export function undoHistory<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.past.length === 0) return stack;
  const previous = stack.past[stack.past.length - 1];
  return {
    past: stack.past.slice(0, -1),
    present: previous,
    future: [stack.present, ...stack.future],
  };
}

export function redoHistory<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.future.length === 0) return stack;
  const next = stack.future[0];
  return {
    past: [...stack.past, stack.present],
    present: next,
    future: stack.future.slice(1),
  };
}
