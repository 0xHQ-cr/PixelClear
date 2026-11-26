import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  CheckCircle2,
  Download,
  FolderArchive,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { ASPECT_RATIO_PRESETS, SAMPLE_PHOTOS, createInitialProjectState } from '../config';
import { getTranslations } from '../i18n';
import { processImageBackground } from '../services/aiBgEngine';
import {
  AiEngineId,
  AspectPresetId,
  BatchGlobalConfig,
  BatchItem,
  LanguageCode,
} from '../types/studio';
import { renderComposition } from '../utils/canvasCompositor';

interface BulkBatchStudioProps {
  lang: LanguageCode;
  engine: AiEngineId;
}

interface InternalBatchAssets {
  originalImage: HTMLImageElement;
  maskCanvas: HTMLCanvasElement;
}

function renderBatchItemToCanvas(
  assets: InternalBatchAssets,
  globalConfig: BatchGlobalConfig,
  maxDimension = 2000
): HTMLCanvasElement {
  const state = createInitialProjectState();
  state.background.mode = globalConfig.bgMode;
  state.background.solidColor = globalConfig.solidColor;
  state.aspectPreset = globalConfig.aspectPreset;
  if (globalConfig.watermarkText.trim()) {
    state.textLayers.push({
      id: 'batch-wm',
      text: globalConfig.watermarkText.trim(),
      placement: 'front',
      fontFamily: 'Cairo',
      fontSize: 6,
      fontWeight: 700,
      color: '#1D1D1F',
      strokeColor: '#FFFFFF',
      strokeWidth: 2,
      shadow: false,
      rotation: 0,
      x: 0.5,
      y: 0.92,
      opacity: 0.72,
    });
  }

  const out = document.createElement('canvas');
  renderComposition({
    targetCanvas: out,
    originalImage: assets.originalImage,
    maskCanvas: assets.maskCanvas,
    state,
    scale: 1,
    maxDimension,
  });
  return out;
}

