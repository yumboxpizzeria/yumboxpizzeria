import yumboxIcon from "@/assets/brand/yumbox-icon-dark-160.webp";
import yumboxWordmark from "@/assets/brand/yumbox-wordmark-dark-64.webp";
import yumboxLogo from "@/assets/brand/yumbox-logo-dark-320.webp";

const LOGO_SIZES = {
  sm: { icon: "h-8", word: "h-[13px]", gap: "gap-1.5" },
  md: { icon: "h-9 lg:h-11", word: "h-[15px] lg:h-[19px]", gap: "gap-2" },
  lg: { icon: "h-14", word: "h-6", gap: "gap-2.5" },
} as const;

export type LogoSize = keyof typeof LOGO_SIZES;

/** The YUMBOX mark: pizza-box icon plus the YUMBOX wordmark. */
export function Logo({ size = "md" }: { size?: LogoSize }) {
  const s = LOGO_SIZES[size];
  return (
    <span className={`inline-flex items-center ${s.gap}`}>
      <img src={yumboxIcon} alt="YUMBOX" className={`${s.icon} w-auto`} width={140} height={160} />
      <img
        src={yumboxWordmark}
        alt=""
        aria-hidden
        className={`${s.word} w-auto`}
        width={362}
        height={64}
      />
    </span>
  );
}

/** Stacked logo: icon above the YUMBOX wordmark, as on the brand artwork. */
export function LogoStacked({ className = "h-40" }: { className?: string | undefined }) {
  return (
    <img src={yumboxLogo} alt="YUMBOX" className={`w-auto ${className}`} width={400} height={320} />
  );
}
