export type LanguageCode = 'ar' | 'en' | 'pt' | 'fr';

export type StudioMode = 'single' | 'batch';

export type AiEngineId = 'rmbg' | 'imgly' | 'cloud';

export type InspectorTab = 'background' | 'text' | 'effects' | 'brush' | 'adjust';

export type BackgroundMode = 'transparent' | 'solid' | 'gradient' | 'image' | 'bokeh';

export type AspectPresetId = 'original' | 'square' | 'youtube' | 'reels' | 'id';

export type ExportFormat = 'image/png' | 'image/webp' | 'image/jpeg';

export interface TextLayer {
  id: string;
  text: string;
  placement: 'behind' | 'front';
  fontFamily: string;
  fontSize: number; // relative % of min(canvasW, canvasH), e.g., 14 = 14%
  fontWeight: number;
  color: string;
  strokeColor: string;
  strokeWidth: number;
  shadow: boolean;
  rotation: number; // degrees -45 to 45
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  opacity: number; // 0..1
}

export interface StickerStrokeSettings {
  enabled: boolean;
  thickness: number; // px relative to 1080px base
  color: string;
}

export interface DropShadowSettings {
  enabled: boolean;
  offsetX: number;
  offsetY: number;
  blur: number;
  opacity: number;
  color: string;
}

export interface ColorAdjustments {
  brightness: number; // 50..150 (100 default)
  contrast: number; // 50..150 (100 default)
  saturation: number; // 0..200 (100 default)
  warmth: number; // -50..50 (0 default)
}

export interface BrushSettings {
  mode: 'erase' | 'restore';
  size: number; // 8..120
  feather: number; // 0..100
}

export interface BackgroundSettings {
  mode: BackgroundMode;
  solidColor: string;
  gradientId: string;
  customImageUrl: string | null;
  bokehBlur: number; // 2..40
}

export interface StudioProjectState {
  background: BackgroundSettings;
  textLayers: TextLayer[];
  sticker: StickerStrokeSettings;
  shadow: DropShadowSettings;
  subjectAdjust: ColorAdjustments;
  backgroundAdjust: ColorAdjustments;
  aspectPreset: AspectPresetId;
}

export interface AiProgressState {
  active: boolean;
  engine: AiEngineId;
  phase: 'idle' | 'loading-model' | 'loading-cached' | 'inferring' | 'fallback' | 'done' | 'error';
  percent: number;
  loadedMB?: number;
  totalMB?: number;
  message?: string;
}

export interface BatchItem {
  id: string;
  fileName: string;
  originalUrl: string;
  width: number;
  height: number;
  status: 'queued' | 'processing' | 'done' | 'error';
  progress: number;
  cutoutCanvas?: HTMLCanvasElement;
  previewUrl?: string;
  engineUsed?: AiEngineId;
  errorMessage?: string;
}

export interface BatchGlobalConfig {
  bgMode: 'transparent' | 'solid';
  solidColor: string;
  aspectPreset: AspectPresetId;
  watermarkText: string;
}
