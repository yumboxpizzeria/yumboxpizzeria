import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { Bike, Clock, Search, Store, X } from "lucide-react";
import { SiteLayout, SectionTitle } from "@/components/site/SiteLayout";
import { ProductCard } from "@/components/site/ProductCard";
import { buildCategoryTabs } from "@/components/site/CategoryTabs";
import { MenuHero } from "@/components/site/MenuHero";
import { PromoBanner } from "@/components/site/PromoBanner";
import { SegmentedChoice } from "@/components/site/ChoiceChips";
import { isPizzaCategory, menuQuery, orderedCategories, settingsQuery } from "@/lib/menu";
import { categoryFoodImage, categoryTagline, isPhotoAsset } from "@/lib/images";
import { DELIVERY_FEE_FROM, MIN_ORDER_DELIVERY } from "@/lib/config";
import { useCart } from "@/lib/cart";
import { useFreeDelivery } from "@/lib/delivery";
import { PUBLIC_PAGE_CACHE, pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";

const search = z.object({ category: z.string().optional(), q: z.string().optional() });

export const Route = createFileRoute("/menu")({
  headers: () => ({ ...PUBLIC_PAGE_CACHE }),
  validateSearch: search,
  head: () =>
    pageHead({
      path: "/menu",
      title: "Menu — YUMBOX Peshawar | Pizza, Burgers, Wings & More",
      description:
        "Pan, stuffed-crust and thin-crust pizzas, zinger burgers, wraps, wings, fries and drinks. Order online from YUMBOX Peshawar.",
    }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(menuQuery),
      context.queryClient.ensureQueryData(settingsQuery),
    ]),
  component: MenuPage,
  pendingComponent: MenuSkeleton,
});

function MenuSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12" aria-busy="true">
      <span className="sr-only">Loading menu…</span>
      <div className="mb-8 flex gap-3 overflow-hidden">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="shimmer h-20 min-w-[88px] flex-1 rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="shimmer aspect-[4/3]" />
            <div className="space-y-2 p-4">
              <div className="shimmer h-4 w-3/4 rounded" />
              <div className="shimmer h-3 w-full rounded" />
              <div className="shimmer h-5 w-1/3 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Scrolls to a menu section, leaving room for the sticky header and category bar. */
function scrollToSection(anchor: string) {
  const el = document.getElementById(anchor);
  if (!el) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  history.replaceState(null, "", `#${anchor}`);
}

