import type { SVGProps } from "react";

interface BrandMarkProps extends SVGProps<SVGSVGElement> {
  /** Compact squircle container around the minimalist monoline Q mark. */
  framed?: boolean;
  /** Optional subtle status ring accent (e.g. offline/error pulse). */
  status?: "normal" | "error";
  size?: "sm" | "md";
}

/**
 * Minimalist monoline ExamQ emblem — matches the app icon and website favicon
 * across Warm Charcoal (#181817) in light mode and Warm Alabaster (#F3F2EE) in dark mode.
 */
export function BrandMark({
  framed = true,
  status = "normal",
  size = "md",
  className = "",
  ...svgProps
}: BrandMarkProps) {
  const glyph = (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={framed ? "h-full w-full" : className}
      {...svgProps}
    >
      <path d="M 40.57 44.318 A 16.4 16.4 0 1 1 44.318 40.57" />
      <path d="M 35.944 39.692 A 10 10 0 1 1 39.692 35.944" />
      <path d="M 37.399 33.652 L 47.864 44.117 A 2.65 2.65 0 0 1 44.117 47.864 L 33.652 37.399 A 2.65 2.65 0 0 1 37.399 33.652 Z" />
    </svg>
  );

  if (!framed) {
    return glyph;
  }

  const dims =
    size === "sm"
      ? "h-9 w-9 rounded-[11px]"
      : "h-10 w-10 rounded-[12px]";

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center bg-[#181817] text-[#F5F4F0] shadow-[0_2px_8px_rgba(24,24,22,0.14)] ring-1 ring-inset ring-white/5 dark:bg-[#F3F2EE] dark:text-[#181817] dark:shadow-none dark:ring-black/5 ${dims} ${className}`}
    >
      {glyph}
      {status === "error" && (
        <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#E8641A] ring-2 ring-[#F3F2EE] dark:ring-[#111110]" />
      )}
    </span>
  );
}
