import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { PIZZA_SLUGS, type Category } from "@/lib/menu";
import { categoryFoodImage, isPhotoAsset } from "@/lib/images";
import dealImg from "@/assets/deal-t.webp";
import combosImg from "@/assets/cat-combos-t.webp";
import { cn } from "@/lib/utils";

export function CategoryTabs({
  categories,
  active,
  showAll = true,
}: {
  categories: Category[];
  active?: string | undefined;
  showAll?: boolean;
}) {
  const navRef = useRef<HTMLElement>(null);
  const activeTabRef = useRef<HTMLAnchorElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateArrows = useCallback(() => {
    const el = navRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateArrows();
    const el = navRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(updateArrows);
    ro.observe(el);
    return () => ro.disconnect();
  }, [updateArrows, categories.length]);

  const scrollByPage = (dir: 1 | -1) => {
    const el = navRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.75, behavior: reduce ? "auto" : "smooth" });
  };

  useEffect(() => {
    if (activeTabRef.current && navRef.current) {
      activeTabRef.current.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }
  }, [active]);

  // Ensure Pizza categories are prioritized first in the order
  // Pizza sub-categories collapse into one "Pizza" tile; the rest keep their own tile.
  const base = [...categories].sort((x, y) => {
    if (PIZZA_SLUGS.includes(x.slug) && !PIZZA_SLUGS.includes(y.slug)) return -1;
    if (PIZZA_SLUGS.includes(y.slug) && !PIZZA_SLUGS.includes(x.slug)) return 1;
    return x.sort_order - y.sort_order;
  });
  const pizzaCats = base.filter((c) => PIZZA_SLUGS.includes(c.slug));
  const sorted: Category[] =
    pizzaCats.length > 1
      ? [
          { ...pizzaCats[0]!, id: "group-pizza", slug: "pizza", name: "Pizza" },
          ...base.filter((c) => !PIZZA_SLUGS.includes(c.slug)),
        ]
      : base;
  const tidy = (n: string) => n.replace(/\s*\(.*?\)\s*/g, " ").trim();

  return (
    <div className="relative group/slider">
      {/* Scroll Left Button */}
      {canLeft && (
        <button
          type="button"
          onClick={() => scrollByPage(-1)}
          aria-label="Scroll categories left"
          className="absolute -left-2 top-10 sm:top-11 md:top-12 z-20 hidden md:flex h-9 w-9 sm:h-10 sm:w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-card text-foreground shadow-lg border border-border/70 hover:bg-surface hover:scale-105 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
        </button>
      )}

      {/* Scroll Right Button (Floating Circle Arrow) */}
      {canRight && (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-background/90 to-transparent"
          />
          <button
            type="button"
            onClick={() => scrollByPage(1)}
            aria-label="Scroll categories right"
            className="absolute -right-2 top-10 sm:top-11 md:top-12 z-20 hidden md:flex h-9 w-9 sm:h-10 sm:w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-card text-foreground shadow-lg border border-border/70 hover:bg-surface hover:scale-105 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </>
      )}

      <nav
        ref={navRef}
        onScroll={updateArrows}
        aria-label="Menu categories"
        className="no-scrollbar -mx-4 sm:-mx-6 lg:-mx-8 flex gap-3 sm:gap-4 md:gap-5 snap-x snap-mandatory overflow-x-auto px-4 sm:px-6 lg:px-8 py-2 scroll-pl-4 sm:scroll-pl-6 lg:scroll-pl-8"
      >
        {/* "All" Category Tile */}
        {showAll && (
          <Link
            ref={!active ? activeTabRef : undefined}
            to="/menu"
            search={{}}
            className="group flex w-[78px] sm:w-[90px] md:w-[100px] shrink-0 snap-start flex-col items-center transition-transform duration-150 focus-visible:outline-none"
          >
            <div
              className={cn(
                "relative aspect-square w-full overflow-hidden rounded-2xl transition-all duration-200 group-hover:scale-105",
                !active
                  ? "ring-2 ring-primary ring-offset-2 ring-offset-background shadow-xs"
                  : "border border-black/[0.04] dark:border-white/5",
              )}
            >
              <img
                src={combosImg}
                alt=""
                width={100}
                height={100}
                className="h-full w-full object-contain p-0.5 mix-blend-multiply transition-transform duration-300 group-hover:scale-110"
              />
            </div>
            <span
              className={cn(
                "mt-2 text-center text-xs sm:text-[13px] font-bold leading-tight line-clamp-2 transition-colors",
                !active ? "text-primary-text" : "text-foreground group-hover:text-primary-text",
              )}
            >
              All Items
            </span>
          </Link>
        )}

        {/* Real Food Category Tiles */}
        {sorted.map((c) => {
          const isSelected =
            active === c.slug || (c.slug === "pizza" && !!active && PIZZA_SLUGS.includes(active));
          const foodImg = categoryFoodImage(c.slug === "pizza" ? "pizzas" : c.slug, c.name);

          return (
            <Link
              ref={isSelected ? activeTabRef : undefined}
              key={c.id}
              to="/menu"
              search={{ category: c.slug }}
              className="group flex w-[78px] sm:w-[90px] md:w-[100px] shrink-0 snap-start flex-col items-center transition-transform duration-150 focus-visible:outline-none"
            >
              <div
                className={cn(
                  "relative aspect-square w-full overflow-hidden rounded-2xl transition-all duration-200 group-hover:scale-105",
                  isSelected
                    ? "ring-2 ring-primary ring-offset-2 ring-offset-background shadow-xs"
                    : "border border-black/[0.04] dark:border-white/5",
                )}
              >
                <img
                  src={foodImg}
                  alt=""
                  loading="lazy"
                  width={100}
                  height={100}
                  className={cn(
                    "h-full w-full transition-transform duration-300 group-hover:scale-110",
                    isPhotoAsset(foodImg)
                      ? "object-cover"
                      : "object-contain p-0.5 mix-blend-multiply",
                  )}
                />
              </div>

              <span
                className={cn(
                  "mt-2 text-center text-xs sm:text-[13px] font-bold leading-tight line-clamp-2 transition-colors",
                  isSelected
                    ? "text-primary-text"
                    : "text-foreground group-hover:text-primary-text",
                )}
              >
                {tidy(c.name)}
              </span>
            </Link>
          );
        })}

        {/* "Offers / Special Deals" Category Tile */}
        <Link
          to="/deals"
          className="group flex w-[78px] sm:w-[90px] md:w-[100px] shrink-0 snap-start flex-col items-center transition-transform duration-150 focus-visible:outline-none"
        >
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl transition-all duration-200 group-hover:scale-105">
            <img
              src={dealImg}
              alt=""
              width={100}
              height={100}
              className="h-full w-full object-contain p-0.5 mix-blend-multiply transition-transform duration-300 group-hover:scale-110"
            />
          </div>
          <span className="mt-2 text-center text-xs sm:text-[13px] font-bold leading-tight line-clamp-2 text-foreground group-hover:text-primary-text transition-colors">
            Special Deals
          </span>
        </Link>
      </nav>
    </div>
  );
}
