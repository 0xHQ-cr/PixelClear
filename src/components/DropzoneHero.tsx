import React, { useRef, useState } from 'react';
import { CheckCircle2, HardDriveDownload, ImagePlus, Sparkles, Upload } from 'lucide-react';
import { SAMPLE_PHOTOS } from '../config';
import { getTranslations } from '../i18n';
import { LanguageCode } from '../types/studio';

interface DropzoneHeroProps {
  lang: LanguageCode;
  onSelectFile: (file: File) => void;
  onSelectSample: (url: string, label: string) => void;
  disabled?: boolean;
  isModelCached?: boolean;
}

export const DropzoneHero: React.FC<DropzoneHeroProps> = ({
  lang,
  onSelectFile,
  onSelectSample,
  disabled = false,
  isModelCached = false,
}) => {
  const t = getTranslations(lang);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0 || disabled) return;
    const file = files[0];
    if (file.type.startsWith('image/')) {
      onSelectFile(file);
    }
  };

  return (
    <section className="mx-auto w-full max-w-5xl px-3 sm:px-6 pt-6 pb-8">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`apple-card rounded-3xl p-6 sm:p-10 text-center transition-all duration-300 spring-transition ${
          isDragging
            ? 'ring-2 ring-[#0D9488] shadow-xl scale-[1.01] bg-white'
            : 'hover:shadow-lg'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />

        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center mb-4">
          <ImagePlus className="w-7 h-7" strokeWidth={1.75} />
        </div>

        <p className="text-xs font-medium text-[#0D9488] tracking-wide mb-2">
          {t.heroKicker}
        </p>

        <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#1D1D1F] text-balance mb-2.5">
          {t.dropTitle}
        </h1>
        <p className="text-sm sm:text-[15px] text-[#6E6E73] max-w-xl mx-auto mb-6 leading-relaxed">
          {t.dropSubtitle}
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-3">
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl bg-[#1E293B] hover:bg-[#0F172A] text-white text-sm font-semibold shadow-sm active:scale-[0.98] transition-all disabled:opacity-50 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>{t.dropChooseFile}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#6E6E73]">
          <span className="font-mono-tabular tracking-wide">{t.dropFormats}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            {isModelCached ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
                <span className="text-[#0D9488]">{t.cacheReadyText}</span>
              </>
            ) : (
              <>
                <HardDriveDownload className="w-3.5 h-3.5 text-[#6E6E73] shrink-0" />
                <span>{t.cacheFirstRunText}</span>
              </>
            )}
          </span>
        </div>

        <div className="my-7 border-t border-black/[0.06]" />

        {/* 1-Click Studio Sample Strip */}
        <div>
          <p className="text-xs sm:text-[13px] font-medium text-[#6E6E73] mb-4 flex items-center justify-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#0D9488]" />
            <span>{t.samplesHeading}</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto">
            {SAMPLE_PHOTOS.map((sample) => {
              const label = t[sample.labelKey];
              return (
                <button
                  key={sample.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelectSample(sample.url, label)}
                  className="group flex items-center gap-3.5 p-3 rounded-2xl bg-[#F5F5F7] hover:bg-[#ECEEF2] border border-black/[0.05] hover:border-[#0D9488]/30 text-start active:scale-[0.98] transition-all disabled:opacity-50"
                >
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-white shrink-0 border border-black/[0.06]">
                    <img
                      src={sample.url}
                      alt={label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#1D1D1F] truncate">{label}</div>
                    <div className="text-xs text-[#0D9488] font-medium mt-0.5">{t.sampleCta}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
