import React from "react";

interface LogoProps {
  size?: number;
  darkContainer?: boolean;
  className?: string;
}

/**
 * Logo SVG resmi Angkringan 6 SKS (porting setia dari BrandLogo.kt):
 * Cangkir kopi hangat, aksen angka 6, dan enam titik identitas 6 SKS.
 */
export function AngkringanLogoMark({
  size = 42,
  darkContainer = true,
  className = "",
}: LogoProps) {
  const bg = darkContainer ? "#30231D" : "#F8F1E7";
  const cupColor = darkContainer ? "#F8F1E7" : "#30231D";
  const accent = "#C38A4A";
  const sixColor = darkContainer ? "#30231D" : "#F8F1E7";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Logo Angkringan 6 SKS"
    >
      <rect width="100" height="100" rx="26" fill={bg} />
      {/* Enam titik di atas cangkir */}
      <circle cx="27" cy="24" r="3.6" fill={accent} />
      <circle cx="37" cy="18" r="3.6" fill={accent} />
      <circle cx="48" cy="15" r="3.6" fill={cupColor} />
      <circle cx="59" cy="18" r="3.6" fill={cupColor} />
      <circle cx="69" cy="24" r="3.6" fill={accent} />
      <circle cx="48" cy="26" r="3.6" fill={accent} />
      {/* Pegangan cangkir */}
      <path
        d="M71 43 C85 43, 85 64, 69 64"
        stroke={accent}
        strokeWidth="6.5"
        strokeLinecap="round"
        fill="none"
      />
      {/* Badan cangkir */}
      <path
        d="M22 36 L72 36 L67 71 C66 78, 60 81, 53 81 L41 81 C34 81, 28 78, 27 71 Z"
        fill={cupColor}
      />
      {/* Tatakan */}
      <rect x="18" y="84" width="60" height="6" rx="3" fill={accent} />
      {/* Angka 6 bergaya halus */}
      <path
        d="M54 44 C41 43, 36 54, 37 64 C38 72, 44 75, 50 74 C57 73, 60 68, 59 63 C58 57, 53 55, 47 56 C42 57, 39 60, 38 63"
        stroke={sixColor}
        strokeWidth="5.8"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function BrandHeaderLockup({
  title = "ANGKRINGAN 6 SKS",
  subtitle = "Cloud POS · Kopi & Gorengan",
  logoSize = 40,
  lightText = false,
}: {
  title?: string;
  subtitle?: string;
  logoSize?: number;
  lightText?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <AngkringanLogoMark size={logoSize} darkContainer={!lightText} className="shrink-0" />
      <div className="min-w-0">
        <div
          className={`font-extrabold tracking-wide text-sm leading-tight truncate ${
            lightText ? "text-warm-cream" : "text-dark-coffee"
          }`}
        >
          {title}
        </div>
        <div
          className={`text-[11px] font-medium truncate ${
            lightText ? "text-warm-sand/75" : "text-muted-gray"
          }`}
        >
          {subtitle}
        </div>
      </div>
    </div>
  );
}
