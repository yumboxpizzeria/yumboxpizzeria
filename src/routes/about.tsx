import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Clock, MapPin, Phone } from "lucide-react";
import { SiteLayout, SectionTitle } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";
import { menuQuery, settingsQuery } from "@/lib/menu";
import { buildCategoryTabs } from "@/components/site/CategoryTabs";
import { categoryFoodImage, isPhotoAsset, cardImage } from "@/lib/images";
import { telHref, useShop } from "@/lib/shop";
import { PUBLIC_PAGE_CACHE, pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";
import storefront from "@/assets/brand/yumbox-storefront-720.webp";

export const Route = createFileRoute("/about")({
  headers: () => ({ ...PUBLIC_PAGE_CACHE }),
  head: () =>
    pageHead({
      path: "/about",
      title: "About YUMBOX — Pizza & Fast Food in Tajabad, Peshawar",
      description:
        "YUMBOX serves fresh pizzas, burgers and fast food from Tajabad, Peshawar. Order online for delivery or pickup.",
      image: storefront,
    }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(menuQuery),
      context.queryClient.ensureQueryData(settingsQuery),
    ]),
  component: About,
});

function About() {
  const shop = useShop();
  const { data: menu } = useSuspenseQuery(menuQuery);
  // The first four menu sections, straight from the live menu.
  const serve = buildCategoryTabs(menu.categories, menu.products).slice(0, 4);

  return (
    <SiteLayout>
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-6 pt-10 sm:px-6 md:grid-cols-[1fr_1.05fr] md:pt-16 lg:px-8">
        <div>
          <p className="eyebrow">About YUMBOX</p>
          <h1 className="mt-3 text-4xl leading-[1.04] text-foreground sm:text-5xl lg:text-6xl">
            Made for
            <br />
            <span className="font-script inline-block pb-1 text-primary-text">Peshawar</span>
          </h1>
          <p className="mt-5 max-w-[34rem] text-base leading-relaxed text-muted-foreground sm:text-lg">
            From juicy burgers to crispy fries and stuffed-crust pizzas, we serve fresh food made to
            order. Visit us in Tajabad or order online for delivery across Peshawar.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild variant="pill" size="lg" className="min-h-12 px-7 font-bold">
              <Link to="/menu">
                Order Now <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="min-h-12 px-6 font-bold">
              <Link to="/contact">Find the store</Link>
            </Button>
          </div>
        </div>
        <figure className="relative">
          <div className="overflow-hidden rounded-3xl bg-card shadow-lift ring-1 ring-black/5">
            <img
              src={storefront}
              alt="The YUMBOX storefront in Tajabad, Peshawar"
              width={720}
              height={900}
              fetchPriority="high"
              className="aspect-[4/5] w-full object-cover object-center"
            />
          </div>
          <figcaption className="absolute -bottom-3 -left-3 max-w-[280px] rounded-2xl border border-border/60 bg-card p-3.5 shadow-card sm:-bottom-4 sm:-left-4 sm:p-4">
            <span className="block text-xs font-bold uppercase tracking-wider text-primary-text">
              Visit us
            </span>
            <span className="block text-xs font-bold text-foreground sm:text-sm">
              {shop.address}
            </span>
          </figcaption>
        </figure>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 md:pt-16 lg:px-8">
        <SectionTitle title="What we serve" action={<MenuLink />} />
        <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {serve.map((c) => {
            const img = categoryFoodImage(c.slug === "pizza" ? "pizzas" : c.anchor, c.name);
            return (
              <li key={c.id}>
                <Link
                  to="/menu"
                  hash={c.anchor}
                  className="group block overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <img
                    src={cardImage(img)}
                    alt=""
                    loading="lazy"
                    fetchPriority="low"
                    width={640}
                    height={480}
                    className={cn(
                      "aspect-[4/3] w-full bg-white transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none",
                      isPhotoAsset(img) ? "object-cover" : "object-contain p-3",
                    )}
                  />
                  <span className="flex items-center justify-between px-4 py-3 font-display text-sm text-foreground sm:text-base">
                    {c.name}
                    <ArrowRight
                      className="h-4 w-4 text-primary-text transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-4 pt-12 sm:px-6 md:pt-16 lg:px-8">
        <dl className="grid gap-6 border-y border-border py-8 sm:grid-cols-3">
          <Fact icon={MapPin} label="Find us" value={shop.address} />
          <Fact icon={Clock} label="Open" value={shop.hours} />
          <Fact
            icon={Phone}
            label="Call"
            value={
              <span className="flex flex-wrap gap-x-3">
                {shop.phones.map((p) => (
                  <a key={p} href={telHref(p)} className="hover:text-primary-text">
                    {p}
                  </a>
                ))}
              </span>
            }
          />
        </dl>
      </section>
    </SiteLayout>
  );
}

function MenuLink() {
  return (
    <Link
      to="/menu"
      className="flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-primary-link hover:underline"
    >
      Full menu <ArrowRight className="h-4 w-4" aria-hidden />
    </Link>
  );
}

function Fact({
  icon: I,
  label,
  value,
}: {
  icon: typeof MapPin;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <I className="mt-0.5 h-5 w-5 shrink-0 text-primary-text" aria-hidden />
      <div>
        <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </dt>
        <dd className="mt-1 font-medium">{value}</dd>
      </div>
    </div>
  );
}
