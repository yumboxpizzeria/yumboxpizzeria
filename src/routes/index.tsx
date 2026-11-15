import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Flame, Clock, MapPin, Bike } from "lucide-react";
import { SiteLayout, SectionTitle } from "@/components/site/SiteLayout";
import { ProductCard } from "@/components/site/ProductCard";
import { CategoryTabs } from "@/components/site/CategoryTabs";
import { DealCard } from "@/components/site/DealCard";
import { HomeHero, HERO_IMAGE, pickHeroItems } from "@/components/site/HomeHero";
import { PromoBanner } from "@/components/site/PromoBanner";
import { dealsQuery, menuQuery, onePerCategory, settingsQuery } from "@/lib/menu";
import { DELIVERY_FEE_FROM, MIN_ORDER_DELIVERY } from "@/lib/config";
import { useFreeDelivery } from "@/lib/delivery";
import { useShop } from "@/lib/shop";
import { PUBLIC_PAGE_CACHE, pageHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  headers: () => ({ ...PUBLIC_PAGE_CACHE }),
  head: () => {
    const head = pageHead({
      path: "/",
      title: "YUMBOX Peshawar | Pizza, Burgers & Fast Food Delivery",
      description:
        "Stuffed-crust pizzas, zinger burgers, wings and loaded fries. Order online from YUMBOX Peshawar for delivery or pickup.",
    });
    return {
      ...head,
      links: [
        ...head.links,
        {
          rel: "preload",
          as: "image",
          type: "image/avif",
          imageSrcSet: HERO_IMAGE.avifSrcSet,
          imageSizes: HERO_IMAGE.sizes,
          fetchPriority: "high",
        },
      ],
    };
  },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(menuQuery),
      context.queryClient.ensureQueryData(dealsQuery),
      context.queryClient.ensureQueryData(settingsQuery),
    ]),
  component: Home,
});

function Home() {
  const freeDelivery = useFreeDelivery();
  const shop = useShop();
  const { data: menu } = useSuspenseQuery(menuQuery);
  const { data: deals } = useSuspenseQuery(dealsQuery);
  const catMap = new Map(menu.categories.map((c) => [c.id, c]));
  const heroIds = new Set(pickHeroItems(menu.products, menu.categories).map((p) => p.id));
  // One item from each menu section (staff sort order), skipping the three already in the hero.
  const explore = onePerCategory(menu.categories, menu.products)
    .filter((p) => !heroIds.has(p.id))
    .slice(0, 8);

  const reasons = [
    {
      icon: Flame,
      title: "Made fresh to order",
      text: "Every pizza, burger and wrap is cooked when you order.",
    },
    { icon: Clock, title: "Open late, every day", text: shop.hours },
    {
      icon: MapPin,
      title: "Delivery or pickup",
      text: "Doorstep delivery across Peshawar, or collect from the store.",
    },
    {
      icon: Bike,
      title: freeDelivery ? "Free delivery" : `Delivery from Rs. ${DELIVERY_FEE_FROM}`,
      text: `Minimum delivery order Rs. ${MIN_ORDER_DELIVERY}. No minimum for pickup.`,
    },
  ];

  return (
    <SiteLayout>
      <HomeHero products={menu.products} categories={menu.categories} />

      <section
        aria-label="Menu categories"
        className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 md:pt-8 lg:px-8"
      >
        <CategoryTabs categories={menu.categories} products={menu.products} showAll={false} />
      </section>

      {deals.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 md:pt-16 lg:px-8">
          <SectionTitle
            title="Deals"
            tagline="More food, better price."
            action={<ViewAll to="/deals" label={`All ${deals.length} deals`} />}
          />
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {deals.slice(0, 3).map((d) => (
              <DealCard key={d.id} deal={d} />
            ))}
          </div>
        </section>
      )}

      {explore.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 md:pt-16 lg:px-8">
          <SectionTitle
            title="Explore the menu"
            tagline="Something from every section."
            action={<ViewAll to="/menu" label="Full menu" />}
          />
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {explore.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                categorySlug={catMap.get(p.category_id)?.slug}
                categoryName={catMap.get(p.category_id)?.name}
              />
            ))}
          </div>
        </section>
      )}

      <section className="mt-16 bg-secondary text-secondary-foreground md:mt-20">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-16 lg:px-8">
          <h2 className="max-w-xl text-[28px] font-extrabold leading-tight text-secondary-foreground sm:text-4xl lg:text-[42px]">
            Fast food, done <span className="font-script text-primary">properly.</span>
          </h2>
          <ul className="mt-10 grid gap-y-8 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-secondary-foreground/15">
            {reasons.map((r) => (
              <li key={r.title} className="lg:px-6 lg:first:pl-0">
                <r.icon className="h-6 w-6 text-primary" aria-hidden />
                <h3 className="mt-3 font-display text-base text-secondary-foreground">{r.title}</h3>
                <p className="mt-1.5 max-w-[30ch] text-sm leading-relaxed text-secondary-foreground/80">
                  {r.text}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <PromoBanner />
    </SiteLayout>
  );
}

function ViewAll({ to, label }: { to: "/menu" | "/deals"; label: string }) {
  return (
    <Link
      to={to}
      className="flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-primary-link hover:underline"
    >
      {label} <ArrowRight className="h-4 w-4" aria-hidden />
    </Link>
  );
}
