import samplePortraitImg from './assets/images/sample_portrait_1795725468955.jpg';
import sampleProductImg from './assets/images/sample_product_1795725468619.jpg';
import sampleSneakerImg from './assets/images/sample_sneaker_1795725468678.jpg';
import { AspectPresetId, ColorAdjustments, StudioProjectState } from './types/studio';

export const BRAND_CONFIG = {
  nameAr: 'PixelClear',
  nameEn: 'PixelClear',
  logoUrl: './assets/aistudio/Gemini_Generated_Image_jl7dfgjl7dfgjl7d_aba5e3b3.jpeg',
  accentColor: '#0D9488',
  slateColor: '#1E293B',
  enableAds: true,
  sponsorBannerUrl: '#showcase',
  sponsorTagEn: 'Studio Partner',
  sponsorTagAr: 'شريك الإبداع',
};

export interface SamplePhoto {
  id: string;
  url: string;
  labelKey: 'samplePortrait' | 'sampleProduct' | 'sampleSneaker';
}

export const SAMPLE_PHOTOS: SamplePhoto[] = [
  {
    id: 'sample-portrait',
    url: samplePortraitImg,
    labelKey: 'samplePortrait',
  },
  {
    id: 'sample-product',
    url: sampleProductImg,
    labelKey: 'sampleProduct',
  },
  {
    id: 'sample-sneaker',
    url: sampleSneakerImg,
    labelKey: 'sampleSneaker',
  },
];

export const SOLID_COLOR_PRESETS = [
  { id: 'amazon-white', hex: '#FFFFFF', labelKey: 'presetWhite' as const },
  { id: 'apple-gray', hex: '#F5F5F7', labelKey: 'presetGray' as const },
  { id: 'warm-beige', hex: '#EFECE6', labelKey: 'presetBeige' as const },
  { id: 'obsidian', hex: '#1D1D1F', labelKey: 'presetBlack' as const },
  { id: 'emerald-studio', hex: '#0D9488', labelKey: 'presetTeal' as const },
  { id: 'sky-frost', hex: '#E0F2FE', labelKey: 'presetSky' as const },
  { id: 'terracotta', hex: '#D97757', labelKey: 'presetCoral' as const },
  { id: 'sage-mist', hex: '#D1DFD8', labelKey: 'presetSage' as const },
];

export interface MeshGradientPreset {
  id: string;
  css: string;
  stops: Array<{ offset: number; color: string }>;
  angle: number;
}

export const MESH_GRADIENT_PRESETS: MeshGradientPreset[] = [
  {
    id: 'porcelain-mist',
    css: 'linear-gradient(135deg, #F8FAFC 0%, #E2E8F0 50%, #CBD5E1 100%)',
    stops: [
      { offset: 0, color: '#F8FAFC' },
      { offset: 0.5, color: '#E2E8F0' },
      { offset: 1, color: '#CBD5E1' },
    ],
    angle: 135,
  },
  {
    id: 'emerald-aurora',
    css: 'linear-gradient(135deg, #0F172A 0%, #0D9488 60%, #99F6E4 100%)',
    stops: [
      { offset: 0, color: '#0F172A' },
      { offset: 0.6, color: '#0D9488' },
      { offset: 1, color: '#99F6E4' },
    ],
    angle: 135,
  },
  {
    id: 'warm-sand',
    css: 'linear-gradient(135deg, #FAF5EF 0%, #E7D7C1 55%, #C9AD88 100%)',
    stops: [
      { offset: 0, color: '#FAF5EF' },
      { offset: 0.55, color: '#E7D7C1' },
      { offset: 1, color: '#C9AD88' },
    ],
    angle: 135,
  },
  {
    id: 'alpine-slate',
    css: 'linear-gradient(145deg, #1E293B 0%, #334155 55%, #64748B 100%)',
    stops: [
      { offset: 0, color: '#1E293B' },
      { offset: 0.55, color: '#334155' },
      { offset: 1, color: '#64748B' },
    ],
    angle: 145,
  },
  {
    id: 'sunset-amber',
    css: 'linear-gradient(135deg, #FFF7ED 0%, #FDBA74 50%, #EA580C 100%)',
    stops: [
      { offset: 0, color: '#FFF7ED' },
      { offset: 0.5, color: '#FDBA74' },
      { offset: 1, color: '#EA580C' },
    ],
    angle: 135,
  },
  {
    id: 'nordic-blue',
    css: 'linear-gradient(135deg, #EFF6FF 0%, #BFDBFE 50%, #2563EB 100%)',
    stops: [
      { offset: 0, color: '#EFF6FF' },
      { offset: 0.5, color: '#BFDBFE' },
      { offset: 1, color: '#2563EB' },
    ],
    angle: 135,
  },
];

export const ASPECT_RATIO_PRESETS: Array<{
  id: AspectPresetId;
  width?: number;
  height?: number;
  ratioLabel: string;
}> = [
  { id: 'original', ratioLabel: 'Auto' },
  { id: 'square', width: 1080, height: 1080, ratioLabel: '1:1' },
  { id: 'youtube', width: 1920, height: 1080, ratioLabel: '16:9' },
  { id: 'reels', width: 1080, height: 1920, ratioLabel: '9:16' },
  { id: 'id', width: 1050, height: 1350, ratioLabel: '3.5×4.5' },
];

export const STUDIO_FONTS = [
  { id: 'Cairo', label: 'Cairo (عربي / Latin)' },
  { id: 'Tajawal', label: 'Tajawal (عربي عصري)' },
  { id: 'Readex Pro', label: 'Readex Pro (عربي هندسي)' },
  { id: 'Anton', label: 'Anton (Display Impact)' },
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans' },
  { id: 'Playfair Display', label: 'Playfair Display (Editorial)' },
];

export const DEFAULT_ADJUSTMENTS: ColorAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
};

export const createInitialProjectState = (): StudioProjectState => ({
  background: {
    mode: 'transparent',
    solidColor: '#FFFFFF',
    gradientId: 'porcelain-mist',
    customImageUrl: null,
    bokehBlur: 16,
  },
  textLayers: [],
  sticker: {
    enabled: false,
    thickness: 14,
    color: '#FFFFFF',
  },
  shadow: {
    enabled: false,
    offsetX: 0,
    offsetY: 20,
    blur: 32,
    opacity: 0.35,
    color: '#0F172A',
  },
  subjectAdjust: { ...DEFAULT_ADJUSTMENTS },
  backgroundAdjust: { ...DEFAULT_ADJUSTMENTS },
  aspectPreset: 'original',
});
