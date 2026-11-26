import React, { useRef, useState } from 'react';
import {
  Aperture,
  Eraser,
  Image as ImageIcon,
  Layers,
  Paintbrush,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  ASPECT_RATIO_PRESETS,
  DEFAULT_ADJUSTMENTS,
  MESH_GRADIENT_PRESETS,
  SOLID_COLOR_PRESETS,
  STUDIO_FONTS,
} from '../config';
import { getTranslations } from '../i18n';
import {
  AspectPresetId,
  BrushSettings,
  InspectorTab,
  LanguageCode,
  StudioProjectState,
  TextLayer,
} from '../types/studio';

interface InspectorPanelProps {
  lang: LanguageCode;
  activeTab: InspectorTab;
  onChangeTab: (tab: InspectorTab) => void;
  state: StudioProjectState;
  onUpdateState: (updater: (prev: StudioProjectState) => StudioProjectState) => void;
  selectedTextId: string | null;
  onSelectTextId: (id: string | null) => void;
  brush: BrushSettings;
  onChangeBrush: (brush: BrushSettings) => void;
  onResetMask: () => void;
  onUploadCustomBg: (file: File) => void;
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  unit = '',
  onChange,
}) => {
  const [dragging, setDragging] = useState(false);
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;

  return (
    <div className="relative">
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="font-medium text-[#6E6E73]">{label}</span>
        <span className="font-mono-tabular font-semibold text-[#1D1D1F]">
          {value}
          {unit}
        </span>
      </div>
      <div className="relative flex items-center">
        {dragging && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-8 -translate-x-1/2 px-2 py-0.5 rounded-lg bg-[#1D1D1F] text-white text-[11px] font-mono-tabular font-semibold shadow-md whitespace-nowrap z-20"
            style={{ left: `${Math.max(6, Math.min(94, pct))}%` }}
          >
            {value}
            {unit}
          </div>
        )}
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onPointerDown={() => setDragging(true)}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          onBlur={() => setDragging(false)}
          onChange={(e) => onChange(Number(e.target.value))}
          className="apple-slider"
        />
      </div>
    </div>
  );
};

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  lang,
  activeTab,
  onChangeTab,
  state,
  onUpdateState,
  selectedTextId,
  onSelectTextId,
  brush,
  onChangeBrush,
  onResetMask,
  onUploadCustomBg,
}) => {
  const t = getTranslations(lang);
  const bgFileInputRef = useRef<HTMLInputElement>(null);

  const selectedLayer =
    state.textLayers.find((l) => l.id === selectedTextId) || state.textLayers[0] || null;

  const handleAddText = () => {
    const id = `txt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newLayer: TextLayer = {
      id,
      text: t.textDefaultSample,
      placement: 'behind',
      fontFamily: lang === 'ar' ? 'Cairo' : 'Anton',
      fontSize: 16,
      fontWeight: 800,
      color: '#1D1D1F',
      strokeColor: '#FFFFFF',
      strokeWidth: 0,
      shadow: false,
      rotation: 0,
      x: 0.5,
      y: 0.38,
      opacity: 1,
    };
    onUpdateState((prev) => ({
      ...prev,
      textLayers: [...prev.textLayers, newLayer],
    }));
    onSelectTextId(id);
  };

  const updateSelectedText = (patch: Partial<TextLayer>) => {
    if (!selectedLayer) return;
    onUpdateState((prev) => ({
      ...prev,
      textLayers: prev.textLayers.map((l) =>
        l.id === selectedLayer.id ? { ...l, ...patch } : l
      ),
    }));
  };

  const deleteTextLayer = (id: string) => {
    onUpdateState((prev) => ({
      ...prev,
      textLayers: prev.textLayers.filter((l) => l.id !== id),
    }));
    if (selectedTextId === id) {
      onSelectTextId(null);
    }
  };

  const tabs: Array<{ id: InspectorTab; label: string; icon: React.ReactNode }> = [
    { id: 'background', label: t.tabBackground, icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'text', label: t.tabText, icon: <Type className="w-4 h-4" /> },
    { id: 'effects', label: t.tabEffects, icon: <Sparkles className="w-4 h-4" /> },
    { id: 'brush', label: t.tabBrush, icon: <Paintbrush className="w-4 h-4" /> },
    { id: 'adjust', label: t.tabAdjust, icon: <Sliders className="w-4 h-4" /> },
  ];

  return (
    <aside className="apple-card rounded-3xl flex flex-col overflow-hidden w-full lg:w-[384px] shrink-0">
      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label="Studio tools"
        className="grid grid-cols-5 gap-1 p-2 bg-[#F5F5F7] border-b border-black/[0.06]"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-[11px] font-semibold transition-all whitespace-nowrap ${
                active
                  ? 'bg-white text-[#0D9488] shadow-sm'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Inspector Scrollable Body */}
      <div className="p-4 sm:p-5 space-y-5 max-h-[580px] overflow-y-auto">
        {/* TAB 1: BACKGROUND & BOKEH */}
        {activeTab === 'background' && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'transparent', label: t.bgModeTransparent },
                  { id: 'solid', label: t.bgModeSolid },
                  { id: 'gradient', label: t.bgModeGradient },
                  { id: 'bokeh', label: t.bgModeBokeh },
                  { id: 'image', label: t.bgModeImage },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    onUpdateState((prev) => ({
                      ...prev,
                      background: { ...prev.background, mode: m.id },
                    }))
                  }
                  className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-all truncate ${
                    state.background.mode === m.id
                      ? 'bg-[#1E293B] text-white border-[#1E293B]'
                      : 'bg-[#F5F5F7] text-[#1D1D1F] border-black/[0.05] hover:bg-[#ECEEF2]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {state.background.mode === 'solid' && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#6E6E73]">{t.bgPresetsTitle}</div>
                <div className="grid grid-cols-4 gap-2">
                  {SOLID_COLOR_PRESETS.map((preset) => {
                    const selected =
                      state.background.solidColor.toLowerCase() === preset.hex.toLowerCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        title={t[preset.labelKey]}
                        aria-label={t[preset.labelKey]}
                        onClick={() =>
                          onUpdateState((prev) => ({
                            ...prev,
                            background: { ...prev.background, solidColor: preset.hex },
                          }))
                        }
                        className={`h-10 rounded-xl border transition-all ${
                          selected
                            ? 'ring-2 ring-[#0D9488] ring-offset-2 border-black/15'
                            : 'border-black/10 hover:scale-105'
                        }`}
                        style={{ backgroundColor: preset.hex }}
                      />
                    );
                  })}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-black/[0.06]">
                  <label htmlFor="bg-custom-color" className="text-xs font-medium text-[#6E6E73]">
                    {t.bgCustomColor}
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono-tabular text-[#1D1D1F]">
                      {state.background.solidColor.toUpperCase()}
                    </span>
                    <input
                      id="bg-custom-color"
                      type="color"
                      value={state.background.solidColor}
                      onChange={(e) =>
                        onUpdateState((prev) => ({
                          ...prev,
                          background: { ...prev.background, solidColor: e.target.value },
                        }))
                      }
                      className="w-8 h-8 rounded-lg border border-black/10 cursor-pointer bg-transparent"
                    />
                  </div>
                </div>
              </div>
            )}

            {state.background.mode === 'gradient' && (
              <div className="grid grid-cols-3 gap-2.5">
                {MESH_GRADIENT_PRESETS.map((grad) => {
                  const selected = state.background.gradientId === grad.id;
                  return (
                    <button
                      key={grad.id}
                      type="button"
                      aria-label={grad.id}
                      onClick={() =>
                        onUpdateState((prev) => ({
                          ...prev,
                          background: { ...prev.background, gradientId: grad.id },
                        }))
                      }
                      className={`h-14 rounded-2xl border transition-all ${
                        selected
                          ? 'ring-2 ring-[#0D9488] ring-offset-2 border-black/15'
                          : 'border-black/10 hover:scale-[1.03]'
                      }`}
                      style={{ background: grad.css }}
                    />
                  );
                })}
              </div>
            )}

            {state.background.mode === 'bokeh' && (
              <div className="space-y-3 rounded-2xl bg-[#F5F5F7] p-3.5 border border-black/[0.05]">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1D1D1F]">
                  <Aperture className="w-4 h-4 text-[#0D9488]" />
                  <span>{t.bgBokehStrength}</span>
                </div>
                <SliderRow
                  label={t.bgModeBokeh}
                  value={state.background.bokehBlur}
                  min={2}
                  max={40}
                  unit="px"
                  onChange={(val) =>
                    onUpdateState((prev) => ({
                      ...prev,
                      background: { ...prev.background, bokehBlur: val },
                    }))
                  }
                />
                <p className="text-[11px] text-[#6E6E73] leading-relaxed">{t.bgBokehHint}</p>
              </div>
            )}

            {state.background.mode === 'image' && (
              <div className="space-y-3">
                <input
                  ref={bgFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onUploadCustomBg(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => bgFileInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#F5F5F7] hover:bg-[#ECEEF2] border border-black/[0.06] text-xs font-semibold text-[#1D1D1F] transition-colors"
                >
                  <Upload className="w-4 h-4 text-[#0D9488]" />
                  <span>{t.bgUploadImage}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: TEXT BEHIND SUBJECT */}
        {activeTab === 'text' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={handleAddText}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold shadow-sm active:scale-[0.98] transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addTextBtn}</span>
            </button>

            {state.textLayers.length === 0 ? (
              <div className="rounded-2xl bg-[#F5F5F7] p-4 text-center text-xs text-[#6E6E73] leading-relaxed">
                {t.textEmptyHint}
              </div>
            ) : (
              <>
                {/* Layer Selector Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {state.textLayers.map((layer) => {
                    const isSelected = selectedLayer?.id === layer.id;
                    return (
                      <button
                        key={layer.id}
                        type="button"
                        onClick={() => onSelectTextId(layer.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all max-w-[140px] ${
                          isSelected
                            ? 'bg-[#1E293B] text-white border-[#1E293B]'
                            : 'bg-[#F5F5F7] text-[#1D1D1F] border-black/[0.05]'
                        }`}
                      >
                        <Layers className="w-3 h-3 shrink-0" />
                        <span className="truncate">{layer.text || '...'}</span>
                      </button>
                    );
                  })}
                </div>

                {selectedLayer && (
                  <div className="space-y-4 pt-2 border-t border-black/[0.06]">
                    {/* Behind vs Front Toggle */}
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F5F5F7] border border-black/[0.04]">
                      <button
                        type="button"
                        onClick={() => updateSelectedText({ placement: 'behind' })}
                        className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                          selectedLayer.placement === 'behind'
                            ? 'bg-white text-[#0D9488] shadow-sm'
                            : 'text-[#6E6E73]'
                        }`}
                      >
                        {t.textPlacementBehind}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSelectedText({ placement: 'front' })}
                        className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                          selectedLayer.placement === 'front'
                            ? 'bg-white text-[#0D9488] shadow-sm'
                            : 'text-[#6E6E73]'
                        }`}
                      >
                        {t.textPlacementFront}
                      </button>
                    </div>

                    {/* Quick Typography Style Presets */}
                    <div>
                      <div className="text-xs font-medium text-[#6E6E73] mb-1.5">
                        {t.textPresetsLabel}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedText({
                              fontFamily: lang === 'ar' ? 'Cairo' : 'Plus Jakarta Sans',
                              fontWeight: 800,
                              color: '#1D1D1F',
                              strokeWidth: 0,
                              shadow: false,
                            })
                          }
                          className="py-1.5 px-2 rounded-lg bg-[#F5F5F7] hover:bg-[#ECEEF2] border border-black/[0.05] text-[11px] font-semibold text-[#1D1D1F] transition-colors truncate"
                        >
                          {t.textPresetEditorial}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedText({
                              fontFamily: lang === 'ar' ? 'Readex Pro' : 'Anton',
                              fontWeight: 800,
                              color: '#FFFFFF',
                              strokeColor: '#0F172A',
                              strokeWidth: 6,
                              shadow: true,
                            })
                          }
                          className="py-1.5 px-2 rounded-lg bg-[#F5F5F7] hover:bg-[#ECEEF2] border border-black/[0.05] text-[11px] font-semibold text-[#1D1D1F] transition-colors truncate"
                        >
                          {t.textPresetImpact}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedText({
                              fontFamily: lang === 'ar' ? 'Tajawal' : 'Playfair Display',
                              fontWeight: 700,
                              color: '#0D9488',
                              strokeWidth: 0,
                              shadow: false,
                            })
                          }
                          className="py-1.5 px-2 rounded-lg bg-[#F5F5F7] hover:bg-[#ECEEF2] border border-black/[0.05] text-[11px] font-semibold text-[#1D1D1F] transition-colors truncate"
                        >
                          {t.textPresetSerif}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="text-layer-input"
                        className="block text-xs font-medium text-[#6E6E73] mb-1.5"
                      >
                        {t.textContentLabel}
                      </label>
                      <textarea
                        id="text-layer-input"
                        rows={2}
                        value={selectedLayer.text}
                        onChange={(e) => updateSelectedText({ text: e.target.value })}
                        className="w-full rounded-xl bg-[#F5F5F7] border border-black/[0.07] px-3 py-2 text-sm font-semibold text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="text-font-select"
                        className="block text-xs font-medium text-[#6E6E73] mb-1.5"
                      >
                        {t.textFontLabel}
                      </label>
                      <select
                        id="text-font-select"
                        value={selectedLayer.fontFamily}
                        onChange={(e) => updateSelectedText({ fontFamily: e.target.value })}
                        className="w-full rounded-xl bg-[#F5F5F7] border border-black/[0.07] px-3 py-2 text-xs font-semibold text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                      >
                        {STUDIO_FONTS.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <SliderRow
                      label={t.textSizeLabel}
                      value={selectedLayer.fontSize}
                      min={5}
                      max={45}
                      unit="%"
                      onChange={(val) => updateSelectedText({ fontSize: val })}
                    />

                    <SliderRow
                      label={t.textRotationLabel}
                      value={selectedLayer.rotation}
                      min={-45}
                      max={45}
                      unit="°"
                      onChange={(val) => updateSelectedText({ rotation: val })}
                    />

                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex items-center justify-between rounded-xl bg-[#F5F5F7] px-3 py-2">
                        <span className="text-xs font-medium text-[#6E6E73]">{t.textColorLabel}</span>
                        <input
                          type="color"
                          aria-label={t.textColorLabel}
                          value={selectedLayer.color}
                          onChange={(e) => updateSelectedText({ color: e.target.value })}
                          className="w-6 h-6 rounded border border-black/10 cursor-pointer"
                        />
                      </div>
                      <div className="flex items-center justify-between rounded-xl bg-[#F5F5F7] px-3 py-2">
                        <span className="text-xs font-medium text-[#6E6E73]">{t.textStrokeLabel}</span>
                        <input
                          type="color"
                          aria-label={t.textStrokeLabel}
                          value={selectedLayer.strokeColor}
                          onChange={(e) => updateSelectedText({ strokeColor: e.target.value })}
                          className="w-6 h-6 rounded border border-black/10 cursor-pointer"
                        />
                      </div>
                    </div>

                    <SliderRow
                      label={t.textStrokeLabel}
                      value={selectedLayer.strokeWidth}
                      min={0}
                      max={16}
                      unit="px"
                      onChange={(val) => updateSelectedText({ strokeWidth: val })}
                    />

                    <div className="flex items-center justify-between pt-1">
                      <label className="flex items-center gap-2 text-xs font-medium text-[#1D1D1F] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedLayer.shadow}
                          onChange={(e) => updateSelectedText({ shadow: e.target.checked })}
                          className="rounded text-[#0D9488] focus:ring-[#0D9488]"
                        />
                        <span>{t.textShadowToggle}</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => deleteTextLayer(selectedLayer.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.textDeleteBtn}</span>
                      </button>
                    </div>

                    <p className="text-[11px] text-[#6E6E73]">{t.textDragHint}</p>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 3: STICKER BORDER & DROP SHADOW */}
        {activeTab === 'effects' && (
          <div className="space-y-5">
            {/* YouTube Sticker Border */}
            <div className="rounded-2xl bg-[#F5F5F7] p-4 space-y-3.5 border border-black/[0.05]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1D1D1F]">{t.stickerTitle}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={state.sticker.enabled}
                  aria-label={t.stickerEnable}
                  onClick={() =>
                    onUpdateState((prev) => ({
                      ...prev,
                      sticker: { ...prev.sticker, enabled: !prev.sticker.enabled },
                    }))
                  }
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                    state.sticker.enabled ? 'bg-[#0D9488]' : 'bg-black/20'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      state.sticker.enabled
                        ? lang === 'ar'
                          ? '-translate-x-5'
                          : 'translate-x-5'
                        : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {state.sticker.enabled && (
                <>
                  <SliderRow
                    label={t.stickerThickness}
                    value={state.sticker.thickness}
                    min={2}
                    max={40}
                    unit="px"
                    onChange={(val) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        sticker: { ...prev.sticker, thickness: val },
                      }))
                    }
                  />
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-medium text-[#6E6E73]">{t.stickerColor}</span>
                    <div className="flex items-center gap-1.5">
                      {['#FFFFFF', '#0D9488', '#FACC15', '#1D1D1F'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={c}
                          onClick={() =>
                            onUpdateState((prev) => ({
                              ...prev,
                              sticker: { ...prev.sticker, color: c },
                            }))
                          }
                          className={`w-6 h-6 rounded-full border ${
                            state.sticker.color.toLowerCase() === c.toLowerCase()
                              ? 'ring-2 ring-[#0D9488] ring-offset-1 border-black/20'
                              : 'border-black/15'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                      <input
                        type="color"
                        aria-label={t.stickerColor}
                        value={state.sticker.color}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            sticker: { ...prev.sticker, color: e.target.value },
                          }))
                        }
                        className="w-6 h-6 rounded cursor-pointer border border-black/10"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Studio Drop Shadow */}
            <div className="rounded-2xl bg-[#F5F5F7] p-4 space-y-3.5 border border-black/[0.05]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1D1D1F]">{t.shadowTitle}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={state.shadow.enabled}
                  aria-label={t.shadowEnable}
                  onClick={() =>
                    onUpdateState((prev) => ({
                      ...prev,
                      shadow: { ...prev.shadow, enabled: !prev.shadow.enabled },
                    }))
                  }
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                    state.shadow.enabled ? 'bg-[#0D9488]' : 'bg-black/20'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      state.shadow.enabled
                        ? lang === 'ar'
                          ? '-translate-x-5'
                          : 'translate-x-5'
                        : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {state.shadow.enabled && (
                <>
                  <SliderRow
                    label={t.shadowOffsetX}
                    value={state.shadow.offsetX}
                    min={-60}
                    max={60}
                    unit="px"
                    onChange={(val) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        shadow: { ...prev.shadow, offsetX: val },
                      }))
                    }
                  />
                  <SliderRow
                    label={t.shadowOffsetY}
                    value={state.shadow.offsetY}
                    min={-60}
                    max={60}
                    unit="px"
                    onChange={(val) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        shadow: { ...prev.shadow, offsetY: val },
                      }))
                    }
                  />
                  <SliderRow
                    label={t.shadowBlur}
                    value={state.shadow.blur}
                    min={0}
                    max={80}
                    unit="px"
                    onChange={(val) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        shadow: { ...prev.shadow, blur: val },
                      }))
                    }
                  />
                  <SliderRow
                    label={t.shadowOpacity}
                    value={Math.round(state.shadow.opacity * 100)}
                    min={5}
                    max={95}
                    unit="%"
                    onChange={(val) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        shadow: { ...prev.shadow, opacity: val / 100 },
                      }))
                    }
                  />
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-medium text-[#6E6E73]">{t.shadowColor}</span>
                    <input
                      type="color"
                      aria-label={t.shadowColor}
                      value={state.shadow.color}
                      onChange={(e) =>
                        onUpdateState((prev) => ({
                          ...prev,
                          shadow: { ...prev.shadow, color: e.target.value },
                        }))
                      }
                      className="w-7 h-7 rounded border border-black/10 cursor-pointer"
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: MAGIC BRUSH (ERASE & RESTORE) */}
        {activeTab === 'brush' && (
          <div className="space-y-4">
            <div className="text-xs font-bold text-[#1D1D1F]">{t.brushTitle}</div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F5F5F7] border border-black/[0.04]">
              <button
                type="button"
                onClick={() => onChangeBrush({ ...brush, mode: 'erase' })}
                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-all ${
                  brush.mode === 'erase' ? 'bg-white text-red-600 shadow-sm' : 'text-[#6E6E73]'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>{t.brushErase}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeBrush({ ...brush, mode: 'restore' })}
                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-all ${
                  brush.mode === 'restore' ? 'bg-white text-[#0D9488] shadow-sm' : 'text-[#6E6E73]'
                }`}
              >
                <Paintbrush className="w-3.5 h-3.5" />
                <span>{t.brushRestore}</span>
              </button>
            </div>

            <SliderRow
              label={t.brushSize}
              value={brush.size}
              min={8}
              max={120}
              unit="px"
              onChange={(val) => onChangeBrush({ ...brush, size: val })}
            />

            <SliderRow
              label={t.brushFeather}
              value={brush.feather}
              min={0}
              max={100}
              unit="%"
              onChange={(val) => onChangeBrush({ ...brush, feather: val })}
            />

            <p className="text-[11px] text-[#6E6E73] leading-relaxed">{t.brushHint}</p>

            <button
              type="button"
              onClick={onResetMask}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#F5F5F7] hover:bg-[#ECEEF2] border border-black/[0.06] text-xs font-semibold text-[#1D1D1F] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.brushResetMask}</span>
            </button>
          </div>
        )}

        {/* TAB 5: COLOR ADJUSTMENTS & SMART RESIZER */}
        {activeTab === 'adjust' && (
          <div className="space-y-5">
            {/* Aspect Ratio Presets */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[#1D1D1F]">{t.aspectTitle}</div>
              <div className="grid grid-cols-2 gap-1.5">
                {ASPECT_RATIO_PRESETS.map((preset) => {
                  const labelMap: Record<AspectPresetId, string> = {
                    original: t.aspectOriginal,
                    square: t.aspectSquare,
                    youtube: t.aspectYoutube,
                    reels: t.aspectReels,
                    id: t.aspectId,
                  };
                  const active = state.aspectPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onUpdateState((prev) => ({
                          ...prev,
                          aspectPreset: preset.id,
                        }))
                      }
                      className={`py-2 px-2.5 rounded-xl text-xs font-semibold border text-start transition-all truncate ${
                        active
                          ? 'bg-[#1E293B] text-white border-[#1E293B]'
                          : 'bg-[#F5F5F7] text-[#1D1D1F] border-black/[0.05] hover:bg-[#ECEEF2]'
                      }`}
                    >
                      {labelMap[preset.id]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Subject Color Grade */}
            <div className="space-y-3 pt-3 border-t border-black/[0.06]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1D1D1F]">{t.adjustSubjectTitle}</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateState((prev) => ({
                      ...prev,
                      subjectAdjust: { ...DEFAULT_ADJUSTMENTS },
                      backgroundAdjust: { ...DEFAULT_ADJUSTMENTS },
                    }))
                  }
                  className="text-[11px] font-semibold text-[#0D9488] hover:underline"
                >
                  {t.resetAdjust}
                </button>
              </div>
              <SliderRow
                label={t.brightness}
                value={state.subjectAdjust.brightness}
                min={50}
                max={150}
                unit="%"
                onChange={(val) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    subjectAdjust: { ...prev.subjectAdjust, brightness: val },
                  }))
                }
              />
              <SliderRow
                label={t.contrast}
                value={state.subjectAdjust.contrast}
                min={50}
                max={150}
                unit="%"
                onChange={(val) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    subjectAdjust: { ...prev.subjectAdjust, contrast: val },
                  }))
                }
              />
              <SliderRow
                label={t.saturation}
                value={state.subjectAdjust.saturation}
                min={0}
                max={200}
                unit="%"
                onChange={(val) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    subjectAdjust: { ...prev.subjectAdjust, saturation: val },
                  }))
                }
              />
              <SliderRow
                label={t.warmth}
                value={state.subjectAdjust.warmth}
                min={-50}
                max={50}
                onChange={(val) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    subjectAdjust: { ...prev.subjectAdjust, warmth: val },
                  }))
                }
              />
            </div>

            {/* Background Color Grade */}
            <div className="space-y-3 pt-3 border-t border-black/[0.06]">
              <div className="text-xs font-bold text-[#1D1D1F]">{t.adjustBgTitle}</div>
              <SliderRow
                label={t.brightness}
                value={state.backgroundAdjust.brightness}
                min={50}
                max={150}
                unit="%"
                onChange={(val) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    backgroundAdjust: { ...prev.backgroundAdjust, brightness: val },
                  }))
                }
              />
              <SliderRow
                label={t.contrast}
                value={state.backgroundAdjust.contrast}
                min={50}
                max={150}
                unit="%"
                onChange={(val) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    backgroundAdjust: { ...prev.backgroundAdjust, contrast: val },
                  }))
                }
              />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
