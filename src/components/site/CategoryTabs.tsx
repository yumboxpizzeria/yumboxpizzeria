import { Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { Utensils } from "lucide-react";
import type { Category } from "@/lib/menu";
import { categoryFoodImage } from "@/lib/images";
import dealImg from "@/assets/deal.webp";
import combosImg from "@/assets/cat-combos.webp";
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
  const sorted = [...categories].sort((a, b) => {
    if (a.slug === "pizzas" || a.name.toLowerCase().includes("pizza")) return -1;
    if (b.slug === "pizzas" || b.name.toLowerCase().includes("pizza")) return 1;
    return a.sort_order - b.sort_order;
  });

  return (
    <div className="relative [mask-image:linear-gradient(to_right,black_88%,transparent)] sm:[mask-image:none]">
      <nav
        ref={navRef}
        aria-label="Menu categories"
        className="no-scrollbar -mx-4 sm:-mx-6 lg:-mx-8 flex gap-2.5 sm:gap-3.5 snap-x snap-mandatory overflow-x-auto px-4 sm:px-6 lg:px-8 py-2 scroll-pl-4 sm:scroll-pl-6 lg:scroll-pl-8"
      >
        {/* "All" Category Tile */}
        {showAll && (
          <Link
            ref={!active ? activeTabRef : undefined}
            to="/menu"
            search={{}}
            className={cn(
              "group relative flex w-[100px] sm:w-[112px] md:w-[120px] shrink-0 snap-start flex-col items-center justify-between rounded-xl border p-2.5 sm:p-3 text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
              !active
                ? "border-primary bg-primary/5 text-primary-text font-bold shadow-xs"
                : "border-border/80 bg-card text-foreground hover:border-primary/40 hover:bg-surface/50",
            )}
          >
            <div className="relative flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface/60 p-1">
              <img
                src={combosImg}
                alt=""
                width={64}
                height={64}
                className="h-full w-full object-contain"
              />
            </div>
            <span className="mt-2 flex h-[2.5em] items-center justify-center text-center text-xs sm:text-[13px] font-semibold leading-tight line-clamp-2">
              All Items
            </span>
            {!active && (
              <span className="absolute bottom-1 h-1 w-6 rounded-full bg-primary" aria-hidden />
            )}
          </Link>
        )}

        {/* Real Food Category Tiles */}
        {sorted.map((c) => {
          const isSelected = active === c.slug;
          const foodImg = categoryFoodImage(c.slug, c.name);

          return (
            <Link
              ref={isSelected ? activeTabRef : undefined}
              key={c.id}
              to="/menu"
              search={{ category: c.slug }}
              className={cn(
                "group relative flex w-[100px] sm:w-[112px] md:w-[120px] shrink-0 snap-start flex-col items-center justify-between rounded-xl border p-2.5 sm:p-3 text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                isSelected
                  ? "border-primary bg-primary/5 text-primary-text font-bold shadow-xs"
                  : "border-border/80 bg-card text-foreground hover:border-primary/40 hover:bg-surface/50",
              )}
            >
              <div className="relative flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface/60 p-1">
                <img
                  src={foodImg}
                  alt={c.name}
                  loading="lazy"
                  width={64}
                  height={64}
                  className="h-full w-full object-contain"
                />
              </div>

              <span className="mt-2 flex h-[2.5em] items-center justify-center text-center text-xs sm:text-[13px] font-semibold leading-tight line-clamp-2">
                {c.name}
              </span>

              {isSelected && (
                <span className="absolute bottom-1 h-1 w-6 rounded-full bg-primary" aria-hidden />
              )}
            </Link>
          );
        })}

        {/* "Offers" Category Tile */}
        <Link
          to="/deals"
          className="group relative flex w-[100px] sm:w-[112px] md:w-[120px] shrink-0 snap-start flex-col items-center justify-between rounded-xl border border-border/80 bg-card p-2.5 sm:p-3 text-center text-foreground transition-all duration-150 hover:border-primary/40 hover:bg-surface/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <div className="relative flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface/60 p-1">
            <img
              src={dealImg}
              alt=""
              width={64}
              height={64}
              className="h-full w-full object-contain"
            />
          </div>
          <span className="mt-2 flex h-[2.5em] items-center justify-center text-center text-xs sm:text-[13px] font-semibold leading-tight line-clamp-2">
            Special Deals
          </span>
        </Link>
      </nav>
    </div>
  );
}
