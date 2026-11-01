import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Flame, Clock, MapPin, Bike } from "lucide-react";
import { SiteLayout, SectionTitle } from "@/components/site/SiteLayout";
import { ProductCard } from "@/components/site/ProductCard";
import { CategoryTabs } from "@/components/site/CategoryTabs";
import { DealCard } from "@/components/site/DealCard";
import { HomeHero, pickHeroItems } from "@/components/site/HomeHero";
import { PromoBanner } from "@/components/site/PromoBanner";
import { FadeInOnScroll } from "@/components/motion/FadeInOnScroll";
import { dealsQuery, menuQuery } from "@/lib/menu";
import { DELIVERY_FEE_FROM, MIN_ORDER_DELIVERY } from "@/lib/config";
import { useFreeDelivery } from "@/lib/delivery";
import heroBanner from "@/assets/hero-banner.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "YUMBOX Peshawar | Burgers, Pizza & Fast Food" },
      {
        name: "description",
        content:
          "Juicy burgers, crispy fries and stuffed crust pizzas. Order online for delivery or collection in Peshawar, 12 PM – 4 AM.",
      },
      { property: "og:title", content: "YUMBOX Peshawar | Burgers, Pizza & Fast Food" },
      {
        property: "og:description",
        content:
          "Order burgers, pizzas and deals online from YUMBOX Peshawar for delivery or collection.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.yumboxpizzeria.com/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "canonical", href: "https://www.yumboxpizzeria.com/" },
      {
        rel: "preload",
        as: "image",
        href: heroBanner,
        fetchPriority: "high",
      },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(menuQuery),
      context.queryClient.ensureQueryData(dealsQuery),
    ]),
  component: Home,
});

const getReasons = (freeDelivery: boolean) => [
  {
    icon: Flame,
    title: "Made fresh to order",
    text: "Every pizza, burger and wrap is cooked fresh when you order.",
  },
  {
    icon: Clock,
    title: "Open late, every day",
    text: "Kitchen open from noon until 4:00 AM, seven days a week.",
  },
  {
    icon: MapPin,
    title: "Delivery or collection",
    text: "Doorstep delivery across Peshawar, or pick up from the store.",
  },
  {
    icon: Bike,
    title: freeDelivery ? "Free delivery" : `Delivery from Rs. ${DELIVERY_FEE_FROM}`,
    text: `Typically 30–45 minutes. Minimum delivery order Rs. ${MIN_ORDER_DELIVERY}.`,
  },
];

function Home() {
  const reasons = getReasons(useFreeDelivery());
  const { data: menu } = useSuspenseQuery(menuQuery);
  const { data: deals } = useSuspenseQuery(dealsQuery);
  const catMap = new Map(menu.categories.map((c) => [c.id, c]));
  const featuredList = [
    "chicken-tikka-pizza",
    "zinger-burger",
    "stuffed-crust-pizza",
    "mighty-zinger",
    "pepperoni-pizza",
    "hot-wings-6",
    "loaded-fries",
    "chicken-shawarma",
  ]
    .map((s) => menu.products.find((p) => p.slug === s))
    .filter((p): p is NonNullable<typeof p> => !!p);
  const heroIds = new Set(pickHeroItems(menu.products).map((p) => p.id));
  // Popular Picks should not repeat the three products already shown in the hero.
  const popularBase = featuredList.length >= 4 ? featuredList : menu.products;
  const featured = popularBase.filter((p) => !heroIds.has(p.id)).slice(0, 8);

  return (
    <SiteLayout>
      <HomeHero products={menu.products} categories={menu.categories} />

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 md:pt-8">
        <CategoryTabs categories={menu.categories} showAll={false} />
      </section>

      <FadeInOnScroll>
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 md:pt-16">
          <SectionTitle
            title="Featured Deals"
            tagline="More food. Better price."
            action={<ViewAll to="/deals" label="View All Offers" />}
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {deals.slice(0, 3).map((d) => (
              <DealCard key={d.id} deal={d} />
            ))}
          </div>
        </section>
      </FadeInOnScroll>

      <FadeInOnScroll delay={0.1}>
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 md:pt-16">
          <SectionTitle
            title="Popular Picks"
            tagline="Peshawar's favourites."
            action={<ViewAll to="/menu" label="View Full Menu" />}
          />
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {featured.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                categorySlug={catMap.get(p.category_id)?.slug}
                categoryName={catMap.get(p.category_id)?.name}
              />
            ))}
          </div>
        </section>
      </FadeInOnScroll>

      <FadeInOnScroll>
        <section className="mt-20 bg-secondary text-secondary-foreground">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 md:py-16">
            <h2 className="max-w-xl text-[28px] sm:text-4xl lg:text-[42px] font-extrabold uppercase leading-tight tracking-[0.01em] text-secondary-foreground">
              Fast food, done <span className="font-script text-primary">properly.</span>
            </h2>
            <div className="mt-10 grid gap-y-8 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-secondary-foreground/15">
              {reasons.map((r) => (
                <div key={r.title} className="lg:px-6 lg:first:pl-0">
                  <r.icon className="h-6 w-6 text-primary" aria-hidden />
                  <p className="mt-3 font-display text-base font-bold text-secondary-foreground">
                    {r.title}
                  </p>
                  <p className="mt-1.5 max-w-[30ch] text-sm leading-relaxed text-secondary-foreground/80">
                    {r.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </FadeInOnScroll>

      <FadeInOnScroll>
        <PromoBanner />
      </FadeInOnScroll>
    </SiteLayout>
  );
}

function ViewAll({ to, label }: { to: "/menu" | "/deals"; label: string }) {
  return (
    <Link
      to={to}
      className="flex shrink-0 items-center gap-1 text-sm font-semibold text-primary-link hover:underline"
    >
      {label} <ArrowRight className="h-4 w-4" />
    </Link>
  );
}
