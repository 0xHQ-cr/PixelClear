import React, { useState } from 'react';
import { ChevronDown, FolderArchive, Layers, ShieldCheck, Sparkles } from 'lucide-react';
import { BRAND_CONFIG } from '../config';
import { getTranslations } from '../i18n';
import { LanguageCode } from '../types/studio';
import { BrandLogo } from './BrandLogo';

interface ShowcaseSectionProps {
  lang: LanguageCode;
}

export const ShowcaseSection: React.FC<ShowcaseSectionProps> = ({ lang }) => {
  const t = getTranslations(lang);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const faqs = [
    { q: t.faq1Q, a: t.faq1A },
    { q: t.faq2Q, a: t.faq2A },
    { q: t.faq3Q, a: t.faq3A },
    { q: t.faq4Q, a: t.faq4A },
  ];

  const brandName = lang === 'ar' ? BRAND_CONFIG.nameAr : BRAND_CONFIG.nameEn;

  return (
    <div id="showcase" className="mx-auto w-full max-w-[1400px] px-3 sm:px-6 pt-6 pb-14 space-y-14">
      {/* 1. Asymmetric Bento Capabilities Showcase */}
      <section aria-labelledby="showcase-heading" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2
              id="showcase-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1D1D1F] text-balance"
            >
              {t.showcaseHeading}
            </h2>
            <p className="text-sm sm:text-base text-[#6E6E73] mt-2 leading-relaxed">
              {t.showcaseSubheading}
            </p>
          </div>
          <div className="text-xs font-medium text-[#6E6E73] flex items-center gap-2 shrink-0">
            <span>WebAssembly</span>
            <span aria-hidden="true">·</span>
            <span>ONNX Runtime</span>
            <span aria-hidden="true">·</span>
            <span>Client-Side ZIP</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Bento Card 1 (Span 2) */}
          <article className="md:col-span-2 apple-card rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <span className="text-xs font-mono-tabular text-[#6E6E73]">01 · Privacy</span>
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-[#1D1D1F] mb-2">
                {t.bento1Title}
              </h3>
              <p className="text-sm text-[#6E6E73] leading-relaxed max-w-xl">{t.bento1Desc}</p>
            </div>
          </article>

          {/* Bento Card 2 (Span 1) */}
          <article className="apple-card rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-[#1E293B]/10 text-[#1E293B] flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <span className="text-xs font-mono-tabular text-[#6E6E73]">02 · Precision</span>
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-[#1D1D1F] mb-2">
                {t.bento2Title}
              </h3>
              <p className="text-sm text-[#6E6E73] leading-relaxed">{t.bento2Desc}</p>
            </div>
          </article>

          {/* Bento Card 3 (Span 1) */}
          <article className="apple-card rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-[#1E293B]/10 text-[#1E293B] flex items-center justify-center">
                <Layers className="w-5 h-5" />
              </div>
              <span className="text-xs font-mono-tabular text-[#6E6E73]">03 · Layers</span>
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-[#1D1D1F] mb-2">
                {t.bento3Title}
              </h3>
              <p className="text-sm text-[#6E6E73] leading-relaxed">{t.bento3Desc}</p>
            </div>
          </article>

          {/* Bento Card 4 (Span 2) */}
          <article className="md:col-span-2 apple-card rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center">
                <FolderArchive className="w-5 h-5" />
              </div>
              <span className="text-xs font-mono-tabular text-[#6E6E73]">04 · Batch ZIP</span>
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-[#1D1D1F] mb-2">
                {t.bento4Title}
              </h3>
              <p className="text-sm text-[#6E6E73] leading-relaxed max-w-xl">{t.bento4Desc}</p>
            </div>
          </article>
        </div>
      </section>

      {/* 2. Architectural 3-Step Workflow (Hairline Dividers, Zero Nested Cards) */}
      <section aria-labelledby="workflow-heading" className="apple-card rounded-3xl p-6 sm:p-9">
        <h2
          id="workflow-heading"
          className="text-xl sm:text-2xl font-bold tracking-tight text-[#1D1D1F] mb-6"
        >
          {t.workflowTitle}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x rtl:md:divide-x-reverse divide-black/[0.06]">
          {[
            { num: '01', title: t.step1Title, desc: t.step1Desc },
            { num: '02', title: t.step2Title, desc: t.step2Desc },
            { num: '03', title: t.step3Title, desc: t.step3Desc },
          ].map((step) => (
            <div
              key={step.num}
              className="py-5 md:py-0 md:px-6 first:pt-0 md:first:ps-0 last:pb-0 md:last:pe-0"
            >
              <span className="inline-block text-xs font-mono-tabular font-semibold text-[#0D9488] mb-2">
                {step.num}
              </span>
              <h3 className="text-base font-bold text-[#1D1D1F] mb-1.5">{step.title}</h3>
              <p className="text-sm text-[#6E6E73] leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Tasteful Slim Sponsor / Ad Slot (cleanly placed after proof/workflow) */}
      {BRAND_CONFIG.enableAds && (
        <aside className="apple-glass rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-[11px] font-semibold text-[#0D9488] shrink-0">
              {t.sponsorLabel}
            </span>
            <span className="text-black/15 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <div className="text-xs sm:text-sm font-medium text-[#1D1D1F] truncate">
              {t.sponsorHeadline}
            </div>
          </div>
          <div className="text-xs text-[#6E6E73] shrink-0">{t.sponsorDesc}</div>
        </aside>
      )}

      {/* 4. FAQ Accordion */}
      <section aria-labelledby="faq-heading" className="max-w-3xl mx-auto space-y-4">
        <h2
          id="faq-heading"
          className="text-xl sm:text-2xl font-bold tracking-tight text-[#1D1D1F] text-center mb-6"
        >
          {t.faqTitle}
        </h2>
        <div className="space-y-2.5">
          {faqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx} className="apple-card rounded-2xl overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-start font-semibold text-sm text-[#1D1D1F] hover:bg-black/[0.015] transition-colors"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#6E6E73] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs sm:text-sm text-[#6E6E73] leading-relaxed border-t border-black/[0.04] pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Structured PixelClear Footer */}
      <footer className="pt-8 border-t border-black/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6E6E73]">
        <div className="flex items-center gap-2.5">
          <BrandLogo size={24} />
          <span className="font-bold text-sm text-[#1D1D1F]">{brandName}</span>
          <span aria-hidden="true">·</span>
          <span>{t.brandSubtitle}</span>
        </div>
        <span>{t.footerCopy}</span>
      </footer>
    </div>
  );
};
