import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Info, X } from 'lucide-react';
import { createInitialProjectState } from './config';
import { LANGUAGE_LABELS, getStoredLanguage, getTranslations, storeLanguage } from './i18n';
import {
  isEngineCachedInBrowser,
  loadImageFromUrl,
  processImageBackground,
} from './services/aiBgEngine';
import {
  AiEngineId,
  AiProgressState,
  LanguageCode,
  StudioMode,
  StudioProjectState,
} from './types/studio';
import { cloneCanvas } from './utils/canvasCompositor';
import {
  HistoryStack,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
} from './utils/studioMath';
import { BulkBatchStudio } from './components/BulkBatchStudio';
import { DropzoneHero } from './components/DropzoneHero';
import { ExportModal } from './components/ExportModal';
import { FloatingHeader } from './components/FloatingHeader';
import { ShowcaseSection } from './components/ShowcaseSection';
import { SingleStudio } from './components/SingleStudio';

interface StudioSnapshot {
  projectState: StudioProjectState;
  maskCanvas: HTMLCanvasElement;
}

export default function App() {
  const [lang, setLang] = useState<LanguageCode>(() => getStoredLanguage());
  const [mode, setMode] = useState<StudioMode>('single');
  const [engine, setEngine] = useState<AiEngineId>('rmbg');

  const [originalImage, setOriginalImage] = useState<HTMLImageElement | null>(null);
  const [initialMaskCanvas, setInitialMaskCanvas] = useState<HTMLCanvasElement | null>(null);
  const [customBgImage, setCustomBgImage] = useState<HTMLImageElement | null>(null);
  const [fileNameBase, setFileNameBase] = useState<string>('pixelclear-studio');

  const [history, setHistory] = useState<HistoryStack<StudioSnapshot> | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [isEngineCached, setIsEngineCached] = useState(false);

  const [aiProgress, setAiProgress] = useState<AiProgressState>({
    active: false,
    engine: 'rmbg',
    phase: 'idle',
    percent: 0,
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);

  const t = getTranslations(lang);

  // Check if selected local AI engine is already cached in browser Cache Storage
  useEffect(() => {
    let active = true;
    isEngineCachedInBrowser(engine).then((cached) => {
      if (active) setIsEngineCached(cached);
    });
    return () => {
      active = false;
    };
  }, [engine]);

  // Sync HTML dir, lang, and localStorage
  useEffect(() => {
    const meta = LANGUAGE_LABELS[lang];
    document.documentElement.dir = meta.dir;
    document.documentElement.lang = lang;
    storeLanguage(lang);
  }, [lang]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const runCutoutForUrl = useCallback(
    async (imageUrl: string, baseName: string) => {
      setFileNameBase(baseName);
      setToastMessage(null);
      setAiProgress({
        active: true,
        engine,
        phase: 'loading-model',
        percent: 5,
      });

      try {
        const result = await processImageBackground(imageUrl, engine, (prog) => {
          setAiProgress(prog);
        });

        const baseMask = cloneCanvas(result.maskCanvas);
        const initialSnap: StudioSnapshot = {
          projectState: createInitialProjectState(),
          maskCanvas: cloneCanvas(result.maskCanvas),
        };

        setOriginalImage(result.originalImage);
        setInitialMaskCanvas(baseMask);
        setCustomBgImage(null);
        setHistory(createHistory(initialSnap));
        isEngineCachedInBrowser(result.engineUsed).then(setIsEngineCached);

        if (result.fallbackNotice === 'cloud') {
          setToastMessage(t.aiFallbackCloud);
        } else if (result.fallbackNotice === 'imgly') {
          setToastMessage(t.aiFallbackImgly);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AI processing failed';
        setToastMessage(msg);
      } finally {
        setAiProgress((prev) => ({ ...prev, active: false, phase: 'idle' }));
      }
    },
    [engine, t.aiFallbackCloud, t.aiFallbackImgly]
  );

  const handleSelectFile = (file: File) => {
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    activeObjectUrlRef.current = url;
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'pixelclear-studio';
    runCutoutForUrl(url, baseName);
  };

  const handleSelectSample = (url: string, label: string) => {
    const clean = label.toLowerCase().replace(/\s+/g, '-') || 'sample';
    runCutoutForUrl(url, clean);
  };

  const handleNewImage = () => {
    setOriginalImage(null);
    setInitialMaskCanvas(null);
    setCustomBgImage(null);
    setHistory(null);
  };

  const handleUpdateProjectState = useCallback(
    (updater: (prev: StudioProjectState) => StudioProjectState) => {
      setHistory((curr) => {
        if (!curr) return curr;
        const nextProject = updater(curr.present.projectState);
        return pushHistory(curr, {
          projectState: nextProject,
          maskCanvas: curr.present.maskCanvas,
        });
      });
    },
    []
  );

  const handleChangeMaskCanvas = useCallback(
    (nextMask: HTMLCanvasElement, pushUndo = true) => {
      setHistory((curr) => {
        if (!curr) return curr;
        if (!pushUndo) {
          return {
            ...curr,
            present: {
              ...curr.present,
              maskCanvas: nextMask,
            },
          };
        }
        return pushHistory(curr, {
          projectState: curr.present.projectState,
          maskCanvas: nextMask,
        });
      });
    },
    []
  );

  const handleUploadCustomBg = async (file: File) => {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImageFromUrl(url);
      setCustomBgImage(img);
      handleUpdateProjectState((prev) => ({
        ...prev,
        background: { ...prev.background, mode: 'image', customImageUrl: url },
      }));
    } catch {
      URL.revokeObjectURL(url);
    }
  };

  const currentSnap = history?.present ?? null;

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F5F5F7] text-[#1D1D1F]">
      <FloatingHeader
        lang={lang}
        onChangeLang={setLang}
        mode={mode}
        onChangeMode={setMode}
        engine={engine}
        onChangeEngine={setEngine}
        hasSingleImage={Boolean(originalImage && currentSnap)}
        onNewImage={handleNewImage}
        onOpenExport={() => setExportOpen(true)}
      />

      {/* Real-Time AI Initialization / Inference Progress Pill */}
      {aiProgress.active && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md apple-glass rounded-2xl px-4 py-3 shadow-xl"
        >
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <Loader2 className="w-4 h-4 text-[#0D9488] animate-spin shrink-0" />
              <span className="text-xs font-semibold text-[#1D1D1F] truncate">
                {aiProgress.phase === 'inferring'
                  ? t.aiInferring
                  : aiProgress.phase === 'loading-cached'
                  ? t.aiLoadingCached
                  : t.aiLoadingModel}
              </span>
            </div>
            <span className="text-xs font-mono-tabular font-bold text-[#0D9488] shrink-0">
              {aiProgress.phase === 'loading-model' &&
              aiProgress.loadedMB !== undefined &&
              aiProgress.totalMB
                ? `${aiProgress.loadedMB.toFixed(1)} / ${aiProgress.totalMB.toFixed(1)} MB`
                : `${aiProgress.percent}%`}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-black/[0.08] overflow-hidden">
            <div
              className="h-full bg-[#0D9488] rounded-full transition-all duration-200"
              style={{ width: `${Math.max(4, Math.min(100, aiProgress.percent))}%` }}
            />
          </div>
        </div>
      )}

      {/* Subtle Glass Toast Notice (e.g., Fallback Info) */}
      {toastMessage && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 apple-glass rounded-2xl px-4 py-2.5 flex items-center gap-2.5 max-w-md shadow-lg"
        >
          <Info className="w-4 h-4 text-[#0D9488] shrink-0" />
          <span className="text-xs font-medium text-[#1D1D1F]">{toastMessage}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setToastMessage(null)}
            className="text-[#6E6E73] hover:text-[#1D1D1F] shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <main className="flex-1">
        {mode === 'single' ? (
          originalImage && currentSnap && initialMaskCanvas ? (
            <SingleStudio
              lang={lang}
              originalImage={originalImage}
              initialMaskCanvas={initialMaskCanvas}
              maskCanvas={currentSnap.maskCanvas}
              onChangeMaskCanvas={handleChangeMaskCanvas}
              projectState={currentSnap.projectState}
              onUpdateProjectState={handleUpdateProjectState}
              canUndo={(history?.past.length ?? 0) > 0}
              canRedo={(history?.future.length ?? 0) > 0}
              onUndo={() => setHistory((curr) => (curr ? undoHistory(curr) : curr))}
              onRedo={() => setHistory((curr) => (curr ? redoHistory(curr) : curr))}
              customBgImage={customBgImage}
              onUploadCustomBg={handleUploadCustomBg}
            />
          ) : (
            <DropzoneHero
              lang={lang}
              onSelectFile={handleSelectFile}
              onSelectSample={handleSelectSample}
              disabled={aiProgress.active}
              isModelCached={isEngineCached}
            />
          )
        ) : (
          <BulkBatchStudio lang={lang} engine={engine} />
        )}

        <ShowcaseSection lang={lang} />
      </main>

      {originalImage && currentSnap && (
        <ExportModal
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          lang={lang}
          originalImage={originalImage}
          maskCanvas={currentSnap.maskCanvas}
          customBgImage={customBgImage}
          projectState={currentSnap.projectState}
          fileNameBase={fileNameBase}
        />
      )}
    </div>
  );
}
