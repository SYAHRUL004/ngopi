import React from "react";
import { ProductType } from "@/lib/types";

interface ProductArtworkProps {
  imageUrl: string | null;
  productType: ProductType;
  alt: string;
  className?: string;
}

/**
 * Menampilkan foto produk dari Supabase Cloud Storage (jika diunggah Admin),
 * atau ilustrasi SVG Modern Rustic yang identik dengan aplikasi Angkringan 6 SKS.
 */
export function ProductArtwork({
  imageUrl,
  productType,
  alt,
  className = "w-full h-32",
}: ProductArtworkProps) {
  if (imageUrl && !imageUrl.startsWith("res:")) {
    return (
      <div className={`relative overflow-hidden bg-warm-sand ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={alt}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      </div>
    );
  }

  const key = imageUrl?.replace(/^res:/, "") ?? "";
  const bgColor = key.includes("kopi")
    ? "#F1E5D6"
    : key.includes("teh") || key.includes("jahe") || key.includes("jeruk")
      ? "#F5EBDC"
      : key.includes("paket")
        ? "#EDE0CE"
        : "#F4E9D8";

  const renderSubject = () => {
    if (key === "kopi_hitam" || key === "kopi_tubruk") {
      return <HotCup liquid="#30231D" cup="#FDFBF8" rim="#2D5B47" steam />;
    }
    if (key === "susu_jahe") {
      return <HotCup liquid="#E8CFA8" cup="#FDFBF8" rim="#65452F" steam />;
    }
    if (key === "kopi_susu") {
      return <IcedGlass bottom="#F3E2C6" top="#65452F" ice straw />;
    }
    if (key === "kopi_gula_aren") {
      return <IcedGlass bottom="#6B3A18" mid="#F2DEC0" top="#4B2F1D" ice straw />;
    }
    if (key === "es_kopi") {
      return <IcedGlass bottom="#30231D" top="#4B3022" ice straw />;
    }
    if (key === "teh_manis") {
      return <HotCup liquid="#A95C22" cup="#EFF4F6" rim="#D0DCE0" steam />;
    }
    if (key === "es_teh") {
      return <IcedGlass bottom="#B5601E" top="#D4843A" ice straw />;
    }
    if (key === "teh_tarik") {
      return <IcedGlass bottom="#C58246" top="#F5E6D3" frothy />;
    }
    if (key === "jeruk_peras") {
      return <IcedGlass bottom="#E69126" top="#F2AE40" ice straw citrus />;
    }
    if (key === "bakwan") {
      return <GorenganPlate shape="round" base="#D18A3B" crisp="#A6601F" />;
    }
    if (key === "tahu_isi") {
      return <GorenganPlate shape="square" base="#D99748" crisp="#B36C25" chili />;
    }
    if (key === "tempe_goreng") {
      return <GorenganPlate shape="flat" base="#D59642" crisp="#A76A22" />;
    }
    if (key === "pisang_goreng") {
      return <GorenganPlate shape="banana" base="#DD9D3C" crisp="#B27220" />;
    }
    if (key === "risol") {
      return <GorenganPlate shape="roll" base="#C98034" crisp="#9C5B1D" chili />;
    }
    if (key === "ubi_goreng") {
      return <GorenganPlate shape="round" base="#CC7D31" crisp="#9D541C" />;
    }
    if (key === "nasi_kucing") {
      return <NasiKucing />;
    }
    if (key === "sate_usus") {
      return <SateSkewers />;
    }
    if (key.startsWith("paket") || productType === "PAKET") {
      return <BundleCombo iced={key.includes("nongkrong")} />;
    }
    if (productType === "MINUMAN") {
      return <HotCup liquid="#65452F" cup="#FDFBF8" rim="#C38A4A" steam />;
    }
    return <GorenganPlate shape="round" base="#C38A4A" crisp="#65452F" />;
  };

  return (
    <div className={`relative overflow-hidden ${className}`} style={{ backgroundColor: bgColor }}>
      <svg viewBox="0 0 160 110" className="h-full w-full" aria-label={alt}>
        {/* Permukaan meja kayu */}
        <rect x="0" y="79" width="160" height="31" fill="#E3D0B8" />
        <line x1="0" y1="79" x2="160" y2="79" stroke="#D5BE9F" strokeWidth="2" />
        {/* Bayangan lembut */}
        <ellipse cx="80" cy="88" rx="44" ry="6" fill="rgba(48,35,29,0.1)" />
        {renderSubject()}
      </svg>
    </div>
  );
}

function HotCup({
  liquid,
  cup,
  rim,
  steam,
}: {
  liquid: string;
  cup: string;
  rim: string;
  steam?: boolean;
}) {
  return (
    <g>
      {steam &&
        [64, 80, 96].map((x, i) => (
          <path
            key={i}
            d={`M${x} 36 C${x - 5} 28, ${x + 5} 22, ${x} 14`}
            stroke="rgba(101,69,47,0.3)"
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
        ))}
      <ellipse cx="80" cy="84" rx="48" ry="7" fill={cup} stroke={rim} strokeOpacity="0.25" strokeWidth="1.5" />
      <path d="M108 50 C128 50, 128 73, 104 73" stroke={cup} strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M108 50 C128 50, 128 73, 104 73" stroke={rim} strokeOpacity="0.35" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <path d="M44 43 L112 43 L104 79 C102 85, 93 87, 78 87 C63 87, 54 85, 52 79 Z" fill={cup} />
      <ellipse cx="78" cy="43" rx="34" ry="6" fill={rim} />
      <ellipse cx="78" cy="43" rx="30" ry="4.5" fill={liquid} />
    </g>
  );
}

function IcedGlass({
  bottom,
  mid,
  top,
  ice,
  straw,
  frothy,
  citrus,
}: {
  bottom: string;
  mid?: string;
  top: string;
  ice?: boolean;
  straw?: boolean;
  frothy?: boolean;
  citrus?: boolean;
}) {
  return (
    <g>
      {straw && <line x1="90" y1="36" x2="106" y2="12" stroke="#30231D" strokeWidth="4.5" strokeLinecap="round" />}
      {citrus && (
        <g>
          <circle cx="109" cy="33" r="12" fill="#E67E22" />
          <circle cx="109" cy="33" r="8.5" fill="#F8C471" />
        </g>
      )}
      <polygon points="52,30 108,30 100,88 60,88" fill="rgba(255,255,255,0.68)" />
      <polygon points="56,39 104,39 101,60 59,60" fill={top} />
      <polygon points="59,60 101,60 99,74 61,74" fill={mid ?? bottom} />
      <polygon points="61,73 99,73 97.5,86 62.5,86" fill={bottom} />
      {frothy &&
        [60, 70, 80, 90, 100].map((cx, i) => (
          <circle key={i} cx={cx} cy="39" r="7" fill="#F8F1E7" />
        ))}
      {ice && (
        <g fill="rgba(255,255,255,0.45)">
          <rect x="62" y="42" width="12" height="9" rx="2.5" />
          <rect x="82" y="44" width="12" height="9" rx="2.5" />
          <rect x="70" y="53" width="12" height="9" rx="2.5" />
        </g>
      )}
      <polygon points="52,30 108,30 100,88 60,88" fill="none" stroke="rgba(48,35,29,0.22)" strokeWidth="2" />
      <ellipse cx="80" cy="30" rx="28" ry="3.5" fill="rgba(255,255,255,0.8)" />
    </g>
  );
}

function GorenganPlate({
  shape,
  base,
  crisp,
  chili,
}: {
  shape: "round" | "square" | "flat" | "banana" | "roll";
  base: string;
  crisp: string;
  chili?: boolean;
}) {
  const centers =
    shape === "banana"
      ? [
          [64, 65],
          [94, 69],
        ]
      : [
          [59, 69],
          [97, 70],
          [78, 57],
        ];
  return (
    <g>
      <ellipse cx="80" cy="77" rx="58" ry="15" fill="#B57B42" stroke="#96612E" strokeWidth="2" />
      <ellipse cx="80" cy="76" rx="48" ry="11" fill="#DCC3A1" />
      {centers.map(([cx, cy], idx) => {
        if (shape === "round") {
          return (
            <g key={idx}>
              <ellipse cx={cx} cy={cy} rx="20" ry="11" fill={base} stroke={crisp} strokeWidth="2" />
              <circle cx={cx - 6} cy={cy - 1} r="2" fill="#567D46" />
              <circle cx={cx + 6} cy={cy + 2} r="2" fill="#D35400" />
            </g>
          );
        }
        if (shape === "square") {
          return (
            <rect key={idx} x={cx - 16} y={cy - 11} width="32" height="22" rx="6" fill={base} stroke={crisp} strokeWidth="2" />
          );
        }
        if (shape === "flat") {
          return (
            <g key={idx}>
              <rect x={cx - 22} y={cy - 9} width="44" height="17" rx="5" fill={base} stroke={crisp} strokeWidth="2" />
              <circle cx={cx - 7} cy={cy} r="2" fill="#F5E6C8" />
              <circle cx={cx + 7} cy={cy - 1} r="2" fill="#F5E6C8" />
            </g>
          );
        }
        if (shape === "banana") {
          return (
            <g key={idx}>
              <rect x={cx - 20} y={cy - 13} width="40" height="25" rx="12" fill={base} stroke={crisp} strokeWidth="2" />
              <line x1={cx} y1={cy - 10} x2={cx} y2={cy + 9} stroke={crisp} strokeWidth="1.8" />
            </g>
          );
        }
        return (
          <rect key={idx} x={cx - 22} y={cy - 8} width="44" height="15" rx="8" fill={base} stroke={crisp} strokeWidth="2" />
        );
      })}
      {chili && <ellipse cx="114" cy="77" rx="10" ry="3.5" fill="#2E8B57" />}
    </g>
  );
}

function NasiKucing() {
  return (
    <g>
      <ellipse cx="80" cy="78" rx="56" ry="14" fill="#B57B42" />
      <polygon points="42,76 78,34 118,76" fill="#4A7C44" stroke="#33592E" strokeWidth="2.5" />
      <line x1="70" y1="47" x2="88" y2="47" stroke="#8C5A2B" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

function SateSkewers() {
  return (
    <g>
      <ellipse cx="80" cy="78" rx="56" ry="14" fill="#B57B42" />
      {[52, 63, 74].map((y, i) => (
        <g key={i}>
          <line x1="34" y1={y} x2="128" y2={y - 9} stroke="#BD8C52" strokeWidth="3.5" strokeLinecap="round" />
          {[0, 1, 2, 3].map((j) => (
            <ellipse key={j} cx={58 + j * 15} cy={y - 2.3 * j - 1} rx="6.5" ry="4.5" fill="#65452F" />
          ))}
        </g>
      ))}
    </g>
  );
}

function BundleCombo({ iced }: { iced?: boolean }) {
  return (
    <g>
      {iced ? (
        <g>
          <rect x="26" y="34" width="38" height="50" rx="6" fill="#F2DEC0" />
          <rect x="26" y="34" width="38" height="22" rx="6" fill="#65452F" />
          <line x1="45" y1="34" x2="54" y2="18" stroke="#30231D" strokeWidth="4" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <rect x="24" y="48" width="40" height="34" rx="8" fill="#FDFBF8" />
          <ellipse cx="44" cy="48" rx="18" ry="4" fill="#30231D" />
        </g>
      )}
      <ellipse cx="104" cy="77" rx="38" ry="11" fill="#B57B42" />
      <ellipse cx="90" cy="68" rx="14" ry="8" fill="#D59642" />
      <ellipse cx="115" cy="69" rx="14" ry="8" fill="#CC7D31" />
      <ellipse cx="102" cy="59" rx="14" ry="8" fill="#DD9D3C" />
    </g>
  );
}
