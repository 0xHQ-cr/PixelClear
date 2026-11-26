import React from 'react';
import { Download, Layers, Plus, Sparkles, Cpu, Cloud, Globe } from 'lucide-react';
import { BRAND_CONFIG } from '../config';
import { LANGUAGE_LABELS, getTranslations } from '../i18n';
import { AiEngineId, LanguageCode, StudioMode } from '../types/studio';
import { BrandLogo } from './BrandLogo';

interface FloatingHeaderProps {
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  mode: StudioMode;
  onChangeMode: (mode: StudioMode) => void;
  engine: AiEngineId;
  onChangeEngine: (engine: AiEngineId) => void;
  hasSingleImage: boolean;
  onNewImage: () => void;
  onOpenExport: () => void;
}

export const FloatingHeader: React.FC<FloatingHeaderProps> = ({
  lang,
  onChangeLang,
  mode,
  onChangeMode,
  engine,
  onChangeEngine,
  hasSingleImage,
  onNewImage,
  onOpenExport,
}) => {
  const t = getTranslations(lang);
  const brandName = lang === 'ar' ? BRAND_CONFIG.nameAr : BRAND_CONFIG.nameEn;

  return (
    <header className="sm:sticky sm:top-3 z-40 mx-auto w-full max-w-[1400px] px-3 sm:px-6 pt-3 sm:pt-0">
      <div className="apple-glass rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        {/* Brand Wordmark + Flat 2D Vector Mark */}
        <a
          href="#top"
          className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] rounded-xl px-1 py-0.5"
        >
          <BrandLogo size={28} />
          <span className="text-[15px] sm:text-base font-bold tracking-tight text-[#1D1D1F] whitespace-nowrap">
            {brandName}
          </span>
        </a>

        {/* iOS Segmented Mode Switcher with sliding white pill */}
        <div
          role="tablist"
          aria-label="Studio mode"
          className="relative grid grid-cols-2 items-center p-1 rounded-xl bg-black/[0.05] border border-black/[0.04] shrink-0"
        >
          <div
            aria-hidden="true"
            className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-[9px] bg-white shadow-sm transition-transform duration-200 spring-transition"
            style={{
              insetInlineStart: '4px',
              transform:
                mode === 'batch'
                  ? lang === 'ar'
                    ? 'translateX(-100%)'
                    : 'translateX(100%)'
                  : 'translateX(0)',
            }}
          />
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'single'}
            onClick={() => onChangeMode('single')}
            className={`relative z-10 flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-[13px] font-semibold rounded-[9px] whitespace-nowrap transition-colors ${
              mode === 'single' ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{t.modeSingle}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'batch'}
            onClick={() => onChangeMode('batch')}
            className={`relative z-10 flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-[13px] font-semibold rounded-[9px] whitespace-nowrap transition-colors ${
              mode === 'batch' ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>{t.modeBatch}</span>
          </button>
        </div>

        {/* Controls: Engine Selector + Language Switcher + Primary Actions */}
        <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
          {/* AI Engine Selector */}
          <div className="relative flex items-center bg-black/[0.04] hover:bg-black/[0.06] border border-black/[0.05] rounded-xl px-2.5 py-1.5 transition-colors max-w-[190px] sm:max-w-none">
            {engine === 'cloud' ? (
              <Cloud className="w-3.5 h-3.5 text-[#0D9488] shrink-0 me-1.5" aria-hidden="true" />
            ) : (
              <Cpu className="w-3.5 h-3.5 text-[#0D9488] shrink-0 me-1.5" aria-hidden="true" />
            )}
            <label htmlFor="ai-engine-select" className="sr-only">
              {t.engineLabel}
            </label>
            <select
              id="ai-engine-select"
              aria-label={t.engineLabel}
              value={engine}
              onChange={(e) => onChangeEngine(e.target.value as AiEngineId)}
              className="bg-transparent text-xs font-semibold text-[#1D1D1F] focus:outline-none cursor-pointer pe-1 truncate max-w-full"
            >
              <option value="rmbg">{t.engineRmbg}</option>
              <option value="imgly">{t.engineImgly}</option>
              <option value="cloud">{t.engineCloud}</option>
            </select>
          </div>

          {/* Language Switcher */}
          <div className="relative flex items-center bg-black/[0.04] hover:bg-black/[0.06] border border-black/[0.05] rounded-xl px-2.5 py-1.5 transition-colors">
            <Globe className="w-3.5 h-3.5 text-[#6E6E73] shrink-0 me-1.5" aria-hidden="true" />
            <label htmlFor="lang-select" className="sr-only">
              Language
            </label>
            <select
              id="lang-select"
              aria-label="Language"
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as LanguageCode)}
              className="bg-transparent text-xs font-semibold text-[#1D1D1F] focus:outline-none cursor-pointer"
            >
              {(['en', 'ar', 'pt', 'fr'] as LanguageCode[]).map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_LABELS[code].short} · {LANGUAGE_LABELS[code].name}
                </option>
              ))}
            </select>
          </div>

          {mode === 'single' && hasSingleImage && (
            <>
              <button
                type="button"
                onClick={onNewImage}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#1D1D1F] bg-black/[0.05] hover:bg-black/[0.09] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.newImageBtn}</span>
              </button>
              <button
                type="button"
                onClick={onOpenExport}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] active:scale-[0.98] shadow-sm transition-all whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.exportBtn}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
