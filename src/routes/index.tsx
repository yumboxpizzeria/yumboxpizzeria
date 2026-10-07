import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Flame, Clock, MapPin, ShieldCheck, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteLayout, SectionTitle } from "@/components/site/SiteLayout";
import { ProductCard } from "@/components/site/ProductCard";
import { CategoryTabs } from "@/components/site/CategoryTabs";
import { DealCard, DealCompact } from "@/components/site/DealCard";
import { PageHero } from "@/components/site/PageHero";
import { PromoBanner } from "@/components/site/PromoBanner";
import { dealsQuery, menuQuery } from "@/lib/menu";
import hero from "@/assets/hero.webp";
import heroMobile from "@/assets/hero-mobile.webp";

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
        href: heroMobile,
        media: "(max-width: 767px)",
        fetchPriority: "high",
      },
      {
        rel: "preload",
        as: "image",
        href: hero,
        media: "(min-width: 768px)",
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

const reasons = [
  {
    icon: Flame,
    title: "Made fresh to order",
    text: "Every burger and pizza is cooked when you order it.",
  },
  {
    icon: Clock,
    title: "Open late",
    text: "Serving Peshawar from 12:00 PM until 4:00 AM, every day.",
  },
  {
    icon: MapPin,
    title: "Delivery or collection",
    text: "Order online for delivery or collection in Peshawar.",
  },
  {
    icon: ShieldCheck,
    title: "Clear prices",
    text: "Clear menu prices. Delivery charges are confirmed by phone.",
  },
];

function Home() {
  const { data: menu } = useSuspenseQuery(menuQuery);
  const { data: deals } = useSuspenseQuery(dealsQuery);
  const catSlug = new Map(menu.categories.map((c) => [c.id, c.slug]));
  const featured = [
    "zinger-burger",
    "chicken-tikka-pizza",
    "mighty-zinger",
    "stuffed-crust-pizza",
    "hot-wings-6",
    "loaded-fries",
    "chicken-shawarma",
    "pepperoni-pizza",
  ]
    .map((s) => menu.products.find((p) => p.slug === s))
    .filter((p): p is NonNullable<typeof p> => !!p);

  return (
    <SiteLayout>
      <PageHero
        tall
        eyebrow="YUMBOX · Peshawar"
        title="Burgers, Pizza"
        highlight="Order Online"
        image={hero}
        mobileImageSrc={heroMobile}
        text="Juicy burgers, crispy fries and stuffed crust pizzas, made fresh and open until 4 AM. Order online for delivery or collection."
      >
        <Button asChild variant="pill" size="lg">
          <Link to="/menu">
            <ShoppingBag /> Order Now
          </Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link to="/deals">See Deals</Link>
        </Button>
      </PageHero>

      <section className="mx-auto max-w-7xl px-4 pt-6 md:pt-8">
        <CategoryTabs categories={menu.categories} showAll={false} />
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-14">
        <SectionTitle
          title="Featured Deals"
          tagline="More food. Better price."
          action={<ViewAll to="/deals" label="View All Offers" />}
        />
        <div className="grid gap-5 lg:grid-cols-[1.7fr_1fr]">
          {deals[0] && <DealCard deal={deals[0]} feature />}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
            {deals.slice(1, 3).map((d) => (
              <DealCompact key={d.id} deal={d} />
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-14">
        <SectionTitle
          title="Popular Picks"
          tagline="Peshawar's favourites."
          action={<ViewAll to="/menu" label="View Full Menu" />}
        />
        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {featured.map((p) => (
            <ProductCard key={p.id} product={p} categorySlug={catSlug.get(p.category_id)} />
          ))}
        </div>
      </section>

      <section className="mt-20 bg-secondary text-secondary-foreground">
        <div className="mx-auto max-w-7xl px-4 py-14">
          <h2 className="max-w-xl text-[26px] font-extrabold uppercase leading-tight tracking-tight sm:text-4xl">
            Fast food, done <span className="font-script text-primary">properly.</span>
          </h2>
          <div className="mt-10 grid gap-y-8 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-secondary-foreground/10">
            {reasons.map((r) => (
              <div key={r.title} className="lg:px-6 lg:first:pl-0">
                <r.icon className="h-6 w-6 text-primary" aria-hidden />
                <p className="mt-3 font-display text-base font-bold">{r.title}</p>
                <p className="mt-1 max-w-[30ch] text-sm leading-relaxed text-secondary-foreground/65">
                  {r.text}
                </p>
              </div>
            ))}
          </div>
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
      className="flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline"
    >
      {label} <ArrowRight className="h-4 w-4" />
    </Link>
  );
}
