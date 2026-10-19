import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { ArrowRight, Bike, Clock, Store } from "lucide-react";
import { SiteLayout, SectionTitle } from "@/components/site/SiteLayout";
import { ProductCard } from "@/components/site/ProductCard";
import { CategoryTabs } from "@/components/site/CategoryTabs";
import { PageHero } from "@/components/site/PageHero";
import { PromoBanner } from "@/components/site/PromoBanner";
import { menuQuery } from "@/lib/menu";
import { categoryTagline } from "@/lib/images";
import { DELIVERY_FEE_FROM, MIN_ORDER_DELIVERY } from "@/lib/config";
import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";
import hero from "@/assets/hero.webp";

const search = z.object({ category: z.string().optional(), q: z.string().optional() });

export const Route = createFileRoute("/menu")({
  validateSearch: search,
  head: () => ({
    meta: [
      { title: "Menu — YUMBOX Peshawar" },
      {
        name: "description",
        content:
          "Burgers, pizzas, wraps, chicken, sides, drinks and combos. Order online from YUMBOX Peshawar.",
      },
      { property: "og:title", content: "YUMBOX Menu" },
      { property: "og:description", content: "Browse the full YUMBOX menu and order online." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.yumboxpizzeria.com/menu" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://www.yumboxpizzeria.com/menu" }],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(menuQuery),
  component: MenuPage,
  pendingComponent: MenuSkeleton,
});

function MenuSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12" aria-busy="true" aria-label="Loading menu">
      <div className="mb-8 flex gap-3 overflow-hidden">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="shimmer h-20 min-w-[96px] flex-1 rounded-xl" />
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
              <div className="shimmer h-11 w-full rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MenuPage() {
  const { data } = useSuspenseQuery(menuQuery);
  const { category, q } = Route.useSearch();
  const cart = useCart();
  const term = q?.toLowerCase().trim();

  // Sort categories with pizzas first
  const sortedCategories = [...data.categories].sort((a, b) => {
    if (a.slug === "pizzas") return -1;
    if (b.slug === "pizzas") return 1;
    return a.sort_order - b.sort_order;
  });

  const cats = sortedCategories.filter((c) => !category || c.slug === category);

  const sections = cats
    .map((c) => ({
      cat: c,
      items: data.products.filter(
        (p) =>
          p.category_id === c.id &&
          (!term ||
            p.name.toLowerCase().includes(term) ||
            p.description?.toLowerCase().includes(term)),
      ),
    }))
    .filter((s) => s.items.length);

  return (
    <SiteLayout>
      <PageHero
        eyebrow="Fresh • Hot • Made for Peshawar"
        title="Our Menu"
        highlight="Real Flavours"
        image={hero}
        mobileImage={false}
        text="From juicy burgers to crispy fries, we serve fresh, high quality food with passion. Only at YUMBOX."
      />

      <div className="category-tabs-sticky sticky top-16 z-30 border-b border-border bg-background/95 backdrop-blur transition-all duration-300 lg:top-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2.5">
          <CategoryTabs categories={data.categories} active={category} />

          {/* Mobile compact fulfillment toggle */}
          <div className="mt-2 flex items-center justify-center sm:hidden">
            <div
              role="radiogroup"
              aria-label="Order fulfillment mode"
              className="inline-flex items-center rounded-full border border-border bg-surface p-0.5 text-xs font-semibold shadow-2xs"
            >
              <button
                type="button"
                role="radio"
                aria-checked={cart.orderType === "delivery"}
                onClick={() => cart.setOrderType("delivery")}
                className={cn(
                  "flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1 transition-all cursor-pointer",
                  cart.orderType === "delivery"
                    ? "bg-card text-primary-text shadow-xs font-bold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Bike className="h-3.5 w-3.5" aria-hidden />
                <span>Delivery</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={cart.orderType === "collection"}
                onClick={() => cart.setOrderType("collection")}
                className={cn(
                  "flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1 transition-all cursor-pointer",
                  cart.orderType === "collection"
                    ? "bg-card text-primary-text shadow-xs font-bold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Store className="h-3.5 w-3.5" aria-hidden />
                <span>Pickup</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Upfront delivery pricing & ETA banner */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-surface/80 px-4 py-2.5 text-xs sm:text-sm font-semibold text-foreground">
          <span className="flex items-center gap-1.5">
            <Bike className="h-4 w-4 text-primary-text shrink-0" aria-hidden />
            <span>Standard Delivery: from Rs. {DELIVERY_FEE_FROM}</span>
            <span className="text-muted-foreground font-normal sm:font-semibold">
              • Min. order Rs. {MIN_ORDER_DELIVERY}
            </span>
          </span>
          <span className="flex items-center gap-1.5 text-muted-foreground font-normal sm:font-semibold">
            <Clock className="h-4 w-4 text-primary-text shrink-0" aria-hidden />
            <span>Average delivery time: 30–45 mins in Peshawar</span>
          </span>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {term && (
          <p className="pt-8 text-muted-foreground">
            Results for <span className="font-semibold text-foreground">“{q}”</span>
          </p>
        )}
        {sections.length === 0 ? (
          <p className="py-20 text-center text-muted-foreground">
            No items found.{" "}
            <Link to="/menu" className="font-semibold text-primary-link hover:underline">
              Show all
            </Link>
          </p>
        ) : (
          sections.map(({ cat, items }) => (
            <section
              key={cat.id}
              id={cat.slug}
              className="scroll-mt-48 pt-12 md:pt-16 first:pt-8 md:first:pt-10"
            >
              <SectionTitle
                title={cat.name}
                tagline={categoryTagline[cat.slug]}
                action={
                  !category && (
                    <Link
                      to="/menu"
                      search={{ category: cat.slug }}
                      className="flex shrink-0 items-center gap-1 text-sm font-semibold text-primary-link hover:underline"
                    >
                      View All {cat.name} <ArrowRight className="h-4 w-4" />
                    </Link>
                  )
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
            </section>
          ))
        )}
      </div>
      <PromoBanner />
    </SiteLayout>
  );
}
