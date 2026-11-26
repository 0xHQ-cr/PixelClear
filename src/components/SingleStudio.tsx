import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Columns2,
  Maximize2,
  Redo2,
  Undo2,
  ZoomIn,
  ZoomOut,
  MoveHorizontal,
} from 'lucide-react';
import { getTranslations } from '../i18n';
import {
  BrushSettings,
  InspectorTab,
  LanguageCode,
  StudioProjectState,
} from '../types/studio';
import { cloneCanvas, renderComposition } from '../utils/canvasCompositor';
import { clampZoom } from '../utils/studioMath';
import { InspectorPanel } from './InspectorPanel';

interface SingleStudioProps {
  lang: LanguageCode;
  originalImage: HTMLImageElement;
  initialMaskCanvas: HTMLCanvasElement;
  maskCanvas: HTMLCanvasElement;
  onChangeMaskCanvas: (mask: HTMLCanvasElement, pushUndo?: boolean) => void;
  projectState: StudioProjectState;
  onUpdateProjectState: (updater: (prev: StudioProjectState) => StudioProjectState) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  customBgImage: HTMLImageElement | null;
  onUploadCustomBg: (file: File) => void;
}

export const SingleStudio: React.FC<SingleStudioProps> = ({
  lang,
  originalImage,
  initialMaskCanvas,
  maskCanvas,
  onChangeMaskCanvas,
  projectState,
  onUpdateProjectState,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  customBgImage,
  onUploadCustomBg,
}) => {
  const t = getTranslations(lang);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const originalCompareCanvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [activeTab, setActiveTab] = useState<InspectorTab>('background');
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [compareMode, setCompareMode] = useState<boolean>(false);
  const [splitPercent, setSplitPercent] = useState<number>(50);
  const [isDraggingSplit, setIsDraggingSplit] = useState<boolean>(false);
  const [canvasDims, setCanvasDims] = useState<{ width: number; height: number }>({
    width: originalImage.naturalWidth,
    height: originalImage.naturalHeight,
  });

  const [brush, setBrush] = useState<BrushSettings>({
    mode: 'erase',
    size: 36,
    feather: 35,
  });

  // Live drawing / dragging refs
  const isBrushingRef = useRef(false);
  const lastBrushPtRef = useRef<{ x: number; y: number } | null>(null);
  const workingMaskRef = useRef<HTMLCanvasElement | null>(null);
  const draggingTextIdRef = useRef<string | null>(null);
  const dragStartRef = useRef<{ clientX: number; clientY: number; origX: number; origY: number } | null>(
    null
  );

  // Render live composition whenever state, image, or mask changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dims = renderComposition({
      targetCanvas: canvas,
      originalImage,
      maskCanvas,
      customBgImage,
      state: projectState,
      scale: 1,
      maxDimension: 1800,
    });
    setCanvasDims(dims);

    // Keep comparison canvas synced to same output dimensions
    const origCanvas = originalCompareCanvasRef.current;
    if (origCanvas) {
      origCanvas.width = dims.width;
      origCanvas.height = dims.height;
      const octx = origCanvas.getContext('2d')!;
      octx.clearRect(0, 0, dims.width, dims.height);
      const scale = Math.min(
        dims.width / originalImage.naturalWidth,
        dims.height / originalImage.naturalHeight
      );
      const dw = originalImage.naturalWidth * scale;
      const dh = originalImage.naturalHeight * scale;
      octx.drawImage(
        originalImage,
        (dims.width - dw) / 2,
        (dims.height - dh) / 2,
        dw,
        dh
      );
    }
  }, [originalImage, maskCanvas, customBgImage, projectState, compareMode]);

  // Keyboard shortcuts Ctrl+Z / Ctrl+Y
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          onRedo();
        } else {
          onUndo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        onRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onUndo, onRedo]);

  // Map pointer event to mask canvas coordinates
  const getMaskPoint = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const nx = (clientX - rect.left) / rect.width;
      const ny = (clientY - rect.top) / rect.height;
      return {
        nx,
        ny,
        mx: nx * maskCanvas.width,
        my: ny * maskCanvas.height,
      };
    },
    [maskCanvas.width, maskCanvas.height]
  );

  const paintBrushDot = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    const scaleFactor = Math.max(maskCanvas.width, maskCanvas.height) / 1000;
    const radius = Math.max(2, (brush.size / 2) * scaleFactor);
    const hardness = Math.max(0.05, 1 - brush.feather / 100);

    ctx.save();
    ctx.globalCompositeOperation = brush.mode === 'erase' ? 'destination-out' : 'source-over';
    const grad = ctx.createRadialGradient(x, y, radius * hardness * 0.6, x, y, radius);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (compareMode) return;
    const pt = getMaskPoint(e.clientX, e.clientY);
    if (!pt) return;

    // If Magic Brush tab is active, paint on mask
    if (activeTab === 'brush') {
      e.currentTarget.setPointerCapture(e.pointerId);
      isBrushingRef.current = true;
      const clone = cloneCanvas(maskCanvas);
      workingMaskRef.current = clone;
      const ctx = clone.getContext('2d')!;
      paintBrushDot(ctx, pt.mx, pt.my);
      lastBrushPtRef.current = { x: pt.mx, y: pt.my };
      onChangeMaskCanvas(clone, false);
      return;
    }

    // Otherwise check if user clicked near a text layer to drag it
    if (projectState.textLayers.length > 0) {
      let closestId: string | null = null;
      let closestDist = 0.16;
      for (const layer of projectState.textLayers) {
        const d = Math.hypot(pt.nx - layer.x, pt.ny - layer.y);
        if (d < closestDist) {
          closestDist = d;
          closestId = layer.id;
        }
      }
      if (closestId) {
        const targetLayer = projectState.textLayers.find((l) => l.id === closestId);
        if (targetLayer) {
          e.currentTarget.setPointerCapture(e.pointerId);
          setSelectedTextId(closestId);
          draggingTextIdRef.current = closestId;
          dragStartRef.current = {
            clientX: e.clientX,
            clientY: e.clientY,
            origX: targetLayer.x,
            origY: targetLayer.y,
          };
        }
      }
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isBrushingRef.current && workingMaskRef.current) {
      const pt = getMaskPoint(e.clientX, e.clientY);
      if (!pt) return;
      const ctx = workingMaskRef.current.getContext('2d')!;
      const prev = lastBrushPtRef.current || { x: pt.mx, y: pt.my };
      const dist = Math.hypot(pt.mx - prev.x, pt.my - prev.y);
      const steps = Math.max(1, Math.ceil(dist / 4));
      for (let i = 1; i <= steps; i++) {
        const ix = prev.x + ((pt.mx - prev.x) * i) / steps;
        const iy = prev.y + ((pt.my - prev.y) * i) / steps;
        paintBrushDot(ctx, ix, iy);
      }
      lastBrushPtRef.current = { x: pt.mx, y: pt.my };
      // Re-render canvas directly without cloning every pixel move
      if (canvasRef.current) {
        renderComposition({
          targetCanvas: canvasRef.current,
          originalImage,
          maskCanvas: workingMaskRef.current,
          customBgImage,
          state: projectState,
          scale: 1,
          maxDimension: 1800,
        });
      }
      return;
    }

    if (draggingTextIdRef.current && dragStartRef.current && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const dx = (e.clientX - dragStartRef.current.clientX) / rect.width;
      const dy = (e.clientY - dragStartRef.current.clientY) / rect.height;
      const nextX = Math.max(0.05, Math.min(0.95, dragStartRef.current.origX + dx));
      const nextY = Math.max(0.05, Math.min(0.95, dragStartRef.current.origY + dy));
      const id = draggingTextIdRef.current;
      onUpdateProjectState((prev) => ({
        ...prev,
        textLayers: prev.textLayers.map((l) =>
          l.id === id ? { ...l, x: nextX, y: nextY } : l
        ),
      }));
    }
  };

  const handleCanvasPointerUp = () => {
    if (isBrushingRef.current && workingMaskRef.current) {
      isBrushingRef.current = false;
      lastBrushPtRef.current = null;
      const finishedMask = workingMaskRef.current;
      workingMaskRef.current = null;
      onChangeMaskCanvas(finishedMask, true);
    }
    draggingTextIdRef.current = null;
    dragStartRef.current = null;
  };

  const handleSplitPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSplit || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    setSplitPercent(Math.max(4, Math.min(96, pct)));
  };

  return (
    <section className="mx-auto w-full max-w-[1400px] px-3 sm:px-6 pt-4 pb-8">
      <div className="flex flex-col lg:flex-row items-stretch gap-5">
        {/* Interactive Canvas Workspace */}
        <div className="flex-1 min-w-0 relative apple-card rounded-3xl studio-dot-grid overflow-hidden flex flex-col items-center justify-center min-h-[480px] sm:min-h-[600px] p-4 sm:p-8">
          {/* Canvas Frame */}
          <div className="relative flex-1 w-full flex items-center justify-center overflow-auto">
            <div
              ref={stageRef}
              onPointerMove={handleSplitPointerMove}
              onPointerUp={() => setIsDraggingSplit(false)}
              className="relative inline-flex items-center justify-center rounded-2xl overflow-hidden shadow-xl border border-black/[0.08] transparency-checker select-none transition-transform duration-150"
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: 'center center',
              }}
            >
              <canvas
                ref={canvasRef}
                data-testid="studio-canvas"
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                className={`max-w-full max-h-[500px] w-auto h-auto block touch-none ${
                  activeTab === 'brush' && !compareMode
                    ? 'cursor-crosshair'
                    : projectState.textLayers.length > 0 && !compareMode
                    ? 'cursor-grab active:cursor-grabbing'
                    : 'cursor-default'
                }`}
              />

              {/* Before/After Split Curtain Overlay */}
              {compareMode && (
                <>
                  <div
                    className="absolute inset-0 overflow-hidden pointer-events-none"
                    style={{
                      clipPath: `inset(0 ${100 - splitPercent}% 0 0)`,
                    }}
                  >
                    <canvas
                      ref={originalCompareCanvasRef}
                      className="max-w-full max-h-[500px] w-full h-full block object-contain bg-[#F5F5F7]"
                    />
                  </div>

                  {/* Labels */}
                  <span className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/55 text-white text-[11px] font-semibold backdrop-blur-md">
                    {t.compareBefore}
                  </span>
                  <span className="pointer-events-none absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#0D9488]/90 text-white text-[11px] font-semibold backdrop-blur-md">
                    {t.compareAfter}
                  </span>

                  {/* Draggable Split Divider */}
                  <div
                    role="slider"
                    aria-label={t.compareToggle}
                    aria-valuemin={4}
                    aria-valuemax={96}
                    aria-valuenow={Math.round(splitPercent)}
                    tabIndex={0}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setIsDraggingSplit(true);
                    }}
                    className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.35)] cursor-ew-resize z-20"
                    style={{ left: `${splitPercent}%` }}
                  >
                    <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full apple-glass flex items-center justify-center text-[#1D1D1F] shadow-lg">
                      <MoveHorizontal className="w-4 h-4" />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Floating Bottom Canvas Dock (iOS-Style) */}
          <div className="mt-4 z-20 apple-glass rounded-2xl px-2.5 py-1.5 flex items-center gap-1 sm:gap-2 flex-wrap justify-center">
            <button
              type="button"
              aria-label={t.zoomOut}
              onClick={() => setZoom((z) => clampZoom(z - 0.25))}
              className="w-8 h-8 rounded-xl hover:bg-black/[0.06] flex items-center justify-center text-[#1D1D1F] transition-colors"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono-tabular font-semibold text-[#1D1D1F] min-w-[44px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label={t.zoomIn}
              onClick={() => setZoom((z) => clampZoom(z + 0.25))}
              className="w-8 h-8 rounded-xl hover:bg-black/[0.06] flex items-center justify-center text-[#1D1D1F] transition-colors"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <div className="w-px h-5 bg-black/[0.08] mx-0.5" />

            <button
              type="button"
              aria-label={t.fitScreen}
              onClick={() => setZoom(1)}
              className="w-8 h-8 rounded-xl hover:bg-black/[0.06] flex items-center justify-center text-[#1D1D1F] transition-colors"
              title={t.fitScreen}
            >
              <Maximize2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setCompareMode((c) => !c)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                compareMode
                  ? 'bg-[#0D9488] text-white shadow-sm'
                  : 'text-[#1D1D1F] hover:bg-black/[0.06]'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>{t.compareToggle}</span>
            </button>

            <div className="w-px h-5 bg-black/[0.08] mx-0.5" />

            <button
              type="button"
              aria-label={t.undo}
              disabled={!canUndo}
              onClick={onUndo}
              className="w-8 h-8 rounded-xl hover:bg-black/[0.06] flex items-center justify-center text-[#1D1D1F] disabled:opacity-30 transition-colors"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label={t.redo}
              disabled={!canRedo}
              onClick={onRedo}
              className="w-8 h-8 rounded-xl hover:bg-black/[0.06] flex items-center justify-center text-[#1D1D1F] disabled:opacity-30 transition-colors"
            >
              <Redo2 className="w-4 h-4" />
            </button>

            <div className="hidden sm:block w-px h-5 bg-black/[0.08] mx-0.5" />
            <span className="hidden sm:inline text-[11px] font-mono-tabular text-[#6E6E73] px-1.5">
              {canvasDims.width} × {canvasDims.height}
            </span>
          </div>
        </div>

        {/* Right/Side Inspector */}
        <InspectorPanel
          lang={lang}
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          state={projectState}
          onUpdateState={onUpdateProjectState}
          selectedTextId={selectedTextId}
          onSelectTextId={setSelectedTextId}
          brush={brush}
          onChangeBrush={setBrush}
          onResetMask={() => onChangeMaskCanvas(cloneCanvas(initialMaskCanvas), true)}
          onUploadCustomBg={onUploadCustomBg}
        />
      </div>
    </section>
  );
};