function MenuPage() {
  const freeDelivery = useFreeDelivery();
  const { data } = useSuspenseQuery(menuQuery);
  const { category, q } = Route.useSearch();
  const navigate = useNavigate({ from: "/menu" });
  const cart = useCart();
  const [query, setQuery] = useState(q ?? "");
  const [active, setActive] = useState<string | undefined>(undefined);
  const searchRef = useRef<HTMLInputElement>(null);
  const term = query.toLowerCase().trim();

  useEffect(() => setQuery(q ?? ""), [q]);

  const cats = useMemo(() => orderedCategories(data.categories, data.products), [data]);
  const sections = useMemo(
    () =>
      cats
        .map((c) => ({
          cat: c,
          items: data.products.filter(
            (p) =>
              p.category_id === c.id &&
              (!term ||
                p.name.toLowerCase().includes(term) ||
                p.description?.toLowerCase().includes(term) ||
                c.name.toLowerCase().includes(term) ||
                (isPizzaCategory(c.slug) && "pizza".includes(term))),
          ),
        }))
        .filter((s) => s.items.length),
    [cats, data.products, term],
  );
  const resultCount = sections.reduce((n, s) => n + s.items.length, 0);
  const tabs = buildCategoryTabs(data.categories, data.products);

  // Deep links (?category=slug from older links, or #slug) open the menu at that section.
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    let target = hash || category;
    if (target === "pizza" || target === "pizzas")
      target = cats.find((c) => isPizzaCategory(c.slug))?.slug;
    if (target && document.getElementById(target)) {
      requestAnimationFrame(() =>
        document.getElementById(target!)?.scrollIntoView({ block: "start" }),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Scroll-spy: highlight the category currently at the top of the screen.
  useEffect(() => {
    const els = sections
      .map((s) => document.getElementById(s.cat.slug))
      .filter(Boolean) as HTMLElement[];
    if (!els.length) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-180px 0px -55% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  const jump = useCallback(
    (anchor: string) => {
      const target = anchor === "pizza" ? cats.find((c) => isPizzaCategory(c.slug))?.slug : anchor;
      if (target) {
        if (term) setQuery("");
        requestAnimationFrame(() => scrollToSection(target));
      }
    },
    [cats, term],
  );

  const updateQuery = (v: string) => {
    setQuery(v);
    navigate({ search: (s) => ({ ...s, q: v.trim() || undefined }), replace: true });
  };

  return (
    <SiteLayout>
      <MenuHero itemCount={data.products.length} />

      {/* Sticky: search + category chips (the only category navigation on this page) */}
      <div className="category-tabs-sticky sticky top-16 z-30 border-y border-border bg-background/95 backdrop-blur transition-[top] duration-300 lg:top-20">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-2 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div role="search" className="relative md:w-72 md:shrink-0">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => updateQuery(e.target.value)}
              placeholder="Search the menu"
              aria-label="Search the menu"
              className="h-11 w-full rounded-full border border-border bg-card pl-10 pr-10 text-base outline-none focus:border-primary-cta focus-visible:ring-2 focus-visible:ring-primary md:text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  updateQuery("");
                  searchRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-surface hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>
          <nav
            aria-label="Menu categories"
            className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0"
          >
            {tabs.map((t) => {
              const on =
                active === t.anchor || (t.slug === "pizza" && !!active && isPizzaCategory(active));
              return (
                <a
                  key={t.id}
                  href={`#${t.anchor}`}
                  onClick={(e) => {
                    e.preventDefault();
                    jump(t.anchor);
                  }}
                  aria-current={on ? "true" : undefined}
                  className={cn(
                    "inline-flex min-h-10 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    on
                      ? "border-secondary bg-secondary text-secondary-foreground"
                      : "border-border bg-card text-foreground hover:border-foreground/30",
                  )}
                >
                  {t.name}
                </a>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-2.5 text-sm">
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 font-semibold text-foreground">
            <li className="inline-flex items-center gap-1.5">
              <Bike className="h-4 w-4 shrink-0 text-primary-text" aria-hidden />
              {freeDelivery ? "Free delivery" : `Delivery from Rs. ${DELIVERY_FEE_FROM}`}
            </li>
            <li className="text-muted-foreground">Min. delivery order Rs. {MIN_ORDER_DELIVERY}</li>
            <li className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Clock className="h-4 w-4 shrink-0 text-primary-text" aria-hidden /> No minimum for
              pickup
            </li>
          </ul>
          <SegmentedChoice
            label="Delivery or pickup"
            size="sm"
            value={cart.orderType}
            onValueChange={cart.setOrderType}
            options={[
              {
                value: "delivery",
                label: "Delivery",
                icon: <Bike className="h-3.5 w-3.5" aria-hidden />,
              },
              {
                value: "collection",
                label: "Pickup",
                icon: <Store className="h-3.5 w-3.5" aria-hidden />,
              },
            ]}
          />
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="sr-only" role="status" aria-live="polite">
          {term ? `${resultCount} ${resultCount === 1 ? "item" : "items"} found for ${query}` : ""}
        </p>
        {term && resultCount > 0 && (
          <p className="pt-8 text-muted-foreground">
            {resultCount} {resultCount === 1 ? "result" : "results"} for{" "}
            <span className="font-semibold text-foreground">“{query}”</span>
          </p>
        )}
        {sections.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-lg font-semibold text-foreground">No items match “{query}”.</p>
            <p className="mt-1 text-sm text-muted-foreground">Try “pizza”, “zinger” or “fries”.</p>
            <button
              type="button"
              onClick={() => updateQuery("")}
              className="mt-5 inline-flex min-h-11 cursor-pointer items-center rounded-full border border-border bg-card px-5 text-sm font-semibold hover:border-foreground/30"
            >
              Show the full menu
            </button>
          </div>
        ) : (
          sections.map(({ cat, items }, index) => {
            const { title, subtitle } = splitCategoryName(cat.name);
            // Sections where most items have their own photo show photo cards. The rest read like
            // a restaurant menu (name, description, price) under one category photo, instead of
            // repeating the same stock photo on every item.
            const ownPhotos = items.filter((p) => p.image_url).length;
            const photoGrid = ownPhotos / items.length >= 0.6;
            return (
              <section
                key={cat.id}
                id={cat.slug}
                aria-labelledby={`h-${cat.slug}`}
                className="scroll-mt-48 pt-10 first:pt-6 md:scroll-mt-40 md:pt-14 lg:scroll-mt-44"
              >
                {photoGrid ? (
                  <>
                    <SectionTitle
                      id={`h-${cat.slug}`}
                      title={title}
                      tagline={subtitle ?? categoryTagline[cat.slug]}
                      action={
                        <span className="shrink-0 text-xs font-semibold text-muted-foreground">
                          {items.length} {items.length === 1 ? "item" : "items"}
                        </span>
                      }
                    />
                    <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
                      {items.map((p) => (
                        <ProductCard
                          key={p.id}
                          product={p}
                          categorySlug={cat.slug}
                          categoryName={cat.name}
                        />
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <CategoryBanner
                      id={`h-${cat.slug}`}
                      title={title}
                      subtitle={subtitle}
                      tagline={categoryTagline[cat.slug]}
                      count={items.length}
                      image={categoryFoodImage(cat.slug, cat.name)}
                      eager={index === 0}
                    />
                    <div className="grid gap-3 md:grid-cols-2">
                      {items.map((p) => (
                        <ProductCard
                          key={p.id}
                          product={p}
                          categorySlug={cat.slug}
                          categoryName={cat.name}
                          layout="row"
                        />
                      ))}
                    </div>
                  </>
                )}
              </section>
            );
          })
        )}
      </div>
      <PromoBanner />
    </SiteLayout>
  );
}

/** "The Thin Edge (Stuffed Crust)" → title "The Thin Edge", subtitle "Stuffed Crust". */
function splitCategoryName(name: string): { title: string; subtitle: string | undefined } {
  const m = name.match(/^(.*?)\s*\((.+)\)\s*$/);
  return m ? { title: m[1]!.trim(), subtitle: m[2]!.trim() } : { title: name, subtitle: undefined };
}

/** Section header with one appetising category photo (or a plain warm panel for cut-out art). */
function CategoryBanner({
  id,
  title,
  subtitle,
  tagline,
  count,
  image,
  eager,
}: {
  id: string;
  title: string;
  subtitle: string | undefined;
  tagline: string | undefined;
  count: number;
  image: string;
  eager: boolean;
}) {
  const photo = isPhotoAsset(image);
  // Skip the bracketed subtitle when the tagline already says it ("Stuffed crust, …").
  const sub =
    subtitle && tagline?.toLowerCase().includes(subtitle.toLowerCase())
      ? tagline
      : [subtitle, tagline].filter(Boolean).join(" · ");
  return (
    <div className="relative mb-4 overflow-hidden rounded-2xl bg-secondary">
      {photo ? (
        <img
          src={image}
          alt=""
          width={1000}
          height={750}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : "low"}
          decoding="async"
          className="h-32 w-full object-cover sm:h-44"
        />
      ) : (
        <div className="h-24 w-full bg-[radial-gradient(circle_at_80%_20%,rgb(255_107_0/0.35),transparent_60%)] sm:h-28" />
      )}
      <div
        className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/5"
        aria-hidden
      />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <h2 id={id} className="text-2xl leading-tight text-white sm:text-[30px]">
            {title}
          </h2>
          {sub && <p className="mt-0.5 line-clamp-1 text-sm text-white/85">{sub}</p>}
        </div>
        <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
          {count} {count === 1 ? "item" : "items"}
        </span>
      </div>
    </div>
  );
}
