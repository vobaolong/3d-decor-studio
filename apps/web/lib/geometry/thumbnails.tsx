import React from "react";

/**
 * Hand-drawn SVG thumbnails for the furniture catalog.
 * Pure vectors using each item's primary/accent colors so they always
 * match the 3D material overrides. ViewBox 0 0 64 48, isometric-ish.
 */

type Art = (color: string, accent: string) => React.ReactNode;

const ART: Record<string, Art> = {
  "sofa-l-01": (c, a) => (
    <g>
      <rect x="8" y="16" width="34" height="14" rx="3" fill={c} />
      <rect x="8" y="10" width="34" height="10" rx="3" fill={a} />
      <rect x="42" y="14" width="14" height="20" rx="3" fill={c} />
      <rect x="42" y="10" width="14" height="8" rx="3" fill={a} />
      <rect x="6" y="22" width="8" height="14" rx="2" fill={a} />
      <rect x="52" y="24" width="6" height="12" rx="2" fill={a} />
      <rect x="12" y="34" width="3" height="6" fill="#3f3f46" />
      <rect x="50" y="34" width="3" height="6" fill="#3f3f46" />
    </g>
  ),
  "pendant-lamp-01": (_c, accent) => (
    <g>
      <ellipse cx="32" cy="6" rx="5" ry="1.8" fill={accent} />
      <line x1="32" y1="7" x2="32" y2="22" stroke="#27272a" strokeWidth="1.6" />
      <path
        d="M 20 30 A 12 12 0 0 1 44 30 Z"
        fill={_c}
        stroke={accent}
        strokeWidth="1.2"
      />
      <circle cx="32" cy="32" r="3.2" fill="#fde68a" />
    </g>
  ),
  "chandelier-01": (c, accent) => (
    <g>
      <ellipse cx="32" cy="6" rx="4.5" ry="1.6" fill={c} />
      <line x1="32" y1="7" x2="32" y2="16" stroke={c} strokeWidth="1.4" />
      <ellipse cx="32" cy="24" rx="15" ry="6" fill="none" stroke={c} strokeWidth="2.4" />
      {[17, 32, 47].map((cx) => (
        <circle key={cx} cx={cx} cy={cx === 32 ? 19 : 23} r="2.6" fill={accent} />
      ))}
      <line x1="32" y1="16" x2="20" y2="21" stroke={c} strokeWidth="1" />
      <line x1="32" y1="16" x2="44" y2="21" stroke={c} strokeWidth="1" />
    </g>
  ),
  "flush-mount-01": (c, accent) => (
    <g>
      <rect x="16" y="8" width="32" height="3.6" rx="1.8" fill={accent} />
      <path d="M 16 11.6 A 16 13 0 0 0 48 11.6 Z" fill={c} stroke={accent} strokeWidth="1" />
      <path d="M 22 14 A 10 8 0 0 0 42 14" fill="none" stroke="#fef9c3" strokeWidth="2" opacity="0.9" />
    </g>
  ),
  "armchair-01": (c, a) => (
    <g>
      <rect x="18" y="10" width="28" height="16" rx="4" fill={a} />
      <rect x="18" y="20" width="28" height="12" rx="3" fill={c} />
      <rect x="12" y="18" width="7" height="14" rx="2" fill="#6b4c33" />
      <rect x="45" y="18" width="7" height="14" rx="2" fill="#6b4c33" />
      <rect x="18" y="32" width="4" height="7" fill="#3f3f46" />
      <rect x="42" y="32" width="4" height="7" fill="#3f3f46" />
    </g>
  ),
  "coffee-table-01": (c, a) => (
    <g>
      <rect x="10" y="18" width="44" height="5" rx="1.5" fill={c} />
      <rect x="16" y="28" width="32" height="2.5" fill={c} opacity="0.7" />
      <rect x="13" y="23" width="3" height="16" fill={a} />
      <rect x="48" y="23" width="3" height="16" fill={a} />
      <rect x="26" y="13" width="10" height="5" rx="1" fill="#e7e5e4" />
    </g>
  ),
  "tv-console-01": (c, a) => (
    <g>
      <rect x="8" y="22" width="48" height="12" rx="2" fill={c} />
      <rect x="20" y="24" width="24" height="8" rx="1" fill={a} />
      <rect x="21" y="27" width="10" height="1.6" fill="#d4d4d8" />
      <rect x="21" y="29.6" width="10" height="1.6" fill="#d4d4d8" />
      <rect x="12" y="34" width="3" height="6" fill="#3f3f46" />
      <rect x="49" y="34" width="3" height="6" fill="#3f3f46" />
      <rect x="26" y="8" width="16" height="12" rx="1" fill="#18181b" stroke="#52525b" strokeWidth="1.4" />
    </g>
  ),
  "rug-01": (c, a) => (
    <g>
      <rect x="6" y="14" width="52" height="24" rx="2" fill={c} />
      <rect x="10" y="18" width="44" height="16" rx="1" fill="none" stroke={a} strokeWidth="2" />
      <rect x="16" y="22" width="32" height="8" rx="1" fill={a} opacity="0.5" />
    </g>
  ),
  "floor-lamp-01": () => (
    <g>
      <path
        d="M 16 40 Q 14 10 34 12"
        fill="none"
        stroke="#b08d57"
        strokeWidth="2.4"
      />
      <ellipse cx="16" cy="41" rx="7" ry="2.4" fill="#e5e7eb" />
      <path d="M 30 8 L 42 8 L 39 16 L 33 16 Z" fill="#faf3e0" stroke="#d4c9a8" strokeWidth="1" />
      <circle cx="36" cy="13" r="2" fill="#fde68a" />
    </g>
  ),
  "plant-01": () => (
    <g>
      <path d="M 24 30 L 40 30 L 37.5 42 L 26.5 42 Z" fill="#e7e5e4" />
      <rect x="24" y="28.5" width="16" height="2.5" rx="1" fill="#d6d3d1" />
      <line x1="32" y1="29" x2="32" y2="14" stroke="#6b4f3a" strokeWidth="2" />
      <ellipse cx="24" cy="18" rx="7" ry="4.5" fill="#4d7c52" transform="rotate(-25 24 18)" />
      <ellipse cx="40" cy="16" rx="7" ry="4.5" fill="#3f6a42" transform="rotate(20 40 16)" />
      <ellipse cx="32" cy="9" rx="6" ry="4" fill="#4d7c52" />
    </g>
  ),
  "dining-table-01": (c, a) => (
    <g>
      <rect x="6" y="20" width="52" height="5" rx="1.5" fill={c} />
      <rect x="10" y="25" width="3.4" height="14" fill={a} />
      <rect x="50.6" y="25" width="3.4" height="14" fill={a} />
      <rect x="16" y="12" width="8" height="8" rx="1.5" fill={a} opacity="0.85" />
      <rect x="40" y="12" width="8" height="8" rx="1.5" fill={a} opacity="0.85" />
      <ellipse cx="32" cy="18" rx="5" ry="2.4" fill="#e7e5e4" />
    </g>
  ),
  "dining-chair-01": (c, a) => (
    <g>
      <rect x="22" y="8" width="20" height="4" rx="1.5" fill={a} />
      <rect x="23" y="12" width="3" height="12" fill={a} />
      <rect x="38" y="12" width="3" height="12" fill={a} />
      <rect x="20" y="22" width="24" height="5" rx="1.5" fill={c} />
      <rect x="22" y="27" width="3" height="12" fill={a} />
      <rect x="39" y="27" width="3" height="12" fill={a} />
    </g>
  ),
  "bed-01": (c, a) => (
    <g>
      <rect x="8" y="10" width="8" height="26" rx="2" fill="#6b4c33" />
      <rect x="16" y="20" width="42" height="14" rx="2" fill={c} />
      <rect x="16" y="30" width="42" height="8" rx="1" fill={a} />
      <rect x="18" y="15" width="12" height="7" rx="2.5" fill="#f4f1ea" />
      <rect x="14" y="36" width="4" height="4" fill="#3f3f46" />
      <rect x="52" y="36" width="4" height="4" fill="#3f3f46" />
    </g>
  ),
  "nightstand-01": (c, a) => (
    <g>
      <rect x="18" y="14" width="28" height="22" rx="2" fill={c} />
      <rect x="21" y="18" width="22" height="6" rx="1" fill={a} />
      <rect x="21" y="27" width="22" height="6" rx="1" fill={a} />
      <circle cx="32" cy="21" r="1.4" fill="#d4af37" />
      <circle cx="32" cy="30" r="1.4" fill="#d4af37" />
      <rect x="20" y="36" width="3" height="4" fill="#3f3f46" />
      <rect x="41" y="36" width="3" height="4" fill="#3f3f46" />
    </g>
  ),
  "wardrobe-01": (c, a) => (
    <g>
      <rect x="14" y="6" width="36" height="32" rx="2" fill={c} />
      <line x1="32" y1="6" x2="32" y2="38" stroke={a} strokeWidth="1.6" />
      <rect x="28" y="19" width="2" height="8" rx="1" fill="#d4af37" />
      <rect x="34" y="19" width="2" height="8" rx="1" fill="#d4af37" />
      <rect x="16" y="38" width="4" height="3" fill="#3f3f46" />
      <rect x="44" y="38" width="4" height="3" fill="#3f3f46" />
    </g>
  ),
  "bookshelf-01": (c, a) => (
    <g>
      <rect x="14" y="6" width="36" height="34" rx="1.5" fill={c} />
      {[13, 22, 31].map((y) => (
        <rect key={y} x="16" y={y} width="32" height="2" fill={a} />
      ))}
      <rect x="18" y="8" width="4" height="5" fill="#b91c1c" />
      <rect x="23" y="8" width="3.4" height="5" fill="#1d4ed8" />
      <rect x="27" y="9" width="4" height="4" fill="#15803d" />
      <rect x="18" y="17" width="4" height="5" fill="#a16207" />
      <rect x="23" y="16.4" width="3.4" height="5.6" fill="#7c3aed" />
      <rect x="38" y="26" width="8" height="5" fill="#0e7490" />
      <rect x="16" y="38" width="4" height="2" fill="#3f3f46" />
      <rect x="44" y="38" width="4" height="2" fill="#3f3f46" />
    </g>
  ),
  "desk-01": (c, a) => (
    <g>
      <rect x="8" y="18" width="48" height="4.5" rx="1.5" fill={c} />
      <rect x="11" y="22.5" width="3.4" height="16" fill={a} />
      <rect x="36" y="22.5" width="16" height="12" rx="1" fill={a} />
      <rect x="39" y="25" width="10" height="1.6" fill="#d4d4d8" />
      <rect x="39" y="28.6" width="10" height="1.6" fill="#d4d4d8" />
      <rect x="18" y="10" width="14" height="8" rx="1" fill="#18181b" stroke="#52525b" strokeWidth="1.2" />
      <rect x="23" y="18" width="4" height="1.4" fill="#52525b" />
    </g>
  ),
  "sideboard-01": (c, a) => (
    <g>
      <rect x="8" y="16" width="48" height="16" rx="2" fill={c} />
      <rect x="11" y="19" width="19" height="10" rx="1" fill={a} />
      <rect x="34" y="19" width="19" height="10" rx="1" fill={a} />
      <rect x="27" y="22" width="2" height="4" rx="1" fill="#d4af37" />
      <rect x="35" y="22" width="2" height="4" rx="1" fill="#d4af37" />
      <rect x="11" y="32" width="3.4" height="7" fill="#3f3f46" />
      <rect x="49.6" y="32" width="3.4" height="7" fill="#3f3f46" />
      <ellipse cx="46" cy="13" rx="5" ry="2.2" fill="#15803d" />
    </g>
  ),
  "kitchen-counter-01": (c, a) => (
    <g>
      <rect x="6" y="18" width="52" height="4" rx="1" fill="#e5e7eb" />
      <rect x="8" y="22" width="48" height="14" rx="1.5" fill={c} />
      <rect x="11" y="25" width="13" height="8" rx="1" fill={a} />
      <rect x="26" y="25" width="13" height="8" rx="1" fill={a} />
      <rect x="41" y="25" width="12" height="8" rx="1" fill={a} />
      <rect x="13" y="15" width="9" height="3" rx="1" fill="#71717a" />
      <path d="M 17.5 12 q 3 0 3 3" fill="none" stroke="#a1a1aa" strokeWidth="1.6" />
      <rect x="8" y="36" width="48" height="2.5" fill="#3f3f46" />
    </g>
  ),
};

export function CatalogThumb({
  assetId,
  color,
  accent,
}: {
  assetId: string;
  color: string;
  accent: string;
}) {
  const art = ART[assetId];
  if (!art) {
    // Fallback: color chip so unknown assets still look intentional.
    return (
      <svg viewBox="0 0 64 48" className="h-full w-full" aria-hidden>
        <rect x="16" y="10" width="32" height="28" rx="4" fill={color} />
        <rect x="16" y="10" width="32" height="28" rx="4" fill="none" stroke={accent} strokeWidth="1.6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 48" className="h-full w-full" aria-hidden>
      <ellipse cx="32" cy="42.5" rx="24" ry="3.4" fill="#000000" opacity="0.28" />
      {art(color, accent)}
    </svg>
  );
}