export const BulkBatchStudio: React.FC<BulkBatchStudioProps> = ({ lang, engine }) => {
  const t = getTranslations(lang);
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<BatchItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [globalConfig, setGlobalConfig] = useState<BatchGlobalConfig>({
    bgMode: 'transparent',
    solidColor: '#FFFFFF',
    aspectPreset: 'original',
    watermarkText: '',
  });

  const assetsMapRef = useRef<Map<string, InternalBatchAssets>>(new Map());
  const isProcessingRef = useRef(false);
  const engineRef = useRef(engine);
  engineRef.current = engine;
  const globalConfigRef = useRef(globalConfig);
  globalConfigRef.current = globalConfig;
  const [queueTick, setQueueTick] = useState(0);

  // Enqueue files or sample URLs
  const enqueueUrls = (entries: Array<{ name: string; url: string }>) => {
    const newItems: BatchItem[] = entries.map((entry, idx) => ({
      id: `batch_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      fileName: entry.name,
      originalUrl: entry.url,
      width: 0,
      height: 0,
      status: 'queued',
      progress: 0,
    }));
    setItems((prev) => [...prev, ...newItems]);
    setQueueTick((t) => t + 1);
  };

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const entries: Array<{ name: string; url: string }> = [];
    Array.from(fileList).forEach((file) => {
      if (file.type.startsWith('image/')) {
        entries.push({
          name: file.name,
          url: URL.createObjectURL(file),
        });
      }
    });
    if (entries.length > 0) enqueueUrls(entries);
  };

  const handleLoadSamples = () => {
    enqueueUrls(
      SAMPLE_PHOTOS.map((s) => ({
        name: `${s.id}.jpg`,
        url: s.url,
      }))
    );
  };

  // Sequential queue processor to protect browser RAM
  useEffect(() => {
    if (isProcessingRef.current) return;
    const nextItem = items.find((it) => it.status === 'queued');
    if (!nextItem) return;

    isProcessingRef.current = true;
    setItems((prev) =>
      prev.map((it) =>
        it.id === nextItem.id ? { ...it, status: 'processing', progress: 10 } : it
      )
    );

    (async () => {
      try {
        await new Promise((r) => setTimeout(r, 80));
        const result = await processImageBackground(
          nextItem.originalUrl,
          engineRef.current,
          (prog) => {
            setItems((prev) =>
              prev.map((it) =>
                it.id === nextItem.id ? { ...it, progress: Math.max(12, prog.percent) } : it
              )
            );
          }
        );

        const assets: InternalBatchAssets = {
          originalImage: result.originalImage,
          maskCanvas: result.maskCanvas,
        };
        assetsMapRef.current.set(nextItem.id, assets);

        const previewCanvas = renderBatchItemToCanvas(assets, globalConfigRef.current, 640);
        const previewUrl = previewCanvas.toDataURL('image/png');

        setItems((prev) =>
          prev.map((it) =>
            it.id === nextItem.id
              ? {
                  ...it,
                  status: 'done',
                  progress: 100,
                  width: result.originalImage.naturalWidth,
                  height: result.originalImage.naturalHeight,
                  previewUrl,
                  engineUsed: result.engineUsed,
                }
              : it
          )
        );
      } catch (err) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === nextItem.id
              ? {
                  ...it,
                  status: 'error',
                  progress: 0,
                  errorMessage: err instanceof Error ? err.message : 'Error',
                }
              : it
          )
        );
      } finally {
        isProcessingRef.current = false;
        setQueueTick((t) => t + 1);
      }
    })();
  }, [items, queueTick]);

  // Re-render previews when global batch styling changes
  useEffect(() => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.status !== 'done') return it;
        const assets = assetsMapRef.current.get(it.id);
        if (!assets) return it;
        const previewCanvas = renderBatchItemToCanvas(assets, globalConfig, 640);
        return {
          ...it,
          previewUrl: previewCanvas.toDataURL('image/png'),
        };
      })
    );
  }, [globalConfig]);

  const handleDownloadOne = (item: BatchItem) => {
    const assets = assetsMapRef.current.get(item.id);
    if (!assets) return;
    const canvas = renderBatchItemToCanvas(assets, globalConfig, 2400);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const cleanName = item.fileName.replace(/\.[^.]+$/, '');
      a.href = url;
      a.download = `${cleanName}-cutout.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 'image/png');
  };

  const handleDownloadZip = async () => {
    const doneItems = items.filter((it) => it.status === 'done');
    if (doneItems.length === 0) return;
    setIsZipping(true);
    try {
      const zip = new JSZip();
      for (const item of doneItems) {
        const assets = assetsMapRef.current.get(item.id);
        if (!assets) continue;
        const canvas = renderBatchItemToCanvas(assets, globalConfig, 2400);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png')
        );
        if (blob) {
          const cleanName = item.fileName.replace(/\.[^.]+$/, '');
          zip.file(`${cleanName}-cutout.png`, blob);
        }
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pixelclear-batch-${doneItems.length}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setIsZipping(false);
    }
  };

  const handleClearAll = () => {
    items.forEach((it) => {
      if (it.originalUrl.startsWith('blob:')) {
        URL.revokeObjectURL(it.originalUrl);
      }
    });
    assetsMapRef.current.clear();
    setItems([]);
  };

  const doneCount = items.filter((it) => it.status === 'done').length;

  return (
    <section className="mx-auto w-full max-w-[1400px] px-3 sm:px-6 pt-6 pb-8 space-y-5">
      {/* Batch Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`apple-card rounded-3xl p-6 sm:p-8 text-center transition-all duration-300 ${
          isDragging ? 'ring-2 ring-[#0D9488] bg-white scale-[1.005]' : ''
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <h2 className="text-xl sm:text-2xl font-bold text-[#1D1D1F] mb-1.5">
          {t.batchDropTitle}
        </h2>
        <p className="text-xs sm:text-sm text-[#6E6E73] mb-5">{t.batchDropSub}</p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs sm:text-sm font-semibold active:scale-[0.98] transition-all"
          >
            <ImagePlus className="w-4 h-4" />
            <span>{t.batchAddFiles}</span>
          </button>
          <button
            type="button"
            onClick={handleLoadSamples}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#F5F5F7] hover:bg-[#ECEEF2] border border-black/[0.06] text-[#1D1D1F] text-xs sm:text-sm font-semibold active:scale-[0.98] transition-all"
          >
            <Sparkles className="w-4 h-4 text-[#0D9488]" />
            <span>{t.batchLoadSamples}</span>
          </button>
          {items.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-red-600 hover:bg-red-50 text-xs sm:text-sm font-semibold transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>{t.batchClearAll}</span>
            </button>
          )}
        </div>
      </div>

      {/* Global Batch Controls & ZIP Bar */}
      {items.length > 0 && (
        <div className="apple-card rounded-3xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold text-[#1D1D1F]">{t.batchGlobalTitle}:</span>

            {/* Background Mode */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F5F5F7] border border-black/[0.04]">
              <button
                type="button"
                onClick={() => setGlobalConfig((c) => ({ ...c, bgMode: 'transparent' }))}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  globalConfig.bgMode === 'transparent'
                    ? 'bg-white text-[#1D1D1F] shadow-sm'
                    : 'text-[#6E6E73]'
                }`}
              >
                {t.batchBgTransparent}
              </button>
              <button
                type="button"
                onClick={() =>
                  setGlobalConfig((c) => ({ ...c, bgMode: 'solid', solidColor: '#FFFFFF' }))
                }
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  globalConfig.bgMode === 'solid' && globalConfig.solidColor === '#FFFFFF'
                    ? 'bg-white text-[#1D1D1F] shadow-sm'
                    : 'text-[#6E6E73]'
                }`}
              >
                {t.batchBgWhite}
              </button>
              <label className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold text-[#6E6E73] cursor-pointer">
                <span>{t.batchBgCustom}</span>
                <input
                  type="color"
                  aria-label={t.batchBgCustom}
                  value={globalConfig.solidColor}
                  onChange={(e) =>
                    setGlobalConfig((c) => ({
                      ...c,
                      bgMode: 'solid',
                      solidColor: e.target.value,
                    }))
                  }
                  className="w-5 h-5 rounded border border-black/10 cursor-pointer"
                />
              </label>
            </div>

            {/* Aspect Ratio */}
            <select
              aria-label={t.aspectTitle}
              value={globalConfig.aspectPreset}
              onChange={(e) =>
                setGlobalConfig((c) => ({
                  ...c,
                  aspectPreset: e.target.value as AspectPresetId,
                }))
              }
              className="rounded-xl bg-[#F5F5F7] border border-black/[0.06] px-3 py-1.5 text-xs font-semibold text-[#1D1D1F]"
            >
              {ASPECT_RATIO_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.ratioLabel}
                </option>
              ))}
            </select>

            {/* Watermark */}
            <input
              type="text"
              placeholder={t.batchWatermarkPlaceholder}
              value={globalConfig.watermarkText}
              onChange={(e) =>
                setGlobalConfig((c) => ({ ...c, watermarkText: e.target.value }))
              }
              className="rounded-xl bg-[#F5F5F7] border border-black/[0.06] px-3 py-1.5 text-xs font-medium text-[#1D1D1F] w-44 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            />
          </div>

          <button
            type="button"
            disabled={doneCount === 0 || isZipping}
            onClick={handleDownloadZip}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-45 text-white text-xs sm:text-sm font-semibold shadow-sm active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
          >
            {isZipping ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FolderArchive className="w-4 h-4" />
            )}
            <span>
              {isZipping ? t.batchPreparingZip : `${t.batchDownloadZip} (${doneCount})`}
            </span>
          </button>
        </div>
      )}

      {/* Batch Cards Grid */}
      {items.length > 0 && (
        <div
          data-testid="batch-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
        >
          {items.map((item) => (
            <div
              key={item.id}
              className="apple-card rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="relative h-48 transparency-checker flex items-center justify-center p-3 border-b border-black/[0.05]">
                <img
                  src={item.previewUrl || item.originalUrl}
                  alt={item.fileName}
                  referrerPolicy="no-referrer"
                  className={`max-h-full max-w-full object-contain transition-opacity ${
                    item.status === 'processing' ? 'opacity-50' : 'opacity-100'
                  }`}
                />

                {item.status === 'processing' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/60 backdrop-blur-xs">
                    <div className="w-12 h-12 rounded-full bg-white shadow flex items-center justify-center">
                      <Loader2 className="w-6 h-6 text-[#0D9488] animate-spin" />
                    </div>
                    <span className="mt-2 text-xs font-mono-tabular font-bold text-[#1D1D1F]">
                      {item.progress}%
                    </span>
                  </div>
                )}
              </div>

              <div className="p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#1D1D1F] truncate">
                    {item.fileName}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#6E6E73] mt-0.5">
                    {item.status === 'done' && (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
                        <span>{t.batchStatusDone}</span>
                      </>
                    )}
                    {item.status === 'queued' && <span>{t.batchStatusQueued}</span>}
                    {item.status === 'processing' && <span>{t.batchStatusProcessing}</span>}
                    {item.status === 'error' && (
                      <>
                        <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                        <span className="text-red-600">{t.batchStatusError}</span>
                      </>
                    )}
                  </div>
                </div>

                {item.status === 'done' && (
                  <button
                    type="button"
                    onClick={() => handleDownloadOne(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F5F5F7] hover:bg-[#ECEEF2] text-xs font-semibold text-[#1D1D1F] shrink-0 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-[#0D9488]" />
                    <span>{t.batchDownloadOne}</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
