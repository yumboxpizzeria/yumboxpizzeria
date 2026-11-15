import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { isPizzaCategory, orderedCategories, type Category, type Product } from "@/lib/menu";
import { categoryFoodImage, isPhotoAsset, cardImage } from "@/lib/images";
import sidesThumb from "@/assets/thumbs/cat-sides-t-240.webp";
import drinksThumb from "@/assets/thumbs/cat-drinks-t-240.webp";
import combosThumb from "@/assets/thumbs/cat-combos-t-240.webp";
import dealThumb from "@/assets/thumbs/deal-t-240.webp";
import sidesFull from "@/assets/cat-sides-t.webp";
import drinksFull from "@/assets/cat-drinks-t.webp";
import { cn } from "@/lib/utils";

/** Small versions of the cut-out illustrations: the tiles are only ~100px wide. */
const THUMBS: Record<string, string> = { [sidesFull]: sidesThumb, [drinksFull]: drinksThumb };

export type CategoryTab = { id: string; slug: string; name: string; image: string; anchor: string };

/** Menu tabs: pizza ranges collapse into one "Pizza" tab that jumps to the first pizza section. */
export function buildCategoryTabs(categories: Category[], products?: Product[]): CategoryTab[] {
  const ordered = orderedCategories(categories, products);
  const pizzas = ordered.filter((c) => isPizzaCategory(c.slug));
  const tidy = (n: string) => n.replace(/\s*\(.*?\)\s*/g, " ").trim();
  const tab = (c: Category, name = tidy(c.name), slug = c.slug): CategoryTab => {
    const src = categoryFoodImage(slug === "pizza" ? "pizzas" : c.slug, c.name);
    return { id: c.id, slug, name, image: THUMBS[src] ?? src, anchor: c.slug };
  };
  const tabs: CategoryTab[] = [];
  if (pizzas.length > 1) tabs.push(tab(pizzas[0]!, "Pizza", "pizza"));
  for (const c of ordered) {
    if (pizzas.length > 1 && isPizzaCategory(c.slug)) continue;
    tabs.push(tab(c));
  }
  return tabs;
}

const tileClass =
  "group flex w-[76px] shrink-0 snap-start flex-col items-center rounded-2xl pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:w-[88px] md:w-[96px]";

function Tile({ image, label, active }: { image: string; label: string; active: boolean }) {
  return (
    <>
      <span
        className={cn(
          "relative block aspect-square w-full overflow-hidden rounded-2xl bg-white transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none",
          active
            ? "ring-2 ring-primary-cta ring-offset-2 ring-offset-background"
            : "border border-black/[0.06]",
        )}
      >
        <img
          src={cardImage(image)}
          alt=""
          loading="lazy"
          fetchPriority="low"
          decoding="async"
          width={96}
          height={96}
          className={cn(
            "h-full w-full",
            isPhotoAsset(image) ? "object-cover" : "object-contain p-1 mix-blend-multiply",
          )}
        />
      </span>
      <span
        className={cn(
          "mt-2 line-clamp-2 text-center text-xs font-bold leading-tight transition-colors sm:text-[13px]",
          active ? "text-primary-text" : "text-foreground group-hover:text-primary-text",
        )}
      >
        {label}
      </span>
    </>
  );
}

/**
 * Horizontal category strip.
 * - mode "link" (homepage): each tile opens the menu at that section.
 * - mode "anchor" (menu page): each tile scrolls to its section; `active` follows the scroll.
 */
export function CategoryTabs({
  categories,
  products,
  active,
  showAll = true,
  mode = "link",
  onJump,
}: {
  categories: Category[];
  products?: Product[] | undefined;
  active?: string | undefined;
  showAll?: boolean;
  mode?: "link" | "anchor";
  onJump?: (anchor: string) => void;
}) {
  const navRef = useRef<HTMLElement>(null);
  const activeTabRef = useRef<HTMLAnchorElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const tabs = buildCategoryTabs(categories, products);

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
  }, [updateArrows, tabs.length]);

  // Keep the active tile in view inside the strip (without scrolling the page).
  useEffect(() => {
    const strip = navRef.current;
    const tile = activeTabRef.current;
    if (!strip || !tile) return;
    const left = tile.offsetLeft - strip.clientWidth / 2 + tile.clientWidth / 2;
    strip.scrollTo({ left, behavior: "smooth" });
  }, [active]);

  const scrollByPage = (dir: 1 | -1) => {
    const el = navRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.75, behavior: reduce ? "auto" : "smooth" });
  };

  const isActive = (t: CategoryTab) =>
    active === t.slug ||
    active === t.anchor ||
    (t.slug === "pizza" && !!active && isPizzaCategory(active));

  const arrow =
    "absolute top-[38px] z-20 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border/70 bg-card text-foreground shadow-lg transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:top-[44px] md:flex md:top-[48px]";

  return (
    <div className="relative">
      {canLeft && (
        <button
          type="button"
          onClick={() => scrollByPage(-1)}
          aria-label="Scroll categories left"
          className={cn(arrow, "-left-2")}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
        </button>
      )}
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
            className={cn(arrow, "-right-2")}
          >
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </>
      )}

      <nav
        ref={navRef}
        onScroll={updateArrows}
        aria-label="Menu categories"
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto px-4 py-2 sm:-mx-6 sm:scroll-pl-6 sm:gap-4 sm:px-6 lg:-mx-8 lg:scroll-pl-8 lg:px-8"
      >
        {showAll && mode === "link" && (
          <Link
            ref={!active ? activeTabRef : undefined}
            to="/menu"
            className={tileClass}
            aria-current={!active ? "page" : undefined}
          >
            <Tile image={combosThumb} label="All Items" active={!active} />
          </Link>
        )}

        {tabs.map((t) => {
          const on = isActive(t);
          return mode === "anchor" ? (
            <a
              key={t.id}
              ref={on ? activeTabRef : undefined}
              href={`#${t.anchor}`}
              onClick={(e) => {
                e.preventDefault();
                onJump?.(t.anchor);
              }}
              aria-current={on ? "true" : undefined}
              className={tileClass}
            >
              <Tile image={t.image} label={t.name} active={on} />
            </a>
          ) : (
            <Link
              key={t.id}
              ref={on ? activeTabRef : undefined}
              to="/menu"
              hash={t.anchor}
              aria-current={on ? "true" : undefined}
              className={tileClass}
            >
              <Tile image={t.image} label={t.name} active={on} />
            </Link>
          );
        })}

        <Link to="/deals" className={tileClass}>
          <Tile image={dealThumb} label="Deals" active={false} />
        </Link>
      </nav>
    </div>
  );
}
