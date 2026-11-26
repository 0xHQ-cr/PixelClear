import React, { useState } from 'react';
import { BRAND_CONFIG } from '../config';

interface BrandLogoProps {
  size?: number;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 32 }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="9" fill={BRAND_CONFIG.slateColor} />
        <circle cx="16" cy="16" r="6" stroke="#FFFFFF" strokeWidth="2.2" />
        <circle cx="16" cy="16" r="2.5" fill={BRAND_CONFIG.accentColor} />
      </svg>
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className="shrink-0 rounded-xl bg-white border border-black/[0.08] p-0.5 shadow-xs overflow-hidden flex items-center justify-center"
    >
      <img
        src={BRAND_CONFIG.logoUrl}
        alt={BRAND_CONFIG.nameEn}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-contain mix-blend-multiply"
      />
    </div>
  );
};
