import React from "react";

export function BrandLogo({ size = 38 }: { size?: number }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#064E3B] via-[#0B8F5A] to-[#10B981] text-white shadow-sm ring-2 ring-emerald-100"
      style={{ width: size, height: size }}
      aria-label="Vendor Venture logo"
    >
      <svg
        width={Math.round(size * 0.58)}
        height={Math.round(size * 0.58)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 21V9" />
        <path d="M12 9C12 5.5 9.5 3 6 3c0 3.5 2.5 6 6 6Z" fill="rgba(255,255,255,0.22)" />
        <path d="M12 11c0-3.5 2.5-6 6-6 0 3.5-2.5 6-6 6Z" fill="rgba(255,255,255,0.3)" />
        <path d="M6 21h12" />
      </svg>
    </div>
  );
}
