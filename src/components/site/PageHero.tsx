import type { ReactNode } from "react";

/** Editorial hero: copy on the left, the food photo filling the right. */
export function PageHero({
  eyebrow,
  title,
  highlight,
  text,
  image,
  mobileImageSrc,
  children,
  tall = false,
  as = "h1",
  mobileImage = true,
}: {
  eyebrow: string;
  title: string;
  highlight: string;
  text: string;
  image: string;
  mobileImageSrc?: string;
  children?: ReactNode;
  tall?: boolean;
  as?: "h1" | "h2";
  mobileImage?: boolean;
}) {
  const H = as;
  const mobSrc = mobileImageSrc || image;
  return (
    <section className="relative overflow-hidden bg-hero">
      <img
        src={image}
        alt="YUMBOX fresh food"
        width={1600}
        height={912}
        fetchPriority="high"
        className="absolute inset-0 hidden h-full w-full object-cover object-right md:block"
      />
      <div className="hero-fade absolute inset-0 hidden md:block" />
      <div
        className={`relative mx-auto flex max-w-7xl flex-col justify-center px-4 sm:px-6 lg:px-8 pt-9 pb-10 md:py-14 ${mobileImage ? "" : "pb-7"} ${tall ? "md:min-h-[540px]" : "md:min-h-[340px]"}`}
      >
        <p className="eyebrow">{eyebrow}</p>
        <H
          className={`mt-3 font-extrabold uppercase leading-[1.05] tracking-[0.01em] text-foreground ${tall ? "text-[38px] sm:text-5xl lg:text-[60px]" : "text-3xl sm:text-4xl lg:text-5xl"}`}
        >
          {title}
          <br />
          <span className="font-script inline-block pb-1 text-primary">{highlight}</span>
        </H>
        <p className="mt-4 max-w-[28rem] text-sm sm:text-base leading-relaxed text-muted-foreground">
          {text}
        </p>
        {children && <div className="mt-7 flex flex-wrap gap-3">{children}</div>}
        {mobileImage && (
          <img
            src={mobSrc}
            alt="YUMBOX fresh food"
            width={800}
            height={456}
            fetchPriority="high"
            decoding="async"
            className="-mx-4 mt-8 -mb-10 aspect-[16/10] w-[calc(100%+2rem)] max-w-none object-cover object-right md:hidden"
          />
        )}
      </div>
    </section>
  );
}
