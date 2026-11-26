import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { BRAND_CONFIG } from '../config';
import { getTranslations } from '../i18n';
import { ExportFormat, LanguageCode, StudioProjectState } from '../types/studio';
import { renderComposition } from '../utils/canvasCompositor';
import { formatFileSize } from '../utils/studioMath';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  lang: LanguageCode;
  originalImage: HTMLImageElement;
  maskCanvas: HTMLCanvasElement;
  customBgImage: HTMLImageElement | null;
  projectState: StudioProjectState;
  fileNameBase: string;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  lang,
  originalImage,
  maskCanvas,
  customBgImage,
  projectState,
  fileNameBase,
}) => {
  const t = getTranslations(lang);
  const [format, setFormat] = useState<ExportFormat>('image/png');
  const [quality, setQuality] = useState<number>(92);
  const [scale, setScale] = useState<1 | 2>(1);
  const [estimatedBytes, setEstimatedBytes] = useState<number>(0);
  const [outputDims, setOutputDims] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setIsGenerating(true);

    const timer = setTimeout(() => {
      const offscreen = document.createElement('canvas');
      const dims = renderComposition({
        targetCanvas: offscreen,
        originalImage,
        maskCanvas,
        customBgImage,
        state: projectState,
        scale,
        maxDimension: scale === 2 ? 4096 : 2560,
      });

      offscreen.toBlob(
        (blob) => {
          if (cancelled) return;
          setOutputDims(dims);
          setEstimatedBytes(blob ? blob.size : 0);
          setIsGenerating(false);
        },
        format,
        format === 'image/png' ? undefined : quality / 100
      );
    }, 80);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, format, quality, scale, originalImage, maskCanvas, customBgImage, projectState]);

  if (!open) return null;

  const handleDownload = () => {
    const offscreen = document.createElement('canvas');
    renderComposition({
      targetCanvas: offscreen,
      originalImage,
      maskCanvas,
      customBgImage,
      state: projectState,
      scale,
      maxDimension: scale === 2 ? 4096 : 2560,
    });

    offscreen.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
        a.href = url;
        a.download = `${fileNameBase || 'pixelclear-studio'}.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      },
      format,
      format === 'image/png' ? undefined : quality / 100
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm"
    >
      <div className="apple-card rounded-3xl w-full max-w-md p-6 relative">
        <div className="flex items-center justify-between mb-5">
          <h2 id="export-modal-title" className="text-lg font-bold text-[#1D1D1F]">
            {t.exportTitle}
          </h2>
          <button
            type="button"
            aria-label={t.exportClose}
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-black/[0.05] hover:bg-black/[0.1] flex items-center justify-center text-[#6E6E73] hover:text-[#1D1D1F] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Format Segmented Control */}
        <div className="mb-4">
          <label className="block text-xs font-semibold text-[#6E6E73] mb-2">
            {t.exportFormat}
          </label>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F5F5F7] border border-black/[0.04]">
            {(
              [
                { id: 'image/png', label: 'PNG' },
                { id: 'image/webp', label: 'WebP' },
                { id: 'image/jpeg', label: 'JPG' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFormat(opt.id)}
                className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                  format === opt.id
                    ? 'bg-white text-[#1D1D1F] shadow-sm'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quality Slider (for WebP / JPG) */}
        {format !== 'image/png' && (
          <div className="mb-4">
            <div className="flex items-center justify-between text-xs font-semibold mb-2">
              <span className="text-[#6E6E73]">{t.exportQuality}</span>
              <span className="font-mono-tabular text-[#1D1D1F]">{quality}%</span>
            </div>
            <input
              type="range"
              min={15}
              max={100}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="apple-slider"
            />
          </div>
        )}

        {/* Scale 1x / 2x */}
        <div className="mb-5">
          <label className="block text-xs font-semibold text-[#6E6E73] mb-2">
            {t.exportScale}
          </label>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F5F5F7] border border-black/[0.04]">
            {([1, 2] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScale(s)}
                className={`py-2 text-xs font-semibold rounded-lg transition-all font-mono-tabular ${
                  scale === s
                    ? 'bg-white text-[#1D1D1F] shadow-sm'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>

        {/* Live Dimensions & Estimated File Size */}
        <div className="rounded-2xl bg-[#F5F5F7] border border-black/[0.05] p-3.5 mb-5 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-[#6E6E73]">{t.exportDimensions}</div>
            <div className="text-sm font-semibold font-mono-tabular text-[#1D1D1F] mt-0.5">
              {outputDims.width} × {outputDims.height} px
            </div>
          </div>
          <div className="text-end">
            <div className="text-[11px] text-[#6E6E73]">{t.exportEstimatedSize}</div>
            <div
              data-testid="export-estimated-size"
              className="text-sm font-bold font-mono-tabular text-[#0D9488] mt-0.5"
            >
              {isGenerating ? '...' : formatFileSize(estimatedBytes)}
            </div>
          </div>
        </div>

        {/* Compact Sponsor Slot inside Export Modal */}
        {BRAND_CONFIG.enableAds && (
          <div className="rounded-2xl bg-[#F5F5F7]/70 border border-black/[0.05] px-3.5 py-2.5 mb-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#6E6E73]">{t.sponsorLabel}</div>
              <div className="text-xs font-medium text-[#1D1D1F] truncate">{t.sponsorHeadline}</div>
            </div>
            <span className="text-[11px] font-semibold text-[#0D9488] shrink-0">
              {lang === 'ar' ? BRAND_CONFIG.sponsorTagAr : BRAND_CONFIG.sponsorTagEn}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={handleDownload}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold shadow-sm active:scale-[0.98] transition-all"
        >
          <Download className="w-4 h-4" />
          <span>{t.exportDownloadBtn}</span>
        </button>
      </div>
    </div>
  );
};
